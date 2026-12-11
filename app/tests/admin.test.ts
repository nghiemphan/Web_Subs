import { afterAll, describe, expect, it } from 'vitest';
import * as admin from '@/lib/admin';
import { createOrder } from '@/lib/orders';
import { catalog } from '@/lib/catalog';
import { handleTransaction } from '@/lib/topup';
import { hashPassword } from '@/lib/crypto';
import { startTotp, confirmTotp } from '@/lib/auth';
import { totpCode } from '@/lib/totp';
import { close, query } from '@/lib/db';
import { closeRedis, redis } from '@/lib/redis';
import { balanceOf, makeUser, mismatches } from './helpers';

afterAll(async () => { await query("update services set active=false where slug like 'sv-%'"); await close(); await closeRedis(); });
const slug = () => 'sv-' + crypto.randomUUID().slice(0, 8);
const service = (s: string, extra = {}) => ({ slug: s, platform: 'facebook', name: 'Dịch vụ thử', description: '', kind: 'unit' as const, unitPrice: 100000, unitName: 'bài', active: true, ...extra });

describe('dịch vụ', () => {
  it('khách và nhân viên không sửa được', async () => {
    for (const role of ['customer', 'staff']) await expect(admin.saveService(await makeUser(0, role), service(slug()))).rejects.toThrow('không có quyền');
  });
  it('thêm, sửa giá, và ghi nhật ký', async () => {
    const a = await makeUser(0, 'admin'), s = slug();
    await admin.saveService(a, service(s));
    await admin.saveService(a, service(s, { unitPrice: 150000 }));
    expect((await catalog()).find(x => x.slug === s)?.unitPrice).toBe(150000);
    expect(await query(`select 1 from audit_logs where action='service.save' and target=$1`, [s])).toHaveLength(2);
  });
  it('từ chối giá âm và nền tảng lạ', async () => {
    const a = await makeUser(0, 'admin');
    await expect(admin.saveService(a, service(slug(), { unitPrice: -1 }))).rejects.toThrow('Giá');
    await expect(admin.saveService(a, service(slug(), { platform: 'khong-co' }))).rejects.toThrow('nền tảng');
  });
  it('xóa hẳn khi chưa có đơn, chỉ ẩn khi đã có đơn', async () => {
    const a = await makeUser(0, 'admin'), c = await makeUser(500000), unused = slug(), used = slug();
    await admin.saveService(a, service(unused)); await admin.saveService(a, service(used));
    await createOrder(c.id, { service: used, amount: 1, targetUrl: 'https://a.vn/x', note: '', idempotencyKey: crypto.randomUUID() });
    expect(await admin.deleteService(a, unused)).toBe('deleted');
    expect(await admin.deleteService(a, used)).toBe('hidden');
    expect(await query('select slug, active from services where slug=any($1)', [[unused, used]])).toEqual([{ slug: used, active: false }]);
  });
});

describe('người dùng', () => {
  it('điều chỉnh ví cần lý do, ghi sổ cái và nhật ký', async () => {
    const a = await makeUser(0, 'admin'), c = await makeUser(1000);
    await expect(admin.adjustWallet(a, c.id, 5000, ' ')).rejects.toThrow('lý do');
    await admin.adjustWallet(a, c.id, 5000, 'bù đơn lỗi');
    expect(await balanceOf(c.id)).toBe(6000);
    expect(await mismatches()).toHaveLength(0);
  });
  it('không tự khóa chính mình', async () => {
    const a = await makeUser(0, 'admin');
    await expect(admin.setUserStatus(a, a.id, 'locked')).rejects.toThrow('chính mình');
  });
  it('giao dịch không khớp được cộng tay đúng một lần', async () => {
    const a = await makeUser(0, 'admin'), c = await makeUser(0);
    const [{ email }] = await query<{ email: string }>('select email from users where id=$1', [c.id]);
    const id = 'x' + crypto.randomUUID();
    await handleTransaction({ id, accountNumber: '999999', content: 'quên ghi mã', transferType: 'in', transferAmount: 70000 });
    const row = (await admin.unmatched(a)).find(t => t.providerId === id)!;
    await admin.creditTransaction(a, row.id, email);
    await expect(admin.creditTransaction(a, row.id, email)).rejects.toThrow('đã được cộng');
    expect(await balanceOf(c.id)).toBe(70000);
  });
});

describe('cài đặt', () => {
  async function adminWithPassword() {
    const a = await makeUser(0, 'admin');
    await query('update users set password_hash=$2, totp_enabled=false where id=$1', [a.id, await hashPassword('mat-khau-dai-123')]);
    const { secret } = await startTotp(a.id);
    // Mã của bước trước để bước hiện tại còn dùng được khi xác nhận lại.
    await confirmTotp(a.id, totpCode(secret, Date.now() - 30000));
    return { a, code: () => totpCode(secret, Date.now()) };
  }
  const account = { bank: 'Vietcombank', accountNumber: '0123456789', accountName: 'CONG TY THU', prefix: 'LT', minTopup: 50000 };
  it('đổi tài khoản nhận tiền cần đúng mật khẩu và mã 6 số, có thư báo', async () => {
    const { a, code } = await adminWithPassword();
    await expect(admin.savePayment(a, account, 'sai-mat-khau', code())).rejects.toThrow('không đúng');
    await redis().del('mail:queue');
    await admin.savePayment(a, account, 'mat-khau-dai-123', code());
    expect(await query('select bank from payment_accounts where active')).toEqual([{ bank: 'Vietcombank' }]);
    expect(await redis().llen('mail:queue')).toBeGreaterThan(0);
    await query('update payment_accounts set active=false');
  });
  it('tên, màu, liên hệ lưu được; màu và đường dẫn lạ bị từ chối', async () => {
    const a = await makeUser(0, 'admin');
    const site = { appName: 'Tên Mới', slogan: 'Câu mới', color: '#0055aa', phone: '0900000000', email: 'a@b.vn', zalo: 'https://zalo.me/x', facebook: '', messenger: 'https://m.me/lantoa', telegram: '', address: '', hours: '8:00–21:00, thứ 2 đến thứ 7' };
    await admin.saveSite(a, site);
    expect(await admin.getSite()).toEqual(site);
    await expect(admin.saveSite(a, { ...site, color: 'red;}' })).rejects.toThrow('Màu');
    await expect(admin.saveSite(a, { ...site, zalo: 'javascript:alert(1)' })).rejects.toThrow('https://');
    await expect(admin.saveSite(a, { ...site, telegram: 'http://t.me/x' })).rejects.toThrow('https://');
    await query(`delete from site_settings where key='site'`);
  });
});
