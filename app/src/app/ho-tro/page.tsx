import Link from 'next/link';
import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { listTickets } from '@/lib/tickets';
import { requireUser } from '@/lib/web';
import { createTicket } from '../actions';

const LABEL = { open: 'Chờ trả lời', answered: 'Đã trả lời', closed: 'Đã đóng' };
export default async function Support() {
  const user = await requireUser();
  const rows = await listTickets(user);
  return <Page title="Hỗ trợ">
    <ActionForm action={createTicket} submit="Gửi yêu cầu">
      <Field name="subject" label="Tiêu đề" required />
      <label htmlFor="body">Nội dung (ghi mã đơn nếu có)</label><textarea id="body" name="body" rows={4} maxLength={4000} required />
    </ActionForm>
    <div style={{ marginTop: 24 }}>{rows.map(t => <article className="order" key={t.id}><header><h3><Link href={'/ho-tro/' + t.id}>{t.subject}</Link></h3><span className="badge">{LABEL[t.status]}</span></header></article>)}</div>
  </Page>;
}
