# LanTỏa: get the code, run it locally, deploy it

The app lives in `app/`: Next.js 16, PostgreSQL 16 and Redis, plus a background worker for email and Telegram.
The `.html` files at the repository root are the old static mock-up; they are not deployed.

---

## Part 1. Get all the changes

Everything is merged into `main`.

```bash
git clone https://github.com/nghiemphan/Web_Subs.git     # first time
cd Web_Subs
git checkout main
git pull                                                 # later, to update
```

---

## Part 2. Run it on your computer

You need **Node.js 22** (https://nodejs.org) and **Docker Desktop** (https://www.docker.com/products/docker-desktop/).
Run every command inside the `app` folder.

### 2.1 Start the database and Redis

```bash
cd app
docker compose up -d        # PostgreSQL on 5432 and Redis on 6379, local only
```

### 2.2 Create your settings file

```bash
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```

Open `.env` and fill in two values with long random strings (for example from `openssl rand -hex 32`, or any password generator):

| Setting | What to put |
| --- | --- |
| `APP_SECRET` | at least 32 random characters. Never change it later: it breaks two-factor login for everyone |
| `SEPAY_WEBHOOK_SECRET` | any long random string (only matters once SePay is connected) |

Leave everything else as it is for local use. With no `SMTP_URL`, emails are not sent: they are printed in the terminal.

### 2.3 Install, set up the database, start

```bash
npm ci                                                       # install packages
npm run migrate                                              # create the tables
npm run seed                                                 # sample services and tiers, run ONCE
npm run set-payment -- Vietcombank 0123456789 "NGUYEN VAN A" # the bank account customers pay into
npm run dev                                                  # start in development mode
```

Open http://localhost:3000.

To run it the way production does: `npm run build` then `npm start`.
To also send queued email and Telegram messages, open a second terminal: `npm run worker`.

### 2.4 Make yourself an admin

1. Sign up on the site. The verification link is printed in the terminal where `npm run dev` runs; open it.
2. `npm run create-admin -- you@example.com`
3. Log in, go to **Tài khoản**, click **Tạo khóa**, add the key to Google Authenticator, enter the 6-digit code.
4. **Quản trị** now appears in the top menu.

Roles are changed with the same command (there is no screen for it yet), and each change is written to the activity log:

```bash
npm run create-admin -- staff@example.com staff        # make staff
npm run create-admin -- someone@example.com customer   # take the role away
```

Staff and admins must turn on two-factor login before **Quản trị** opens for them.

### 2.5 Check that everything works

```bash
npm test          # 151 tests; needs docker compose running
npm run typecheck
npm run build
```

---

## Part 3. Deploy to Render

The repository has a **Blueprint** (`render.yaml` at the root) that creates everything in the Singapore region:

| Render resource | What it is | Plan in the Blueprint |
| --- | --- | --- |
| `lantoa-db` | PostgreSQL 16 | basic-256mb |
| `lantoa-redis` | Key Value (Redis) | starter |
| `lantoa-web` | the website | starter |
| `lantoa-worker` | sends email and Telegram, health checks | starter |

These are paid plans; check current prices on render.com before you start.

### 3.1 Create the services

1. Sign in at https://dashboard.render.com and connect your GitHub account.
2. **New → Blueprint**, pick the `Web_Subs` repository, branch `main`.
3. Render asks for the values marked `sync: false`. Fill these now (the rest can wait):

   | Setting | Service | Value |
   | --- | --- | --- |
   | `APP_URL` | web | your public address, e.g. `https://lantoa.onrender.com` (no trailing slash) |
   | `SEPAY_WEBHOOK_SECRET` | web | a long random string; you will paste the same one into SePay |
   | `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | web | from Cloudflare Turnstile (free); required in production |
   | `SMTP_URL`, `MAIL_FROM` | worker | from your email provider, e.g. `smtps://user:pass@smtp.provider.com:465` and `LanTỏa <no-reply@your-domain.vn>` |

   `APP_SECRET`, `DATABASE_URL` and `REDIS_URL` are filled in automatically.
   Leave `ORIGIN_SECRET`, `GOOGLE_*` and `TELEGRAM_*` empty for now; see 3.5.
4. Click **Apply**. The first deploy builds the site and creates the tables (`npm run migrate` runs before every deploy).
5. When `lantoa-web` shows **Live**, open `https://<your-address>/api/health`. It must answer `{"ok":true}`.

### 3.2 Load the starting data (once)

In Render, open `lantoa-web` → **Shell** and run:

```bash
npm run seed
npm run set-payment -- Vietcombank 0123456789 "TEN CHU TAI KHOAN"
```

### 3.3 Create the first admin

1. Sign up on the live site and click the link in the verification email (this needs `SMTP_URL` on the worker).
2. In the `lantoa-web` Shell: `npm run create-admin -- you@example.com` (add `staff` after an email to make staff)
3. Log in, turn on two-factor login in **Tài khoản**.
4. In **Quản trị → Cài đặt**, fill in name, logo, banner, working hours and contacts (Zalo, Messenger, Telegram, phone).

### 3.4 Turn on automatic top-up (SePay)

1. Create an account at https://sepay.vn and link the same bank account you set in 3.2.
2. In SePay, add a webhook:
   - URL: `https://<your-address>/api/webhooks/sepay`
   - Authentication: **HMAC-SHA256**, key = the same `SEPAY_WEBHOOK_SECRET` as on Render
3. Test with a small real transfer: on the site go to **Nạp tiền**, create a code, scan the QR, pay.
   The balance should go up within a minute and you get an email "Đã nhận tiền nạp".
   If it doesn't: **Quản trị → Giao dịch chờ** shows transfers that arrived without a matching code.

### 3.5 Optional extras

| Feature | Where | Settings |
| --- | --- | --- |
| Google login | web | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` from Google Cloud Console (OAuth client, type Web). Redirect URL: `APP_URL/api/auth/google/callback`. The Google button stays hidden until set |
| Telegram alerts to your team | worker | `TELEGRAM_BOT_TOKEN` (from @BotFather), `TELEGRAM_CHAT_ID` (your group) |
| Your own domain | web → Settings → Custom Domains | then change `APP_URL` to it and redeploy |
| Cloudflare in front | web | set Cloudflare to add header `x-origin-secret`, then set the same value as `ORIGIN_SECRET`. Leave the webhook path unchallenged |

After changing any setting, Render redeploys the service by itself.

### 3.6 Later updates

Push to `main`. GitHub Actions runs the tests; when they pass, Render deploys
`lantoa-web` automatically (`autoDeployTrigger: checksPass`) and runs new migrations first.

---

## Before taking real customers

- Have a lawyer review **Điều khoản** and **Chính sách bảo mật** (they are drafts) and add your business details.
- Read the FAQ text in `app/src/lib/home.ts` and make sure the promises match how you work.
- Watch `https://<your-address>/api/health` from outside (e.g. UptimeRobot).
- Practise restoring a database backup (Render → `lantoa-db` → Recovery).
- Rerun the load test against your staging: `npm run load-test -- --url https://<your-address> --seconds 60 --concurrency 50`.

## When something goes wrong

| Symptom | What to do |
| --- | --- |
| `/api/health` returns 503 | Check `lantoa-db` and `lantoa-redis` on Render |
| A customer paid but wasn't credited | **Quản trị → Giao dịch chờ**, check the bank statement, credit by email |
| No emails arrive | Check `SMTP_URL` on `lantoa-worker` and its logs |
| Worker log says the wallet doesn't match the ledger | Hide the payment account, compare `ledger_entries` before fixing anything |
| An admin account is compromised | Lock it in **Người dùng**, review **Nhật ký** and the payment account |
