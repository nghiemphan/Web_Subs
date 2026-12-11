// Gửi tin trong hàng đợi 'tg:queue' tới nhóm Telegram của đội vận hành.
// Cần TELEGRAM_BOT_TOKEN (tạo bằng @BotFather) và TELEGRAM_CHAT_ID (mã nhóm hoặc người nhận).
export const ALERT_QUEUE = 'tg:queue';

export function telegramConfig(env = process.env) {
  return env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID ? { token: env.TELEGRAM_BOT_TOKEN, chatId: env.TELEGRAM_CHAT_ID } : null;
}

export async function sendTelegram(cfg, text, fetchFn = fetch) {
  const res = await fetchFn(`https://api.telegram.org/bot${cfg.token}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: cfg.chatId, text, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Telegram ${res.status}`);
}

// Gửi lần lượt; lỗi thì để tin lại đầu hàng đợi và dừng lượt này (thử lại ở lượt sau).
export async function drainAlerts({ redis, cfg, fetchFn = fetch, max = 20 }) {
  let sent = 0;
  for (let i = 0; i < max; i++) {
    const text = await redis.lpop(ALERT_QUEUE);
    if (text === null) break;
    try { await sendTelegram(cfg, text, fetchFn); sent++; }
    catch (e) { await redis.lpush(ALERT_QUEUE, text); throw e; }
  }
  return sent;
}

// Cảnh báo cùng loại chỉ gửi một lần mỗi giờ để không dội tin.
export async function alertOnce(redis, key, text, seconds = 3600) {
  if (await redis.set('alert:' + key, '1', 'EX', seconds, 'NX')) await redis.rpush(ALERT_QUEUE, text);
}

// Kiểm tra sức khỏe hệ thống ở worker; trả về danh sách cảnh báo đã xếp hàng.
export async function healthChecks({ redis, db }) {
  const raised = [];
  const bad = await db.query('select w.id from wallets w left join ledger_entries l on l.wallet_id=w.id group by w.id having w.balance <> coalesce(sum(l.amount),0)');
  if (bad.rowCount) { raised.push('wallet'); await alertOnce(redis, 'wallet', `🚨 ${bad.rowCount} ví lệch sổ cái. Kiểm tra ngay.`); }
  const stuck = await db.query(`select count(*)::int n from bank_transactions where not credited and created_at < now() - interval '30 minutes'`);
  if (stuck.rows[0].n) { raised.push('unmatched'); await alertOnce(redis, 'unmatched', `💸 ${stuck.rows[0].n} giao dịch ngân hàng chờ cộng tay quá 30 phút.`); }
  const dead = await redis.llen('mail:dead');
  if (dead) { raised.push('mail-dead'); await alertOnce(redis, 'mail-dead', `✉️ ${dead} thư gửi lỗi nhiều lần (mail:dead).`); }
  const queued = await redis.llen('mail:queue');
  if (queued > 200) { raised.push('mail-backlog'); await alertOnce(redis, 'mail-backlog', `✉️ ${queued} thư đang chờ gửi. Kiểm tra SMTP.`); }
  const late = await db.query(`select count(*)::int n from orders where status='pending' and created_at < now() - interval '24 hours'`);
  if (late.rows[0].n) { raised.push('pending'); await alertOnce(redis, 'pending', `⏰ ${late.rows[0].n} đơn chờ xác nhận quá 24 giờ.`, 6 * 3600); }
  return raised;
}
