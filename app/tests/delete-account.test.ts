import { describe, it, expect, afterAll } from 'vitest';
import { close, query } from '@/lib/db';
import { closeRedis, redis } from '@/lib/redis';
import { deleteAccount, DELETE_CONFIRM, getSession, login, register } from '@/lib/auth';
import { setUserStatus } from '@/lib/admin';
import { createOrder } from '@/lib/orders';
import { hashPassword } from '@/lib/crypto';
import { emailOf, mailsTo, makeUser } from './helpers';
afterAll(async () => { await close(); await closeRedis(); });

const PASS = 'mat-khau-dai-123';
async function customer(balance = 0) {
  const u = await makeUser(balance);
  await query('update users set password_hash=$2 where id=$1', [u.id, await hashPassword(PASS)]);
  return { ...u, email: await emailOf(u.id) };
}
const ok = { password: PASS, confirm: DELETE_CONFIRM };

describe('xóa tài khoản', () => {
  it('xóa email, tên, phiên; giữ đơn và sổ cái; gửi thư báo', async () => {
    const u = await customer(1_150_000);
    const o = await createOrder(u.id, { service: 'fb-follow', amount: 1_000_000, targetUrl: 'https://facebook.com/shop', note: '', idempotencyKey: crypto.randomUUID() });
    await query(`update orders set status='completed' where id=$1`, [o.id]);
    const { token } = await login({ email: u.email, password: PASS, ip: 't' + Math.random() });
    await deleteAccount(u.id, ok);
    const [row] = await query<{ email: string; name: string; status: string; password_hash: string | null }>('select email, name, status, password_hash from users where id=$1', [u.id]);
    expect(row).toEqual({ email: `deleted-${u.id}@deleted.invalid`, name: '', status: 'deleted', password_hash: null });
    expect(await getSession(token)).toBeNull();
    expect((await query('select 1 from orders where user_id=$1', [u.id])).length).toBe(1);
    expect((await query('select 1 from ledger_entries l join wallets w on w.id=l.wallet_id where w.user_id=$1', [u.id])).length).toBe(2);
    expect((await mailsTo(u.email)).at(-1)?.subject).toBe('Tài khoản đã được xóa');
    await expect(login({ email: u.email, password: PASS, ip: 't' + Math.random() })).rejects.toThrow();
  });
  it('đăng ký lại được bằng email cũ', async () => {
    const u = await customer();
    await deleteAccount(u.id, ok);
    await register({ email: u.email, password: PASS, name: 'Mới', ip: 'r' + Math.random() });
    expect((await query(`select 1 from users where lower(email)=$1 and status='active'`, [u.email])).length).toBe(1);
  });
  it('từ chối khi sai mật khẩu, sai chữ xác nhận, ví còn tiền, còn đơn đang chạy', async () => {
    const u = await customer(2_000_000);
    await expect(deleteAccount(u.id, { ...ok, password: 'sai-mat-khau-1' })).rejects.toThrow(/Mật khẩu/);
    await expect(deleteAccount(u.id, { ...ok, confirm: 'xoa' })).rejects.toThrow(/xác nhận/);
    await expect(deleteAccount(u.id, ok)).rejects.toThrow(/Ví còn tiền/);
    const v = await customer(1_150_000);
    await createOrder(v.id, { service: 'fb-follow', amount: 1_000_000, targetUrl: 'https://facebook.com/shop', note: '', idempotencyKey: crypto.randomUUID() });
    await expect(deleteAccount(v.id, ok)).rejects.toThrow(/đơn đang xử lý/);
  });
  it('nhân viên không tự xóa được; quản trị không mở lại tài khoản đã xóa', async () => {
    const s = await makeUser(0, 'staff');
    await expect(deleteAccount(s.id, ok)).rejects.toThrow(/hạ quyền/);
    const u = await customer(), admin = await makeUser(0, 'admin');
    await deleteAccount(u.id, ok);
    await expect(setUserStatus(admin, u.id, 'active')).rejects.toThrow(/đã xóa/);
  });
});
