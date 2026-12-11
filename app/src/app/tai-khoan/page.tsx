import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { requireUser } from '@/lib/web';
import { changePassword, startTotp, confirmTotp, logoutEverywhere } from '../actions';

export default async function Account() {
  const user = await requireUser();
  return <Page title="Tài khoản">
    <p style={{ marginBottom: 20 }}>{user.name}, {user.email}</p>
    <div className="two">
      <ActionForm action={changePassword} submit="Đổi mật khẩu">
        <Field name="current" label="Mật khẩu hiện tại" type="password" autoComplete="current-password" required />
        <Field name="password" label="Mật khẩu mới" type="password" autoComplete="new-password" required minLength={10} />
      </ActionForm>
      <div>
        <h2>Xác thực hai lớp</h2>
        {user.totpEnabled ? <p className="okmsg">Đang bật.</p> : <>
          <ActionForm action={startTotp} submit="Tạo khóa" />
          <ActionForm action={confirmTotp} submit="Bật xác thực hai lớp"><Field name="code" label="Mã 6 số" inputMode="numeric" required /></ActionForm>
        </>}
        <form action={logoutEverywhere} className="row"><button className="btn ghost">Đăng xuất mọi thiết bị</button></form>
      </div>
    </div>
  </Page>;
}
