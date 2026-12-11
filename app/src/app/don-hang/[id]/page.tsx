import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { UserError } from '@/lib/errors';
import { getOrder, STATUS_LABEL } from '@/lib/orders';
import { money } from '@/lib/pricing';
import { requireUser } from '@/lib/web';
import { cancelOrder } from '../../actions';

export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const o = await getOrder(user, (await params).id).catch(e => { if (e instanceof UserError) notFound(); throw e; });
  return <Page title={o.code}>
    <p><span className="badge">{STATUS_LABEL[o.status]}</span></p>
    <p>{o.serviceName}</p>
    <p>Ngân sách {money(o.budget)}, phí {money(o.fee)}, tổng <strong>{money(o.total)}</strong></p>
    <p className="muted">{o.targetUrl}</p>
    <h2 style={{ marginTop: 24 }}>Tiến độ</h2>
    <ul style={{ listStyle: 'none' }}>{o.events.map((e, i) => <li key={i}>{e.createdAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}: {STATUS_LABEL[e.toStatus]}{e.refundAmount > 0 && `, hoàn ${money(e.refundAmount)}`}</li>)}</ul>
    {o.status === 'pending' && o.userId === user.id && <ActionForm action={cancelOrder} submit="Hủy đơn và hoàn tiền" className="narrow"><input type="hidden" name="id" value={o.id} /></ActionForm>}
  </Page>;
}
