import { NextResponse, type NextRequest } from 'next/server';
// Khi đã đặt ORIGIN_SECRET, chỉ nhận yêu cầu đi qua Cloudflare (Cloudflare thêm header này).
export function proxy(req: NextRequest) {
  const secret = process.env.ORIGIN_SECRET;
  if (secret && req.nextUrl.pathname !== '/api/health' && req.headers.get('x-origin-secret') !== secret)
    return new NextResponse('Not found', { status: 404 });
  return NextResponse.next();
}
