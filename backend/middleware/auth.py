import functools
import logging
from typing import List, Union, Callable
import jwt
from flask import request, jsonify, g
from config import Config
from services.supabase_client import get_supabase_admin_client

logger = logging.getLogger(__name__)


def extract_bearer_token() -> Union[str, None]:
    """Extracts Bearer token from Authorization header."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header:
        return None
    parts = auth_header.split()
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return None


def get_user_profile(user_id: str, email: str = "") -> dict:
    """
    Fetches the profile for the given user ID from the profiles table.
    If the profile does not exist, attempts to create one with default role.
    """
    admin_client = get_supabase_admin_client()
    try:
        res = admin_client.table("profiles").select("*").eq("id", user_id).execute()
        if res.data and len(res.data) > 0:
            return res.data[0]
    except Exception as e:
        logger.warning("Failed to query profile for user %s: %s", user_id, str(e))

    # If not found in profiles table, create default profile
    try:
        new_profile = {
            "id": user_id,
            "email": email or f"{user_id}@inventory.local",
            "full_name": email.split("@")[0] if email else "User",
            "role": "staff"
        }
        insert_res = admin_client.table("profiles").insert(new_profile).execute()
        if insert_res.data and len(insert_res.data) > 0:
            return insert_res.data[0]
        return new_profile
    except Exception as e:
        logger.warning("Could not auto-insert profile for user %s: %s", user_id, str(e))
        return {
            "id": user_id,
            "email": email,
            "full_name": email.split("@")[0] if email else "User",
            "role": "staff"
        }


def verify_supabase_token(token: str) -> dict:
    """
    Validates token via PyJWT (if JWT_SECRET is configured) and/or
    Supabase auth.get_user(token). Returns a dictionary representing the user.
    """
    user_info = None

    # Option 1: Supabase Auth API verification
    try:
        admin_client = get_supabase_admin_client()
        user_response = admin_client.auth.get_user(token)
        if user_response and getattr(user_response, "user", None):
            user = user_response.user
            user_info = {
                "id": str(user.id),
                "email": getattr(user, "email", "") or "",
                "user_metadata": getattr(user, "user_metadata", {}) or {}
            }
    except Exception as auth_err:
        logger.debug("Supabase auth.get_user check: %s", str(auth_err))

    # Option 2: Fallback / PyJWT verification if JWT_SECRET is present
    if not user_info and Config.JWT_SECRET:
        try:
            # Allow leeway for clock skew and handle both HS256 / Supabase defaults
            payload = jwt.decode(
                token,
                Config.JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False}
            )
            user_id = payload.get("sub")
            if user_id:
                user_info = {
                    "id": user_id,
                    "email": payload.get("email", ""),
                    "user_metadata": payload.get("user_metadata", {})
                }
        except (jwt.ExpiredSignatureError, jwt.InvalidTokenError) as jwt_err:
            logger.warning("PyJWT verification failed: %s", str(jwt_err))

    if not user_info:
        raise ValueError("Invalid, expired, or unverified authentication token")

    # Fetch database profile containing RBAC role
    profile = get_user_profile(user_info["id"], user_info["email"])

    # Merge metadata if needed
    merged_user = {
        "id": user_info["id"],
        "email": profile.get("email") or user_info["email"],
        "full_name": profile.get("full_name") or "",
        "role": profile.get("role", "staff"),
        "avatar_url": profile.get("avatar_url"),
        "created_at": profile.get("created_at"),
        "updated_at": profile.get("updated_at")
    }

    return merged_user


def require_auth(f: Callable) -> Callable:
    """
    Decorator to require authentication.
    Validates Supabase JWT, extracts user info, attaches to g.user and request.user.
    """
    @functools.wraps(f)
    def decorated_function(*args, **kwargs):
        token = extract_bearer_token()
        if not token:
            return jsonify({
                "success": False,
                "error": "Missing or malformed Authorization header. Expected 'Bearer <token>'."
            }), 401

        try:
            user = verify_supabase_token(token)
            g.user = user
            setattr(request, "user", user)
        except Exception as e:
            logger.warning("Authentication failure: %s", str(e))
            return jsonify({
                "success": False,
                "error": "Authentication failed: Invalid or expired token."
            }), 401

        return f(*args, **kwargs)

    return decorated_function


def require_role(roles: List[str]) -> Callable:
    """
    Decorator to enforce Role-Based Access Control (RBAC).
    Checks that the authenticated user has one of the required roles.
    """
    def decorator(f: Callable) -> Callable:
        @functools.wraps(f)
        @require_auth
        def decorated_function(*args, **kwargs):
            user = getattr(g, "user", None)
            if not user:
                return jsonify({
                    "success": False,
                    "error": "Authentication required."
                }), 401

            user_role = user.get("role", "staff")
            if user_role not in roles:
                logger.warning(
                    "Forbidden access attempt by user %s (role: %s, required: %s)",
                    user.get("id"), user_role, roles
                )
                return jsonify({
                    "success": False,
                    "error": f"Forbidden: This resource requires one of the following roles: {', '.join(roles)}."
                }), 403

            return f(*args, **kwargs)

        return decorated_function

    return decorator


def require_admin(f: Callable) -> Callable:
    """
    Decorator shortcut to require 'admin' role.
    """
    return require_role(["admin"])(f)
