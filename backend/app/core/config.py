from __future__ import annotations

import os
from typing import List

from pydantic import BaseSettings, validator

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(__file__)))
DEFAULT_SECRET_KEY = "please-change-this-secret-key"


class Settings(BaseSettings):
    PROJECT_NAME: str = "D.E.R.F. Backend"
    DATABASE_URL: str = "postgresql+asyncpg://derf:derf@localhost:5432/derf"
    REDIS_URL: str = "redis://localhost:6379/0"
    SECRET_KEY: str = DEFAULT_SECRET_KEY
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    ALGORITHM: str = "HS256"
    MEDIA_ROOT: str = os.getenv("MEDIA_ROOT", os.path.join(BASE_DIR, "media"))
    STATIC_ROOT: str = os.getenv("STATIC_ROOT", os.path.join(BASE_DIR, "static"))
    FRONTEND_URL: str = "http://localhost:3000"
    BACKEND_CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    @validator("SECRET_KEY")
    def secret_key_must_not_be_the_default(cls, value: str) -> str:
        if not value or value == DEFAULT_SECRET_KEY:
            raise ValueError("SECRET_KEY must be set to a non-default value")
        return value

    @property
    def cors_origins(self) -> List[str]:
        return [origin.strip() for origin in self.BACKEND_CORS_ORIGINS.split(",") if origin.strip()]

    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
