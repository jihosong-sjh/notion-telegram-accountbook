# 가계부 텔레그램 봇 설정 가이드

## 전체 구조

```
📱 텔레그램 → ⚡ Cloudflare Workers → 📝 Notion DB
```

---

## 1단계: Notion 설정

### 1-1. Integration 생성
1. https://www.notion.so/my-integrations 접속
2. "새 API 통합" 클릭
3. 이름: `가계부봇` (아무 이름이나 OK)
4. 워크스페이스 선택
5. 생성 후 **API Key (시크릿)** 복사해두기

### 1-2. 데이터베이스 생성
Notion에서 새 페이지를 만들고 **데이터베이스(표)** 를 추가합니다.

다음 속성(Property)을 정확한 이름으로 만들어주세요:

| 속성 이름 | 타입 | 비고 |
|-----------|------|------|
| `날짜` | Date | |
| `금액` | Number | 숫자 형식 |
| `카테고리` | Select | 식비, 교통, 쇼핑, 생활, 문화, 의료, 교육, 통신, 주거, 보험, 경조사, 수입, 기타 |
| `유형` | Select | 지출, 수입 |
| `메모` | Text (Rich text) | |

> 기본으로 만들어지는 "이름(Name/제목)" 속성은 그대로 두면 됩니다.

### 1-3. Integration 연결
1. 만든 데이터베이스 페이지에서 우측 상단 `···` 클릭
2. "연결 추가" → 방금 만든 `가계부봇` 선택

### 1-4. 데이터베이스 ID 확인
데이터베이스 페이지 URL에서 추출:
```
https://www.notion.so/워크스페이스/xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx?v=...
                                 ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
                                 이 부분이 Database ID (32자리)
```

---

## 2단계: 텔레그램 봇 생성

1. 텔레그램에서 **@BotFather** 검색하여 대화 시작
2. `/newbot` 입력
3. 봇 이름 입력 (예: `내 가계부`)
4. 봇 username 입력 (예: `my_accountbook_bot`, 반드시 `_bot`으로 끝나야 함)
5. 생성 완료 후 **Bot Token** 복사해두기

### Chat ID 확인
1. 만든 봇에게 아무 메시지나 보내기 (예: "안녕")
2. 브라우저에서 접속: `https://api.telegram.org/bot{봇토큰}/getUpdates`
3. 응답에서 `"chat":{"id":숫자}` 부분의 숫자가 본인 Chat ID

---

## 3단계: Cloudflare Workers 배포

### 3-1. 사전 준비
```bash
# Node.js가 설치되어 있어야 합니다
cd notion-telegram-accountbook
npm install
```

### 3-2. Cloudflare 계정
1. https://dash.cloudflare.com 에서 무료 계정 생성
2. 터미널에서 로그인:
```bash
npx wrangler login
```

### 3-3. 시크릿 설정
```bash
npx wrangler secret put TELEGRAM_BOT_TOKEN
# → 텔레그램 봇 토큰 붙여넣기

npx wrangler secret put NOTION_API_KEY
# → Notion API 키 붙여넣기

npx wrangler secret put NOTION_DATABASE_ID
# → Notion 데이터베이스 ID 붙여넣기

npx wrangler secret put TELEGRAM_CHAT_ID
# → 본인 텔레그램 Chat ID 붙여넣기
```

### 3-4. 배포
```bash
npm run deploy
```

배포 후 나오는 URL을 메모해주세요 (예: `https://notion-telegram-accountbook.사용자.workers.dev`)

### 3-5. 웹훅 연결
```bash
TELEGRAM_BOT_TOKEN=봇토큰 WORKER_URL=https://notion-telegram-accountbook.사용자.workers.dev npm run setup-webhook
```

---

## 4단계: 사용하기

텔레그램에서 봇에게 메시지를 보내면 됩니다!

### 지출 기록
```
점심 김치찌개 8000
택시 15000
커피 4500
마트 35,000
5만 쇼핑 옷
```

### 수입 기록
```
+월급 3000000
수입 알바 150000
```

### 조회 명령어
```
/today    - 오늘 지출
/month    - 이번 달 통계
/month 3  - 3월 통계
/year     - 올해 통계
/recent   - 최근 10건
/help     - 도움말
```

---

## Notion 대시보드 팁

데이터베이스에 다음 뷰를 추가하면 대시보드로 활용할 수 있습니다:

1. **달력 뷰** - 날짜 기준으로 한눈에 보기
2. **보드 뷰** - 카테고리별 그룹핑
3. **차트** - Notion 차트 블록으로 월별 추이 시각화
4. **필터 뷰** - "이번 달 지출만", "식비만" 등 필터 적용
