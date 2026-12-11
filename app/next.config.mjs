const dev = process.env.NODE_ENV !== 'production';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://qr.sepay.vn",
  'frame-src https://challenges.cloudflare.com',
  "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", "object-src 'none'"
].join('; ');

export default {
  poweredByHeader: false,
  serverExternalPackages: ['pg', 'ioredis'],
  // Báo cáo đơn và ảnh giao diện tối đa 5 MB.
  experimental: { serverActions: { bodySizeLimit: '6mb' } },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'Content-Security-Policy', value: csp },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'same-origin' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' }
    ] }];
  }
};
