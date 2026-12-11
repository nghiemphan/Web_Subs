import { describe, it, expect, afterAll } from 'vitest';
import { query, close } from '@/lib/db';
import { migrate } from '../scripts/migrate.mjs';

afterAll(close);
const user = async () => (await query<{ id: string }>(`insert into users(email) values (gen_random_uuid()||'@x.vn') returning id`))[0].id;

describe('cơ sở dữ liệu', () => {
  it('có đủ các bảng của thiết kế', async () => {
    const rows = await query<{ t: string }>(`select table_name t from information_schema.tables where table_schema='public' and table_name <> 'schema_migrations'`);
    expect(rows.map(r => r.t).sort()).toEqual(['api_keys','audit_logs','bank_transactions','files','ledger_entries','levels','oauth_accounts','order_events','order_files','order_notes','orders','payment_accounts','platforms','services','site_settings','ticket_messages','tickets','topups','users','wallets']);
  });
  it('chạy migrate lần hai không làm gì', async () => {
    expect(await migrate(process.env.DATABASE_URL!)).toEqual([]);
  });
  it('không cho số dư âm', async () => {
    await expect(query('insert into wallets(user_id,balance) values ($1,-1)', [await user()])).rejects.toThrow(/check/);
  });
  it('email không phân biệt hoa thường', async () => {
    await query(`insert into users(email) values ('Trung@x.vn')`);
    await expect(query(`insert into users(email) values ('trung@x.vn')`)).rejects.toThrow(/unique/);
  });
  it('sổ cái chỉ được thêm, không sửa xóa', async () => {
    const [w] = await query<{ id: string }>('insert into wallets(user_id,balance) values ($1,10) returning id', [await user()]);
    await query(`insert into ledger_entries(wallet_id,amount,balance_after,kind,ref_id) values ($1,10,10,'adjust',gen_random_uuid())`, [w.id]);
    await expect(query('update ledger_entries set amount=99')).rejects.toThrow(/chỉ được thêm/);
    await expect(query('delete from ledger_entries')).rejects.toThrow(/chỉ được thêm/);
  });
  it('chỉ một tài khoản nhận tiền đang dùng', async () => {
    await query('update payment_accounts set active=false');
    await query(`insert into payment_accounts(bank,account_number,account_name,active) values ('A','111111','X',true)`);
    await expect(query(`insert into payment_accounts(bank,account_number,account_name,active) values ('B','222222','Y',true)`)).rejects.toThrow(/unique/);
  });
  it('có dịch vụ mẫu', async () => {
    const [r] = await query<{ n: number }>("select count(*)::int n from services where slug not like 'sv-%'");
    expect(r.n).toBe(26);
  });
});
