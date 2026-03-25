import React from "react";
import { TeamMemberCard } from "../components/TeamMemberCard";
import { MOCK_TEAM_DATA } from "../data/mockData";

export const ManagerPage: React.FC = () => {
  return (
    <div className="manager-page">
      <header className="page-header">
        <h1 className="manager-title">팀 평가 취합 현황</h1>
        <p className="manager-desc">
          팀원 {MOCK_TEAM_DATA.length}명 · 인당 {MOCK_TEAM_DATA[0].evaluations.length}건의 동료 평가
          <span className="mock-badge">샘플 데이터</span>
        </p>
      </header>

      <div className="member-card-list">
        {MOCK_TEAM_DATA.map((member) => (
          <TeamMemberCard key={member.id} member={member} />
        ))}
      </div>
    </div>
  );
};
