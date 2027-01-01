from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import ExamAttempt, Lesson, Question, StudentProgress, User
from app.schemas import LessonCounts, LessonOut, QuestionOut, QType

router = APIRouter(prefix="/api/lessons", tags=["lessons"])


def _build_lesson_out(
    lesson: Lesson,
    counts_map: dict[tuple[int, str], int],
    learned_map: dict[int, int],
    bookmark_map: dict[int, int],
    best_exam_map: dict[int, float],
) -> LessonOut:
    m1 = counts_map.get((lesson.id, "1m"), 0)
    m2 = counts_map.get((lesson.id, "2m"), 0)
    m3 = counts_map.get((lesson.id, "3m"), 0)
    m5 = counts_map.get((lesson.id, "5m"), 0)
    return LessonOut(
        id=lesson.id,
        number=lesson.number,
        title_ta=lesson.title_ta,
        section=lesson.section,
        section_ta=lesson.section_ta,
        description_ta=lesson.description_ta,
        counts=LessonCounts(m1=m1, m2=m2, m3=m3, m5=m5, total=m1 + m2 + m3 + m5),
        learned_count=learned_map.get(lesson.id, 0),
        bookmarked_count=bookmark_map.get(lesson.id, 0),
        best_exam_percent=best_exam_map.get(lesson.id),
    )


def _load_lesson_aggregates(db: Session, user_id: int) -> tuple[dict, dict, dict, dict]:
    counts_rows = (
        db.query(Question.lesson_id, Question.q_type, func.count(Question.id))
        .group_by(Question.lesson_id, Question.q_type)
        .all()
    )
    counts_map = {(lid, qt): cnt for lid, qt, cnt in counts_rows}

    learned_rows = (
        db.query(Question.lesson_id, func.count(StudentProgress.id))
        .join(StudentProgress, StudentProgress.question_id == Question.id)
        .filter(StudentProgress.user_id == user_id, StudentProgress.is_learned.is_(True))
        .group_by(Question.lesson_id)
        .all()
    )
    learned_map = {lid: cnt for lid, cnt in learned_rows}

    bookmark_rows = (
        db.query(Question.lesson_id, func.count(StudentProgress.id))
        .join(StudentProgress, StudentProgress.question_id == Question.id)
        .filter(StudentProgress.user_id == user_id, StudentProgress.is_bookmarked.is_(True))
        .group_by(Question.lesson_id)
        .all()
    )
    bookmark_map = {lid: cnt for lid, cnt in bookmark_rows}

    exam_rows = (
        db.query(ExamAttempt.lesson_id, ExamAttempt.scored_marks, ExamAttempt.total_marks)
        .filter(
            ExamAttempt.user_id == user_id,
            ExamAttempt.status == "completed",
            ExamAttempt.lesson_id.isnot(None),
            ExamAttempt.total_marks > 0,
        )
        .all()
    )
    best_exam_map: dict[int, float] = {}
    for lid, scored, total in exam_rows:
        pct = round((scored / total) * 100, 1)
        if lid not in best_exam_map or pct > best_exam_map[lid]:
            best_exam_map[lid] = pct

    return counts_map, learned_map, bookmark_map, best_exam_map


@router.get("", response_model=list[LessonOut])
def list_lessons(
    section: str | None = Query(default=None, pattern="^(indian|world)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[LessonOut]:
    query = db.query(Lesson).order_by(Lesson.number.asc())
    if section:
        query = query.filter(Lesson.section == section)
    lessons = query.all()
    counts_map, learned_map, bookmark_map, best_exam_map = _load_lesson_aggregates(db, current_user.id)
    return [_build_lesson_out(l, counts_map, learned_map, bookmark_map, best_exam_map) for l in lessons]


@router.get("/{lesson_id}", response_model=LessonOut)
def get_lesson(
    lesson_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LessonOut:
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")
    counts_map, learned_map, bookmark_map, best_exam_map = _load_lesson_aggregates(db, current_user.id)
    return _build_lesson_out(lesson, counts_map, learned_map, bookmark_map, best_exam_map)


@router.get("/{lesson_id}/questions", response_model=list[QuestionOut])
def get_lesson_questions(
    lesson_id: int,
    q_type: QType | None = Query(default=None),
    bookmarked_only: bool = Query(default=False),
    search: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[QuestionOut]:
    lesson = db.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found")

    query = db.query(Question).filter(Question.lesson_id == lesson_id)
    if q_type:
        query = query.filter(Question.q_type == q_type)
    if search and search.strip():
        like_term = f"%{search.strip()}%"
        query = query.filter(Question.question_text.ilike(like_term))

    questions = query.order_by(Question.marks.asc(), Question.order_num.asc()).all()
    if not questions:
        return []

    q_ids = [q.id for q in questions]
    progress_rows = (
        db.query(StudentProgress)
        .filter(StudentProgress.user_id == current_user.id, StudentProgress.question_id.in_(q_ids))
        .all()
    )
    prog_map = {p.question_id: p for p in progress_rows}

    result: list[QuestionOut] = []
    for q in questions:
        p = prog_map.get(q.id)
        is_bookmarked = bool(p.is_bookmarked) if p else False
        if bookmarked_only and not is_bookmarked:
            continue
        result.append(
            QuestionOut(
                id=q.id,
                lesson_id=q.lesson_id,
                lesson_number=lesson.number,
                lesson_title_ta=lesson.title_ta,
                q_type=q.q_type,  # type: ignore[arg-type]
                marks=q.marks,
                order_num=q.order_num,
                source_q_number=q.source_q_number,
                pdf_page=q.pdf_page,
                question_text=q.question_text,
                options=q.options,
                correct_index=q.correct_index,
                answer_points=q.answer_points,
                is_learned=bool(p.is_learned) if p else False,
                is_bookmarked=is_bookmarked,
                times_practiced=p.times_practiced if p else 0,
            )
        )
    return result
