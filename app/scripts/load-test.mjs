// Thử tải đơn giản, không cần cài thêm gì (T17).
// Cách chạy: node scripts/load-test.mjs --url https://staging.ten-mien.vn --seconds 30 --concurrency 50
// Thêm --session <cookie phiên> để thử cả trang cần đăng nhập. Thoát mã 1 nếu p95 vượt --p95 (ms) hoặc lỗi trên 1%.
// Chỉ chạy vào máy của bạn (staging); đừng chạy vào web thật đang có khách hoặc web của người khác.
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]]] : a), []));
const base = (args.url || 'http://localhost:3000').replace(/\/$/, '');
const seconds = Number(args.seconds || 20), concurrency = Number(args.concurrency || 20), p95Limit = Number(args.p95 || 500);
const headers = { 'user-agent': 'lantoa-load-test', ...(args.session ? { cookie: 'session=' + args.session } : {}), ...(args.origin ? { 'x-origin-secret': args.origin } : {}) };

const routes = [
  ['/', 3], ['/bang-gia', 4], ['/bang-gia?nen-tang=tiktok', 2], ['/cong-cu', 1], ['/api/health', 1],
  ...(args.session ? [['/don-hang', 2], ['/tai-khoan', 1]] : []),
];
const bag = routes.flatMap(([p, w]) => Array(w).fill(p));
const stats = new Map(routes.map(([p]) => [p, { times: [], errors: 0, codes: {} }]));

async function worker(until) {
  while (Date.now() < until) {
    const path = bag[Math.floor(Math.random() * bag.length)];
    const s = stats.get(path), t0 = performance.now();
    try {
      const res = await fetch(base + path, { headers, redirect: 'manual', signal: AbortSignal.timeout(10_000) });
      await res.arrayBuffer();
      s.codes[res.status] = (s.codes[res.status] || 0) + 1;
      if (res.status >= 400) s.errors++;
    } catch { s.errors++; s.codes.timeout = (s.codes.timeout || 0) + 1; }
    s.times.push(performance.now() - t0);
  }
}
const pct = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;

console.log(`Thử tải ${base}: ${concurrency} luồng trong ${seconds} giây…`);
const until = Date.now() + seconds * 1000;
await Promise.all(Array.from({ length: concurrency }, () => worker(until)));

let total = 0, errors = 0; const all = [];
const rows = [];
for (const [path, s] of stats) {
  const t = s.times.sort((a, b) => a - b); total += t.length; errors += s.errors; all.push(...t);
  rows.push({ 'Đường dẫn': path, 'Số yêu cầu': t.length, 'p50 ms': Math.round(pct(t, .5)), 'p95 ms': Math.round(pct(t, .95)), 'p99 ms': Math.round(pct(t, .99)), 'Lỗi': s.errors, 'Mã': JSON.stringify(s.codes) });
}
all.sort((a, b) => a - b);
console.table(rows);
const p95 = Math.round(pct(all, .95)), errRate = total ? errors / total : 1;
console.log(`Tổng ${total} yêu cầu, ${(total / seconds).toFixed(1)} yêu cầu/giây, p50 ${Math.round(pct(all, .5))} ms, p95 ${p95} ms, lỗi ${(errRate * 100).toFixed(2)}%.`);
const ok = p95 <= p95Limit && errRate <= 0.01;
console.log(ok ? 'ĐẠT' : `KHÔNG ĐẠT (ngưỡng p95 ${p95Limit} ms, lỗi tối đa 1%)`);
process.exit(ok ? 0 : 1);
