from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.auth import (
    create_access_token,
    get_current_user,
    upsert_profile_from_email,
    verify_google_credential,
)
from app.core.config import get_settings
from app.database.session import get_db
from app.models.entities import Profile

router = APIRouter(prefix="/api/auth", tags=["auth"])


class GoogleLoginRequest(BaseModel):
    credential: str


class DevLoginRequest(BaseModel):
    name: str = "Demo Student"
    email: str = "student@history12.local"


def _serialize_profile(p: Profile) -> dict:
    return {
        "id": p.id,
        "full_name": p.full_name,
        "email": p.email,
        "avatar_url": p.avatar_url,
        "role": p.role,
        "created_at": p.created_at.isoformat() if p.created_at else None,
    }


@router.get("/config")
def auth_config():
    settings = get_settings()
    return {
        "google_client_id": settings.google_client_id,
        "auth_configured": bool(settings.google_client_id),
        "dev_login_enabled": bool(settings.dev_auth_enabled and not settings.google_client_id),
        "app_name": settings.app_name,
    }


@router.post("/google")
def login_with_google(
    payload: GoogleLoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    id_info = verify_google_credential(payload.credential)
    email = (id_info.get("email") or "").strip().lower()
    name = (id_info.get("name") or email.split("@")[0] or "Student").strip()
    avatar_url = id_info.get("picture")

    profile = upsert_profile_from_email(
        db=db,
        email=email,
        full_name=name,
        avatar_url=avatar_url,
    )
    token = create_access_token(profile)
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        max_age=60 * 60 * 24 * 7,
    )
    return {"access_token": token, "token_type": "bearer", "user": _serialize_profile(profile)}


@router.post("/dev-login")
def dev_login(
    payload: DevLoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    settings = get_settings()
    if not settings.dev_auth_enabled or settings.google_client_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Dev login is disabled.",
        )

    email = (payload.email or "student@history12.local").strip().lower()
    name = (payload.name or "Demo Student").strip()
    profile = upsert_profile_from_email(db=db, email=email, full_name=name)
    token = create_access_token(profile)
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        max_age=60 * 60 * 24 * 7,
    )
    return {"access_token": token, "token_type": "bearer", "user": _serialize_profile(profile)}


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie("access_token")
    return {"ok": True}


@router.get("/me")
def get_me(user: Profile = Depends(get_current_user)):
    return _serialize_profile(user)
