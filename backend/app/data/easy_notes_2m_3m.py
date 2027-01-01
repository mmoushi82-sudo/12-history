from __future__ import annotations

EASY_NOTES_2M_3M: dict[tuple[int, str, str], dict[str, str]] = {}


def get_easy_note_for_question(
    chapter_number: int | None,
    question_number: str | None,
    question_type: str | None,
) -> dict[str, str] | None:
    if chapter_number is None or not question_number or not question_type:
        return None
    return EASY_NOTES_2M_3M.get((int(chapter_number), str(question_number).strip(), str(question_type).strip()))
