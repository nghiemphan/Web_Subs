import { UserError } from './errors';
export type Priced = { kind: 'ads' | 'unit'; feePercent: number | null; minFee: number | null; minBudget: number | null; unitPrice: number | null };
export const money = (n: number) => n.toLocaleString('vi-VN') + ' ₫';

// Ngân sách quảng cáo trả nguyên cho nền tảng; ưu đãi cấp bậc chỉ giảm phần phí dịch vụ.
export function quote(s: Priced, amount: number, discountPercent = 0) {
  if (!Number.isInteger(amount) || amount < 1 || amount > 1e9) throw new UserError('Số lượng hoặc ngân sách không hợp lệ.');
  if (s.kind === 'ads' && amount < s.minBudget!) throw new UserError('Ngân sách tối thiểu là ' + money(s.minBudget!) + '.');
  if (s.kind === 'unit' && amount > 999) throw new UserError('Số lượng từ 1 đến 999.');
  const budget = s.kind === 'ads' ? amount : 0;
  const rawFee = s.kind === 'ads' ? Math.max(amount * s.feePercent! / 100, s.minFee!) : amount * s.unitPrice!;
  const fee = Math.round(rawFee * (100 - discountPercent) / 100);
  return { budget, fee, total: budget + fee };
}

// Giá hiển thị trên bảng giá sau ưu đãi cấp bậc, khớp với cách quote() tính phí.
export function priceLabel(s: Priced & { unitName?: string | null }, discountPercent = 0) {
  const k = (100 - discountPercent) / 100;
  if (s.kind === 'ads') return `Ngân sách + phí ${+(s.feePercent! * k).toFixed(2)}% (tối thiểu ${money(Math.round(s.minFee! * k))})`;
  return `${money(Math.round(s.unitPrice! * k))} / ${s.unitName ?? 'đơn vị'}`;
}
