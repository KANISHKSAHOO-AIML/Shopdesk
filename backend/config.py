import os
from pathlib import Path
from dotenv import load_dotenv

# Locate and load .env file from the current directory or parent directory
BASE_DIR = Path(__file__).resolve().parent
dotenv_path = BASE_DIR / '.env'
if dotenv_path.exists():
    load_dotenv(dotenv_path=dotenv_path)
else:
    load_dotenv()


class Config:
    """Base configuration settings."""
    # Supabase Configuration
    SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
    SUPABASE_KEY = os.getenv("SUPABASE_KEY", "").strip()
    SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY", "").strip()
    JWT_SECRET = os.getenv("JWT_SECRET", "").strip()

    # Flask Configuration
    FLASK_ENV = os.getenv("FLASK_ENV", "development").strip().lower()
    FLASK_PORT = int(os.getenv("FLASK_PORT", 5000))
    DEBUG = FLASK_ENV == "development"
    TESTING = False

    # CORS Configuration
    CORS_ORIGINS = os.getenv("CORS_ORIGINS", "*").split(",")

    # Pagination Defaults
    DEFAULT_PAGE = 1
    DEFAULT_PER_PAGE = 20
    MAX_PER_PAGE = 100

    @classmethod
    def validate(cls):
        """Validates that necessary configuration keys are set."""
        missing = []
        if not cls.SUPABASE_URL:
            missing.append("SUPABASE_URL")
        if not cls.SUPABASE_KEY:
            missing.append("SUPABASE_KEY")
        if not cls.SUPABASE_SERVICE_KEY:
            missing.append("SUPABASE_SERVICE_KEY")
        return missing


class DevelopmentConfig(Config):
    DEBUG = True


class ProductionConfig(Config):
    DEBUG = False


class TestingConfig(Config):
    TESTING = True
    DEBUG = True


config_by_name = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig,
}

current_config = config_by_name.get(os.getenv("FLASK_ENV", "development").lower(), DevelopmentConfig)
