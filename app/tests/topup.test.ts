import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createHmac } from 'node:crypto';
import { query, close } from '@/lib/db';
import { closeRedis, redis } from '@/lib/redis';
import * as topup from '@/lib/topup';
import { makeUser, balanceOf, mismatches } from './helpers';

beforeAll(async () => {
  await redis().flushdb();
  await query('update payment_accounts set active=false');
  await query(`insert into payment_accounts(bank,account_number,account_name,transfer_prefix,min_topup,active) values ('Vietcombank','0123456789','CONG TY THU','LT',50000,true)`);
});
afterAll(async () => { await close(); await closeRedis(); });

let id = 1000;
const event = (content: string, extra = {}) => ({ id: ++id, gateway: 'Vietcombank', accountNumber: '0123456789', content, transferType: 'in', transferAmount: 200000, ...extra });
function signed(payload: object, at = Date.now(), secret = 'test-sepay-secret') {
  const body = JSON.stringify(payload), ts = String(Math.floor(at / 1000));
  return { body, timestamp: ts, signature: 'sha256=' + createHmac('sha256', secret).update(ts + '.' + body).digest('hex') };
}

describe('nạp tiền', () => {
  it('tạo mã riêng và đường dẫn QR', async () => {
    const u = await makeUser();
    const t = await topup.createTopup(u.id, 200000);
    expect(t.code).toMatch(/^LT[A-Z2-9]{8}$/);
    expect(t.qrUrl).toContain('qr.sepay.vn/img?acc=0123456789&bank=Vietcombank&amount=200000&des=' + t.code);
    await expect(topup.createTopup(u.id, 1000)).rejects.toThrow(/tối thiểu/);
  });
  it('chữ ký đúng mới nhận; lệch quá 5 phút thì từ chối', () => {
    expect(() => topup.verifySignature(signed(event('x')))).not.toThrow();
    expect(() => topup.verifySignature(signed(event('x'), Date.now(), 'sai'))).toThrow();
    expect(() => topup.verifySignature(signed(event('x'), Date.now() - 301_000))).toThrow();
    const good = signed(event('x'));
    expect(() => topup.verifySignature({ ...good, body: good.body + ' ' })).toThrow();
    expect(() => topup.verifySignature({ ...good, signature: '' })).toThrow();
  });
  it('cộng đúng số tiền thực nhận, webhook gửi lặp không cộng thêm', async () => {
    const u = await makeUser();
    const t = await topup.createTopup(u.id, 200000);
    const e = event(`MBVCB.123 ${t.code.toLowerCase()} chuyen tien`, { transferAmount: 180000 });
    const r = await Promise.all(Array.from({ length: 8 }, () => topup.handleTransaction(e)));
    expect(r.filter(x => x === 'credited').length).toBe(1);
    expect(await balanceOf(u.id)).toBe(180000);
  });
  it('chuyển hai lần cùng mã thì cộng cả hai', async () => {
    const u = await makeUser();
    const t = await topup.createTopup(u.id, 200000);
    await topup.handleTransaction(event(t.code));
    await topup.handleTransaction(event(t.code));
    expect(await balanceOf(u.id)).toBe(400000);
    expect(await mismatches()).toEqual([]);
  });
  it('sai mã, sai tài khoản hoặc tiền ra thì không cộng', async () => {
    const u = await makeUser();
    const t = await topup.createTopup(u.id, 200000);
    expect(await topup.handleTransaction(event('khong co ma'))).toBe('unmatched');
    expect(await topup.handleTransaction(event(t.code, { accountNumber: '9999999999' }))).toBe('unmatched');
    expect(await topup.handleTransaction(event(t.code, { transferType: 'out' }))).toBe('ignored');
    expect(await balanceOf(u.id)).toBe(0);
  });
  it('dữ liệu thiếu thì báo lỗi', async () => {
    await expect(topup.handleTransaction({ id: 1 } as never)).rejects.toThrow(/không hợp lệ/);
  });
});
