import random
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models import ExamAnswer, ExamAttempt, Lesson, Question, StudentProgress, User
from app.schemas import (
    ExamAnswerResultOut,
    ExamHistoryItemOut,
    ExamQuestionOut,
    ExamResultOut,
    ExamSelfGradeRequest,
    ExamStartRequest,
    ExamStartResponse,
    ExamSubmitRequest,
)

router = APIRouter(prefix="/api/exams", tags=["exams"])


def _build_exam_result(attempt: ExamAttempt, db: Session) -> ExamResultOut:
    answers = (
        db.query(ExamAnswer, Question, Lesson)
        .join(Question, Question.id == ExamAnswer.question_id)
        .join(Lesson, Lesson.id == Question.lesson_id)
        .filter(ExamAnswer.attempt_id == attempt.id)
        .all()
    )
    order_index = {qid: i for i, qid in enumerate(attempt.question_ids)}
    answers_sorted = sorted(answers, key=lambda row: order_index.get(row[1].id, 9999))

    ans_out = [
        ExamAnswerResultOut(
            question_id=q.id,
            lesson_number=l.number,
            lesson_title_ta=l.title_ta,
            q_type=q.q_type,  # type: ignore[arg-type]
            marks=q.marks,
            question_text=q.question_text,
            options=q.options,
            correct_index=q.correct_index,
            answer_points=q.answer_points,
            selected_index=a.selected_index,
            written_answer=a.written_answer,
            is_correct=a.is_correct,
            awarded_marks=a.awarded_marks,
        )
        for a, q, l in answers_sorted
    ]
    pct = round((attempt.scored_marks / attempt.total_marks) * 100, 1) if attempt.total_marks > 0 else 0.0
    return ExamResultOut(
        attempt_id=attempt.id,
        title_ta=attempt.title_ta,
        mode=attempt.mode,
        lesson_id=attempt.lesson_id,
        q_types=attempt.q_types,
        status=attempt.status,
        total_questions=attempt.total_questions,
        total_marks=attempt.total_marks,
        scored_marks=attempt.scored_marks,
        correct_count=attempt.correct_count,
        percentage=pct,
        duration_seconds=attempt.duration_seconds,
        started_at=attempt.started_at,
        submitted_at=attempt.submitted_at,
        answers=ans_out,
    )


@router.post("/start", response_model=ExamStartResponse)
def start_exam(
    payload: ExamStartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExamStartResponse:
    if not payload.q_types:
        raise HTTPException(status_code=400, detail="Select at least one question type.")

    query = (
        db.query(Question, Lesson)
        .join(Lesson, Lesson.id == Question.lesson_id)
        .filter(Question.q_type.in_(payload.q_types))
    )
    lesson_obj: Lesson | None = None
    if payload.lesson_id is not None:
        lesson_obj = db.get(Lesson, payload.lesson_id)
        if not lesson_obj:
            raise HTTPException(status_code=404, detail="Lesson not found")
        query = query.filter(Question.lesson_id == payload.lesson_id)

    rows = query.order_by(Lesson.number.asc(), Question.marks.asc(), Question.order_num.asc()).all()
    if not rows:
        raise HTTPException(status_code=404, detail="No questions found for the selected filter.")

    if payload.shuffle:
        random.shuffle(rows)
    if payload.question_count and payload.question_count < len(rows):
        rows = rows[: payload.question_count]

    # Sort mixed exams by mark value ascending so 1m -> 2m -> 3m -> 5m like a real TN Board paper
    if len(payload.q_types) > 1:
        rows.sort(key=lambda r: (r[0].marks, r[1].number, r[0].order_num))

    q_types_unique = sorted(set(payload.q_types), key=lambda t: {"1m": 1, "2m": 2, "3m": 3, "5m": 5}[t])
    if q_types_unique == ["1m"]:
        mode = "mcq_exam"
    elif "1m" not in q_types_unique:
        mode = "written_practice"
    else:
        mode = "mixed_exam"

    label_map = {"1m": "1-Mark", "2m": "2-Mark", "3m": "3-Mark", "5m": "5-Mark"}
    types_str = " + ".join(label_map[t] for t in q_types_unique)
    if payload.title_ta and payload.title_ta.strip():
        title_ta = payload.title_ta.strip()
    elif lesson_obj:
        title_ta = f"Lesson {lesson_obj.number}: {lesson_obj.title_ta} ({types_str})"
    else:
        title_ta = f"Full Syllabus Exam ({types_str})"

    question_ids = [q.id for q, _ in rows]
    total_marks = sum(q.marks for q, _ in rows)

    attempt = ExamAttempt(
        user_id=current_user.id,
        lesson_id=lesson_obj.id if lesson_obj else None,
        title_ta=title_ta,
        mode=mode,
        q_types=q_types_unique,
        question_ids=question_ids,
        status="in_progress",
        total_questions=len(rows),
        total_marks=total_marks,
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)

    return ExamStartResponse(
        attempt_id=attempt.id,
        title_ta=attempt.title_ta,
        mode=attempt.mode,
        q_types=attempt.q_types,
        total_questions=attempt.total_questions,
        total_marks=attempt.total_marks,
        started_at=attempt.started_at,
        questions=[
            ExamQuestionOut(
                id=q.id,
                lesson_id=q.lesson_id,
                lesson_number=l.number,
                lesson_title_ta=l.title_ta,
                q_type=q.q_type,  # type: ignore[arg-type]
                marks=q.marks,
                question_text=q.question_text,
                options=q.options,
            )
            for q, l in rows
        ],
    )


@router.post("/{attempt_id}/submit", response_model=ExamResultOut)
def submit_exam(
    attempt_id: int,
    payload: ExamSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExamResultOut:
    attempt = db.get(ExamAttempt, attempt_id)
    if not attempt or attempt.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Exam attempt not found")

    if attempt.status == "completed":
        return _build_exam_result(attempt, db)

    submitted_map = {a.question_id: a for a in payload.answers}
    questions = db.query(Question).filter(Question.id.in_(attempt.question_ids)).all()
    q_map = {q.id: q for q in questions}

    total_scored = 0.0
    correct_count = 0
    now = datetime.now(timezone.utc)

    for qid in attempt.question_ids:
        q = q_map.get(qid)
        if not q:
            continue
        sub = submitted_map.get(qid)
        selected_idx = sub.selected_index if sub else None
        written = sub.written_answer if sub else None

        is_correct: bool | None = None
        awarded = 0.0

        if q.q_type == "1m":
            is_correct = (selected_idx is not None and selected_idx == q.correct_index)
            awarded = float(q.marks) if is_correct else 0.0
            if is_correct:
                correct_count += 1
        else:
            if sub and sub.self_marks is not None:
                awarded = min(float(sub.self_marks), float(q.marks))
                is_correct = awarded >= (q.marks * 0.5)
                if is_correct:
                    correct_count += 1
            else:
                awarded = 0.0
                is_correct = None

        total_scored += awarded
        db.add(
            ExamAnswer(
                attempt_id=attempt.id,
                question_id=q.id,
                selected_index=selected_idx,
                written_answer=written,
                is_correct=is_correct,
                awarded_marks=awarded,
            )
        )

        # Update StudentProgress stats
        prog = (
            db.query(StudentProgress)
            .filter(StudentProgress.user_id == current_user.id, StudentProgress.question_id == q.id)
            .first()
        )
        if not prog:
            prog = StudentProgress(
                user_id=current_user.id,
                question_id=q.id,
                is_learned=bool(is_correct) if is_correct is not None else False,
                is_bookmarked=False,
                times_practiced=1,
                last_correct=is_correct,
                updated_at=now,
            )
            db.add(prog)
        else:
            prog.times_practiced += 1
            if is_correct is not None:
                prog.last_correct = is_correct
                if is_correct:
                    prog.is_learned = True
            prog.updated_at = now

    attempt.scored_marks = round(total_scored, 2)
    attempt.correct_count = correct_count
    attempt.duration_seconds = payload.duration_seconds
    attempt.status = "completed"
    attempt.submitted_at = now

    db.commit()
    db.refresh(attempt)
    return _build_exam_result(attempt, db)


@router.patch("/{attempt_id}/self-grade", response_model=ExamResultOut)
def self_grade_exam(
    attempt_id: int,
    payload: ExamSelfGradeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExamResultOut:
    """Allow students to self-evaluate 2M/3M/5M written answers against model answer points."""
    attempt = db.get(ExamAttempt, attempt_id)
    if not attempt or attempt.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Exam attempt not found")

    grade_map = {g.question_id: g.awarded_marks for g in payload.grades}
    ans_rows = (
        db.query(ExamAnswer, Question)
        .join(Question, Question.id == ExamAnswer.question_id)
        .filter(ExamAnswer.attempt_id == attempt.id)
        .all()
    )

    total_scored = 0.0
    correct_count = 0
    for ans, q in ans_rows:
        if q.q_type != "1m" and q.id in grade_map:
            awarded = max(0.0, min(float(grade_map[q.id]), float(q.marks)))
            ans.awarded_marks = awarded
            ans.is_correct = awarded >= (q.marks * 0.5)
            prog = (
                db.query(StudentProgress)
                .filter(StudentProgress.user_id == current_user.id, StudentProgress.question_id == q.id)
                .first()
            )
            if prog and ans.is_correct:
                prog.is_learned = True
                prog.last_correct = True
        total_scored += ans.awarded_marks
        if ans.is_correct:
            correct_count += 1

    attempt.scored_marks = round(total_scored, 2)
    attempt.correct_count = correct_count
    db.commit()
    db.refresh(attempt)
    return _build_exam_result(attempt, db)


@router.get("/history", response_model=list[ExamHistoryItemOut])
def get_exam_history(
    limit: int = Query(default=30, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ExamHistoryItemOut]:
    attempts = (
        db.query(ExamAttempt)
        .filter(ExamAttempt.user_id == current_user.id, ExamAttempt.status == "completed")
        .order_by(ExamAttempt.submitted_at.desc(), ExamAttempt.id.desc())
        .limit(limit)
        .all()
    )
    return [
        ExamHistoryItemOut(
            attempt_id=a.id,
            title_ta=a.title_ta,
            mode=a.mode,
            lesson_id=a.lesson_id,
            q_types=a.q_types,
            status=a.status,
            total_questions=a.total_questions,
            total_marks=a.total_marks,
            scored_marks=a.scored_marks,
            correct_count=a.correct_count,
            percentage=round((a.scored_marks / a.total_marks) * 100, 1) if a.total_marks > 0 else 0.0,
            duration_seconds=a.duration_seconds,
            started_at=a.started_at,
            submitted_at=a.submitted_at,
        )
        for a in attempts
    ]


@router.get("/{attempt_id}", response_model=ExamResultOut)
def get_exam_attempt(
    attempt_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ExamResultOut:
    attempt = db.get(ExamAttempt, attempt_id)
    if not attempt or attempt.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Exam attempt not found")
    return _build_exam_result(attempt, db)
