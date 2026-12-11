// Gửi thư thật từ hàng đợi Redis 'mail:queue' qua SMTP (dịch vụ email nào cũng có SMTP).
// Thư lỗi được thử lại tối đa MAX_ATTEMPTS lần, cách nhau tăng dần; quá số lần thì sang 'mail:dead' để xem tay.
import nodemailer from 'nodemailer';

export const QUEUE = 'mail:queue', RETRY = 'mail:retry', DEAD = 'mail:dead', PROCESSING = 'mail:processing';
export const MAX_ATTEMPTS = 5;

export function createTransport(env = process.env) {
  if (!env.SMTP_URL) return null;
  return nodemailer.createTransport(env.SMTP_URL);
}

// Lấy từng thư theo kiểu "chuyển sang danh sách đang xử lý" để nếu tiến trình chết giữa chừng thư không mất.
export async function drainMail({ redis, transport, from, max = 50, now = Date.now() }) {
  let sent = 0, failed = 0;
  for (let i = 0; i < max; i++) {
    const raw = await redis.lmove(QUEUE, PROCESSING, 'LEFT', 'RIGHT');
    if (!raw) break;
    const mail = JSON.parse(raw);
    try {
      await transport.sendMail({ from, to: mail.to, subject: mail.subject, text: mail.text });
      sent++;
    } catch (e) {
      failed++;
      const attempts = (mail.attempts ?? 0) + 1;
      const next = { ...mail, attempts, lastError: String(e?.message ?? e).slice(0, 300) };
      if (attempts >= MAX_ATTEMPTS) await redis.rpush(DEAD, JSON.stringify(next));
      // Chờ 1, 2, 4, 8 phút trước lần thử sau.
      else await redis.zadd(RETRY, now + 60_000 * 2 ** (attempts - 1), JSON.stringify(next));
    }
    await redis.lrem(PROCESSING, 1, raw);
  }
  return { sent, failed };
}

// Đưa thư đã đến hạn thử lại về hàng đợi; đưa thư bị kẹt ở 'đang xử lý' (do tiến trình chết) về lại hàng đợi khi khởi động.
export async function requeueDue(redis, now = Date.now()) {
  const due = await redis.zrangebyscore(RETRY, 0, now);
  for (const m of due) if (await redis.zrem(RETRY, m)) await redis.rpush(QUEUE, m);
  return due.length;
}
export async function recoverProcessing(redis) {
  let n = 0;
  while (await redis.lmove(PROCESSING, QUEUE, 'LEFT', 'LEFT')) n++;
  return n;
}
