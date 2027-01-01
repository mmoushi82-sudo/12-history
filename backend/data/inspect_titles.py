import json
from pathlib import Path

raw = Path(__file__).resolve().parent / "raw"

print("=== LESSONS FROM MCQ CHUNKS ===")
lessons = {}
mcq_total = 0
for name in ["mcq_p03_08.json", "mcq_p09_14.json", "mcq_p15_20.json", "mcq_p21_28.json"]:
    items = json.loads((raw / name).read_text(encoding="utf-8"))
    mcq_total += len(items)
    for it in items:
        num = it["lesson_number"]
        lessons.setdefault(num, {"title": it["lesson_title"], "count": 0})
        lessons[num]["count"] += 1

for num in sorted(lessons):
    print(f"L{num:2d} ({lessons[num]['count']:2d} MCQs): {lessons[num]['title']}")
print(f"TOTAL MCQs: {mcq_total}\n")

for name in ["q2m_p29_31.json", "q3m_p32_34.json", "q5m_p35_38.json"]:
    print(f"=== {name} ===")
    data = json.loads((raw / name).read_text(encoding="utf-8"))
    for it in data:
        q = it["question"].replace("\n", " ")
        print(f"{it['q_number']:2d}. {q[:110]}")
    print()
