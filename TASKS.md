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
  - 140 test tự động chạy qua; đã viết render.yaml
  - CI: `.github/workflows/test.yml` chạy kiểm tra kiểu, test và build mỗi lần đẩy mã (nếu tách `app` thành kho riêng thì chuyển tệp vào `app/.github/workflows/` và bỏ dòng `working-directory`)
  - Còn thiếu: dựng staging (cần tài khoản ở T04)

Xong khi: staging chạy được, bảng giá đọc từ cơ sở dữ liệu.

## Giai đoạn 2: Tài khoản
- [~] T09 Đăng ký, xác minh email, đăng nhập, quên mật khẩu, đổi mật khẩu (F01 đến F03)
  - Đăng ký, xác minh, đăng nhập, quên và đổi mật khẩu, đăng xuất mọi thiết bị: xong
  - Gửi email thật qua SMTP (worker, thử lại khi lỗi), đăng nhập Google (PKCE, state, nonce), tự xóa tài khoản: xong, có test
  - Còn thiếu: thử với dịch vụ email và khóa Google thật (cần tài khoản ở T04)
- [~] T10 Phân quyền, xác thực hai lớp cho quản trị, Turnstile, giới hạn tần suất
  - Phân quyền, xác thực hai lớp, giới hạn tần suất: xong và có test
  - Turnstile đã viết, chưa thử với khóa thật của Cloudflare

Xong khi: test quyền và test dò mật khẩu đều qua.

## Giai đoạn 3: Ví và đơn hàng
- [x] T11 Ví và sổ cái
- [~] T12 Nạp tiền qua QR, webhook SePay, đối soát (F06)
  - Mã chuyển khoản, QR, webhook ký HMAC, chống cộng trùng, cộng tay giao dịch không khớp: xong, thử bằng giao dịch giả lập
  - Còn thiếu: thử với SePay thật (kể cả ảnh QR), đối soát với API SePay
- [x] T13 Đặt đơn, theo dõi, hủy, hoàn tiền (F05, F07 đến F09)
  - Đặt đơn, theo dõi, hủy, hoàn tiền: xong; 100 lệnh đồng thời không sai số dư
  - Lọc đơn (trạng thái, tìm mã, ngày) và báo cáo đính kèm (F08): xong, có test

Xong khi: webhook gửi lặp và 100 lệnh đặt đồng thời không làm sai số dư.

## Giai đoạn 4: Vận hành nội bộ
- [x] T14 Quản trị đơn, dịch vụ, người dùng, nhật ký (F12 đến F15)
  - Đơn, dịch vụ và giá, người dùng và ví, nhật ký: xong
  - Giao việc cho nhân viên, lọc theo người phụ trách, ghi chú nội bộ (F12): xong, có test
- [~] T15 Phiếu hỗ trợ và email thông báo (F10, F11)
  - Phiếu hỗ trợ trao đổi qua lại, gắn phiếu với đơn, thư khi đơn đổi trạng thái và có báo cáo mới: xong
  - Gửi thư thật qua SMTP: đã viết và thử với máy chủ SMTP trên máy; còn thiếu: đặt SMTP_URL của dịch vụ email thật (T04)
- [x] T21 Cài đặt thanh toán, giao diện, liên hệ (F21 đến F23)
  - Tài khoản nhận tiền (cần mật khẩu và mã 6 số, có thư báo), tên, khẩu hiệu, màu, liên hệ: xong
  - Logo, favicon, ảnh bìa (lưu trong cơ sở dữ liệu), xem trước khi gõ, giờ làm việc: xong

## Giai đoạn 5: Cứng hóa và mở cửa
- [~] T16 Cấu hình Cloudflare, khóa đường vòng vào máy chủ, CSP
  - Đã có header bảo mật, khóa đường vòng bằng ORIGIN_SECRET, CSP theo nonce (không còn script nội tuyến)
  - Còn thiếu: cấu hình trên Cloudflare (cần tài khoản ở T04)
- [~] T17 Thử tải, rà soát bảo mật, diễn tập khôi phục
  - Kịch bản thử tải `npm run load-test`, đã chạy trên máy (xem app/README.md)
  - Còn thiếu: chạy lại trên staging, rà soát bảo mật độc lập, diễn tập khôi phục dữ liệu
- [~] T18 Giám sát, cảnh báo, sổ tay xử lý sự cố
  - Đã có /api/health, sổ tay sự cố ngắn trong app/README.md
  - Worker kiểm tra mỗi 5 phút (ví lệch sổ cái, tiền nạp chờ cộng tay, thư lỗi, đơn chờ quá 24 giờ) và báo qua Telegram
  - Còn thiếu: dịch vụ theo dõi /api/health từ bên ngoài (ví dụ UptimeRobot), đặt khóa Telegram thật
- [~] T19 Điều khoản, chính sách bảo mật, thông báo website
  - Bản nháp `/dieu-khoan` và `/chinh-sach-bao-mat`, mô tả đúng cách hệ thống xử lý dữ liệu, có dòng "Bản nháp" và chỗ [cần điền]
  - Còn thiếu: luật sư duyệt (T05), điền thông tin doanh nghiệp, chính sách hoàn tiền chính thức (T03), bỏ dòng bản nháp
- [ ] T20 Mở thử với 10 đến 20 khách, sửa lỗi, rồi công bố

## Sau MVP
- [x] F17 Cấp bậc tự động (chỉ nâng, theo tổng chi đơn đã xong)
- [x] F18 Báo cáo doanh thu (theo ngày hoặc tháng, theo dịch vụ, tải CSV)
- [x] F19 API cho đại lý (khóa API cho cấp Đại lý, tài liệu ở Tài khoản → API)
- [~] F20 Thông báo Zalo hoặc Telegram
  - Telegram cho đội vận hành: xong. Zalo: chưa làm (cần tài khoản Zalo OA)
