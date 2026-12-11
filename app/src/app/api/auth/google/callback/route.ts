import { cookies } from 'next/headers';
import { loginWithGoogle } from '@/lib/auth';
import { UserError } from '@/lib/errors';
import { finishGoogle } from '@/lib/google';
import { appUrl } from '@/lib/mail';
import { setSessionCookie } from '@/lib/web';

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const jar = await cookies();
  const cookieState = jar.get('oauth_state')?.value;
  jar.delete({ name: 'oauth_state', path: '/api/auth/google' });
  const fail = (msg: string) => Response.redirect(appUrl('/dang-nhap?loi=' + encodeURIComponent(msg)), 302);
  if (p.get('error')) return fail('Bạn đã hủy đăng nhập Google.');
  try {
    const profile = await finishGoogle({ code: p.get('code') ?? '', state: p.get('state') ?? '', cookieState });
    const { token } = await loginWithGoogle(profile);
    await setSessionCookie(token);
    return Response.redirect(appUrl('/don-hang'), 302);
  } catch (e) {
    if (e instanceof UserError) return fail(e.message);
    console.error(e);
    return fail('Hệ thống đang bận. Hãy thử lại sau ít phút.');
  }
}
