/**
 * 텔레그램 명령어 처리
 */
import { getMonthlyStats, getYearlyStats, getRecentEntries, getTodayStats } from './notion.js';

/**
 * 월별 통계 포맷
 */
function formatMonthlyStats(stats) {
  const lines = [
    `📊 <b>${stats.year}년 ${stats.month}월 통계</b>`,
    ``,
    `💸 총 지출: ${stats.totalExpense.toLocaleString()}원`,
    `💰 총 수입: ${stats.totalIncome.toLocaleString()}원`,
    `📈 순수익: ${(stats.totalIncome - stats.totalExpense).toLocaleString()}원`,
    `📝 총 ${stats.entryCount}건`,
    ``,
    `<b>카테고리별 지출:</b>`,
  ];

  for (const [cat, amount] of stats.byCategory) {
    const pct = stats.totalExpense > 0 ? Math.round(amount / stats.totalExpense * 100) : 0;
    lines.push(`  ${cat}: ${amount.toLocaleString()}원 (${pct}%)`);
  }

  return lines.join('\n');
}

/**
 * 연별 통계 포맷
 */
function formatYearlyStats(stats) {
  const lines = [
    `📊 <b>${stats.year}년 연간 통계</b>`,
    ``,
    `💸 총 지출: ${stats.totalExpense.toLocaleString()}원`,
    `💰 총 수입: ${stats.totalIncome.toLocaleString()}원`,
    `📈 순수익: ${(stats.totalIncome - stats.totalExpense).toLocaleString()}원`,
    `📝 총 ${stats.entryCount}건`,
    ``,
    `<b>월별 지출:</b>`,
  ];

  for (let m = 1; m <= 12; m++) {
    const amount = stats.byMonth[m] || 0;
    if (amount > 0) {
      lines.push(`  ${m}월: ${amount.toLocaleString()}원`);
    }
  }

  lines.push('');
  lines.push('<b>카테고리별 지출:</b>');
  for (const [cat, amount] of stats.byCategory) {
    const pct = stats.totalExpense > 0 ? Math.round(amount / stats.totalExpense * 100) : 0;
    lines.push(`  ${cat}: ${amount.toLocaleString()}원 (${pct}%)`);
  }

  return lines.join('\n');
}

/**
 * 최근 내역 포맷
 */
function formatRecentEntries(entries) {
  if (entries.length === 0) return '📭 기록된 내역이 없습니다.';

  const lines = [`📋 <b>최근 ${entries.length}건</b>`, ''];
  for (const e of entries) {
    const emoji = e.type === '수입' ? '💰' : '💸';
    const memo = e.memo ? ` - ${e.memo}` : '';
    lines.push(`${emoji} ${e.date} | ${e.category} | ${e.amount.toLocaleString()}원${memo}`);
  }
  return lines.join('\n');
}

/**
 * 오늘 통계 포맷
 */
function formatTodayStats(stats) {
  const lines = [
    `📅 <b>${stats.date} 오늘 지출</b>`,
    ``,
    `💸 총 지출: ${stats.totalExpense.toLocaleString()}원`,
    `📝 ${stats.entries.length}건`,
  ];

  if (stats.entries.length > 0) {
    lines.push('');
    for (const e of stats.entries) {
      const memo = e.memo ? ` - ${e.memo}` : '';
      lines.push(`  ${e.category} | ${e.amount.toLocaleString()}원${memo}`);
    }
  }

  return lines.join('\n');
}

/**
 * 도움말
 */
function getHelpText() {
  return [
    '📖 <b>가계부 봇 사용법</b>',
    '',
    '<b>💰 지출 기록:</b>',
    '  <code>점심 김치찌개 8000</code>',
    '  <code>택시 15000</code>',
    '  <code>커피 4500</code>',
    '  <code>8000 식비 점심</code>',
    '  <code>마트 35,000</code>',
    '  <code>교통 1400</code>',
    '  <code>5만 쇼핑 옷</code>',
    '',
    '<b>💰 수입 기록:</b>',
    '  <code>+월급 3000000</code>',
    '  <code>수입 알바 150000</code>',
    '',
    '<b>📊 조회 명령어:</b>',
    '  /today - 오늘 지출',
    '  /month - 이번 달 통계',
    '  /month 3 - 3월 통계',
    '  /year - 올해 통계',
    '  /year 2025 - 2025년 통계',
    '  /recent - 최근 10건',
    '  /help - 도움말',
  ].join('\n');
}

/**
 * 명령어 라우터
 */
export async function handleCommand(text, env) {
  const parts = text.split(/\s+/);
  const cmd = parts[0].toLowerCase();

  // KST 기준 현재 시간
  const now = new Date();
  const kstOffset = 9 * 60 * 60 * 1000;
  const kstDate = new Date(now.getTime() + kstOffset);
  const currentYear = kstDate.getFullYear();
  const currentMonth = kstDate.getMonth() + 1;

  switch (cmd) {
    case '/start':
      return '👋 가계부 봇에 오신 걸 환영합니다!\n\n' + getHelpText();

    case '/help':
      return getHelpText();

    case '/today': {
      const stats = await getTodayStats(env);
      return formatTodayStats(stats);
    }

    case '/month': {
      const month = parts[1] ? parseInt(parts[1], 10) : currentMonth;
      const year = parts[2] ? parseInt(parts[2], 10) : currentYear;
      const stats = await getMonthlyStats(env, year, month);
      return formatMonthlyStats(stats);
    }

    case '/year': {
      const year = parts[1] ? parseInt(parts[1], 10) : currentYear;
      const stats = await getYearlyStats(env, year);
      return formatYearlyStats(stats);
    }

    case '/recent': {
      const count = parts[1] ? Math.min(parseInt(parts[1], 10), 20) : 10;
      const entries = await getRecentEntries(env, count);
      return formatRecentEntries(entries);
    }

    default:
      return null; // 알 수 없는 명령어
  }
}
