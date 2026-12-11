import { describe, it, expect, afterAll } from 'vitest';
import { query, close } from '@/lib/db';
import * as orders from '@/lib/orders';
import { makeUser, balanceOf, mismatches } from './helpers';
afterAll(close);

const input = (extra = {}) => ({ service: 'fb-follow', amount: 1_000_000, targetUrl: 'https://facebook.com/shop', note: '', idempotencyKey: crypto.randomUUID(), ...extra });

describe('đặt đơn', () => {
  it('máy chủ tính giá, trừ ví, chụp lại giá', async () => {
    const u = await makeUser(2_000_000);
    const o = await orders.createOrder(u.id, input());
    expect(o.total).toBe(1_150_000);
    expect(await balanceOf(u.id)).toBe(850_000);
    expect((await orders.getOrder(u, o.id)).priceSnapshot).toMatchObject({ feePercent: 15 });
  });
  it('áp ưu đãi cấp bậc lên phí', async () => {
    const u = await makeUser(2_000_000);
    await query(`update users set level_id='agency' where id=$1`, [u.id]);
    expect((await orders.createOrder(u.id, input())).total).toBe(1_135_000);
  });
  it('không đủ tiền thì không có đơn, ví giữ nguyên', async () => {
    const u = await makeUser(100_000);
    await expect(orders.createOrder(u.id, input())).rejects.toThrow(/không đủ/);
    expect(await balanceOf(u.id)).toBe(100_000);
    expect(await orders.listOrders(u.id)).toEqual([]);
  });
  it('bấm nhiều lần chỉ ra một đơn', async () => {
    const u = await makeUser(10_000_000), body = input();
    const r = await Promise.all(Array.from({ length: 10 }, () => orders.createOrder(u.id, body)));
    expect(new Set(r.map(o => o.id)).size).toBe(1);
    expect(await balanceOf(u.id)).toBe(8_850_000);
  });
  it('100 lệnh đồng thời không làm sai số dư', async () => {
    const u = await makeUser(1_150_000 * 30);
    const r = await Promise.allSettled(Array.from({ length: 100 }, () => orders.createOrder(u.id, input())));
    expect(r.filter(x => x.status === 'fulfilled').length).toBe(30);
    expect(await balanceOf(u.id)).toBe(0);
    expect(await mismatches()).toEqual([]);
  }, 30000);
  it('từ chối dịch vụ ẩn và đường dẫn lạ', async () => {
    const u = await makeUser(2_000_000);
    await expect(orders.createOrder(u.id, input({ service: 'khong-co' }))).rejects.toThrow(/không còn/);
    await expect(orders.createOrder(u.id, input({ targetUrl: 'javascript:alert(1)' }))).rejects.toThrow(/Đường dẫn/);
  });
});

describe('trạng thái, hủy, hoàn', () => {
  it('khách không xem hay hủy được đơn của người khác', async () => {
    const a = await makeUser(2_000_000), b = await makeUser();
    const o = await orders.createOrder(a.id, input());
    await expect(orders.getOrder(b, o.id)).rejects.toMatchObject({ status: 404 });
    await expect(orders.cancelOrder(b, o.id)).rejects.toMatchObject({ status: 404 });
    expect(await orders.listOrders(b.id)).toEqual([]);
  });
  it('hủy khi chờ xác nhận: hoàn đủ, chỉ một lần', async () => {
    const u = await makeUser(2_000_000);
    const o = await orders.createOrder(u.id, input());
    const r = await Promise.allSettled([orders.cancelOrder(u, o.id), orders.cancelOrder(u, o.id)]);
    expect(r.filter(x => x.status === 'fulfilled').length).toBe(1);
    expect(await balanceOf(u.id)).toBe(2_000_000);
  });
  it('đã duyệt thì khách không tự hủy; nhân viên hủy được và hoàn đủ', async () => {
    const u = await makeUser(2_000_000), staff = await makeUser(0, 'staff');
    const o = await orders.createOrder(u.id, input());
    await orders.setStatus(staff, o.id, 'confirmed');
    await expect(orders.cancelOrder(u, o.id)).rejects.toThrow(/không hủy được/);
    await orders.cancelOrder(staff, o.id);
    expect(await balanceOf(u.id)).toBe(2_000_000);
  });
  it('đi một chiều; khách không đổi được trạng thái', async () => {
    const u = await makeUser(2_000_000), staff = await makeUser(0, 'staff');
    const o = await orders.createOrder(u.id, input());
    await expect(orders.setStatus(staff, o.id, 'completed')).rejects.toThrow(/Không thể/);
    await expect(orders.setStatus(u, o.id, 'confirmed')).rejects.toMatchObject({ status: 403 });
  });
  it('hoàn một phần: chỉ quản trị, khi đang chạy, không quá tổng', async () => {
    const u = await makeUser(2_000_000), staff = await makeUser(0, 'staff'), admin = await makeUser(0, 'admin');
    const o = await orders.createOrder(u.id, input());
    await orders.setStatus(staff, o.id, 'confirmed');
    await orders.setStatus(staff, o.id, 'running');
    await expect(orders.partialRefund(staff, o.id, 100_000, 'x')).rejects.toMatchObject({ status: 403 });
    await expect(orders.partialRefund(admin, o.id, 9_000_000, 'x')).rejects.toThrow(/Số tiền/);
    await orders.partialRefund(admin, o.id, 400_000, 'dừng sớm');
    await expect(orders.partialRefund(admin, o.id, 400_000, 'x')).rejects.toThrow();
    expect(await balanceOf(u.id)).toBe(1_250_000);
    expect(await mismatches()).toEqual([]);
  });
});
