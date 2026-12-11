import Link from 'next/link';
import { STATUS_LABEL, type OrderFilter } from '@/lib/orders';

// Form GET: bộ lọc nằm trên đường dẫn nên gửi được cho người khác và chạy cả khi tắt JavaScript.
export function OrderFilterForm({ action, filter, placeholder, staff }: { action: string; filter: OrderFilter; placeholder: string; staff?: { id: string; email: string }[] }) {
  const active = Object.keys(filter).length > 0;
  return (
    <form method="get" action={action} className={staff ? 'filters wide' : 'filters'} role="search" aria-label="Lọc đơn hàng">
      <div><label htmlFor="f-q">Tìm</label><input id="f-q" name="q" defaultValue={filter.q} placeholder={placeholder} maxLength={100} /></div>
      <div><label htmlFor="f-tt">Trạng thái</label>
        <select id="f-tt" name="tt" defaultValue={filter.status ?? ''}><option value="">Tất cả</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      {staff && <div><label htmlFor="f-nv">Phụ trách</label>
        <select id="f-nv" name="nv" defaultValue={filter.assignee ?? ''}><option value="">Tất cả</option><option value="me">Đơn của tôi</option><option value="none">Chưa giao</option>
          {staff.map(s => <option key={s.id} value={s.id}>{s.email}</option>)}</select></div>}
      <div><label htmlFor="f-tu">Từ ngày</label><input id="f-tu" name="tu" type="date" defaultValue={filter.from} /></div>
      <div><label htmlFor="f-den">Đến ngày</label><input id="f-den" name="den" type="date" defaultValue={filter.to} /></div>
      <div className="row"><button className="btn small">Lọc</button>{active && <Link className="btn ghost small" href={action}>Xóa lọc</Link>}</div>
    </form>
  );
}

// Giữ bộ lọc khi sang trang sau.
export function filterQuery(f: OrderFilter, page: number) {
  const q = new URLSearchParams();
  if (f.q) q.set('q', f.q);
  if (f.status) q.set('tt', f.status);
  if (f.from) q.set('tu', f.from);
  if (f.to) q.set('den', f.to);
  if (f.assignee) q.set('nv', f.assignee);
  q.set('trang', String(page));
  return '?' + q.toString();
}
