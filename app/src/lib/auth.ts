import { query, transaction } from './db';
import { redis } from './redis';
import { UserError } from './errors';
import { limit, reset } from './rate-limit';
import { hashPassword, checkPassword, randomToken, sha256, encrypt, decrypt } from './crypto';
import { newSecret, matchStep } from './totp';
import { sendMail, appUrl } from './mail';

export type Role = 'customer' | 'staff' | 'admin';
export type Session = { id: string; email: string; name: string; role: Role; totpEnabled: boolean };
export const SESSION_SECONDS = 7 * 24 * 3600;
const BAD_LOGIN = 'Email hoặc mật khẩu không đúng.';
const normalize = (email: string) => email.trim().toLowerCase();

function checkNewPassword(p: string) {
  if (p.length < 10 || p.length > 128) throw new UserError('Mật khẩu cần ít nhất 10 ký tự, tối đa 128.');
}
async function issueToken(kind: 'verify' | 'reset', userId: string, seconds: number) {
  const token = randomToken();
  await redis().set(`token:${kind}:${sha256(token)}`, userId, 'EX', seconds);
  return token;
}
async function useToken(kind: 'verify' | 'reset', token: string) {
  const userId = await redis().getdel(`token:${kind}:${sha256(token)}`);
  if (!userId) throw new UserError('Liên kết không đúng hoặc đã hết hạn.');
  return userId;
}

export async function register(input: { email: string; password: string; name: string; ip: string }) {
  await limit('register:' + input.ip, 3, 3600);
  const email = normalize(input.email), name = input.name.trim().slice(0, 80);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new UserError('Email không hợp lệ.');
  if (name.length < 2) throw new UserError('Nhập tên của bạn.');
  checkNewPassword(input.password);
  const hash = await hashPassword(input.password);
  const userId = await transaction(async q => {
    const [u] = await q<{ id: string }>('insert into users(email,password_hash,name) values ($1,$2,$3) on conflict (lower(email)) do nothing returning id', [email, hash, name]);
    if (!u) return null;
    await q('insert into wallets(user_id) values ($1)', [u.id]);
    return u.id;
  });
  // Trả lời giống nhau dù email đã có hay chưa, để không dò được ai là khách.
  if (!userId) {
    const [old] = await query<{ id: string; email_verified_at: Date | null }>('select id, email_verified_at from users where lower(email)=$1', [email]);
    if (old.email_verified_at) return void await sendMail(email, 'Bạn đã có tài khoản', 'Email này đã đăng ký. Nếu quên mật khẩu, vào ' + appUrl('/quen-mat-khau'));
    return void await sendVerification(old.id, email);
  }
  await sendVerification(userId, email);
}
async function sendVerification(userId: string, email: string) {
  const token = await issueToken('verify', userId, 24 * 3600);
  await sendMail(email, 'Xác minh email', 'Mở liên kết để xác minh: ' + appUrl('/xac-minh?token=' + token));
}
export async function verifyEmail(token: string) {
  const userId = await useToken('verify', token);
  await query('update users set email_verified_at=coalesce(email_verified_at,now()) where id=$1', [userId]);
}

type UserRow = { id: string; password_hash: string | null; status: string; email_verified_at: Date | null; totp_enabled: boolean; totp_secret: string | null };
let dummyHash: Promise<string> | null = null;

export async function login(input: { email: string; password: string; code?: string; ip: string }) {
  const email = normalize(input.email);
  // Đếm trước khi kiểm tra để các yêu cầu song song cũng bị chặn; đăng nhập đúng thì xóa bộ đếm.
  await limit('login-ip:' + input.ip, 30, 900);
  await limit('login:' + email, 5, 900);
  const [u] = await query<UserRow>('select * from users where lower(email)=$1', [email]);
  // Luôn băm một lần để thời gian phản hồi không lộ email có tồn tại hay không.
  dummyHash ??= hashPassword(randomToken());
  const ok = await checkPassword(input.password, u?.password_hash || await dummyHash);
  if (!u || !u.password_hash || !ok || u.status !== 'active') throw new UserError(BAD_LOGIN, 401);
  if (!u.email_verified_at) { await sendVerification(u.id, email); throw new UserError('Bạn cần xác minh email trước. Chúng tôi vừa gửi lại liên kết.', 403); }
  if (u.totp_enabled) await useTotp(u.id, u.totp_secret!, input.code);
  await reset('login:' + email);
  return { token: await createSession(u.id) };
}

async function useTotp(userId: string, encrypted: string, code?: string) {
  const step = code ? matchStep(decrypt(encrypted), code.trim()) : null;
  const used = step === null ? [] : await query('update users set totp_last_step=$2 where id=$1 and totp_last_step<$2 returning id', [userId, step]);
  if (!used.length) throw new UserError('Nhập mã 6 số mới nhất trong ứng dụng xác thực.', 401);
}

export async function createSession(userId: string) {
  const token = randomToken(), key = sha256(token);
  await redis().multi().set('session:' + key, userId, 'EX', SESSION_SECONDS).sadd('sessions:' + userId, key).expire('sessions:' + userId, SESSION_SECONDS).exec();
  return token;
}
export async function getSession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  const userId = await redis().get('session:' + sha256(token));
  if (!userId) return null;
  const [u] = await query<Session>(`select id, email, name, role, totp_enabled "totpEnabled" from users where id=$1 and status='active'`, [userId]);
  return u || null;
}
export async function logout(token: string) { await redis().del('session:' + sha256(token)); }
export async function logoutAll(userId: string) {
  const keys = await redis().smembers('sessions:' + userId);
  await redis().del('sessions:' + userId, ...keys.map(k => 'session:' + k));
}

export async function requestReset(input: { email: string; ip: string }) {
  await limit('reset-ip:' + input.ip, 5, 3600);
  const email = normalize(input.email);
  await limit('reset:' + email, 3, 3600);
  const [u] = await query<{ id: string }>(`select id from users where lower(email)=$1 and status='active'`, [email]);
  if (!u) return;
  const token = await issueToken('reset', u.id, 1800);
  await sendMail(email, 'Đặt lại mật khẩu', 'Liên kết dùng một lần, hết hạn sau 30 phút: ' + appUrl('/dat-lai-mat-khau?token=' + token));
}
export async function resetPassword(token: string, password: string) {
  checkNewPassword(password);
  const userId = await useToken('reset', token);
  // Mở được liên kết trong hộp thư cũng chứng minh email là của họ.
  await query('update users set password_hash=$2, email_verified_at=coalesce(email_verified_at,now()) where id=$1', [userId, await hashPassword(password)]);
  await logoutAll(userId);
}
export async function changePassword(userId: string, current: string, next: string) {
  await limit('change-password:' + userId, 5, 900);
  checkNewPassword(next);
  const [u] = await query<{ password_hash: string }>('select password_hash from users where id=$1', [userId]);
  if (!u?.password_hash || !await checkPassword(current, u.password_hash)) throw new UserError('Mật khẩu hiện tại không đúng.');
  await query('update users set password_hash=$2 where id=$1', [userId, await hashPassword(next)]);
  await logoutAll(userId);
}

export async function startTotp(userId: string) {
  const secret = newSecret();
  const rows = await query<{ email: string }>('update users set totp_secret=$2 where id=$1 and not totp_enabled returning email', [userId, encrypt(secret)]);
  if (!rows.length) throw new UserError('Xác thực hai lớp đã bật.');
  return { secret, uri: `otpauth://totp/LanToa:${encodeURIComponent(rows[0].email)}?secret=${secret}&issuer=LanToa` };
}
export async function confirmTotp(userId: string, code: string) {
  await limit('totp:' + userId, 5, 900);
  const [u] = await query<UserRow>('select * from users where id=$1', [userId]);
  if (!u?.totp_secret) throw new UserError('Hãy tạo khóa trước.');
  await useTotp(userId, u.totp_secret, code);
  await query('update users set totp_enabled=true where id=$1', [userId]);
}

const RANK: Record<Role, number> = { customer: 0, staff: 1, admin: 2 };
export function requireRole(session: Session | null, role: Role): asserts session is Session {
  if (!session) throw new UserError('Bạn cần đăng nhập.', 401);
  if (RANK[session.role] < RANK[role]) throw new UserError('Bạn không có quyền làm việc này.', 403);
  if (role !== 'customer' && !session.totpEnabled) throw new UserError('Tài khoản quản trị phải bật xác thực hai lớp.', 403);
}

// Xác nhận lại mật khẩu và mã 6 số trước thao tác nhạy cảm.
export async function confirmIdentity(userId: string, password: string, code: string) {
  await limit('confirm:' + userId, 5, 900);
  const [u] = await query<UserRow>('select * from users where id=$1', [userId]);
  if (!u?.password_hash || !await checkPassword(password, u.password_hash)) throw new UserError('Mật khẩu không đúng.', 401);
  if (!u.totp_enabled) throw new UserError('Cần bật xác thực hai lớp trước.', 403);
  await useTotp(userId, u.totp_secret!, code);
}

// Khách tự xóa tài khoản (F03). Đơn và sổ cái giữ lại cho kế toán nhưng không còn gắn với email, tên.
export const DELETE_CONFIRM = 'XOA TAI KHOAN';
export async function deleteAccount(userId: string, input: { password: string; confirm: string }) {
  await limit('delete-account:' + userId, 5, 900);
  if (input.confirm.trim().toUpperCase() !== DELETE_CONFIRM) throw new UserError(`Gõ đúng "${DELETE_CONFIRM}" để xác nhận.`);
  const [u] = await query<UserRow & { email: string; role: Role }>('select * from users where id=$1 and status=$2', [userId, 'active']);
  if (!u) throw new UserError('Không tìm thấy tài khoản.', 404);
  if (u.role !== 'customer') throw new UserError('Tài khoản nhân viên phải được quản trị hạ quyền trước khi xóa.', 403);
  if (u.password_hash && !await checkPassword(input.password, u.password_hash)) throw new UserError('Mật khẩu không đúng.', 401);
  const email = u.email;
  await transaction(async q => {
    const [w] = await q<{ balance: number }>('select balance from wallets where user_id=$1 for update', [userId]);
    if (w && w.balance > 0) throw new UserError('Ví còn tiền. Hãy dùng hết hoặc liên hệ hỗ trợ để rút trước khi xóa tài khoản.');
    const open = await q(`select 1 from orders where user_id=$1 and status in ('pending','confirmed','running') limit 1`, [userId]);
    if (open.length) throw new UserError('Bạn còn đơn đang xử lý. Hãy chờ đơn xong hoặc hủy trước khi xóa tài khoản.');
    await q(`update users set email='deleted-'||id||'@deleted.invalid', name='', password_hash=null, totp_secret=null, totp_enabled=false, status='deleted' where id=$1`, [userId]);
    await q('delete from oauth_accounts where user_id=$1', [userId]);
    await q(`insert into audit_logs(actor_id,action,target) values ($1,'user.delete',$2)`, [userId, userId]);
  });
  await logoutAll(userId);
  await sendMail(email, 'Tài khoản đã được xóa', 'Tài khoản LanTỏa gắn với email này đã bị xóa theo yêu cầu của bạn. Nếu không phải bạn, hãy liên hệ hỗ trợ ngay.').catch(console.error);
}

// Đăng nhập bằng Google (F01). Chỉ gọi sau khi đã kiểm tra mã ID từ Google (xem src/lib/google.ts).
export async function loginWithGoogle(p: { sub: string; email: string; emailVerified: boolean; name: string }) {
  const email = normalize(p.email);
  if (!p.emailVerified) throw new UserError('Email Google chưa được xác minh.', 403);
  const userId = await transaction(async q => {
    const [linked] = await q<{ userId: string }>(`select user_id "userId" from oauth_accounts where provider='google' and provider_uid=$1`, [p.sub]);
    let id = linked?.userId;
    if (!id) {
      const [existing] = await q<{ id: string }>('select id from users where lower(email)=$1 for update', [email]);
      if (existing) id = existing.id;
      else {
        const [u] = await q<{ id: string }>('insert into users(email,name,email_verified_at) values ($1,$2,now()) returning id', [email, p.name.trim().slice(0, 80) || email.split('@')[0]]);
        await q('insert into wallets(user_id) values ($1)', [u.id]);
        id = u.id;
      }
      await q(`insert into oauth_accounts(user_id,provider,provider_uid) values ($1,'google',$2)`, [id, p.sub]);
      // Google đã xác minh email này, nên tài khoản cũ chưa xác minh cũng coi như đã xác minh.
      await q('update users set email_verified_at=coalesce(email_verified_at,now()) where id=$1', [id]);
    }
    return id;
  });
  const [u] = await query<{ status: string; totp_enabled: boolean }>('select status, totp_enabled from users where id=$1', [userId]);
  if (u.status !== 'active') throw new UserError('Tài khoản này đã bị khóa hoặc đã xóa.', 403);
  // Tài khoản đã bật xác thực hai lớp phải đăng nhập bằng mật khẩu và mã 6 số.
  if (u.totp_enabled) throw new UserError('Tài khoản này bật xác thực hai lớp. Hãy đăng nhập bằng mật khẩu và mã 6 số.', 403);
  return { token: await createSession(userId) };
}
