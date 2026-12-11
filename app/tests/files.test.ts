import { describe, it, expect, afterAll } from 'vitest';
import { close, query } from '@/lib/db';
import * as orders from '@/lib/orders';
import { detect, readUpload, safeName } from '@/lib/files';
import { GET } from '@/app/api/files/[id]/route';
import { makeUser } from './helpers';
afterAll(close);

const PDF = Buffer.from('%PDF-1.4\n%test\n');
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const place = (userId: string) => orders.createOrder(userId, { service: 'fb-follow', amount: 1_000_000, targetUrl: 'https://facebook.com/shop', note: '', idempotencyKey: crypto.randomUUID() });

describe('nhận diện tệp', () => {
  it('theo nội dung, không theo đuôi tên', () => {
    expect(detect('bao-cao.pdf', PDF)).toBe('application/pdf');
    expect(detect('anh.png', PNG)).toBe('image/png');
    expect(() => detect('bao-cao.pdf', Buffer.from('<script>alert(1)</script>'))).toThrow();
    expect(() => detect('trang.html', Buffer.from('<html>'))).toThrow();
    expect(() => detect('anh.pdf', PDF, ['image/png'])).toThrow();
  });
  it('làm sạch tên tệp', () => expect(safeName('../../a"b\n.pdf')).toBe('.._.._a_b_.pdf'));
  it('từ chối tệp quá 5 MB và tệp rỗng', async () => {
    await expect(readUpload(new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'x.pdf'))).rejects.toThrow('5 MB');
    await expect(readUpload(new File([], 'x.pdf'))).rejects.toThrow();
  });
});

describe('báo cáo đính kèm đơn', () => {
  it('nhân viên đính kèm, chủ đơn xem được, người khác không', async () => {
    const staff = await makeUser(0, 'staff'), owner = await makeUser(5_000_000), other = await makeUser(0);
    const o = await place(owner.id);
    await expect(orders.addOrderFile(owner, o.id, { name: 'x.pdf', data: PDF, mime: 'application/pdf' })).rejects.toThrow();
    const fileId = await orders.addOrderFile(staff, o.id, { name: 'bao-cao.pdf', data: PDF, mime: 'application/pdf' }, 'Tuần 1');
    expect((await orders.getOrder(owner, o.id)).files).toMatchObject([{ fileId, name: 'bao-cao.pdf', note: 'Tuần 1', size: PDF.length }]);
    expect((await orders.readFile(owner, fileId))?.data.equals(PDF)).toBe(true);
    expect(await orders.readFile(other, fileId)).toBeNull();
    expect(await orders.readFile(null, fileId)).toBeNull();
    expect(await orders.readFile(owner, 'khong-phai-uuid')).toBeNull();
  });
  it('gỡ tệp thì không tải được nữa, nhật ký ghi lại', async () => {
    const staff = await makeUser(0, 'staff'), owner = await makeUser(5_000_000);
    const o = await place(owner.id);
    const fileId = await orders.addOrderFile(staff, o.id, { name: 'a.pdf', data: PDF, mime: 'application/pdf' });
    await orders.removeOrderFile(staff, o.id, fileId);
    expect((await orders.getOrder(owner, o.id)).files).toEqual([]);
    expect(await orders.readFile(owner, fileId)).toBeNull();
    expect((await query(`select 1 from audit_logs where action='order.file.remove' and target=$1`, [o.code])).length).toBe(1);
  });
  it('đường tải về trả 404 khi chưa đăng nhập và header an toàn với tệp công khai', async () => {
    const res = await GET(new Request('http://x'), { params: Promise.resolve({ id: crypto.randomUUID() }) });
    expect(res.status).toBe(404);
    const [{ id }] = await query<{ id: string }>(`insert into files(name,mime,size,sha256,data,public) values ('logo.png','image/png',12,'abc',$1,true) returning id`, [PNG]);
    const ok = await GET(new Request('http://x'), { params: Promise.resolve({ id }) });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toBe('image/png');
    expect(ok.headers.get('content-security-policy')).toContain('sandbox');
    expect(ok.headers.get('x-content-type-options')).toBe('nosniff');
  });
});
