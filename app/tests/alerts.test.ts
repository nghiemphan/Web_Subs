import { describe, it, expect, afterAll, beforeEach } from 'vitest';
import pg from 'pg';
import { close, query } from '@/lib/db';
import { closeRedis, redis } from '@/lib/redis';
import { ALERT_QUEUE, alertAdmins } from '@/lib/alerts';
import { createOrder } from '@/lib/orders';
import { createTicket } from '@/lib/tickets';
import { handleTransaction } from '@/lib/topup';
// @ts-expect-error tệp .mjs không có khai báo kiểu
import { drainAlerts, healthChecks, telegramConfig, alertOnce } from '../scripts/telegram.mjs';
import { makeUser } from './helpers';
afterAll(async () => { await close(); await closeRedis(); });
beforeEach(async () => { await redis().del(ALERT_QUEUE); const k = await redis().keys('alert:*'); if (k.length) await redis().del(...k); });

const queued = async () => redis().lrange(ALERT_QUEUE, 0, -1);

describe('tin báo cho đội vận hành', () => {
  it('báo khi có đơn mới, yêu cầu hỗ trợ mới, tiền nạp không khớp', async () => {
    const c = await makeUser(5_000_000);
    const o = await createOrder(c.id, { service: 'fb-follow', amount: 1_000_000, targetUrl: 'https://facebook.com/shop', note: '', idempotencyKey: crypto.randomUUID() });
    await createTicket(c.id, { subject: 'Cần giúp', body: 'x' });
    const [acc] = await query<{ n: string }>('select account_number n from payment_accounts limit 1');
    if (acc) await handleTransaction({ id: 'tg-' + Date.now(), transferType: 'in', transferAmount: 77_000, content: 'khong co ma', accountNumber: acc.n } as never);
    const q = await queued();
    expect(q[0]).toContain(`Đơn mới ${o.code}`);
    expect(q[1]).toContain('Yêu cầu hỗ trợ mới: Cần giúp');
    if (acc) expect(q[2]).toContain('77.000 ₫ không khớp');
  });
  it('giữ tối đa 1000 tin chờ', async () => {
    for (let i = 0; i < 1005; i++) await alertAdmins('tin ' + i);
    expect(await redis().llen(ALERT_QUEUE)).toBe(1000);
    expect((await queued())[0]).toBe('tin 5');
  });
  it('không cấu hình thì không gửi', () => {
    expect(telegramConfig({})).toBeNull();
    expect(telegramConfig({ TELEGRAM_BOT_TOKEN: 't', TELEGRAM_CHAT_ID: '-100' })).toEqual({ token: 't', chatId: '-100' });
  });
  it('gửi qua API Telegram; lỗi thì giữ tin để thử lại', async () => {
    await alertAdmins('Một'); await alertAdmins('Hai');
    const calls: { url: string; body: { chat_id: string; text: string } }[] = [];
    const ok = async (url: string, init: { body: string }) => { calls.push({ url, body: JSON.parse(init.body) }); return { ok: true, status: 200 }; };
    const cfg = { token: 'ABC', chatId: '-100' };
    await alertAdmins('Ba');
    const fail = async () => ({ ok: false, status: 502 });
    await expect(drainAlerts({ redis: redis(), cfg, fetchFn: fail })).rejects.toThrow('502');
    expect(await redis().llen(ALERT_QUEUE)).toBe(3);
    expect(await drainAlerts({ redis: redis(), cfg, fetchFn: ok })).toBe(3);
    expect(calls.map(c => c.body.text)).toEqual(['Một', 'Hai', 'Ba']);
    expect(calls[0]).toMatchObject({ url: 'https://api.telegram.org/botABC/sendMessage', body: { chat_id: '-100' } });
  });
  it('kiểm tra sức khỏe: đơn chờ quá 24 giờ, thư lỗi; mỗi loại báo một lần mỗi giờ', async () => {
    const c = await makeUser(5_000_000);
    const o = await createOrder(c.id, { service: 'fb-follow', amount: 1_000_000, targetUrl: 'https://facebook.com/shop', note: '', idempotencyKey: crypto.randomUUID() });
    await query(`update orders set created_at=now() - interval '2 days' where id=$1`, [o.id]);
    await redis().rpush('mail:dead', '{}');
    await redis().del(ALERT_QUEUE);
    const db = new pg.Client(process.env.DATABASE_URL); await db.connect();
    try {
      const raised = await healthChecks({ redis: redis(), db });
      expect(raised).toEqual(expect.arrayContaining(['pending', 'mail-dead']));
      expect(raised).not.toContain('wallet');
      const n = await redis().llen(ALERT_QUEUE);
      await healthChecks({ redis: redis(), db });
      expect(await redis().llen(ALERT_QUEUE)).toBe(n);
    } finally { await db.end(); await redis().del('mail:dead'); await query(`update orders set status='cancelled' where id=$1`, [o.id]); }
    await alertOnce(redis(), 'x', 'a'); await alertOnce(redis(), 'x', 'b');
    expect((await queued()).filter(t => t === 'a' || t === 'b')).toEqual(['a']);
  });
});
