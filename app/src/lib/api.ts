import { randomToken, sha256 } from './crypto';
import { query } from './db';
import { UserError } from './errors';
import { limit } from './rate-limit';
import type { Session } from './auth';

// API cho đại lý (F19): chỉ khách ở cấp Đại lý mới tạo và dùng được khóa.
export const API_LEVEL = 'agency';
const MAX_KEYS = 5;
export type ApiKey = { id: string; name: string; prefix: string; createdAt: Date; lastUsedAt: Date | null };

async function requireAgency(userId: string) {
  const [u] = await query<{ level: string; role: string }>(`select level_id level, role from users where id=$1 and status='active'`, [userId]);
  if (!u || u.role !== 'customer' || u.level !== API_LEVEL) throw new UserError('API chỉ dành cho khách cấp Đại lý.', 403);
}
export async function createKey(userId: string, name: string) {
  await requireAgency(userId);
  const label = name.trim().slice(0, 60) || 'Khóa API';
  const [{ n }] = await query<{ n: number }>('select count(*)::int n from api_keys where user_id=$1 and revoked_at is null', [userId]);
  if (n >= MAX_KEYS) throw new UserError(`Tối đa ${MAX_KEYS} khóa đang dùng. Thu hồi bớt khóa cũ trước.`);
  const key = 'lt_' + randomToken();
  await query('insert into api_keys(user_id,name,prefix,key_hash) values ($1,$2,$3,$4)', [userId, label, key.slice(0, 10), sha256(key)]);
  return key;
}
export const listKeys = (userId: string) =>
  query<ApiKey>('select id, name, prefix, created_at "createdAt", last_used_at "lastUsedAt" from api_keys where user_id=$1 and revoked_at is null order by created_at', [userId]);
export async function revokeKey(userId: string, id: string) {
  const rows = /^[0-9a-f-]{36}$/i.test(id) ? await query('update api_keys set revoked_at=now() where id=$1 and user_id=$2 and revoked_at is null returning id', [id, userId]) : [];
  if (!rows.length) throw new UserError('Không tìm thấy khóa.', 404);
}

// Xác thực "Authorization: Bearer lt_..." và giới hạn 60 yêu cầu mỗi phút cho mỗi khóa.
export async function authenticate(header: string | null): Promise<Session> {
  const key = header?.match(/^Bearer (lt_[A-Za-z0-9_-]{20,})$/)?.[1];
  if (!key) throw new UserError('Thiếu hoặc sai khóa API.', 401);
  const [row] = await query<Session & { keyId: string; level: string }>(`
    select k.id "keyId", u.id, u.email, u.name, u.role, u.totp_enabled "totpEnabled", u.level_id level
    from api_keys k join users u on u.id=k.user_id where k.key_hash=$1 and k.revoked_at is null and u.status='active'`, [sha256(key)]);
  if (!row || row.role !== 'customer' || row.level !== API_LEVEL) throw new UserError('Thiếu hoặc sai khóa API.', 401);
  await limit('api:' + row.keyId, 60, 60);
  query('update api_keys set last_used_at=now() where id=$1', [row.keyId]).catch(console.error);
  const { keyId: _k, level: _l, ...session } = row;
  return session;
}

// Bọc route API: lỗi người dùng trả JSON có thông báo, lỗi hệ thống trả 500 chung.
export function apiRoute<A extends unknown[]>(fn: (who: Session, req: Request, ...rest: A) => Promise<unknown>) {
  return async (req: Request, ...rest: A) => {
    try {
      const who = await authenticate(req.headers.get('authorization'));
      return Response.json(await fn(who, req, ...rest), { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      if (e instanceof UserError) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: 'Lỗi hệ thống. Hãy thử lại sau.' }, { status: 500 });
    }
  };
}
export async function readJson(req: Request) {
  if (Number(req.headers.get('content-length') || 0) > 10_000) throw new UserError('Dữ liệu quá lớn.', 413);
  const text = await req.text();
  if (text.length > 10_000) throw new UserError('Dữ liệu quá lớn.', 413);
  try { const v = JSON.parse(text); if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>; } catch { /* rơi xuống lỗi chung */ }
  throw new UserError('Nội dung phải là một đối tượng JSON.');
}
