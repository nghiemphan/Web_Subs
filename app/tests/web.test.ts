import { createHmac } from 'node:crypto';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '@/app/api/webhooks/sepay/route';
import { csp, proxy } from '@/proxy';
import { turnstile } from '@/lib/turnstile';
import { close } from '@/lib/db';
import { closeRedis } from '@/lib/redis';

afterEach(() => vi.unstubAllEnvs());
afterAll(async () => { await close(); await closeRedis(); });

function hook(body: string, secret = 'test-sepay-secret') {
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = 'sha256=' + createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
  return POST(new Request('http://x/api/webhooks/sepay', { method: 'POST', body, headers: { 'x-sepay-timestamp': ts, 'x-sepay-signature': sig } }));
}

describe('webhook SePay', () => {
  it('trả success true cho giao dịch ký đúng', async () => {
    const res = await hook(JSON.stringify({ id: Date.now(), transferType: 'out', transferAmount: 1000, content: 'x', accountNumber: '0123456789' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
  });
  it('từ chối chữ ký sai', async () => { expect((await hook('{}', 'sai')).status).toBe(401); });
  it('từ chối dữ liệu quá lớn kể cả khi không khai độ dài', async () => { expect((await hook('x'.repeat(30000))).status).toBe(413); });
});

describe('khóa đường vòng', () => {
  const call = (path: string, h: Record<string, string> = {}) => proxy(new NextRequest('http://x' + path, { headers: h })).status;
  it('chặn yêu cầu thiếu header bí mật, trừ kiểm tra sức khỏe', () => {
    vi.stubEnv('ORIGIN_SECRET', 's3cret');
    expect(call('/')).toBe(404);
    expect(call('/', { 'x-origin-secret': 's3cret' })).toBe(200);
    expect(call('/api/health')).toBe(200);
  });
});

describe('Turnstile', () => {
  it('bỏ qua khi phát triển mà chưa có khóa', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', '');
    await expect(turnstile('', 'ip')).resolves.toBeUndefined();
  });
  it('bản chạy thật không có khóa thì từ chối', async () => {
    vi.stubEnv('TURNSTILE_SECRET_KEY', ''); vi.stubEnv('NODE_ENV', 'production');
    await expect(turnstile('', 'ip')).rejects.toThrow('chưa được cấu hình');
  });
});

describe('CSP theo nonce', () => {
  const run = (path: string) => proxy(new NextRequest('http://x' + path));
  it('trang HTML có nonce mới mỗi lần, không còn unsafe-inline cho script', () => {
    const a = run('/').headers.get('content-security-policy')!, b = run('/').headers.get('content-security-policy')!;
    const nonce = (s: string) => s.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce(a)).toMatch(/^[A-Za-z0-9+/=]{24}$/);
    expect(nonce(a)).not.toBe(nonce(b));
    const script = a.split('; ').find(d => d.startsWith('script-src'))!;
    expect(script).not.toContain('unsafe-inline');
    expect(script).toContain("'strict-dynamic'");
    expect(a).toContain("frame-ancestors 'none'");
  });
  it('bản chạy thật không có unsafe-eval', () => { expect(csp('n', false)).not.toContain('unsafe-eval'); });
  it('API không bị gắn CSP trang', () => { expect(run('/api/v1/balance').headers.get('content-security-policy')).toBeNull(); });
});
