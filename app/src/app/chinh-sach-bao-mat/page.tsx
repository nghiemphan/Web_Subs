import Link from 'next/link';
import { DraftNotice } from '@/components/Draft';
import { Page } from '@/components/Page';
import { getSite } from '@/lib/admin';

export const metadata = { title: 'Chính sách bảo mật' };

// Mô tả đúng những gì hệ thống đang làm. Khi đổi cách xử lý dữ liệu, sửa trang này cùng lúc.
export default async function Privacy() {
  const s = await getSite().catch(() => null);
  return <Page title="Chính sách bảo mật">
    <article className="prose">
      <DraftNotice />
      <p className="muted">Cập nhật: [cần điền ngày có hiệu lực]</p>
      <h2>1. Ai xử lý dữ liệu của bạn</h2>
      <p>{s?.appName ?? 'LanTỏa'} do [cần điền: tên doanh nghiệp hoặc hộ kinh doanh, mã số thuế, địa chỉ] vận hành. Liên hệ về dữ liệu cá nhân: {s?.email || '[cần điền email]'}.</p>
      <h2>2. Dữ liệu chúng tôi thu thập</h2>
      <ul>
        <li><strong>Tài khoản:</strong> email, tên, mật khẩu (chỉ lưu dạng băm, không ai đọc được). Nếu bạn đăng nhập bằng Google: mã tài khoản Google, email và tên Google cung cấp.</li>
        <li><strong>Đơn hàng:</strong> dịch vụ, đường dẫn trang hoặc bài viết bạn gửi, ghi chú, số tiền, trạng thái, báo cáo kết quả.</li>
        <li><strong>Thanh toán:</strong> số tiền, nội dung chuyển khoản và thời điểm do ngân hàng gửi về qua SePay. Chúng tôi không lưu số thẻ hay mật khẩu ngân hàng.</li>
        <li><strong>Hỗ trợ:</strong> nội dung bạn trao đổi trong mục Hỗ trợ.</li>
        <li><strong>Kỹ thuật:</strong> địa chỉ IP, dùng tạm để chặn dò mật khẩu và gửi yêu cầu quá nhiều; nhật ký thao tác của nhân viên.</li>
      </ul>
      <h2>3. Dùng dữ liệu để làm gì</h2>
      <p>Tạo và bảo vệ tài khoản, thực hiện đơn hàng, cộng tiền nạp, gửi thư báo trạng thái đơn, trả lời hỗ trợ, tính cấp bậc ưu đãi, chống gian lận, và lưu chứng từ theo quy định kế toán. Chúng tôi không bán dữ liệu và không dùng dữ liệu của bạn để quảng cáo cho bên khác.</p>
      <h2>4. Bên thứ ba nhận dữ liệu</h2>
      <ul>
        <li>Render (máy chủ và cơ sở dữ liệu, đặt tại Singapore).</li>
        <li>Cloudflare (bảo vệ và tăng tốc website, chống máy tự động).</li>
        <li>SePay (nhận thông báo giao dịch chuyển khoản).</li>
        <li>[cần điền: nhà cung cấp email] (gửi thư cho bạn).</li>
        <li>Google, chỉ khi bạn chọn đăng nhập bằng Google.</li>
        <li>Telegram: đội vận hành nhận tin báo nội bộ (mã đơn, số tiền), không kèm email hay tên của bạn.</li>
        <li>Nền tảng quảng cáo bạn chọn (Facebook, TikTok…) nhận đường dẫn và nội dung cần chạy quảng cáo.</li>
        <li>Cơ quan nhà nước khi pháp luật yêu cầu.</li>
      </ul>
      <p>[cần luật sư xem: việc chuyển dữ liệu ra nước ngoài và hồ sơ đánh giá tác động theo Nghị định 13/2023/NĐ-CP.]</p>
      <h2>5. Cookie</h2>
      <p>Chúng tôi chỉ dùng cookie cần thiết: cookie phiên đăng nhập (7 ngày) và cookie tạm khi đăng nhập bằng Google (10 phút). Không dùng cookie theo dõi hay quảng cáo.</p>
      <h2>6. Lưu giữ</h2>
      <p>Dữ liệu tài khoản giữ tới khi bạn xóa tài khoản. Khi xóa, email, tên, mật khẩu và liên kết Google bị xóa ngay; đơn hàng, giao dịch ví và hóa đơn được giữ ở dạng không gắn với email hay tên trong [cần điền: số năm theo luật kế toán] năm. Nội dung hỗ trợ [cần điền: thời hạn giữ].</p>
      <h2>7. Quyền của bạn</h2>
      <p>Bạn có thể xem và sửa thông tin trong mục <Link href="/tai-khoan">Tài khoản</Link>, tự xóa tài khoản ở cùng trang, hoặc gửi yêu cầu qua <Link href="/ho-tro">Hỗ trợ</Link> để được cung cấp bản sao dữ liệu, rút lại đồng ý hay khiếu nại. Chúng tôi trả lời trong [cần điền] ngày.</p>
      <h2>8. Bảo mật</h2>
      <p>Kết nối mã hóa HTTPS, mật khẩu băm, xác thực hai lớp bắt buộc cho nhân viên, giới hạn số lần thử, nhật ký thao tác không sửa xóa được. Nếu có sự cố lộ dữ liệu, chúng tôi sẽ báo cho bạn và cơ quan có thẩm quyền theo quy định.</p>
    </article>
  </Page>;
}
