import Link from 'next/link';
import { notFound } from 'next/navigation';
import { catalog, levelRule, levels } from '@/lib/catalog';
import { FAQ } from '@/lib/home';
import { priceLabel } from '@/lib/pricing';
import { Faq } from '@/components/Faq';

type Props = { params: Promise<{ slug: string }> };
const find = async (slug: string) => (await catalog()).find(s => s.slug === slug);

export async function generateMetadata({ params }: Props) {
  const s = await find((await params).slug);
  if (!s) return {};
  const description = `${s.name} trên ${s.platformName}: ${s.description} Giá từ ${priceLabel(s)}. Người thật, báo cáo kết quả, hoàn tiền nếu không chạy.`.slice(0, 300);
  return { title: `${s.name} ${s.platformName} | Bảng giá và cách đặt`, description, alternates: { canonical: '/dich-vu/' + s.slug } };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const [services, tiers] = await Promise.all([catalog(), levels()]);
  const s = services.find(x => x.slug === slug);
  if (!s) notFound();
  const related = services.filter(x => x.platform === s.platform && x.slug !== s.slug);
  return <section><div className="wrap">
    <p className="muted"><Link href="/bang-gia">Bảng giá</Link> / <Link href={'/bang-gia?nen-tang=' + s.platform}>{s.platformName}</Link></p>
    <h1>{s.name}</h1>
    <p className="lead" style={{ maxWidth: 760 }}>{s.description}</p>
    <div className="row"><Link className="btn" href={'/dat-don?dv=' + s.slug}>Đặt dịch vụ này</Link><Link className="btn ghost" href="/bang-gia">Xem dịch vụ khác</Link></div>

    <h2 style={{ marginTop: 40 }}>Giá theo cấp bậc</h2>
    {s.kind === 'ads' && <p className="notice">Ngân sách quảng cáo trả thẳng cho {s.platformName} và không đổi theo cấp bậc; ưu đãi chỉ áp dụng cho phí dịch vụ.</p>}
    <div className="scroll"><table><thead><tr><th>Cấp bậc</th><th>Điều kiện</th><th>Giá</th></tr></thead><tbody>
      {tiers.map(l => <tr key={l.id}><td>{l.name}</td><td>{levelRule(l)}</td><td>{priceLabel(s, l.discountPercent)}</td></tr>)}
    </tbody></table></div>

    <h2 style={{ marginTop: 40 }}>Cách đặt</h2>
    <ol className="steps">
      <li><h3>Nạp tiền</h3><p className="muted">Quét mã QR, số dư cộng tự động.</p></li>
      <li><h3>Dán đường dẫn</h3><p className="muted">Trang, bài viết hoặc gian hàng {s.platformName} cần làm.</p></li>
      <li><h3>Nhân viên duyệt</h3><p className="muted">Lên kế hoạch và báo cho bạn trong giờ làm việc.</p></li>
      <li><h3>Nhận báo cáo</h3><p className="muted">Theo dõi tiến độ và tải báo cáo trong trang đơn hàng.</p></li>
    </ol>

    <h2 style={{ marginTop: 40 }}>Câu hỏi thường gặp</h2>
    <Faq items={FAQ.slice(0, 5)} />

    {related.length > 0 && <><h2 style={{ marginTop: 40 }}>Dịch vụ {s.platformName} khác</h2>
      <ul className="related">{related.map(r => <li key={r.slug}><Link href={'/dich-vu/' + r.slug}>{r.name}</Link> <span className="muted">{priceLabel(r)}</span></li>)}</ul></>}
  </div></section>;
}
