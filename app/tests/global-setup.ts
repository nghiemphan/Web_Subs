import { migrate } from '../scripts/migrate.mjs';
import { seed } from '../scripts/seed.mjs';
import pg from 'pg';
import { Redis } from 'ioredis';
export default async function () {
  const url = process.env.TEST_DATABASE_URL || 'postgres://lantoa:lantoa@localhost:5433/lantoa_test';
  if (!/test/.test(url)) throw new Error('TEST_DATABASE_URL phải trỏ tới cơ sở dữ liệu test');
  const c = new pg.Client(url); await c.connect();
  await c.query('drop schema public cascade; create schema public'); await c.end();
  await migrate(url); await seed(url);
  // Redis của test (db 1) chỉ dùng cho test: xóa sạch đệm, hàng đợi thư, bộ đếm của lần chạy trước.
  const r = new Redis(process.env.TEST_REDIS_URL || 'redis://localhost:6379/1');
  await r.flushdb(); await r.quit();
}
