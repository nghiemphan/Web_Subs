import { query, transaction, type Tx } from './db';
import { UserError } from './errors';
import { post } from './wallet';
import { confirmIdentity, logoutAll, requireRole, type Session } from './auth';
import { sendMail } from './mail';
import { money } from './pricing';
import { IMAGE_TYPES, storeFile } from './files';
import { alertAdmins } from './alerts';
import { clearCatalogCache, SERVICE_COLUMNS, type Service } from './catalog';
import { filterSql, type Order, type OrderFilter, type Status } from './orders';

const audit = (q: Tx, who: Session, action: string, target: string, before: unknown, after: unknown) =>
  q('insert into audit_logs(actor_id,action,target,before,after) values ($1,$2,$3,$4,$5)', [who.id, action, target, JSON.stringify(before ?? null), JSON.stringify(after ?? null)]);
const offset = (page: number) => (Math.max(1, Math.floor(page) || 1) - 1) * 30;

export async function allOrders(who: Session, filter: OrderFilter = {}, page = 1) {
  requireRole(who, 'staff');
  const params: unknown[] = [];
  const where = filterSql(filter, params, true, who.id);
  params.push(offset(page));
  return query<Order & { email: string; assignee: string | null }>(`select o.id, o.code, o.status, o.total, o.target_url "targetUrl", o.created_at "createdAt", o.price_snapshot->>'name' "serviceName", u.email, a.email assignee
    from orders o join users u on u.id=o.user_id left join users a on a.id=o.assigned_to ${where.length ? 'where ' + where.join(' and ') : ''} order by o.created_at desc limit 30 offset $${params.length}`, params);
}
export type { Status };

export type ServiceInput = { slug: string; platform: string; name: string; description: string; kind: 'ads' | 'unit'; feePercent?: number; minFee?: number; minBudget?: number; unitPrice?: number; unitName?: string; active: boolean };
const whole = (n: unknown, min: number) => Number.isInteger(n) && (n as number) >= min && (n as number) <= 1e12;

export async function allServices(who: Session) {
  requireRole(who, 'admin');
  return query<Service & { active: boolean }>(`select ${SERVICE_COLUMNS}, s.active from services s join platforms p on p.id=s.platform_id order by p.sort_order, s.sort_order, s.name`);
}
export async function platforms() {
  return query<{ slug: string; name: string }>('select slug, name from platforms order by sort_order');
}
export async function saveService(who: Session, s: ServiceInput) {
  requireRole(who, 'admin');
  const name = s.name.trim().slice(0, 120);
  if (!/^[a-z0-9-]{2,60}$/.test(s.slug)) throw new UserError('Mã dịch vụ chỉ gồm chữ thường, số và dấu gạch.');
  if (name.length < 2) throw new UserError('Nhập tên dịch vụ.');
  const ads = s.kind === 'ads';
  if (ads && !(Number(s.feePercent) >= 0 && Number(s.feePercent) <= 100 && whole(s.minFee, 0) && whole(s.minBudget, 1))) throw new UserError('Giá quảng cáo không hợp lệ: phí 0–100%, phí tối thiểu và ngân sách là số nguyên.');
  if (!ads && (s.kind !== 'unit' || !whole(s.unitPrice, 1) || !s.unitName?.trim())) throw new UserError('Giá và đơn vị tính không hợp lệ.');
  await transaction(async q => {
    const [p] = await q<{ id: string }>('select id from platforms where slug=$1', [s.platform]);
    if (!p) throw new UserError('Không có nền tảng này.');
    const [before] = await q('select * from services where slug=$1 for update', [s.slug]);
    await q(`insert into services(slug,platform_id,name,description,kind,fee_percent,min_fee,min_budget,unit_price,unit_name,active)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      on conflict (slug) do update set platform_id=$2, name=$3, description=$4, kind=$5, fee_percent=$6, min_fee=$7, min_budget=$8, unit_price=$9, unit_name=$10, active=$11`,
      [s.slug, p.id, name, s.description.trim().slice(0, 300), s.kind, ads ? s.feePercent : null, ads ? s.minFee : null, ads ? s.minBudget : null,
        ads ? null : s.unitPrice, ads ? null : s.unitName!.trim().slice(0, 20), s.active]);
    await audit(q, who, 'service.save', s.slug, before, s);
  });
  await clearCatalogCache();
}
export async function deleteService(who: Session, slug: string): Promise<'deleted' | 'hidden'> {
  requireRole(who, 'admin');
  const result = await transaction(async q => {
    const [s] = await q<{ id: string }>('select * from services where slug=$1 for update', [slug]);
    if (!s) throw new UserError('Không tìm thấy dịch vụ.', 404);
    const used = await q('select 1 from orders where service_id=$1 limit 1', [s.id]);
    // Đã có đơn thì chỉ ẩn để lịch sử không mất.
    await q(used.length ? 'update services set active=false where id=$1' : 'delete from services where id=$1', [s.id]);
    await audit(q, who, 'service.delete', slug, s, null);
    return used.length ? 'hidden' as const : 'deleted' as const;
  });
  await clearCatalogCache();
  return result;
}

export async function findUsers(who: Session, search = '', page = 1) {
  requireRole(who, 'admin');
  return query<{ id: string; email: string; name: string; role: string; status: string; level: string; balance: number }>(
    `select u.id, u.email, u.name, u.role, u.status, u.level_id level, w.balance from users u join wallets w on w.user_id=u.id
     where $1='' or position(lower($1) in lower(u.email || ' ' || u.name)) > 0 order by u.created_at desc limit 30 offset $2`, [search.trim(), offset(page)]);
}
export async function setUserStatus(who: Session, userId: string, status: 'active' | 'locked') {
  requireRole(who, 'admin');
  if (userId === who.id) throw new UserError('Không thể tự khóa chính mình.');
  if (status !== 'active' && status !== 'locked') throw new UserError('Trạng thái không hợp lệ.');
  await transaction(async q => {
    const [u] = await q<{ email: string; status: string }>('select email, status from users where id=$1 for update', [userId]);
    if (!u) throw new UserError('Không tìm thấy người dùng.', 404);
    if (u.status === 'deleted') throw new UserError('Tài khoản đã xóa không mở lại được.');
    await q('update users set status=$2 where id=$1', [userId, status]);
    await audit(q, who, 'user.status', u.email, { status: u.status }, { status });
  });
  if (status === 'locked') await logoutAll(userId);
}
export async function adjustWallet(who: Session, userId: string, amount: number, note: string) {
  requireRole(who, 'admin');
  if (!note.trim()) throw new UserError('Nhập lý do điều chỉnh.');
  if (!Number.isInteger(amount) || amount === 0 || Math.abs(amount) > 1e9) throw new UserError('Số tiền không hợp lệ.');
  await transaction(async q => {
    await post(q, { userId, amount, kind: 'adjust', refId: crypto.randomUUID(), note: note.trim().slice(0, 300) });
    await audit(q, who, 'wallet.adjust', userId, null, { amount, note });
  });
}

export async function unmatched(who: Session) {
  requireRole(who, 'admin');
  return query<{ id: string; providerId: string; amount: number; content: string; createdAt: Date }>(
    'select id, provider_id "providerId", amount, content, created_at "createdAt" from bank_transactions where not credited order by created_at desc limit 50');
}
export async function creditTransaction(who: Session, transactionId: string, email: string) {
  requireRole(who, 'admin');
  await transaction(async q => {
    const [t] = await q<{ amount: number; credited: boolean }>('select amount, credited from bank_transactions where id=$1 for update', [transactionId]);
    if (!t) throw new UserError('Không tìm thấy giao dịch.', 404);
    if (t.credited) throw new UserError('Giao dịch này đã được cộng.');
    const [u] = await q<{ id: string }>('select id from users where lower(email)=lower($1)', [email.trim()]);
    if (!u) throw new UserError('Không có khách dùng email này.');
    await post(q, { userId: u.id, amount: t.amount, kind: 'topup', refId: transactionId, note: 'cộng tay' });
    await q('update bank_transactions set credited=true where id=$1', [transactionId]);
    await audit(q, who, 'topup.manual', email, null, { transactionId, amount: t.amount });
  });
}

export async function auditLog(who: Session, page = 1) {
  requireRole(who, 'admin');
  return query<{ id: number; email: string; action: string; target: string; createdAt: Date }>(
    'select a.id, u.email, a.action, a.target, a.created_at "createdAt" from audit_logs a left join users u on u.id=a.actor_id order by a.id desc limit 30 offset $1', [offset(page)]);
}

export type PaymentInput = { bank: string; accountNumber: string; accountName: string; prefix: string; minTopup: number };
export async function savePayment(who: Session, p: PaymentInput, password: string, code: string) {
  requireRole(who, 'admin');
  const bank = p.bank.trim(), name = p.accountName.trim(), prefix = p.prefix.trim().toUpperCase(), number = p.accountNumber.trim();
  if (!bank || !name || !/^[0-9]{6,20}$/.test(number)) throw new UserError('Nhập ngân hàng, tên chủ tài khoản và số tài khoản (6–20 chữ số).');
  if (!/^[A-Z0-9]{2,8}$/.test(prefix) || !whole(p.minTopup, 1000)) throw new UserError('Tiền tố 2–8 chữ in hoa hoặc số; nạp tối thiểu từ 1.000₫.');
  await confirmIdentity(who.id, password, code);
  await transaction(async q => {
    const [before] = await q('select bank, account_number, account_name from payment_accounts where active for update');
    await q('update payment_accounts set active=false where active');
    await q('insert into payment_accounts(bank,account_number,account_name,transfer_prefix,min_topup,active) values ($1,$2,$3,$4,$5,true)', [bank, number, name, prefix, p.minTopup]);
    await audit(q, who, 'payment.change', number, before, { bank, number, name, prefix, minTopup: p.minTopup });
  });
  await alertAdmins(`🔐 ${who.email} vừa đổi tài khoản nhận tiền sang ${bank} ${number}.`);
  for (const a of await query<{ email: string }>(`select email from users where role='admin' and status='active'`))
    await sendMail(a.email, 'Tài khoản nhận tiền vừa đổi', `${who.email} đã đổi sang ${bank} ${number} (${name}), nạp tối thiểu ${money(p.minTopup)}. Nếu không phải bạn, hãy kiểm tra ngay.`).catch(console.error);
}

export type Site = { appName: string; slogan: string; color: string; phone: string; email: string; zalo: string; facebook: string; messenger: string; telegram: string; address: string; hours: string };
export const DEFAULT_SITE: Site = { appName: 'LanTỏa', slogan: 'Dịch vụ mạng xã hội giá rẻ', color: '', phone: '', email: '', zalo: '', facebook: '', messenger: '', telegram: '', address: '', hours: '' };
export async function getSite(): Promise<Site> {
  const [row] = await query<{ value: Site }>(`select value from site_settings where key='site'`);
  return { ...DEFAULT_SITE, ...row?.value };
}
export async function saveSite(who: Session, input: Site) {
  requireRole(who, 'admin');
  const site = Object.fromEntries(Object.keys(DEFAULT_SITE).map(k => [k, String(input[k as keyof Site] ?? '').trim().slice(0, 200)])) as Site;
  if (!site.appName) throw new UserError('Nhập tên ứng dụng.');
  if (site.color && !/^#[0-9a-fA-F]{6}$/.test(site.color)) throw new UserError('Màu phải có dạng #rrggbb.');
  for (const url of [site.zalo, site.facebook, site.messenger, site.telegram]) if (url && !/^https:\/\/\S+$/.test(url)) throw new UserError('Liên kết phải bắt đầu bằng https://');
  await transaction(async q => {
    const [before] = await q(`select value from site_settings where key='site' for update`);
    await q(`insert into site_settings(key,value,updated_by) values ('site',$1,$2) on conflict (key) do update set value=$1, updated_by=$2, updated_at=now()`, [JSON.stringify(site), who.id]);
    await audit(q, who, 'site.save', 'site', before, site);
  });
}

// ---- Ảnh giao diện: logo, biểu tượng tab, ảnh bìa trang chủ (F21) ----
export type ImageKind = 'logo' | 'favicon' | 'banner';
export const IMAGE_KINDS: Record<ImageKind, string> = { logo: 'Logo', favicon: 'Biểu tượng tab (favicon)', banner: 'Ảnh bìa trang chủ' };
export type SiteImages = Partial<Record<ImageKind, string>>;
const IMAGE_MAX = 2 * 1024 * 1024;
export async function getImages(): Promise<SiteImages> {
  const [row] = await query<{ value: SiteImages }>(`select value from site_settings where key='images'`);
  return row?.value ?? {};
}
export async function saveImage(who: Session, kind: ImageKind, file: { name: string; data: Buffer; mime: string }) {
  requireRole(who, 'admin');
  if (!(kind in IMAGE_KINDS)) throw new UserError('Loại ảnh không hợp lệ.');
  if (!IMAGE_TYPES.includes(file.mime)) throw new UserError('Ảnh phải là PNG, JPG hoặc WebP.');
  if (file.data.length > IMAGE_MAX) throw new UserError('Ảnh tối đa 2 MB.');
  await transaction(async q => {
    const id = await storeFile(q, { ...file, public: true, uploadedBy: who.id });
    const [before] = await q<{ value: SiteImages }>(`select value from site_settings where key='images' for update`);
    const next = { ...before?.value, [kind]: id };
    await q(`insert into site_settings(key,value,updated_by) values ('images',$1,$2) on conflict (key) do update set value=$1, updated_by=$2, updated_at=now()`, [JSON.stringify(next), who.id]);
    await audit(q, who, 'site.image', kind, before?.value ?? null, next);
  });
}
export async function removeImage(who: Session, kind: ImageKind) {
  requireRole(who, 'admin');
  await transaction(async q => {
    const [before] = await q<{ value: SiteImages }>(`select value from site_settings where key='images' for update`);
    if (!before?.value[kind]) return;
    const next = { ...before.value }; delete next[kind];
    await q(`update site_settings set value=$1, updated_by=$2, updated_at=now() where key='images'`, [JSON.stringify(next), who.id]);
    await audit(q, who, 'site.image.remove', kind, before.value, next);
  });
}
