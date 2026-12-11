import { alertAdmins } from './alerts';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { query, transaction } from './db';
import { UserError } from './errors';
import { post } from './wallet';
import { limit } from './rate-limit';
import { sendMail } from './mail';
import { money } from './pricing';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export type PaymentAccount = { bank: string; accountNumber: string; accountName: string; prefix: string; minTopup: number };
export async function activeAccount() {
  const [a] = await query<PaymentAccount>('select bank, account_number "accountNumber", account_name "accountName", transfer_prefix prefix, min_topup "minTopup" from payment_accounts where active');
  return a || null;
}
export function qrUrl(a: PaymentAccount, amount: number, code: string) {
  return 'https://qr.sepay.vn/img?' + new URLSearchParams({ acc: a.accountNumber, bank: a.bank, amount: String(amount), des: code });
}
export async function createTopup(userId: string, amount: number) {
  await limit('topup:' + userId, 10, 3600);
  const account = await activeAccount();
  if (!account) throw new UserError('Chức năng nạp tiền đang tạm ngưng.', 503);
  if (!Number.isInteger(amount) || amount < account.minTopup || amount > 1e9) throw new UserError('Số tiền nạp tối thiểu là ' + money(account.minTopup) + '.');
  const code = account.prefix + Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  await query('insert into topups(user_id,code,amount) values ($1,$2,$3)', [userId, code, amount]);
  return { code, amount, account, qrUrl: qrUrl(account, amount, code) };
}

// SePay ký HMAC-SHA256 trên "timestamp.body" của nội dung gốc.
export function verifySignature(r: { body: string; timestamp: string; signature: string }) {
  const secret = process.env.SEPAY_WEBHOOK_SECRET;
  if (!secret) throw new Error('Chưa đặt SEPAY_WEBHOOK_SECRET');
  const expected = Buffer.from('sha256=' + createHmac('sha256', secret).update(r.timestamp + '.' + r.body).digest('hex'));
  const got = Buffer.from(r.signature);
  const fresh = Math.abs(Date.now() / 1000 - Number(r.timestamp)) <= 300;
  if (!fresh || got.length !== expected.length || !timingSafeEqual(got, expected)) throw new UserError('Chữ ký không hợp lệ.', 401);
}

export type BankEvent = { id: number | string; accountNumber: string; content: string; transferType: string; transferAmount: number };

export async function handleTransaction(e: BankEvent): Promise<'credited' | 'duplicate' | 'unmatched' | 'ignored'> {
  if (!e || e.id === undefined || typeof e.accountNumber !== 'string' || !Number.isInteger(e.transferAmount) || typeof e.content !== 'string')
    throw new UserError('Dữ liệu giao dịch không hợp lệ.');
  if (e.transferType !== 'in' || e.transferAmount <= 0) return 'ignored';
  const accounts = await query<{ n: string; prefix: string }>('select account_number n, transfer_prefix prefix from payment_accounts');
  const text = e.content.toUpperCase();
  const codes = accounts.some(a => a.n === e.accountNumber)
    ? [...new Set(accounts.flatMap(a => text.match(new RegExp(a.prefix + '[A-HJ-NP-Z2-9]{8}', 'g')) || []))] : [];

  let notify: { email: string } | undefined;
  const result = await transaction(async q => {
    const [row] = await q<{ id: string }>(`insert into bank_transactions(provider_id,account_number,amount,content,raw)
      values ($1,$2,$3,$4,$5) on conflict (provider_id) do nothing returning id`, [String(e.id), e.accountNumber, e.transferAmount, e.content.slice(0, 500), JSON.stringify(e)]);
    if (!row) return 'duplicate';
    const [t] = await q<{ id: string; userId: string; email: string }>('select t.id, t.user_id "userId", u.email from topups t join users u on u.id=t.user_id where t.code = any($1) limit 1', [codes]);
    // Không khớp: giữ lại để quản trị xử lý tay.
    if (!t) return 'unmatched';
    await post(q, { userId: t.userId, amount: e.transferAmount, kind: 'topup', refId: row.id });
    await q('update bank_transactions set topup_id=$2, credited=true where id=$1', [row.id, t.id]);
    await q(`update topups set status='paid' where id=$1`, [t.id]);
    notify = t;
    return 'credited';
  });
  // Tiền đã ghi xong; lỗi gửi thư không được làm webhook thất bại.
  if (result === 'unmatched') await alertAdmins(`💸 Nhận ${money(e.transferAmount)} không khớp mã nạp nào: "${e.content.slice(0, 100)}". Cộng tay ở Giao dịch chờ.`);
  if (notify) await sendMail(notify.email, 'Đã nhận tiền nạp', 'Ví của bạn được cộng ' + money(e.transferAmount) + '.').catch(console.error);
  return result;
}
