import { query } from '@/lib/db';
export async function makeUser(balance = 0, role = 'customer') {
  const [u] = await query<{ id: string }>(`insert into users(email,name,role,email_verified_at,totp_enabled) values (gen_random_uuid()||'@x.vn','T',$1,now(),$2) returning id`, [role, role !== 'customer']);
  await query('insert into wallets(user_id) values ($1)', [u.id]);
  if (balance) {
    const { transaction } = await import('@/lib/db');
    const { post } = await import('@/lib/wallet');
    await transaction(q => post(q, { userId: u.id, amount: balance, kind: 'adjust', refId: crypto.randomUUID() }));
  }
  return { id: u.id, email: '', name: 'T', role: role as 'customer' | 'staff' | 'admin', totpEnabled: role !== 'customer' };
}
export const balanceOf = async (id: string) => (await query<{ balance: number }>('select balance from wallets where user_id=$1', [id]))[0].balance;
// Số dư mọi ví phải bằng tổng các dòng sổ cái.
export const mismatches = () => query('select w.id from wallets w left join ledger_entries l on l.wallet_id=w.id group by w.id having w.balance <> coalesce(sum(l.amount),0)');
// Thư đã xếp hàng gửi tới một địa chỉ (đọc trong Redis của môi trường test).
export async function mailsTo(email: string) {
  const { redis } = await import('@/lib/redis');
  return (await redis().lrange('mail:queue', 0, -1)).map(m => JSON.parse(m) as { to: string; subject: string; text: string }).filter(m => m.to === email);
}
export const emailOf = async (id: string) => (await query<{ email: string }>('select email from users where id=$1', [id]))[0].email;
