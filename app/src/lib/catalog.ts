import { query } from './db';
import { redis } from './redis';
import { money, type Priced } from './pricing';
export type Service = Priced & { id: string; slug: string; name: string; description: string; unitName: string | null; platform: string; platformName: string };
export type Level = { id: string; name: string; discountPercent: number; minTotalSpent: number };

export const SERVICE_COLUMNS = `s.id, s.slug, s.name, s.description, s.kind, s.fee_percent::float8 "feePercent", s.min_fee "minFee",
  s.min_budget "minBudget", s.unit_price "unitPrice", s.unit_name "unitName", p.slug platform, p.name "platformName"`;

// Bảng giá được xem nhiều nên lưu đệm trong Redis. Giá khi đặt đơn luôn đọc thẳng từ cơ sở dữ liệu.
const TTL_SECONDS = 300;
const KEYS = { catalog: 'cache:catalog:v1', levels: 'cache:levels:v1' };

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  try {
    const hit = await redis().get(key);
    if (hit) return JSON.parse(hit) as T;
  } catch (e) { console.error('cache get', e); }
  const value = await load();
  redis().set(key, JSON.stringify(value), 'EX', TTL_SECONDS).catch(e => console.error('cache set', e));
  return value;
}

export function catalog() {
  return cached(KEYS.catalog, () => query<Service>(`select ${SERVICE_COLUMNS} from services s join platforms p on p.id=s.platform_id where s.active order by p.sort_order, s.sort_order`));
}
export function levels() {
  return cached(KEYS.levels, () => query<Level>(`select id, name, discount_percent "discountPercent", min_total_spent::float8 "minTotalSpent" from levels order by min_total_spent, id`));
}
// Gọi sau mỗi lần đổi dịch vụ, nền tảng hoặc cấp bậc.
export async function clearCatalogCache() {
  await redis().del(KEYS.catalog, KEYS.levels).catch(e => console.error('cache clear', e));
}

// Các nền tảng có ít nhất một dịch vụ đang bán, theo thứ tự của danh mục.
export function platformsOf(services: Service[]) {
  const seen = new Map<string, string>();
  for (const s of services) if (!seen.has(s.platform)) seen.set(s.platform, s.platformName);
  return [...seen].map(([slug, name]) => ({ slug, name }));
}

export const levelRule = (l: Level) => l.minTotalSpent > 0 ? 'Tổng chi từ ' + money(l.minTotalSpent) : 'Mặc định khi đăng ký';
