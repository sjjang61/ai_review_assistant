// 백엔드 URL은 chrome.storage에서 읽음 (기본값: localhost:8000)
async function getApiBase(): Promise<string> {
  return new Promise((resolve) => {
    chrome.storage.sync.get({ apiBase: "http://localhost:8000" }, (items) => {
      resolve(items.apiBase as string);
    });
  });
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

export interface ExtFeedbackRequest {
  reviewee_name: string;
  reviewee_role: string;
  job_category: JobCategory;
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
