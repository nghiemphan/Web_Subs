import { ActionForm } from '@/components/ActionForm';
import { Page } from '@/components/Page';
import { verifyEmail } from '../actions';
// Cần bấm nút: trình quét thư tự mở liên kết sẽ không làm mất mã.
export default async function Verify({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return <Page title="Xác minh email"><ActionForm action={verifyEmail} submit="Xác minh email của tôi"><input type="hidden" name="token" value={token || ''} /></ActionForm></Page>;
}
