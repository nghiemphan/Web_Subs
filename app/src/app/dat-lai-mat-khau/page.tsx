import { ActionForm, Field } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { resetPassword } from '../actions';
export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <Page title="Đặt lại mật khẩu"><ActionForm action={resetPassword} submit="Đổi mật khẩu">
    <input type="hidden" name="token" value={token || ''} />
    <Field name="password" label="Mật khẩu mới (ít nhất 10 ký tự)" type="password" autoComplete="new-password" required minLength={10} />
  </ActionForm></Page>;
}
