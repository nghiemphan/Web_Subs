import { googleEnabled } from '@/lib/google';
// Liên kết thường (không phải nút JavaScript) để chuyển hẳn sang trang của Google.
export function GoogleButton() {
  if (!googleEnabled()) return null;
  return <p style={{ margin: '0 0 16px' }}><a className="btn ghost" href="/api/auth/google">Tiếp tục với Google</a></p>;
}
