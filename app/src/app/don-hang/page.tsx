import Link from 'next/link';
import { Page } from '@/components/Page';
import { listOrders, STATUS_LABEL } from '@/lib/orders';
import { money } from '@/lib/pricing';
import { requireUser } from '@/lib/web';

export default async function Orders({ searchParams }: { searchParams: Promise<{ trang?: string }> }) {
  const user = await requireUser();
  const page = Number((await searchParams).trang) || 1;
  const orders = await listOrders(user.id, page);
  return <Page title="Đơn hàng của bạn">
    {!orders.length && <p>Chưa có đơn nào. <Link href="/dat-don">Đặt đơn</Link></p>}
    {orders.map(o => <article className="order" key={o.id}>
      <header><h3><Link href={'/don-hang/' + o.id}>{o.code}: {o.serviceName}</Link></h3><span className="badge">{STATUS_LABEL[o.status]}</span></header>
      <p>{money(o.total)}, tạo lúc {o.createdAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p>
    </article>)}
    {orders.length === 20 && <Link href={'/don-hang?trang=' + (page + 1)}>Trang sau</Link>}
  </Page>;
}
