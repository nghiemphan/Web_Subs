import { redis } from './redis';

// Thư đi qua hàng đợi; tiến trình worker (scripts/worker.mjs) gửi thật qua SMTP_URL.
export async function sendMail(to: string, subject: string, text: string) {
  if (process.env.NODE_ENV === 'development') console.log(`[thư] ${to} | ${subject}\n${text}`);
  await redis().rpush('mail:queue', JSON.stringify({ to, subject, text }));
}
export const appUrl = (path: string) => (process.env.APP_URL || 'http://localhost:3000') + path;
