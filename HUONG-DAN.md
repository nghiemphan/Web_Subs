# LanTỏa: hướng dẫn cài đặt, deploy và sử dụng

Tài liệu này dành cho chủ website và nhân viên vận hành. Mã nguồn nằm trong thư mục `app/`. Bản tiếng Anh ngắn hơn nằm ở `DEPLOY.md`.

**LanTỏa bán gì:** quảng cáo chính thống (Meta, TikTok, YouTube, Google, Shopee...) và sản xuất nội dung (dựng video, thiết kế ảnh, chăm sóc trang, SEO). Website **không** bán lượt thích, theo dõi, người xem hay đánh giá ảo. Đừng thêm các dịch vụ đó vào bảng giá.

## Mục lục

1. [Tổng quan hệ thống](#1-tổng-quan-hệ-thống)
2. [Chạy trên máy của bạn](#2-chạy-trên-máy-của-bạn)
3. [Đăng ký các dịch vụ bên ngoài](#3-đăng-ký-các-dịch-vụ-bên-ngoài)
4. [Deploy lên Render](#4-deploy-lên-render)
5. [Sau khi deploy: thiết lập lần đầu](#5-sau-khi-deploy-thiết-lập-lần-đầu)
6. [Hướng dẫn cho khách hàng](#6-hướng-dẫn-cho-khách-hàng)
7. [Hướng dẫn cho nhân viên và quản trị](#7-hướng-dẫn-cho-nhân-viên-và-quản-trị)
8. [Vận hành hằng ngày và bảo mật](#8-vận-hành-hằng-ngày-và-bảo-mật)
9. [Xử lý sự cố](#9-xử-lý-sự-cố)
10. [Trước khi nhận khách thật](#10-trước-khi-nhận-khách-thật)

---

## 1. Tổng quan hệ thống

| Thành phần | Vai trò | Lệnh chạy |
| --- | --- | --- |
| Web (Next.js) | Giao diện khách, trang quản trị, API, nhận webhook ngân hàng | `npm run dev` (máy bạn) hoặc `npm start` (máy chủ) |
| Worker | Gửi email và tin Telegram từ hàng đợi, kiểm tra sổ cái định kỳ | `npm run worker` |
| PostgreSQL | Lưu người dùng, đơn, ví, sổ cái, nhật ký | Docker (máy bạn) hoặc Render |
| Redis | Phiên đăng nhập, giới hạn tốc độ, hàng đợi thư | Docker (máy bạn) hoặc Render |

Luồng tiền: khách tạo mã chuyển khoản, chuyển tiền vào tài khoản ngân hàng của bạn, SePay báo về webhook, hệ thống cộng tiền vào ví, khách dùng ví để đặt đơn. Mọi biến động ví được ghi vào sổ cái chỉ thêm, không sửa.

**Worker rất quan trọng.** Nếu không chạy worker, không có email nào được gửi (kể cả thư xác minh tài khoản).

---

## 2. Chạy trên máy của bạn

Cần cài: **Node.js 22**, **Docker Desktop**, **Git**. Chạy mọi lệnh trong thư mục `app`.

### 2.1 Lần đầu

| Bước | Việc làm |
| --- | --- |
| 1 | Mở Docker Desktop, chờ đến khi nó báo đang chạy |
| 2 | `docker compose up -d` (PostgreSQL ở cổng **5433**, Redis ở cổng 6379, chỉ truy cập từ máy bạn) |
| 3 | Sao chép `.env.example` thành `.env` (PowerShell: `copy .env.example .env`) |
| 4 | Mở `.env`, điền `APP_SECRET` (chuỗi ngẫu nhiên từ 32 ký tự) và `SEPAY_WEBHOOK_SECRET` (chuỗi ngẫu nhiên bất kỳ) |
| 5 | `npm ci` |
| 6 | `npm run migrate` (tạo bảng) |
| 7 | `npm run seed` (nạp dịch vụ mẫu, **chỉ chạy một lần**) |
| 8 | `npm run dev`, rồi mở http://localhost:3000 |

Nếu `npm ci` báo lỗi chứng chỉ (`UNABLE_TO_VERIFY_LEAF_SIGNATURE`), chạy trong PowerShell: `$env:NODE_OPTIONS='--use-system-ca'`, rồi chạy lại. Cách này vẫn giữ xác thực TLS.

> Không bao giờ đổi `APP_SECRET` sau khi đã có người bật xác thực hai lớp: tất cả sẽ bị khóa khỏi tài khoản.

### 2.2 Mỗi ngày

1. Mở Docker Desktop, rồi `docker compose up -d`.
2. `npm run dev`.
3. Muốn thử email: mở cửa sổ PowerShell thứ hai, chạy `npm run worker`.

### 2.3 Về email khi chạy trên máy

`SMTP_URL` để trống thì **không có email nào được gửi thật**. Ở chế độ dev, link xác minh được in ra cửa sổ đang chạy `npm run dev`; hãy copy link ở đó.

Muốn nhận email thật khi thử, đặt trong `.env` (bạn tự gõ, đừng gửi mật khẩu cho ai):

```
SMTP_URL=smtps://email-cua-ban%40gmail.com:MAT_KHAU_UNG_DUNG@smtp.gmail.com:465
MAIL_FROM=LanTỏa <email-cua-ban@gmail.com>
```

`MAT_KHAU_UNG_DUNG` là "Mật khẩu ứng dụng" (App password) của Google, tạo được sau khi bật xác minh hai bước cho tài khoản Google. Ký tự `@` trong email viết thành `%40`. Sau đó chạy `npm run worker`. Gmail chỉ nên dùng để thử; bản chạy thật dùng dịch vụ gửi thư riêng (mục 3).

### 2.4 Kiểm tra mã nguồn

```
npm test           # 151 bài kiểm tra, cần Docker đang chạy, mất khoảng 1 đến 2 phút
npm run typecheck
npm run build
```

---

## 3. Đăng ký các dịch vụ bên ngoài

Giá và gói miễn phí thay đổi theo thời gian, hãy xem trang giá của từng nhà cung cấp trước khi đăng ký.

### Bắt buộc để chạy thật

| Dịch vụ | Dùng để | Bạn nhận được |
| --- | --- | --- |
| **Tên miền** | Địa chỉ website và email gửi từ tên miền của bạn | Tên miền, quyền chỉnh DNS |
| **GitHub** | Chứa mã nguồn (repo `nghiemphan/Web_Subs`), Render lấy mã từ đây | Tài khoản, repo |
| **Render** | Chạy web, worker, PostgreSQL, Redis | Địa chỉ `https://...onrender.com` |
| **SePay** | Tự cộng tiền khi khách chuyển khoản | Tài khoản SePay liên kết ngân hàng, webhook |
| **Dịch vụ gửi email** (Resend, Brevo hoặc Amazon SES) | Thư xác minh, quên mật khẩu, báo nhận tiền | Chuỗi `SMTP_URL` |
| **Cloudflare** | DNS, chống tấn công, **Turnstile** (chống bot ở form đăng ký/đăng nhập, bắt buộc ở bản chạy thật) | `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` |

### Nên có

| Dịch vụ | Dùng để | Bạn nhận được |
| --- | --- | --- |
| **Telegram** (tạo bot bằng @BotFather) | Báo cho đội vận hành khi có đơn mới, đổi tài khoản nhận tiền | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` |
| **Google Cloud Console** (OAuth client loại Web) | Nút "Đăng nhập bằng Google" | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` |
| **UptimeRobot** hoặc tương tự | Báo khi website sập | Cảnh báo |

### Làm sau

- Zalo OA (thông báo qua Zalo): chưa có trong mã nguồn.
- Luật sư rà soát Điều khoản sử dụng và Chính sách bảo mật.

Thứ tự đề nghị: tên miền, GitHub, Render, dịch vụ email, SePay, Cloudflare, rồi Telegram và Google.

---

## 4. Deploy lên Render

Repo có sẵn file `render.yaml` (Blueprint) tạo toàn bộ hạ tầng ở khu vực Singapore:

| Tài nguyên | Là gì | Gói trong Blueprint |
| --- | --- | --- |
| `lantoa-db` | PostgreSQL 16 | basic-256mb |
| `lantoa-redis` | Key Value (Redis) | starter |
| `lantoa-web` | Website | starter |
| `lantoa-worker` | Gửi email, Telegram | starter |

Đây là các gói trả phí, xem giá hiện hành trên render.com.

### 4.1 Đưa mã lên GitHub

Render lấy mã từ GitHub, nên mọi thay đổi phải được push trước:

```
cd C:\Data(D)\Web_Subs
git status
git push origin main
```

### 4.2 Tạo hạ tầng

| Bước | Việc làm |
| --- | --- |
| 1 | Đăng nhập https://dashboard.render.com, kết nối tài khoản GitHub |
| 2 | **New, rồi Blueprint**, chọn repo `Web_Subs`, nhánh `main` |
| 3 | Render hỏi các giá trị đánh dấu `sync: false` (bảng bên dưới). Điền ngay những giá trị đã có, phần còn lại điền sau |
| 4 | Bấm **Apply**. Lần deploy đầu build website và tự tạo bảng (`npm run migrate` chạy trước mỗi lần deploy) |
| 5 | Khi `lantoa-web` hiện **Live**, mở `https://<địa-chỉ-của-bạn>/api/health`. Phải thấy `{"ok":true}` |

### 4.3 Các biến cấu hình

| Biến | Ở đâu | Giá trị |
| --- | --- | --- |
| `APP_URL` | web | Địa chỉ công khai, không có dấu `/` ở cuối. Ví dụ `https://lantoa.vn` |
| `SEPAY_WEBHOOK_SECRET` | web | Chuỗi ngẫu nhiên dài. Dán đúng chuỗi này vào SePay |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | web | Lấy ở Cloudflare Turnstile. Bắt buộc ở bản chạy thật |
| `SMTP_URL` | **worker** | Từ nhà cung cấp email, dạng `smtps://tên:mật-khẩu@smtp.nhacungcap.com:465` |
| `MAIL_FROM` | **worker** | Ví dụ `LanTỏa <no-reply@ten-mien-cua-ban.vn>` |
| `ORIGIN_SECRET` | web | Để trống cho đến khi đặt Cloudflare phía trước (mục 4.5) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | web | Để trống nếu chưa dùng đăng nhập Google |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | worker | Để trống nếu chưa dùng Telegram |

`APP_SECRET`, `DATABASE_URL`, `REDIS_URL` Render tự điền. Đổi biến nào thì Render tự deploy lại dịch vụ đó.

### 4.4 Nhập dữ liệu ban đầu (một lần)

Trong Render, mở `lantoa-web`, chọn **Shell** và chạy:

```
npm run seed
```

Thông tin ngân hàng nhận tiền **không cần** lệnh nữa: nhập trong trang quản trị (mục 5.2).

### 4.5 Tên miền riêng và Cloudflare

| Việc | Cách làm |
| --- | --- |
| Gắn tên miền | `lantoa-web`, vào Settings, Custom Domains, làm theo hướng dẫn DNS. Sau đó đổi `APP_URL` sang tên miền mới |
| Đặt Cloudflare phía trước | Cấu hình Cloudflare thêm header `x-origin-secret` với một giá trị bí mật, rồi điền cùng giá trị vào `ORIGIN_SECRET` trên Render. Đừng để Cloudflare chặn đường dẫn webhook `/api/webhooks/sepay` |
| Đăng nhập Google | Tạo OAuth client loại Web, địa chỉ chuyển hướng: `APP_URL/api/auth/google/callback`. Nút Google chỉ hiện khi đã điền cả hai biến |
| Telegram | Tạo bot bằng @BotFather, thêm bot vào nhóm vận hành, lấy mã nhóm điền vào `TELEGRAM_CHAT_ID` |

### 4.6 Bật nạp tiền tự động (SePay)

1. Tạo tài khoản https://sepay.vn và liên kết đúng tài khoản ngân hàng bạn sẽ nhập ở mục 5.2.
2. Trong SePay, thêm webhook:
   - Địa chỉ: `https://<địa-chỉ-của-bạn>/api/webhooks/sepay`
   - Xác thực: **HMAC-SHA256**, khóa là đúng `SEPAY_WEBHOOK_SECRET` trên Render.
3. Thử bằng một khoản chuyển nhỏ thật (xem mục 6.2). Số dư phải tăng trong vòng một phút.

### 4.7 Cập nhật về sau

Push lên nhánh `main`. GitHub Actions chạy bài kiểm tra; khi qua, Render tự deploy `lantoa-web` và chạy migration mới trước đó. Sau mỗi lần cập nhật, vào Render xem `lantoa-worker` có đang chạy bản mới và không báo lỗi không.

---

## 5. Sau khi deploy: thiết lập lần đầu

### 5.1 Tạo tài khoản quản trị

Lệnh `create-admin` không tạo tài khoản mới, nó **nâng quyền cho tài khoản đã đăng ký**.

| Bước | Việc làm |
| --- | --- |
| 1 | Vào website, bấm **Đăng ký** bằng email của bạn |
| 2 | Mở email xác minh và bấm liên kết (cần worker và `SMTP_URL`). Liên kết có hạn 24 giờ |
| 3 | Trong Render, `lantoa-web`, Shell: `npm run create-admin -- email-cua-ban@gmail.com` |
| 4 | Đăng nhập, vào **Tài khoản**, bấm **Tạo khóa**, **quét mã QR** bằng Google Authenticator hoặc Authy, nhập mã 6 số, bấm **Bật xác thực hai lớp** |
| 5 | Menu **Quản trị** xuất hiện |

Đổi vai trò nhân viên:

```
npm run create-admin -- nhanvien@example.com staff      # nhân viên
npm run create-admin -- ai-do@example.com customer      # thu hồi quyền
```

Nhân viên và quản trị **bắt buộc** bật xác thực hai lớp thì mới vào được trang quản trị. Mỗi lần đổi vai trò đều được ghi vào nhật ký.

### 5.2 Nhập thông tin ngân hàng nhận tiền (trên giao diện)

Vào **Quản trị, Cài đặt, mục "Nhận thanh toán"**:

| Ô | Ý nghĩa |
| --- | --- |
| Ngân hàng, Số tài khoản (6 đến 20 chữ số), Tên chủ tài khoản | Nơi khách chuyển tiền tới |
| Tiền tố mã chuyển khoản | Mặc định `LT`. Mã khách nhận có dạng `LT` cộng 8 ký tự |
| Nạp tối thiểu | Mặc định 50.000 ₫ |
| Mật khẩu của bạn, Mã 6 số mới | Bắt buộc mỗi lần đổi, để chống kẻ xấu đổi tài khoản nhận tiền |

Mỗi lần đổi được ghi vào Nhật ký, các quản trị viên khác nhận email cảnh báo (và Telegram nếu đã cấu hình). Khi chưa có tài khoản nhận tiền nào, trang Nạp tiền của khách hiện "Chức năng nạp tiền đang tạm ngưng".

### 5.3 Thiết lập giao diện và liên hệ

**Quản trị, Cài đặt, "Giao diện và liên hệ"**: tên ứng dụng, câu giới thiệu, màu chính (dạng `#rrggbb`), giờ làm việc, điện thoại, email, Zalo, Facebook, Messenger và Telegram (hai mục sau tạo nút chat nổi trên website), địa chỉ.

Mục **Hình ảnh** ngay bên dưới cho tải lên hoặc gỡ logo và banner.

### 5.4 Kiểm tra bảng giá

Vào **Quản trị, Dịch vụ và giá** (mục 7.3), rà soát giá, phí và mức tối thiểu của dịch vụ mẫu trước khi mở bán.

---

## 6. Hướng dẫn cho khách hàng

Phần này bạn có thể sao chép để gửi cho khách.

### 6.1 Tạo tài khoản

1. Vào **Đăng ký**, nhập tên, email và mật khẩu (ít nhất 10 ký tự), rồi bấm **Tạo tài khoản**. Hoặc dùng nút đăng nhập Google nếu website có bật.
2. Mở email "Xác minh email", bấm liên kết, rồi bấm **Xác minh email của tôi**.
3. Vào **Đăng nhập**. Chưa xác minh email thì không đăng nhập được; hệ thống gửi lại liên kết mỗi lần bạn thử.

Mỗi địa chỉ mạng chỉ được đăng ký 3 lần mỗi giờ. Đăng nhập sai quá 5 lần trong 15 phút sẽ bị tạm chặn.

### 6.2 Nạp tiền vào ví

1. Vào **Nạp tiền**, nhập số tiền (không thấp hơn mức tối thiểu hiển thị), bấm **Tạo mã chuyển khoản**.
2. Chuyển khoản đúng số tiền tới tài khoản hiển thị. **Nội dung chuyển khoản phải có mã** (ví dụ `LTAB12CD34`), hoặc quét mã QR để điền sẵn.
3. Sau khi ngân hàng ghi nhận, số dư ví tăng, thường trong vòng một phút, và bạn nhận email "Đã nhận tiền nạp".

Chuyển thiếu mã hoặc sai mã thì hệ thống không biết tiền của ai. Khi đó liên hệ hỗ trợ kèm ảnh chụp giao dịch, nhân viên sẽ cộng tay.

### 6.3 Đặt đơn

1. Vào **Bảng giá**, chọn dịch vụ, hoặc vào **Đặt đơn** và chọn dịch vụ.
2. Có hai kiểu giá:
   - **Quảng cáo**: bạn nhập ngân sách (không thấp hơn mức tối thiểu). Ngân sách trả nguyên cho nền tảng quảng cáo, bạn trả thêm **phí dịch vụ** (tính theo phần trăm, có mức phí tối thiểu).
   - **Theo đơn vị** (bài, video, tháng...): bạn nhập số lượng từ 1 đến 999, giá bằng số lượng nhân đơn giá.
3. Nhập đường dẫn cần chạy (trang, bài viết, video, gian hàng) và ghi chú nếu có.
4. Kiểm tra tổng tiền và bấm đặt. Tiền được trừ từ ví ngay. Ví không đủ thì nạp thêm trước.

Bấm nhầm hai lần không tạo đơn trùng.

### 6.4 Theo dõi đơn

Vào **Đơn hàng**, bấm vào một đơn để xem tiến độ từng bước kèm ghi chú của nhân viên và các tệp báo cáo.

| Trạng thái | Nghĩa là |
| --- | --- |
| Chờ xác nhận | Đơn vừa tạo, nhân viên chưa duyệt |
| Đã duyệt kế hoạch | Nhân viên đã xem và đồng ý cách làm |
| Đang chạy | Đang thực hiện |
| Hoàn thành | Xong. Báo cáo kết quả nằm ở mục **Báo cáo** của đơn |
| Đã hủy | Đã hủy và hoàn đủ tiền về ví |
| Đã dừng, hoàn một phần | Dừng giữa chừng, phần chưa dùng được hoàn về ví |

Mỗi lần đổi trạng thái bạn nhận một email.

**Tự hủy đơn:** khi đơn còn ở "Chờ xác nhận", bấm **Hủy đơn và hoàn tiền** trong trang đơn, tiền về ví ngay. Từ bước sau trở đi, liên hệ hỗ trợ.

### 6.5 Hỗ trợ

Vào **Hỗ trợ**, bấm tạo yêu cầu, nhập tiêu đề và nội dung (có thể gắn với một đơn). Nhân viên trả lời ngay trong yêu cầu đó, bạn nhận email khi có phản hồi.

### 6.6 Cấp bậc và ưu đãi

Cấp bậc tăng tự động theo tổng tiền đã chi cho các đơn đã xong (đơn dừng giữa chừng trừ phần đã hoàn). Ưu đãi chỉ giảm **phần phí dịch vụ**, không giảm ngân sách quảng cáo.

| Cấp | Tổng chi từ | Giảm phí |
| --- | --- | --- |
| Thành viên | 0 ₫ | 0% |
| Cộng tác viên | 5.000.000 ₫ | 5% |
| Đại lý | 30.000.000 ₫ | 10% |

Cấp chỉ tăng, không tự hạ. Bạn nhận email khi lên cấp.

### 6.7 Tài khoản và bảo mật

Trang **Tài khoản** cho phép: đổi mật khẩu, bật **xác thực hai lớp** (quét mã QR bằng ứng dụng như Google Authenticator), **đăng xuất mọi thiết bị**, và **xóa tài khoản** (ví phải hết tiền và không còn đơn đang xử lý; lịch sử đơn được giữ ẩn danh theo quy định kế toán). Quên mật khẩu thì dùng liên kết **Quên mật khẩu** ở trang đăng nhập.

### 6.8 Kết nối bằng API (cho đại lý)

Trong **Tài khoản**, bấm **API cho đại lý** để tạo khóa dạng `lt_...`. Gửi khóa trong header `Authorization: Bearer lt_...`. Tối đa 60 yêu cầu mỗi phút mỗi khóa. Tiền trừ vào ví của bạn.

| Yêu cầu | Việc làm |
| --- | --- |
| `GET /api/v1/services` | Danh sách dịch vụ và giá của bạn |
| `GET /api/v1/balance` | Số dư ví |
| `POST /api/v1/orders` | Đặt đơn. JSON gồm `service`, `amount`, `url`, `note`, `idempotency_key` (UUID; gửi lại cùng giá trị khi thử lại thì không tạo đơn trùng) |
| `GET /api/v1/orders?status=running&page=1` | Danh sách đơn, 20 đơn mỗi trang |
| `GET /api/v1/orders/DH1001` | Chi tiết, tiến độ và báo cáo của một đơn |

Lỗi trả về dạng `{"error": "..."}` với mã HTTP 400, 401, 403, 404, 413 hoặc 429. Thu hồi khóa bất cứ lúc nào ở cùng trang. Khóa chỉ hiện đầy đủ một lần khi tạo, hãy lưu lại.

---

## 7. Hướng dẫn cho nhân viên và quản trị

Có hai vai trò:

| Vai trò | Được làm |
| --- | --- |
| **Nhân viên** (`staff`) | Xử lý đơn hàng và hỗ trợ khách: nhận đơn, đổi trạng thái, hủy đơn chờ, đính kèm báo cáo, trả lời yêu cầu hỗ trợ |
| **Quản trị** (`admin`) | Mọi việc của nhân viên, cộng thêm: dịch vụ và giá, người dùng, giao dịch chờ, báo cáo, cài đặt, nhật ký, hoàn tiền một phần, đặt trạng thái đơn tùy ý |

Cả hai đều phải bật xác thực hai lớp trước khi vào được **Quản trị**.

### 7.1 Xử lý đơn hàng (trang Quản trị)

Luồng chuẩn của một đơn: **Chờ xác nhận, Đã duyệt kế hoạch, Đang chạy, Hoàn thành.** Mỗi bước có nút riêng.

| Việc | Cách làm |
| --- | --- |
| Tìm đơn | Ô tìm theo mã đơn, email khách hoặc đường dẫn; lọc theo trạng thái, khoảng ngày và nhân viên phụ trách |
| Nhận đơn về mình | Bấm **Nhận đơn** (đơn chưa có người phụ trách) |
| Sang bước tiếp theo | Bấm nút bước tiếp (**Duyệt kế hoạch**, **Bắt đầu chạy**, **Hoàn thành**). Có ô ghi chú gửi kèm cho khách |
| Chuyển nhiều đơn | Tích chọn các đơn, mở **Chuyển nhiều đơn cùng lúc**, bấm chuyển. Có thể gửi chung một ghi chú |
| Hủy đơn | Với đơn Chờ xác nhận hoặc Đã duyệt: **Hủy và hoàn tiền**. Hoàn đủ về ví khách |
| Dừng và hoàn một phần | Chỉ quản trị, với đơn Đang chạy: **Dừng đơn và hoàn một phần**, nhập số tiền hoàn và lý do |
| Đặt trạng thái tùy ý | Chỉ quản trị, trong trang chi tiết đơn, mục **Đổi trạng thái** (dùng khi cần sửa sai) |
| Gửi báo cáo cho khách | Trong trang đơn, mục **Báo cáo**, bấm **Đính kèm báo cáo**, chọn tệp và ghi chú. Khách tải được ngay |
| Hỗ trợ | Trả lời yêu cầu của khách ở mục **Hỗ trợ** |

Đơn đã Hoàn thành, Đã hủy hoặc Đã hoàn một phần là trạng thái cuối. Chỉ quản trị mới sửa được.

### 7.2 Quản trị: Cài đặt

Xem mục 5.2 và 5.3 (tài khoản nhận tiền, giao diện, liên hệ, logo, banner).

### 7.3 Quản trị: Dịch vụ và giá

Trang cho thêm, sửa và xóa dịch vụ ngay trên giao diện, không cần động đến mã.

| Ô | Ý nghĩa |
| --- | --- |
| Mã | Chữ thường, số, gạch ngang. Dùng trong đường dẫn `/dich-vu/<mã>`. **Không sửa được** sau khi tạo |
| Nền tảng | Facebook, TikTok, YouTube, Instagram, Shopee và Lazada, Telegram, X, Google và Website |
| Tên, Mô tả | Hiện cho khách |
| Kiểu giá | **Quảng cáo**: ngân sách cộng phí. **Giá theo đơn vị**: đơn giá nhân số lượng |
| Phí dịch vụ (%), Phí tối thiểu, Ngân sách tối thiểu | Dùng cho kiểu Quảng cáo. Phí bằng số lớn hơn giữa (ngân sách nhân phần trăm) và phí tối thiểu |
| Giá một đơn vị, Tên đơn vị | Dùng cho kiểu theo đơn vị (bài, video, tháng...) |

Giá áp dụng tại thời điểm khách đặt và được lưu cùng đơn, nên đổi giá không ảnh hưởng đơn cũ. Dịch vụ đã có đơn sẽ được **ẩn** thay vì xóa hẳn, để giữ lịch sử.

### 7.4 Quản trị: Người dùng

| Việc | Cách làm |
| --- | --- |
| Tìm khách | Gõ email hoặc tên rồi bấm **Tìm** |
| Khóa hoặc mở khóa | Bấm **Thao tác**, rồi **Khóa tài khoản** hoặc **Mở khóa**. Tài khoản bị khóa không đăng nhập được |
| Điều chỉnh ví | **Điều chỉnh ví**: nhập số tiền (số âm để trừ) và **lý do bắt buộc**. Ghi vào sổ cái và nhật ký |

Không có màn hình đổi vai trò, dùng lệnh `create-admin` (mục 5.1).

### 7.5 Quản trị: Giao dịch chờ

Liệt kê các khoản tiền đã về ngân hàng nhưng hệ thống không khớp được với khách nào (khách quên hoặc ghi sai mã). Đối chiếu với sao kê ngân hàng, rồi nhập **email khách** và bấm **Cộng cho khách này**. Mỗi giao dịch chỉ cộng được một lần.

### 7.6 Quản trị: Báo cáo

Doanh thu và phí dịch vụ theo **ngày** hoặc **tháng** trong khoảng thời gian chọn, kèm bảng theo dịch vụ. Có nút xuất **CSV** để mở bằng Excel.

### 7.7 Quản trị: Nhật ký

Danh sách chỉ xem các việc nhạy cảm (30 dòng mỗi trang): đổi tài khoản nhận tiền, điều chỉnh ví, đổi vai trò, đổi trạng thái đơn, gắn hoặc gỡ báo cáo, sửa dịch vụ, sửa cài đặt, cộng tay. Xem để biết ai làm gì và lúc nào.

---

## 8. Vận hành hằng ngày và bảo mật

### Mỗi ngày

- Xử lý đơn mới (mục 7.1) và yêu cầu hỗ trợ.
- Nếu có tiền về mà khách chưa được cộng, xem **Giao dịch chờ**.
- Xem email hoặc Telegram cảnh báo.

### Mỗi tuần

- Xem **Báo cáo** và **Nhật ký**.
- Kiểm tra `https://<địa-chỉ-của-bạn>/api/health` bằng công cụ giám sát bên ngoài.
- Xem log của `lantoa-worker` trên Render xem có lỗi gửi thư hoặc báo sổ cái lệch không.

### Quy tắc bảo mật

| Việc | Lưu ý |
| --- | --- |
| Mật khẩu và khóa | Không gửi mật khẩu, khóa SMTP, `APP_SECRET`, token Telegram qua chat hay email. Chỉ nhập vào Render hoặc file `.env` trên máy bạn |
| `APP_SECRET` | Không bao giờ đổi sau khi có người bật xác thực hai lớp |
| Xác thực hai lớp | Bắt buộc cho mọi nhân viên và quản trị. Cất mã dự phòng và điện thoại cẩn thận |
| Tài khoản nhận tiền | Chỉ đổi khi chính bạn yêu cầu. Nếu nhận cảnh báo đổi mà bạn không làm, khóa người đó ở **Người dùng** ngay |
| Nhân viên nghỉ việc | Chạy `create-admin -- email customer` để thu quyền, và khóa tài khoản nếu cần |
| Sao lưu | Render có sao lưu database. Hãy thử khôi phục ít nhất một lần (Render, `lantoa-db`, Recovery) |

---

## 9. Xử lý sự cố

| Triệu chứng | Cách xử lý |
| --- | --- |
| Không nhận được email xác minh | 1) `SMTP_URL` trên `lantoa-worker` đã điền chưa. 2) Worker có đang chạy không. 3) Xem log worker. 4) Trên máy bạn thì link nằm trong cửa sổ `npm run dev` |
| Đăng ký báo "Bạn thử quá nhiều lần" | Chờ một giờ, hoặc xóa khóa `rl:register:...` trong Redis khi đang thử trên máy bạn |
| `/api/health` trả 503 | Kiểm tra `lantoa-db` và `lantoa-redis` trên Render |
| Khách chuyển tiền nhưng chưa được cộng | Xem **Giao dịch chờ**. Nếu không thấy, kiểm tra webhook trong SePay (đúng địa chỉ, đúng khóa HMAC) và sao kê ngân hàng |
| Không vào được trang quản trị | Phải bật xác thực hai lớp ở **Tài khoản** trước |
| Mất điện thoại cài xác thực hai lớp | Cần quản trị khác hoặc người có quyền truy cập database xử lý; hãy chuẩn bị trước kế hoạch này |
| Worker báo ví không khớp sổ cái | Dừng nhận tiền (ẩn tài khoản thanh toán), đối chiếu bảng `ledger_entries` trước khi sửa bất cứ thứ gì |
| Tài khoản quản trị bị lộ | Khóa tài khoản ở **Người dùng**, xem **Nhật ký**, kiểm tra lại tài khoản nhận tiền, đổi `APP_SECRET` nếu nghi lộ (mọi xác thực hai lớp sẽ phải thiết lập lại) |
| Trên máy bạn: Docker báo lỗi kết nối | Docker Desktop chưa chạy. Mở nó và chờ |
| Trên máy bạn: cổng 5432 bị chiếm | Dự án dùng cổng 5433 cho PostgreSQL của Docker để tránh trùng với PostgreSQL cài sẵn |
| `npm test` báo hết thời gian | Máy chậm: cấu hình đã đặt thời gian chờ 30 giây. Có thể chạy `npx vitest run --maxWorkers=4` |

---

## 10. Trước khi nhận khách thật

- [ ] Luật sư rà soát **Điều khoản sử dụng** và **Chính sách bảo mật** (đang là bản nháp), bổ sung thông tin doanh nghiệp.
- [ ] Đọc phần câu hỏi thường gặp trong `app/src/lib/home.ts`, bảo đảm lời hứa khớp cách bạn làm việc.
- [ ] Rà soát bảng giá ở **Dịch vụ và giá**.
- [ ] Đã cấu hình SMTP thật, Turnstile, SePay và thử nạp một khoản nhỏ thật.
- [ ] Bật xác thực hai lớp cho mọi tài khoản quản trị và nhân viên.
- [ ] Thiết lập giám sát từ bên ngoài cho `/api/health`.
- [ ] Thử khôi phục sao lưu database một lần.
- [ ] Chạy thử tải trên môi trường thử: `npm run load-test -- --url https://<địa-chỉ> --seconds 60 --concurrency 50`.
- [ ] Đã đưa mã lên GitHub (`git push`) và Render đang chạy bản mới nhất.
