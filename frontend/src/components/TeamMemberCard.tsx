import React, { useState } from "react";
import { aggregateFeedback, AggregateResponse } from "../api/feedbackApi";
import { TeamMemberData, PeerEvaluation } from "../data/mockData";

interface Props {
  member: TeamMemberData;
}

function getKeywordFrequency(
  evaluations: PeerEvaluation[],
  type: "strength" | "weakness"
): [string, number][] {
  const freq: Record<string, number> = {};
  evaluations.forEach((ev) => {
    const kws = type === "strength" ? ev.strength_keywords : ev.weakness_keywords;
    kws.forEach((kw) => {
      freq[kw] = (freq[kw] || 0) + 1;
    });
  });
  return Object.entries(freq).sort(([, a], [, b]) => b - a);
}

export const TeamMemberCard: React.FC<Props> = ({ member }) => {
  const [expanded, setExpanded] = useState(false);
  const [result, setResult] = useState<AggregateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userFeedback, setUserFeedback] = useState("");
  const [copied, setCopied] = useState(false);

  const strengthFreq = getKeywordFrequency(member.evaluations, "strength");
  const weaknessFreq = getKeywordFrequency(member.evaluations, "weakness");

  const handleGenerate = async (userFeedbackText?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await aggregateFeedback({
        reviewee_name: member.name,
        reviewee_role: member.role,
        job_category: member.job_category,
        peer_evaluations: member.evaluations,
        ...(userFeedbackText
          ? {
              user_feedback: userFeedbackText,
              previous_content: result
                ? `[강점]\n${result.strengths_summary}\n\n[개선점]\n${result.weaknesses_summary}\n\n[종합]\n${result.overall_comment}`
                : undefined,
            }
          : {}),
      });
      setResult(res);
      setUserFeedback("");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "오류가 발생했습니다");
    } finally {
      setLoading(false);
    }
  };

  const copyAll = () => {
    if (!result) return;
    const text = `[${member.name} — ${member.role}]\n\n[강점]\n${result.strengths_summary}\n\n[개선점]\n${result.weaknesses_summary}\n\n[종합 평가]\n${result.overall_comment}\n\n[요약] ${result.summary}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`member-card ${expanded ? "expanded" : ""}`}>
      {/* ── 카드 헤더 ── */}
      <div className="member-card-header" onClick={() => setExpanded((v) => !v)}>
        <div className="member-info">
          <span className="member-avatar">{member.name[0]}</span>
          <div>
            <strong className="member-name">{member.name}</strong>
            <span className="member-role">{member.role}</span>
          </div>
          <span className="eval-count-badge">{member.evaluations.length}명 평가</span>
        </div>

        {/* 키워드 요약 미리보기 */}
        <div className="member-keyword-preview">
          {strengthFreq.slice(0, 2).map(([kw]) => (
            <span key={kw} className="preview-chip strength">{kw}</span>
          ))}
          {weaknessFreq.slice(0, 1).map(([kw]) => (
            <span key={kw} className="preview-chip weakness">{kw}</span>
          ))}
        </div>

        <span className="expand-icon">{expanded ? "▲" : "▼"}</span>
      </div>

      {/* ── 펼쳐진 내용 ── */}
      {expanded && (
        <div className="member-card-body">

          {/* 키워드 빈도 */}
          <div className="keyword-freq-section">
            <div className="freq-group">
              <p className="freq-label">✨ 장점 키워드</p>
              <div className="freq-chips">
                {strengthFreq.map(([kw, count]) => (
                  <span key={kw} className="freq-chip strength">
                    {kw} <em>{count}</em>
                  </span>
                ))}
              </div>
            </div>
            <div className="freq-group">
              <p className="freq-label">🔧 개선점 키워드</p>
              <div className="freq-chips">
                {weaknessFreq.map(([kw, count]) => (
                  <span key={kw} className="freq-chip weakness">
                    {kw} <em>{count}</em>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* 동료 평가 목록 */}
          <div className="peer-eval-list">
            <p className="peer-eval-title">동료 평가 상세</p>
            {member.evaluations.map((ev, i) => (
              <div key={i} className="peer-eval-item">
                <div className="peer-eval-header">
                  <span className="peer-name">{ev.evaluator}</span>
                  <div className="peer-keywords">
                    {ev.strength_keywords.map((k) => (
                      <span key={k} className="mini-chip strength">{k}</span>
                    ))}
                    {ev.weakness_keywords.map((k) => (
                      <span key={k} className="mini-chip weakness">{k}</span>
                    ))}
                  </div>
                </div>
                {ev.comment && (
                  <p className="peer-comment">"{ev.comment}"</p>
                )}
              </div>
            ))}
          </div>

          {/* AI 종합 평가 */}
          <div className="aggregate-section">
            <div className="aggregate-section-header">
              <strong>🤖 AI 종합 평가</strong>
              <button
                className={`btn-aggregate-gen ${loading ? "loading" : ""}`}
                onClick={() => handleGenerate()}
                disabled={loading}
              >
                {loading ? "생성 중..." : result ? "재생성" : "AI 종합 평가 생성"}
              </button>
            </div>

            {error && <p className="agg-error">⚠️ {error}</p>}

            {result && (
              <div className="aggregate-result">
                <p className="agg-summary-badge">{result.summary}</p>

                <div className="agg-block strength">
                  <p className="agg-block-label">✨ 강점 종합</p>
                  <p className="agg-block-content">{result.strengths_summary}</p>
                </div>
                <div className="agg-block weakness">
                  <p className="agg-block-label">🔧 개선점 종합</p>
                  <p className="agg-block-content">{result.weaknesses_summary}</p>
                </div>
                <div className="agg-block overall">
                  <p className="agg-block-label">📋 종합 평가</p>
                  <p className="agg-block-content">{result.overall_comment}</p>
                </div>

                {/* 수정 요청 */}
                <div className="agg-refine">
                  <label className="refine-label">✏️ 수정 요청</label>
                  <textarea
                    className="refine-textarea"
                    placeholder="수정하고 싶은 내용을 입력하면 AI가 반영하여 다시 작성합니다."
                    value={userFeedback}
                    onChange={(e) => setUserFeedback(e.target.value)}
                    rows={2}
                    disabled={loading}
                  />
                  <div className="agg-refine-actions">
                    <button
                      className={`btn-refine ${loading ? "loading" : ""}`}
                      onClick={() => handleGenerate(userFeedback)}
                      disabled={!userFeedback.trim() || loading}
                    >
                      {loading ? "✨ 수정 중..." : "🔁 수정 반영하여 다시 작성"}
                    </button>
                    <button className="btn-copy" onClick={copyAll}>
                      {copied ? "✓ 복사됨" : "📋 전체 복사"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
