import { afterAll, describe, expect, it } from 'vitest';
import { createTicket, getTicket, listTickets, replyTicket, closeTicket } from '@/lib/tickets';
import { close } from '@/lib/db';
import { closeRedis, redis } from '@/lib/redis';
import { makeUser } from './helpers';

afterAll(async () => { await close(); await closeRedis(); });

describe('hỗ trợ', () => {
  it('khách tạo, nhân viên trả lời, khách nhận thư', async () => {
    const c = await makeUser(), s = await makeUser(0, 'staff');
    const id = await createTicket(c.id, { subject: 'Đơn chậm', body: 'Xin kiểm tra' });
    await redis().del('mail:queue');
    await replyTicket(s, id, 'Đang xử lý');
    const t = await getTicket(c, id);
    expect(t.status).toBe('answered');
    expect(t.messages.map(m => m.body)).toEqual(['Xin kiểm tra', 'Đang xử lý']);
    expect(await redis().llen('mail:queue')).toBe(1);
    expect((await listTickets(c)).map(x => x.id)).toEqual([id]);
  });
  it('người khác không xem hay trả lời được', async () => {
    const c = await makeUser(), other = await makeUser();
    const id = await createTicket(c.id, { subject: 'Riêng tư', body: 'abc' });
    await expect(getTicket(other, id)).rejects.toThrow('Không tìm thấy');
    await expect(replyTicket(other, id, 'x')).rejects.toThrow('Không tìm thấy');
  });
  it('yêu cầu đã đóng thì không trả lời thêm; nội dung trống bị từ chối', async () => {
    const c = await makeUser();
    await expect(createTicket(c.id, { subject: '', body: 'x' })).rejects.toThrow('tiêu đề');
    const id = await createTicket(c.id, { subject: 'Hỏi giá', body: 'x' });
    await closeTicket(c, id);
    await expect(replyTicket(c, id, 'thêm')).rejects.toThrow('đã đóng');
  });
});
