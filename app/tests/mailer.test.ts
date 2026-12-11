import { describe, it, expect, afterAll, beforeEach } from 'vitest';
import { SMTPServer } from 'smtp-server';
import { redis, closeRedis } from '@/lib/redis';
import { sendMail } from '@/lib/mail';
// @ts-expect-error tệp .mjs không có khai báo kiểu
import { createTransport, drainMail, requeueDue, recoverProcessing, QUEUE, RETRY, DEAD, PROCESSING, MAX_ATTEMPTS } from '../scripts/mailer.mjs';
afterAll(closeRedis);
beforeEach(async () => { await redis().del(QUEUE, RETRY, DEAD, PROCESSING); });

const fake = (fail = false) => { const sent: { to: string; subject: string }[] = []; return { sent, sendMail: async (m: { to: string; subject: string }) => { if (fail) throw new Error('máy chủ thư từ chối'); sent.push(m); } }; };

describe('gửi thư từ hàng đợi', () => {
  it('không có SMTP_URL thì không tạo bộ gửi', () => {
    expect(createTransport({})).toBeNull();
    expect(createTransport({ SMTP_URL: 'smtp://localhost:2525' })).not.toBeNull();
  });
  it('gửi hết hàng đợi theo thứ tự', async () => {
    await sendMail('a@x.vn', 'Một', 'nội dung'); await sendMail('b@x.vn', 'Hai', 'nội dung');
    const t = fake();
    expect(await drainMail({ redis: redis(), transport: t, from: 'LT <n@x.vn>' })).toEqual({ sent: 2, failed: 0 });
    expect(t.sent.map(m => m.subject)).toEqual(['Một', 'Hai']);
    expect(await redis().llen(QUEUE)).toBe(0);
    expect(await redis().llen(PROCESSING)).toBe(0);
  });
  it('lỗi thì hẹn thử lại, quá số lần thì sang hàng thư chết', async () => {
    await sendMail('a@x.vn', 'Lỗi', 'x');
    let now = Date.now();
    for (let i = 1; i <= MAX_ATTEMPTS; i++) {
      expect(await drainMail({ redis: redis(), transport: fake(true), from: 'x', now })).toEqual({ sent: 0, failed: 1 });
      if (i < MAX_ATTEMPTS) {
        expect(await requeueDue(redis(), now)).toBe(0); // chưa đến hạn
        now += 60_000 * 2 ** (i - 1);
        expect(await requeueDue(redis(), now)).toBe(1);
      }
    }
    const dead = (await redis().lrange(DEAD, 0, -1)).map(m => JSON.parse(m));
    expect(dead).toMatchObject([{ subject: 'Lỗi', attempts: MAX_ATTEMPTS, lastError: 'máy chủ thư từ chối' }]);
  });
  it('thư kẹt ở đang xử lý được đưa lại hàng đợi khi khởi động', async () => {
    await redis().rpush(PROCESSING, JSON.stringify({ to: 'a@x.vn', subject: 'Kẹt', text: '' }));
    expect(await recoverProcessing(redis())).toBe(1);
    expect(await redis().llen(QUEUE)).toBe(1);
  });
  it('gửi thật qua SMTP, giữ đúng tiếng Việt', async () => {
    const received: string[] = [];
    const server = new SMTPServer({ authOptional: true, disabledCommands: ['STARTTLS'], onData(stream, _s, cb) { let d = ''; stream.on('data', c => d += c); stream.on('end', () => { received.push(d); cb(); }); } });
    await new Promise<void>(r => server.listen(2526, '127.0.0.1', r));
    try {
      await sendMail('khach@x.vn', 'Đơn đã hoàn thành', 'Cảm ơn bạn đã tin dùng.');
      const r = await drainMail({ redis: redis(), transport: createTransport({ SMTP_URL: 'smtp://127.0.0.1:2526' }), from: 'LanTỏa <no-reply@x.vn>' });
      expect(r).toEqual({ sent: 1, failed: 0 });
      expect(received).toHaveLength(1);
      expect(received[0]).toMatch(/To: khach@x\.vn/);
      expect(received[0]).toContain('=?UTF-8?');
    } finally { await new Promise<void>(r => server.close(() => r())); }
  });
});
