import os
from pydantic_settings import BaseSettings, SettingsConfigDict

base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
env_file_path = os.path.join(base_dir, ".env")

class Settings(BaseSettings):
    MONGO_URL: str = "mongodb://localhost:27017"
    DB_NAME: str = "scip_db"
    SECRET_KEY: str = "supersecretconstructionintelligenceplatformkey"
    ANTHROPIC_API_KEY: str = "mock_key"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours

    model_config = SettingsConfigDict(
        env_file=env_file_path,
        extra="ignore"
    )

settings = Settings()


