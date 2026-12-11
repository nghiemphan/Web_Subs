// Tiến trình nền: đối soát nội bộ mỗi 15 phút. Gửi email thật sẽ thêm ở T15.
import pg from 'pg';

async function reconcile() {
  const c = new pg.Client(process.env.DATABASE_URL);
  await c.connect();
  try {
    const bad = await c.query('select w.id from wallets w left join ledger_entries l on l.wallet_id=w.id group by w.id having w.balance <> coalesce(sum(l.amount),0)');
    const waiting = await c.query('select count(*)::int n from bank_transactions where not credited');
    if (bad.rowCount) console.error('CẢNH BÁO: ví lệch sổ cái:', bad.rows.map(r => r.id).join(', '));
    console.log(`Đối soát: ${bad.rowCount} ví lệch, ${waiting.rows[0].n} giao dịch chờ xử lý tay.`);
  } finally { await c.end(); }
}
for (;;) {
  await reconcile().catch(e => console.error(e));
  await new Promise(r => setTimeout(r, 15 * 60 * 1000));
}
