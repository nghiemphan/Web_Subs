import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { UserError } from '@/lib/errors';
import { getTicket } from '@/lib/tickets';
import { requireUser } from '@/lib/web';
import { closeTicket, replyTicket } from '../../actions';

export default async function Thread({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const t = await getTicket(user, (await params).id).catch(e => { if (e instanceof UserError) notFound(); throw e; });
  return <Page title={t.subject}>
    {t.orderId && <p style={{ marginBottom: 16 }}>Về đơn <Link href={'/don-hang/' + t.orderId}>{t.orderCode}</Link></p>}
    {t.messages.map((m, i) => <article className="order" key={i}><p><strong>{m.fromStaff ? 'Hỗ trợ' : 'Khách'}</strong>, {m.createdAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p><p style={{ whiteSpace: 'pre-wrap' }}>{m.body}</p></article>)}
    {t.status === 'closed' ? <p>Yêu cầu đã đóng.</p> : <>
      <ActionForm key={t.messages.length} action={replyTicket} submit="Gửi trả lời" className="narrow"><input type="hidden" name="id" value={t.id} /><label htmlFor="body">Trả lời</label><textarea id="body" name="body" rows={3} maxLength={4000} required /></ActionForm>
      <ActionForm action={closeTicket} submit="Đóng yêu cầu" className="narrow"><input type="hidden" name="id" value={t.id} /></ActionForm>
    </>}
  </Page>;
}
