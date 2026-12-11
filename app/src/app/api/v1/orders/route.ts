import { apiRoute, readJson } from '@/lib/api';
import { orderView } from '@/lib/api-views';
import { UserError } from '@/lib/errors';
import { createOrder, getOrder, listOrders, parseFilter } from '@/lib/orders';
import { limit } from '@/lib/rate-limit';

export const GET = apiRoute(async (who, req) => {
  const p = Object.fromEntries(new URL(req.url).searchParams);
  const page = Math.min(1000, Math.max(1, Number(p.page) || 1));
  const orders = await listOrders(who.id, parseFilter({ tt: p.status, q: p.q, tu: p.from, den: p.to }), page);
  return { page, orders: orders.map(orderView) };
});

export const POST = apiRoute(async (who, req) => {
  const b = await readJson(req);
  const str = (k: string) => typeof b[k] === 'string' ? b[k] as string : '';
  if (typeof b.amount !== 'number') throw new UserError('Thiếu amount (số lượng, hoặc ngân sách VND với dịch vụ quảng cáo).');
  if (!str('idempotency_key')) throw new UserError('Thiếu idempotency_key (UUID do bạn tạo, gửi lại cùng giá trị khi thử lại).');
  await limit('order:' + who.id, 20, 60);
  const o = await createOrder(who.id, { service: str('service'), amount: b.amount, targetUrl: str('url'), note: str('note'), idempotencyKey: str('idempotency_key') });
  return { order: orderView(await getOrder(who, o.id)) };
});
