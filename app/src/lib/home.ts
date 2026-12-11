import { query } from './db';
import { redis } from './redis';

// Số liệu thật cho trang chủ. Chỉ hiện khi đã đủ lớn để không phản tác dụng.
export const STATS_MIN_ORDERS = 50;
export type Stats = { completed: number; customers: number; platforms: number };
export async function homeStats(): Promise<Stats> {
  const key = 'cache:home-stats:v1';
  const hit = await redis().get(key).catch(() => null);
  if (hit) return JSON.parse(hit);
  const [row] = await query<Stats>(`select
    (select count(*)::int from orders where status in ('completed','partially_refunded')) completed,
    (select count(distinct user_id)::int from orders where status in ('completed','partially_refunded')) customers,
    (select count(distinct platform_id)::int from services where active) platforms`);
  await redis().set(key, JSON.stringify(row), 'EX', 600).catch(() => {});
  return row;
}

// Câu hỏi thường gặp: dùng cho trang chủ và trang từng dịch vụ.
export const FAQ: [string, string][] = [
  ['Tôi có phải đưa mật khẩu Facebook, TikTok hay Shopee không?', 'Không. Bạn chỉ gửi đường dẫn trang, bài viết hoặc gian hàng. Với quảng cáo, chúng tôi chạy từ tài khoản quảng cáo của mình hoặc bạn cấp quyền đối tác trong Business Manager, không bao giờ cần mật khẩu. Đừng đưa mật khẩu cho bất kỳ ai, kể cả người tự xưng là nhân viên của chúng tôi.'],
  ['Người tương tác có phải người thật không?', 'Có. Chúng tôi chỉ dùng quảng cáo chính thức của nền tảng và nhân sự thật làm nội dung. Không dùng tài khoản ảo hay phần mềm tăng số, nên kết quả không bị nền tảng xoá và trang của bạn không bị phạt.'],
  ['Bao lâu thì đơn bắt đầu chạy?', 'Nhân viên duyệt kế hoạch trong giờ làm việc. Quảng cáo còn phải chờ nền tảng duyệt, thường trong một ngày. Mỗi bước đều có thư báo và hiện trong trang đơn hàng.'],
  ['Nạp tiền như thế nào?', 'Vào trang Nạp tiền, quét mã QR hoặc chuyển khoản đúng nội dung. Số dư được cộng tự động sau khi ngân hàng báo có, thường chỉ sau vài phút.'],
  ['Nếu đơn không chạy được thì sao?', 'Đơn chưa chạy thì bạn tự hủy được và nhận lại đủ tiền vào ví. Đơn đang chạy mà phải dừng thì phần ngân sách chưa tiêu được hoàn lại, có ghi rõ số tiền.'],
  ['Làm sao để có giá tốt hơn?', 'Tổng chi càng cao thì cấp bậc càng cao và phí dịch vụ càng giảm. Cấp bậc tự lên khi đơn hoàn thành. Ngân sách trả cho nền tảng thì giữ nguyên, không bị giảm hay cộng thêm.'],
  ['Tôi theo dõi đơn ở đâu?', 'Trong mục Đơn hàng: trạng thái, ghi chú của nhân viên và báo cáo kết quả (ảnh, PDF, Excel) của từng đơn.'],
];
