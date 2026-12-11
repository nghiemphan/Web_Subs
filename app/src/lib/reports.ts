import { query } from './db';
import { requireRole, type Session } from './auth';
import { UserError } from './errors';

// Báo cáo doanh thu (F18). Mọi mốc thời gian theo giờ Việt Nam.
export type Grain = 'day' | 'month';
export type ReportRow = { period: string; topups: number; orders: number; charged: number; refunds: number; net: number; fees: number };
export type ServiceRow = { name: string; orders: number; total: number; fees: number };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TZ = `'Asia/Ho_Chi_Minh'`;

export function parseRange(p: { tu?: string; den?: string; theo?: string }, today = new Date()) {
  const iso = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
  const to = p.den && DAY.test(p.den) && !isNaN(Date.parse(p.den)) ? p.den : iso(today);
  const from = p.tu && DAY.test(p.tu) && !isNaN(Date.parse(p.tu)) ? p.tu : iso(new Date(Date.parse(to) - 29 * 864e5));
  if (from > to) throw new UserError('Ngày bắt đầu phải trước ngày kết thúc.');
  if (Date.parse(to) - Date.parse(from) > 3 * 366 * 864e5) throw new UserError('Khoảng thời gian tối đa 3 năm.');
  const grain: Grain = p.theo === 'month' ? 'month' : 'day';
  // Gộp theo tháng thì lấy trọn tháng đầu để các cột cùng một khoảng.
  return { from: grain === 'month' ? from.slice(0, 8) + '01' : from, to, grain };
}

export async function revenue(who: Session | null, r: { from: string; to: string; grain: Grain }) {
  requireRole(who, 'admin');
  const fmt = r.grain === 'month' ? 'YYYY-MM' : 'YYYY-MM-DD';
  const rows = await query<ReportRow>(`
    with periods as (
      select to_char(d, '${fmt}') period from generate_series($1::date, $2::date, '1 ${r.grain}'::interval) d
    ), ledger as (
      select to_char(l.created_at at time zone ${TZ}, '${fmt}') period,
        sum(l.amount) filter (where l.kind='topup') topups,
        count(*) filter (where l.kind='order') orders,
        coalesce(-sum(l.amount) filter (where l.kind='order'),0) charged,
        coalesce(sum(l.amount) filter (where l.kind='refund'),0) refunds
      from ledger_entries l
      where l.created_at >= $1::date::timestamp at time zone ${TZ} and l.created_at < ($2::date + 1)::timestamp at time zone ${TZ}
      group by 1
    ), fees as (
      select to_char(o.created_at at time zone ${TZ}, '${fmt}') period, sum(o.fee) fees
      from orders o where o.status <> 'cancelled'
        and o.created_at >= $1::date::timestamp at time zone ${TZ} and o.created_at < ($2::date + 1)::timestamp at time zone ${TZ}
      group by 1
    )
    select p.period, coalesce(l.topups,0)::float8 topups, coalesce(l.orders,0)::int orders, coalesce(l.charged,0)::float8 charged,
      coalesce(l.refunds,0)::float8 refunds, (coalesce(l.charged,0) - coalesce(l.refunds,0))::float8 net, coalesce(f.fees,0)::float8 fees
    from periods p left join ledger l using (period) left join fees f using (period)
    order by p.period`, [r.from, r.to]);
  const services = await query<ServiceRow>(`
    select o.price_snapshot->>'name' name, count(*)::int orders, sum(o.total)::float8 total, sum(o.fee)::float8 fees
    from orders o where o.status <> 'cancelled'
      and o.created_at >= $1::date::timestamp at time zone ${TZ} and o.created_at < ($2::date + 1)::timestamp at time zone ${TZ}
    group by 1 order by total desc limit 20`, [r.from, r.to]);
  const sum = (k: keyof Omit<ReportRow, 'period'>) => rows.reduce((a, x) => a + x[k], 0);
  const totals: Omit<ReportRow, 'period'> = { topups: sum('topups'), orders: sum('orders'), charged: sum('charged'), refunds: sum('refunds'), net: sum('net'), fees: sum('fees') };
  return { rows, totals, services };
}

export const COLUMNS: [keyof ReportRow, string][] = [['period', 'Kỳ'], ['topups', 'Nạp tiền'], ['orders', 'Số đơn'], ['charged', 'Tiền đơn (trừ ví)'], ['refunds', 'Hoàn tiền'], ['net', 'Thu thuần'], ['fees', 'Phí dịch vụ']];
// CSV có BOM để Excel đọc đúng tiếng Việt; ô bắt đầu bằng = + - @ được thêm dấu ' để không thành công thức.
export function toCsv(rows: ReportRow[]) {
  const cell = (v: unknown) => { let s = String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '﻿' + [COLUMNS.map(c => c[1]), ...rows.map(r => COLUMNS.map(c => r[c[0]]))].map(l => l.map(cell).join(',')).join('\r\n') + '\r\n';
}
