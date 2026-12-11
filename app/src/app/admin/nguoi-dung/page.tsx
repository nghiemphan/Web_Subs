import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { findUsers } from '@/lib/admin';
import { requirePage } from '@/lib/guard';
import { money } from '@/lib/pricing';
import { adjustWallet, userStatus } from '../actions';

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requirePage('admin');
  const { q = '' } = await searchParams;
  const users = await findUsers(user, q);
  return <Page title="Người dùng">
    <form className="row" action="/admin/nguoi-dung"><input name="q" defaultValue={q} placeholder="Email hoặc tên" aria-label="Tìm" style={{ maxWidth: 280 }} /><button className="btn small">Tìm</button></form>
    {users.map(u => <article className="order" key={u.id}>
      <header><h3>{u.email}</h3><span className="badge">{u.status === 'active' ? 'Hoạt động' : 'Đã khóa'}</span></header>
      <p>{u.name}, {u.role}, số dư {money(u.balance)}</p>
      <details><summary>Thao tác</summary>
        <ActionForm action={userStatus} submit={u.status === 'active' ? 'Khóa tài khoản' : 'Mở khóa'} className="narrow"><input type="hidden" name="id" value={u.id} /><input type="hidden" name="status" value={u.status === 'active' ? 'locked' : 'active'} /></ActionForm>
        <ActionForm action={adjustWallet} submit="Điều chỉnh ví" className="narrow"><input type="hidden" name="id" value={u.id} /><Field name="amount" label="Số tiền (số âm để trừ)" type="number" required /><Field name="note" label="Lý do" required /></ActionForm>
      </details>
    </article>)}
  </Page>;
}
