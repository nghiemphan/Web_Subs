import Link from 'next/link';
import { getImages } from '@/lib/admin';
export default async function Home({ searchParams }: { searchParams: Promise<{ 'da-xoa'?: string }> }) {
  const deleted = (await searchParams)['da-xoa'] === '1';
  const { banner } = await getImages().catch(() => ({ banner: undefined }));
  return (<>
    {deleted && <div className="wrap"><p className="notice" role="status">Tài khoản của bạn đã được xóa.</p></div>}
    <section className="hero"><div className="wrap" style={banner ? undefined : { gridTemplateColumns: '1fr' }}><div>
      <h1>Dịch vụ mạng xã hội giá rẻ, người xem là người thật</h1>
      <p className="lead">Chúng tôi chạy quảng cáo chính thức và làm nội dung cho shop, nhà sáng tạo và đại lý. Bạn thấy rõ tiền nào trả cho nền tảng, tiền nào là phí dịch vụ.</p>
      <div className="row"><Link className="btn" href="/dat-don">Đặt đơn</Link><Link className="btn ghost" href="/bang-gia">Xem bảng giá</Link></div>
    </div>{banner && <img className="hero-img" src={'/api/files/' + banner} alt="" />}</div></section>
  </>);
}
