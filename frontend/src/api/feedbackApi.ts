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
  user_feedback?: string;
  previous_strengths?: string;
  previous_weaknesses?: string;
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

// ── 평가자(팀장)용 취합 API ────────────────────────────────────────────

export interface PeerEvaluationItem {
  evaluator: string;
  strength_keywords: string[];
  weakness_keywords: string[];
  comment: string;
}

export interface AggregateRequest {
  reviewee_name: string;
  reviewee_role: string;
  job_category: JobCategory;
  peer_evaluations: PeerEvaluationItem[];
  user_feedback?: string;
  previous_content?: string;
}

export interface AggregateResponse {
  reviewee_name: string;
  strengths_summary: string;
  weaknesses_summary: string;
  overall_comment: string;
  summary: string;
  generated_at: string;
}

export async function aggregateFeedback(
  req: AggregateRequest
): Promise<AggregateResponse> {
  const res = await fetch(`${API_BASE}/api/feedback/aggregate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) throw new Error("취합 평가 생성 실패");
  return res.json();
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
