import { describe, it, expect, afterAll } from 'vitest';
import { close, query } from '@/lib/db';
import { closeRedis } from '@/lib/redis';
import * as orders from '@/lib/orders';
import { balanceOf, emailOf, mailsTo, makeUser } from './helpers';
afterAll(async () => { await close(); await closeRedis(); });

const place = (userId: string, amount = 1_000_000) => orders.createOrder(userId, { service: 'fb-follow', amount, targetUrl: 'https://facebook.com/shop', note: '', idempotencyKey: crypto.randomUUID() });
const statusOf = async (id: string) => (await query<{ status: string }>('select status from orders where id=$1', [id]))[0].status;

describe('ghi chú khi đổi trạng thái', () => {
  it('lưu ghi chú vào tiến trình và gửi kèm thư cho khách', async () => {
    const staff = await makeUser(0, 'staff'), c = await makeUser(5_000_000);
    const o = await place(c.id);
    await orders.setStatus(staff, o.id, 'confirmed', '  Facebook đã duyệt quảng cáo  ');
    const full = await orders.getOrder(c, o.id);
    expect(full.events.at(-1)).toMatchObject({ toStatus: 'confirmed', note: 'Facebook đã duyệt quảng cáo' });
    const mail = (await mailsTo(await emailOf(c.id))).find(m => m.subject === `${o.code}: Đã duyệt kế hoạch`);
    expect(mail?.text).toContain('Ghi chú: Facebook đã duyệt quảng cáo');
  });
  it('ghi chú dài bị cắt ở 500 ký tự; hủy cũng mang lý do', async () => {
    const staff = await makeUser(0, 'staff'), c = await makeUser(5_000_000);
    const a = await place(c.id);
    await orders.setStatus(staff, a.id, 'confirmed', 'x'.repeat(900));
    expect((await orders.getOrder(c, a.id)).events.at(-1)!.note).toHaveLength(500);
    const b = await place(c.id);
    await orders.cancelOrder(staff, b.id, 'Trang không đủ điều kiện chạy');
    expect((await orders.getOrder(c, b.id)).events.at(-1)).toMatchObject({ toStatus: 'cancelled', note: 'Trang không đủ điều kiện chạy' });
    expect((await mailsTo(await emailOf(c.id))).find(m => m.subject === `${b.code}: Đã hủy`)?.text).toContain('Trang không đủ điều kiện chạy');
  });
});

describe('chuyển nhiều đơn cùng lúc', () => {
  it('mỗi đơn sang bước tiếp theo của nó; đơn lỗi được liệt kê, đơn khác vẫn chạy', async () => {
    const staff = await makeUser(0, 'staff'), c = await makeUser(20_000_000);
    const a = await place(c.id), b = await place(c.id), d = await place(c.id), e = await place(c.id);
    await orders.setStatus(staff, b.id, 'confirmed');
    await orders.cancelOrder(c, d.id);
    const r = await orders.advanceMany(staff, [a.id, b.id, d.id, a.id, 'khong-phai-id', e.id], 'Đợt duyệt sáng');
    expect(r.done.sort()).toEqual([a.code, b.code, e.code].sort());
    expect(r.failed).toEqual(expect.arrayContaining([{ code: d.code, reason: 'không có bước tiếp theo' }, { code: 'khong-phai-i', reason: 'không tìm thấy' }]));
    expect([await statusOf(a.id), await statusOf(b.id), await statusOf(d.id)]).toEqual(['confirmed', 'running', 'cancelled']);
    expect((await orders.getOrder(c, b.id)).events.at(-1)!.note).toBe('Đợt duyệt sáng');
  });
  it('khách không dùng được; danh sách rỗng bị từ chối', async () => {
    const staff = await makeUser(0, 'staff'), c = await makeUser(5_000_000);
    const o = await place(c.id);
    await expect(orders.advanceMany(c, [o.id])).rejects.toThrow();
    await expect(orders.advanceMany(staff, [])).rejects.toThrow(/ít nhất một đơn/);
    expect(await statusOf(o.id)).toBe('pending');
  });
});

describe('quản trị đặt trạng thái bất kỳ', () => {
  it('lùi bước được, bắt buộc lý do, ghi nhật ký, không đụng tiền', async () => {
    const admin = await makeUser(0, 'admin'), c = await makeUser(5_000_000);
    const o = await place(c.id);
    await orders.setStatus(admin, o.id, 'confirmed'); await orders.setStatus(admin, o.id, 'running');
    const before = await balanceOf(c.id);
    await expect(orders.overrideStatus(admin, o.id, 'confirmed', 'sai')).rejects.toThrow(/lý do/);
    await orders.overrideStatus(admin, o.id, 'confirmed', 'Bấm nhầm, chưa chạy thật');
    expect(await statusOf(o.id)).toBe('confirmed');
    expect(await balanceOf(c.id)).toBe(before);
    const [log] = await query<{ before: { status: string }; after: { status: string; reason: string } }>(`select before, after from audit_logs where action='order.status.override' and target=$1`, [o.code]);
    expect(log).toEqual({ before: { status: 'running' }, after: { status: 'confirmed', reason: 'Bấm nhầm, chưa chạy thật' } });
    expect((await orders.getOrder(c, o.id)).events.at(-1)).toMatchObject({ toStatus: 'confirmed', note: 'Bấm nhầm, chưa chạy thật' });
    expect((await mailsTo(await emailOf(c.id))).at(-1)?.text).toContain('Bấm nhầm, chưa chạy thật');
  });
  it('chỉ quản trị; không cho hủy/hoàn qua đây; đơn đã hủy thì khóa; không đổi sang chính nó', async () => {
    const admin = await makeUser(0, 'admin'), staff = await makeUser(0, 'staff'), c = await makeUser(5_000_000);
    const o = await place(c.id), x = await place(c.id);
    await expect(orders.overrideStatus(staff, o.id, 'completed', 'lý do đủ dài')).rejects.toThrow();
    await expect(orders.overrideStatus(admin, o.id, 'cancelled', 'lý do đủ dài')).rejects.toThrow(/Hủy/);
    await expect(orders.overrideStatus(admin, o.id, 'pending', 'lý do đủ dài')).rejects.toThrow(/rồi/);
    await orders.cancelOrder(c, x.id);
    await expect(orders.overrideStatus(admin, x.id, 'running', 'lý do đủ dài')).rejects.toThrow(/đã hủy/);
    expect(await statusOf(o.id)).toBe('pending');
  });
  it('đặt thẳng sang hoàn thành vẫn tính cấp bậc', async () => {
    const admin = await makeUser(0, 'admin'), c = await makeUser(50_000_000);
    const o = await place(c.id, 5_000_000);
    await orders.overrideStatus(admin, o.id, 'completed', 'Đã chạy xong ngoài hệ thống');
    expect((await query<{ level_id: string }>('select level_id from users where id=$1', [c.id]))[0].level_id).toBe('ctv');
  });
});
