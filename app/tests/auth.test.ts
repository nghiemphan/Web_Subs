import { describe, it, expect, beforeEach, afterAll } from 'vitest';
import { query, close } from '@/lib/db';
import { redis, closeRedis } from '@/lib/redis';
import * as auth from '@/lib/auth';
import { totpCode } from '@/lib/totp';

beforeEach(async () => { await redis().flushdb(); });
afterAll(async () => { await close(); await closeRedis(); });

let n = 0;
const ip = () => '10.0.0.' + (++n);
const mails = async () => (await redis().lrange('mail:queue', 0, -1)).map(m => JSON.parse(m));
const tokenFrom = async (to: string) => (await mails()).filter(m => m.to === to).at(0).text.match(/token=([\w-]+)/)[1];
async function verified(email = `u${++n}@x.vn`, password = 'mat-khau-dai-1') {
  await auth.register({ email, password, name: 'An', ip: ip() });
  await auth.verifyEmail(await tokenFrom(email));
  return { email, password };
}
const login = (u: { email: string; password: string }, extra = {}) => auth.login({ ...u, ip: ip(), ...extra });

describe('đăng ký', () => {
  it('tạo tài khoản kèm ví, không lưu mật khẩu thô', async () => {
    await auth.register({ email: 'A@x.vn', password: 'mat-khau-dai-1', name: 'An', ip: ip() });
    const [u] = await query<any>(`select u.*, w.balance from users u join wallets w on w.user_id=u.id where email='a@x.vn'`);
    expect(u.balance).toBe(0);
    expect(u.password_hash).not.toContain('mat-khau');
    expect(u.email_verified_at).toBeNull();
  });
  it('email đã tồn tại: không báo lộ, chỉ gửi thư nhắc', async () => {
    const u = await verified();
    await redis().del('mail:queue');
    await expect(auth.register({ email: u.email, password: 'mat-khau-khac-9', name: 'Khách B', ip: ip() })).resolves.toBeUndefined();
    expect((await mails())[0].subject).toMatch(/đã có tài khoản/);
    await expect(login(u)).resolves.toHaveProperty('token');
  });
  it('mật khẩu ngắn bị từ chối', async () => {
    await expect(auth.register({ email: 'b@x.vn', password: '123', name: 'Khách B', ip: ip() })).rejects.toThrow(/ít nhất 10/);
  });
  it('tối đa 3 lần mỗi giờ mỗi IP', async () => {
    const reg = (i: number) => auth.register({ email: `r${i}@x.vn`, password: 'mat-khau-dai-1', name: 'Khách R', ip: '9.9.9.9' });
    await reg(1); await reg(2); await reg(3);
    await expect(reg(4)).rejects.toMatchObject({ status: 429 });
  });
});

describe('đăng nhập', () => {
  it('chưa xác minh email thì chưa vào được', async () => {
    await auth.register({ email: 'c@x.vn', password: 'mat-khau-dai-1', name: 'Khách C', ip: ip() });
    await expect(login({ email: 'c@x.vn', password: 'mat-khau-dai-1' })).rejects.toThrow(/xác minh/);
  });
  it('liên kết xác minh chỉ dùng một lần', async () => {
    await auth.register({ email: 'd@x.vn', password: 'mat-khau-dai-1', name: 'Khách D', ip: ip() });
    const t = await tokenFrom('d@x.vn');
    await auth.verifyEmail(t);
    await expect(auth.verifyEmail(t)).rejects.toThrow(/hết hạn/);
  });
  it('đúng thì có phiên, sai thì cùng một thông báo cho mọi trường hợp', async () => {
    const u = await verified();
    const { token } = await login(u);
    expect((await auth.getSession(token))?.email).toBe(u.email);
    const a = await login({ ...u, password: 'sai-sai-sai-sai' }).catch(e => e.message);
    const b = await login({ email: 'khongco@x.vn', password: 'sai-sai-sai-sai' }).catch(e => e.message);
    expect(a).toBe(b);
  });
  it('chặn dò mật khẩu: sau 5 lần sai, kể cả mật khẩu đúng cũng phải chờ', async () => {
    const u = await verified();
    for (let i = 0; i < 5; i++) await login({ ...u, password: 'sai-sai-sai-sai' }).catch(() => {});
    await expect(login(u)).rejects.toMatchObject({ status: 429 });
  });
  it('dò song song cũng không vượt được 5 lần', async () => {
    const u = await verified();
    const r = await Promise.all(Array.from({ length: 20 }, () => login({ ...u, password: 'sai-sai-sai-sai' }).catch(e => e.status)));
    expect(r.filter(s => s !== 429).length).toBe(5);
  });
  it('khóa tài khoản làm phiên mất hiệu lực', async () => {
    const u = await verified();
    const { token } = await login(u);
    await query(`update users set status='locked' where email=$1`, [u.email]);
    expect(await auth.getSession(token)).toBeNull();
    await expect(login(u)).rejects.toThrow();
  });
});

describe('quên và đổi mật khẩu', () => {
  it('đặt lại: liên kết một lần, sống 30 phút, đăng xuất mọi thiết bị', async () => {
    const u = await verified();
    const { token } = await login(u);
    await redis().del('mail:queue');
    await auth.requestReset({ email: u.email, ip: ip() });
    const t = await tokenFrom(u.email);
    const keys = await redis().keys('token:reset:*');
    expect(await redis().ttl(keys[0])).toBeGreaterThan(1700);
    expect(await redis().ttl(keys[0])).toBeLessThanOrEqual(1800);
    await auth.resetPassword(t, 'mat-khau-moi-123');
    expect(await auth.getSession(token)).toBeNull();
    await expect(auth.resetPassword(t, 'mat-khau-moi-456')).rejects.toThrow(/hết hạn/);
    await expect(login({ email: u.email, password: 'mat-khau-moi-123' })).resolves.toHaveProperty('token');
  });
  it('email lạ: không gửi gì, không báo lỗi', async () => {
    await auth.requestReset({ email: 'la@x.vn', ip: ip() });
    expect(await mails()).toEqual([]);
  });
  it('đổi mật khẩu cần mật khẩu cũ', async () => {
    const u = await verified();
    const s = await auth.getSession((await login(u)).token);
    await expect(auth.changePassword(s!.id, 'sai-sai-sai-sai', 'mat-khau-moi-123')).rejects.toThrow(/hiện tại/);
    await auth.changePassword(s!.id, u.password, 'mat-khau-moi-123');
  });
});

describe('xác thực hai lớp và phân quyền', () => {
  it('mã TOTP đúng chuẩn RFC 6238', () => {
    expect(totpCode('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 59_000)).toBe('287082');
  });
  it('quản trị chưa bật 2 lớp thì không vào được trang quản trị', async () => {
    const u = await verified();
    await query(`update users set role='admin' where email=$1`, [u.email]);
    const s = await auth.getSession((await login(u)).token);
    expect(() => auth.requireRole(s, 'admin')).toThrow(/hai lớp/);
  });
  it('bật rồi thì đăng nhập cần mã, mỗi mã dùng một lần', async () => {
    const u = await verified();
    await query(`update users set role='admin' where email=$1`, [u.email]);
    const s = await auth.getSession((await login(u)).token);
    const { secret } = await auth.startTotp(s!.id);
    await auth.confirmTotp(s!.id, totpCode(secret, Date.now() - 30_000));
    await expect(login(u)).rejects.toThrow(/mã/);
    const code = totpCode(secret);
    const { token } = await login(u, { code });
    expect(() => auth.requireRole(s && { ...s, totpEnabled: true }, 'admin')).not.toThrow();
    await expect(login(u, { code })).rejects.toThrow(/mã/);
    expect((await auth.getSession(token))?.totpEnabled).toBe(true);
    const [row] = await query<any>('select totp_secret from users where email=$1', [u.email]);
    expect(row.totp_secret).not.toContain(secret);
  });
  it('khách không có quyền nhân viên', async () => {
    const u = await verified();
    const s = await auth.getSession((await login(u)).token);
    expect(() => auth.requireRole(s, 'staff')).toThrow(/quyền/);
    expect(() => auth.requireRole(null, 'customer')).toThrow(/đăng nhập/);
  });
});
