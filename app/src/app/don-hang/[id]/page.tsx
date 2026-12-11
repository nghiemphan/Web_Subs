import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ticketsForOrder } from '@/lib/tickets';

const TICKET_LABEL = { open: 'Chờ trả lời', answered: 'Đã trả lời', closed: 'Đã đóng' };
import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { UserError } from '@/lib/errors';
import { getOrder, STATUS_LABEL } from '@/lib/orders';
import { money } from '@/lib/pricing';
import { requireUser } from '@/lib/web';
import { cancelOrder } from '../../actions';
import { deleteOrderFile, uploadOrderFile } from '../../admin/actions';
import { StaffPanel } from './StaffPanel';
import { StatusControls } from '@/components/StatusControls';

const time = (d: Date) => d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
const size = (n: number) => n < 1024 * 1024 ? Math.ceil(n / 1024) + ' KB' : (n / 1024 / 1024).toFixed(1) + ' MB';

export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const o = await getOrder(user, (await params).id).catch(e => { if (e instanceof UserError) notFound(); throw e; });
  const staff = user.role !== 'customer' && user.totpEnabled;
  const tickets = await ticketsForOrder(o.id);
  return <Page title={o.code}>
    <p><span className="badge">{STATUS_LABEL[o.status]}</span></p>
    <p>{o.serviceName}</p>
    <p>Ngân sách {money(o.budget)}, phí {money(o.fee)}, tổng <strong>{money(o.total)}</strong></p>
    <p className="muted">{o.targetUrl}</p>
    <h2 style={{ marginTop: 24 }}>Tiến độ</h2>
    <ul style={{ listStyle: 'none' }}>{o.events.map((e, i) => <li key={i} style={{ marginBottom: 6 }}>{time(e.createdAt)}: <strong>{STATUS_LABEL[e.toStatus]}</strong>{e.refundAmount > 0 && `, hoàn ${money(e.refundAmount)}`}{e.note && <div className="muted" style={{ whiteSpace: 'pre-wrap' }}>{e.note}</div>}</li>)}</ul>
    {staff && <><h2 id="doi-trang-thai" style={{ marginTop: 24 }}>Đổi trạng thái</h2><StatusControls user={user} id={o.id} status={o.status} total={o.total} /></>}

    <h2 style={{ marginTop: 24 }}>Báo cáo</h2>
    {!o.files.length && <p className="muted">Chưa có báo cáo.</p>}
    <ul style={{ listStyle: 'none' }}>{o.files.map(f => <li key={f.fileId} className="row" style={{ alignItems: 'center' }}>
      <a href={'/api/files/' + f.fileId}>{f.name}</a><span className="muted">{size(f.size)}, {time(f.createdAt)}{f.note && ` — ${f.note}`}</span>
      {staff && <ActionForm action={deleteOrderFile} submit="Gỡ" className=""><input type="hidden" name="id" value={o.id} /><input type="hidden" name="fileId" value={f.fileId} /></ActionForm>}
    </li>)}</ul>
    {staff && <ActionForm action={uploadOrderFile} submit="Đính kèm báo cáo" className="panel narrow">
      <input type="hidden" name="id" value={o.id} />
      <label htmlFor="file">Tệp (PDF, ảnh, Excel, Word, CSV; tối đa 5 MB)</label>
      <input id="file" name="file" type="file" required accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.docx,.csv" />
      <Field name="note" label="Ghi chú cho khách (không bắt buộc)" maxLength={300} />
    </ActionForm>}

    <h2 style={{ marginTop: 24 }}>Hỗ trợ</h2>
    {tickets.map(t => <p key={t.id}><Link href={'/ho-tro/' + t.id}>{t.subject}</Link> <span className="badge">{TICKET_LABEL[t.status]}</span></p>)}
    {o.userId === user.id && <p><Link className="btn ghost small" href={'/ho-tro?don=' + o.id}>Hỏi về đơn này</Link></p>}
    {!tickets.length && o.userId !== user.id && <p className="muted">Không có yêu cầu hỗ trợ.</p>}

    {staff && <StaffPanel user={user} orderId={o.id} />}

    {o.status === 'pending' && o.userId === user.id && <ActionForm action={cancelOrder} submit="Hủy đơn và hoàn tiền" className="narrow"><input type="hidden" name="id" value={o.id} /></ActionForm>}
  </Page>;
}
