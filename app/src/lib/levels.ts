import { query, type Tx } from './db';
import { sendMail } from './mail';
import { money } from './pricing';

// Tổng chi tính trên đơn đã xong: hoàn thành, hoặc dừng sớm (trừ phần đã hoàn).
const SPENT = `select coalesce(sum(o.total),0) - coalesce((select sum(e.refund_amount) from order_events e join orders x on x.id=e.order_id
  where x.user_id=$1 and x.status in ('completed','partially_refunded')),0) spent
  from orders o where o.user_id=$1 and o.status in ('completed','partially_refunded')`;

export async function totalSpent(q: Tx | typeof query, userId: string) {
  return Number((await q<{ spent: number }>(SPENT, [userId]))[0].spent);
}

// Chỉ nâng cấp, không tự hạ: cấp do quản trị đặt cao hơn vẫn giữ nguyên.
export async function upgradeLevel(q: Tx, userId: string) {
  const spent = await totalSpent(q, userId);
  const rows = await q<{ name: string; email: string; discount: number }>(`
    with best as (select id from levels where min_total_spent <= $2 order by min_total_spent desc limit 1)
    update users u set level_id=best.id from best, levels cur, levels nxt
    where u.id=$1 and cur.id=u.level_id and nxt.id=best.id and nxt.min_total_spent > cur.min_total_spent and u.status='active'
    returning nxt.name, u.email, nxt.discount_percent discount`, [userId, spent]);
  return rows[0] ?? null;
}
export async function announceUpgrade(up: { name: string; email: string; discount: number } | null) {
  if (up) await sendMail(up.email, `Bạn đã lên cấp ${up.name}`, `Chúc mừng! Từ nay bạn được giảm ${up.discount}% phí dịch vụ cho mọi đơn mới.`).catch(console.error);
}

export type Progress = { level: string; discount: number; spent: number; next: { name: string; discount: number; need: number } | null };
export async function levelProgress(userId: string): Promise<Progress> {
  const spent = await totalSpent(query, userId);
  const [cur] = await query<{ name: string; discount: number; min: number }>('select l.name, l.discount_percent discount, l.min_total_spent min from users u join levels l on l.id=u.level_id where u.id=$1', [userId]);
  const [nxt] = await query<{ name: string; discount: number; min: number }>('select name, discount_percent discount, min_total_spent min from levels where min_total_spent > $1 order by min_total_spent limit 1', [cur.min]);
  return { level: cur.name, discount: cur.discount, spent, next: nxt ? { name: nxt.name, discount: nxt.discount, need: Math.max(0, Number(nxt.min) - spent) } : null };
}
export const progressText = (p: Progress) => p.next ? `Chi thêm ${money(p.next.need)} để lên ${p.next.name} (giảm ${p.next.discount}% phí).` : 'Bạn đang ở cấp cao nhất.';
