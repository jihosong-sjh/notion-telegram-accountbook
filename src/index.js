/**
 * Notion 가계부 텔레그램 봇 - Cloudflare Worker
 *
 * 텔레그램 웹훅을 받아서 메시지를 파싱하고 Notion에 저장합니다.
 */
import { parseMessage, formatConfirmation } from './parser.js';
import { addEntry } from './notion.js';
import { sendMessage } from './telegram.js';
import { handleCommand } from './commands.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 헬스체크
    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response('OK', { status: 200 });
    }

    // 텔레그램 웹훅 엔드포인트
    if (url.pathname === `/webhook/${env.TELEGRAM_BOT_TOKEN}` && request.method === 'POST') {
      try {
        const update = await request.json();
        await handleUpdate(update, env);
      } catch (err) {
        console.error('Error handling update:', err);
      }
      // 텔레그램에는 항상 200을 반환 (재시도 방지)
      return new Response('OK', { status: 200 });
    }

    return new Response('Not Found', { status: 404 });
  },
};

async function handleUpdate(update, env) {
  const message = update.message;
  if (!message || !message.text) return;

  const chatId = message.chat.id;
  const text = message.text.trim();

  // 허가된 사용자만 허용 (설정된 경우)
  if (env.TELEGRAM_CHAT_ID && String(chatId) !== String(env.TELEGRAM_CHAT_ID)) {
    await sendMessage(env.TELEGRAM_BOT_TOKEN, chatId, '⛔ 권한이 없습니다.');
    return;
  }

  try {
    // 명령어 처리
    if (text.startsWith('/')) {
      const response = await handleCommand(text, env);
      if (response) {
        await sendMessage(env.TELEGRAM_BOT_TOKEN, chatId, response);
        return;
      }
    }

    // 메시지 파싱
    const parsed = parseMessage(text);
    if (!parsed) {
      await sendMessage(
        env.TELEGRAM_BOT_TOKEN,
        chatId,
        '❓ 인식할 수 없는 형식이에요.\n예시: <code>점심 8000</code> 또는 /help',
      );
      return;
    }

    // KST 기준 날짜로 보정
    const now = new Date();
    const kstOffset = 9 * 60 * 60 * 1000;
    const kstDate = new Date(now.getTime() + kstOffset);
    parsed.date = kstDate.toISOString().split('T')[0];

    // Notion에 저장
    await addEntry(env, parsed);

    // 확인 메시지 전송
    const confirmation = formatConfirmation(parsed);
    await sendMessage(env.TELEGRAM_BOT_TOKEN, chatId, confirmation);

  } catch (err) {
    console.error('Error:', err);
    await sendMessage(
      env.TELEGRAM_BOT_TOKEN,
      chatId,
      `❌ 오류가 발생했습니다: ${err.message}`,
    );
  }
}
