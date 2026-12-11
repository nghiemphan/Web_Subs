import { query } from '@/lib/db';
import { redis } from '@/lib/redis';
export const dynamic = 'force-dynamic';
export async function GET() {
  try { await query('select 1'); await redis().ping(); return Response.json({ ok: true }); }
  catch (e) { console.error(e); return Response.json({ ok: false }, { status: 503 }); }
}
