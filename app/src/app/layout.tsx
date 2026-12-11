import './globals.css';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { DEFAULT_SITE, getImages, getSite } from '@/lib/admin';
import { currentUser } from '@/lib/web';
import { logout } from './actions';
import { ContactDock } from '@/components/ContactDock';
import { appUrl } from '@/lib/mail';

export const dynamic = 'force-dynamic';
const site = () => getSite().catch(() => DEFAULT_SITE);
const images = () => getImages().catch(() => ({} as Awaited<ReturnType<typeof getImages>>));
export async function generateMetadata() {
  const [s, img] = await Promise.all([site(), images()]);
  return {
    metadataBase: new URL(appUrl('/')),
    title: `${s.appName} | ${s.slogan}`,
    description: `${s.appName}: chạy quảng cáo chính thức và làm nội dung cho Facebook, TikTok, YouTube, Instagram, Shopee. Người thật, giá minh bạch, nạp tiền tự động, báo cáo từng đơn.`,
    openGraph: { siteName: s.appName, type: 'website', locale: 'vi_VN', images: img.banner ? ['/api/files/' + img.banner] : undefined },
    icons: { icon: img.favicon ? '/api/files/' + img.favicon : '/favicon.svg' } };
}

export default async function Layout({ children }: { children: ReactNode }) {
  const [user, s, img] = await Promise.all([currentUser().catch(() => null), site(), images()]);
  return (
    <html lang="vi" style={s.color ? { '--accent': s.color, '--accent-dark': s.color } as CSSProperties : undefined}><body>
      <header><div className="wrap">
        <Link className="logo" href="/">{img.logo ? <img className="logo-img" src={'/api/files/' + img.logo} alt={s.appName} /> : s.appName}</Link>
        <nav aria-label="Chính">
          <Link href="/bang-gia">Bảng giá</Link>
          <Link href="/cong-cu">Công cụ</Link>
          {user ? <>
            <Link href="/dat-don">Đặt đơn</Link><Link href="/don-hang">Đơn hàng</Link><Link href="/nap-tien">Nạp tiền</Link><Link href="/ho-tro">Hỗ trợ</Link><Link href="/tai-khoan">Tài khoản</Link>
            {user.role !== 'customer' && <Link href="/admin">Quản trị</Link>}
            <form action={logout} className="site-header-form"><button className="linklike">Đăng xuất</button></form>
          </> : <><Link href="/dang-nhap">Đăng nhập</Link><Link href="/dang-ky">Đăng ký</Link></>}
        </nav>
      </div></header>
      <main>{children}</main>
      <footer><div className="wrap">
        <p><strong>{s.appName}</strong>, {s.slogan.charAt(0).toLowerCase() + s.slogan.slice(1)}.</p>
        {s.hours && <p>Giờ làm việc: {s.hours}</p>}
        {s.phone && <p>Điện thoại: {s.phone}</p>}
        {s.email && <p>Email: <a href={'mailto:' + s.email}>{s.email}</a></p>}
        {s.zalo && <p><a href={s.zalo} rel="noopener">Zalo</a></p>}
        {s.facebook && <p><a href={s.facebook} rel="noopener">Facebook</a></p>}
        {s.telegram && <p><a href={s.telegram} rel="noopener">Telegram</a></p>}
        {s.address && <p>{s.address}</p>}
        <p className="footer-links"><Link href="/dieu-khoan">Điều khoản sử dụng</Link><Link href="/chinh-sach-bao-mat">Chính sách bảo mật</Link></p>
      </div></footer>
      <ContactDock site={s} />
    </body></html>
  );
}
