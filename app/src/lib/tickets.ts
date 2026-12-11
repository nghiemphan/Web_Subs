import { query, transaction } from './db';
import { UserError } from './errors';
import { limit } from './rate-limit';
import { sendMail, appUrl } from './mail';
import type { Session } from './auth';

export type Ticket = { id: string; userId: string; subject: string; status: 'open' | 'answered' | 'closed'; updatedAt: Date };
const COLUMNS = `id, user_id "userId", subject, status, updated_at "updatedAt"`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isStaff = (who: Session) => who.role !== 'customer' && who.totpEnabled;
function clean(body: string) {
  const text = body.trim().slice(0, 4000);
  if (!text) throw new UserError('Nhập nội dung.');
  return text;
}

export async function createTicket(userId: string, input: { subject: string; body: string }) {
  const subject = input.subject.trim().slice(0, 150);
  if (subject.length < 3) throw new UserError('Nhập tiêu đề.');
  const body = clean(input.body);
  await limit('ticket:' + userId, 5, 3600);
  return transaction(async q => {
    const [t] = await q<{ id: string }>('insert into tickets(user_id,subject) values ($1,$2) returning id', [userId, subject]);
    await q('insert into ticket_messages(ticket_id,author_id,body) values ($1,$2,$3)', [t.id, userId, body]);
    return t.id;
  });
}
export const listTickets = (who: Session) => isStaff(who)
  ? query<Ticket>(`select ${COLUMNS} from tickets order by (status='open') desc, updated_at desc limit 50`)
  : query<Ticket>(`select ${COLUMNS} from tickets where user_id=$1 order by updated_at desc limit 50`, [who.id]);

async function find(who: Session, id: string) {
  const [t] = UUID.test(id) ? await query<Ticket>(`select ${COLUMNS} from tickets where id=$1`, [id]) : [];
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
  if (staff) {
    const [u] = await query<{ email: string }>('select email from users where id=$1', [t.userId]);
    await sendMail(u.email, 'Có trả lời cho yêu cầu hỗ trợ', 'Xem tại ' + appUrl('/ho-tro/' + id)).catch(console.error);
  }
}
export async function closeTicket(who: Session, id: string) {
  await find(who, id);
  await query(`update tickets set status='closed', updated_at=now() where id=$1`, [id]);
}
