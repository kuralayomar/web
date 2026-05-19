from pydantic_settings import BaseSettings
from pydantic import PostgresDsn, RedisDsn
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI Vision Platform"
    API_V1_STR: str = "/api/v1"
    
    # Auth
    SECRET_KEY: str = "super_secret_jwt_key_for_diploma_project_only"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7 # 7 days
    
    # Database
    POSTGRES_USER: str
    POSTGRES_PASSWORD: str
    POSTGRES_DB: str
    POSTGRES_HOST: str = "localhost" # Changed from "postgres" for local dev
    POSTGRES_PORT: int = 5432
    
    @property
    def DATABASE_URL(self) -> str:
        return f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
    
    # Redis
    REDIS_HOST: str = "localhost" # Changed from "redis"
    REDIS_PORT: int = 6379
    
    # Qdrant
    QDRANT_HOST: str = "localhost" # Changed from "qdrant"
    QDRANT_PORT: int = 6333
    
    # MinIO
    MINIO_ENDPOINT: str = "localhost:9000" # Changed from "minio"
    MINIO_ACCESS_KEY: str
    MINIO_SECRET_KEY: str
    MINIO_BUCKET_NAME: str = "vision-assets"
    
    # LLM
    OPENAI_API_KEY: Optional[str] = None
    
    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore" # Don't crash on extra env vars in .env file

settings = Settings()
