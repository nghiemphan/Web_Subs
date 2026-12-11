import { apiRoute } from '@/lib/api';
import { orderView } from '@/lib/api-views';
import { query } from '@/lib/db';
import { UserError } from '@/lib/errors';
import { getOrder } from '@/lib/orders';

export const GET = apiRoute(async (who, _req, { params }: { params: Promise<{ code: string }> }) => {
  const code = (await params).code.toUpperCase();
  const [row] = /^DH\d{1,12}$/.test(code) ? await query<{ id: string }>('select id from orders where code=$1 and user_id=$2', [code, who.id]) : [];
  if (!row) throw new UserError('Không tìm thấy đơn.', 404);
  const o = await getOrder(who, row.id);
  return { order: { ...orderView(o), events: o.events.map(e => ({ status: e.toStatus, refund: e.refundAmount, at: e.createdAt })), reports: o.files.map(f => ({ name: f.name, size: f.size, at: f.createdAt })) } };
});
