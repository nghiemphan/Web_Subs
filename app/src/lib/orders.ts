import { query, transaction, type Tx } from './db';
import { UserError } from './errors';
import { quote } from './pricing';
import { post } from './wallet';
import { SERVICE_COLUMNS, type Service } from './catalog';
import { requireRole, type Session } from './auth';
import { storeFile } from './files';
import { appUrl, sendMail } from './mail';
import { announceUpgrade, upgradeLevel } from './levels';
import { alertAdmins } from './alerts';
import { money } from './pricing';

export type Status = 'pending' | 'confirmed' | 'running' | 'completed' | 'cancelled' | 'partially_refunded';
export const STATUS_LABEL: Record<Status, string> = { pending: 'Chờ xác nhận', confirmed: 'Đã duyệt kế hoạch', running: 'Đang chạy', completed: 'Hoàn thành', cancelled: 'Đã hủy', partially_refunded: 'Đã dừng, hoàn một phần' };
export type Order = { id: string; code: string; userId: string; status: Status; quantity: number; budget: number; fee: number; total: number; targetUrl: string; note: string; createdAt: Date; priceSnapshot: Service; serviceName: string };

const COLUMNS = `id, code, user_id "userId", status, quantity, budget, fee, total, target_url "targetUrl", note, created_at "createdAt", price_snapshot "priceSnapshot", price_snapshot->>'name' "serviceName"`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = () => new UserError('Không tìm thấy đơn.', 404);

// Thư báo cho khách, gửi sau khi giao dịch đã lưu. Lỗi gửi thư không làm hỏng thao tác chính.
const STATUS_MAIL: Partial<Record<Status, string>> = {
  pending: 'Chúng tôi đã nhận đơn và sẽ liên hệ để chốt kế hoạch.',
  confirmed: 'Kế hoạch cho đơn đã được duyệt.',
  running: 'Đơn đã bắt đầu chạy.',
  completed: 'Đơn đã hoàn thành. Cảm ơn bạn đã tin dùng.',
  cancelled: 'Đơn đã hủy và tiền đã hoàn về ví.',
  partially_refunded: 'Đơn đã dừng và được hoàn một phần.',
};
export async function notifyCustomer(orderId: string, subject: string, body: string) {
  try {
    const [o] = await query<{ email: string; code: string; status: string }>(`select u.email, o.code, u.status from orders o join users u on u.id=o.user_id where o.id=$1`, [orderId]);
    if (!o || o.status !== 'active') return;
    await sendMail(o.email, `${o.code}: ${subject}`, `${body}\n\nXem chi tiết: ${appUrl('/don-hang/' + orderId)}`);
  } catch (e) { console.error('notify', e); }
}
const notifyStatus = (orderId: string, to: Status, refund = 0, note = '') =>
  notifyCustomer(orderId, STATUS_LABEL[to], STATUS_MAIL[to]! + (refund ? ` Số tiền hoàn: ${money(refund)}.` : '') + (note ? `\n\nGhi chú: ${note}` : ''));
// Ghi chú kèm khi đổi trạng thái: khách thấy trong tiến độ đơn và trong thư báo.
const cleanNote = (note = '') => note.trim().slice(0, 500);

export async function createOrder(userId: string, input: { service: string; amount: number; targetUrl: string; note: string; idempotencyKey: string }): Promise<Order> {
  if (!UUID.test(input.idempotencyKey)) throw new UserError('Yêu cầu không hợp lệ, hãy tải lại trang.');
  const url = input.targetUrl.trim();
  if (!/^https?:\/\/[^\s.]+\.\S+$/i.test(url) || url.length > 500) throw new UserError('Đường dẫn phải bắt đầu bằng http:// hoặc https://');
  let created = false;
  const order = await transaction(async q => {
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
    created = true;
    return order;
  });
  if (created) {
    await notifyStatus(order.id, 'pending');
    await alertAdmins(`🛒 Đơn mới ${order.code}: ${order.serviceName}, ${money(order.total)}\n${appUrl('/don-hang/' + order.id)}`);
  }
  return order;
}

// Bộ lọc dùng chung cho danh sách đơn của khách và của quản trị. Ngày tính theo giờ Việt Nam.
// assignee chỉ dùng ở trang quản trị: 'me', 'none' hoặc mã nhân viên.
export type OrderFilter = { status?: Status; q?: string; from?: string; to?: string; assignee?: string };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export function parseFilter(p: Record<string, string | undefined>, staff = false): OrderFilter {
  const f: OrderFilter = {};
  if (p.tt && p.tt in STATUS_LABEL) f.status = p.tt as Status;
  const q = p.q?.trim().slice(0, 100);
  if (q) f.q = q;
  if (p.tu && DAY.test(p.tu) && !isNaN(Date.parse(p.tu))) f.from = p.tu;
  if (p.den && DAY.test(p.den) && !isNaN(Date.parse(p.den))) f.to = p.den;
  if (staff && (p.nv === 'me' || p.nv === 'none' || (p.nv && UUID.test(p.nv)))) f.assignee = p.nv;
  return f;
}
// Trả về điều kiện SQL cho bảng orders có bí danh o; params được nối thêm vào mảng truyền vào.
export function filterSql(f: OrderFilter, params: unknown[], searchEmail = false, me?: string) {
  const where: string[] = [];
  const add = (v: unknown) => { params.push(v); return '$' + params.length; };
  if (f.status) where.push('o.status=' + add(f.status));
  if (f.q) {
    const like = add('%' + f.q.replace(/[\\%_]/g, m => '\\' + m) + '%');
    where.push(searchEmail ? `(o.code ilike ${like} or u.email ilike ${like} or o.target_url ilike ${like})` : `(o.code ilike ${like} or o.target_url ilike ${like} or o.price_snapshot->>'name' ilike ${like})`);
  }
  if (f.from) where.push(`o.created_at >= (${add(f.from)}::date)::timestamp at time zone 'Asia/Ho_Chi_Minh'`);
  if (f.to) where.push(`o.created_at < (${add(f.to)}::date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'`);
  if (f.assignee === 'none') where.push('o.assigned_to is null');
  else if (f.assignee) where.push('o.assigned_to=' + add(f.assignee === 'me' ? me : f.assignee));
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
  const files = await query<OrderFile>(`select f.file_key "fileId", f.name, f.note, f.created_at "createdAt", x.size from order_files f join files x on x.id=f.file_key::uuid
    where f.order_id=$1 and f.deleted_at is null order by f.created_at`, [id]);
  return { ...o, events, files };
}
export type OrderFile = { fileId: string; name: string; note: string; createdAt: Date; size: number };

// Nhân viên đính kèm báo cáo cho đơn; khách chỉ xem và tải.
export async function addOrderFile(who: Session, id: string, file: { name: string; data: Buffer; mime: string }, note = '') {
  requireRole(who, 'staff');
  return transaction(async q => {
    const o = await lock(q, who, id);
    const fileId = await storeFile(q, { ...file, uploadedBy: who.id });
    await q('insert into order_files(order_id,file_key,uploaded_by,name,note) values ($1,$2,$3,$4,$5)', [o.id, fileId, who.id, file.name, note.trim().slice(0, 300)]);
    await q(`insert into audit_logs(actor_id,action,target,after) values ($1,'order.file',$2,$3)`, [who.id, o.code, { file: file.name, fileId }]);
    return fileId;
  }).then(async fileId => { await notifyCustomer(id, 'Có báo cáo mới', `Chúng tôi vừa gửi báo cáo "${file.name}" cho đơn của bạn.`); return fileId; });
}
export async function removeOrderFile(who: Session, id: string, fileId: string) {
  requireRole(who, 'staff');
  await transaction(async q => {
    const o = await lock(q, who, id);
    const rows = await q('update order_files set deleted_at=now() where order_id=$1 and file_key=$2 and deleted_at is null returning id', [o.id, fileId]);
    if (!rows.length) throw new UserError('Không tìm thấy tệp.', 404);
    await q(`insert into audit_logs(actor_id,action,target,before) values ($1,'order.file.remove',$2,$3)`, [who.id, o.code, { fileId }]);
  });
}
// Tệp công khai (ảnh giao diện) ai cũng tải được; tệp của đơn chỉ chủ đơn và nhân viên.
export async function readFile(who: Session | null, fileId: string) {
  if (!UUID.test(fileId)) return null;
  const [f] = await query<{ name: string; mime: string; data: Buffer; public: boolean; sha256: string }>('select name, mime, data, public, sha256 from files where id=$1', [fileId]);
  if (!f) return null;
  if (f.public) return f;
  if (!who) return null;
  const owners = await query<{ userId: string }>(`select o.user_id "userId" from order_files x join orders o on o.id=x.order_id where x.file_key=$1 and x.deleted_at is null`, [fileId]);
  return owners.some(o => canSee(who, o.userId)) ? f : null;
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

export async function cancelOrder(who: Session, id: string, note = '') {
  const text = cleanNote(note);
  const total = await transaction(async q => {
    const o = await lock(q, who, id);
    const allowed = who.role === 'customer' ? ['pending'] : ['pending', 'confirmed'];
    if (!allowed.includes(o.status)) throw new UserError('Đơn ở trạng thái này không hủy được. Hãy liên hệ hỗ trợ.');
    await move(q, who, o, 'cancelled', o.total, text);
    return o.total;
  });
  await notifyStatus(id, 'cancelled', total, text);
}
export const NEXT: Partial<Record<Status, Status>> = { pending: 'confirmed', confirmed: 'running', running: 'completed' };
export async function setStatus(who: Session, id: string, to: Status, note = '') {
  requireRole(who, 'staff');
  const text = cleanNote(note);
  await transaction(async q => {
    const o = await lock(q, who, id);
    if (NEXT[o.status] !== to) throw new UserError('Không thể chuyển trạng thái như vậy.');
    await move(q, who, o, to, 0, text);
    return to === 'completed' ? upgradeLevel(q, o.userId) : null;
  }).then(announceUpgrade);
  await notifyStatus(id, to, 0, text);
}

// Chuyển nhiều đơn sang bước kế tiếp của từng đơn. Mỗi đơn một giao dịch riêng: đơn lỗi không chặn đơn khác.
export async function advanceMany(who: Session, ids: string[], note = '') {
  requireRole(who, 'staff');
  const list = [...new Set(ids)].slice(0, 100);
  if (!list.length) throw new UserError('Chọn ít nhất một đơn.');
  const done: string[] = [], failed: { code: string; reason: string }[] = [];
  for (const id of list) {
    const [o] = UUID.test(id) ? await query<{ code: string; status: Status }>('select code, status from orders where id=$1', [id]) : [];
    if (!o) { failed.push({ code: id.slice(0, 12), reason: 'không tìm thấy' }); continue; }
    const to = NEXT[o.status];
    if (!to) { failed.push({ code: o.code, reason: 'không có bước tiếp theo' }); continue; }
    try { await setStatus(who, id, to, note); done.push(o.code); }
    catch (e) { if (!(e instanceof UserError)) throw e; failed.push({ code: o.code, reason: e.message }); }
  }
  return { done, failed };
}

// Quản trị đặt trạng thái bất kỳ (kể cả lùi bước), bắt buộc ghi lý do. Không đụng tới tiền:
// đơn đã hủy hoặc đã hoàn một phần không đổi được, và muốn hủy hay hoàn tiền phải dùng nút riêng.
export const OVERRIDE_STATUSES: Status[] = ['pending', 'confirmed', 'running', 'completed'];
export async function overrideStatus(who: Session, id: string, to: Status, reason: string) {
  requireRole(who, 'admin');
  const text = cleanNote(reason);
  if (text.length < 5) throw new UserError('Ghi lý do đổi trạng thái (ít nhất 5 ký tự).');
  if (!OVERRIDE_STATUSES.includes(to)) throw new UserError('Muốn hủy hoặc hoàn tiền, dùng nút Hủy hoặc Hoàn một phần.');
  await transaction(async q => {
    const o = await lock(q, who, id);
    if (!OVERRIDE_STATUSES.includes(o.status)) throw new UserError('Đơn đã hủy hoặc đã hoàn tiền nên không đổi trạng thái được.');
    if (o.status === to) throw new UserError('Đơn đang ở trạng thái này rồi.');
    await move(q, who, o, to, 0, text);
    await q(`insert into audit_logs(actor_id,action,target,before,after) values ($1,'order.status.override',$2,$3,$4)`, [who.id, o.code, { status: o.status }, { status: to, reason: text }]);
    return to === 'completed' ? upgradeLevel(q, o.userId) : null;
  }).then(announceUpgrade);
  await notifyStatus(id, to, 0, text);
}
export async function partialRefund(who: Session, id: string, amount: number, note: string) {
  requireRole(who, 'admin');
  await transaction(async q => {
    const o = await lock(q, who, id);
    if (o.status !== 'running') throw new UserError('Chỉ hoàn một phần khi đơn đang chạy.');
    if (!Number.isInteger(amount) || amount < 1 || amount > o.total) throw new UserError('Số tiền hoàn không hợp lệ.');
    await move(q, who, o, 'partially_refunded', amount, cleanNote(note));
    return upgradeLevel(q, o.userId);
  }).then(announceUpgrade);
  await notifyStatus(id, 'partially_refunded', amount, cleanNote(note));
}

// ---- Giao việc và ghi chú nội bộ (F12) ----
export type Note = { id: string; body: string; author: string; createdAt: Date };
export async function staffInfo(who: Session, id: string) {
  requireRole(who, 'staff');
  const [o] = UUID.test(id) ? await query<{ assignedTo: string | null; assignee: string | null }>(
    'select o.assigned_to "assignedTo", u.email assignee from orders o left join users u on u.id=o.assigned_to where o.id=$1', [id]) : [];
  if (!o) throw notFound();
  const notes = await query<Note>('select n.id, n.body, u.email author, n.created_at "createdAt" from order_notes n join users u on u.id=n.author_id where n.order_id=$1 order by n.created_at', [id]);
  return { ...o, notes };
}
export async function listStaff(who: Session) {
  requireRole(who, 'staff');
  return query<{ id: string; email: string; name: string }>(`select id, email, name from users where role in ('staff','admin') and status='active' and totp_enabled order by email`);
}
// Nhân viên tự nhận hoặc trả đơn; quản trị giao cho bất kỳ nhân viên nào.
export async function assignOrder(who: Session, id: string, staffId: string | null) {
  requireRole(who, 'staff');
  if (who.role !== 'admin' && staffId !== null && staffId !== who.id) throw new UserError('Chỉ quản trị mới giao đơn cho người khác.', 403);
  await transaction(async q => {
    const o = await lock(q, who, id);
    const [cur] = await q<{ assignedTo: string | null }>('select assigned_to "assignedTo" from orders where id=$1', [o.id]);
    if (who.role !== 'admin' && staffId === null && cur.assignedTo !== who.id) throw new UserError('Bạn chỉ trả lại được đơn của mình.', 403);
    if (who.role !== 'admin' && staffId !== null && cur.assignedTo && cur.assignedTo !== who.id) throw new UserError('Đơn đã có người phụ trách. Nhờ quản trị giao lại.', 403);
    if (staffId) {
      const [s] = UUID.test(staffId) ? await q(`select 1 from users where id=$1 and role in ('staff','admin') and status='active'`, [staffId]) : [];
      if (!s) throw new UserError('Không tìm thấy nhân viên.');
    }
    await q('update orders set assigned_to=$2, updated_at=now() where id=$1', [o.id, staffId]);
    await q(`insert into audit_logs(actor_id,action,target,before,after) values ($1,'order.assign',$2,$3,$4)`, [who.id, o.code, { assignedTo: cur.assignedTo }, { assignedTo: staffId }]);
  });
}
export async function addNote(who: Session, id: string, body: string) {
  requireRole(who, 'staff');
  const text = body.trim().slice(0, 2000);
  if (!text) throw new UserError('Nhập ghi chú.');
  await transaction(async q => {
    const o = await lock(q, who, id);
    await q('insert into order_notes(order_id,author_id,body) values ($1,$2,$3)', [o.id, who.id, text]);
  });
}
