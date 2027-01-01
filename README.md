# 12th History Study & Exam Portal

Full-stack web application built from the **Ranipettai District CEO 12th Standard History Study Guide (2024–2025, Tamil Medium)** PDF.

## Features

- **English UI, Tamil Study Content:** All app UI labels, buttons, code, scripts, and exam controls are in English. Only the study content (lesson titles, questions, MCQ options, and answer points) is in Tamil.
- **Mandatory Google Login:** Students must sign in with Google before accessing lessons, bookmarks, or exams.
- **15 Lessons Organized Individually:**
  - Indian History: Lessons **1–9**
  - World History: Lessons **10–15**
- **377 Questions Extracted from PDF:**
  - **1-Mark (MCQ):** 233
  - **2-Mark (Short Answer):** 60
  - **3-Mark (Medium Answer):** 52
  - **5-Mark (Long Answer):** 32
- **Learn Mode:** Show/Hide answers toggle, search, bookmarks, mark as learned.
- **Exam Mode:** Lesson-wise exams, full-syllabus exams, quick 20-MCQ test, 2M/3M written practice, stopwatch, question palette, auto-grading (1M), self-grading (2M/3M/5M), and saved exam history in **Neon PostgreSQL**.

## Tech Stack

- **Frontend:** React 18 + Vite + Tailwind CSS + `@react-oauth/google`
- **Backend:** FastAPI + SQLAlchemy 2 + `psycopg` + `google-auth` + `PyJWT`
- **Database:** Neon PostgreSQL (`DATABASE_URL` in `backend/.env`)

## Run Locally

### Terminal 1 — Backend (FastAPI)

```powershell
cd "d:\Magizh technologies\12-history\backend"
python run.py
```

Runs at `http://localhost:8000` (docs: `http://localhost:8000/docs`).

### Terminal 2 — Frontend (React + Vite)

```powershell
cd "d:\Magizh technologies\12-history\frontend"
npm install
npm run dev
```

Runs at `http://localhost:5173`.
