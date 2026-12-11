import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import { close, query } from '@/lib/db';
import { parseRange, revenue, toCsv } from '@/lib/reports';
import { GET } from '@/app/admin/bao-cao/csv/route';
import { makeUser, mismatches } from './helpers';
afterAll(close);

// Dữ liệu năm 2020 để không lẫn với các test khác (chạy ở ngày hôm nay).
beforeAll(async () => {
  const u = await makeUser();
  const [w] = await query<{ id: string }>('select id from wallets where user_id=$1', [u.id]);
  const [svc] = await query<{ id: string }>(`select id from services where slug='fb-follow'`);
  const ledger = [['2020-01-05 09:00+07', 2_000_000, 2_000_000, 'topup'], ['2020-01-05 10:00+07', -1_150_000, 850_000, 'order'],
    ['2020-01-06 23:30+07', 1_150_000, 2_000_000, 'refund'], ['2020-02-10 08:00+07', -2_000_000, 0, 'order']] as const;
  for (const [at, amount, after, kind] of ledger)
    await query('insert into ledger_entries(wallet_id,amount,balance_after,kind,ref_id,created_at) values ($1,$2,$3,$4,$5,$6)', [w.id, amount, after, kind, crypto.randomUUID(), at]);
  for (const [at, total, fee, status] of [['2020-01-05 10:00+07', 1_150_000, 150_000, 'cancelled'], ['2020-02-10 08:00+07', 2_000_000, 260_870, 'completed']] as const)
    await query(`insert into orders(user_id,service_id,idempotency_key,quantity,budget,fee,total,price_snapshot,target_url,status,created_at)
      values ($1,$2,$3,1,$4,$5,$6,'{"name":"Quảng cáo thử"}','https://x.vn',$7,$8)`, [u.id, svc.id, crypto.randomUUID(), total - fee, fee, total, status, at]);
});

describe('báo cáo doanh thu', () => {
  it('đọc khoảng ngày an toàn, mặc định 30 ngày', () => {
    expect(parseRange({}, new Date('2026-03-31T12:00:00+07:00'))).toEqual({ from: '2026-03-02', to: '2026-03-31', grain: 'day' });
    expect(parseRange({ tu: '2026-03-15', den: '2026-05-02', theo: 'month' })).toEqual({ from: '2026-03-01', to: '2026-05-02', grain: 'month' });
    expect(() => parseRange({ tu: '2026-05-01', den: '2026-04-01' })).toThrow();
    expect(() => parseRange({ tu: '2010-01-01', den: '2026-01-01' })).toThrow('3 năm');
  });
  it('theo ngày, giờ Việt Nam; có đủ ngày trống', async () => {
    const admin = await makeUser(0, 'admin');
    const { rows, totals } = await revenue(admin, { from: '2020-01-04', to: '2020-01-07', grain: 'day' });
    expect(rows.map(r => r.period)).toEqual(['2020-01-04', '2020-01-05', '2020-01-06', '2020-01-07']);
    expect(rows[1]).toMatchObject({ topups: 2_000_000, orders: 1, charged: 1_150_000, refunds: 0, fees: 0 });
    expect(rows[2]).toMatchObject({ refunds: 1_150_000, net: -1_150_000 });
    expect(totals).toMatchObject({ topups: 2_000_000, orders: 1, net: 0, fees: 0 });
  });
  it('theo tháng, theo dịch vụ, bỏ đơn đã hủy khỏi phí', async () => {
    const admin = await makeUser(0, 'admin');
    const { rows, services } = await revenue(admin, { from: '2020-01-01', to: '2020-02-29', grain: 'month' });
    expect(rows.map(r => [r.period, r.net, r.fees])).toEqual([['2020-01', 0, 0], ['2020-02', 2_000_000, 260_870]]);
    expect(services).toEqual([{ name: 'Quảng cáo thử', orders: 1, total: 2_000_000, fees: 260_870 }]);
  });
  it('chỉ quản trị xem được; CSV có BOM và chặn công thức', async () => {
    const staff = await makeUser(0, 'staff');
    await expect(revenue(staff, { from: '2020-01-01', to: '2020-01-02', grain: 'day' })).rejects.toThrow();
    const csv = toCsv([{ period: '=HYPERLINK("x")', topups: -5, orders: 1, charged: 0, refunds: 0, net: 0, fees: 0 }]);
    expect(csv.startsWith('﻿Kỳ,Nạp tiền')).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")",'-5`);
    expect((await GET(new Request('http://x/admin/bao-cao/csv'))).status).toBe(401);
  });
  it('dữ liệu chèn tay vẫn giữ ví khớp sổ cái', async () => { expect(await mismatches()).toEqual([]); });
});
