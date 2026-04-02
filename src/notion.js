/**
 * Notion API 연동 모듈
 * - 가계부 데이터 저장
 * - 월별/연별 통계 조회
 */

const NOTION_API_URL = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

function getHeaders(apiKey) {
  return {
    'Authorization': `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'Notion-Version': NOTION_VERSION,
  };
}

/**
 * 가계부 항목을 Notion 데이터베이스에 추가
 */
export async function addEntry(env, data) {
  const { amount, category, memo, type, date } = data;

  const response = await fetch(`${NOTION_API_URL}/pages`, {
    method: 'POST',
    headers: getHeaders(env.NOTION_API_KEY),
    body: JSON.stringify({
      parent: { database_id: env.NOTION_DATABASE_ID },
      properties: {
        '날짜': {
          date: { start: date },
        },
        '금액': {
          number: amount,
        },
        '카테고리': {
          select: { name: category },
        },
        '유형': {
          select: { name: type },
        },
        '메모': {
          rich_text: [{ text: { content: memo || '' } }],
        },
      },
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Notion API error: ${response.status} - ${error}`);
  }

  return response.json();
}

/**
 * 특정 기간의 가계부 데이터 조회
 */
async function queryEntries(env, startDate, endDate) {
  const response = await fetch(`${NOTION_API_URL}/databases/${env.NOTION_DATABASE_ID}/query`, {
    method: 'POST',
    headers: getHeaders(env.NOTION_API_KEY),
    body: JSON.stringify({
      filter: {
        and: [
          { property: '날짜', date: { on_or_after: startDate } },
          { property: '날짜', date: { on_or_before: endDate } },
        ],
      },
      sorts: [{ property: '날짜', direction: 'ascending' }],
      page_size: 100,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Notion query error: ${response.status} - ${error}`);
  }

  const result = await response.json();
  return result.results.map(page => ({
    date: page.properties['날짜']?.date?.start || '',
    amount: page.properties['금액']?.number || 0,
    category: page.properties['카테고리']?.select?.name || '기타',
    type: page.properties['유형']?.select?.name || '지출',
    memo: page.properties['메모']?.rich_text?.[0]?.plain_text || '',
  }));
}

/**
 * 월별 통계
 */
export async function getMonthlyStats(env, year, month) {
  const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const endDate = `${year}-${String(month).padStart(2, '0')}-${lastDay}`;

  const entries = await queryEntries(env, startDate, endDate);

  const expenses = entries.filter(e => e.type === '지출');
  const incomes = entries.filter(e => e.type === '수입');

  const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalIncome = incomes.reduce((sum, e) => sum + e.amount, 0);

  // 카테고리별 합계
  const byCategory = {};
  for (const e of expenses) {
    byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
  }

  // 카테고리별 정렬 (금액 내림차순)
  const sorted = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);

  return { year, month, totalExpense, totalIncome, byCategory: sorted, entryCount: entries.length };
}

/**
 * 연별 통계
 */
export async function getYearlyStats(env, year) {
  const startDate = `${year}-01-01`;
  const endDate = `${year}-12-31`;

  const entries = await queryEntries(env, startDate, endDate);

  const expenses = entries.filter(e => e.type === '지출');
  const incomes = entries.filter(e => e.type === '수입');

  const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalIncome = incomes.reduce((sum, e) => sum + e.amount, 0);

  // 월별 합계
  const byMonth = {};
  for (const e of expenses) {
    const m = parseInt(e.date.split('-')[1], 10);
    byMonth[m] = (byMonth[m] || 0) + e.amount;
  }

  // 카테고리별 합계
  const byCategory = {};
  for (const e of expenses) {
    byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
  }

  const sortedCategory = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);

  return { year, totalExpense, totalIncome, byMonth, byCategory: sortedCategory, entryCount: entries.length };
}

/**
 * 최근 N개 내역 조회
 */
export async function getRecentEntries(env, count = 10) {
  const response = await fetch(`${NOTION_API_URL}/databases/${env.NOTION_DATABASE_ID}/query`, {
    method: 'POST',
    headers: getHeaders(env.NOTION_API_KEY),
    body: JSON.stringify({
      sorts: [{ property: '날짜', direction: 'descending' }],
      page_size: count,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Notion query error: ${response.status} - ${error}`);
  }

  const result = await response.json();
  return result.results.map(page => ({
    date: page.properties['날짜']?.date?.start || '',
    amount: page.properties['금액']?.number || 0,
    category: page.properties['카테고리']?.select?.name || '기타',
    type: page.properties['유형']?.select?.name || '지출',
    memo: page.properties['메모']?.rich_text?.[0]?.plain_text || '',
  }));
}

/**
 * 오늘 통계
 */
export async function getTodayStats(env) {
  // KST 기준 오늘 날짜
  const now = new Date();
  const kstOffset = 9 * 60 * 60 * 1000;
  const kstDate = new Date(now.getTime() + kstOffset);
  const today = kstDate.toISOString().split('T')[0];

  const entries = await queryEntries(env, today, today);

  const expenses = entries.filter(e => e.type === '지출');
  const totalExpense = expenses.reduce((sum, e) => sum + e.amount, 0);

  return { date: today, totalExpense, entries: expenses };
}
