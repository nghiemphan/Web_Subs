import type { Tx } from './db';
import { UserError } from './errors';

// Cách duy nhất để đổi số dư: khóa dòng ví, ghi số dư mới và một dòng sổ cái trong cùng giao dịch.
export async function post(q: Tx, e: { userId: string; amount: number; kind: 'topup' | 'order' | 'refund' | 'adjust'; refId: string; note?: string }) {
  const [w] = await q<{ id: string; balance: number }>('select id, balance from wallets where user_id=$1 for update', [e.userId]);
  if (!w) throw new UserError('Không tìm thấy ví.', 404);
  const after = w.balance + e.amount;
  if (after < 0) throw new UserError('Số dư không đủ. Hãy nạp thêm tiền.', 402);
  await q('update wallets set balance=$2 where id=$1', [w.id, after]);
  await q('insert into ledger_entries(wallet_id,amount,balance_after,kind,ref_id,note) values ($1,$2,$3,$4,$5,$6)', [w.id, e.amount, after, e.kind, e.refId, e.note ?? null]);
  return after;
}
