import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession, SESSION_SECONDS, type Session } from './auth';
import { turnstile } from './turnstile';

const COOKIE = 'session';
export async function clientIp() {
  const h = await headers();
  // cf-connecting-ip chỉ đáng tin khi đường vòng đã bị khóa bằng ORIGIN_SECRET.
  return (process.env.ORIGIN_SECRET && h.get('cf-connecting-ip')) || h.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
}
export const sessionToken = async () => (await cookies()).get(COOKIE)?.value;
export const currentUser = async () => getSession(await sessionToken());
export async function requireUser(): Promise<Session> {
  return (await currentUser()) || redirect('/dang-nhap');
}
export async function setSessionCookie(token: string) {
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: SESSION_SECONDS });
}
export const clearSessionCookie = async () => { (await cookies()).delete(COOKIE); };

export const checkTurnstile = async (form: FormData) =>
  turnstile(String(form.get('cf-turnstile-response') || ''), await clientIp());
