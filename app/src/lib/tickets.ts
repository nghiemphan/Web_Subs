import { query, transaction } from './db';
import { UserError } from './errors';
import { limit } from './rate-limit';
import { sendMail, appUrl } from './mail';
import { alertAdmins } from './alerts';
import type { Session } from './auth';

export type Ticket = { id: string; userId: string; subject: string; status: 'open' | 'answered' | 'closed'; updatedAt: Date; orderId: string | null; orderCode: string | null };
const COLUMNS = `t.id, t.user_id "userId", t.subject, t.status, t.updated_at "updatedAt", t.order_id "orderId", o.code "orderCode"`;
const FROM = 'tickets t left join orders o on o.id=t.order_id';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isStaff = (who: Session) => who.role !== 'customer' && who.totpEnabled;
function clean(body: string) {
  const text = body.trim().slice(0, 4000);
  if (!text) throw new UserError('Nhập nội dung.');
  return text;
}

export async function createTicket(userId: string, input: { subject: string; body: string; orderId?: string }) {
  const subject = input.subject.trim().slice(0, 150);
  if (subject.length < 3) throw new UserError('Nhập tiêu đề.');
  const body = clean(input.body);
  await limit('ticket:' + userId, 5, 3600);
  return transaction(async q => {
    // Chỉ gắn được đơn của chính khách.
    let orderId: string | null = null;
    if (input.orderId) {
      const [o] = UUID.test(input.orderId) ? await q<{ id: string }>('select id from orders where id=$1 and user_id=$2', [input.orderId, userId]) : [];
      if (!o) throw new UserError('Không tìm thấy đơn này trong tài khoản của bạn.');
      orderId = o.id;
    }
    const [t] = await q<{ id: string }>('insert into tickets(user_id,subject,order_id) values ($1,$2,$3) returning id', [userId, subject, orderId]);
    await q('insert into ticket_messages(ticket_id,author_id,body) values ($1,$2,$3)', [t.id, userId, body]);
    return t.id;
  }).then(async id => { await alertAdmins(`💬 Yêu cầu hỗ trợ mới: ${subject}\n${appUrl('/ho-tro/' + id)}`); return id; });
}
export const listTickets = (who: Session) => isStaff(who)
  ? query<Ticket>(`select ${COLUMNS} from ${FROM} order by (t.status='open') desc, t.updated_at desc limit 50`)
  : query<Ticket>(`select ${COLUMNS} from ${FROM} where t.user_id=$1 order by t.updated_at desc limit 50`, [who.id]);
// Yêu cầu hỗ trợ gắn với một đơn; quyền xem đơn đã được kiểm tra ở nơi gọi.
export const ticketsForOrder = (orderId: string) =>
  query<Ticket>(`select ${COLUMNS} from ${FROM} where t.order_id=$1 order by t.created_at desc`, [orderId]);

async function find(who: Session, id: string) {
  const [t] = UUID.test(id) ? await query<Ticket>(`select ${COLUMNS} from ${FROM} where t.id=$1`, [id]) : [];
  if (!t || (t.userId !== who.id && !isStaff(who))) throw new UserError('Không tìm thấy yêu cầu.', 404);
  return t;
}
export async function getTicket(who: Session, id: string) {
  const t = await find(who, id);
  const messages = await query<{ body: string; fromStaff: boolean; createdAt: Date }>(
    'select body, author_id<>$2 "fromStaff", created_at "createdAt" from ticket_messages where ticket_id=$1 order by created_at', [id, t.userId]);
  return { ...t, messages };
}
export async function replyTicket(who: Session, id: string, body: string) {
  const t = await find(who, id), text = clean(body);
  await limit('reply:' + who.id, 30, 600);
  const staff = t.userId !== who.id;
  await transaction(async q => {
    const rows = await q(`update tickets set status=$2, updated_at=now() where id=$1 and status<>'closed' returning id`, [id, staff ? 'answered' : 'open']);
    if (!rows.length) throw new UserError('Yêu cầu này đã đóng.');
    await q('insert into ticket_messages(ticket_id,author_id,body) values ($1,$2,$3)', [id, who.id, text]);
  });
  if (!staff) await alertAdmins(`💬 Khách trả lời: ${t.subject}\n${appUrl('/ho-tro/' + id)}`);
  if (staff) {
    const [u] = await query<{ email: string }>('select email from users where id=$1', [t.userId]);
    await sendMail(u.email, 'Có trả lời cho yêu cầu hỗ trợ', 'Xem tại ' + appUrl('/ho-tro/' + id)).catch(console.error);
  }
}
export async function closeTicket(who: Session, id: string) {
  await find(who, id);
  await query(`update tickets set status='closed', updated_at=now() where id=$1`, [id]);
}
