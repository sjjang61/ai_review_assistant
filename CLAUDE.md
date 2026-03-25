# CLAUDE.md — AI 동료 평가 피드백 생성 서비스

> 이 파일은 Claude Code 구현의 단일 진실 소스(Single Source of Truth)입니다.
> 모든 구현은 이 문서의 명세를 기반으로 합니다.

---

## 1. 프로젝트 개요

### 서비스명
**PeerFlow** — AI 기반 동료 성과 평가 피드백 자동 생성 서비스

### 목적
성과 평가 시즌에 동료 평가를 작성할 때, 장점/단점 키워드를 선택하면 AI가 사례 기반의 정성스러운 피드백 문구를 자동으로 생성해 평가 작성 시간을 획기적으로 단축한다.

### 핵심 흐름
```
사용자가 평가 대상자 선택
    → 장점/단점 키워드 선택 (멀티 선택)
    → [AI 피드백 생성] 버튼 클릭
    → Chrome Extension or Web UI가 API 호출
    → Claude API가 키워드 기반 피드백 문장 생성
    → 사용자가 편집 후 복사/제출
```

---

## 2. 디렉토리 구조

```
peerflow/
├── CLAUDE.md                  ← 이 파일 (구현 명세)
├── .env                       ← 전체 공유 환경변수 (루트)
├── pyproject.toml             ← UV 공유 설정 (루트)
├── uv.lock                    ← UV lockfile (루트)
│
├── backend/                   ← FastAPI 서버
│   ├── main.py
│   ├── routers/
│   │   └── feedback.py
│   ├── services/
│   │   └── ai_service.py
│   ├── models/
│   │   └── schemas.py
│   └── core/
│       └── config.py
│
├── frontend/                  ← React + Vite SPA
│   ├── package.json
│   ├── vite.config.ts
│   ├── src/
│   │   ├── App.tsx
│   │   ├── pages/
│   │   │   └── ReviewPage.tsx
│   │   ├── components/
│   │   │   ├── KeywordSelector.tsx
│   │   │   ├── FeedbackResult.tsx
│   │   │   └── RevieweeCard.tsx
│   │   ├── hooks/
│   │   │   └── useFeedback.ts
│   │   └── api/
│   │       └── feedbackApi.ts
│   └── public/
│
└── extension/                 ← Chrome Extension (Manifest V3)
    ├── manifest.json
    ├── popup/
    │   ├── popup.html
    │   ├── popup.tsx
    │   └── popup.css
    ├── content/
    │   └── content.ts
    ├── background/
    │   └── service_worker.ts
    └── utils/
        └── api.ts
```

---

## 3. 공유 환경 설정 (루트)

### `.env` (루트 디렉토리)
```dotenv
# ── Anthropic ──────────────────────────────────────────────
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxxxxxxxxxxxxxx
ANTHROPIC_MODEL=claude-sonnet-4-20250514

# ── Backend ────────────────────────────────────────────────
BACKEND_HOST=0.0.0.0
BACKEND_PORT=8000
BACKEND_RELOAD=true

# ── CORS ───────────────────────────────────────────────────
CORS_ORIGINS=http://localhost:5173,chrome-extension://*

# ── Extension ──────────────────────────────────────────────
EXTENSION_API_BASE_URL=http://localhost:8000
```

### `pyproject.toml` (루트 디렉토리, UV 공유 설정)
```toml
[project]
name = "peerflow"
version = "0.1.0"
description = "AI 동료 평가 피드백 생성 서비스"
requires-python = ">=3.11"

dependencies = [
    "fastapi>=0.115.0",
    "uvicorn[standard]>=0.30.0",
    "anthropic>=0.40.0",
    "pydantic>=2.9.0",
    "pydantic-settings>=2.6.0",
    "python-dotenv>=1.0.0",
    "httpx>=0.27.0",
]

[tool.uv]
dev-dependencies = [
    "pytest>=8.0.0",
    "pytest-asyncio>=0.23.0",
    "httpx>=0.27.0",
]

[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"
```

> **UV 실행 방법**
> ```bash
> # 루트에서 의존성 설치
> uv sync
>
> # 백엔드 실행
> uv run uvicorn backend.main:app --reload --env-file .env
> ```

---

## 4. Backend — FastAPI

### 4-1. `backend/core/config.py`
```python
from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]  # peerflow/

class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    anthropic_api_key: str
    anthropic_model: str = "claude-sonnet-4-20250514"
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    cors_origins: list[str] = ["http://localhost:5173"]

settings = Settings()
```

### 4-2. `backend/models/schemas.py`
```python
from pydantic import BaseModel, Field
from enum import Enum
from typing import Optional

class KeywordType(str, Enum):
    STRENGTH = "strength"
    WEAKNESS = "weakness"

class JobCategory(str, Enum):
    DEVELOPMENT = "development"      # 개발/엔지니어링
    DESIGN = "design"                # 디자인
    PLANNING = "planning"            # 기획/PM
    MARKETING = "marketing"          # 마케팅
    SALES = "sales"                  # 영업/세일즈
    HR = "hr"                        # 인사/HR
    FINANCE = "finance"              # 재무/회계
    DATA = "data"                    # 데이터/분석
    OPERATIONS = "operations"        # 운영/CS
    OTHER = "other"                  # 기타

# 직군별 업무 맥락 설명 (프롬프트 주입용)
JOB_CATEGORY_CONTEXT: dict[str, str] = {
    "development": "소프트웨어 개발자/엔지니어로서 코드 품질, 기술 문서화, 코드 리뷰, 시스템 설계, 장애 대응, 기술 부채 관리 등의 업무 맥락",
    "design": "UI/UX 디자이너로서 사용자 리서치, 와이어프레임/프로토타입 제작, 디자인 시스템 관리, 개발팀과의 협업, 사용성 개선 등의 업무 맥락",
    "planning": "기획자/PM으로서 요구사항 정의, 로드맵 수립, 스테이크홀더 관리, 일정 조율, 데이터 기반 의사결정, 비즈니스 목표 달성 등의 업무 맥락",
    "marketing": "마케터로서 캠페인 기획 및 집행, 콘텐츠 제작, 데이터 분석, 채널 운영, 브랜드 커뮤니케이션, ROI 측정 등의 업무 맥락",
    "sales": "영업/세일즈 담당자로서 고객 발굴, 제안서 작성, 협상, 계약 체결, 고객 관계 관리, 매출 목표 달성 등의 업무 맥락",
    "hr": "인사/HR 담당자로서 채용, 온보딩, 성과 관리, 조직 문화, 복리후생, 조직 개편 지원 등의 업무 맥락",
    "finance": "재무/회계 담당자로서 예산 관리, 재무 분석, 결산, 비용 최적화, 컴플라이언스, 리포팅 등의 업무 맥락",
    "data": "데이터 분석가/사이언티스트로서 데이터 수집·정제, 통계 분석, 대시보드 구축, 인사이트 도출, 모델링, 데이터 기반 의사결정 지원 등의 업무 맥락",
    "operations": "운영/CS 담당자로서 고객 응대, 프로세스 개선, 운영 지표 관리, 이슈 해결, 내부 시스템 관리 등의 업무 맥락",
    "other": "다양한 업무를 담당하는 팀원으로서 조직 내 협업과 기여 맥락",
}

class KeywordItem(BaseModel):
    id: str
    label: str
    type: KeywordType

class FeedbackRequest(BaseModel):
    reviewee_name: str = Field(..., description="평가 대상자 이름")
    reviewee_role: str = Field(..., description="평가 대상자 직책/역할")
    job_category: JobCategory = Field(default=JobCategory.OTHER, description="평가 대상자 직군")
    relationship: str = Field(..., description="관계 (예: 같은 팀 동료, 협업 파트너)")
    strength_keywords: list[str] = Field(default=[], description="선택된 장점 키워드 목록")
    weakness_keywords: list[str] = Field(default=[], description="선택된 단점 키워드 목록")
    context: Optional[str] = Field(None, description="추가 맥락 (선택사항)")
    tone: str = Field(default="professional", description="피드백 톤: professional | warm | constructive")

class FeedbackSection(BaseModel):
    title: str          # "장점" | "개선점"
    keywords: list[str]
    content: str        # 생성된 피드백 문단

class FeedbackResponse(BaseModel):
    reviewee_name: str
    strengths: FeedbackSection
    weaknesses: FeedbackSection
    summary: str        # 종합 한 줄 요약
    generated_at: str
```

### 4-3. `backend/services/ai_service.py`
```python
import anthropic
from datetime import datetime
from backend.core.config import settings
from backend.models.schemas import FeedbackRequest, FeedbackResponse, FeedbackSection, JOB_CATEGORY_CONTEXT

client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

SYSTEM_PROMPT = """당신은 기업 HR 전문가이자 피드백 코치입니다.
동료 성과 평가 피드백을 작성하는 사람을 돕고 있습니다.

피드백 작성 원칙:
1. 구체적인 업무 상황과 행동을 기반으로 작성하세요
2. 단순 칭찬/비판이 아닌, 조직과 팀에 미치는 영향을 포함하세요
3. 단점은 성장 가능성 관점에서 건설적으로 서술하세요
4. 자연스럽고 진정성 있는 문체를 유지하세요
5. 각 피드백 섹션은 3~5문장의 풍부한 내용으로 작성하세요
6. 평가 대상자의 직군(직무 특성)에 맞는 구체적인 업무 사례와 용어를 사용하세요
7. 반드시 JSON 형식으로만 응답하세요"""

def build_user_prompt(req: FeedbackRequest) -> str:
    strength_kws = ", ".join(req.strength_keywords) if req.strength_keywords else "없음"
    weakness_kws = ", ".join(req.weakness_keywords) if req.weakness_keywords else "없음"
    job_ctx = JOB_CATEGORY_CONTEXT.get(req.job_category.value, JOB_CATEGORY_CONTEXT["other"])

    return f"""다음 정보를 바탕으로 동료 평가 피드백을 생성해 주세요.

## 평가 대상자 정보
- 이름: {req.reviewee_name}
- 직책/역할: {req.reviewee_role}
- 직군 맥락: {job_ctx}
- 관계: {req.relationship}
- 피드백 톤: {req.tone}
{f"- 추가 맥락: {req.context}" if req.context else ""}

## 선택된 키워드
- 장점: {strength_kws}
- 개선 필요: {weakness_kws}

## 작성 지침
직군 맥락에 맞는 구체적 업무 상황(예: 코드 리뷰, 기획 회의, 디자인 피드백, 데이터 분석 등)을 피드백에 자연스럽게 녹여주세요.

## 응답 형식 (JSON)
{{
  "strengths_content": "장점 키워드들을 기반으로 해당 직군의 실제 업무 사례를 포함한 피드백 문단 (3~5문장)",
  "weaknesses_content": "개선점 키워드들을 기반으로 해당 직군 맥락에서 건설적이고 성장 지향적인 피드백 문단 (3~5문장)",
  "summary": "이 동료에 대한 전체적인 한 줄 평가 요약"
}}

JSON만 출력하고 다른 텍스트는 포함하지 마세요."""

async def generate_feedback(req: FeedbackRequest) -> FeedbackResponse:
    import json
    
    message = client.messages.create(
        model=settings.anthropic_model,
        max_tokens=1500,
        system=SYSTEM_PROMPT,
        messages=[
            {"role": "user", "content": build_user_prompt(req)}
        ],
    )
    
    raw = message.content[0].text.strip()
    # JSON 펜스 제거
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    
    parsed = json.loads(raw.strip())
    
    return FeedbackResponse(
        reviewee_name=req.reviewee_name,
        strengths=FeedbackSection(
            title="장점",
            keywords=req.strength_keywords,
            content=parsed["strengths_content"],
        ),
        weaknesses=FeedbackSection(
            title="개선점",
            keywords=req.weakness_keywords,
            content=parsed["weaknesses_content"],
        ),
        summary=parsed["summary"],
        generated_at=datetime.now().isoformat(),
    )
```

### 4-4. `backend/routers/feedback.py`
```python
from fastapi import APIRouter, HTTPException
from backend.models.schemas import FeedbackRequest, FeedbackResponse
from backend.services.ai_service import generate_feedback

router = APIRouter(prefix="/api/feedback", tags=["feedback"])

# 사전 정의 키워드 목록 반환
KEYWORDS = {
    "strengths": [
        {"id": "s1",  "label": "커뮤니케이션 능력", "type": "strength"},
        {"id": "s2",  "label": "문제 해결력",       "type": "strength"},
        {"id": "s3",  "label": "책임감",             "type": "strength"},
        {"id": "s4",  "label": "팀워크",             "type": "strength"},
        {"id": "s5",  "label": "창의적 사고",        "type": "strength"},
        {"id": "s6",  "label": "주도성",             "type": "strength"},
        {"id": "s7",  "label": "전문성",             "type": "strength"},
        {"id": "s8",  "label": "성장 의지",          "type": "strength"},
        {"id": "s9",  "label": "꼼꼼함",             "type": "strength"},
        {"id": "s10", "label": "리더십",             "type": "strength"},
        {"id": "s11", "label": "긍정적 에너지",      "type": "strength"},
        {"id": "s12", "label": "일정 준수",          "type": "strength"},
    ],
    "weaknesses": [
        {"id": "w1",  "label": "의사소통 부족",      "type": "weakness"},
        {"id": "w2",  "label": "우선순위 조정 필요", "type": "weakness"},
        {"id": "w3",  "label": "시간 관리",          "type": "weakness"},
        {"id": "w4",  "label": "세부사항 주의 필요", "type": "weakness"},
        {"id": "w5",  "label": "협업 태도",          "type": "weakness"},
        {"id": "w6",  "label": "피드백 수용",        "type": "weakness"},
        {"id": "w7",  "label": "자기 주도성 부족",   "type": "weakness"},
        {"id": "w8",  "label": "문서화 습관",        "type": "weakness"},
        {"id": "w9",  "label": "갈등 관리",          "type": "weakness"},
        {"id": "w10", "label": "발표/공유 능력",     "type": "weakness"},
    ],
}

@router.get("/keywords")
async def get_keywords():
    return KEYWORDS

@router.post("/generate", response_model=FeedbackResponse)
async def create_feedback(request: FeedbackRequest):
    try:
        return await generate_feedback(request)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
```

### 4-5. `backend/main.py`
```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.core.config import settings
from backend.routers import feedback

app = FastAPI(
    title="PeerFlow API",
    description="AI 동료 평가 피드백 생성 서비스",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(feedback.router)

@app.get("/health")
async def health():
    return {"status": "ok", "service": "PeerFlow API"}
```

---

## 5. Frontend — React + Vite + TypeScript

### 5-1. `frontend/src/api/feedbackApi.ts`
```typescript
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export interface KeywordItem {
  id: string;
  label: string;
  type: "strength" | "weakness";
}

export type JobCategory =
  | "development"
  | "design"
  | "planning"
  | "marketing"
  | "sales"
  | "hr"
  | "finance"
  | "data"
  | "operations"
  | "other";

export const JOB_CATEGORY_LABELS: Record<JobCategory, string> = {
  development: "개발/엔지니어링",
  design: "디자인",
  planning: "기획/PM",
  marketing: "마케팅",
  sales: "영업/세일즈",
  hr: "인사/HR",
  finance: "재무/회계",
  data: "데이터/분석",
  operations: "운영/CS",
  other: "기타",
};

export interface FeedbackRequest {
  reviewee_name: string;
  reviewee_role: string;
  job_category: JobCategory;
  relationship: string;
  strength_keywords: string[];
  weakness_keywords: string[];
  context?: string;
  tone: "professional" | "warm" | "constructive";
}

export interface FeedbackSection {
  title: string;
  keywords: string[];
  content: string;
}

export interface FeedbackResponse {
  reviewee_name: string;
  strengths: FeedbackSection;
  weaknesses: FeedbackSection;
  summary: string;
  generated_at: string;
}

export async function fetchKeywords(): Promise<{
  strengths: KeywordItem[];
  weaknesses: KeywordItem[];
}> {
  const res = await fetch(`${API_BASE}/api/feedback/keywords`);
  if (!res.ok) throw new Error("키워드 로딩 실패");
  return res.json();
}

export async function generateFeedback(
  req: FeedbackRequest
): Promise<FeedbackResponse> {
  const res = await fetch(`${API_BASE}/api/feedback/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) throw new Error("피드백 생성 실패");
  return res.json();
}
```

### 5-2. `frontend/src/hooks/useFeedback.ts`
```typescript
import { useState, useEffect } from "react";
import {
  fetchKeywords,
  generateFeedback,
  KeywordItem,
  FeedbackRequest,
  FeedbackResponse,
} from "../api/feedbackApi";

export function useFeedback() {
  const [keywords, setKeywords] = useState<{
    strengths: KeywordItem[];
    weaknesses: KeywordItem[];
  }>({ strengths: [], weaknesses: [] });

  const [selectedStrengths, setSelectedStrengths] = useState<string[]>([]);
  const [selectedWeaknesses, setSelectedWeaknesses] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<FeedbackResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchKeywords().then(setKeywords).catch(console.error);
  }, []);

  const toggleKeyword = (
    label: string,
    type: "strength" | "weakness"
  ) => {
    if (type === "strength") {
      setSelectedStrengths((prev) =>
        prev.includes(label) ? prev.filter((k) => k !== label) : [...prev, label]
      );
    } else {
      setSelectedWeaknesses((prev) =>
        prev.includes(label) ? prev.filter((k) => k !== label) : [...prev, label]
      );
    }
  };

  const generate = async (formData: Omit<FeedbackRequest, "strength_keywords" | "weakness_keywords">) => {
    setLoading(true);
    setError(null);
    try {
      const result = await generateFeedback({
        ...formData,
        strength_keywords: selectedStrengths,
        weakness_keywords: selectedWeaknesses,
      });
      setFeedback(result);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return {
    keywords,
    selectedStrengths,
    selectedWeaknesses,
    feedback,
    loading,
    error,
    toggleKeyword,
    generate,
    reset: () => {
      setFeedback(null);
      setSelectedStrengths([]);
      setSelectedWeaknesses([]);
    },
  };
}
```

### 5-3. `frontend/src/components/KeywordSelector.tsx`
```tsx
import React from "react";
import { KeywordItem } from "../api/feedbackApi";

interface Props {
  title: string;
  type: "strength" | "weakness";
  keywords: KeywordItem[];
  selected: string[];
  onToggle: (label: string, type: "strength" | "weakness") => void;
}

export const KeywordSelector: React.FC<Props> = ({
  title, type, keywords, selected, onToggle,
}) => {
  return (
    <div className={`keyword-section ${type}`}>
      <h3 className="keyword-title">
        {type === "strength" ? "✨" : "🔧"} {title}
      </h3>
      <div className="keyword-grid">
        {keywords.map((kw) => (
          <button
            key={kw.id}
            className={`keyword-chip ${selected.includes(kw.label) ? "active" : ""}`}
            onClick={() => onToggle(kw.label, type)}
          >
            {kw.label}
          </button>
        ))}
      </div>
      {selected.length > 0 && (
        <p className="keyword-selected-count">
          {selected.length}개 선택됨: {selected.join(", ")}
        </p>
      )}
    </div>
  );
};
```

### 5-4. `frontend/src/components/FeedbackResult.tsx`
```tsx
import React, { useState } from "react";
import { FeedbackResponse } from "../api/feedbackApi";

interface Props {
  feedback: FeedbackResponse;
  onReset: () => void;
}

export const FeedbackResult: React.FC<Props> = ({ feedback, onReset }) => {
  const [copied, setCopied] = useState<"strengths" | "weaknesses" | "all" | null>(null);

  const copyToClipboard = (text: string, key: typeof copied) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const fullText = `[장점]\n${feedback.strengths.content}\n\n[개선점]\n${feedback.weaknesses.content}\n\n[종합]\n${feedback.summary}`;

  return (
    <div className="feedback-result">
      <div className="result-header">
        <h2>✅ {feedback.reviewee_name} 님에 대한 피드백</h2>
        <p className="summary-badge">{feedback.summary}</p>
      </div>

      <div className="feedback-block strength">
        <div className="block-header">
          <h3>✨ 장점</h3>
          <span className="keyword-tags">
            {feedback.strengths.keywords.map((k) => (
              <span key={k} className="tag">{k}</span>
            ))}
          </span>
          <button onClick={() => copyToClipboard(feedback.strengths.content, "strengths")}>
            {copied === "strengths" ? "✓ 복사됨" : "복사"}
          </button>
        </div>
        <p className="feedback-content">{feedback.strengths.content}</p>
      </div>

      <div className="feedback-block weakness">
        <div className="block-header">
          <h3>🔧 개선점</h3>
          <span className="keyword-tags">
            {feedback.weaknesses.keywords.map((k) => (
              <span key={k} className="tag">{k}</span>
            ))}
          </span>
          <button onClick={() => copyToClipboard(feedback.weaknesses.content, "weaknesses")}>
            {copied === "weaknesses" ? "✓ 복사됨" : "복사"}
          </button>
        </div>
        <p className="feedback-content">{feedback.weaknesses.content}</p>
      </div>

      <div className="result-actions">
        <button className="btn-copy-all" onClick={() => copyToClipboard(fullText, "all")}>
          {copied === "all" ? "✓ 전체 복사 완료" : "📋 전체 복사"}
        </button>
        <button className="btn-reset" onClick={onReset}>
          🔄 다시 작성
        </button>
      </div>
    </div>
  );
};
```

### 5-5. `frontend/src/pages/ReviewPage.tsx` (메인 페이지)
```tsx
import React, { useState } from "react";
import { useFeedback } from "../hooks/useFeedback";
import { KeywordSelector } from "../components/KeywordSelector";
import { FeedbackResult } from "../components/FeedbackResult";
import { JobCategory, JOB_CATEGORY_LABELS } from "../api/feedbackApi";

export const ReviewPage: React.FC = () => {
  const {
    keywords, selectedStrengths, selectedWeaknesses,
    feedback, loading, error, toggleKeyword, generate, reset,
  } = useFeedback();

  const [form, setForm] = useState({
    reviewee_name: "",
    reviewee_role: "",
    job_category: "other" as JobCategory,
    relationship: "같은 팀 동료",
    context: "",
    tone: "professional" as const,
  });

  const canGenerate =
    form.reviewee_name &&
    (selectedStrengths.length > 0 || selectedWeaknesses.length > 0);

  if (feedback) return <FeedbackResult feedback={feedback} onReset={reset} />;

  return (
    <div className="review-page">
      <header className="page-header">
        <h1>PeerFlow</h1>
        <p>키워드 선택만으로 정성스러운 동료 평가를 완성하세요</p>
      </header>

      <section className="reviewee-section">
        <h2>평가 대상자 정보</h2>
        <div className="form-grid">
          <input
            placeholder="이름 *"
            value={form.reviewee_name}
            onChange={(e) => setForm({ ...form, reviewee_name: e.target.value })}
          />
          <input
            placeholder="직책 / 역할 (예: 백엔드 개발자)"
            value={form.reviewee_role}
            onChange={(e) => setForm({ ...form, reviewee_role: e.target.value })}
          />

          {/* 직군 선택 — AI 피드백 맥락에 직접 반영됨 */}
          <div className="form-field">
            <label className="form-label">직군 선택 *</label>
            <div className="job-category-grid">
              {(Object.keys(JOB_CATEGORY_LABELS) as JobCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`job-category-chip ${form.job_category === cat ? "active" : ""}`}
                  onClick={() => setForm({ ...form, job_category: cat })}
                >
                  {JOB_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>
          </div>

          <select
            value={form.relationship}
            onChange={(e) => setForm({ ...form, relationship: e.target.value })}
          >
            <option>같은 팀 동료</option>
            <option>협업 파트너 (타 팀)</option>
            <option>직속 후배</option>
            <option>직속 선배</option>
          </select>
          <select
            value={form.tone}
            onChange={(e) => setForm({ ...form, tone: e.target.value as any })}
          >
            <option value="professional">공식적</option>
            <option value="warm">따뜻한</option>
            <option value="constructive">건설적</option>
          </select>
          <textarea
            placeholder="추가 맥락 (선택): 함께 한 프로젝트명, 특별한 에피소드 등"
            value={form.context}
            onChange={(e) => setForm({ ...form, context: e.target.value })}
          />
        </div>
      </section>

      <section className="keywords-section">
        <KeywordSelector
          title="장점 키워드"
          type="strength"
          keywords={keywords.strengths}
          selected={selectedStrengths}
          onToggle={toggleKeyword}
        />
        <KeywordSelector
          title="개선점 키워드"
          type="weakness"
          keywords={keywords.weaknesses}
          selected={selectedWeaknesses}
          onToggle={toggleKeyword}
        />
      </section>

      {error && <div className="error-banner">⚠️ {error}</div>}

      <button
        className={`btn-generate ${loading ? "loading" : ""}`}
        disabled={!canGenerate || loading}
        onClick={() => generate(form)}
      >
        {loading ? "✨ AI가 피드백을 작성 중..." : "🚀 AI 피드백 생성하기"}
      </button>
    </div>
  );
};
```

> **직군 선택 칩 스타일** — `frontend/src/index.css` 또는 전역 CSS에 아래를 추가하세요:
> ```css
> .form-label { font-size: 13px; color: #aaa; margin-bottom: 6px; display: block; }
> .job-category-grid { display: flex; flex-wrap: wrap; gap: 6px; }
> .job-category-chip {
>   padding: 6px 14px; border-radius: 20px; font-size: 13px; cursor: pointer;
>   background: #1a1a2e; border: 1px solid #2e2e4a; color: #aaa; transition: all 0.15s;
> }
> .job-category-chip:hover { border-color: #7c6ff7; color: #e8e8f0; }
> .job-category-chip.active {
>   background: #2a2060; border-color: #7c6ff7; color: #fff; font-weight: 600;
> }
> ```

### 5-6. `frontend/.env.local`
```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

---

## 6. Chrome Extension (Manifest V3)

### 6-1. `extension/manifest.json`
```json
{
  "manifest_version": 3,
  "name": "PeerFlow — AI 동료 평가 도우미",
  "version": "1.0.0",
  "description": "키워드를 선택하면 AI가 동료 평가 피드백을 자동으로 작성해드립니다.",
  "permissions": ["storage", "activeTab", "scripting"],
  "host_permissions": ["http://localhost:8000/*", "https://api.peerflow.io/*"],
  "action": {
    "default_popup": "popup/popup.html",
    "default_icon": {
      "16": "icons/icon16.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    }
  },
  "background": {
    "service_worker": "background/service_worker.js",
    "type": "module"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["content/content.js"],
      "run_at": "document_idle"
    }
  ]
}
```

### 6-2. `extension/utils/api.ts`
```typescript
// 백엔드 URL은 chrome.storage에서 읽음 (기본값: localhost:8000)
async function getApiBase(): Promise<string> {
  return new Promise((resolve) => {
    chrome.storage.sync.get({ apiBase: "http://localhost:8000" }, (items) => {
      resolve(items.apiBase);
    });
  });
}

export interface ExtFeedbackRequest {
  reviewee_name: string;
  reviewee_role: string;
  relationship: string;
  strength_keywords: string[];
  weakness_keywords: string[];
  context?: string;
  tone: string;
}

export async function fetchKeywordsExt() {
  const base = await getApiBase();
  const res = await fetch(`${base}/api/feedback/keywords`);
  if (!res.ok) throw new Error("키워드 로딩 실패");
  return res.json();
}

export async function generateFeedbackExt(req: ExtFeedbackRequest) {
  const base = await getApiBase();
  const res = await fetch(`${base}/api/feedback/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) throw new Error("피드백 생성 실패");
  return res.json();
}
```

### 6-3. `extension/popup/popup.html`
```html
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>PeerFlow</title>
  <link rel="stylesheet" href="popup.css" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="popup.js"></script>
</body>
</html>
```

### 6-4. `extension/popup/popup.tsx` (핵심 로직)
```tsx
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { fetchKeywordsExt, generateFeedbackExt } from "../utils/api";

type Step = "form" | "keywords" | "result";

const App: React.FC = () => {
  const [step, setStep] = useState<Step>("form");
  const [keywords, setKeywords] = useState<any>({ strengths: [], weaknesses: [] });
  const [selectedS, setSelectedS] = useState<string[]>([]);
  const [selectedW, setSelectedW] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    reviewee_name: "",
    reviewee_role: "",
    relationship: "같은 팀 동료",
    tone: "professional",
  });

  useEffect(() => {
    fetchKeywordsExt().then(setKeywords).catch(console.error);
  }, []);

  const toggleS = (label: string) =>
    setSelectedS((p) => p.includes(label) ? p.filter((x) => x !== label) : [...p, label]);

  const toggleW = (label: string) =>
    setSelectedW((p) => p.includes(label) ? p.filter((x) => x !== label) : [...p, label]);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const result = await generateFeedbackExt({
        ...form,
        strength_keywords: selectedS,
        weakness_keywords: selectedW,
      });
      setFeedback(result);
      setStep("result");
    } finally {
      setLoading(false);
    }
  };

  const copyText = (text: string) => navigator.clipboard.writeText(text);

  // ── Step: Form ──────────────────────────────────────────
  if (step === "form") return (
    <div className="popup-container">
      <h1 className="popup-title">🚀 PeerFlow</h1>
      <p className="popup-sub">AI 동료 평가 도우미</p>

      <input className="input" placeholder="평가 대상자 이름 *"
        value={form.reviewee_name}
        onChange={(e) => setForm({ ...form, reviewee_name: e.target.value })}
      />
      <input className="input" placeholder="직책/역할"
        value={form.reviewee_role}
        onChange={(e) => setForm({ ...form, reviewee_role: e.target.value })}
      />
      <select className="select" value={form.relationship}
        onChange={(e) => setForm({ ...form, relationship: e.target.value })}>
        <option>같은 팀 동료</option>
        <option>협업 파트너 (타 팀)</option>
        <option>직속 후배</option>
      </select>

      <button className="btn-primary" disabled={!form.reviewee_name}
        onClick={() => setStep("keywords")}>
        다음 — 키워드 선택 →
      </button>
    </div>
  );

  // ── Step: Keywords ──────────────────────────────────────
  if (step === "keywords") return (
    <div className="popup-container">
      <button className="btn-back" onClick={() => setStep("form")}>← 뒤로</button>
      <h2>키워드 선택</h2>

      <div className="section-label">✨ 장점 ({selectedS.length}개 선택)</div>
      <div className="chip-grid">
        {keywords.strengths.map((kw: any) => (
          <button key={kw.id}
            className={`chip strength ${selectedS.includes(kw.label) ? "active" : ""}`}
            onClick={() => toggleS(kw.label)}>
            {kw.label}
          </button>
        ))}
      </div>

      <div className="section-label">🔧 개선점 ({selectedW.length}개 선택)</div>
      <div className="chip-grid">
        {keywords.weaknesses.map((kw: any) => (
          <button key={kw.id}
            className={`chip weakness ${selectedW.includes(kw.label) ? "active" : ""}`}
            onClick={() => toggleW(kw.label)}>
            {kw.label}
          </button>
        ))}
      </div>

      <button className="btn-primary" onClick={handleGenerate}
        disabled={loading || (selectedS.length + selectedW.length === 0)}>
        {loading ? "✨ 생성 중..." : "🤖 AI 피드백 생성"}
      </button>
    </div>
  );

  // ── Step: Result ────────────────────────────────────────
  return (
    <div className="popup-container result">
      <h2>✅ {feedback?.reviewee_name} 님 피드백</h2>
      <p className="summary">{feedback?.summary}</p>

      <div className="result-block">
        <div className="block-row">
          <strong>✨ 장점</strong>
          <button className="btn-copy" onClick={() => copyText(feedback.strengths.content)}>복사</button>
        </div>
        <p>{feedback?.strengths?.content}</p>
      </div>

      <div className="result-block">
        <div className="block-row">
          <strong>🔧 개선점</strong>
          <button className="btn-copy" onClick={() => copyText(feedback.weaknesses.content)}>복사</button>
        </div>
        <p>{feedback?.weaknesses?.content}</p>
      </div>

      <div className="result-actions">
        <button className="btn-copy-all" onClick={() =>
          copyText(`[장점]\n${feedback.strengths.content}\n\n[개선점]\n${feedback.weaknesses.content}`)
        }>📋 전체 복사</button>
        <button className="btn-reset" onClick={() => {
          setStep("form"); setFeedback(null);
          setSelectedS([]); setSelectedW([]);
        }}>🔄 다시 작성</button>
      </div>
    </div>
  );
};

createRoot(document.getElementById("root")!).render(<App />);
```

### 6-5. `extension/background/service_worker.ts`
```typescript
// 확장 설치 시 기본 API URL 설정
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.set({ apiBase: "http://localhost:8000" });
});

// content script에서 API 요청 중계 (CORS 우회용)
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "GENERATE_FEEDBACK") {
    chrome.storage.sync.get({ apiBase: "http://localhost:8000" }, async (items) => {
      try {
        const res = await fetch(`${items.apiBase}/api/feedback/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(message.payload),
        });
        const data = await res.json();
        sendResponse({ success: true, data });
      } catch (e: any) {
        sendResponse({ success: false, error: e.message });
      }
    });
    return true; // async response
  }
});
```

### 6-6. `extension/popup/popup.css` (핵심 스타일)
```css
* { box-sizing: border-box; margin: 0; padding: 0; }

body { width: 380px; min-height: 500px; font-family: 'Pretendard', sans-serif; background: #0f0f1a; color: #e8e8f0; }

.popup-container { padding: 20px; display: flex; flex-direction: column; gap: 12px; }

.popup-title { font-size: 22px; font-weight: 800; background: linear-gradient(135deg, #7c6ff7, #4ecdc4); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }

.popup-sub { font-size: 12px; color: #888; }

.input, .select {
  width: 100%; padding: 10px 14px;
  background: #1a1a2e; border: 1px solid #2e2e4a;
  border-radius: 8px; color: #e8e8f0; font-size: 13px;
}
.input:focus, .select:focus { outline: none; border-color: #7c6ff7; }

.chip-grid { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }

.chip {
  padding: 5px 12px; border-radius: 20px; font-size: 12px;
  border: 1px solid transparent; cursor: pointer; transition: all 0.15s;
}
.chip.strength { background: #1a2e1a; border-color: #2e4a2e; color: #8bc98b; }
.chip.strength.active { background: #2a5c2a; border-color: #4caf50; color: #fff; }
.chip.weakness { background: #2e1a1a; border-color: #4a2e2e; color: #e08080; }
.chip.weakness.active { background: #5c2a2a; border-color: #e74c3c; color: #fff; }

.btn-primary {
  width: 100%; padding: 12px; border-radius: 10px;
  background: linear-gradient(135deg, #7c6ff7, #4ecdc4);
  color: white; font-weight: 700; font-size: 14px;
  border: none; cursor: pointer;
}
.btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }

.result-block {
  background: #1a1a2e; border-radius: 10px; padding: 14px;
  border-left: 3px solid #7c6ff7;
}
.result-block p { font-size: 12px; line-height: 1.7; color: #ccc; margin-top: 8px; }

.block-row { display: flex; justify-content: space-between; align-items: center; }

.btn-copy {
  font-size: 11px; padding: 3px 10px;
  background: #2a2a40; border: 1px solid #3a3a60;
  border-radius: 6px; color: #aaa; cursor: pointer;
}

.btn-copy-all {
  flex: 1; padding: 10px;
  background: #7c6ff7; color: white;
  border: none; border-radius: 8px; cursor: pointer; font-weight: 600;
}
.btn-reset {
  padding: 10px 16px;
  background: #2a2a40; color: #aaa;
  border: 1px solid #3a3a60; border-radius: 8px; cursor: pointer;
}
.result-actions { display: flex; gap: 8px; }
.summary { font-size: 13px; color: #9b9bff; font-style: italic; }
.section-label { font-size: 13px; font-weight: 600; color: #aaa; }
```

---

## 7. API 명세 요약

| Method | Path | 설명 |
|--------|------|------|
| GET | `/health` | 서버 상태 확인 |
| GET | `/api/feedback/keywords` | 장점/단점 키워드 목록 반환 |
| POST | `/api/feedback/generate` | AI 피드백 생성 |

### POST `/api/feedback/generate` Request Body
```json
{
  "reviewee_name": "홍길동",
  "reviewee_role": "백엔드 개발자",
  "relationship": "같은 팀 동료",
  "strength_keywords": ["커뮤니케이션 능력", "문제 해결력"],
  "weakness_keywords": ["시간 관리"],
  "context": "Q3 신규 기능 개발 프로젝트 협업",
  "tone": "professional"
}
```

### Response
```json
{
  "reviewee_name": "홍길동",
  "strengths": {
    "title": "장점",
    "keywords": ["커뮤니케이션 능력", "문제 해결력"],
    "content": "홍길동 님은 팀 내 커뮤니케이션에서 탁월한 능력을 발휘합니다..."
  },
  "weaknesses": {
    "title": "개선점",
    "keywords": ["시간 관리"],
    "content": "시간 관리 측면에서 약간의 개선 여지가 있습니다..."
  },
  "summary": "뛰어난 문제 해결력과 협업 능력을 갖춘 신뢰할 수 있는 동료",
  "generated_at": "2025-03-23T10:00:00"
}
```

---

## 8. 실행 방법

### 백엔드
```bash
# 루트 디렉토리에서
uv sync
uv run uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

### 프론트엔드
```bash
cd frontend
npm install
npm run dev   # http://localhost:5173
```

### Chrome 확장
```bash
cd extension
npm install
npm run build   # dist/ 폴더 생성

# Chrome → chrome://extensions → 개발자 모드 ON
# "압축 해제된 확장 프로그램 로드" → extension/dist 선택
```

---

## 9. 구현 시 주의사항

1. **UV 공유**: `pyproject.toml`과 `.env`는 루트에만 존재. `backend/core/config.py`에서 `Path(__file__).parents[2]`로 루트를 찾아 `.env`를 로드.

2. **Chrome Extension CORS**: Extension의 `background/service_worker.ts`에서 API를 호출하면 CORS 제약을 받지 않음. popup → background → API 순서로 중계.

3. **Async AI 호출**: `ai_service.py`의 `generate_feedback`은 현재 동기 `anthropic` SDK를 사용하므로, FastAPI에서 `asyncio.to_thread`로 감싸거나 `AsyncAnthropic` 클라이언트로 교체 권장.

4. **키워드 커스텀**: `/api/feedback/keywords` 엔드포인트의 키워드 목록은 초기에는 하드코딩. 이후 DB(MySQL) 연동으로 확장 가능.

5. **Extension 빌드**: TypeScript 파일은 `esbuild` 또는 `vite`로 번들링. `manifest.json`의 경로와 빌드 출력 경로 일치 필수.

---

## 10. 향후 확장 계획

- [ ] 평가 이력 저장 (MySQL + SQLAlchemy)
- [ ] 팀원 목록 관리 기능
- [ ] 다양한 평가 양식 템플릿 지원
- [ ] 사내 평가 시스템 페이지 자동 감지 후 Extension 자동 활성화
- [ ] 피드백 재생성 / 톤 조정 기능
- [ ] 다국어 지원 (영문 피드백 생성)