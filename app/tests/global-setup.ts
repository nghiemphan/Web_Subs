import { migrate } from '../scripts/migrate.mjs';
import { seed } from '../scripts/seed.mjs';
import pg from 'pg';
import { Redis } from 'ioredis';
export default async function () {
  const url = process.env.TEST_DATABASE_URL || 'postgres://lantoa:lantoa@localhost:5432/lantoa_test';
  if (!/test/.test(url)) throw new Error('TEST_DATABASE_URL phải trỏ tới cơ sở dữ liệu test');
  const c = new pg.Client(url); await c.connect();
  await c.query('drop schema public cascade; create schema public'); await c.end();
  await migrate(url); await seed(url);
  // Xóa bảng giá lưu đệm của lần chạy trước, vì mã dịch vụ đã đổi sau khi tạo lại dữ liệu.
  const r = new Redis(process.env.TEST_REDIS_URL || 'redis://localhost:6379/1');
  const keys = await r.keys('cache:*'); if (keys.length) await r.del(...keys); await r.quit();
}
