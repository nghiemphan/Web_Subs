import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../db/migrations');

export async function migrate(url) {
  const c = new pg.Client(url);
  await c.connect();
  const applied = [];
  try {
    // Khóa để hai bản ứng dụng khởi động cùng lúc không chạy migration trùng nhau.
    await c.query('select pg_advisory_lock(727001)');
    await c.query('create table if not exists schema_migrations(name text primary key, applied_at timestamptz not null default now())');
    for (const name of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
      if ((await c.query('select 1 from schema_migrations where name=$1', [name])).rowCount) continue;
      await c.query('begin');
      try {
        await c.query(fs.readFileSync(path.join(dir, name), 'utf8'));
        await c.query('insert into schema_migrations(name) values ($1)', [name]);
        await c.query('commit');
      } catch (e) { await c.query('rollback'); throw e; }
      applied.push(name);
    }
  } finally { await c.end(); }
  return applied;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const applied = await migrate(process.env.DATABASE_URL);
  console.log(applied.length ? 'Đã chạy: ' + applied.join(', ') : 'Không có migration mới.');
}
