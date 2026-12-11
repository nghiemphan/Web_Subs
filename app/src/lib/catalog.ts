import { query } from './db';
import type { Priced } from './pricing';
export type Service = Priced & { id: string; slug: string; name: string; description: string; unitName: string | null; platform: string; platformName: string };

export const SERVICE_COLUMNS = `s.id, s.slug, s.name, s.description, s.kind, s.fee_percent::float8 "feePercent", s.min_fee "minFee",
  s.min_budget "minBudget", s.unit_price "unitPrice", s.unit_name "unitName", p.slug platform, p.name "platformName"`;

export function catalog() {
  return query<Service>(`select ${SERVICE_COLUMNS} from services s join platforms p on p.id=s.platform_id where s.active order by p.sort_order, s.sort_order`);
}
