// Tiến trình nền: gửi thư và tin Telegram (mỗi vài giây), kiểm tra sức khỏe hệ thống (mỗi 5 phút).
import pg from 'pg';
import { Redis } from 'ioredis';
import { createTransport, drainMail, recoverProcessing, requeueDue } from './mailer.mjs';
import { drainAlerts, healthChecks, telegramConfig } from './telegram.mjs';

const redis = new Redis(process.env.REDIS_URL);
const transport = createTransport();
const from = process.env.MAIL_FROM || 'LanTỏa <no-reply@localhost>';
const tg = telegramConfig();
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function check() {
  const db = new pg.Client(process.env.DATABASE_URL);
  await db.connect();
  try {
    const raised = await healthChecks({ redis, db });
    console.log(`Kiểm tra: ${raised.length ? 'có cảnh báo ' + raised.join(', ') : 'ổn'}.`);
  } finally { await db.end(); }
}

async function sendLoop() {
  if (!transport) console.warn('Chưa đặt SMTP_URL: thư vẫn nằm trong hàng đợi, chưa gửi.');
  if (!tg) console.warn('Chưa đặt TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID: tin báo vẫn nằm trong hàng đợi.');
  if (transport) { const back = await recoverProcessing(redis); if (back) console.log(`Đưa lại ${back} thư bị kẹt vào hàng đợi.`); }
  for (;;) {
    if (transport) try {
      await requeueDue(redis);
      const { sent, failed } = await drainMail({ redis, transport, from });
      if (sent || failed) console.log(`Thư: gửi ${sent}, lỗi ${failed}.`);
    } catch (e) { console.error('Gửi thư:', e); }
    if (tg) try { const n = await drainAlerts({ redis, cfg: tg }); if (n) console.log(`Telegram: gửi ${n} tin.`); }
    catch (e) { console.error('Telegram:', e.message); }
    await sleep(5000);
  }
}

async function checkLoop() {
  for (;;) { await check().catch(e => console.error('Kiểm tra:', e)); await sleep(5 * 60 * 1000); }
}

await Promise.all([sendLoop(), checkLoop()]);
