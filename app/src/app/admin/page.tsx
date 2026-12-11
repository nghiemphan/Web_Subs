import Link from 'next/link';
import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { allOrders } from '@/lib/admin';
import { requirePage } from '@/lib/guard';
import { STATUS_LABEL, type Status } from '@/lib/orders';
import { money } from '@/lib/pricing';
import { orderAction } from './actions';

const NEXT: Partial<Record<Status, [Status, string]>> = { pending: ['confirmed', 'Duyệt kế hoạch'], confirmed: ['running', 'Bắt đầu chạy'], running: ['completed', 'Hoàn thành'] };

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ tt?: string; trang?: string }> }) {
  const user = await requirePage('staff');
  const { tt, trang } = await searchParams;
  const page = Number(trang) || 1;
  const orders = await allOrders(user, tt && tt in STATUS_LABEL ? tt : undefined, page);
  return <Page title="Đơn hàng">
    <p className="row"><Link href="/admin">Tất cả</Link>{Object.entries(STATUS_LABEL).map(([k, v]) => <Link key={k} href={'/admin?tt=' + k}>{v}</Link>)}</p>
    {!orders.length && <p>Không có đơn.</p>}
    {orders.map(o => {
      const next = NEXT[o.status];
      return <article className="order" key={o.id}>
        <header><h3><Link href={'/don-hang/' + o.id}>{o.code}: {o.serviceName}</Link></h3><span className="badge">{STATUS_LABEL[o.status]}</span></header>
        <p>{o.email}, {money(o.total)}</p><p className="muted">{o.targetUrl}</p>
        <div className="row">
          {next && <ActionForm key={o.status} action={orderAction} submit={next[1]} className=""><input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value={next[0]} /></ActionForm>}
          {(o.status === 'pending' || o.status === 'confirmed') && <ActionForm action={orderAction} submit="Hủy và hoàn tiền" className=""><input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value="cancel" /></ActionForm>}
        </div>
        {o.status === 'running' && user.role === 'admin' && <details><summary>Dừng đơn và hoàn một phần</summary>
          <ActionForm action={orderAction} submit="Hoàn tiền" className="narrow"><input type="hidden" name="id" value={o.id} /><input type="hidden" name="op" value="refund" />
            <Field name="amount" label="Số tiền hoàn" type="number" min={1} max={o.total} required /><Field name="note" label="Lý do" required />
          </ActionForm></details>}
      </article>;
    })}
    {orders.length === 30 && <Link href={`/admin?trang=${page + 1}${tt ? '&tt=' + tt : ''}`}>Trang sau</Link>}
  </Page>;
}
