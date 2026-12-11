import Link from 'next/link';
import { DraftNotice } from '@/components/Draft';
import { Page } from '@/components/Page';
import { getSite } from '@/lib/admin';

export const metadata = { title: 'Điều khoản sử dụng' };

// Các điều về ví, hủy và hoàn tiền mô tả đúng cách hệ thống đang chạy; chính sách cuối cùng chờ T03 và luật sư.
export default async function Terms() {
  const s = await getSite().catch(() => null);
  const name = s?.appName ?? 'LanTỏa';
  return <Page title="Điều khoản sử dụng">
    <article className="prose">
      <DraftNotice />
      <p className="muted">Cập nhật: [cần điền ngày có hiệu lực]</p>
      <h2>1. Về dịch vụ</h2>
      <p>{name} do [cần điền: tên doanh nghiệp, mã số thuế, địa chỉ] cung cấp dịch vụ chạy quảng cáo chính thức trên các nền tảng mạng xã hội và sản xuất nội dung. Chúng tôi không bán tương tác ảo, tài khoản ảo hay lượt xem từ máy tự động.</p>
      <h2>2. Tài khoản</h2>
      <p>Bạn cần từ đủ 18 tuổi [cần luật sư xác nhận], dùng email thật và tự giữ mật khẩu. Bạn chịu trách nhiệm về mọi đơn đặt từ tài khoản và khóa API của mình. Chúng tôi có thể khóa tài khoản vi phạm điều khoản này.</p>
      <h2>3. Ví và nạp tiền</h2>
      <p>Bạn nạp tiền vào ví bằng chuyển khoản theo mã nạp được cấp. Tiền được cộng tự động khi ngân hàng báo về; chuyển sai nội dung thì đội hỗ trợ cộng tay sau khi kiểm tra. Số dư ví chỉ dùng để đặt dịch vụ trên {name}. [cần điền: có cho rút số dư không, điều kiện và phí.]</p>
      <h2>4. Giá và cách tính tiền</h2>
      <p>Giá công bố ở <Link href="/bang-gia">Bảng giá</Link>. Với dịch vụ quảng cáo, ngân sách được trả nguyên cho nền tảng; phí dịch vụ tính theo phần trăm ngân sách, có mức tối thiểu. Ưu đãi cấp bậc chỉ giảm phí dịch vụ. Giá của đơn được chốt tại lúc đặt và không đổi sau đó.</p>
      <h2>5. Thực hiện đơn</h2>
      <p>Đơn đi qua các bước: chờ xác nhận, duyệt kế hoạch, đang chạy, hoàn thành. Kết quả quảng cáo (lượt xem, người theo dõi, đơn hàng) phụ thuộc nền tảng và nội dung của bạn; chúng tôi cam kết chạy đúng ngân sách và kế hoạch đã duyệt, không cam kết một con số kết quả cụ thể [cần luật sư xem].</p>
      <h2>6. Hủy và hoàn tiền</h2>
      <ul>
        <li>Đơn đang chờ xác nhận: bạn tự hủy được, hoàn đủ 100% về ví.</li>
        <li>Đơn đã duyệt kế hoạch nhưng chưa chạy: liên hệ hỗ trợ để hủy, hoàn đủ về ví.</li>
        <li>Đơn đang chạy: có thể dừng; hoàn về ví phần ngân sách và phí chưa dùng [cần điền: cách tính phần đã dùng].</li>
        <li>Đơn đã hoàn thành: không hoàn tiền, trừ khi chúng tôi làm sai kế hoạch đã duyệt.</li>
      </ul>
      <p>[cần điền theo T03: chính sách hủy và hoàn tiền chính thức.]</p>
      <h2>7. Nội dung bị cấm</h2>
      <p>Không nhận đơn quảng cáo cho nội dung vi phạm pháp luật Việt Nam hoặc chính sách của nền tảng: cờ bạc, hàng cấm, lừa đảo, mạo danh, xâm phạm bản quyền, nội dung người lớn, thông tin sai về y tế và tài chính, và các nội dung khác nền tảng từ chối. Đơn vi phạm bị từ chối và hoàn tiền về ví; trường hợp nghiêm trọng có thể bị khóa tài khoản.</p>
      <h2>8. Giới hạn trách nhiệm</h2>
      <p>[cần luật sư soạn: trách nhiệm khi nền tảng khóa tài khoản quảng cáo, gián đoạn dịch vụ, mức bồi thường tối đa.]</p>
      <h2>9. Giải quyết tranh chấp</h2>
      <p>Hai bên ưu tiên thương lượng qua <Link href="/ho-tro">Hỗ trợ</Link>. [cần luật sư điền: luật áp dụng và cơ quan giải quyết.]</p>
      <h2>10. Thay đổi điều khoản</h2>
      <p>Khi đổi điều khoản, chúng tôi đăng bản mới trên trang này và báo qua email ít nhất [cần điền] ngày trước khi áp dụng. Đơn đã đặt vẫn theo điều khoản lúc đặt.</p>
      <p>Xem thêm <Link href="/chinh-sach-bao-mat">Chính sách bảo mật</Link>. Liên hệ: {s?.email || '[cần điền email]'}{s?.phone && `, ${s.phone}`}.</p>
    </article>
  </Page>;
}
