'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import * as auth from '@/lib/auth';
import * as orders from '@/lib/orders';
import * as tickets from '@/lib/tickets';
import { createTopup } from '@/lib/topup';
import { limit } from '@/lib/rate-limit';
import { run, text, type FormState } from '@/lib/form';
import { makeQr, qrPath } from './cong-cu/qr';
import { checkTurnstile, clientIp, requireUser, setSessionCookie, clearSessionCookie, sessionToken } from '@/lib/web';

export async function register(_: FormState, f: FormData) {
  return run(async () => {
    await checkTurnstile(f);
    await auth.register({ email: text(f, 'email'), password: text(f, 'password'), name: text(f, 'name'), ip: await clientIp() });
    return { ok: 'Hãy mở email để xác minh tài khoản.' };
  });
}
export async function login(_: FormState, f: FormData) {
  return run(async () => {
    await checkTurnstile(f);
    const { token } = await auth.login({ email: text(f, 'email'), password: text(f, 'password'), code: text(f, 'code'), ip: await clientIp() });
    await setSessionCookie(token);
    redirect('/don-hang');
  });
}
export async function logout() {
  const token = await sessionToken();
  if (token) await auth.logout(token);
  await clearSessionCookie();
  redirect('/');
}
export async function logoutEverywhere() {
  await auth.logoutAll((await requireUser()).id);
  await clearSessionCookie();
  redirect('/dang-nhap');
}
export async function verifyEmail(_: FormState, f: FormData) {
  return run(async () => { await auth.verifyEmail(text(f, 'token')); return { ok: 'Đã xác minh. Bạn đăng nhập được rồi.' }; });
}
export async function requestReset(_: FormState, f: FormData) {
  return run(async () => {
    await checkTurnstile(f);
    await auth.requestReset({ email: text(f, 'email'), ip: await clientIp() });
    return { ok: 'Nếu email này có tài khoản, chúng tôi đã gửi liên kết đặt lại.' };
  });
}
export async function resetPassword(_: FormState, f: FormData) {
  return run(async () => { await auth.resetPassword(text(f, 'token'), text(f, 'password')); return { ok: 'Đã đổi mật khẩu. Hãy đăng nhập lại.' }; });
}
export async function changePassword(_: FormState, f: FormData) {
  const user = await requireUser();
  return run(async () => {
    await auth.changePassword(user.id, text(f, 'current'), text(f, 'password'));
    await clearSessionCookie();
    redirect('/dang-nhap');
  });
}
export async function startTotp(_: FormState) {
  const user = await requireUser();
  return run(async () => {
    const { secret, uri } = await auth.startTotp(user.id);
    const qr = makeQr(uri);
    return { ok: 'Quét mã QR bằng ứng dụng xác thực (Google Authenticator, Authy...) rồi nhập mã 6 số ở ô bên dưới. Không quét được thì nhập khóa bên dưới bằng tay.', qr: { size: qr.size + 8, path: qrPath(qr) }, data: { 'Khóa': secret } };
  });
}
export async function confirmTotp(_: FormState, f: FormData) {
  const user = await requireUser();
  return run(async () => { await auth.confirmTotp(user.id, text(f, 'code')); revalidatePath('/tai-khoan'); return { ok: 'Đã bật xác thực hai lớp.' }; });
}
export async function topup(_: FormState, f: FormData) {
  const user = await requireUser();
  return run(async () => {
    const t = await createTopup(user.id, Number(text(f, 'amount')));
    redirect('/nap-tien?ma=' + t.code);
  });
}
export async function placeOrder(_: FormState, f: FormData) {
  const user = await requireUser();
  return run(async () => {
    await limit('order:' + user.id, 20, 60);
    const o = await orders.createOrder(user.id, { service: text(f, 'service'), amount: Number(text(f, 'amount')), targetUrl: text(f, 'url'), note: text(f, 'note'), idempotencyKey: text(f, 'key') });
    redirect('/don-hang/' + o.id);
  });
}
export async function cancelOrder(_: FormState, f: FormData) {
  const user = await requireUser();
  return run(async () => { await orders.cancelOrder(user, text(f, 'id')); redirect('/don-hang/' + text(f, 'id')); });
}
export async function createTicket(_: FormState, f: FormData) {
  const user = await requireUser();
  return run(async () => { redirect('/ho-tro/' + await tickets.createTicket(user.id, { subject: text(f, 'subject'), body: text(f, 'body'), orderId: text(f, 'orderId') || undefined })); });
}
export async function replyTicket(_: FormState, f: FormData) {
  const user = await requireUser();
  return run(async () => { await tickets.replyTicket(user, text(f, 'id'), text(f, 'body')); redirect('/ho-tro/' + text(f, 'id')); });
}
export async function closeTicket(_: FormState, f: FormData) {
  const user = await requireUser();
  return run(async () => { await tickets.closeTicket(user, text(f, 'id')); redirect('/ho-tro/' + text(f, 'id')); });
}
export async function deleteAccount(_: FormState, f: FormData) {
  const user = await requireUser();
  return run(async () => {
    await auth.deleteAccount(user.id, { password: text(f, 'password'), confirm: text(f, 'confirm') });
    await clearSessionCookie();
    redirect('/?da-xoa=1');
  });
}
export async function createApiKey(_: FormState, f: FormData) {
  const user = await requireUser();
  return run(async () => {
    const { createKey } = await import('@/lib/api');
    const key = await createKey(user.id, text(f, 'name'));
    revalidatePath('/tai-khoan/api');
    return { ok: 'Đã tạo khóa. Chép ngay: khóa chỉ hiện một lần.', data: { 'Khóa': key } };
  });
}
export async function revokeApiKey(_: FormState, f: FormData) {
  const user = await requireUser();
  return run(async () => {
    const { revokeKey } = await import('@/lib/api');
    await revokeKey(user.id, text(f, 'id'));
    revalidatePath('/tai-khoan/api');
    return { ok: 'Đã thu hồi.' };
  });
}
