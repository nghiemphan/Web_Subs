# LanTỏa: ứng dụng chính

Thư mục này là bản chạy thật (Next.js + PostgreSQL + Redis). Các tệp `.html` ở thư mục ngoài chỉ là bản mẫu giao diện.

## Chạy trên máy Windows

Cần cài [Node.js 22](https://nodejs.org) và [Docker Desktop](https://www.docker.com/products/docker-desktop/). Mở PowerShell trong thư mục `app`:

```powershell
docker compose up -d
copy .env.example .env      # mở .env, điền APP_SECRET và SEPAY_WEBHOOK_SECRET (chuỗi bất kỳ, dài)
npm ci
npm run migrate
npm run seed                # chỉ chạy một lần; chạy lại sẽ thêm lại dịch vụ mẫu bạn đã xóa
npm run set-payment -- Vietcombank 0123456789 "TEN CHU TAI KHOAN"
npm run dev
```

Mở http://localhost:3000.

## Tạo tài khoản quản trị

1. Đăng ký trên web. Khi chạy `npm run dev`, thư xác minh **không được gửi đi** mà in ra cửa sổ PowerShell; mở liên kết ở đó.
2. `npm run create-admin -- email@cua.ban` (thêm `staff` sau email để cấp quyền nhân viên, `customer` để thu hồi)
3. Đăng nhập, vào **Tài khoản**, bấm **Tạo khóa**, thêm khóa vào Google Authenticator, nhập mã 6 số.
4. Mục **Quản trị** hiện trên thanh trên cùng.

## Kiểm tra

```powershell
npm test            # cần docker compose đang chạy; xóa và tạo lại cơ sở dữ liệu lantoa_test
npm run build
npm run typecheck
```

## Thử tải (T17)

```
npm run load-test -- --url https://<staging> --seconds 60 --concurrency 50
```

Thêm `--session <cookie phiên>` để thử cả trang cần đăng nhập, `--origin <ORIGIN_SECRET>` nếu máy chủ đã khóa đường vòng. Lệnh báo ĐẠT khi p95 dưới 500 ms và lỗi dưới 1%. Chỉ chạy vào staging của bạn.

Kết quả lần đầu (máy thử 4 nhân, bản build thật, Postgres và Redis cùng máy, 30 luồng, 20 giây): 3.634 yêu cầu, khoảng 180 yêu cầu/giây, p50 164 ms, p95 252 ms, không lỗi. Đặt đơn đồng thời đã có test riêng (100 lệnh cùng lúc không sai số dư). Cần chạy lại trên staging Render vì cấu hình máy khác.

## Đưa lên mạng thử (Render)

Hướng dẫn từng bước đầy đủ: [`DEPLOY.md`](../DEPLOY.md) ở gốc kho.

1. `render.yaml` nằm ở gốc kho, các dịch vụ dùng `rootDir: app`; dùng thẳng kho này. Không đẩy tệp `.env`.
2. Trên Render: New, Blueprint, chọn kho, nhánh `main`. Điền các biến được hỏi. Các gói này tính tiền.
3. Mở Shell của `lantoa-web`: `npm run seed`, rồi `npm run set-payment -- ...`.
4. Trên SePay, đặt webhook tới `https://<tên-miền>/api/webhooks/sepay`, kiểu xác thực HMAC-SHA256, cùng khóa với `SEPAY_WEBHOOK_SECRET`.

## Cấu hình thêm cho bản chạy thật

Đặt trên Render (đã khai trong `render.yaml`, xem giải thích trong `.env.example`):

- **Gửi email**: `SMTP_URL`, `MAIL_FROM` cho `lantoa-worker`. Chưa đặt thì thư chỉ nằm trong hàng đợi và khách mới không xác minh được email.
- **Tin báo Telegram**: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` cho `lantoa-worker`.
- **Đăng nhập Google**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` cho `lantoa-web`; địa chỉ chuyển hướng `APP_URL/api/auth/google/callback`. Chưa đặt thì nút Google tự ẩn.

## Chưa có, phải làm trước khi nhận khách thật

- Thử với SePay thật và đối soát với API của SePay (hiện chỉ đối soát ví với sổ cái).
- Cấu hình Cloudflare, theo dõi `/api/health` từ bên ngoài, diễn tập khôi phục dữ liệu, chạy lại thử tải trên staging.
- Điều khoản và chính sách bảo mật đang là bản nháp: cần luật sư duyệt và điền thông tin doanh nghiệp.
- Thông báo qua Zalo.

## Khi có sự cố

| Dấu hiệu | Việc làm |
|---|---|
| `/api/health` trả 503 | Kiểm tra PostgreSQL và Key Value trên Render |
| Khách chuyển tiền chưa được cộng | Quản trị, **Giao dịch chờ**; đối chiếu sao kê rồi cộng tay |
| Nhật ký worker báo "ví lệch sổ cái" | Tạm ẩn tài khoản nhận tiền, đối chiếu bảng `ledger_entries` trước khi sửa |
| Nghi bị tấn công | Bật Under Attack trên Cloudflare, chừa đường dẫn webhook |
| Lộ tài khoản quản trị | Khóa tài khoản, kiểm tra **Nhật ký** và tài khoản nhận tiền |
