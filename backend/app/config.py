from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "12th History Learning Portal (Tamil Medium)"
    ENVIRONMENT: str = "development"
    FRONTEND_URL: str = "http://localhost:5173"

    DATABASE_URL: str = ""
    GOOGLE_CLIENT_ID: str = ""

    JWT_SECRET_KEY: str = "dev-insecure-secret-change-in-env"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    ENABLE_DEV_LOGIN: bool = False

    @property
    def resolved_database_url(self) -> str:
        url = (self.DATABASE_URL or "").strip()
        if not url:
            return f"sqlite:///{BASE_DIR / 'history_app.db'}"
        # Normalize legacy postgres:// scheme used by some PaaS providers
        if url.startswith("postgres://"):
            url = "postgresql://" + url[len("postgres://"):]
        return url

    @property
    def cors_origins(self) -> list[str]:
        origins = [
            o.strip().rstrip("/")
            for o in self.FRONTEND_URL.split(",")
            if o.strip()
        ]
        for local_origin in ("http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:4173"):
            if local_origin not in origins:
                origins.append(local_origin)
        return origins


@lru_cache
def get_settings() -> Settings:
    return Settings()
