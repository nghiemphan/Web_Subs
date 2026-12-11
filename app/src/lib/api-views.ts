import type { Order } from './orders';
import type { Service } from './catalog';

// Dạng dữ liệu trả ra API: tên trường snake_case, ổn định, không lộ trường nội bộ.
export const serviceView = (s: Service, discountPercent: number) => ({
  service: s.slug, name: s.name, platform: s.platform, kind: s.kind,
  ...(s.kind === 'ads'
    ? { fee_percent: s.feePercent, min_fee: s.minFee, min_budget: s.minBudget, amount_means: 'budget_vnd' }
    : { unit_price: s.unitPrice, unit_name: s.unitName, amount_means: 'quantity' }),
  discount_percent: discountPercent,
});
export const orderView = (o: Order) => ({
  code: o.code, status: o.status, service: o.priceSnapshot?.slug ?? null, service_name: o.serviceName,
  amount: o.quantity, budget: o.budget, fee: o.fee, total: o.total, url: o.targetUrl, note: o.note,
  created_at: o.createdAt,
});
