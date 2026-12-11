import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { requestReset } from '../actions';
export default function Forgot() {
  return <Page title="Quên mật khẩu"><ActionForm action={requestReset} submit="Gửi liên kết" turnstile={process.env.TURNSTILE_SITE_KEY}>
    <Field name="email" label="Email" type="email" required />
  </ActionForm></Page>;
}
