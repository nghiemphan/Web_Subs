import { randomUUID } from 'node:crypto';
import { Page } from '@/components/Page';
import { catalog } from '@/lib/catalog';
import { query } from '@/lib/db';
import { requireUser } from '@/lib/web';
import { OrderForm } from './OrderForm';

export default async function NewOrder({ searchParams }: { searchParams: Promise<{ dv?: string }> }) {
  const user = await requireUser();
  const { dv } = await searchParams;
  const services = await catalog();
  const [me] = await query<{ off: number; balance: number }>('select l.discount_percent off, w.balance from users u join levels l on l.id=u.level_id join wallets w on w.user_id=u.id where u.id=$1', [user.id]);
  return <Page title="Đặt đơn"><OrderForm services={services} initial={dv} idempotencyKey={randomUUID()} off={me.off} balance={me.balance} /></Page>;
}
