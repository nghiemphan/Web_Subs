import { describe, it, expect, afterAll } from 'vitest';
import { close, query } from '@/lib/db';
import * as orders from '@/lib/orders';
import { allOrders } from '@/lib/admin';
import { makeUser } from './helpers';
afterAll(close);

const place = (userId: string) => orders.createOrder(userId, { service: 'fb-follow', amount: 1_000_000, targetUrl: 'https://facebook.com/shop', note: '', idempotencyKey: crypto.randomUUID() });

describe('giao việc', () => {
  it('nhân viên tự nhận và trả đơn, không giành đơn của người khác', async () => {
    const a = await makeUser(0, 'staff'), b = await makeUser(0, 'staff'), c = await makeUser(5_000_000);
    const o = await place(c.id);
    await orders.assignOrder(a, o.id, a.id);
    expect((await orders.staffInfo(a, o.id)).assignedTo).toBe(a.id);
    await expect(orders.assignOrder(b, o.id, b.id)).rejects.toThrow(/đã có người phụ trách/);
    await orders.assignOrder(a, o.id, null);
    await orders.assignOrder(b, o.id, b.id);
    expect((await orders.staffInfo(a, o.id)).assignedTo).toBe(b.id);
  });
  it('nhân viên không giao cho người khác và không trả đơn của người khác', async () => {
    const a = await makeUser(0, 'staff'), b = await makeUser(0, 'staff'), c = await makeUser(5_000_000);
    const o = await place(c.id);
    await expect(orders.assignOrder(a, o.id, b.id)).rejects.toThrow(/quản trị/);
    await orders.assignOrder(b, o.id, b.id);
    await expect(orders.assignOrder(a, o.id, null)).rejects.toThrow(/của mình/);
    await orders.assignOrder(b, o.id, null);
    expect((await orders.staffInfo(a, o.id)).assignedTo).toBeNull();
  });
  it('quản trị giao cho nhân viên; không giao cho khách; nhật ký ghi lại', async () => {
    const admin = await makeUser(0, 'admin'), s = await makeUser(0, 'staff'), c = await makeUser(5_000_000);
    const o = await place(c.id);
    await expect(orders.assignOrder(admin, o.id, c.id)).rejects.toThrow(/nhân viên/);
    await orders.assignOrder(admin, o.id, s.id);
    expect((await allOrders(s, { assignee: 'me' })).map(x => x.id)).toContain(o.id);
    expect((await allOrders(s, { assignee: 'none' })).map(x => x.id)).not.toContain(o.id);
    expect((await query(`select 1 from audit_logs where action='order.assign' and target=$1`, [o.code])).length).toBe(1);
  });
  it('khách không gọi được giao việc và ghi chú', async () => {
    const c = await makeUser(5_000_000);
    const o = await place(c.id);
    await expect(orders.assignOrder(c, o.id, c.id)).rejects.toThrow();
    await expect(orders.addNote(c, o.id, 'x')).rejects.toThrow();
    await expect(orders.staffInfo(c, o.id)).rejects.toThrow();
  });
  it('ghi chú nội bộ lưu theo thứ tự, không lộ ra trang khách', async () => {
    const s = await makeUser(0, 'staff'), c = await makeUser(5_000_000);
    const o = await place(c.id);
    await orders.addNote(s, o.id, 'Khách cần chạy trước thứ 6');
    await orders.addNote(s, o.id, 'Đã gọi xác nhận');
    await expect(orders.addNote(s, o.id, '   ')).rejects.toThrow();
    expect((await orders.staffInfo(s, o.id)).notes.map(n => n.body)).toEqual(['Khách cần chạy trước thứ 6', 'Đã gọi xác nhận']);
    expect(JSON.stringify(await orders.getOrder(c, o.id))).not.toContain('thứ 6');
  });
  it('bộ lọc người phụ trách chỉ dành cho trang quản trị', () => {
    expect(orders.parseFilter({ nv: 'me' })).toEqual({});
    expect(orders.parseFilter({ nv: 'me' }, true)).toEqual({ assignee: 'me' });
    expect(orders.parseFilter({ nv: 'x; drop' }, true)).toEqual({});
  });
});
