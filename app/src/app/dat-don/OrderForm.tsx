'use client';
import { useState } from 'react';
import { ActionForm, Field } from '@/components/ActionForm';
import type { Service } from '@/lib/catalog';
import { money, quote } from '@/lib/pricing';
import { placeOrder } from '../actions';

export function OrderForm({ services, initial, idempotencyKey, off, balance }: { services: Service[]; initial?: string; idempotencyKey: string; off: number; balance: number }) {
  const [slug, setSlug] = useState(services.find(s => s.slug === initial)?.slug || services[0]?.slug);
  const service = services.find(s => s.slug === slug);
  const [amount, setAmount] = useState(service?.kind === 'ads' ? '1000000' : '1');
  if (!service) return <p>Hiện chưa có dịch vụ nào.</p>;
  let price = '', error = '';
  try { price = money(quote(service, Number(amount), off).total); } catch (e) { error = (e as Error).message; }
  return (
    <ActionForm action={placeOrder} submit="Đặt đơn và trừ ví">
      <input type="hidden" name="key" value={idempotencyKey} />
      <label htmlFor="service">Dịch vụ</label>
      <select id="service" name="service" value={slug} onChange={e => { setSlug(e.target.value); setAmount(services.find(s => s.slug === e.target.value)!.kind === 'ads' ? '1000000' : '1'); }}>
        {services.map(s => <option key={s.slug} value={s.slug}>{s.platformName}: {s.name}</option>)}
      </select>
      <Field name="amount" label={service.kind === 'ads' ? 'Ngân sách quảng cáo (₫)' : `Số lượng (${service.unitName})`} type="number" value={amount} onChange={e => setAmount(e.target.value)} />
      <Field name="url" label="Đường dẫn trang, bài viết hoặc gian hàng" type="url" placeholder="https://" required />
      <label htmlFor="note">Ghi chú</label><textarea id="note" name="note" rows={3} maxLength={500} />
      <div className="sum" aria-live="polite">
        {error ? <p className="err">{error}</p> : <div className="total"><span>Tổng</span><span>{price}</span></div>}
        <div><span>Số dư ví</span><span>{money(balance)}</span></div>
      </div>
    </ActionForm>
  );
}
