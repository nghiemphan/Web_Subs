import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { requireUser } from '@/lib/web';

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  if (user.role === 'customer') notFound();
  if (!user.totpEnabled) return <section><div className="wrap"><p className="notice">Bật xác thực hai lớp ở trang <Link href="/tai-khoan">Tài khoản</Link> trước khi vào quản trị.</p></div></section>;
  return <>
    <div className="wrap"><nav aria-label="Quản trị" className="row" style={{ paddingTop: 16 }}>
      <Link className="btn ghost small" href="/admin">Đơn hàng</Link>
      <Link className="btn ghost small" href="/ho-tro">Hỗ trợ</Link>
      {user.role === 'admin' && <>
        <Link className="btn ghost small" href="/admin/dich-vu">Dịch vụ và giá</Link>
        <Link className="btn ghost small" href="/admin/nguoi-dung">Người dùng</Link>
        <Link className="btn ghost small" href="/admin/giao-dich">Giao dịch chờ</Link>
        <Link className="btn ghost small" href="/admin/bao-cao">Báo cáo</Link>
        <Link className="btn ghost small" href="/admin/cai-dat">Cài đặt</Link>
        <Link className="btn ghost small" href="/admin/nhat-ky">Nhật ký</Link>
      </>}
    </nav></div>
    {children}
  </>;
}
