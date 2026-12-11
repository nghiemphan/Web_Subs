import { randomBytes, scrypt as _scrypt, timingSafeEqual, createHash, createCipheriv, createDecipheriv, type ScryptOptions } from 'node:crypto';

const scrypt = (password: string, salt: Buffer, opts: ScryptOptions) =>
  new Promise<Buffer>((ok, no) => _scrypt(password, salt, 32, opts, (e, k) => e ? no(e) : ok(k)));
const OPTS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('base64')}$${(await scrypt(password, salt, OPTS)).toString('base64')}`;
}
export async function checkPassword(password: string, stored: string) {
  const [, salt, key] = stored.split('$');
  return timingSafeEqual(await scrypt(password, Buffer.from(salt, 'base64'), OPTS), Buffer.from(key, 'base64'));
}
export const randomToken = () => randomBytes(32).toString('base64url');
export const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

// Mã hóa khóa 2 lớp trước khi lưu vào cơ sở dữ liệu.
function key() {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 32) throw new Error('APP_SECRET phải dài ít nhất 32 ký tự');
  return createHash('sha256').update(s).digest();
}
export function encrypt(plain: string) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
export function decrypt(data: string) {
  const b = Buffer.from(data, 'base64'), d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
