from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]  # points to backend dir
PROJECT_ROOT = Path(__file__).resolve().parents[3]  # points to project root


class Settings(BaseSettings):
    app_name: str = "AI-Powered Document Analysis & Extraction API"
    app_env: str = "development"
    api_prefix: str = "/api"
    cors_origins: str = "http://localhost:3000"

    # Use forward slashes for sqlite URL
    database_url: str = f"sqlite:///{(BACKEND_ROOT / 'data' / 'documents.db').as_posix()}"
    upload_dir: Path = BACKEND_ROOT / "uploads"
    max_file_size_mb: int = 25
    allowed_extensions: str = ".pdf,.docx,.png,.jpg,.jpeg"
    ocr_language: str = "eng"
    tesseract_cmd: str | None = None

    ai_provider: str = "auto"
    openai_api_key: str | None = None
    openai_model: str = "gpt-4-mini"
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-2.5-flash"

    # API authentication
    api_key_required: bool = False
    api_key: str | None = None

    analysis_excerpt_chars: int = 12000
    chunk_size: int = 1400
    chunk_overlap: int = 180
    question_context_chunks: int = 3

    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @field_validator("upload_dir", mode="before")
    @classmethod
    def resolve_upload_dir(cls, value: str | Path) -> Path:
        path = Path(value)
        if not path.is_absolute():
            path = (PROJECT_ROOT / path).resolve()
        return path

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def allowed_extensions_set(self) -> set[str]:
        normalized: set[str] = set()
        for ext in self.allowed_extensions.split(","):
            clean = ext.strip().lower()
            if not clean:
                continue
            normalized.add(clean if clean.startswith(".") else f".{clean}")
        return normalized


@lru_cache
def get_settings() -> Settings:
    return Settings()
