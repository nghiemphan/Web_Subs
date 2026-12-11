import Link from 'next/link';
import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { allOrders } from '@/lib/admin';
import { requirePage } from '@/lib/guard';
import { listStaff, parseFilter, STATUS_LABEL, type Status } from '@/lib/orders';
import { filterQuery, OrderFilterForm } from '@/components/OrderFilterForm';
import { money } from '@/lib/pricing';
import { assignAction, orderAction } from './actions';

const NEXT: Partial<Record<Status, [Status, string]>> = { pending: ['confirmed', 'Duyệt kế hoạch'], confirmed: ['running', 'Bắt đầu chạy'], running: ['completed', 'Hoàn thành'] };

type Params = { trang?: string; q?: string; tt?: string; tu?: string; den?: string; nv?: string };
export default async function AdminOrders({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await requirePage('staff');
  const params = await searchParams;
  const page = Number(params.trang) || 1;
  const filter = parseFilter(params, true);
  const [orders, staff] = await Promise.all([allOrders(user, filter, page), listStaff(user)]);
  return <Page title="Đơn hàng">
    <OrderFilterForm action="/admin" filter={filter} placeholder="Mã đơn, email khách hoặc đường dẫn" staff={staff} />
    {!orders.length && <p>Không có đơn.</p>}
    {orders.map(o => {
      const next = NEXT[o.status];
      return <article className="order" key={o.id}>
        <header><h3><Link href={'/don-hang/' + o.id}>{o.code}: {o.serviceName}</Link></h3><span className="badge">{STATUS_LABEL[o.status]}</span></header>
        <p>{o.email}, {money(o.total)}</p><p className="muted">{o.targetUrl}</p>
        <p className="muted">Phụ trách: {o.assignee ?? 'chưa giao'}</p>
        <div className="row">
          {!o.assignee && <ActionForm action={assignAction} submit="Nhận đơn" className=""><input type="hidden" name="id" value={o.id} /><input type="hidden" name="staff" value={user.id} /></ActionForm>}
          {next && <ActionForm key={o.status} action={orderAction} submit={next[1]} className=""><input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value={next[0]} /></ActionForm>}
          {(o.status === 'pending' || o.status === 'confirmed') && <ActionForm action={orderAction} submit="Hủy và hoàn tiền" className=""><input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value="cancel" /></ActionForm>}
        </div>
        {o.status === 'running' && user.role === 'admin' && <details><summary>Dừng đơn và hoàn một phần</summary>
          <ActionForm action={orderAction} submit="Hoàn tiền" className="narrow"><input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value="refund" />
            <Field name="amount" label="Số tiền hoàn" type="number" min={1} max={o.total} required /><Field name="note" label="Lý do" required />
          </ActionForm></details>}
      </article>;
    })}
    <p className="row">
      {page > 1 && <Link href={'/admin' + filterQuery(filter, page - 1)}>Trang trước</Link>}
      {orders.length === 30 && <Link href={'/admin' + filterQuery(filter, page + 1)}>Trang sau</Link>}
    </p>
  </Page>;
}
