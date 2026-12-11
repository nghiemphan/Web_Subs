import { describe, it, expect } from 'vitest';
import { priceLabel, quote, type Priced } from '@/lib/pricing';
const ads: Priced = { kind: 'ads', feePercent: 15, minFee: 150000, minBudget: 500000, unitPrice: null };
const unit: Priced = { kind: 'unit', feePercent: null, minFee: null, minBudget: null, unitPrice: 30000 };

describe('tính giá', () => {
  it('quảng cáo: ngân sách cộng phí 15%', () => expect(quote(ads, 2000000)).toEqual({ budget: 2000000, fee: 300000, total: 2300000 }));
  it('áp phí tối thiểu', () => expect(quote(ads, 500000).fee).toBe(150000));
  it('ưu đãi chỉ giảm phí, không giảm ngân sách', () => expect(quote(ads, 2000000, 10)).toEqual({ budget: 2000000, fee: 270000, total: 2270000 }));
  it('đơn giá nhân số lượng', () => expect(quote(unit, 3).total).toBe(90000));
  it.each([[ads, 499999], [ads, 1.5e6 + 0.5], [ads, 2e9], [unit, 0], [unit, 1000], [ads, NaN]])('từ chối số lượng sai %#', (s, v) => {
    expect(() => quote(s as Priced, v as number)).toThrow();
  });
});

describe('giá trên bảng giá', () => {
  it('không ưu đãi', () => {
    expect(priceLabel(ads)).toBe('Ngân sách + phí 15% (tối thiểu 150.000 ₫)');
    expect(priceLabel({ ...unit, unitName: 'video' })).toBe('30.000 ₫ / video');
  });
  it('ưu đãi giảm phí và phí tối thiểu, khớp với quote()', () => {
    expect(priceLabel(ads, 10)).toBe('Ngân sách + phí 13.5% (tối thiểu 135.000 ₫)');
    expect(quote(ads, 500000, 10).fee).toBe(135000);
    expect(priceLabel({ ...unit, unitName: 'video' }, 5)).toBe('28.500 ₫ / video');
    expect(quote(unit, 1, 5).total).toBe(28500);
  });
});
