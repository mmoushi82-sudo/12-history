from __future__ import annotations

import json
import logging
import threading
import time
from typing import Any

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_MEM_LOCK = threading.Lock()
_MEM_CACHE: dict[str, tuple[float, str]] = {}
_MEM_MAX_ENTRIES = 2048

_REDIS_LOCK = threading.Lock()
_REDIS_CLIENT: Any = None
_REDIS_INIT_DONE = False
_REDIS_DOWN_UNTIL = 0.0
_REDIS_COOLDOWN_SECONDS = 30.0


def _get_redis():
    global _REDIS_CLIENT, _REDIS_INIT_DONE, _REDIS_DOWN_UNTIL
    now = time.monotonic()
    if now < _REDIS_DOWN_UNTIL:
        return None

    settings = get_settings()
    url = (settings.redis_url or "").strip()
    if not url:
        return None

    with _REDIS_LOCK:
        if not _REDIS_INIT_DONE:
            _REDIS_INIT_DONE = True
            try:
                import redis  # type: ignore
                client = redis.Redis.from_url(
                    url,
                    decode_responses=True,
                    socket_connect_timeout=1.5,
                    socket_timeout=1.5,
                    health_check_interval=30,
                )
                client.ping()
                _REDIS_CLIENT = client
                logger.info("Connected to Redis cache.")
            except Exception as exc:
                logger.warning("Redis unavailable (%s); using fast in-memory cache.", exc)
                _REDIS_CLIENT = None
                _REDIS_DOWN_UNTIL = now + _REDIS_COOLDOWN_SECONDS
    return _REDIS_CLIENT


def _mark_redis_down(exc: Exception) -> None:
    global _REDIS_DOWN_UNTIL, _REDIS_INIT_DONE, _REDIS_CLIENT
    logger.warning("Redis operation failed (%s); falling back to in-memory cache.", exc)
    _REDIS_DOWN_UNTIL = time.monotonic() + _REDIS_COOLDOWN_SECONDS
    _REDIS_INIT_DONE = False
    _REDIS_CLIENT = None


def _mem_get(key: str) -> str | None:
    now = time.monotonic()
    with _MEM_LOCK:
        entry = _MEM_CACHE.get(key)
        if not entry:
            return None
        expires_at, raw = entry
        if now >= expires_at:
            _MEM_CACHE.pop(key, None)
            return None
        return raw


def _mem_set(key: str, raw: str, ttl_seconds: int) -> None:
    expires_at = time.monotonic() + max(1, ttl_seconds)
    with _MEM_LOCK:
        if len(_MEM_CACHE) >= _MEM_MAX_ENTRIES:
            now = time.monotonic()
            expired = [k for k, (exp, _) in _MEM_CACHE.items() if now >= exp]
            for k in expired:
                _MEM_CACHE.pop(k, None)
            if len(_MEM_CACHE) >= _MEM_MAX_ENTRIES:
                # Evict oldest 20%
                for k in list(_MEM_CACHE.keys())[: _MEM_MAX_ENTRIES // 5]:
                    _MEM_CACHE.pop(k, None)
        _MEM_CACHE[key] = (expires_at, raw)


def _mem_delete(*keys: str) -> None:
    with _MEM_LOCK:
        for k in keys:
            _MEM_CACHE.pop(k, None)


def _mem_delete_prefix(prefix: str) -> None:
    with _MEM_LOCK:
        for k in [k for k in _MEM_CACHE if k.startswith(prefix)]:
            _MEM_CACHE.pop(k, None)


def cache_get_json(key: str) -> Any | None:
    client = _get_redis()
    if client is not None:
        try:
            raw = client.get(key)
            if raw is not None:
                return json.loads(raw)
            return None
        except Exception as exc:
            _mark_redis_down(exc)

    raw = _mem_get(key)
    if raw is None:
        return None
    try:
        return json.loads(raw)
    except Exception:
        return None


def cache_set_json(key: str, value: Any, ttl_seconds: int = 120) -> None:
    try:
        raw = json.dumps(value, ensure_ascii=False, default=str)
    except Exception:
        return

    client = _get_redis()
    if client is not None:
        try:
            client.setex(key, max(1, int(ttl_seconds)), raw)
            return
        except Exception as exc:
            _mark_redis_down(exc)

    _mem_set(key, raw, ttl_seconds)


def cache_delete(*keys: str) -> None:
    if not keys:
        return
    _mem_delete(*keys)
    client = _get_redis()
    if client is not None:
        try:
            client.delete(*keys)
        except Exception as exc:
            _mark_redis_down(exc)


def cache_delete_prefix(prefix: str) -> None:
    _mem_delete_prefix(prefix)
    client = _get_redis()
    if client is not None:
        try:
            batch: list[str] = []
            for k in client.scan_iter(match=f"{prefix}*", count=100):
                batch.append(k)
                if len(batch) >= 100:
                    client.delete(*batch)
                    batch.clear()
            if batch:
                client.delete(*batch)
        except Exception as exc:
            _mark_redis_down(exc)


def invalidate_catalog_cache() -> None:
    cache_delete_prefix("catalog:")
    cache_delete_prefix("admin:")


def invalidate_user_cache(user_id: str) -> None:
    cache_delete_prefix(f"user:{user_id}:")
    cache_delete_prefix("admin:")


def invalidate_profile_cache(user_id: str) -> None:
    cache_delete(f"profile:{user_id}")


def cache_status() -> dict[str, Any]:
    client = _get_redis()
    return {
        "backend": "redis" if client is not None else "memory",
        "redis_configured": bool((get_settings().redis_url or "").strip()),
        "memory_entries": len(_MEM_CACHE),
    }


def get_cached_chapters_dict(db) -> dict[str, Any]:
    """Returns {chapter_id: {id, chapter_number, tamil_title, section, section_ta, display_order}} cached for 600s."""
    cached = cache_get_json("catalog:chapters_dict")
    if cached is not None:
        return cached
    from sqlalchemy import select
    from app.models.entities import Chapter
    rows = db.scalars(select(Chapter).order_by(Chapter.display_order)).all()
    data = {
        ch.id: {
            "id": ch.id,
            "chapter_number": ch.chapter_number,
            "tamil_title": ch.tamil_title,
            "section": ch.section,
            "section_ta": ch.section_ta,
            "source_pages": ch.source_pages,
            "display_order": ch.display_order,
            "is_published": ch.is_published,
        }
        for ch in rows
    }
    cache_set_json("catalog:chapters_dict", data, ttl_seconds=600)
    return data


def get_cached_questions_dict(db) -> dict[str, Any]:
    """Returns {question_id: {...}} for all published questions cached for 600s."""
    cached = cache_get_json("catalog:questions_dict")
    if cached is not None:
        return cached
    from sqlalchemy import select
    from app.models.entities import Question
    rows = db.scalars(select(Question).where(Question.is_published.is_(True))).all()
    data = {
        q.id: {
            "id": q.id,
            "chapter_id": q.chapter_id,
            "question_number": q.question_number,
            "question_type": q.question_type,
            "marks": q.marks,
            "question_text": q.question_text,
            "options": q.options,
            "correct_answer": q.correct_answer,
            "answer_text": q.answer_text,
            "explanation": q.explanation,
            "source_page": q.source_page,
            "is_verified": q.is_verified,
        }
        for q in rows
    }
    cache_set_json("catalog:questions_dict", data, ttl_seconds=600)
    return data

