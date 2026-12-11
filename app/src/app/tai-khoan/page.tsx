import Link from 'next/link';
import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { requireUser } from '@/lib/web';
import { changePassword, startTotp, confirmTotp, logoutEverywhere, deleteAccount } from '../actions';
import { DELETE_CONFIRM } from '@/lib/auth';
import { levelProgress, progressText } from '@/lib/levels';
import { money } from '@/lib/pricing';
import { query } from '@/lib/db';

export default async function Account() {
  const user = await requireUser();
  const [progress, [{ hasPassword }]] = await Promise.all([levelProgress(user.id), query<{ hasPassword: boolean }>('select password_hash is not null "hasPassword" from users where id=$1', [user.id])]);
  return <Page title="Tài khoản">
    <p>{user.name}, {user.email}</p>
    {user.role === 'customer' && <p style={{ marginBottom: 20 }}>Cấp bậc: <strong>{progress.level}</strong>{progress.discount > 0 && ` (giảm ${progress.discount}% phí)`}. Tổng chi: {money(progress.spent)}. <span className="muted">{progressText(progress)}</span> <Link href="/tai-khoan/api">API cho đại lý</Link></p>}
    <div className="two">
      {!hasPassword ? <div className="panel narrow"><h2>Mật khẩu</h2><p>Bạn đang đăng nhập bằng Google. Muốn đặt mật khẩu, dùng <Link href="/quen-mat-khau">Quên mật khẩu</Link> với email của bạn.</p></div> :
      <ActionForm action={changePassword} submit="Đổi mật khẩu">
        <Field name="current" label="Mật khẩu hiện tại" type="password" autoComplete="current-password" required />
        <Field name="password" label="Mật khẩu mới" type="password" autoComplete="new-password" required minLength={10} />
      </ActionForm>}
      <div>
        <h2>Xác thực hai lớp</h2>
        {user.totpEnabled ? <p className="okmsg">Đang bật.</p> : <>
          <ActionForm action={startTotp} submit="Tạo khóa" />
          <ActionForm action={confirmTotp} submit="Bật xác thực hai lớp"><Field name="code" label="Mã 6 số" inputMode="numeric" required /></ActionForm>
        </>}
        <form action={logoutEverywhere} className="row"><button className="btn ghost">Đăng xuất mọi thiết bị</button></form>
      </div>
    </div>
    {user.role === 'customer' && <details style={{ marginTop: 32 }}>
      <summary>Xóa tài khoản</summary>
      <p className="notice">Xóa là vĩnh viễn: bạn không đăng nhập lại được, email và tên bị xóa khỏi hệ thống. Lịch sử đơn và giao dịch được giữ lại ẩn danh theo quy định kế toán. Ví phải hết tiền và không còn đơn đang xử lý.</p>
      <ActionForm action={deleteAccount} submit="Xóa vĩnh viễn tài khoản">
        {hasPassword && <Field name="password" label="Mật khẩu" type="password" autoComplete="current-password" required />}
        <Field name="confirm" label={`Gõ ${DELETE_CONFIRM} để xác nhận`} required autoComplete="off" />
      </ActionForm>
    </details>}
  </Page>;
}
