import { UserError } from './errors';

export async function turnstile(response: string, ip: string) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    // Bản chạy thật mà thiếu khóa thì đóng lại, không âm thầm bỏ qua.
    if (process.env.NODE_ENV === 'production') throw new UserError('Chống bot chưa được cấu hình.', 503);
    return;
  }
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', signal: AbortSignal.timeout(5000),
    body: new URLSearchParams({ secret, response, remoteip: ip })
  });
  if (!(await res.json()).success) throw new UserError('Chưa xác nhận được bạn là người thật. Hãy tải lại trang.');
}
