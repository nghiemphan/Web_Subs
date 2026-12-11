// CSP đặt trong src/proxy.ts (cần nonce riêng cho mỗi yêu cầu).

export default {
  poweredByHeader: false,
  serverExternalPackages: ['pg', 'ioredis'],
  // Báo cáo đơn và ảnh giao diện tối đa 5 MB.
  experimental: { serverActions: { bodySizeLimit: '6mb' } },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'same-origin' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000' }
    ] }];
  }
};
