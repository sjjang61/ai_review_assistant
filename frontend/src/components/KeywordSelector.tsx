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
  title,
  type,
  keywords,
  selected,
  onToggle,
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
            className={`keyword-chip ${type} ${selected.includes(kw.label) ? "active" : ""}`}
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
