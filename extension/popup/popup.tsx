import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  fetchKeywordsExt,
  generateFeedbackExt,
  JobCategory,
  JOB_CATEGORY_LABELS,
} from "../utils/api";

type Step = "form" | "keywords" | "result";

interface KeywordItem {
  id: string;
  label: string;
  type: string;
}

interface FeedbackData {
  reviewee_name: string;
  summary: string;
  strengths: { content: string };
  weaknesses: { content: string };
}

interface FormState {
  reviewee_name: string;
  reviewee_role: string;
  job_category: JobCategory;
  relationship: string;
  tone: string;
}

const STORAGE_KEY = "reviewgen_state";

// 팝업 모드인지 독립 윈도우 모드인지 판별
const isWindowMode =
  new URLSearchParams(window.location.search).get("mode") === "window";

const DEFAULT_FORM: FormState = {
  reviewee_name: "",
  reviewee_role: "",
  job_category: "other" as JobCategory,
  relationship: "같은 팀 동료",
  tone: "professional",
};

const App: React.FC = () => {
  const [step, setStep] = useState<Step>("form");
  const [keywords, setKeywords] = useState<{
    strengths: KeywordItem[];
    weaknesses: KeywordItem[];
  }>({ strengths: [], weaknesses: [] });
  const [selectedS, setSelectedS] = useState<string[]>([]);
  const [selectedW, setSelectedW] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<FeedbackData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [stateLoaded, setStateLoaded] = useState(false);

  // ── 마운트 시: 키워드 로드 + 저장된 상태 복원 ──────────────────────
  useEffect(() => {
    fetchKeywordsExt().then(setKeywords).catch(console.error);

    chrome.storage.local.get(STORAGE_KEY, (result) => {
      const saved = result[STORAGE_KEY];
      if (saved) {
        if (saved.form) setForm(saved.form);
        if (saved.selectedS) setSelectedS(saved.selectedS);
        if (saved.selectedW) setSelectedW(saved.selectedW);
        if (saved.step) setStep(saved.step);
        if (saved.feedback) setFeedback(saved.feedback);
      }
      setStateLoaded(true);
    });
  }, []);

  // ── 상태 변경 시 자동 저장 (초기 로드 완료 후) ─────────────────────
  useEffect(() => {
    if (!stateLoaded) return;
    chrome.storage.local.set({
      [STORAGE_KEY]: { form, selectedS, selectedW, step, feedback },
    });
  }, [form, selectedS, selectedW, step, feedback, stateLoaded]);

  // ── 초기화 ─────────────────────────────────────────────────────────
  const handleReset = () => {
    setForm(DEFAULT_FORM);
    setSelectedS([]);
    setSelectedW([]);
    setStep("form");
    setFeedback(null);
    setError(null);
    chrome.storage.local.remove(STORAGE_KEY);
  };

  // ── 독립 창으로 열기 ────────────────────────────────────────────────
  const openAsWindow = () => {
    const url = chrome.runtime.getURL("popup/popup.html") + "?mode=window";
    chrome.windows.create({
      url,
      type: "popup",
      width: 420,
      height: 680,
      focused: true,
    });
    window.close();
  };

  const toggleS = (label: string) =>
    setSelectedS((p) =>
      p.includes(label) ? p.filter((x) => x !== label) : [...p, label]
    );

  const toggleW = (label: string) =>
    setSelectedW((p) =>
      p.includes(label) ? p.filter((x) => x !== label) : [...p, label]
    );

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await generateFeedbackExt({
        ...form,
        strength_keywords: selectedS,
        weakness_keywords: selectedW,
      });
      setFeedback(result);
      setStep("result");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "오류가 발생했습니다");
    } finally {
      setLoading(false);
    }
  };

  const copyText = (text: string) => navigator.clipboard.writeText(text);

  // ── 상단 액션 바 (공통) ─────────────────────────────────────────────
  const TopBar = () => (
    <div className="top-bar">
      {!isWindowMode && (
        <button
          className="top-bar-btn pin-btn"
          onClick={openAsWindow}
          title="닫히지 않는 독립 창으로 열기"
        >
          🪟 독립 창으로 열기
        </button>
      )}
      {isWindowMode && (
        <span className="top-bar-badge">🪟 독립 창</span>
      )}
      <button
        className="top-bar-btn reset-btn"
        onClick={handleReset}
        title="입력 내용 전체 초기화"
      >
        🗑️ 초기화
      </button>
    </div>
  );

  // ── Step: Form ──────────────────────────────────────────────────────
  if (step === "form")
    return (
      <div className="popup-container">
        <TopBar />
        <h1 className="popup-title">ReviewGen</h1>
        <p className="popup-sub">AI 동료 평가 도우미</p>

        <input
          className="input"
          placeholder="평가 대상자 이름 *"
          value={form.reviewee_name}
          onChange={(e) => setForm({ ...form, reviewee_name: e.target.value })}
        />
        <input
          className="input"
          placeholder="직책/역할 (예: 백엔드 개발자)"
          value={form.reviewee_role}
          onChange={(e) => setForm({ ...form, reviewee_role: e.target.value })}
        />

        <div className="field-label">직군 선택</div>
        <div className="job-grid">
          {(Object.keys(JOB_CATEGORY_LABELS) as JobCategory[]).map((cat) => (
            <button
              key={cat}
              className={`job-chip ${form.job_category === cat ? "active" : ""}`}
              onClick={() => setForm({ ...form, job_category: cat })}
            >
              {JOB_CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <select
          className="select"
          value={form.relationship}
          onChange={(e) => setForm({ ...form, relationship: e.target.value })}
        >
          <option>같은 팀 동료</option>
          <option>협업 파트너 (타 팀)</option>
          <option>직속 후배</option>
          <option>직속 선배</option>
        </select>

        <select
          className="select"
          value={form.tone}
          onChange={(e) => setForm({ ...form, tone: e.target.value })}
        >
          <option value="professional">공식적</option>
          <option value="warm">따뜻한</option>
          <option value="constructive">건설적</option>
        </select>

        <button
          className="btn-primary"
          disabled={!form.reviewee_name.trim()}
          onClick={() => setStep("keywords")}
        >
          다음 — 키워드 선택 →
        </button>
      </div>
    );

  // ── Step: Keywords ──────────────────────────────────────────────────
  if (step === "keywords")
    return (
      <div className="popup-container">
        <TopBar />
        <button className="btn-back" onClick={() => setStep("form")}>
          ← 뒤로
        </button>
        <h2 className="step-title">키워드 선택</h2>

        <div className="section-label">✨ 장점 ({selectedS.length}개 선택)</div>
        <div className="chip-grid">
          {keywords.strengths.map((kw) => (
            <button
              key={kw.id}
              className={`chip strength ${selectedS.includes(kw.label) ? "active" : ""}`}
              onClick={() => toggleS(kw.label)}
            >
              {kw.label}
            </button>
          ))}
        </div>

        <div className="section-label">🔧 개선점 ({selectedW.length}개 선택)</div>
        <div className="chip-grid">
          {keywords.weaknesses.map((kw) => (
            <button
              key={kw.id}
              className={`chip weakness ${selectedW.includes(kw.label) ? "active" : ""}`}
              onClick={() => toggleW(kw.label)}
            >
              {kw.label}
            </button>
          ))}
        </div>

        {error && <p className="error-msg">⚠️ {error}</p>}

        <button
          className="btn-primary"
          onClick={handleGenerate}
          disabled={loading || selectedS.length + selectedW.length === 0}
        >
          {loading ? "✨ 생성 중..." : "🤖 AI 피드백 생성"}
        </button>
      </div>
    );

  // ── Step: Result ────────────────────────────────────────────────────
  return (
    <div className="popup-container result">
      <TopBar />
      <h2 className="result-title">✅ {feedback?.reviewee_name} 님 피드백</h2>
      <p className="summary">{feedback?.summary}</p>

      <div className="result-block">
        <div className="block-row">
          <strong>✨ 장점</strong>
          <button
            className="btn-copy"
            onClick={() => copyText(feedback?.strengths.content ?? "")}
          >
            복사
          </button>
        </div>
        <p>{feedback?.strengths?.content}</p>
      </div>

      <div className="result-block">
        <div className="block-row">
          <strong>🔧 개선점</strong>
          <button
            className="btn-copy"
            onClick={() => copyText(feedback?.weaknesses.content ?? "")}
          >
            복사
          </button>
        </div>
        <p>{feedback?.weaknesses?.content}</p>
      </div>

      <div className="result-actions">
        <button
          className="btn-copy-all"
          onClick={() =>
            copyText(
              `[장점]\n${feedback?.strengths.content}\n\n[개선점]\n${feedback?.weaknesses.content}`
            )
          }
        >
          📋 전체 복사
        </button>
        <button
          className="btn-reset"
          onClick={() => {
            setStep("form");
            setFeedback(null);
            setSelectedS([]);
            setSelectedW([]);
          }}
        >
          🔄 다시 작성
        </button>
      </div>
    </div>
  );
};

createRoot(document.getElementById("root")!).render(<App />);
