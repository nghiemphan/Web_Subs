import { describe, it, expect } from 'vitest';
import { makeQr, qrPath, QR_MAX_LENGTH } from '@/app/cong-cu/qr';

describe('công cụ tạo mã QR', () => {
  it('tạo mã cho đường dẫn và nội dung tiếng Việt', () => {
    const qr = makeQr('https://example.com');
    expect(qr.size).toBeGreaterThanOrEqual(21);
    expect(qrPath(qr)).toMatch(/^M\d+ \d+h1v1h-1z/);
    // Có dấu cần nhiều byte hơn khi mã hóa UTF-8, nên mã lớn hơn hoặc bằng bản không dấu.
    expect(makeQr('Xin chào Việt Nam').size).toBeGreaterThanOrEqual(makeQr('Xin chao Viet Nam').size);
  });
  it('từ chối nội dung rỗng hoặc quá dài', () => {
    expect(() => makeQr('   ')).toThrow('empty');
    expect(() => makeQr('a'.repeat(QR_MAX_LENGTH + 1))).toThrow('too-long');
  });
  it('mã tối đa vẫn tạo được', () => { expect(makeQr('ạ'.repeat(QR_MAX_LENGTH)).size).toBeLessThanOrEqual(177); });
});
