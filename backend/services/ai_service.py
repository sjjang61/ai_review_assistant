import json
import asyncio
import logging
import httpx
import anthropic
from google import genai
from google.genai import types as genai_types
from datetime import datetime
from backend.core.config import settings
from backend.models.schemas import (
    FeedbackRequest, FeedbackResponse, FeedbackSection,
    AggregateRequest, AggregateResponse,
    JOB_CATEGORY_CONTEXT,
)

logger = logging.getLogger(__name__)

# ── 클라이언트 초기화 (API 키가 설정된 LLM은 모두 초기화) ──────
# 폴백을 위해 두 클라이언트를 모두 준비해둠
_claude_client: anthropic.Anthropic | None = None
_gemini_client: genai.Client | None = None

if settings.anthropic_api_key:
    _claude_client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

if settings.gemini_api_key:
    _gemini_client = genai.Client(api_key=settings.gemini_api_key)

# ── 공통 프롬프트 ─────────────────────────────────────────────
SYSTEM_PROMPT = """당신은 기업 HR 전문가이자 피드백 코치입니다.
동료 성과 평가 피드백을 작성하는 사람을 돕고 있습니다.

피드백 작성 원칙:
1. 구체적인 업무 상황과 행동을 기반으로 작성하세요
2. 단순 칭찬/비판이 아닌, 조직과 팀에 미치는 영향을 포함하세요
3. 단점은 성장 가능성 관점에서 건설적으로 서술하세요
4. 자연스럽고 진정성 있는 문체를 유지하세요
5. 각 피드백 섹션은 3~5문장의 풍부한 내용으로 작성하세요
6. 평가 대상자의 직군(직무 특성)에 맞는 구체적인 업무 사례와 용어를 사용하세요
7. 반드시 JSON 형식으로만 응답하세요"""


def build_user_prompt(req: FeedbackRequest) -> str:
    strength_kws = ", ".join(req.strength_keywords) if req.strength_keywords else "없음"
    weakness_kws = ", ".join(req.weakness_keywords) if req.weakness_keywords else "없음"
    job_ctx = JOB_CATEGORY_CONTEXT.get(req.job_category.value, JOB_CATEGORY_CONTEXT["other"])

    base = f"""다음 정보를 바탕으로 동료 평가 피드백을 생성해 주세요.

## 평가 대상자 정보
- 이름: {req.reviewee_name}
- 직책/역할: {req.reviewee_role}
- 직군 맥락: {job_ctx}
- 관계: {req.relationship}
- 피드백 톤: {req.tone}
{f"- 추가 맥락: {req.context}" if req.context else ""}

## 선택된 키워드
- 장점: {strength_kws}
- 개선 필요: {weakness_kws}

## 작성 지침
직군 맥락에 맞는 구체적 업무 상황(예: 코드 리뷰, 기획 회의, 디자인 피드백, 데이터 분석 등)을 피드백에 자연스럽게 녹여주세요.

## 응답 형식 (JSON)
{{
  "strengths_content": "장점 키워드들을 기반으로 해당 직군의 실제 업무 사례를 포함한 피드백 문단 (3~5문장)",
  "weaknesses_content": "개선점 키워드들을 기반으로 해당 직군 맥락에서 건설적이고 성장 지향적인 피드백 문단 (3~5문장)",
  "summary": "이 동료에 대한 전체적인 한 줄 평가 요약"
}}

JSON만 출력하고 다른 텍스트는 포함하지 마세요."""

    if req.user_feedback:
        base += f"""

---

## 이전에 생성된 피드백
[장점]
{req.previous_strengths or "(없음)"}

[개선점]
{req.previous_weaknesses or "(없음)"}

## 사용자 수정 요청
{req.user_feedback}

위의 수정 요청을 반드시 반영하여 피드백 전체를 다시 작성해 주세요. JSON만 출력하세요."""

    return base


def _parse_llm_response(raw: str, provider: str) -> dict:
    """LLM 응답에서 JSON 펜스를 제거하고 파싱합니다."""
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    try:
        return json.loads(raw.strip())
    except json.JSONDecodeError as e:
        logger.error("[%s] JSON 파싱 실패 — raw=%s error=%s", provider, raw[:500], e)
        raise ValueError(f"{provider} 응답을 JSON으로 파싱하지 못했습니다: {e}") from e


def _build_response(req: FeedbackRequest, parsed: dict) -> FeedbackResponse:
    return FeedbackResponse(
        reviewee_name=req.reviewee_name,
        strengths=FeedbackSection(
            title="장점",
            keywords=req.strength_keywords,
            content=parsed["strengths_content"],
        ),
        weaknesses=FeedbackSection(
            title="개선점",
            keywords=req.weakness_keywords,
            content=parsed["weaknesses_content"],
        ),
        summary=parsed["summary"],
        generated_at=datetime.now().isoformat(),
    )


# ── Claude 프로바이더 ─────────────────────────────────────────
def _call_claude(req: FeedbackRequest) -> FeedbackResponse:
    logger.info("[Claude] API 호출 — model=%s, reviewee=%s, job=%s",
                settings.anthropic_model, req.reviewee_name, req.job_category)
    try:
        message = _claude_client.messages.create(  # type: ignore[union-attr]
            model=settings.anthropic_model,
            max_tokens=1500,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": build_user_prompt(req)}],
        )
    except anthropic.APIStatusError as e:
        logger.error("[Claude] API 오류 — status=%s body=%s", e.status_code, e.body)
        raise
    except anthropic.APIConnectionError as e:
        logger.error("[Claude] 연결 오류: %s", e)
        raise

    raw = message.content[0].text
    logger.debug("[Claude] 원본 응답: %s", raw[:200])
    parsed = _parse_llm_response(raw, "Claude")
    logger.info("[Claude] 피드백 생성 완료 — reviewee=%s", req.reviewee_name)
    return _build_response(req, parsed)


# ── Gemini 프로바이더 ─────────────────────────────────────────
def _call_gemini(req: FeedbackRequest) -> FeedbackResponse:
    logger.info("[Gemini] API 호출 — model=%s, reviewee=%s, job=%s",
                settings.gemini_model, req.reviewee_name, req.job_category)
    try:
        response = _gemini_client.models.generate_content(  # type: ignore[union-attr]
            model=settings.gemini_model,
            contents=build_user_prompt(req),
            config=genai_types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                max_output_tokens=1500,
            ),
        )
    except Exception as e:
        logger.error("[Gemini] API 오류: %s", e)
        raise

    raw = response.text or ""
    logger.debug("[Gemini] 원본 응답: %s", raw[:200])
    parsed = _parse_llm_response(raw, "Gemini")
    logger.info("[Gemini] 피드백 생성 완료 — reviewee=%s", req.reviewee_name)
    return _build_response(req, parsed)


# ── PET (사내 LLM) 프로바이더 ────────────────────────────────
def _call_pet(req: FeedbackRequest) -> FeedbackResponse:
    logger.info("[PET] API 호출 — model_id=%s, reviewee=%s, job=%s",
                settings.pet_model_id, req.reviewee_name, req.job_category)

    chat_url = f"{settings.pet_api_url.rstrip('/')}/chat/completions"  # type: ignore[union-attr]
    payload = {
        "is_production": settings.pet_is_production,
        "prompt_id": int(settings.pet_model_id),
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user",   "content": build_user_prompt(req)},
        ],
    }

    try:
        with httpx.Client(timeout=settings.pet_timeout) as client:
            resp = client.post(
                chat_url,
                content=json.dumps(payload),
                headers={"Content-Type": "application/json"},
            )
            resp.raise_for_status()
    except httpx.HTTPStatusError as e:
        logger.error("[PET] HTTP 오류 — status=%s body=%s",
                     e.response.status_code, e.response.text[:300])
        raise
    except httpx.RequestError as e:
        logger.error("[PET] 연결 오류 — url=%s error=%s", chat_url, e)
        raise

    try:
        body = resp.json()
        raw: str = body["res"]["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as e:
        logger.error("[PET] 응답 구조 파싱 실패 — error=%s raw=%s", e, resp.text[:500])
        raise ValueError(f"PET 응답 구조가 예상과 다릅니다: {e}") from e

    logger.debug("[PET] 원본 응답: %s", raw[:200])
    parsed = _parse_llm_response(raw, "PET")
    logger.info("[PET] 피드백 생성 완료 — reviewee=%s", req.reviewee_name)
    return _build_response(req, parsed)


# ── 라우터 ────────────────────────────────────────────────────
_PROVIDERS = {
    "claude": _call_claude,
    "gemini": _call_gemini,
    "pet":    _call_pet,
}


_CLAUDE_BILLING_ERRORS = ("credit balance is too low", "payment required")


def _is_claude_billing_error(e: anthropic.APIStatusError) -> bool:
    return e.status_code in (400, 402) and any(
        msg in str(e.body) for msg in _CLAUDE_BILLING_ERRORS
    )


def _call_api(req: FeedbackRequest) -> FeedbackResponse:
    provider_fn = _PROVIDERS[settings.llm_type]
    try:
        return provider_fn(req)
    except anthropic.APIStatusError as e:
        # Claude 크레딧 부족 시 Gemini로 자동 폴백
        if settings.llm_type == "claude" and _is_claude_billing_error(e) and _gemini_client:
            logger.warning(
                "[Fallback] Claude 크레딧 부족(status=%s) → Gemini(%s)로 자동 전환",
                e.status_code, settings.gemini_model,
            )
            return _call_gemini(req)
        raise


async def generate_feedback(req: FeedbackRequest) -> FeedbackResponse:
    return await asyncio.to_thread(_call_api, req)


# ── 평가자(팀장)용 취합 평가 ──────────────────────────────────────────

AGGREGATE_SYSTEM_PROMPT = """당신은 팀장입니다. 여러 동료의 평가를 종합하여 공식적이고 균형 잡힌 성과 평가 피드백을 작성합니다.

작성 원칙:
1. 여러 동료가 공통으로 언급한 강점과 개선점을 중심으로 서술하세요
2. 특정 평가자의 주관적 표현보다 객관적·행동 중심 언어를 사용하세요
3. 개선점은 성장 가능성 관점에서 건설적으로 서술하세요
4. 직군 맥락에 맞는 구체적 업무 용어를 사용하세요
5. 반드시 JSON 형식으로만 응답하세요"""


def build_aggregate_prompt(req: AggregateRequest) -> str:
    job_ctx = JOB_CATEGORY_CONTEXT.get(req.job_category.value, JOB_CATEGORY_CONTEXT["other"])

    evals_text = ""
    for i, ev in enumerate(req.peer_evaluations, 1):
        s_kws = ", ".join(ev.strength_keywords) if ev.strength_keywords else "없음"
        w_kws = ", ".join(ev.weakness_keywords) if ev.weakness_keywords else "없음"
        evals_text += f"""
[동료 평가 {i} — {ev.evaluator}]
장점 키워드: {s_kws}
개선점 키워드: {w_kws}
코멘트: {ev.comment or "없음"}
"""

    base = f"""다음은 {req.reviewee_name}({req.reviewee_role})에 대한 {len(req.peer_evaluations)}명의 동료 평가 결과입니다.

직군 맥락: {job_ctx}

{evals_text}
위 동료 평가들을 종합하여 팀장 관점의 성과 평가 피드백을 작성해 주세요.

## 응답 형식 (JSON)
{{
  "strengths_summary": "여러 동료 평가에서 도출된 핵심 강점을 종합한 피드백 문단 (3~5문장)",
  "weaknesses_summary": "여러 동료 평가에서 도출된 주요 개선점을 성장 관점으로 서술한 문단 (3~5문장)",
  "overall_comment": "전체 성과에 대한 팀장 관점의 종합 평가 (2~3문장)",
  "summary": "한 줄 종합 평가 요약"
}}

JSON만 출력하고 다른 텍스트는 포함하지 마세요."""

    if req.user_feedback:
        base += f"""

---

## 이전에 생성된 평가 내용
{req.previous_content or "(없음)"}

## 수정 요청
{req.user_feedback}

위의 수정 요청을 반드시 반영하여 전체 내용을 다시 작성해 주세요. JSON만 출력하세요."""

    return base


def _call_llm_raw(system_prompt: str, user_prompt: str) -> str:
    """선택된 LLM provider로 raw text 응답을 반환합니다."""
    if settings.llm_type == "claude":
        msg = _claude_client.messages.create(  # type: ignore[union-attr]
            model=settings.anthropic_model,
            max_tokens=2000,
            system=system_prompt,
            messages=[{"role": "user", "content": user_prompt}],
        )
        return msg.content[0].text

    if settings.llm_type == "gemini":
        resp = _gemini_client.models.generate_content(  # type: ignore[union-attr]
            model=settings.gemini_model,
            contents=user_prompt,
            config=genai_types.GenerateContentConfig(
                system_instruction=system_prompt,
                max_output_tokens=2000,
            ),
        )
        return resp.text or ""

    if settings.llm_type == "pet":
        chat_url = f"{settings.pet_api_url.rstrip('/')}/chat/completions"  # type: ignore[union-attr]
        payload = {
            "is_production": settings.pet_is_production,
            "prompt_id": int(settings.pet_model_id),
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user",   "content": user_prompt},
            ],
        }
        with httpx.Client(timeout=settings.pet_timeout) as client:
            resp = client.post(
                chat_url,
                content=json.dumps(payload),
                headers={"Content-Type": "application/json"},
            )
            resp.raise_for_status()
        body = resp.json()
        return body["res"]["choices"][0]["message"]["content"]

    raise ValueError(f"Unknown llm_type: {settings.llm_type}")


def _generate_aggregate(req: AggregateRequest) -> AggregateResponse:
    logger.info("[Aggregate] 취합 평가 생성 — reviewee=%s, peers=%d",
                req.reviewee_name, len(req.peer_evaluations))
    user_prompt = build_aggregate_prompt(req)
    raw = _call_llm_raw(AGGREGATE_SYSTEM_PROMPT, user_prompt)
    parsed = _parse_llm_response(raw, "Aggregate")
    logger.info("[Aggregate] 생성 완료 — reviewee=%s", req.reviewee_name)
    return AggregateResponse(
        reviewee_name=req.reviewee_name,
        strengths_summary=parsed["strengths_summary"],
        weaknesses_summary=parsed["weaknesses_summary"],
        overall_comment=parsed["overall_comment"],
        summary=parsed["summary"],
        generated_at=datetime.now().isoformat(),
    )


async def generate_aggregate_feedback(req: AggregateRequest) -> AggregateResponse:
    return await asyncio.to_thread(_generate_aggregate, req)
