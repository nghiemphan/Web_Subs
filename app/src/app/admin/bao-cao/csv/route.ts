import { parseRange, revenue, toCsv } from '@/lib/reports';
import { UserError } from '@/lib/errors';
import { currentUser } from '@/lib/web';

export async function GET(req: Request) {
  const p = Object.fromEntries(new URL(req.url).searchParams);
  try {
    const r = parseRange(p);
    const { rows } = await revenue(await currentUser().catch(() => null), r);
    return new Response(toCsv(rows), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="doanh-thu-${r.from}-${r.to}.csv"`, 'Cache-Control': 'private, no-store' } });
  } catch (e) {
    if (e instanceof UserError) return new Response(e.message, { status: e.status });
    throw e;
  }
}
