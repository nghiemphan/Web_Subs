import { describe, it, expect, afterAll } from 'vitest';
import { close, query } from '@/lib/db';
import { closeRedis } from '@/lib/redis';
import * as orders from '@/lib/orders';
import { levelProgress, progressText } from '@/lib/levels';
import { emailOf, mailsTo, makeUser } from './helpers';
afterAll(async () => { await close(); await closeRedis(); });

// fb-follow: ngân sách + 15% phí. Ngân sách 4.000.000 → tổng 4.600.000.
const place = (userId: string, amount: number) => orders.createOrder(userId, { service: 'fb-follow', amount, targetUrl: 'https://facebook.com/shop', note: '', idempotencyKey: crypto.randomUUID() });
const level = async (id: string) => (await query<{ level_id: string }>('select level_id from users where id=$1', [id]))[0].level_id;
async function finish(staff: Awaited<ReturnType<typeof makeUser>>, id: string) { for (const s of ['confirmed', 'running', 'completed'] as const) await orders.setStatus(staff, id, s); }

describe('cấp bậc tự động', () => {
  it('chỉ đơn hoàn thành mới được tính; đủ 5 triệu lên Cộng tác viên và có thư', async () => {
    const staff = await makeUser(0, 'staff'), c = await makeUser(50_000_000);
    const a = await place(c.id, 4_000_000);
    await place(c.id, 4_000_000); // đơn chờ, không tính
    await finish(staff, a.id);
    expect(await level(c.id)).toBe('member');
    expect((await levelProgress(c.id))).toMatchObject({ spent: 4_600_000, next: { name: 'Cộng tác viên', need: 400_000 } });
    const b = await place(c.id, 500_000);
    await finish(staff, b.id);
    expect(await level(c.id)).toBe('ctv');
    expect((await mailsTo(await emailOf(c.id))).map(m => m.subject)).toContain('Bạn đã lên cấp Cộng tác viên');
  });
  it('phần đã hoàn không tính vào tổng chi', async () => {
    const admin = await makeUser(0, 'admin'), c = await makeUser(50_000_000);
    const o = await place(c.id, 5_000_000); // tổng 5.750.000
    await orders.setStatus(admin, o.id, 'confirmed'); await orders.setStatus(admin, o.id, 'running');
    await orders.partialRefund(admin, o.id, 1_000_000, 'dừng sớm');
    expect((await levelProgress(c.id)).spent).toBe(4_750_000);
    expect(await level(c.id)).toBe('member');
  });
  it('không tự hạ cấp do quản trị đặt; lên thẳng Đại lý nếu đủ', async () => {
    const staff = await makeUser(0, 'staff'), c = await makeUser(50_000_000), d = await makeUser(50_000_000);
    await query(`update users set level_id='agency' where id=$1`, [c.id]);
    const o = await place(c.id, 1_000_000); await finish(staff, o.id);
    expect(await level(c.id)).toBe('agency');
    const big = await place(d.id, 27_000_000); await finish(staff, big.id); // 31.050.000
    expect(await level(d.id)).toBe('agency');
    expect(progressText(await levelProgress(d.id))).toBe('Bạn đang ở cấp cao nhất.');
  });
});
