import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { register } from '../actions';
import { GoogleButton } from '@/components/GoogleButton';
export default function Register() {
  return <Page title="Đăng ký"><GoogleButton /><ActionForm action={register} submit="Tạo tài khoản" turnstile={process.env.TURNSTILE_SITE_KEY}>
    <Field name="name" label="Tên của bạn" autoComplete="name" required />
    <Field name="email" label="Email" type="email" autoComplete="email" required />
    <Field name="password" label="Mật khẩu (ít nhất 10 ký tự)" type="password" autoComplete="new-password" required minLength={10} />
  </ActionForm></Page>;
}
