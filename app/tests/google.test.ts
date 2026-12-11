import { describe, it, expect, afterAll, beforeEach, vi } from 'vitest';
import { close, query } from '@/lib/db';
import { closeRedis } from '@/lib/redis';
import { finishGoogle, googleEnabled, startGoogle } from '@/lib/google';
import { getSession, loginWithGoogle } from '@/lib/auth';
import { makeUser, emailOf } from './helpers';
afterAll(async () => { await close(); await closeRedis(); });
beforeEach(() => { vi.stubEnv('GOOGLE_CLIENT_ID', 'cid.apps.googleusercontent.com'); vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret'); vi.stubEnv('APP_URL', 'https://lantoa.test'); });

const jwt = (claims: object) => ['e30', Buffer.from(JSON.stringify(claims)).toString('base64url'), 'sig'].join('.');
// Máy chủ Google giả: kiểm tra yêu cầu đổi mã rồi trả mã ID với nonce đã nhận.
function google(claims: (nonce: string) => object, seen: URLSearchParams[] = []) {
  return (nonce: string) => (async (_url: string, init: { body: URLSearchParams }) => { seen.push(init.body); return new Response(JSON.stringify({ id_token: jwt(claims(nonce)) })); }) as unknown as typeof fetch;
}
const good = (sub: string, email: string) => (nonce: string) => ({ iss: 'https://accounts.google.com', aud: 'cid.apps.googleusercontent.com', exp: Date.now() / 1000 + 600, sub, email, email_verified: true, name: 'Khách Google', nonce });
async function flow(claims: (nonce: string) => object, seen: URLSearchParams[] = []) {
  const { url, state } = await startGoogle();
  const nonce = new URL(url).searchParams.get('nonce')!;
  return finishGoogle({ code: 'ma-tu-google', state, cookieState: state }, google(claims, seen)(nonce));
}

describe('đăng nhập Google', () => {
  it('chỉ bật khi có đủ cấu hình', () => {
    expect(googleEnabled()).toBe(true);
    vi.stubEnv('GOOGLE_CLIENT_SECRET', '');
    expect(googleEnabled()).toBe(false);
  });
  it('tạo liên kết Google có PKCE, state, nonce và đổi mã đúng', async () => {
    const { url, state } = await startGoogle();
    const u = new URL(url);
    expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(u.searchParams)).toMatchObject({ client_id: 'cid.apps.googleusercontent.com', redirect_uri: 'https://lantoa.test/api/auth/google/callback', code_challenge_method: 'S256', state, scope: 'openid email profile' });
    const seen: URLSearchParams[] = [];
    const nonce = u.searchParams.get('nonce')!;
    const p = await finishGoogle({ code: 'abc', state, cookieState: state }, google(good('g-1', 'a@gmail.com'), seen)(nonce));
    expect(p).toEqual({ sub: 'g-1', email: 'a@gmail.com', emailVerified: true, name: 'Khách Google' });
    expect(seen[0].get('code_verifier')).toBeTruthy();
    expect(seen[0].get('grant_type')).toBe('authorization_code');
  });
  it('từ chối state lạ, state dùng lại, nonce sai, aud sai, mã ID hết hạn', async () => {
    const { url, state } = await startGoogle();
    const nonce = new URL(url).searchParams.get('nonce')!;
    await expect(finishGoogle({ code: 'x', state, cookieState: 'khac' }, google(good('s', 'a@x.vn'))(nonce))).rejects.toThrow(/không hợp lệ/);
    await finishGoogle({ code: 'x', state, cookieState: state }, google(good('s', 'a@x.vn'))(nonce));
    await expect(finishGoogle({ code: 'x', state, cookieState: state }, google(good('s', 'a@x.vn'))(nonce))).rejects.toThrow(/hết hạn/);
    await expect(flow(n => ({ ...good('s', 'a@x.vn')(n), nonce: 'khac' }))).rejects.toThrow(/không hợp lệ/);
    await expect(flow(n => ({ ...good('s', 'a@x.vn')(n), aud: 'app-khac' }))).rejects.toThrow(/không hợp lệ/);
    await expect(flow(n => ({ ...good('s', 'a@x.vn')(n), exp: 1 }))).rejects.toThrow(/không hợp lệ/);
    await expect(flow(n => ({ ...good('s', 'a@x.vn')(n), iss: 'https://evil.example' }))).rejects.toThrow(/không hợp lệ/);
  });
  it('tạo tài khoản mới có ví; lần sau đăng nhập lại đúng tài khoản', async () => {
    const email = `g${Date.now()}@gmail.com`;
    const { token } = await loginWithGoogle({ sub: 'sub-' + email, email, emailVerified: true, name: 'An' });
    const s = await getSession(token);
    expect(s).toMatchObject({ email, name: 'An', role: 'customer' });
    expect((await query('select 1 from wallets where user_id=$1', [s!.id])).length).toBe(1);
    const again = await getSession((await loginWithGoogle({ sub: 'sub-' + email, email: 'doi-email@gmail.com', emailVerified: true, name: 'An' })).token);
    expect(again!.id).toBe(s!.id);
  });
  it('gắn vào tài khoản có sẵn cùng email; từ chối email chưa xác minh, tài khoản khóa, tài khoản bật 2 lớp', async () => {
    const c = await makeUser(), email = await emailOf(c.id);
    expect((await getSession((await loginWithGoogle({ sub: 'x-' + c.id, email: email.toUpperCase(), emailVerified: true, name: '' })).token))!.id).toBe(c.id);
    await expect(loginWithGoogle({ sub: 'y' + Date.now(), email: `n${Date.now()}@gmail.com`, emailVerified: false, name: '' })).rejects.toThrow(/chưa được xác minh/);
    await query(`update users set status='locked' where id=$1`, [c.id]);
    await expect(loginWithGoogle({ sub: 'x-' + c.id, email, emailVerified: true, name: '' })).rejects.toThrow(/khóa/);
    const s = await makeUser(0, 'staff');
    await expect(loginWithGoogle({ sub: 'z-' + s.id, email: await emailOf(s.id), emailVerified: true, name: '' })).rejects.toThrow(/hai lớp/);
  });
});
