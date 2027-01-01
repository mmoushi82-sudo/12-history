from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import ExamAttempt, Lesson, Question, StudentProgress, User
from app.schemas import (
    LessonProgressItem,
    ProgressMarkRequest,
    ProgressMarkResponse,
    ProgressSummaryResponse,
    QuestionOut,
    QType,
)

router = APIRouter(prefix="/api/progress", tags=["progress"])


@router.get("/summary", response_model=ProgressSummaryResponse)
def get_progress_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProgressSummaryResponse:
    total_by_type_rows = (
        db.query(Question.q_type, func.count(Question.id))
        .group_by(Question.q_type)
        .all()
    )
    learned_by_type_rows = (
        db.query(Question.q_type, func.count(StudentProgress.id))
        .join(StudentProgress, StudentProgress.question_id == Question.id)
        .filter(StudentProgress.user_id == current_user.id, StudentProgress.is_learned.is_(True))
        .group_by(Question.q_type)
        .all()
    )
    learned_by_type = {qt: cnt for qt, cnt in learned_by_type_rows}
    by_type: dict[str, dict[str, int]] = {}
    total_questions = 0
    total_learned = 0
    for qt in ("1m", "2m", "3m", "5m"):
        tot = dict(total_by_type_rows).get(qt, 0)
        lrn = learned_by_type.get(qt, 0)
        by_type[qt] = {"total": tot, "learned": lrn}
        total_questions += tot
        total_learned += lrn

    total_bookmarked = (
        db.query(func.count(StudentProgress.id))
        .filter(StudentProgress.user_id == current_user.id, StudentProgress.is_bookmarked.is_(True))
        .scalar()
        or 0
    )

    lessons = db.query(Lesson).order_by(Lesson.number.asc()).all()
    lesson_totals = dict(
        db.query(Question.lesson_id, func.count(Question.id)).group_by(Question.lesson_id).all()
    )
    lesson_learned = dict(
        db.query(Question.lesson_id, func.count(StudentProgress.id))
        .join(StudentProgress, StudentProgress.question_id == Question.id)
        .filter(StudentProgress.user_id == current_user.id, StudentProgress.is_learned.is_(True))
        .group_by(Question.lesson_id)
        .all()
    )
    by_lesson: list[LessonProgressItem] = []
    for l in lessons:
        tot = lesson_totals.get(l.id, 0)
        lrn = lesson_learned.get(l.id, 0)
        pct = round((lrn / tot) * 100, 1) if tot > 0 else 0.0
        by_lesson.append(
            LessonProgressItem(
                lesson_id=l.id,
                lesson_number=l.number,
                title_ta=l.title_ta,
                section=l.section,
                total_questions=tot,
                learned_count=lrn,
                percent=pct,
            )
        )

    exams = (
        db.query(ExamAttempt)
        .filter(
            ExamAttempt.user_id == current_user.id,
            ExamAttempt.status == "completed",
            ExamAttempt.total_marks > 0,
        )
        .all()
    )
    percentages = [(e.scored_marks / e.total_marks) * 100 for e in exams]
    avg_pct = round(sum(percentages) / len(percentages), 1) if percentages else 0.0
    best_pct = round(max(percentages), 1) if percentages else 0.0
    overall_pct = round((total_learned / total_questions) * 100, 1) if total_questions > 0 else 0.0

    return ProgressSummaryResponse(
        total_questions=total_questions,
        total_learned=total_learned,
        total_bookmarked=total_bookmarked,
        overall_percent=overall_pct,
        total_exams_completed=len(exams),
        average_score_percent=avg_pct,
        best_score_percent=best_pct,
        by_type=by_type,
        by_lesson=by_lesson,
    )


@router.post("/mark", response_model=ProgressMarkResponse)
def mark_progress(
    payload: ProgressMarkRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProgressMarkResponse:
    question = db.get(Question, payload.question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    prog = (
        db.query(StudentProgress)
        .filter(
            StudentProgress.user_id == current_user.id,
            StudentProgress.question_id == payload.question_id,
        )
        .first()
    )
    if not prog:
        prog = StudentProgress(
            user_id=current_user.id,
            question_id=payload.question_id,
            is_learned=bool(payload.is_learned) if payload.is_learned is not None else False,
            is_bookmarked=bool(payload.is_bookmarked) if payload.is_bookmarked is not None else False,
            times_practiced=0,
            updated_at=datetime.now(timezone.utc),
        )
        db.add(prog)
    else:
        if payload.is_learned is not None:
            prog.is_learned = payload.is_learned
        if payload.is_bookmarked is not None:
            prog.is_bookmarked = payload.is_bookmarked
        prog.updated_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(prog)
    return ProgressMarkResponse(
        question_id=prog.question_id,
        is_learned=prog.is_learned,
        is_bookmarked=prog.is_bookmarked,
        times_practiced=prog.times_practiced,
    )


@router.get("/bookmarks", response_model=list[QuestionOut])
def get_bookmarks(
    q_type: QType | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[QuestionOut]:
    query = (
        db.query(Question, Lesson, StudentProgress)
        .join(Lesson, Lesson.id == Question.lesson_id)
        .join(StudentProgress, StudentProgress.question_id == Question.id)
        .filter(
            StudentProgress.user_id == current_user.id,
            StudentProgress.is_bookmarked.is_(True),
        )
    )
    if q_type:
        query = query.filter(Question.q_type == q_type)

    rows = query.order_by(Lesson.number.asc(), Question.marks.asc(), Question.order_num.asc()).all()
    return [
        QuestionOut(
            id=q.id,
            lesson_id=q.lesson_id,
            lesson_number=l.number,
            lesson_title_ta=l.title_ta,
            q_type=q.q_type,  # type: ignore[arg-type]
            marks=q.marks,
            order_num=q.order_num,
            source_q_number=q.source_q_number,
            pdf_page=q.pdf_page,
            question_text=q.question_text,
            options=q.options,
            correct_index=q.correct_index,
            answer_points=q.answer_points,
            is_learned=p.is_learned,
            is_bookmarked=p.is_bookmarked,
            times_practiced=p.times_practiced,
        )
        for q, l, p in rows
    ]
