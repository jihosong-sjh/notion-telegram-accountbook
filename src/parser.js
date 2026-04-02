// 카테고리 키워드 매핑
const CATEGORY_KEYWORDS = {
  '식비': ['식비', '밥', '점심', '저녁', '아침', '식사', '배달', '외식', '치킨', '피자', '햄버거', '커피', '카페', '음료', '술', '맥주', '소주', '회식', '브런치', '야식', '분식', '라면', '국밥', '김밥', '떡볶이', '삼겹살', '고기', '초밥', '스시', '파스타', '빵', '디저트', '간식', '과자', '아이스크림'],
  '교통': ['교통', '버스', '지하철', '택시', '기차', 'ktx', 'SRT', '주유', '기름', '주차', '톨게이트', '고속도로', '교통카드', '티머니', '카카오택시', '대리', '대리운전'],
  '쇼핑': ['쇼핑', '옷', '신발', '가방', '악세사리', '화장품', '의류', '쿠팡', '네이버', '온라인', '인터넷쇼핑'],
  '생활': ['생활', '마트', '편의점', '세탁', '미용', '이발', '헤어', '네일', '생활용품', '다이소', '세제', '휴지'],
  '문화': ['문화', '영화', '넷플릭스', '유튜브', '구독', '책', '도서', '공연', '콘서트', '전시', '게임', '헬스', '운동', '피트니스', '수영', 'OTT'],
  '의료': ['의료', '병원', '약국', '약', '치과', '안과', '피부과', '한의원', '건강', '검진'],
  '교육': ['교육', '학원', '강의', '수업', '책', '인강', '온라인강의', '시험', '자격증'],
  '통신': ['통신', '폰', '핸드폰', '인터넷', '와이파이', '데이터', '요금'],
  '주거': ['주거', '월세', '관리비', '전기', '가스', '수도', '공과금', '아파트', '집'],
  '보험': ['보험', '실비', '자동차보험', '생명보험'],
  '경조사': ['경조사', '축의금', '부의금', '선물', '생일', '결혼'],
  '기타': ['기타'],
};

// 수입 관련 키워드
const INCOME_KEYWORDS = ['월급', '급여', '수입', '입금', '보너스', '상여', '용돈', '환급', '이자', '배당', '알바', '부수입', '프리랜서', '정산'];

/**
 * 텔레그램 메시지를 파싱하여 가계부 데이터를 추출
 * 지원 형식:
 *   "점심 김치찌개 8000"
 *   "8000 식비 점심"
 *   "교통 1400"
 *   "택시 15000"
 *   "+월급 3000000" 또는 "수입 월급 3000000"
 */
export function parseMessage(text) {
  if (!text || typeof text !== 'string') return null;

  const trimmed = text.trim();

  // 명령어는 파싱하지 않음
  if (trimmed.startsWith('/')) return null;

  // 수입 여부 판별
  const isIncome = trimmed.startsWith('+') || INCOME_KEYWORDS.some(k => trimmed.includes(k));

  // + 기호 제거
  const cleaned = trimmed.replace(/^\+\s*/, '');

  // 금액 추출 (숫자 + 선택적 만/천 단위)
  const amountMatch = cleaned.match(/(\d{1,3}(?:,\d{3})*|\d+)\s*(만|천)?(?:\s*원)?/);
  if (!amountMatch) return null;

  let amount = parseInt(amountMatch[1].replace(/,/g, ''), 10);
  if (amountMatch[2] === '만') amount *= 10000;
  if (amountMatch[2] === '천') amount *= 1000;

  // 금액 부분을 제거한 나머지 텍스트
  const textWithoutAmount = cleaned.replace(amountMatch[0], '').trim();
  const words = textWithoutAmount.split(/\s+/).filter(w => w.length > 0);

  // 카테고리 판별
  let category = null;
  let memoWords = [];

  for (const word of words) {
    if (!category) {
      const found = detectCategory(word);
      if (found) {
        category = found;
        // 카테고리 키워드 자체가 메모가 되기도 함
        if (!Object.keys(CATEGORY_KEYWORDS).includes(word)) {
          memoWords.push(word);
        }
        continue;
      }
    }
    memoWords.push(word);
  }

  // 카테고리를 찾지 못했으면 전체 텍스트에서 재시도
  if (!category) {
    category = detectCategory(trimmed) || (isIncome ? '수입' : '기타');
  }

  // 수입이면 카테고리를 수입으로
  if (isIncome) category = '수입';

  const memo = memoWords.join(' ') || '';

  return {
    amount,
    category,
    memo,
    type: isIncome ? '수입' : '지출',
    date: new Date().toISOString().split('T')[0], // YYYY-MM-DD (KST는 Worker에서 처리)
  };
}

function detectCategory(text) {
  const lower = text.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some(k => lower.includes(k))) {
      return category;
    }
  }
  return null;
}

/**
 * 파싱 결과를 사람이 읽을 수 있는 확인 메시지로 변환
 */
export function formatConfirmation(data) {
  const emoji = data.type === '수입' ? '💰' : '💸';
  const lines = [
    `${emoji} ${data.type} 기록 완료!`,
    ``,
    `📅 날짜: ${data.date}`,
    `💵 금액: ${data.amount.toLocaleString()}원`,
    `📂 분류: ${data.category}`,
  ];
  if (data.memo) {
    lines.push(`📝 메모: ${data.memo}`);
  }
  return lines.join('\n');
}
