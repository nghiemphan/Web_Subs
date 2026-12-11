import { query, transaction, type Tx } from './db';
import { UserError } from './errors';
import { quote } from './pricing';
import { post } from './wallet';
import { SERVICE_COLUMNS, type Service } from './catalog';
import { requireRole, type Session } from './auth';

export type Status = 'pending' | 'confirmed' | 'running' | 'completed' | 'cancelled' | 'partially_refunded';
export const STATUS_LABEL: Record<Status, string> = { pending: 'Chờ xác nhận', confirmed: 'Đã duyệt kế hoạch', running: 'Đang chạy', completed: 'Hoàn thành', cancelled: 'Đã hủy', partially_refunded: 'Đã dừng, hoàn một phần' };
export type Order = { id: string; code: string; userId: string; status: Status; quantity: number; budget: number; fee: number; total: number; targetUrl: string; note: string; createdAt: Date; priceSnapshot: Service; serviceName: string };

const COLUMNS = `id, code, user_id "userId", status, quantity, budget, fee, total, target_url "targetUrl", note, created_at "createdAt", price_snapshot "priceSnapshot", price_snapshot->>'name' "serviceName"`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new UserError('Không tìm thấy đơn.', 404);

export async function createOrder(userId: string, input: { service: string; amount: number; targetUrl: string; note: string; idempotencyKey: string }): Promise<Order> {
  if (!UUID.test(input.idempotencyKey)) throw new UserError('Yêu cầu không hợp lệ, hãy tải lại trang.');
  const url = input.targetUrl.trim();
  if (!/^https?:\/\/[^\s.]+\.\S+$/i.test(url) || url.length > 500) throw new UserError('Đường dẫn phải bắt đầu bằng http:// hoặc https://');
  return transaction(async q => {
    const existing = () => q<Order>(`select ${COLUMNS} from orders where user_id=$1 and idempotency_key=$2`, [userId, input.idempotencyKey]);
    const [done] = await existing();
    if (done) return done;
    const [s] = await q<Service>(`select ${SERVICE_COLUMNS} from services s join platforms p on p.id=s.platform_id where s.slug=$1 and s.active`, [input.service]);
    if (!s) throw new UserError('Dịch vụ này không còn nhận đơn.');
    const [{ off }] = await q<{ off: number }>('select l.discount_percent off from users u join levels l on l.id=u.level_id where u.id=$1', [userId]);
    const price = quote(s, input.amount, off);
    const [order] = await q<Order>(`insert into orders(user_id,service_id,idempotency_key,quantity,budget,fee,total,price_snapshot,target_url,note)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (user_id,idempotency_key) do nothing returning ${COLUMNS}`,
      [userId, s.id, input.idempotencyKey, input.amount, price.budget, price.fee, price.total, JSON.stringify({ ...s, discountPercent: off }), url, input.note.trim().slice(0, 500)]);
    if (!order) return (await existing())[0];
    await post(q, { userId, amount: -order.total, kind: 'order', refId: order.id, note: order.code });
    await q(`insert into order_events(order_id,actor_id,to_status) values ($1,$2,'pending')`, [order.id, userId]);
    return order;
  });
}

// Bộ lọc dùng chung cho danh sách đơn của khách và của quản trị. Ngày tính theo giờ Việt Nam.
export type OrderFilter = { status?: Status; q?: string; from?: string; to?: string };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export function parseFilter(p: Record<string, string | undefined>): OrderFilter {
  const f: OrderFilter = {};
  if (p.tt && p.tt in STATUS_LABEL) f.status = p.tt as Status;
  const q = p.q?.trim().slice(0, 100);
  if (q) f.q = q;
  if (p.tu && DAY.test(p.tu) && !isNaN(Date.parse(p.tu))) f.from = p.tu;
  if (p.den && DAY.test(p.den) && !isNaN(Date.parse(p.den))) f.to = p.den;
  return f;
}
// Trả về điều kiện SQL cho bảng orders có bí danh o; params được nối thêm vào mảng truyền vào.
export function filterSql(f: OrderFilter, params: unknown[], searchEmail = false) {
  const where: string[] = [];
  const add = (v: unknown) => { params.push(v); return '$' + params.length; };
  if (f.status) where.push('o.status=' + add(f.status));
  if (f.q) {
    const like = add('%' + f.q.replace(/[\\%_]/g, m => '\\' + m) + '%');
    where.push(searchEmail ? `(o.code ilike ${like} or u.email ilike ${like} or o.target_url ilike ${like})` : `(o.code ilike ${like} or o.target_url ilike ${like} or o.price_snapshot->>'name' ilike ${like})`);
  }
  if (f.from) where.push(`o.created_at >= (${add(f.from)}::date)::timestamp at time zone 'Asia/Ho_Chi_Minh'`);
  if (f.to) where.push(`o.created_at < (${add(f.to)}::date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'`);
  return where;
}
const O_COLUMNS = COLUMNS.split(', ').map(c => 'o.' + c).join(', ');
export const PAGE_SIZE = 20;
export function listOrders(userId: string, filter: OrderFilter = {}, page = 1) {
  const params: unknown[] = [userId];
  const where = ['o.user_id=$1', ...filterSql(filter, params)];
  params.push((Math.max(1, Math.floor(page) || 1) - 1) * PAGE_SIZE);
  return query<Order>(`select ${O_COLUMNS} from orders o where ${where.join(' and ')} order by o.created_at desc limit ${PAGE_SIZE} offset $${params.length}`, params);
}

// Khách chỉ thấy đơn của mình; nhân viên đã bật 2 lớp thấy mọi đơn.
const canSee = (who: Session, ownerId: string) => ownerId === who.id || (who.role !== 'customer' && who.totpEnabled);

export async function getOrder(who: Session, id: string) {
  const [o] = UUID.test(id) ? await query<Order>(`select ${COLUMNS} from orders where id=$1`, [id]) : [];
  if (!o || !canSee(who, o.userId)) throw notFound();
  const events = await query<{ toStatus: Status; refundAmount: number; note: string; createdAt: Date }>(
    'select to_status "toStatus", refund_amount "refundAmount", note, created_at "createdAt" from order_events where order_id=$1 order by created_at', [id]);
  return { ...o, events };
}

async function lock(q: Tx, who: Session, id: string) {
  const [o] = UUID.test(id) ? await q<Order>(`select ${COLUMNS} from orders where id=$1 for update`, [id]) : [];
  if (!o || !canSee(who, o.userId)) throw notFound();
  return o;
}
async function move(q: Tx, who: Session, o: Order, to: Status, refund = 0, note = '') {
  await q('update orders set status=$2, updated_at=now() where id=$1', [o.id, to]);
  const [e] = await q<{ id: string }>('insert into order_events(order_id,actor_id,from_status,to_status,refund_amount,note) values ($1,$2,$3,$4,$5,$6) returning id', [o.id, who.id, o.status, to, refund, note]);
  if (refund) await post(q, { userId: o.userId, amount: refund, kind: 'refund', refId: e.id, note: o.code });
  if (who.id !== o.userId) await q(`insert into audit_logs(actor_id,action,target,before,after) values ($1,'order.status',$2,$3,$4)`, [who.id, o.code, { status: o.status }, { status: to, refund }]);
}

export async function cancelOrder(who: Session, id: string) {
  await transaction(async q => {
    const o = await lock(q, who, id);
    const allowed = who.role === 'customer' ? ['pending'] : ['pending', 'confirmed'];
    if (!allowed.includes(o.status)) throw new UserError('Đơn ở trạng thái này không hủy được. Hãy liên hệ hỗ trợ.');
    await move(q, who, o, 'cancelled', o.total);
  });
}
const NEXT: Partial<Record<Status, Status>> = { pending: 'confirmed', confirmed: 'running', running: 'completed' };
export async function setStatus(who: Session, id: string, to: Status) {
  requireRole(who, 'staff');
  await transaction(async q => {
    const o = await lock(q, who, id);
    if (NEXT[o.status] !== to) throw new UserError('Không thể chuyển trạng thái như vậy.');
    await move(q, who, o, to);
  });
}
export async function partialRefund(who: Session, id: string, amount: number, note: string) {
  requireRole(who, 'admin');
  await transaction(async q => {
    const o = await lock(q, who, id);
    if (o.status !== 'running') throw new UserError('Chỉ hoàn một phần khi đơn đang chạy.');
    if (!Number.isInteger(amount) || amount < 1 || amount > o.total) throw new UserError('Số tiền hoàn không hợp lệ.');
    await move(q, who, o, 'partially_refunded', amount, note.slice(0, 500));
  });
}
