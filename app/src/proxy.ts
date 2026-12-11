import { NextResponse, type NextRequest } from 'next/server';

// CSP dùng nonce riêng cho mỗi yêu cầu: chỉ script do máy chủ cấp nonce (và script chúng nạp, nhờ 'strict-dynamic') mới chạy.
// Không còn 'unsafe-inline' cho script. Style vẫn cho phép nội tuyến vì React dùng thuộc tính style.
export function csp(nonce: string, dev = process.env.NODE_ENV !== 'production') {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''} https://challenges.cloudflare.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://qr.sepay.vn",
    'frame-src https://challenges.cloudflare.com',
    "connect-src 'self'",
    "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", "object-src 'none'",
  ].join('; ');
}

export function proxy(req: NextRequest) {
  // Khi đã đặt ORIGIN_SECRET, chỉ nhận yêu cầu đi qua Cloudflare (Cloudflare thêm header này).
  const secret = process.env.ORIGIN_SECRET;
  const path = req.nextUrl.pathname;
  if (secret && path !== '/api/health' && req.headers.get('x-origin-secret') !== secret)
    return new NextResponse('Not found', { status: 404 });
  // API và tệp tĩnh không phải trang HTML: không cần CSP theo nonce (route tệp tự đặt CSP riêng).
  if (path.startsWith('/api/') || path.startsWith('/_next/')) return NextResponse.next();
  const nonce = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64');
  const policy = csp(nonce);
  // Next.js đọc CSP trên yêu cầu để gắn nonce vào các script của nó.
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', policy);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('Content-Security-Policy', policy);
  return res;
}
