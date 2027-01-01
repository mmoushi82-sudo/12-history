"""Merge all raw extracted PDF JSON chunks into canonical questions_seed.json."""

import json
from collections import Counter
from pathlib import Path

BASE = Path(__file__).resolve().parent
RAW = BASE / "raw"
OUT = BASE / "questions_seed.json"

LESSON_TITLES = [
    (1, "இந்தியாவில் தேசியத்தின் எழுச்சி", "indian", "இந்திய வரலாறு"),
    (2, "தீவிர தேசியவாதத்தின் எழுச்சியும் சுதேசி இயக்கமும்", "indian", "இந்திய வரலாறு"),
    (3, "இந்திய விடுதலைப் போரில் முதல் உலகப் போரின் தாக்கம்", "indian", "இந்திய வரலாறு"),
    (4, "காந்தியடிகள் தேசியத் தலைவராக உருவெடுத்து மக்களை ஒன்றிணைத்தல்", "indian", "இந்திய வரலாறு"),
    (5, "ஏகாதிபத்தியத்திற்கு எதிரான போராட்டங்களில் புரட்சிகர தேசியவாதத்தின் காலம்", "indian", "இந்திய வரலாறு"),
    (6, "தேசிய அரசியலில் வகுப்புவாதம்", "indian", "இந்திய வரலாறு"),
    (7, "இந்திய தேசிய இயக்கத்தின் இறுதிக் கட்டம்", "indian", "இந்திய வரலாறு"),
    (8, "காலனியத்துக்குப் பிந்தைய இந்தியாவின் மறுகட்டமைப்பு", "indian", "இந்திய வரலாறு"),
    (9, "ஓர் புதிய சமூக - பொருளாதார ஒழுங்கமைவை எதிர்நோக்குதல்", "indian", "இந்திய வரலாறு"),
    (10, "நவீன உலகம் : பகுத்தறிவின் காலம்", "world", "உலக வரலாறு"),
    (11, "புரட்சிகளின் காலம்", "world", "உலக வரலாறு"),
    (12, "ஐரோப்பாவில் அமைதியின்மை", "world", "உலக வரலாறு"),
    (13, "ஏகாதிபத்தியமும் அதன் தாக்கமும்", "world", "உலக வரலாறு"),
    (14, "இரண்டாம் உலகப்போரும் காலனிய நாடுகளில் அதன் தாக்கமும்", "world", "உலக வரலாறு"),
    (15, "இரண்டாம் உலகப்போருக்கு பிந்தைய உலகம்", "world", "உலக வரலாறு"),
]


def ranges_to_map(ranges: list[tuple[int, int, int]]) -> dict[int, int]:
    mapping: dict[int, int] = {}
    for lesson_num, start, end in ranges:
        for qn in range(start, end + 1):
            mapping[qn] = lesson_num
    return mapping


MAP_2M = ranges_to_map([
    (1, 1, 6),
    (2, 7, 9),
    (3, 10, 12),
    (4, 13, 18),
    (5, 19, 21),
    (6, 22, 25),
    (7, 26, 28),
    (8, 29, 33),
    (9, 34, 37),
    (10, 38, 42),
    (11, 43, 46),
    (12, 47, 50),
    (13, 51, 54),
    (14, 55, 57),
    (15, 58, 60),
])

MAP_3M = ranges_to_map([
    (1, 1, 3),
    (2, 4, 7),
    (3, 8, 10),
    (4, 11, 15),
    (5, 16, 18),
    (6, 19, 21),
    (7, 22, 24),
    (8, 25, 27),
    (9, 28, 32),
    (10, 33, 35),
    (11, 36, 39),
    (12, 40, 42),
    (13, 43, 46),
    (14, 47, 48),
    (15, 49, 52),
])

MAP_5M = ranges_to_map([
    (1, 1, 3),
    (2, 4, 5),
    (3, 6, 7),
    (4, 8, 10),
    (5, 11, 12),
    (6, 13, 14),
    (7, 15, 16),
    (8, 17, 18),
    (9, 19, 20),
    (10, 21, 22),
    (11, 23, 24),
    (12, 25, 26),
    (13, 27, 28),
    (14, 29, 30),
    (15, 31, 32),
])


def build() -> None:
    lessons = [
        {
            "number": num,
            "title_ta": title,
            "section": section,
            "section_ta": section_ta,
        }
        for num, title, section, section_ta in LESSON_TITLES
    ]

    questions: list[dict] = []
    order_counters: Counter[tuple[int, str]] = Counter()

    # 1-Mark MCQs
    for fname in ["mcq_p03_08.json", "mcq_p09_14.json", "mcq_p15_20.json", "mcq_p21_28.json"]:
        rows = json.loads((RAW / fname).read_text(encoding="utf-8"))
        for r in rows:
            lnum = int(r["lesson_number"])
            order_counters[(lnum, "1m")] += 1
            questions.append({
                "lesson_number": lnum,
                "q_type": "1m",
                "order_num": order_counters[(lnum, "1m")],
                "source_q_number": int(r["q_number"]),
                "pdf_page": int(r["pdf_page"]),
                "question_text": r["question"].strip(),
                "options": [opt.strip() for opt in r["options"]],
                "correct_index": int(r["correct_index"]),
                "answer_points": None,
            })

    # 2M, 3M, 5M
    for q_type, fname, lmap in [
        ("2m", "q2m_p29_31.json", MAP_2M),
        ("3m", "q3m_p32_34.json", MAP_3M),
        ("5m", "q5m_p35_38.json", MAP_5M),
    ]:
        rows = json.loads((RAW / fname).read_text(encoding="utf-8"))
        for r in rows:
            sq = int(r["q_number"])
            if sq not in lmap:
                raise ValueError(f"Unmapped {q_type} question #{sq}")
            lnum = lmap[sq]
            order_counters[(lnum, q_type)] += 1
            questions.append({
                "lesson_number": lnum,
                "q_type": q_type,
                "order_num": order_counters[(lnum, q_type)],
                "source_q_number": sq,
                "pdf_page": int(r["pdf_page"]),
                "question_text": r["question"].strip(),
                "options": None,
                "correct_index": None,
                "answer_points": [pt.strip() for pt in r["answer_points"] if pt.strip()],
            })

    payload = {"lessons": lessons, "questions": questions}
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"Wrote {OUT} with {len(lessons)} lessons and {len(questions)} total questions.")
    by_type = Counter(q["q_type"] for q in questions)
    print("By type:", dict(by_type))
    print("\nPer lesson breakdown:")
    for num, title, _, _ in LESSON_TITLES:
        c1 = order_counters[(num, "1m")]
        c2 = order_counters[(num, "2m")]
        c3 = order_counters[(num, "3m")]
        c5 = order_counters[(num, "5m")]
        print(f"  L{num:2d}: 1M={c1:2d}, 2M={c2:2d}, 3M={c3:2d}, 5M={c5:2d} (Total={c1+c2+c3+c5:2d}) — {title}")


if __name__ == "__main__":
    build()
