from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

QType = Literal["1m", "2m", "3m", "5m"]


class AuthConfigResponse(BaseModel):
    google_client_id: str
    auth_configured: bool
    dev_login_enabled: bool
    app_name: str


class GoogleAuthRequest(BaseModel):
    credential: str = Field(..., min_length=10)


class DevLoginRequest(BaseModel):
    name: str = Field(default="Student (Demo)", min_length=1, max_length=120)
    email: str = Field(default="student.demo@example.com", min_length=3, max_length=200)


class UserOut(BaseModel):
    id: int
    email: str
    name: str
    picture_url: str | None = None
    created_at: datetime
    last_login_at: datetime

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class LessonCounts(BaseModel):
    m1: int = 0
    m2: int = 0
    m3: int = 0
    m5: int = 0
    total: int = 0


class LessonOut(BaseModel):
    id: int
    number: int
    title_ta: str
    section: str
    section_ta: str
    description_ta: str | None = None
    counts: LessonCounts
    learned_count: int = 0
    bookmarked_count: int = 0
    best_exam_percent: float | None = None


class QuestionOut(BaseModel):
    id: int
    lesson_id: int
    lesson_number: int
    lesson_title_ta: str
    q_type: QType
    marks: int
    order_num: int
    source_q_number: int | None = None
    pdf_page: int | None = None
    question_text: str
    options: list[str] | None = None
    correct_index: int | None = None
    answer_points: list[str] | None = None
    is_learned: bool = False
    is_bookmarked: bool = False
    times_practiced: int = 0


class ExamQuestionOut(BaseModel):
    id: int
    lesson_id: int
    lesson_number: int
    lesson_title_ta: str
    q_type: QType
    marks: int
    question_text: str
    options: list[str] | None = None


class ProgressMarkRequest(BaseModel):
    question_id: int
    is_learned: bool | None = None
    is_bookmarked: bool | None = None


class ProgressMarkResponse(BaseModel):
    question_id: int
    is_learned: bool
    is_bookmarked: bool
    times_practiced: int


class LessonProgressItem(BaseModel):
    lesson_id: int
    lesson_number: int
    title_ta: str
    section: str
    total_questions: int
    learned_count: int
    percent: float


class ProgressSummaryResponse(BaseModel):
    total_questions: int
    total_learned: int
    total_bookmarked: int
    overall_percent: float
    total_exams_completed: int
    average_score_percent: float
    best_score_percent: float
    by_type: dict[str, dict[str, int]]
    by_lesson: list[LessonProgressItem]


class ExamStartRequest(BaseModel):
    lesson_id: int | None = None
    q_types: list[QType] = Field(default_factory=lambda: ["1m"])
    question_count: int | None = Field(default=None, ge=1, le=250)
    shuffle: bool = True
    title_ta: str | None = None


class ExamStartResponse(BaseModel):
    attempt_id: int
    title_ta: str
    mode: str
    q_types: list[str]
    total_questions: int
    total_marks: int
    started_at: datetime
    questions: list[ExamQuestionOut]


class ExamAnswerSubmit(BaseModel):
    question_id: int
    selected_index: int | None = None
    written_answer: str | None = None
    self_marks: float | None = Field(default=None, ge=0)


class ExamSubmitRequest(BaseModel):
    answers: list[ExamAnswerSubmit]
    duration_seconds: int = Field(default=0, ge=0)


class ExamSelfGradeItem(BaseModel):
    question_id: int
    awarded_marks: float = Field(..., ge=0)


class ExamSelfGradeRequest(BaseModel):
    grades: list[ExamSelfGradeItem]


class ExamAnswerResultOut(BaseModel):
    question_id: int
    lesson_number: int
    lesson_title_ta: str
    q_type: QType
    marks: int
    question_text: str
    options: list[str] | None = None
    correct_index: int | None = None
    answer_points: list[str] | None = None
    selected_index: int | None = None
    written_answer: str | None = None
    is_correct: bool | None = None
    awarded_marks: float


class ExamResultOut(BaseModel):
    attempt_id: int
    title_ta: str
    mode: str
    lesson_id: int | None = None
    q_types: list[str]
    status: str
    total_questions: int
    total_marks: int
    scored_marks: float
    correct_count: int
    percentage: float
    duration_seconds: int
    started_at: datetime
    submitted_at: datetime | None = None
    answers: list[ExamAnswerResultOut]


class ExamHistoryItemOut(BaseModel):
    attempt_id: int
    title_ta: str
    mode: str
    lesson_id: int | None = None
    q_types: list[str]
    status: str
    total_questions: int
    total_marks: int
    scored_marks: float
    correct_count: int
    percentage: float
    duration_seconds: int
    started_at: datetime
    submitted_at: datetime | None = None
