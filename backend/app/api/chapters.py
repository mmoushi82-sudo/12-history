from __future__ import annotations

from collections import defaultdict
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.cache import cache_get_json, cache_set_json, get_cached_chapters_dict, get_cached_questions_dict
from app.data.easy_notes_2m_3m import get_easy_note_for_question
from app.database.session import get_db
from app.models.entities import Chapter, Exam, LearningSession, Profile, Question, utcnow

router = APIRouter(prefix="/api/chapters", tags=["chapters"])


@router.get("")
def list_chapters(
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    base_catalog = cache_get_json("catalog:chapters_base")
    if base_catalog is None:
        chapters = db.scalars(
            select(Chapter).where(Chapter.is_published.is_(True)).order_by(Chapter.display_order)
        ).all()
        questions = db.execute(
            select(
                Question.id,
                Question.chapter_id,
                Question.question_type,
                Question.is_verified,
                Question.correct_answer,
                Question.question_text,
                Question.options,
            ).where(Question.is_published.is_(True))
        ).all()

        import re
        q_by_ch: dict[str, list[list]] = defaultdict(list)
        for q_id, ch_id, q_type, is_ver, corr_ans, q_text, q_opts in questions:
            q_by_ch[ch_id].append([q_id, q_type, bool(is_ver), corr_ans, q_text, q_opts])

        base_catalog = []
        for ch in chapters:
            ch_qs = q_by_ch[ch.id]
            by_type: dict[str, int] = defaultdict(int)
            verified_by_type: dict[str, int] = defaultdict(int)
            verified_q_ids: list[str] = []
            all_q_ids: list[str] = []
            year_mcq_count = 0
            match_mcq_count = 0
            for q_id, q_type, is_ver, corr_ans, q_text, q_opts in ch_qs:
                all_q_ids.append(q_id)
                by_type[q_type] += 1
                if is_ver and (q_type != "mcq" or corr_ans is not None):
                    verified_by_type[q_type] += 1
                    verified_q_ids.append(q_id)
                    if q_type == "mcq":
                        txt = q_text or ""
                        opt_txt = " ".join(str(o.get("text", "")) for o in (q_opts or []) if isinstance(o, dict))
                        if "ஆண்டு" in txt or re.search(r"\b(1[0-9]{3}|20[0-9]{2})\b", f"{txt} {opt_txt}"):
                            year_mcq_count += 1
                        if "பொருத்" in txt:
                            match_mcq_count += 1
            base_catalog.append({
                "id": ch.id,
                "chapter_number": ch.chapter_number,
                "tamil_title": ch.tamil_title,
                "section": ch.section,
                "section_ta": ch.section_ta,
                "source_pages": ch.source_pages,
                "display_order": ch.display_order,
                "total_questions": len(ch_qs),
                "verified_total_questions": len(verified_q_ids),
                "all_q_ids": all_q_ids,
                "breakdown": {
                    "mcq": by_type["mcq"],
                    "year_mcq": year_mcq_count,
                    "match_mcq": match_mcq_count,
                    "very_short": by_type["very_short"],
                    "short": by_type["short"],
                    "long": by_type["long"],
                    "other": by_type["other"],
                },
                "verified_breakdown": {
                    "mcq": verified_by_type["mcq"],
                    "year_mcq": year_mcq_count,
                    "match_mcq": match_mcq_count,
                    "very_short": verified_by_type["very_short"],
                    "short": verified_by_type["short"],
                    "long": verified_by_type["long"],
                    "other": verified_by_type["other"],
                },
            })
        cache_set_json("catalog:chapters_base", base_catalog, ttl_seconds=600)

    comp_key = f"user:{user.id}:completed_q_ids"
    completed_list = cache_get_json(comp_key)
    if completed_list is None:
        completed_lists = db.scalars(
            select(LearningSession.completed_questions).where(LearningSession.user_id == user.id)
        ).all()
        comp_set: set[str] = set()
        for comp in completed_lists:
            comp_set.update(comp or [])
        completed_list = list(comp_set)
        cache_set_json(comp_key, completed_list, ttl_seconds=120)
    completed_q_ids = set(completed_list)

    output = []
    for ch in base_catalog:
        completed = sum(1 for qid in ch["all_q_ids"] if qid in completed_q_ids)
        verified_total = ch["verified_total_questions"]
        output.append({
            "id": ch["id"],
            "chapter_number": ch["chapter_number"],
            "tamil_title": ch["tamil_title"],
            "section": ch["section"],
            "section_ta": ch["section_ta"],
            "source_pages": ch["source_pages"],
            "display_order": ch["display_order"],
            "total_questions": ch["total_questions"],
            "verified_total_questions": verified_total,
            "completed_questions": completed,
            "remaining_questions": max(0, verified_total - completed),
            "progress_percent": round((completed / verified_total) * 100, 1) if verified_total else 0.0,
            "breakdown": ch["breakdown"],
            "verified_breakdown": ch["verified_breakdown"],
        })

    return {"chapters": output, "total_chapters": len(output)}


@router.get("/{chapter_id}/questions")
def list_chapter_questions(
    chapter_id: str,
    question_type: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ch = db.get(Chapter, chapter_id)
    if not ch or not ch.is_published:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found.")

    base_stmt = select(Question).where(
        Question.chapter_id == chapter_id,
        Question.is_published.is_(True),
    )
    if question_type:
        base_stmt = base_stmt.where(Question.question_type == question_type)

    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0
    rows = db.scalars(
        base_stmt.order_by(Question.source_page.asc(), Question.question_type.asc(), Question.question_number.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()

    return {
        "chapter": {
            "id": ch.id,
            "chapter_number": ch.chapter_number,
            "tamil_title": ch.tamil_title,
            "source_pages": ch.source_pages,
        },
        "total": total,
        "page": page,
        "page_size": page_size,
        "questions": [
            {
                "id": q.id,
                "question_number": q.question_number,
                "question_type": q.question_type,
                "marks": q.marks,
                "question_text": q.question_text,
                "options": q.options,
                "source_page": q.source_page,
                "is_verified": q.is_verified,
            }
            for q in rows
        ],
    }


@router.get("/questions-bank")
def list_descriptive_questions_bank(
    question_type: Literal["very_short", "short", "long"] = Query(default="very_short"),
    chapter_id: str | None = Query(default=None),
    search: str = Query(default=""),
    user: Profile = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Read-only student Questions Bank strictly containing 2M (very_short),
    3M (short), and 5M (long) descriptive questions (never 1M MCQs).
    Protects Real Exam integrity by withholding answers while a timed exam is live.
    """
    chapters_map = get_cached_chapters_dict(db)
    if chapter_id:
        ch = chapters_map.get(chapter_id)
        if not ch or not ch.get("is_published", True):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chapter not found.")

    active_exam = db.scalar(
        select(Exam.id)
        .where(
            Exam.user_id == user.id,
            Exam.exam_status == "in_progress",
            Exam.end_time > utcnow(),
        )
        .limit(1)
    )
    answers_locked = active_exam is not None

    questions_map = get_cached_questions_dict(db)
    all_rows = []
    for q in questions_map.values():
        if not q.get("is_verified") or q.get("question_type") not in ("very_short", "short", "long"):
            continue
        if chapter_id and q.get("chapter_id") != chapter_id:
            continue
        ch = chapters_map.get(q.get("chapter_id"))
        if not ch or not ch.get("is_published", True):
            continue
        all_rows.append((q, ch))

    needle = search.strip().lower()
    if needle:
        all_rows = [
            (q, ch)
            for q, ch in all_rows
            if needle in (q.get("question_text") or "").lower()
            or needle in (ch.get("tamil_title") or "").lower()
            or f"chapter {ch.get('chapter_number')}" in needle
            or str(q.get("question_number")).lower() == needle
            or (
                not answers_locked
                and needle in (q.get("answer_text") or "").lower()
            )
        ]

    counts = {"very_short": 0, "short": 0, "long": 0}
    filtered_rows = []
    for q, ch in all_rows:
        qt = q.get("question_type")
        if qt in counts:
            counts[qt] += 1
        if qt == question_type:
            filtered_rows.append((q, ch))

    def _sort_key(pair):
        q_item, ch_item = pair
        try:
            qnum = int(str(q_item.get("question_number")).strip())
        except ValueError:
            qnum = 9999
        return (ch_item.get("display_order", 0), qnum, str(q_item.get("question_number")))

    filtered_rows.sort(key=_sort_key)

    return {
        "question_type": question_type,
        "answers_locked": answers_locked,
        "counts": counts,
        "total": len(filtered_rows),
        "questions": [
            {
                "id": q["id"],
                "chapter_id": ch["id"],
                "chapter_number": ch["chapter_number"],
                "chapter_title": ch["tamil_title"],
                "question_number": q["question_number"],
                "question_type": q["question_type"],
                "marks": q["marks"],
                "question_text": q["question_text"],
                "answer_text": None if answers_locked else q.get("answer_text"),
                "easy_answer_text": (
                    None
                    if answers_locked or q["question_type"] == "long"
                    else get_easy_note_for_question(
                        ch["chapter_number"],
                        q["question_type"],
                        q["question_number"],
                    )
                ),
                "source_page": q.get("source_page"),
            }
            for q, ch in filtered_rows
        ],
    }
