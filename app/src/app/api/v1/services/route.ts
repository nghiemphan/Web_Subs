import { apiRoute } from '@/lib/api';
import { serviceView } from '@/lib/api-views';
import { catalog } from '@/lib/catalog';
import { query } from '@/lib/db';

export const GET = apiRoute(async who => {
  const [[{ off }], services] = await Promise.all([
    query<{ off: number }>('select l.discount_percent off from users u join levels l on l.id=u.level_id where u.id=$1', [who.id]), catalog()]);
  return { services: services.map(s => serviceView(s, off)) };
});
