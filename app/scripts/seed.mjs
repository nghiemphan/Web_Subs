import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import pg from 'pg';

// Nạp danh mục mẫu. Chạy lại không ghi đè giá đã sửa.
export async function seed(url) {
  const { platforms, services } = JSON.parse(fs.readFileSync(new URL('../db/catalog.json', import.meta.url), 'utf8'));
  const c = new pg.Client(url);
  await c.connect();
  try {
    for (const [i, [slug, name]] of platforms.entries())
      await c.query('insert into platforms(slug,name,sort_order) values ($1,$2,$3) on conflict (slug) do nothing', [slug, name, i]);
    for (const [i, s] of services.entries())
      await c.query(`insert into services(slug,platform_id,name,description,kind,fee_percent,min_fee,min_budget,unit_price,unit_name,sort_order)
        select $1,id,$3,$4,$5,$6,$7,$8,$9,$10,$11 from platforms where slug=$2 on conflict (slug) do nothing`,
        [s.id, s.p, s.name, s.desc, s.kind, s.fee ?? null, s.minFee ?? null, s.kind === 'ads' ? s.min : null, s.price ?? null, s.per ?? null, i]);
  } finally { await c.end(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await seed(process.env.DATABASE_URL);
  console.log('Đã nạp danh mục mẫu.');
}
