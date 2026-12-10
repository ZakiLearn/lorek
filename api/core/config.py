from pydantic_settings import BaseSettings, SettingsConfigDict


def normalize_pg_url(url: str) -> str:
    """Ensure SQLAlchemy uses psycopg v3 driver even if env has postgresql:// or postgres://."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    DATABASE_URL: str = ""
    DIRECT_URL: str = ""
    JWT_SECRET: str = "dev-secret-change-me"

    MAGMA_BASE_URL: str = "https://vsi.esdm.go.id/data"
    MAGMA_APP_ID: str = ""
    MAGMA_SECRET_KEY: str = ""
    MAGMA_CACHE_TTL_SECONDS: int = 90
    USE_MOCK_MAGMA: bool = False

    CORS_ORIGINS: str = "http://localhost:5173"

    @property
    def sqlalchemy_database_url(self) -> str:
        return normalize_pg_url(self.DATABASE_URL)

    @property
    def sqlalchemy_direct_url(self) -> str:
        return normalize_pg_url(self.DIRECT_URL or self.DATABASE_URL)

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


settings = Settings()
