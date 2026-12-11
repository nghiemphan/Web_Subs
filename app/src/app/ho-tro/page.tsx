import Link from 'next/link';
import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { listTickets } from '@/lib/tickets';
import { listOrders } from '@/lib/orders';
import { requireUser } from '@/lib/web';
import { createTicket } from '../actions';

const LABEL = { open: 'Chờ trả lời', answered: 'Đã trả lời', closed: 'Đã đóng' };
export default async function Support({ searchParams }: { searchParams: Promise<{ don?: string }> }) {
  const user = await requireUser();
  const [rows, recent, { don }] = await Promise.all([listTickets(user), listOrders(user.id, {}, 1), searchParams]);
  return <Page title="Hỗ trợ">
    <ActionForm action={createTicket} submit="Gửi yêu cầu">
      <Field name="subject" label="Tiêu đề" required />
      {recent.length > 0 && <><label htmlFor="orderId">Về đơn nào (không bắt buộc)</label>
        <select id="orderId" name="orderId" defaultValue={recent.some(o => o.id === don) ? don : ''}><option value="">Không gắn đơn</option>
          {recent.map(o => <option key={o.id} value={o.id}>{o.code}: {o.serviceName}</option>)}</select></>}
      <label htmlFor="body">Nội dung</label><textarea id="body" name="body" rows={4} maxLength={4000} required />
    </ActionForm>
    <div style={{ marginTop: 24 }}>{rows.map(t => <article className="order" key={t.id}><header><h3><Link href={'/ho-tro/' + t.id}>{t.subject}</Link>{t.orderCode && <span className="muted"> · {t.orderCode}</span>}</h3><span className="badge">{LABEL[t.status]}</span></header></article>)}</div>
  </Page>;
}
