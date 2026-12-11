import Link from 'next/link';
import { getImages } from '@/lib/admin';
import { catalog, levels, platformsOf } from '@/lib/catalog';
import { homeStats, STATS_MIN_ORDERS } from '@/lib/home';
import { priceLabel } from '@/lib/pricing';
import { currentUser } from '@/lib/web';
import { Faq } from '@/components/Faq';

const FEATURES: [string, string][] = [
  ['Người thật, quảng cáo chính thức', 'Chạy bằng công cụ quảng cáo của Facebook, TikTok, YouTube, Shopee. Không tài khoản ảo, không bị xoá tương tác, không làm trang bị phạt.'],
  ['Giá minh bạch', 'Tách rõ ngân sách trả cho nền tảng và phí dịch vụ. Báo giá hiện ngay khi bạn nhập ngân sách.'],
  ['Nạp tiền tự động', 'Quét mã QR hoặc chuyển khoản, số dư được cộng tự động sau khi ngân hàng báo có.'],
  ['Theo dõi từng bước', 'Mỗi lần đổi trạng thái đều có thư báo kèm ghi chú của nhân viên, và báo cáo kết quả đính kèm trong đơn.'],
  ['Giá tốt theo cấp bậc', 'Tổng chi càng cao, phí dịch vụ càng giảm. Cấp bậc tự lên khi đơn hoàn thành.'],
  ['Hoàn tiền rõ ràng', 'Đơn chưa chạy hủy là hoàn đủ. Đơn phải dừng giữa chừng được hoàn phần chưa tiêu, ghi rõ số tiền.'],
];
const STEPS: [string, string][] = [
  ['Tạo tài khoản', 'Đăng ký bằng email hoặc Google, khoảng một phút.'],
  ['Nạp tiền', 'Quét mã QR ở trang Nạp tiền, số dư cộng tự động.'],
  ['Đặt đơn', 'Chọn dịch vụ, dán đường dẫn trang hoặc bài viết, xem báo giá rồi đặt.'],
  ['Nhận báo cáo', 'Theo dõi tiến độ, nhận thư báo và báo cáo kết quả trong trang đơn hàng.'],
];
const vn = (n: number) => n.toLocaleString('vi-VN');

export default async function Home({ searchParams }: { searchParams: Promise<{ 'da-xoa'?: string }> }) {
  const deleted = (await searchParams)['da-xoa'] === '1';
  const [{ banner }, services, tiers, stats, user] = await Promise.all([
    getImages().catch(() => ({ banner: undefined })), catalog().catch(() => []), levels().catch(() => []),
    homeStats().catch(() => null), currentUser().catch(() => null)]);
  const platforms = platformsOf(services);
  // Mỗi nền tảng một dịch vụ tiêu biểu (dịch vụ đầu tiên theo thứ tự danh mục).
  const preview = platforms.map(p => services.find(s => s.platform === p.slug)!).slice(0, 6);
  const base = tiers[0]?.discountPercent ?? 0;
  const start = user ? '/dat-don' : '/dang-ky';
  return (<>
    {deleted && <div className="wrap"><p className="notice" role="status">Tài khoản của bạn đã được xóa.</p></div>}
    <section className="hero"><div className="wrap" style={banner ? undefined : { gridTemplateColumns: '1fr' }}><div>
      <h1>Dịch vụ mạng xã hội giá rẻ, người xem là người thật</h1>
      <p className="lead">Chúng tôi chạy quảng cáo chính thức và làm nội dung cho shop, nhà sáng tạo và đại lý. Bạn thấy rõ tiền nào trả cho nền tảng, tiền nào là phí dịch vụ.</p>
      <div className="row"><Link className="btn" href={start}>{user ? 'Đặt đơn' : 'Đăng ký miễn phí'}</Link><Link className="btn ghost" href="/bang-gia">Xem bảng giá</Link></div>
      {platforms.length > 0 && <ul className="platforms" aria-label="Nền tảng hỗ trợ">{platforms.map(p => <li key={p.slug}><Link href={'/bang-gia?nen-tang=' + p.slug}>{p.name}</Link></li>)}</ul>}
    </div>{banner && <img className="hero-img" src={'/api/files/' + banner} alt="" />}</div></section>

    {stats && stats.completed >= STATS_MIN_ORDERS && <section className="stats"><div className="wrap">
      <p><strong>{vn(stats.completed)}</strong>đơn đã hoàn thành</p>
      <p><strong>{vn(stats.customers)}</strong>khách hàng đã dùng dịch vụ</p>
      <p><strong>{stats.platforms}</strong>nền tảng</p>
    </div></section>}

    <section><div className="wrap">
      <h2>Vì sao chọn chúng tôi</h2>
      <div className="features">{FEATURES.map(([t, d]) => <article key={t}><h3>{t}</h3><p>{d}</p></article>)}</div>
    </div></section>

    <section className="alt"><div className="wrap">
      <h2>Bốn bước để bắt đầu</h2>
      <ol className="steps">{STEPS.map(([t, d]) => <li key={t}><h3>{t}</h3><p className="muted">{d}</p></li>)}</ol>
      <div className="row"><Link className="btn" href={start}>{user ? 'Đặt đơn ngay' : 'Tạo tài khoản'}</Link></div>
    </div></section>

    {preview.length > 0 && <section><div className="wrap">
      <h2>Giá tham khảo</h2>
      <p className="muted">Mỗi nền tảng một dịch vụ tiêu biểu. Bảng giá đầy đủ có {services.length} dịch vụ và giá theo từng cấp bậc.</p>
      <div className="scroll"><table className="stack"><thead><tr><th>Dịch vụ</th><th>Nền tảng</th><th>Giá</th></tr></thead><tbody>
        {preview.map(s => <tr key={s.id}><td><Link href={'/dich-vu/' + s.slug}>{s.name}</Link></td><td>{s.platformName}</td><td>{priceLabel(s, base)}</td></tr>)}
      </tbody></table></div>
      <div className="row"><Link className="btn ghost" href="/bang-gia">Xem bảng giá đầy đủ</Link></div>
    </div></section>}

    <section className="alt"><div className="wrap">
      <h2>Câu hỏi thường gặp</h2>
      <Faq />
      <p className="muted" style={{ marginTop: 16 }}>Chưa thấy câu trả lời? <Link href={user ? '/ho-tro' : '/dang-ky'}>Gửi yêu cầu hỗ trợ</Link> hoặc bấm nút liên hệ ở góc màn hình.</p>
    </div></section>

    {!user && <section className="cta"><div className="wrap">
      <h2>Bắt đầu trong vài phút</h2>
      <p>Đăng ký miễn phí, nạp tiền tự động, theo dõi mọi đơn ở một nơi.</p>
      <div className="row"><Link className="btn" href="/dang-ky">Đăng ký miễn phí</Link><Link className="btn ghost" href="/dang-nhap">Đăng nhập</Link></div>
    </div></section>}
  </>);
}
