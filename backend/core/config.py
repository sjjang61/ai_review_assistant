from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]  # peerflow/


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # ── LLM 선택 ──────────────────────────────────────────
    llm_type: str = "claude"            # claude | gemini

    # ── Anthropic (Claude) ────────────────────────────────
    anthropic_api_key: Optional[str] = None
    anthropic_model: str = "claude-sonnet-4-6"

    # ── Google (Gemini) ───────────────────────────────────
    gemini_api_key: Optional[str] = None
    gemini_model: str = "gemini-2.0-flash"

    # ── PET (사내 LLM) ────────────────────────────────────
    pet_api_url: Optional[str] = None       # 예: http://pet-api.internal/v1
    pet_model_id: str = ""                  # 프롬프트 ID (숫자 문자열)
    pet_timeout: int = 60                   # 요청 타임아웃 (초)
    pet_is_production: bool = False         # 운영 환경 여부

    # ── 서버 ──────────────────────────────────────────────
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    cors_origins: str = "http://localhost:5173"

    def get_cors_origins(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",")]

    def validate_llm_config(self) -> None:
        """기동 시 선택된 LLM의 API 키가 설정됐는지 검증."""
        if self.llm_type == "claude":
            if not self.anthropic_api_key:
                raise ValueError("LLM_TYPE=claude 이지만 ANTHROPIC_API_KEY가 설정되지 않았습니다.")
        elif self.llm_type == "gemini":
            if not self.gemini_api_key:
                raise ValueError("LLM_TYPE=gemini 이지만 GEMINI_API_KEY가 설정되지 않았습니다.")
        elif self.llm_type == "pet":
            if not self.pet_api_url:
                raise ValueError("LLM_TYPE=pet 이지만 PET_API_URL이 설정되지 않았습니다.")
            if not self.pet_model_id:
                raise ValueError("LLM_TYPE=pet 이지만 PET_MODEL_ID가 설정되지 않았습니다.")
            if not self.pet_model_id.isdigit():
                raise ValueError(f"PET_MODEL_ID는 숫자여야 합니다. (현재값: {self.pet_model_id!r})")
        else:
            raise ValueError(f"지원하지 않는 LLM_TYPE: '{self.llm_type}' (claude | gemini | pet 중 선택)")


settings = Settings()
settings.validate_llm_config()
