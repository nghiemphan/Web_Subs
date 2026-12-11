import { migrate } from '../scripts/migrate.mjs';
import { seed } from '../scripts/seed.mjs';
import pg from 'pg';
export default async function () {
  const url = process.env.TEST_DATABASE_URL || 'postgres://lantoa:lantoa@localhost:5432/lantoa_test';
  if (!/test/.test(url)) throw new Error('TEST_DATABASE_URL phải trỏ tới cơ sở dữ liệu test');
  const c = new pg.Client(url); await c.connect();
  await c.query('drop schema public cascade; create schema public'); await c.end();
  await migrate(url); await seed(url);
}
