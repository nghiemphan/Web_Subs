import Link from 'next/link';
import { Page } from '@/components/Page';
import { requirePage } from '@/lib/guard';
import { UserError } from '@/lib/errors';
import { money } from '@/lib/pricing';
import { COLUMNS, parseRange, revenue, type ReportRow } from '@/lib/reports';

type Params = { tu?: string; den?: string; theo?: string };
const show = (k: keyof ReportRow, v: string | number) => k === 'period' || k === 'orders' ? v : money(v as number);

export default async function Report({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await requirePage('admin');
  const params = await searchParams;
  let range;
  try { range = parseRange(params); } catch (e) { if (!(e instanceof UserError)) throw e; return <Page title="Báo cáo doanh thu"><p className="err">{e.message}</p><Link href="/admin/bao-cao">Xem 30 ngày gần nhất</Link></Page>; }
  const { rows, totals, services } = await revenue(user, range);
  const q = new URLSearchParams({ tu: range.from, den: range.to, theo: range.grain }).toString();
  return <Page title="Báo cáo doanh thu">
    <form method="get" className="filters" aria-label="Khoảng thời gian">
      <div><label htmlFor="r-tu">Từ ngày</label><input id="r-tu" name="tu" type="date" defaultValue={range.from} /></div>
      <div><label htmlFor="r-den">Đến ngày</label><input id="r-den" name="den" type="date" defaultValue={range.to} /></div>
      <div><label htmlFor="r-theo">Gộp theo</label><select id="r-theo" name="theo" defaultValue={range.grain}><option value="day">Ngày</option><option value="month">Tháng</option></select></div>
      <div className="row"><button className="btn small">Xem</button><a className="btn ghost small" href={'/admin/bao-cao/csv?' + q}>Tải CSV</a></div>
    </form>
    <p className="muted">Nạp tiền, tiền đơn và hoàn tiền tính theo ngày ghi sổ cái. Phí dịch vụ tính theo ngày tạo đơn, bỏ đơn đã hủy. Thu thuần = tiền đơn − hoàn tiền.</p>
    <div className="stats">
      <div className="panel"><p className="muted">Nạp tiền</p><strong>{money(totals.topups)}</strong></div>
      <div className="panel"><p className="muted">Số đơn</p><strong>{totals.orders}</strong></div>
      <div className="panel"><p className="muted">Thu thuần</p><strong>{money(totals.net)}</strong></div>
      <div className="panel"><p className="muted">Phí dịch vụ</p><strong>{money(totals.fees)}</strong></div>
    </div>
    <div className="scroll"><table className="num"><thead><tr>{COLUMNS.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead><tbody>
      {rows.map(r => <tr key={r.period}>{COLUMNS.map(([k]) => <td key={k}>{show(k, r[k])}</td>)}</tr>)}
    </tbody><tfoot><tr><th>Tổng</th>{COLUMNS.slice(1).map(([k]) => <th key={k}>{show(k, totals[k as keyof typeof totals])}</th>)}</tr></tfoot></table></div>
    <h2 style={{ marginTop: 32 }}>Theo dịch vụ</h2>
    {!services.length ? <p className="muted">Chưa có đơn trong khoảng này.</p> : <div className="scroll"><table className="num"><thead><tr><th>Dịch vụ</th><th>Số đơn</th><th>Tổng tiền</th><th>Phí dịch vụ</th></tr></thead><tbody>
      {services.map(s => <tr key={s.name}><td>{s.name}</td><td>{s.orders}</td><td>{money(s.total)}</td><td>{money(s.fees)}</td></tr>)}
    </tbody></table></div>}
  </Page>;
}
