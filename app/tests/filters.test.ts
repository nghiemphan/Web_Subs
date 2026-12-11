import { describe, it, expect, afterAll } from 'vitest';
import { query, close } from '@/lib/db';
import * as orders from '@/lib/orders';
import { allOrders } from '@/lib/admin';
import { makeUser } from './helpers';
afterAll(close);

const place = (userId: string, extra = {}) => orders.createOrder(userId, { service: 'fb-follow', amount: 1_000_000, targetUrl: 'https://facebook.com/shop', note: '', idempotencyKey: crypto.randomUUID(), ...extra });

describe('lọc đơn', () => {
  it('đọc tham số an toàn, bỏ giá trị sai', () => {
    expect(orders.parseFilter({ tt: 'running', q: '  DH1  ', tu: '2026-01-31', den: '2026-02-30x' })).toEqual({ status: 'running', q: 'DH1', from: '2026-01-31' });
    expect(orders.parseFilter({ tt: 'xoa-het', tu: "2026-01-01' or 1=1" })).toEqual({});
  });

  it('khách lọc theo trạng thái, mã đơn, ngày', async () => {
    const u = await makeUser(10_000_000);
    const a = await place(u.id), b = await place(u.id, { targetUrl: 'https://tiktok.com/@shop' });
    await orders.cancelOrder(u, a.id);
    expect((await orders.listOrders(u.id, { status: 'cancelled' })).map(o => o.id)).toEqual([a.id]);
    expect((await orders.listOrders(u.id, { q: b.code })).map(o => o.id)).toEqual([b.id]);
    expect((await orders.listOrders(u.id, { q: 'tiktok' })).map(o => o.id)).toEqual([b.id]);
    await query(`update orders set created_at='2025-03-10 23:30:00+07' where id=$1`, [a.id]);
    expect((await orders.listOrders(u.id, { from: '2025-03-10', to: '2025-03-10' })).map(o => o.id)).toEqual([a.id]);
    expect(await orders.listOrders(u.id, { from: '2025-03-11', to: '2025-03-11' })).toEqual([]);
  });

  it('ký tự % và _ được tìm đúng nghĩa đen', async () => {
    const u = await makeUser(5_000_000);
    await place(u.id);
    expect(await orders.listOrders(u.id, { q: '%' })).toEqual([]);
  });

  it('khách không thấy đơn người khác dù tìm đúng mã', async () => {
    const u = await makeUser(5_000_000), other = await makeUser(0);
    const o = await place(u.id);
    expect(await orders.listOrders(other.id, { q: o.code })).toEqual([]);
  });

  it('quản trị tìm theo email khách', async () => {
    const staff = await makeUser(0, 'staff');
    const u = await makeUser(5_000_000);
    const [{ email }] = await query<{ email: string }>('select email from users where id=$1', [u.id]);
    const o = await place(u.id);
    expect((await allOrders(staff, { q: email })).map(x => x.id)).toEqual([o.id]);
    await expect(allOrders(u, {})).rejects.toThrow();
  });
});
