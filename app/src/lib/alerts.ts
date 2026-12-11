import { redis } from './redis';

// Tin báo cho đội vận hành qua Telegram (F20). Xếp hàng ở Redis, tiến trình worker gửi đi.
// Không làm hỏng thao tác chính nếu Redis lỗi; giữ tối đa 1000 tin chờ.
export const ALERT_QUEUE = 'tg:queue';
export async function alertAdmins(text: string) {
  try { await redis().multi().rpush(ALERT_QUEUE, text.slice(0, 3500)).ltrim(ALERT_QUEUE, -1000, -1).exec(); }
  catch (e) { console.error('alert', e); }
}
