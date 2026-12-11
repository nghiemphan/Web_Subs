import Link from 'next/link';
import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { register } from '../actions';
import { GoogleButton } from '@/components/GoogleButton';
export default function Register() {
  return <Page title="Đăng ký"><GoogleButton /><ActionForm action={register} submit="Tạo tài khoản" turnstile={process.env.TURNSTILE_SITE_KEY}>
    <Field name="name" label="Tên của bạn" autoComplete="name" required />
    <Field name="email" label="Email" type="email" autoComplete="email" required />
    <Field name="password" label="Mật khẩu (ít nhất 10 ký tự)" type="password" autoComplete="new-password" required minLength={10} />
    <p className="muted" style={{ marginTop: 12 }}>Khi tạo tài khoản, bạn đồng ý với <Link href="/dieu-khoan">Điều khoản sử dụng</Link> và <Link href="/chinh-sach-bao-mat">Chính sách bảo mật</Link>.</p>
  </ActionForm></Page>;
}
