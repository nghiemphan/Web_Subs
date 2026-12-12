// Đổi vai trò cho tài khoản đã đăng ký:
//   npm run create-admin -- email@cua.ban            → quản trị (admin)
//   npm run create-admin -- email@cua.ban staff      → nhân viên
//   npm run create-admin -- email@cua.ban customer   → thu hồi quyền, về khách hàng
import pg from 'pg';
const [email, role = 'admin'] = process.argv.slice(2);
const ROLES = { admin: 'quản trị', staff: 'nhân viên', customer: 'khách hàng' };
if (!email || !ROLES[role]) { console.error('Cách dùng: npm run create-admin -- email [admin|staff|customer]'); process.exit(1); }
const c = new pg.Client(process.env.DATABASE_URL);
await c.connect();
const r = await c.query(`update users set role=$2 where lower(email)=lower($1) returning id`, [email, role]);
if (r.rowCount) await c.query(`insert into audit_logs(actor_id,action,target,before,after) values (null,'user.role.cli',$1,null,$2)`, [email, JSON.stringify({ role })]);
console.log(!r.rowCount ? 'Không có tài khoản này.'
  : role === 'customer' ? 'Đã đưa về khách hàng.'
  : `Đã cấp quyền ${ROLES[role]}. Đăng nhập rồi bật xác thực hai lớp ở trang Tài khoản.`);
await c.end();
