from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.auth import create_access_token, get_current_user, verify_google_credential
from app.config import get_settings
from app.database import get_db
from app.models import User
from app.schemas import (
    AuthConfigResponse,
    DevLoginRequest,
    GoogleAuthRequest,
    TokenResponse,
    UserOut,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _set_auth_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        secure=(settings.ENVIRONMENT == "production"),
        max_age=settings.JWT_EXPIRE_MINUTES * 60,
    )


@router.get("/config", response_model=AuthConfigResponse)
def get_auth_config() -> AuthConfigResponse:
    settings = get_settings()
    configured = bool(settings.GOOGLE_CLIENT_ID.strip())
    return AuthConfigResponse(
        google_client_id=settings.GOOGLE_CLIENT_ID.strip(),
        auth_configured=configured,
        dev_login_enabled=(settings.ENABLE_DEV_LOGIN and not configured),
        app_name=settings.APP_NAME,
    )


@router.post("/google", response_model=TokenResponse)
def google_login(
    payload: GoogleAuthRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    info = verify_google_credential(payload.credential)
    google_sub = info["sub"]
    email = info["email"]
    name = info.get("name") or email.split("@")[0]
    picture_url = info.get("picture")

    user = db.query(User).filter(User.google_sub == google_sub).first()
    if not user:
        user = db.query(User).filter(User.email == email).first()
    if user:
        user.google_sub = google_sub
        user.name = name
        user.picture_url = picture_url
        user.last_login_at = datetime.now(timezone.utc)
    else:
        user = User(
            google_sub=google_sub,
            email=email,
            name=name,
            picture_url=picture_url,
            last_login_at=datetime.now(timezone.utc),
        )
        db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user)
    _set_auth_cookie(response, token)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/dev-login", response_model=TokenResponse)
def dev_login(
    payload: DevLoginRequest,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    settings = get_settings()
    if not settings.ENABLE_DEV_LOGIN or settings.GOOGLE_CLIENT_ID.strip():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Dev login is disabled. Please sign in with Google.",
        )

    email = payload.email.strip().lower()
    google_sub = f"dev:{email}"
    user = db.query(User).filter(User.email == email).first()
    if user:
        user.name = payload.name.strip()
        user.last_login_at = datetime.now(timezone.utc)
    else:
        user = User(
            google_sub=google_sub,
            email=email,
            name=payload.name.strip(),
            picture_url=None,
            last_login_at=datetime.now(timezone.utc),
        )
        db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user)
    _set_auth_cookie(response, token)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)


@router.post("/logout")
def logout(response: Response) -> dict:
    response.delete_cookie("access_token")
    return {"ok": True}
