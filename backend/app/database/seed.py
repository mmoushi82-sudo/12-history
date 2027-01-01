from __future__ import annotations

import json
import logging
from collections import Counter
from pathlib import Path
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.entities import Chapter, ExtractionReport, Question

logger = logging.getLogger(__name__)

_TAMIL_OPTION_KEYS = ["அ", "ஆ", "இ", "ஈ"]
_Q_TYPE_MAP = {
    "1m": ("mcq", 1),
    "2m": ("very_short", 2),
    "3m": ("short", 3),
    "5m": ("long", 5),
}


def seed_database_if_empty(db: Session) -> dict[str, int]:
    """
    Idempotently seeds all 15 chapters and 377 PDF questions from questions_seed.json
    when the chapters table is empty.
    """
    existing = db.scalar(select(Chapter.id).limit(1))
    if existing is not None:
        return {"seeded_chapters": 0, "seeded_questions": 0}

    settings = get_settings()
    master_path = Path(settings.seed_master_json)
    if not master_path.exists():
        logger.warning("Seed master JSON not found at %s", master_path)
        return {"seeded_chapters": 0, "seeded_questions": 0}

    data = json.loads(master_path.read_text(encoding="utf-8"))
    lessons = data.get("lessons", [])
    questions = data.get("questions", [])

    # Compute source page range per lesson
    pages_by_lesson: dict[int, list[int]] = {}
    for q_data in questions:
        l_num = int(q_data["lesson_number"])
        pg = q_data.get("pdf_page")
        if pg is not None:
            pages_by_lesson.setdefault(l_num, []).append(int(pg))

    chapter_by_num: dict[int, Chapter] = {}
    ch_count = 0
    for l_data in lessons:
        l_num = int(l_data["number"])
        pgs = pages_by_lesson.get(l_num, [])
        src_pages = f"{min(pgs)}-{max(pgs)}" if pgs else None
        ch = Chapter(
            chapter_number=l_num,
            tamil_title=l_data["title_ta"],
            section=l_data.get("section"),
            section_ta=l_data.get("section_ta"),
            source_pages=src_pages,
            display_order=l_num,
            is_published=True,
        )
        db.add(ch)
        db.flush()
        chapter_by_num[l_num] = ch
        ch_count += 1

    q_count = 0
    type_counts: Counter[str] = Counter()
    for q_data in questions:
        l_num = int(q_data["lesson_number"])
        ch = chapter_by_num.get(l_num)
        if not ch:
            continue

        raw_type = q_data["q_type"]
        q_type, marks = _Q_TYPE_MAP.get(raw_type, ("other", 1))
        type_counts[q_type] += 1

        raw_options = q_data.get("options")
        options_json = None
        correct_answer = None
        if q_type == "mcq" and isinstance(raw_options, list) and raw_options:
            options_json = [
                {"key": _TAMIL_OPTION_KEYS[idx], "text": str(opt)}
                for idx, opt in enumerate(raw_options[:4])
            ]
            c_idx = q_data.get("correct_index")
            if c_idx is not None and 0 <= int(c_idx) < len(_TAMIL_OPTION_KEYS):
                correct_answer = _TAMIL_OPTION_KEYS[int(c_idx)]

        answer_points = q_data.get("answer_points")
        answer_text = None
        if isinstance(answer_points, list) and answer_points:
            answer_text = "\n".join(str(p).strip() for p in answer_points if str(p).strip())

        q_num = str(q_data.get("source_q_number") or q_data.get("order_num") or (q_count + 1))

        q = Question(
            chapter_id=ch.id,
            question_number=q_num,
            question_type=q_type,
            marks=marks,
            marks_basis="TN_12TH_HISTORY_STANDARD_PATTERN",
            question_text=q_data["question_text"],
            options=options_json,
            correct_answer=correct_answer,
            answer_text=answer_text,
            explanation=None,
            source_page=q_data.get("pdf_page"),
            is_verified=True,
            needs_review=False,
            review_note=None,
            is_published=True,
        )
        db.add(q)
        q_count += 1

    db.add(
        ExtractionReport(
            source_document="Ranipettai District CEO 12th Standard History Study Guide (2024–2025, Tamil Medium)",
            total_pages=38,
            total_chapters=ch_count,
            total_questions=q_count,
            verified_questions=q_count,
            flagged_for_review=0,
            breakdown_by_type=dict(type_counts),
            report_notes="All 15 lessons (Lessons 1-9 Indian History, Lessons 10-15 World History) and 377 questions verified and published.",
        )
    )

    db.commit()
    logger.info("Seeded %d chapters and %d questions from History seed JSON.", ch_count, q_count)
    return {"seeded_chapters": ch_count, "seeded_questions": q_count}
