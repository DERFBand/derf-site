from __future__ import annotations

import os
from pathlib import Path

from pydantic import BaseSettings

BASE_DIR = str(Path(__file__).resolve().parents[2])
DEV_SIGNING_KEY_PLACEHOLDER = "please-change-this-secret-key"


class Settings(BaseSettings):
    PROJECT_NAME: str = "D.E.R.F. Backend"
    DATABASE_URL: str = "postgresql+asyncpg://derf:derf@localhost:5432/derf"
    REDIS_URL: str = "redis://localhost:6379/0"
    SECRET_KEY: str = DEV_SIGNING_KEY_PLACEHOLDER
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    ALGORITHM: str = "HS256"
    MEDIA_ROOT: str = os.getenv("MEDIA_ROOT", str(Path(BASE_DIR) / "media"))
    STATIC_ROOT: str = os.getenv("STATIC_ROOT", str(Path(BASE_DIR) / "static"))
    FRONTEND_URL: str = "http://localhost:3000"
    BACKEND_CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"
    HOST: str = "127.0.0.1"
    PORT: int = 8000
    VK_APP_ID: str | None = None
    VK_APP_SECRET: str | None = None
    VK_REDIRECT_URI: str | None = None

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.BACKEND_CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def uses_default_secret_key(self) -> bool:
        return not self.SECRET_KEY or self.SECRET_KEY == DEV_SIGNING_KEY_PLACEHOLDER

    @property
    def vk_login_configured(self) -> bool:
        return bool(self.VK_APP_ID and self.VK_APP_SECRET and self.VK_REDIRECT_URI)

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
