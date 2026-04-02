/**
 * 텔레그램 웹훅 설정 스크립트
 *
 * 사용법:
 *   TELEGRAM_BOT_TOKEN=xxx WORKER_URL=https://your-worker.workers.dev node scripts/setup-webhook.mjs
 */

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const WORKER_URL = process.env.WORKER_URL;

if (!BOT_TOKEN || !WORKER_URL) {
  console.error('환경변수를 설정해주세요:');
  console.error('  TELEGRAM_BOT_TOKEN=xxx WORKER_URL=https://your-worker.workers.dev node scripts/setup-webhook.mjs');
  process.exit(1);
}

const webhookUrl = `${WORKER_URL}/webhook/${BOT_TOKEN}`;

const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/setWebhook`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ url: webhookUrl }),
});

const result = await response.json();
console.log('웹훅 설정 결과:', JSON.stringify(result, null, 2));

if (result.ok) {
  console.log('✅ 웹훅 설정 완료!');
  console.log(`   URL: ${webhookUrl}`);
} else {
  console.error('❌ 웹훅 설정 실패');
}
