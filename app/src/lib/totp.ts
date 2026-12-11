import { createHmac, randomBytes } from 'node:crypto';
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function newSecret() {
  return Array.from(randomBytes(32), b => ALPHABET[b % 32]).join('');
}
function decode(secret: string) {
  const bits = Array.from(secret, c => ALPHABET.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Buffer.from(bits.match(/.{8}/g)!.map(b => parseInt(b, 2)));
}
export function totpCode(secret: string, at = Date.now()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const h = createHmac('sha1', decode(secret)).update(counter).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0');
}
// Chấp nhận lệch một bước; trả về bước khớp để chặn dùng lại.
export function matchStep(secret: string, code: string, at = Date.now()) {
  for (const d of [-1, 0, 1]) if (totpCode(secret, at + d * 30000) === code) return Math.floor(at / 30000) + d;
  return null;
}
