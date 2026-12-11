import { apiRoute } from '@/lib/api';
import { query } from '@/lib/db';

export const GET = apiRoute(async who => {
  const [w] = await query<{ balance: number }>('select balance from wallets where user_id=$1', [who.id]);
  return { balance: w?.balance ?? 0, currency: 'VND' };
});
