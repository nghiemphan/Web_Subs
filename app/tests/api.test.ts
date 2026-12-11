import { describe, it, expect, afterAll } from 'vitest';
import { close, query } from '@/lib/db';
import { closeRedis } from '@/lib/redis';
import { createKey, listKeys, revokeKey } from '@/lib/api';
import * as services from '@/app/api/v1/services/route';
import * as balance from '@/app/api/v1/balance/route';
import * as orders from '@/app/api/v1/orders/route';
import * as one from '@/app/api/v1/orders/[code]/route';
import { balanceOf, makeUser } from './helpers';
afterAll(async () => { await close(); await closeRedis(); });

async function agency(balance = 10_000_000) {
  const u = await makeUser(balance);
  await query(`update users set level_id='agency' where id=$1`, [u.id]);
  return { ...u, key: await createKey(u.id, 'thử') };
}
const req = (key: string | null, path = '/', init: RequestInit = {}) =>
  new Request('http://x/api/v1' + path, { ...init, headers: { ...(key ? { authorization: 'Bearer ' + key } : {}), 'content-type': 'application/json', ...init.headers } });
const post = (key: string, body: unknown) => orders.POST(req(key, '/orders', { method: 'POST', body: JSON.stringify(body) }));
const order = (extra = {}) => ({ service: 'fb-follow', amount: 1_000_000, url: 'https://facebook.com/shop', idempotency_key: crypto.randomUUID(), ...extra });

describe('khóa API', () => {
  it('chỉ cấp Đại lý tạo được; tối đa 5 khóa; thu hồi được; không lưu khóa gốc', async () => {
    const c = await makeUser();
    await expect(createKey(c.id, 'x')).rejects.toThrow(/Đại lý/);
    const a = await agency();
    for (let i = 0; i < 4; i++) await createKey(a.id, 'k' + i);
    await expect(createKey(a.id, 'thừa')).rejects.toThrow(/Tối đa 5/);
    const keys = await listKeys(a.id);
    expect(keys).toHaveLength(5);
    expect(JSON.stringify(await query('select * from api_keys where user_id=$1', [a.id]))).not.toContain(a.key);
    await revokeKey(a.id, keys[0].id);
    expect(await listKeys(a.id)).toHaveLength(4);
    await expect(revokeKey(c.id, keys[1].id)).rejects.toThrow();
  });
});

describe('API v1', () => {
  it('từ chối khi thiếu, sai, đã thu hồi khóa hoặc khách bị hạ cấp, bị khóa', async () => {
    expect((await balance.GET(req(null))).status).toBe(401);
    expect((await balance.GET(req('lt_khongcokhoanaytrongcosodulieu'))).status).toBe(401);
    const a = await agency();
    expect((await balance.GET(req(a.key))).status).toBe(200);
    await query(`update users set level_id='ctv' where id=$1`, [a.id]);
    expect((await balance.GET(req(a.key))).status).toBe(401);
    await query(`update users set level_id='agency', status='locked' where id=$1`, [a.id]);
    expect((await balance.GET(req(a.key))).status).toBe(401);
    const b = await agency();
    await revokeKey(b.id, (await listKeys(b.id))[0].id);
    expect((await balance.GET(req(b.key))).status).toBe(401);
  });
  it('xem dịch vụ với giá Đại lý và số dư', async () => {
    const a = await agency(3_000_000);
    const s = await (await services.GET(req(a.key))).json();
    expect(s.services.find((x: { service: string }) => x.service === 'fb-follow')).toMatchObject({ kind: 'ads', fee_percent: 15, discount_percent: 10, amount_means: 'budget_vnd' });
    expect(await (await balance.GET(req(a.key))).json()).toEqual({ balance: 3_000_000, currency: 'VND' });
  });
  it('đặt đơn, gửi lại cùng idempotency_key không trừ tiền hai lần; xem danh sách và chi tiết', async () => {
    const a = await agency(5_000_000);
    const body = order();
    const r1 = await (await post(a.key, body)).json();
    const r2 = await (await post(a.key, body)).json();
    expect(r1.order.code).toBe(r2.order.code);
    expect(r1.order).toMatchObject({ status: 'pending', service: 'fb-follow', budget: 1_000_000, fee: 135_000, total: 1_135_000 });
    expect(await balanceOf(a.id)).toBe(5_000_000 - 1_135_000);
    const list = await (await orders.GET(req(a.key, '/orders?status=pending'))).json();
    expect(list.orders.map((o: { code: string }) => o.code)).toEqual([r1.order.code]);
    const detail = await one.GET(req(a.key), { params: Promise.resolve({ code: r1.order.code.toLowerCase() }) });
    expect((await detail.json()).order.events).toMatchObject([{ status: 'pending' }]);
  });
  it('không xem được đơn của người khác; báo lỗi rõ khi dữ liệu sai', async () => {
    const a = await agency(), b = await agency();
    const { order: o } = await (await post(a.key, order())).json();
    expect((await one.GET(req(b.key), { params: Promise.resolve({ code: o.code }) })).status).toBe(404);
    const bad = async (body: unknown) => { const r = await orders.POST(req(a.key, '/orders', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })); return [r.status, (await r.json()).error]; };
    expect(await bad('{khong phai json')).toEqual([400, 'Nội dung phải là một đối tượng JSON.']);
    expect((await bad(order({ amount: '1000000' })))[0]).toBe(400);
    expect((await bad(order({ idempotency_key: undefined })))[1]).toMatch(/idempotency_key/);
    expect((await bad(order({ service: 'khong-co' })))[1]).toMatch(/không còn nhận đơn/);
    expect((await bad(order({ amount: 1e9 })))[1]).toMatch(/không đủ/);
    expect((await bad('x'.repeat(20_000)))[0]).toBe(413);
  });
  it('giới hạn 60 yêu cầu mỗi phút cho mỗi khóa', async () => {
    const a = await agency();
    const codes = await Promise.all(Array.from({ length: 65 }, () => balance.GET(req(a.key)).then(r => r.status)));
    expect(codes.filter(c => c === 429).length).toBe(5);
  });
});
