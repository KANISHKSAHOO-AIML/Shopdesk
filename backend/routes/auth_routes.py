import re
import math
import logging
from flask import Blueprint, request, jsonify, g
from services.supabase_client import get_supabase_client, get_supabase_admin_client
from middleware.auth import require_auth, require_admin, extract_bearer_token, verify_supabase_token

logger = logging.getLogger(__name__)

auth_bp = Blueprint("auth", __name__)

EMAIL_REGEX = re.compile(r"^[\w\.-]+@([\w\.-]+\.)+[\w-]{2,4}$")


def is_valid_email(email: str) -> bool:
    return bool(email and EMAIL_REGEX.match(email.strip()))


@auth_bp.route("/signup", methods=["POST"])
def signup():
    """
    POST /api/auth/signup
    Registers a new user account.
    If 'role' is provided as 'admin', caller must be authenticated as an admin.
    Otherwise defaults to 'staff'.
    """
    data = request.get_json(silent=True) or {}
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")
    full_name = data.get("full_name", "").strip()
    requested_role = data.get("role", "staff").strip().lower()
    avatar_url = data.get("avatar_url", "").strip() or None

    # Validation
    if not is_valid_email(email):
        return jsonify({"success": False, "error": "A valid email address is required."}), 400

    if not password or len(password) < 6:
        return jsonify({"success": False, "error": "Password must be at least 6 characters long."}), 400

    if requested_role not in ["admin", "staff"]:
        return jsonify({"success": False, "error": "Role must be either 'admin' or 'staff'."}), 400

    admin_client = get_supabase_admin_client()

    # Determine assigned role:
    # Only authenticated admin can assign 'admin' role, UNLESS this is the first user ever.
    assigned_role = "staff"
    try:
        user_count_res = admin_client.table("profiles").select("id", count="exact").execute()
        total_existing_users = user_count_res.count if user_count_res.count is not None else len(user_count_res.data or [])
        if total_existing_users == 0:
            assigned_role = "admin"
        elif requested_role == "admin":
            token = extract_bearer_token()
            if token:
                try:
                    current_user = verify_supabase_token(token)
                    if current_user.get("role") == "admin":
                        assigned_role = "admin"
                    else:
                        return jsonify({"success": False, "error": "Only admins can create an admin account."}), 403
                except Exception:
                    return jsonify({"success": False, "error": "Admin credentials required to create an admin account."}), 403
            else:
                return jsonify({"success": False, "error": "Admin credentials required to create an admin account."}), 403
    except Exception as e:
        logger.warning("Error checking user count or admin role during signup: %s", str(e))
        assigned_role = "staff"

    # Register user via Supabase Auth Admin (or public sign_up)
    try:
        # Create user via admin API with auto-confirmed email for immediate usability
        create_user_attributes = {
            "email": email,
            "password": password,
            "email_confirm": True,
            "user_metadata": {
                "full_name": full_name or email.split("@")[0],
                "role": assigned_role,
                "avatar_url": avatar_url
            }
        }
        res = admin_client.auth.admin.create_user(create_user_attributes)
        new_user = res.user if hasattr(res, "user") else res

        user_id = str(new_user.id)

        # Upsert profile record in public.profiles table
        profile_data = {
            "id": user_id,
            "email": email,
            "full_name": full_name or email.split("@")[0],
            "role": assigned_role,
            "avatar_url": avatar_url
        }

        # Check if trigger already created profile; update or insert
        admin_client.table("profiles").upsert(profile_data).execute()

        # Fetch final profile
        final_profile_res = admin_client.table("profiles").select("*").eq("id", user_id).single().execute()
        user_profile = final_profile_res.data if final_profile_res else profile_data

        return jsonify({
            "success": True,
            "message": "User registered successfully.",
            "user": user_profile
        }), 201

    except Exception as e:
        error_msg = str(e)
        logger.exception("Signup failed: %s", error_msg)
        if "already registered" in error_msg.lower() or "unique constraint" in error_msg.lower():
            return jsonify({"success": False, "error": "A user with this email already exists."}), 409
        return jsonify({"success": False, "error": f"Signup failed: {error_msg}"}), 400


@auth_bp.route("/login", methods=["POST"])
def login():
    """
    POST /api/auth/login
    Authenticates a user via email and password, returning session and profile.
    """
    data = request.get_json(silent=True) or {}
    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not email or not password:
        return jsonify({"success": False, "error": "Email and password are required."}), 400

    client = get_supabase_client()
    admin_client = get_supabase_admin_client()

    try:
        auth_response = client.auth.sign_in_with_password({
            "email": email,
            "password": password
        })

        if not auth_response or not getattr(auth_response, "session", None):
            return jsonify({"success": False, "error": "Authentication failed. Invalid credentials."}), 401

        session = auth_response.session
        user = auth_response.user

        # Fetch profile
        profile = None
        try:
            profile_res = admin_client.table("profiles").select("*").eq("id", str(user.id)).execute()
            if profile_res.data and len(profile_res.data) > 0:
                profile = profile_res.data[0]
        except Exception as e:
            logger.warning("Error fetching profile on login: %s", str(e))

        if not profile:
            profile = {
                "id": str(user.id),
                "email": user.email,
                "full_name": getattr(user, "user_metadata", {}).get("full_name", email.split("@")[0]),
                "role": getattr(user, "user_metadata", {}).get("role", "staff"),
                "avatar_url": getattr(user, "user_metadata", {}).get("avatar_url", None)
            }

        return jsonify({
            "success": True,
            "session": {
                "access_token": session.access_token,
                "refresh_token": getattr(session, "refresh_token", None),
                "expires_at": getattr(session, "expires_at", None),
                "token_type": "bearer"
            },
            "user": profile
        }), 200

    except Exception as e:
        logger.warning("Login failed for %s: %s", email, str(e))
        return jsonify({"success": False, "error": "Invalid email or password."}), 401


@auth_bp.route("/logout", methods=["POST"])
@require_auth
def logout():
    """
    POST /api/auth/logout
    Invalidates the current session for the authenticated user.
    """
    try:
        client = get_supabase_client()
        token = extract_bearer_token()
        # Sign out from Supabase auth
        client.auth.sign_out()
    except Exception as e:
        logger.debug("Supabase sign_out notice: %s", str(e))

    return jsonify({
        "success": True,
        "message": "Logged out successfully."
    }), 200


@auth_bp.route("/me", methods=["GET"])
@require_auth
def get_current_user():
    """
    GET /api/auth/me
    Retrieves the currently authenticated user's profile and RBAC role.
    """
    return jsonify({
        "success": True,
        "user": g.user
    }), 200


@auth_bp.route("/profile", methods=["PUT"])
@require_auth
def update_profile():
    """
    PUT /api/auth/profile
    Updates own profile fields (full_name, avatar_url).
    Role cannot be changed through this endpoint.
    """
    data = request.get_json(silent=True) or {}
    user_id = g.user.get("id")

    update_fields = {}
    if "full_name" in data:
        update_fields["full_name"] = str(data["full_name"]).strip()
    if "avatar_url" in data:
        update_fields["avatar_url"] = str(data["avatar_url"]).strip() or None

    if not update_fields:
        return jsonify({"success": False, "error": "No update fields provided."}), 400

    admin_client = get_supabase_admin_client()

    try:
        res = admin_client.table("profiles").update(update_fields).eq("id", user_id).execute()
        if not res.data:
            return jsonify({"success": False, "error": "Profile not found or could not be updated."}), 404

        updated_profile = res.data[0]

        # Sync user metadata in Supabase Auth
        try:
            admin_client.auth.admin.update_user_by_id(
                user_id,
                {"user_metadata": {k: v for k, v in update_fields.items() if v is not None}}
            )
        except Exception as e:
            logger.debug("Syncing user_metadata failed: %s", str(e))

        return jsonify({
            "success": True,
            "message": "Profile updated successfully.",
            "user": updated_profile
        }), 200

    except Exception as e:
        logger.exception("Profile update error: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to update profile: {str(e)}"}), 500


@auth_bp.route("/users", methods=["GET"])
@require_admin
def list_users():
    """
    GET /api/auth/users
    Lists all user profiles with pagination and search.
    Restricted to Admins only.
    """
    try:
        page = max(1, int(request.args.get("page", 1)))
        per_page = min(100, max(1, int(request.args.get("per_page", 20))))
        search = request.args.get("search", "").strip()
        role = request.args.get("role", "").strip().lower()

        admin_client = get_supabase_admin_client()
        query = admin_client.table("profiles").select("*", count="exact")

        if search:
            # Match email or full_name (case-insensitive)
            query = query.or_(f"email.ilike.%{search}%,full_name.ilike.%{search}%")

        if role in ["admin", "staff"]:
            query = query.eq("role", role)

        # Pagination offsets
        start = (page - 1) * per_page
        end = start + per_page - 1

        query = query.order("created_at", desc=True).range(start, end)
        res = query.execute()

        total = res.count if res.count is not None else len(res.data or [])
        total_pages = math.ceil(total / per_page) if total > 0 else 1

        return jsonify({
            "success": True,
            "data": res.data or [],
            "pagination": {
                "page": page,
                "per_page": per_page,
                "total": total,
                "pages": total_pages,
                "has_next": page < total_pages,
                "has_prev": page > 1
            }
        }), 200

    except ValueError:
        return jsonify({"success": False, "error": "Invalid pagination parameters."}), 400
    except Exception as e:
        logger.exception("Failed to list users: %s", str(e))
        return jsonify({"success": False, "error": f"Failed to fetch users: {str(e)}"}), 500


@auth_bp.route("/users/<uuid:user_id>/role", methods=["PUT"])
@auth_bp.route("/users/<string:user_id>/role", methods=["PUT"])
@require_admin
def update_user_role(user_id: str):
    """
    PUT /api/auth/users/:id/role
    Updates a user's RBAC role ('admin' or 'staff').
    Restricted to Admins only.
    Prevents an admin from demoting themselves if they are the only remaining admin.
    """
    data = request.get_json(silent=True) or {}
    new_role = data.get("role", "").strip().lower()

    if new_role not in ["admin", "staff"]:
        return jsonify({"success": False, "error": "Role must be either 'admin' or 'staff'."}), 400

    current_admin_id = g.user.get("id")
    admin_client = get_supabase_admin_client()

    try:
        # Check target user exists
        target_res = admin_client.table("profiles").select("*").eq("id", user_id).execute()
        if not target_res.data:
            return jsonify({"success": False, "error": "User not found."}), 404

        target_user = target_res.data[0]

        # Prevent demoting the sole admin
        if target_user.get("role") == "admin" and new_role != "admin":
            admin_count_res = admin_client.table("profiles").select("id", count="exact").eq("role", "admin").execute()
            admin_count = admin_count_res.count if admin_count_res.count is not None else len(admin_count_res.data or [])
            if admin_count <= 1:
                return jsonify({
                    "success": False,
                    "error": "Cannot demote the last remaining admin in the system."
                }), 400

        # Update profile table
        update_res = admin_client.table("profiles").update({"role": new_role}).eq("id", user_id).execute()
        updated_profile = update_res.data[0] if update_res.data else None

        # Update Supabase auth user_metadata
        try:
            admin_client.auth.admin.update_user_by_id(
                user_id,
                {"user_metadata": {"role": new_role}}
            )
        except Exception as auth_sync_err:
            logger.warning("Could not sync user_metadata in auth.users: %s", str(auth_sync_err))

        return jsonify({
            "success": True,
            "message": f"User role successfully updated to '{new_role}'.",
            "user": updated_profile
        }), 200

    except Exception as e:
        logger.exception("Failed to update user role for %s: %s", user_id, str(e))
        return jsonify({"success": False, "error": f"Failed to update role: {str(e)}"}), 500
