// Tạm dùng đến khi có trang cài đặt (T21): npm run set-payment -- Vietcombank 0123456789 "TEN CHU TK"
import pg from 'pg';
const [bank, number, name] = process.argv.slice(2);
if (!name) { console.error('Cần: ngân hàng, số tài khoản, tên chủ tài khoản.'); process.exit(1); }
const c = new pg.Client(process.env.DATABASE_URL);
await c.connect();
await c.query('begin');
await c.query('update payment_accounts set active=false where active');
await c.query('insert into payment_accounts(bank,account_number,account_name,active) values ($1,$2,$3,true)', [bank, number, name]);
await c.query('commit');
console.log('Đã đặt tài khoản nhận tiền:', bank, number, name);
await c.end();
