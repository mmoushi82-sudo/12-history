from __future__ import annotations

import logging
import uuid
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, Header, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.cache import cache_get_json, cache_set_json, invalidate_profile_cache
from app.core.config import get_settings
from app.database.session import get_db
from app.models.entities import Profile

logger = logging.getLogger(__name__)
bearer_scheme = HTTPBearer(auto_error=False)


def verify_google_credential(credential: str) -> dict:
    settings = get_settings()
    if not settings.google_client_id:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="GOOGLE_CLIENT_ID is not configured on the server yet.",
        )
    try:
        id_info = google_id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            settings.google_client_id,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Google token: {exc}",
        ) from exc

    if id_info.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token issuer.",
        )
    if not id_info.get("email_verified", False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Google email must be verified.",
        )
    return id_info


def upsert_profile_from_email(
    db: Session,
    email: str,
    full_name: str,
    avatar_url: str | None = None,
    explicit_id: str | None = None,
) -> Profile:
    settings = get_settings()
    clean_email = email.strip().lower()
    should_be_admin = bool(clean_email and clean_email in settings.admin_email_set)

    profile = None
    if explicit_id:
        profile = db.get(Profile, explicit_id)
    if profile is None and clean_email:
        profile = db.scalar(select(Profile).where(Profile.email == clean_email))

    if profile is None:
        profile = Profile(
            id=explicit_id or str(uuid.uuid4()),
            email=clean_email,
            full_name=full_name or (clean_email.split("@")[0] if clean_email else "Student"),
            avatar_url=avatar_url,
            role="admin" if should_be_admin else "student",
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
        return profile

    changed = False
    if full_name and profile.full_name != full_name:
        profile.full_name = full_name
        changed = True
    if avatar_url and profile.avatar_url != avatar_url:
        profile.avatar_url = avatar_url
        changed = True
    if should_be_admin and profile.role != "admin":
        profile.role = "admin"
        changed = True
    if changed:
        db.commit()
        db.refresh(profile)
        invalidate_profile_cache(profile.id)
    return profile


def create_access_token(profile: Profile) -> str:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(profile.id),
        "email": profile.email,
        "name": profile.full_name,
        "role": profile.role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=settings.jwt_expire_minutes)).timestamp()),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    x_dev_user_id: str | None = Header(default=None),
    x_dev_user_email: str | None = Header(default=None),
    x_dev_user_name: str | None = Header(default=None),
    x_dev_user_role: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> Profile:
    settings = get_settings()

    # Dev auth header support (strictly gated by ENABLE_DEV_LOGIN / ALLOW_DEV_AUTH)
    if settings.dev_auth_enabled and x_dev_user_id and not credentials:
        email = (x_dev_user_email or f"{x_dev_user_id}@dev.local").strip().lower()
        name = x_dev_user_name or "Dev Student"
        profile = upsert_profile_from_email(
            db,
            email=email,
            full_name=name,
            explicit_id=x_dev_user_id,
        )
        if x_dev_user_role in ("student", "admin") and profile.role != x_dev_user_role:
            profile.role = x_dev_user_role
            db.commit()
            db.refresh(profile)
        return profile

    token: str | None = None
    if credentials and credentials.scheme.lower() == "bearer":
        token = credentials.credentials
    elif "access_token" in request.cookies:
        token = request.cookies.get("access_token")

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google login required to access this resource.",
        )

    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
        user_id = str(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired or invalid. Please sign in again.",
        ) from exc

    cache_key = f"profile:{user_id}"
    cached = cache_get_json(cache_key)
    if cached is not None:
        return Profile(
            id=cached["id"],
            email=cached["email"],
            full_name=cached["full_name"],
            avatar_url=cached.get("avatar_url"),
            role=cached["role"],
            created_at=datetime.fromisoformat(cached["created_at"]) if cached.get("created_at") else None,
        )

    profile = db.get(Profile, user_id)
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found. Please sign in again.",
        )
    cache_set_json(
        cache_key,
        {
            "id": profile.id,
            "email": profile.email,
            "full_name": profile.full_name,
            "avatar_url": profile.avatar_url,
            "role": profile.role,
            "created_at": profile.created_at.isoformat() if profile.created_at else None,
        },
        ttl_seconds=300,
    )
    return profile


def require_admin(user: Profile = Depends(get_current_user)) -> Profile:
    if user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required.",
        )
    return user
