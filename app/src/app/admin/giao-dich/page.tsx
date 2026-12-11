import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { unmatched } from '@/lib/admin';
import { requirePage } from '@/lib/guard';
import { money } from '@/lib/pricing';
import { creditTransaction } from '../actions';

export default async function Transactions() {
  const rows = await unmatched(await requirePage('admin'));
  return <Page title="Giao dịch chờ xử lý">
    <p className="muted">Tiền đã về nhưng nội dung chuyển khoản không khớp mã nào. Kiểm tra sao kê trước khi cộng.</p>
    {!rows.length && <p>Không có giao dịch nào đang chờ.</p>}
    {rows.map(t => <article className="order" key={t.id}>
      <header><h3>{money(t.amount)}</h3></header><p>{t.content}</p>
      <ActionForm action={creditTransaction} submit="Cộng cho khách này" className="narrow"><input type="hidden" name="id" value={t.id} /><Field name="email" label="Email khách" type="email" required /></ActionForm>
    </article>)}
  </Page>;
}
