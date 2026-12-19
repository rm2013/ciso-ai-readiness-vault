"""Environment-backed application configuration."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(__file__).resolve().parent / "corpus" / "data"

load_dotenv(BACKEND_DIR / ".env")


def _as_bool(value: str | None, default: bool) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    """Runtime settings. Defaults deliberately keep the demo in MOCK mode."""

    mock_mode: bool
    subq_api_key: str
    subq_base_url: str
    subq_model: str
    cors_origins: tuple[str, ...]

    @property
    def live_subq_enabled(self) -> bool:
        return (not self.mock_mode) and bool(self.subq_api_key)

    @property
    def mode_label(self) -> str:
        return "LIVE_SUBQ" if self.live_subq_enabled else "MOCK"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    origins = os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    )
    return Settings(
        mock_mode=_as_bool(os.getenv("MOCK_MODE"), True),
        subq_api_key=os.getenv("SUBQ_API_KEY", "").strip(),
        subq_base_url=os.getenv("SUBQ_BASE_URL", "https://api.subq.ai/v1").rstrip("/"),
        subq_model=os.getenv("SUBQ_MODEL", "subq-savant-1.4"),
        cors_origins=tuple(
            origin.strip() for origin in origins.split(",") if origin.strip()
        ),
    )
