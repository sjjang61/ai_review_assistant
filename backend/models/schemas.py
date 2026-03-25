from pydantic import BaseModel, Field
from enum import Enum
from typing import Optional


class KeywordType(str, Enum):
    STRENGTH = "strength"
    WEAKNESS = "weakness"


class JobCategory(str, Enum):
    DEVELOPMENT = "development"   # 개발/엔지니어링
    DESIGN = "design"             # 디자인
    PLANNING = "planning"         # 기획/PM
    MARKETING = "marketing"       # 마케팅
    SALES = "sales"               # 영업/세일즈
    HR = "hr"                     # 인사/HR
    FINANCE = "finance"           # 재무/회계
    DATA = "data"                 # 데이터/분석
    OPERATIONS = "operations"     # 운영/CS
    OTHER = "other"               # 기타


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
    # 재작성 시 사용
    user_feedback: Optional[str] = Field(None, description="사용자 수정 요청")
    previous_strengths: Optional[str] = Field(None, description="이전 장점 피드백")
    previous_weaknesses: Optional[str] = Field(None, description="이전 개선점 피드백")


# ── 평가자(팀장)용 취합 스키마 ────────────────────────────────────────

class PeerEvaluationItem(BaseModel):
    evaluator: str = Field(..., description="평가자")
    strength_keywords: list[str] = Field(default=[], description="장점 키워드")
    weakness_keywords: list[str] = Field(default=[], description="개선점 키워드")
    comment: str = Field(default="", description="추가 코멘트")


class AggregateRequest(BaseModel):
    reviewee_name: str = Field(..., description="피평가자 이름")
    reviewee_role: str = Field(..., description="피평가자 직책")
    job_category: JobCategory = Field(default=JobCategory.OTHER)
    peer_evaluations: list[PeerEvaluationItem] = Field(..., description="동료 평가 목록")
    user_feedback: Optional[str] = Field(None, description="수정 요청")
    previous_content: Optional[str] = Field(None, description="이전 생성 내용")


class AggregateResponse(BaseModel):
    reviewee_name: str
    strengths_summary: str
    weaknesses_summary: str
    overall_comment: str
    summary: str
    generated_at: str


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
