import Link from 'next/link';
import { Page } from '@/components/Page';
import { filterQuery, OrderFilterForm } from '@/components/OrderFilterForm';
import { listOrders, PAGE_SIZE, parseFilter, STATUS_LABEL } from '@/lib/orders';
import { money } from '@/lib/pricing';
import { requireUser } from '@/lib/web';

type Params = { trang?: string; q?: string; tt?: string; tu?: string; den?: string };
export default async function Orders({ searchParams }: { searchParams: Promise<Params> }) {
  const user = await requireUser();
  const params = await searchParams;
  const page = Number(params.trang) || 1;
  const filter = parseFilter(params);
  const orders = await listOrders(user.id, filter, page);
  const filtered = Object.keys(filter).length > 0;
  return <Page title="Đơn hàng của bạn">
    <OrderFilterForm action="/don-hang" filter={filter} placeholder="Mã đơn, dịch vụ hoặc đường dẫn" />
    {!orders.length && (filtered ? <p>Không có đơn khớp bộ lọc.</p> : <p>Chưa có đơn nào. <Link href="/dat-don">Đặt đơn</Link></p>)}
    {orders.map(o => <article className="order" key={o.id}>
      <header><h3><Link href={'/don-hang/' + o.id}>{o.code}: {o.serviceName}</Link></h3><span className="badge">{STATUS_LABEL[o.status]}</span></header>
      <p>{money(o.total)}, tạo lúc {o.createdAt.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</p>
    </article>)}
    <p className="row">
      {page > 1 && <Link href={'/don-hang' + filterQuery(filter, page - 1)}>Trang trước</Link>}
      {orders.length === PAGE_SIZE && <Link href={'/don-hang' + filterQuery(filter, page + 1)}>Trang sau</Link>}
    </p>
  </Page>;
}
