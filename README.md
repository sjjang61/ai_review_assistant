# ReviewGen — AI 동료 평가 피드백 생성 서비스

성과 평가 시즌에 동료 평가를 작성할 때, **직군 · 장점 · 단점 키워드**를 선택하면 Claude AI가 직무 맥락에 맞는 정성스러운 피드백 문구를 자동으로 생성합니다.

---

## 시스템 아키텍처

```
┌─────────────────────────────────────────────────────────┐
│                      사용자 인터페이스                      │
│                                                          │
│   ┌──────────────────┐      ┌──────────────────────┐    │
│   │  Web Frontend    │      │  Chrome Extension     │    │
│   │  React + Vite    │      │  Manifest V3 (React)  │    │
│   │  localhost:5173  │      │  popup / content /    │    │
│   └────────┬─────────┘      │  service_worker       │    │
│            │                └──────────┬────────────┘    │
└────────────┼─────────────────────────┼─────────────────┘
             │  HTTP REST (JSON)        │ HTTP REST (JSON)
             ▼                          ▼
┌─────────────────────────────────────────────────────────┐
│                   Backend — FastAPI                      │
│                   localhost:8000                         │
│                                                          │
│  ┌────────────────┐   ┌──────────────────────────────┐  │
│  │  /api/feedback │   │  ai_service.py               │  │
│  │  /keywords     │──▶│  build_user_prompt()         │  │
│  │  /generate     │   │  _call_api() + asyncio.      │  │
│  └────────────────┘   │  to_thread()                 │  │
│                        └──────────────┬───────────────┘  │
└───────────────────────────────────────┼─────────────────┘
                                        │ Anthropic SDK
                                        ▼
                           ┌────────────────────────┐
                           │   Claude API           │
                           │   claude-sonnet-4-6    │
                           │   (Anthropic Cloud)    │
                           └────────────────────────┘
```

### 컴포넌트별 역할

| 컴포넌트 | 기술 스택 | 역할 |
|---|---|---|
| **Backend** | FastAPI, Python 3.12, UV | REST API 서버, Claude API 연동, 프롬프트 엔지니어링 |
| **Frontend** | React 18, Vite, TypeScript | 웹 UI, 직군/키워드 선택, 피드백 결과 표시 |
| **Extension** | Chrome MV3, React, Vite | 브라우저 팝업 UI, service worker로 CORS 우회 API 호출 |
| **AI** | Anthropic Claude API | 직군 맥락 기반 피드백 문단 생성 (JSON 출력) |

### 핵심 데이터 흐름

```
사용자 입력
  (이름 · 직군 · 직책 · 관계 · 톤)
        ↓
  장점 / 단점 키워드 멀티 선택
        ↓
  POST /api/feedback/generate
        ↓
  build_user_prompt()
  — JOB_CATEGORY_CONTEXT 주입 (직군별 업무 맥락)
  — 선택 키워드 삽입
        ↓
  Claude API 호출 (claude-sonnet-4-6)
        ↓
  JSON 응답 파싱
  { strengths_content, weaknesses_content, summary }
        ↓
  FeedbackResponse 반환 → UI 표시 · 클립보드 복사
```

### 직군 지원 목록 (10종)

`개발/엔지니어링` · `디자인` · `기획/PM` · `마케팅` · `영업/세일즈` · `인사/HR` · `재무/회계` · `데이터/분석` · `운영/CS` · `기타`

직군 선택 시 해당 직무에 특화된 업무 용어와 상황이 Claude 프롬프트에 자동 주입됩니다.

---

## 프로젝트 구조

```
ai_review_assistant/
├── .env                       # 환경변수 (API 키, 서버 설정)
├── .env.example               # 환경변수 템플릿
├── pyproject.toml             # UV 의존성 관리 (루트)
├── uv.lock                    # UV lockfile
│
├── backend/                   # FastAPI 서버
│   ├── main.py                # 앱 진입점, CORS 미들웨어
│   ├── core/
│   │   └── config.py          # pydantic-settings 환경변수 로드
│   ├── models/
│   │   └── schemas.py         # Pydantic 모델, JobCategory enum
│   ├── routers/
│   │   └── feedback.py        # /keywords, /generate 엔드포인트
│   └── services/
│       └── ai_service.py      # Claude API 호출, 프롬프트 빌드
│
├── frontend/                  # React + Vite SPA
│   ├── src/
│   │   ├── api/feedbackApi.ts # API 클라이언트, 타입 정의
│   │   ├── hooks/useFeedback.ts
│   │   ├── components/
│   │   │   ├── KeywordSelector.tsx
│   │   │   └── FeedbackResult.tsx
│   │   ├── pages/ReviewPage.tsx
│   │   └── index.css          # 다크 테마 스타일
│   └── package.json
│
└── extension/                 # Chrome Extension (Manifest V3)
    ├── manifest.json
    ├── popup/
    │   ├── popup.tsx          # 3단계 UI (정보 → 키워드 → 결과)
    │   └── popup.css
    ├── background/
    │   └── service_worker.ts  # API 중계 (CORS 우회)
    ├── content/
    │   └── content.ts         # 페이지 감지용 content script
    ├── utils/api.ts            # 확장용 API 유틸
    └── package.json
```

---

## 개발 환경 요구사항

| 항목 | 버전 |
|---|---|
| Python | 3.11 이상 |
| Node.js | 18 이상 |
| UV | 최신 버전 |
| Chrome | 88 이상 (MV3 지원) |
| Anthropic API Key | 필수 |

### UV 설치 (없는 경우)

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

---

## 환경변수 설정

루트의 `.env.example`을 복사해 `.env`를 만들고 API 키를 입력합니다.

```bash
cp .env.example .env
```

`.env` 주요 항목:

```dotenv
# 필수
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxxxxxxxxxxx

# 선택 (기본값 사용 가능)
ANTHROPIC_MODEL=claude-sonnet-4-6
BACKEND_HOST=0.0.0.0
BACKEND_PORT=8000
CORS_ORIGINS=http://localhost:5173,chrome-extension://*
```

---

## 실행 방법

### 1. Backend

```bash
# 루트 디렉토리에서 실행

# 의존성 설치
uv sync

# 개발 서버 실행 (hot-reload)
uv run uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

서버가 정상 기동되면:
- API 서버: `http://localhost:8000`
- Swagger UI: `http://localhost:8000/docs`
- 헬스 체크: `http://localhost:8000/health`

### 2. Frontend

```bash
cd frontend

# 의존성 설치
npm install

# 개발 서버 실행
npm run dev
# → http://localhost:5173

# 프로덕션 빌드
npm run build
```

### 3. Chrome Extension

```bash
cd extension

# 의존성 설치
npm install

# 프로덕션 빌드
npm run build
# → extension/dist/ 생성

# 개발 중 변경 감지 빌드
npm run dev
```

**Chrome에 로드하는 방법:**

1. Chrome 주소창에 `chrome://extensions` 입력
2. 우측 상단 **개발자 모드** 토글 ON
3. **압축 해제된 확장 프로그램 로드** 클릭
4. `extension/dist/` 폴더 선택

---

## API 명세

### `GET /api/feedback/keywords`

장점 / 단점 키워드 목록을 반환합니다.

**Response**
```json
{
  "strengths": [
    { "id": "s1", "label": "커뮤니케이션 능력", "type": "strength" }
  ],
  "weaknesses": [
    { "id": "w1", "label": "의사소통 부족", "type": "weakness" }
  ]
}
```

### `POST /api/feedback/generate`

AI 피드백을 생성합니다.

**Request Body**
```json
{
  "reviewee_name": "홍길동",
  "reviewee_role": "백엔드 개발자",
  "job_category": "development",
  "relationship": "같은 팀 동료",
  "strength_keywords": ["커뮤니케이션 능력", "문제 해결력"],
  "weakness_keywords": ["시간 관리"],
  "context": "Q3 신규 기능 개발 프로젝트 협업",
  "tone": "professional"
}
```

`job_category` 허용 값: `development` · `design` · `planning` · `marketing` · `sales` · `hr` · `finance` · `data` · `operations` · `other`

`tone` 허용 값: `professional` · `warm` · `constructive`

**Response**
```json
{
  "reviewee_name": "홍길동",
  "strengths": {
    "title": "장점",
    "keywords": ["커뮤니케이션 능력", "문제 해결력"],
    "content": "홍길동 님은 코드 리뷰와 기술 논의 자리에서..."
  },
  "weaknesses": {
    "title": "개선점",
    "keywords": ["시간 관리"],
    "content": "스프린트 후반부에 일정 조율 측면에서..."
  },
  "summary": "뛰어난 문제 해결력과 협업 능력을 갖춘 신뢰할 수 있는 동료",
  "generated_at": "2026-03-24T10:00:00"
}
```

---

## 트러블슈팅

### Backend 기동 실패 — `cors_origins` 파싱 오류

`.env`의 `CORS_ORIGINS`는 쉼표 구분 문자열로 입력해야 합니다. JSON 배열 형식(`["..."]`)은 사용하지 않습니다.

```dotenv
# 올바름
CORS_ORIGINS=http://localhost:5173,chrome-extension://*

# 잘못됨
CORS_ORIGINS=["http://localhost:5173"]
```

### Claude API 500 오류

서버 로그에서 실제 원인을 확인합니다:

```bash
uv run uvicorn backend.main:app --reload
# 콘솔에서 ERROR 라인 확인
```

주요 원인:
- `ANTHROPIC_API_KEY` 미설정 또는 잘못된 값
- `ANTHROPIC_MODEL` 유효하지 않은 모델 ID (현재 유효: `claude-sonnet-4-6`)
- Claude API 응답이 JSON 형식이 아닌 경우 (재시도 권장)

### Extension 팝업이 API에 연결되지 않을 때

Backend가 `http://localhost:8000`에서 실행 중인지 확인하고, `extension/dist/`에 빌드된 파일이 최신인지 확인합니다.

```bash
# Extension 재빌드
cd extension && npm run build && cp icons/* dist/icons
# Chrome 확장 페이지에서 새로고침 버튼 클릭
```
