import Link from 'next/link';
import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { login } from '../actions';
export default function Login() {
  return <Page title="Đăng nhập"><ActionForm action={login} submit="Đăng nhập" turnstile={process.env.TURNSTILE_SITE_KEY}>
    <Field name="email" label="Email" type="email" autoComplete="email" required />
    <Field name="password" label="Mật khẩu" type="password" autoComplete="current-password" required />
    <Field name="code" label="Mã 6 số (nếu đã bật xác thực hai lớp)" inputMode="numeric" autoComplete="one-time-code" />
    <p style={{ marginTop: 12 }}><Link href="/quen-mat-khau">Quên mật khẩu</Link></p>
  </ActionForm></Page>;
}
