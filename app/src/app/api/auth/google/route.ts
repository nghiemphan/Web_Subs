import { cookies } from 'next/headers';
import { startGoogle } from '@/lib/google';
import { UserError } from '@/lib/errors';

export async function GET() {
  try {
    const { url, state } = await startGoogle();
    (await cookies()).set('oauth_state', state, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth/google', maxAge: 600 });
    return Response.redirect(url, 302);
  } catch (e) {
    if (e instanceof UserError) return new Response(e.message, { status: e.status });
    throw e;
  }
}
