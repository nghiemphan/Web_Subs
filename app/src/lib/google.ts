import { createHash } from 'node:crypto';
import { randomToken } from './crypto';
import { redis } from './redis';
import { UserError } from './errors';
import { appUrl } from './mail';

// Đăng nhập Google theo chuẩn OAuth 2.0 + OpenID Connect, luồng mã ủy quyền có PKCE.
// Cần GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET (Google Cloud Console → Credentials → OAuth client ID, loại Web).
export const googleEnabled = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const REDIRECT_PATH = '/api/auth/google/callback';
const b64url = (b: Buffer) => b.toString('base64url');

export async function startGoogle() {
  if (!googleEnabled()) throw new UserError('Chưa bật đăng nhập Google.', 404);
  const state = randomToken(), verifier = randomToken(), nonce = randomToken();
  await redis().set('oauth:google:' + state, JSON.stringify({ verifier, nonce }), 'EX', 600);
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: appUrl(REDIRECT_PATH), response_type: 'code',
    scope: 'openid email profile', state, nonce, prompt: 'select_account',
    code_challenge: b64url(createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256',
  }).toString();
  return { url: url.toString(), state };
}

type Claims = { iss: string; aud: string; exp: number; sub: string; email: string; email_verified: boolean; name?: string; nonce?: string };

// Đổi mã lấy mã ID. Mã ID nhận trực tiếp từ máy chủ Google qua HTTPS nên theo chuẩn OpenID Connect
// không bắt buộc kiểm chữ ký; vẫn kiểm nơi phát hành, đối tượng nhận, hạn dùng và nonce.
export async function finishGoogle(input: { code: string; state: string; cookieState: string | undefined }, fetchFn: typeof fetch = fetch, now = Date.now()) {
  if (!googleEnabled()) throw new UserError('Chưa bật đăng nhập Google.', 404);
  if (!input.state || input.state !== input.cookieState) throw new UserError('Phiên đăng nhập Google không hợp lệ. Hãy thử lại.');
  const saved = await redis().getdel('oauth:google:' + input.state);
  if (!saved) throw new UserError('Phiên đăng nhập Google đã hết hạn. Hãy thử lại.');
  const { verifier, nonce } = JSON.parse(saved) as { verifier: string; nonce: string };
  const res = await fetchFn('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code: input.code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: appUrl(REDIRECT_PATH), grant_type: 'authorization_code', code_verifier: verifier }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new UserError('Google từ chối đăng nhập. Hãy thử lại.');
  const { id_token } = await res.json() as { id_token?: string };
  const part = id_token?.split('.')[1];
  if (!part) throw new UserError('Google không trả về thông tin tài khoản.');
  const c = JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Claims;
  const ok = ['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) && c.aud === process.env.GOOGLE_CLIENT_ID && c.exp * 1000 > now && c.nonce === nonce && !!c.sub && !!c.email;
  if (!ok) throw new UserError('Thông tin đăng nhập Google không hợp lệ.');
  return { sub: c.sub, email: c.email, emailVerified: c.email_verified === true, name: c.name ?? '' };
}
