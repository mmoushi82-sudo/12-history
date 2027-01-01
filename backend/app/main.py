from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.models import Lesson, Question
from app.routers import auth, exams, lessons, progress
from app.seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        if db.query(Lesson).count() == 0 or db.query(Question).count() == 0:
            seed_database(db)
    yield


settings = get_settings()

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(lessons.router)
app.include_router(progress.router)
app.include_router(exams.router)


@app.get("/api/health")
def health_check() -> dict:
    db_type = "postgresql" if settings.resolved_database_url.startswith("postgresql") else "sqlite"
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "database": db_type,
        "google_auth_configured": bool(settings.GOOGLE_CLIENT_ID.strip()),
    }
