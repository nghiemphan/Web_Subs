# LanTỏa: danh sách công việc

Quy ước: `[x]` xong và đã có kiểm thử, `[~]` làm được một phần (ghi rõ còn thiếu gì), `[ ]` chưa làm.
Đặc tả đầy đủ (F01 đến F23) nằm trong tài liệu dự án. Mã nguồn bản chạy thật nằm trong thư mục `app/`.

## Đã xong trước đó
- [x] Web mẫu tĩnh: trang chủ, bảng giá, đặt đơn, đơn hàng, công cụ
- [x] Trang admin mẫu: dịch vụ, giá, thanh toán, giao diện, liên hệ

## Giai đoạn 0: Chốt đầu vào (bạn làm)
- [ ] T01 Duyệt tài liệu dự án và các giả định ở mục 1
- [ ] T02 Chốt tên, tra nhãn hiệu, mua tên miền
- [ ] T03 Gửi danh sách dịch vụ, giá thật, chính sách hủy và hoàn tiền
- [ ] T04 Tạo tài khoản GitHub, Cloudflare, Render, SePay, dịch vụ email
- [ ] T05 Hỏi luật sư và kế toán các điểm ở mục 6

## Giai đoạn 1: Nền tảng
- [x] T06 Khởi tạo dự án Next.js, chuyển giao diện sang
  - Trang chủ (rút gọn), bảng giá đọc từ cơ sở dữ liệu, các trang tài khoản, ví, đơn
  - Bảng giá (F04): lọc theo nền tảng, xem giá theo cấp bậc (mặc định cấp của khách đang đăng nhập), bảng cấp bậc, lưu đệm Redis 5 phút, tự xóa khi quản trị sửa dịch vụ
  - Trang công cụ miễn phí `/cong-cu` (F16): tạo mã QR (hỗ trợ tiếng Việt, tải PNG), sao chép ký tự đặc biệt
- [x] T07 Migration 17 bảng và dữ liệu mẫu
- [~] T08 Test tự động và môi trường staging
  - 79 test tự động chạy qua; đã viết render.yaml
  - CI: `.github/workflows/test.yml` chạy kiểm tra kiểu, test và build mỗi lần đẩy mã (nếu tách `app` thành kho riêng thì chuyển tệp vào `app/.github/workflows/` và bỏ dòng `working-directory`)
  - Còn thiếu: dựng staging (cần tài khoản ở T04)

Xong khi: staging chạy được, bảng giá đọc từ cơ sở dữ liệu.

## Giai đoạn 2: Tài khoản
- [~] T09 Đăng ký, xác minh email, đăng nhập, quên mật khẩu, đổi mật khẩu (F01 đến F03)
  - Đăng ký, xác minh, đăng nhập, quên và đổi mật khẩu, đăng xuất mọi thiết bị: xong
  - Còn thiếu: gửi email thật, đăng nhập Google, yêu cầu xóa tài khoản
- [~] T10 Phân quyền, xác thực hai lớp cho quản trị, Turnstile, giới hạn tần suất
  - Phân quyền, xác thực hai lớp, giới hạn tần suất: xong và có test
  - Turnstile đã viết, chưa thử với khóa thật của Cloudflare

Xong khi: test quyền và test dò mật khẩu đều qua.

## Giai đoạn 3: Ví và đơn hàng
- [x] T11 Ví và sổ cái
- [~] T12 Nạp tiền qua QR, webhook SePay, đối soát (F06)
  - Mã chuyển khoản, QR, webhook ký HMAC, chống cộng trùng, cộng tay giao dịch không khớp: xong, thử bằng giao dịch giả lập
  - Còn thiếu: thử với SePay thật (kể cả ảnh QR), đối soát với API SePay
- [~] T13 Đặt đơn, theo dõi, hủy, hoàn tiền (F05, F07 đến F09)
  - Đặt đơn, theo dõi, hủy, hoàn tiền: xong; 100 lệnh đồng thời không sai số dư
  - Còn thiếu: lọc đơn, báo cáo đính kèm (F08)

Xong khi: webhook gửi lặp và 100 lệnh đặt đồng thời không làm sai số dư.

## Giai đoạn 4: Vận hành nội bộ
- [~] T14 Quản trị đơn, dịch vụ, người dùng, nhật ký (F12 đến F15)
  - Đơn, dịch vụ và giá, người dùng và ví, nhật ký: xong
  - Còn thiếu: giao việc cho nhân viên và ghi chú nội bộ (F12)
- [~] T15 Phiếu hỗ trợ và email thông báo (F10, F11)
  - Phiếu hỗ trợ trao đổi qua lại: xong; thư mới chỉ xếp hàng đợi
  - Còn thiếu: gửi email thật, thư khi đơn đổi trạng thái, gắn phiếu với đơn
- [~] T21 Cài đặt thanh toán, giao diện, liên hệ (F21 đến F23)
  - Tài khoản nhận tiền (cần mật khẩu và mã 6 số, có thư báo), tên, khẩu hiệu, màu, liên hệ: xong
  - Còn thiếu: logo, favicon, banner, xem trước, giờ làm việc

## Giai đoạn 5: Cứng hóa và mở cửa
- [~] T16 Cấu hình Cloudflare, khóa đường vòng vào máy chủ, CSP
  - Đã có header bảo mật, CSP, khóa đường vòng bằng ORIGIN_SECRET
  - Còn thiếu: cấu hình trên Cloudflare, bỏ cho phép script nội tuyến
- [ ] T17 Thử tải, rà soát bảo mật, diễn tập khôi phục
- [~] T18 Giám sát, cảnh báo, sổ tay xử lý sự cố
  - Đã có /api/health, đối soát ví mỗi 15 phút, sổ tay sự cố ngắn trong app/README.md
  - Còn thiếu: dịch vụ giám sát và cảnh báo
- [ ] T19 Điều khoản, chính sách bảo mật, thông báo website
- [ ] T20 Mở thử với 10 đến 20 khách, sửa lỗi, rồi công bố

## Sau MVP
- [ ] F17 Cấp bậc tự động
- [ ] F18 Báo cáo doanh thu
- [ ] F19 API cho đại lý
- [ ] F20 Thông báo Zalo hoặc Telegram
