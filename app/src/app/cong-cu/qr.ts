import qrcode from 'qrcode-generator';

export const QR_MAX_LENGTH = 600;
export type Qr = { size: number; isDark: (r: number, c: number) => boolean };

// Mã hóa UTF-8 để tiếng Việt có dấu đọc đúng trên điện thoại.
export function makeQr(text: string): Qr {
  if (!text.trim()) throw new Error('empty');
  if (text.length > QR_MAX_LENGTH) throw new Error('too-long');
  qrcode.stringToBytes = s => Array.from(new TextEncoder().encode(s));
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  return { size: code.getModuleCount(), isDark: (r, c) => code.isDark(r, c) };
}

// Một đường SVG duy nhất cho mọi ô tối, không cần chèn HTML.
export function qrPath(qr: Qr, margin = 4) {
  let d = '';
  for (let r = 0; r < qr.size; r++) for (let c = 0; c < qr.size; c++)
    if (qr.isDark(r, c)) d += `M${c + margin} ${r + margin}h1v1h-1z`;
  return d;
}
