"""Application configuration loaded from environment variables."""

from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized settings for EduQuiz Portal API."""

    app_name: str = "EduQuiz Portal API"
    environment: str = "development"
    frontend_url: str = "http://localhost:5173"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Supabase
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""

    # Google Gemini AI
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"

    # Rate limits
    ai_chat_rate_limit_per_min: int = 20
    ai_generator_rate_limit_per_min: int = 10

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def allowed_origins(self) -> List[str]:
        """Build deduplicated list of allowed CORS origins."""
        origins = {
            origin.strip().rstrip("/")
            for origin in self.cors_origins.split(",")
            if origin.strip()
        }
        if self.frontend_url:
            origins.add(self.frontend_url.strip().rstrip("/"))
        return sorted(origins)

    @property
    def supabase_configured(self) -> bool:
        """Return True when Supabase URL and service role key are set."""
        url = self.supabase_url.strip().lower()
        key = self.supabase_service_role_key.strip().lower()
        return bool(
            url
            and key
            and "your-project" not in url
            and "your_project" not in url
            and "your-" not in key
            and "your_" not in key
        )

    @property
    def gemini_configured(self) -> bool:
        """Return True when a Gemini API key is configured."""
        key = self.gemini_api_key.strip().lower()
        return bool(key and "your-gemini" not in key and "your_gemini" not in key)


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
