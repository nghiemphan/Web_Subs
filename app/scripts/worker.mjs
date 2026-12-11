// Tiến trình nền: gửi thư (mỗi vài giây) và đối soát nội bộ (mỗi 15 phút).
import pg from 'pg';
import { Redis } from 'ioredis';
import { createTransport, drainMail, recoverProcessing, requeueDue } from './mailer.mjs';

const redis = new Redis(process.env.REDIS_URL);
const transport = createTransport();
const from = process.env.MAIL_FROM || 'LanTỏa <no-reply@localhost>';

async function reconcile() {
  const c = new pg.Client(process.env.DATABASE_URL);
  await c.connect();
  try {
    const bad = await c.query('select w.id from wallets w left join ledger_entries l on l.wallet_id=w.id group by w.id having w.balance <> coalesce(sum(l.amount),0)');
    const waiting = await c.query('select count(*)::int n from bank_transactions where not credited');
    if (bad.rowCount) console.error('CẢNH BÁO: ví lệch sổ cái:', bad.rows.map(r => r.id).join(', '));
    console.log(`Đối soát: ${bad.rowCount} ví lệch, ${waiting.rows[0].n} giao dịch chờ xử lý tay.`);
    return { badWallets: bad.rows.map(r => r.id), waiting: waiting.rows[0].n };
  } finally { await c.end(); }
}

async function mailLoop() {
  if (!transport) { console.warn('Chưa đặt SMTP_URL: thư vẫn nằm trong hàng đợi, chưa gửi.'); return; }
  const back = await recoverProcessing(redis);
  if (back) console.log(`Đưa lại ${back} thư bị kẹt vào hàng đợi.`);
  for (;;) {
    try {
      await requeueDue(redis);
      const { sent, failed } = await drainMail({ redis, transport, from });
      if (sent || failed) console.log(`Thư: gửi ${sent}, lỗi ${failed}.`);
    } catch (e) { console.error('Gửi thư:', e); }
    await new Promise(r => setTimeout(r, 5000));
  }
}

async function reconcileLoop() {
  for (;;) {
    await reconcile().catch(e => console.error(e));
    await new Promise(r => setTimeout(r, 15 * 60 * 1000));
  }
}

await Promise.all([mailLoop(), reconcileLoop()]);
