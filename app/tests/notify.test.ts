import { describe, it, expect, afterAll } from 'vitest';
import { close, query } from '@/lib/db';
import { closeRedis } from '@/lib/redis';
import * as orders from '@/lib/orders';
import { emailOf, mailsTo, makeUser } from './helpers';
afterAll(async () => { await close(); await closeRedis(); });

const place = (userId: string, key = crypto.randomUUID()) => orders.createOrder(userId, { service: 'fb-follow', amount: 1_000_000, targetUrl: 'https://facebook.com/shop', note: '', idempotencyKey: key });

describe('thư báo trạng thái đơn', () => {
  it('gửi khi tạo, duyệt, chạy, hoàn thành; bấm trùng chỉ một thư', async () => {
    const staff = await makeUser(0, 'staff'), c = await makeUser(5_000_000), email = await emailOf(c.id);
    const key = crypto.randomUUID();
    const o = await place(c.id, key); await place(c.id, key);
    for (const to of ['confirmed', 'running', 'completed'] as const) await orders.setStatus(staff, o.id, to);
    const subjects = (await mailsTo(email)).map(m => m.subject);
    expect(subjects).toEqual([`${o.code}: Chờ xác nhận`, `${o.code}: Đã duyệt kế hoạch`, `${o.code}: Đang chạy`, `${o.code}: Hoàn thành`]);
    expect((await mailsTo(email))[0].text).toContain('/don-hang/' + o.id);
  });
  it('báo số tiền hoàn khi hủy và khi hoàn một phần', async () => {
    const admin = await makeUser(0, 'admin'), c = await makeUser(5_000_000), email = await emailOf(c.id);
    const a = await place(c.id);
    await orders.cancelOrder(c, a.id);
    const b = await place(c.id);
    await orders.setStatus(admin, b.id, 'confirmed'); await orders.setStatus(admin, b.id, 'running');
    await orders.partialRefund(admin, b.id, 300_000, 'dừng sớm');
    const mails = await mailsTo(email);
    expect(mails.find(m => m.subject === `${a.code}: Đã hủy`)?.text).toContain('1.150.000 ₫');
    expect(mails.find(m => m.subject.startsWith(b.code + ': Đã dừng'))?.text).toContain('300.000 ₫');
  });
  it('thao tác lỗi thì không gửi thư; tài khoản đã khóa không nhận thư', async () => {
    const staff = await makeUser(0, 'staff'), c = await makeUser(5_000_000), email = await emailOf(c.id);
    const o = await place(c.id);
    await expect(orders.setStatus(staff, o.id, 'completed')).rejects.toThrow();
    expect((await mailsTo(email)).length).toBe(1);
    await query(`update users set status='locked' where id=$1`, [c.id]);
    await orders.setStatus(staff, o.id, 'confirmed');
    expect((await mailsTo(email)).length).toBe(1);
  });
  it('báo khi có báo cáo mới', async () => {
    const staff = await makeUser(0, 'staff'), c = await makeUser(5_000_000), email = await emailOf(c.id);
    const o = await place(c.id);
    await orders.addOrderFile(staff, o.id, { name: 'tuan-1.pdf', data: Buffer.from('%PDF-1.4'), mime: 'application/pdf' });
    expect((await mailsTo(email)).at(-1)?.text).toContain('tuan-1.pdf');
  });
});
