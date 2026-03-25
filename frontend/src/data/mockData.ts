import { JobCategory } from "../api/feedbackApi";

export interface PeerEvaluation {
  evaluator: string;
  strength_keywords: string[];
  weakness_keywords: string[];
  comment: string;
}

export interface TeamMemberData {
  id: string;
  name: string;
  role: string;
  job_category: JobCategory;
  evaluations: PeerEvaluation[];
}

export const MOCK_TEAM_DATA: TeamMemberData[] = [
  {
    id: "1",
    name: "김민준",
    role: "백엔드 개발자",
    job_category: "development",
    evaluations: [
      {
        evaluator: "동료 A",
        strength_keywords: ["문제 해결력", "전문성", "책임감"],
        weakness_keywords: ["문서화 습관"],
        comment: "복잡한 시스템 장애 상황에서도 침착하게 문제를 분석하고 신속하게 해결해 팀 전체의 신뢰를 얻고 있습니다.",
      },
      {
        evaluator: "동료 B",
        strength_keywords: ["팀워크", "커뮤니케이션 능력"],
        weakness_keywords: ["발표/공유 능력"],
        comment: "코드 리뷰 시 건설적인 피드백을 잘 제공하며 팀 협업에 큰 기여를 하고 있습니다.",
      },
      {
        evaluator: "동료 C",
        strength_keywords: ["문제 해결력", "꼼꼼함"],
        weakness_keywords: ["시간 관리"],
        comment: "API 설계 단계에서 엣지 케이스를 꼼꼼히 검토해 버그 발생을 사전에 방지하는 능력이 탁월합니다.",
      },
      {
        evaluator: "동료 D",
        strength_keywords: ["성장 의지", "전문성"],
        weakness_keywords: ["문서화 습관"],
        comment: "새로운 기술 스택 도입 시 솔선수범하여 학습하고 팀원들에게 공유해주는 모습이 인상적입니다.",
      },
      {
        evaluator: "동료 E",
        strength_keywords: ["책임감", "일정 준수"],
        weakness_keywords: ["의사소통 부족"],
        comment: "담당 모듈의 배포 일정을 항상 지키며 팀 전체 일정 관리에 도움이 됩니다.",
      },
    ],
  },
  {
    id: "2",
    name: "이서연",
    role: "UI/UX 디자이너",
    job_category: "design",
    evaluations: [
      {
        evaluator: "동료 A",
        strength_keywords: ["창의적 사고", "커뮤니케이션 능력"],
        weakness_keywords: ["시간 관리"],
        comment: "사용자 관점에서 혁신적인 디자인 솔루션을 제안하며 개발팀과의 소통도 원활하게 이루어집니다.",
      },
      {
        evaluator: "동료 B",
        strength_keywords: ["꼼꼼함", "전문성"],
        weakness_keywords: ["우선순위 조정 필요"],
        comment: "디자인 시스템 구축 시 세부적인 가이드라인까지 철저하게 관리해 개발팀의 작업 효율을 높였습니다.",
      },
      {
        evaluator: "동료 C",
        strength_keywords: ["팀워크", "창의적 사고"],
        weakness_keywords: ["시간 관리"],
        comment: "사용성 테스트 결과를 바탕으로 신속하게 디자인을 개선하는 반응 속도가 인상적입니다.",
      },
      {
        evaluator: "동료 D",
        strength_keywords: ["주도성", "전문성"],
        weakness_keywords: ["발표/공유 능력"],
        comment: "디자인 리뷰 시 명확한 근거를 바탕으로 의견을 피력하고 팀의 결정을 적극적으로 이끌어 나갑니다.",
      },
      {
        evaluator: "동료 E",
        strength_keywords: ["긍정적 에너지", "팀워크"],
        weakness_keywords: ["세부사항 주의 필요"],
        comment: "항상 긍정적인 태도로 팀 분위기를 좋게 만들고 협업 시 즐거운 환경을 만들어 줍니다.",
      },
    ],
  },
  {
    id: "3",
    name: "박지호",
    role: "프로덕트 매니저",
    job_category: "planning",
    evaluations: [
      {
        evaluator: "동료 A",
        strength_keywords: ["리더십", "커뮤니케이션 능력"],
        weakness_keywords: ["세부사항 주의 필요"],
        comment: "다양한 이해관계자들의 요구사항을 명확히 정리하고 팀 방향을 일관되게 이끌어 나가는 능력이 뛰어납니다.",
      },
      {
        evaluator: "동료 B",
        strength_keywords: ["주도성", "일정 준수"],
        weakness_keywords: ["피드백 수용"],
        comment: "스프린트 목표를 명확히 설정하고 팀이 일정 내에 목표를 달성할 수 있도록 적극적으로 지원합니다.",
      },
      {
        evaluator: "동료 C",
        strength_keywords: ["문제 해결력", "팀워크"],
        weakness_keywords: ["세부사항 주의 필요"],
        comment: "요구사항 정의 단계에서 비즈니스 목표와 사용자 니즈를 균형 있게 반영하는 능력이 탁월합니다.",
      },
      {
        evaluator: "동료 D",
        strength_keywords: ["커뮤니케이션 능력", "리더십"],
        weakness_keywords: ["시간 관리"],
        comment: "이해관계자 미팅에서 복잡한 내용을 쉽게 설명하고 모두의 합의를 이끌어내는 능력이 뛰어납니다.",
      },
      {
        evaluator: "동료 E",
        strength_keywords: ["성장 의지", "책임감"],
        weakness_keywords: ["우선순위 조정 필요"],
        comment: "새로운 시장 트렌드를 지속적으로 학습하고 이를 제품 전략에 반영하려는 노력이 돋보입니다.",
      },
    ],
  },
  {
    id: "4",
    name: "최수아",
    role: "데이터 분석가",
    job_category: "data",
    evaluations: [
      {
        evaluator: "동료 A",
        strength_keywords: ["전문성", "꼼꼼함"],
        weakness_keywords: ["의사소통 부족"],
        comment: "복잡한 데이터 분석 결과를 정확하게 해석하고 의사결정에 필요한 인사이트를 도출하는 능력이 탁월합니다.",
      },
      {
        evaluator: "동료 B",
        strength_keywords: ["문제 해결력", "성장 의지"],
        weakness_keywords: ["발표/공유 능력"],
        comment: "데이터 기반의 A/B 테스트 설계로 마케팅 캠페인 효율을 크게 개선하는 성과를 보여주었습니다.",
      },
      {
        evaluator: "동료 C",
        strength_keywords: ["책임감", "꼼꼼함"],
        weakness_keywords: ["의사소통 부족"],
        comment: "분석 대시보드를 꼼꼼하게 구축하여 팀 전체가 데이터를 쉽게 활용할 수 있게 도와주었습니다.",
      },
      {
        evaluator: "동료 D",
        strength_keywords: ["전문성", "팀워크"],
        weakness_keywords: ["자기 주도성 부족"],
        comment: "SQL 쿼리 최적화로 리포트 생성 시간을 50% 단축시키는 등 기술적 역량이 돋보입니다.",
      },
      {
        evaluator: "동료 E",
        strength_keywords: ["꼼꼼함", "일정 준수"],
        weakness_keywords: ["우선순위 조정 필요"],
        comment: "데이터 검증 과정에서 세밀한 확인을 통해 오류를 사전에 방지하는 꼼꼼한 업무 태도가 인상적입니다.",
      },
    ],
  },
  {
    id: "5",
    name: "정현우",
    role: "프론트엔드 개발자",
    job_category: "development",
    evaluations: [
      {
        evaluator: "동료 A",
        strength_keywords: ["팀워크", "커뮤니케이션 능력"],
        weakness_keywords: ["자기 주도성 부족"],
        comment: "디자이너와의 협업에서 UI 구현 시 세밀한 부분까지 맞춰주며 좋은 결과물을 만들어 냅니다.",
      },
      {
        evaluator: "동료 B",
        strength_keywords: ["창의적 사고", "문제 해결력"],
        weakness_keywords: ["문서화 습관"],
        comment: "웹 성능 최적화 작업에서 창의적인 접근으로 로딩 속도를 40% 개선하는 성과를 보여주었습니다.",
      },
      {
        evaluator: "동료 C",
        strength_keywords: ["긍정적 에너지", "팀워크"],
        weakness_keywords: ["세부사항 주의 필요"],
        comment: "팀 내 어려운 상황에서도 긍정적인 에너지로 분위기를 이끌어 팀원들의 사기를 높여줍니다.",
      },
      {
        evaluator: "동료 D",
        strength_keywords: ["성장 의지", "전문성"],
        weakness_keywords: ["시간 관리"],
        comment: "최신 프론트엔드 기술 트렌드를 빠르게 습득하고 적용하는 학습 능력이 인상적입니다.",
      },
      {
        evaluator: "동료 E",
        strength_keywords: ["책임감", "꼼꼼함"],
        weakness_keywords: ["협업 태도"],
        comment: "크로스브라우저 호환성 테스트를 철저히 수행하여 프로덕션 버그를 최소화하는 데 기여합니다.",
      },
    ],
  },
];
