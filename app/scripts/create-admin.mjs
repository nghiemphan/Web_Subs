// Cấp quyền quản trị cho tài khoản đã đăng ký: npm run create-admin -- email@cua.ban
import pg from 'pg';
const email = process.argv[2];
if (!email) { console.error('Thiếu email.'); process.exit(1); }
const c = new pg.Client(process.env.DATABASE_URL);
await c.connect();
const r = await c.query(`update users set role='admin' where lower(email)=lower($1) returning email`, [email]);
console.log(r.rowCount ? 'Đã cấp quyền quản trị. Đăng nhập rồi bật xác thực hai lớp ở trang Tài khoản.' : 'Không có tài khoản này.');
await c.end();
