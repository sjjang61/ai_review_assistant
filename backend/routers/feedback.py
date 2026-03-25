import logging
from fastapi import APIRouter, HTTPException
from backend.models.schemas import FeedbackRequest, FeedbackResponse, AggregateRequest, AggregateResponse
from backend.services.ai_service import generate_feedback, generate_aggregate_feedback

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/feedback", tags=["feedback"])

# 사전 정의 키워드 목록
KEYWORDS = {
    "strengths": [
        {"id": "s1",  "label": "커뮤니케이션 능력", "type": "strength"},
        {"id": "s2",  "label": "문제 해결력",       "type": "strength"},
        {"id": "s3",  "label": "책임감",             "type": "strength"},
        {"id": "s4",  "label": "팀워크",             "type": "strength"},
        {"id": "s5",  "label": "창의적 사고",        "type": "strength"},
        {"id": "s6",  "label": "주도성",             "type": "strength"},
        {"id": "s7",  "label": "전문성",             "type": "strength"},
        {"id": "s8",  "label": "성장 의지",          "type": "strength"},
        {"id": "s9",  "label": "꼼꼼함",             "type": "strength"},
        {"id": "s10", "label": "리더십",             "type": "strength"},
        {"id": "s11", "label": "긍정적 에너지",      "type": "strength"},
        {"id": "s12", "label": "일정 준수",          "type": "strength"},
    ],
    "weaknesses": [
        {"id": "w1",  "label": "의사소통 부족",      "type": "weakness"},
        {"id": "w2",  "label": "우선순위 조정 필요", "type": "weakness"},
        {"id": "w3",  "label": "시간 관리",          "type": "weakness"},
        {"id": "w4",  "label": "세부사항 주의 필요", "type": "weakness"},
        {"id": "w5",  "label": "협업 태도",          "type": "weakness"},
        {"id": "w6",  "label": "피드백 수용",        "type": "weakness"},
        {"id": "w7",  "label": "자기 주도성 부족",   "type": "weakness"},
        {"id": "w8",  "label": "문서화 습관",        "type": "weakness"},
        {"id": "w9",  "label": "갈등 관리",          "type": "weakness"},
        {"id": "w10", "label": "발표/공유 능력",     "type": "weakness"},
    ],
}


@router.get("/keywords")
async def get_keywords():
    return KEYWORDS


@router.post("/generate", response_model=FeedbackResponse)
async def create_feedback(request: FeedbackRequest):
    try:
        return await generate_feedback(request)
    except Exception as e:
        logger.exception("피드백 생성 중 오류 발생")
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/aggregate", response_model=AggregateResponse)
async def create_aggregate_feedback(request: AggregateRequest):
    try:
        return await generate_aggregate_feedback(request)
    except Exception as e:
        logger.exception("취합 평가 생성 중 오류 발생")
        raise HTTPException(status_code=500, detail=str(e))
