import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Send,
} from 'lucide-react'
import { api } from '../lib/api'
import { formatDuration, Q_TYPE_META, TAMIL_OPTIONS } from '../lib/constants'
import LoadingScreen from '../components/LoadingScreen'

export default function ExamRoomPage() {
  const { attemptId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()

  const [exam, setExam] = useState(location.state?.exam || null)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [selectedMap, setSelectedMap] = useState({})
  const [writtenMap, setWrittenMap] = useState({})
  const [elapsed, setElapsed] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!exam) {
      api
        .getExamAttempt(attemptId)
        .then((res) => {
          if (res.status === 'completed') {
            navigate(`/results/${attemptId}`, { replace: true })
          } else {
            setExam({
              attempt_id: res.attempt_id,
              title_ta: res.title_ta,
              total_questions: res.total_questions,
              total_marks: res.total_marks,
              questions: res.answers || [],
            })
          }
        })
        .catch(() => {
          setError('Could not load exam. Please start a new exam from Exam Center.')
        })
    }
  }, [exam, attemptId, navigate])

  useEffect(() => {
    if (!exam) return
    const timer = setInterval(() => setElapsed((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [exam])

  if (error) {
    return (
      <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center">
        <p className="text-rose-700 font-semibold text-sm">{error}</p>
        <button
          onClick={() => navigate('/exam')}
          className="mt-4 px-5 py-2 rounded-xl bg-brand-600 text-white text-sm font-semibold"
        >
          Go to Exam Center
        </button>
      </div>
    )
  }

  if (!exam || !exam.questions?.length) {
    return <LoadingScreen message="Preparing exam paper..." />
  }

  const questions = exam.questions
  const q = questions[currentIdx]
  const qId = q.id ?? q.question_id

  const answeredCount = questions.filter((item) => {
    const id = item.id ?? item.question_id
    if (item.q_type === '1m') return selectedMap[id] !== undefined
    return (writtenMap[id] || '').trim().length > 0
  }).length

  const handleSubmit = async () => {
    const unanswered = questions.length - answeredCount
    const msg =
      unanswered > 0
        ? `You have ${unanswered} unanswered question(s). Submit exam now?`
        : 'All questions answered. Submit exam now?'
    if (!window.confirm(msg)) return

    setSubmitting(true)
    try {
      const answers = questions.map((item) => {
        const id = item.id ?? item.question_id
        return {
          question_id: id,
          selected_index: item.q_type === '1m' ? selectedMap[id] ?? null : null,
          written_answer: item.q_type !== '1m' ? writtenMap[id] ?? '' : null,
        }
      })
      await api.submitExam(attemptId, {
        answers,
        duration_seconds: elapsed,
      })
      navigate(`/results/${attemptId}`, { replace: true })
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Exam Bar */}
      <div className="bg-white rounded-2xl border border-ink-200 shadow-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-brand-600">Live Exam</div>
          <h1 className="font-bold text-ink-900 text-sm sm:text-base truncate">{exam.title_ta}</h1>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ink-100 text-ink-800 font-mono text-sm font-bold">
            <Clock className="w-4 h-4 text-brand-600" />
            {formatDuration(elapsed)}
          </div>
          <button
            disabled={submitting}
            onClick={handleSubmit}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Submitting...' : 'Submit'}</span>
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-5 items-start">
        {/* Main Question Card */}
        <div className="lg:col-span-8 bg-white rounded-3xl border border-ink-200/80 shadow-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-ink-100">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-ink-900 text-white text-xs font-bold">
                Question {currentIdx + 1} / {questions.length}
              </span>
              <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${Q_TYPE_META[q.q_type].badgeClass}`}>
                {q.marks} {q.marks === 1 ? 'Mark' : 'Marks'}
              </span>
            </div>
            <span className="text-xs font-medium text-ink-500">
              Lesson {q.lesson_number}: {q.lesson_title_ta}
            </span>
          </div>

          {/* Question text in Tamil (study content) */}
          <h2 className="text-base sm:text-lg font-semibold text-ink-900 tamil-leading preserve-lines">
            {q.question_text}
          </h2>

          {q.q_type === '1m' && Array.isArray(q.options) ? (
            <div className="space-y-3">
              {q.options.map((opt, idx) => {
                const selected = selectedMap[qId] === idx
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedMap((prev) => ({ ...prev, [qId]: idx }))}
                    className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3 ${
                      selected
                        ? 'border-brand-500 bg-brand-50 text-brand-950 shadow-sm'
                        : 'border-ink-200 bg-ink-50/60 hover:border-brand-300 text-ink-800'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                        selected ? 'bg-brand-600 text-white' : 'bg-white border border-ink-300 text-ink-700'
                      }`}
                    >
                      {TAMIL_OPTIONS[idx]}
                    </span>
                    <span className="text-sm sm:text-[15px] tamil-leading">{opt}</span>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-xs font-bold text-ink-600">
                Write your answer below (after submitting, you can self-grade against the PDF model answer):
              </label>
              <textarea
                rows={q.q_type === '5m' ? 10 : q.q_type === '3m' ? 6 : 4}
                value={writtenMap[qId] || ''}
                onChange={(e) => setWrittenMap((prev) => ({ ...prev, [qId]: e.target.value }))}
                placeholder="Type your answer points here..."
                className="w-full p-4 rounded-2xl border border-ink-300 text-sm tamil-leading focus:outline-none focus:ring-2 focus:ring-brand-500 bg-ink-50/40"
              />
              <div className="text-[11px] text-ink-400 text-right">
                {(writtenMap[qId] || '').trim().split(/\s+/).filter(Boolean).length} words
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="pt-4 border-t border-ink-100 flex items-center justify-between gap-3">
            <button
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-ink-200 text-sm font-semibold text-ink-700 hover:bg-ink-100 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>

            {currentIdx < questions.length - 1 ? (
              <button
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-ink-900 hover:bg-brand-600 text-white text-sm font-semibold transition-colors"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                disabled={submitting}
                onClick={handleSubmit}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
              >
                <CheckCircle2 className="w-4 h-4" />
                Finish & Submit
              </button>
            )}
          </div>
        </div>

        {/* Question Palette */}
        <aside className="lg:col-span-4 bg-white rounded-3xl border border-ink-200/80 shadow-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-ink-900">Question Palette</h3>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
              {answeredCount}/{questions.length} answered
            </span>
          </div>

          <div className="h-2 bg-ink-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all"
              style={{ width: `${(answeredCount / questions.length) * 100}%` }}
            />
          </div>

          <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-5 gap-2 max-h-[380px] overflow-y-auto pr-1">
            {questions.map((item, idx) => {
              const id = item.id ?? item.question_id
              const isAnswered =
                item.q_type === '1m'
                  ? selectedMap[id] !== undefined
                  : (writtenMap[id] || '').trim().length > 0
              const isCurrent = idx === currentIdx
              return (
                <button
                  key={id}
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-9 rounded-lg text-xs font-bold transition-all ${
                    isCurrent
                      ? 'bg-brand-600 text-white ring-2 ring-brand-200'
                      : isAnswered
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
                  }`}
                >
                  {idx + 1}
                </button>
              )
            })}
          </div>

          <div className="pt-3 border-t border-ink-100 flex flex-wrap gap-3 text-[11px] text-ink-500">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-brand-600 inline-block" /> Current
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300 inline-block" /> Answered
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-ink-100 inline-block" /> Unanswered
            </span>
          </div>
        </aside>
      </div>
    </div>
  )
}
