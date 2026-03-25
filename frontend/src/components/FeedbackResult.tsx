import React, { useState } from "react";
import { FeedbackResponse } from "../api/feedbackApi";

interface Props {
  feedback: FeedbackResponse;
  loading: boolean;
  onRefine: (userFeedback: string) => void;
  onReset: () => void;
}

export const FeedbackResult: React.FC<Props> = ({ feedback, loading, onRefine, onReset }) => {
  const [copied, setCopied] = useState<"strengths" | "weaknesses" | "all" | null>(null);
  const [userFeedback, setUserFeedback] = useState("");

  const copyToClipboard = (text: string, key: typeof copied) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleRefine = () => {
    if (!userFeedback.trim()) return;
    onRefine(userFeedback);
    setUserFeedback("");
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
              <span key={k} className="tag strength-tag">{k}</span>
            ))}
          </span>
          <button
            className="btn-copy"
            onClick={() => copyToClipboard(feedback.strengths.content, "strengths")}
          >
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
              <span key={k} className="tag weakness-tag">{k}</span>
            ))}
          </span>
          <button
            className="btn-copy"
            onClick={() => copyToClipboard(feedback.weaknesses.content, "weaknesses")}
          >
            {copied === "weaknesses" ? "✓ 복사됨" : "복사"}
          </button>
        </div>
        <p className="feedback-content">{feedback.weaknesses.content}</p>
      </div>

      {/* ── 수정 요청 섹션 ── */}
      <div className="refine-section">
        <label className="refine-label">✏️ 수정 요청</label>
        <p className="refine-hint">피드백에서 바꾸고 싶은 내용을 입력하면 AI가 반영하여 다시 작성합니다.</p>
        <textarea
          className="refine-textarea"
          placeholder="예) 장점 부분을 더 구체적으로 써줘 / 개선점을 더 부드러운 표현으로 바꿔줘 / 전체적으로 더 따뜻한 톤으로 수정해줘"
          value={userFeedback}
          onChange={(e) => setUserFeedback(e.target.value)}
          rows={3}
          disabled={loading}
        />
        <button
          className={`btn-refine ${loading ? "loading" : ""}`}
          onClick={handleRefine}
          disabled={!userFeedback.trim() || loading}
        >
          {loading ? "✨ AI가 수정 중..." : "🔁 수정 반영하여 다시 작성"}
        </button>
      </div>

      <div className="result-actions">
        <button
          className="btn-copy-all"
          onClick={() => copyToClipboard(fullText, "all")}
        >
          {copied === "all" ? "✓ 전체 복사 완료" : "📋 전체 복사"}
        </button>
        <button className="btn-reset" onClick={onReset}>
          🔄 처음부터
        </button>
      </div>
    </div>
  );
};
