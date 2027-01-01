import json
from pathlib import Path

from sqlalchemy.orm import Session

from app.models import Lesson, Question

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "questions_seed.json"


def seed_database(db: Session) -> dict:
    """Idempotently seed all 15 lessons and their 1m/2m/3m/5m questions from JSON."""
    if not DATA_FILE.exists():
        return {"lessons": 0, "questions": 0, "skipped": True}

    payload = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    lessons_data = payload.get("lessons", [])
    questions_data = payload.get("questions", [])

    lesson_by_num: dict[int, Lesson] = {
        l.number: l for l in db.query(Lesson).all()
    }
    created_lessons = 0
    for item in lessons_data:
        num = int(item["number"])
        existing = lesson_by_num.get(num)
        if existing:
            existing.title_ta = item["title_ta"]
            existing.section = item["section"]
            existing.section_ta = item["section_ta"]
            existing.description_ta = item.get("description_ta")
        else:
            lesson = Lesson(
                number=num,
                title_ta=item["title_ta"],
                section=item["section"],
                section_ta=item["section_ta"],
                description_ta=item.get("description_ta"),
            )
            db.add(lesson)
            db.flush()
            lesson_by_num[num] = lesson
            created_lessons += 1

    db.flush()

    existing_keys = {
        (q.lesson_id, q.q_type, q.order_num): q
        for q in db.query(Question).all()
    }

    created_questions = 0
    marks_map = {"1m": 1, "2m": 2, "3m": 3, "5m": 5}
    for item in questions_data:
        lesson = lesson_by_num.get(int(item["lesson_number"]))
        if not lesson:
            continue
        q_type = item["q_type"]
        order_num = int(item["order_num"])
        key = (lesson.id, q_type, order_num)
        if key in existing_keys:
            q = existing_keys[key]
            q.question_text = item["question_text"]
            q.options = item.get("options")
            q.correct_index = item.get("correct_index")
            q.answer_points = item.get("answer_points")
            q.source_q_number = item.get("source_q_number")
            q.pdf_page = item.get("pdf_page")
            q.marks = marks_map[q_type]
        else:
            q = Question(
                lesson_id=lesson.id,
                q_type=q_type,
                marks=marks_map[q_type],
                order_num=order_num,
                source_q_number=item.get("source_q_number"),
                pdf_page=item.get("pdf_page"),
                question_text=item["question_text"],
                options=item.get("options"),
                correct_index=item.get("correct_index"),
                answer_points=item.get("answer_points"),
            )
            db.add(q)
            created_questions += 1

    db.commit()
    return {
        "lessons_total": len(lesson_by_num),
        "lessons_created": created_lessons,
        "questions_created": created_questions,
        "questions_total": db.query(Question).count(),
    }


if __name__ == "__main__":
    from app.database import Base, SessionLocal, engine

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as session:
        summary = seed_database(session)
        print("Seed complete:", summary)
