import React, { useState, useEffect } from "react";
import { ReviewPage } from "./pages/ReviewPage";
import { ManagerPage } from "./pages/ManagerPage";

type Theme = "dark" | "light";
type Tab = "peer" | "manager";

const App: React.FC = () => {
  const [theme, setTheme] = useState<Theme>(() => {
    return (localStorage.getItem("theme") as Theme) ?? "dark";
  });
  const [activeTab, setActiveTab] = useState<Tab>("peer");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  return (
    <>
      {/* ── 상단 바 ── */}
      <div className="app-top-bar">
        <div className="tab-bar">
          <button
            className={`tab-btn ${activeTab === "peer" ? "active" : ""}`}
            onClick={() => setActiveTab("peer")}
          >
            👥 동료 평가
          </button>
          <button
            className={`tab-btn ${activeTab === "manager" ? "active" : ""}`}
            onClick={() => setActiveTab("manager")}
          >
            📊 평가자 (팀장)
          </button>
        </div>
        <button className="theme-toggle" onClick={toggleTheme} title="테마 변경">
          {theme === "dark" ? "☀️ 라이트" : "🌙 다크"}
        </button>
      </div>

      {/* ── 페이지 ── */}
      {activeTab === "peer" ? <ReviewPage /> : <ManagerPage />}
    </>
  );
};

export default App;
