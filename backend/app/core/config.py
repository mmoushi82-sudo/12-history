from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(PROJECT_ROOT / ".env", BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Tamil Nadu 12th History Exam & Learning Platform API"
    environment: str = "development"
    debug: bool = False

    # Database: Neon / Supabase PostgreSQL URL, or leave empty for local SQLite
    database_url: str = ""

    # Optional Redis URL for distributed caching (falls back to fast in-memory TTL cache if empty)
    redis_url: str = ""

    # Google OAuth 2.0 Web Client ID & JWT settings
    google_client_id: str = ""
    jwt_secret_key: str = "dev-insecure-secret-change-in-env"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7  # 7 days

    # Comma-separated list of admin email addresses automatically promoted on login
    admin_emails: str = ""

    # Development-only auth bypass for local testing/automated tests (NEVER enable in production!)
    enable_dev_login: bool = False
    allow_dev_auth: bool = False

    # CORS origins (comma-separated)
    frontend_url: str = "http://localhost:5173"
    allowed_origins: str = ""

    # Rate limit (requests per minute per IP)
    rate_limit_per_minute: int = 180

    # Seed file path
    seed_master_json: str = str(BACKEND_DIR / "data" / "questions_seed.json")
    extraction_report_json: str = str(BACKEND_DIR / "data" / "extraction_completeness_report.json")

    @property
    def resolved_database_url(self) -> str:
        url = (self.database_url or "").strip()
        if not url:
            return f"sqlite:///{(BACKEND_DIR / 'history_app.db').as_posix()}"
        if url.startswith("postgres://"):
            return "postgresql://" + url[len("postgres://"):]
        return url

    @property
    def cors_origins(self) -> list[str]:
        origins: list[str] = []
        for raw in (self.frontend_url, self.allowed_origins):
            for o in raw.split(","):
                cleaned = o.strip().rstrip("/")
                if cleaned and cleaned not in origins:
                    origins.append(cleaned)
        for local_origin in ("http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4173"):
            if local_origin not in origins:
                origins.append(local_origin)
        return origins

    @property
    def admin_email_set(self) -> set[str]:
        return {e.strip().lower() for e in self.admin_emails.split(",") if e.strip()}

    @property
    def is_postgres(self) -> bool:
        url = self.resolved_database_url
        return url.startswith("postgresql") or url.startswith("postgres://")

    @property
    def dev_auth_enabled(self) -> bool:
        return bool(self.enable_dev_login or self.allow_dev_auth)


@lru_cache
def get_settings() -> Settings:
    return Settings()
