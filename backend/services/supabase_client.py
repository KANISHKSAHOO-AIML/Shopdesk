import logging
from typing import Optional
from supabase import create_client, Client
from config import Config

logger = logging.getLogger(__name__)

_supabase_client: Optional[Client] = None
_supabase_admin_client: Optional[Client] = None


def get_supabase_client() -> Client:
    """
    Returns the singleton Supabase client initialized with the anonymous/public API key.
    Used for public or user-scoped operations with standard RLS enforcement.
    """
    global _supabase_client
    if _supabase_client is not None:
        return _supabase_client

    url = Config.SUPABASE_URL
    key = Config.SUPABASE_KEY

    if not url or not key:
        error_msg = "SUPABASE_URL and SUPABASE_KEY must be configured in environment variables."
        logger.error(error_msg)
        raise ValueError(error_msg)

    try:
        _supabase_client = create_client(url, key)
        logger.info("Initialized Supabase anon client successfully.")
        return _supabase_client
    except Exception as e:
        logger.exception("Failed to initialize Supabase client: %s", str(e))
        raise


def get_supabase_admin_client() -> Client:
    """
    Returns the singleton Supabase admin client initialized with the service role key.
    Used for backend services requiring administrative access, bypassing RLS, or managing auth users.
    """
    global _supabase_admin_client
    if _supabase_admin_client is not None:
        return _supabase_admin_client

    url = Config.SUPABASE_URL
    service_key = Config.SUPABASE_SERVICE_KEY or Config.SUPABASE_KEY

    if not url or not service_key:
        error_msg = "SUPABASE_URL and SUPABASE_SERVICE_KEY must be configured in environment variables."
        logger.error(error_msg)
        raise ValueError(error_msg)

    try:
        _supabase_admin_client = create_client(url, service_key)
        logger.info("Initialized Supabase service role client successfully.")
        return _supabase_admin_client
    except Exception as e:
        logger.exception("Failed to initialize Supabase admin client: %s", str(e))
        raise
