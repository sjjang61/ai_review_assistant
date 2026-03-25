import React, { useState } from "react";
import { useFeedback } from "../hooks/useFeedback";
import { KeywordSelector } from "../components/KeywordSelector";
import { FeedbackResult } from "../components/FeedbackResult";
import { JobCategory, JOB_CATEGORY_LABELS } from "../api/feedbackApi";

export const ReviewPage: React.FC = () => {
  const {
    keywords,
    selectedStrengths,
    selectedWeaknesses,
    feedback,
    loading,
    error,
    toggleKeyword,
    generate,
    refine,
    reset,
  } = useFeedback();

  const [form, setForm] = useState({
    reviewee_name: "",
    reviewee_role: "",
    job_category: "other" as JobCategory,
    relationship: "같은 팀 동료",
    context: "",
    tone: "professional" as "professional" | "warm" | "constructive",
  });

  const canGenerate =
    form.reviewee_name.trim() !== "" &&
    (selectedStrengths.length > 0 || selectedWeaknesses.length > 0);

  if (feedback) return <FeedbackResult feedback={feedback} loading={loading} onRefine={refine} onReset={reset} />;

  return (
    <div className="review-page">
      <header className="page-header">
        <h1>ReviewGen</h1>
        <p>키워드 선택만으로 정성스러운 동료 평가를 완성하세요</p>
      </header>

      <section className="reviewee-section">
        <h2>평가 대상자 정보</h2>
        <div className="form-grid">
          <input
            className="form-input"
            placeholder="이름 *"
            value={form.reviewee_name}
            onChange={(e) => setForm({ ...form, reviewee_name: e.target.value })}
          />
          <input
            className="form-input"
            placeholder="직책 / 역할 (예: 백엔드 개발자)"
            value={form.reviewee_role}
            onChange={(e) => setForm({ ...form, reviewee_role: e.target.value })}
          />

          {/* 직군 선택 — AI 피드백 맥락에 직접 반영됨 */}
          <div className="form-field">
            <label className="form-label">직군 선택</label>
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
            className="form-select"
            value={form.relationship}
            onChange={(e) => setForm({ ...form, relationship: e.target.value })}
          >
            <option>같은 팀 동료</option>
            <option>협업 파트너 (타 팀)</option>
            <option>직속 후배</option>
            <option>직속 선배</option>
          </select>

          <select
            className="form-select"
            value={form.tone}
            onChange={(e) =>
              setForm({
                ...form,
                tone: e.target.value as "professional" | "warm" | "constructive",
              })
            }
          >
            <option value="professional">공식적</option>
            <option value="warm">따뜻한</option>
            <option value="constructive">건설적</option>
          </select>

          <textarea
            className="form-textarea"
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
