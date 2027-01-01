import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  CheckCircle2,
  Clock,
  RotateCcw,
  Save,
  XCircle,
} from 'lucide-react'
import { api } from '../lib/api'
import {
  formatDateEn,
  formatDuration,
  getScoreFeedback,
  Q_TYPE_META,
  TAMIL_OPTIONS,
} from '../lib/constants'
import LoadingScreen from '../components/LoadingScreen'

export default function ExamResultPage() {
  const { attemptId } = useParams()
  const [result, setResult] = useState(null)
  const [filter, setFilter] = useState('all')
  const [selfGrades, setSelfGrades] = useState({})
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .getExamAttempt(attemptId)
      .then((res) => {
        setResult(res)
        const initialGrades = {}
        for (const a of res.answers) {
          if (a.q_type !== '1m') {
            initialGrades[a.question_id] = a.awarded_marks
          }
        }
        setSelfGrades(initialGrades)
      })
      .finally(() => setLoading(false))
  }, [attemptId])

  if (loading) return <LoadingScreen message="Calculating results..." />
  if (!result) {
    return (
      <div className="bg-white rounded-2xl p-8 text-center border border-ink-200">
        Exam result not found.
      </div>
    )
  }

  const feedback = getScoreFeedback(result.percentage)
  const hasWritten = result.answers.some((a) => a.q_type !== '1m')

  const saveSelfGrades = async () => {
    setSaving(true)
    setSavedMsg('')
    try {
      const grades = Object.entries(selfGrades).map(([qid, awarded_marks]) => ({
        question_id: Number(qid),
        awarded_marks: Number(awarded_marks),
      }))
      const updated = await api.selfGradeExam(attemptId, grades)
      setResult(updated)
      setSavedMsg('Self-evaluation saved!')
    } finally {
      setSaving(false)
    }
  }

  const visible = result.answers.filter((a) => {
    if (filter === 'correct') return a.is_correct === true
    if (filter === 'wrong') return a.is_correct === false
    return true
  })

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Score Summary */}
      <div className="bg-white rounded-3xl border border-ink-200/80 shadow-lift p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${feedback.bg} ${feedback.color}`}>
              {feedback.title}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-ink-900">
              {result.title_ta}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-ink-500">
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Time: {formatDuration(result.duration_seconds)}
              </span>
              <span>{formatDateEn(result.submitted_at || result.started_at)}</span>
            </div>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            <div className="w-24 h-24 rounded-full bg-gradient-to-br from-brand-50 to-brand-100 border-4 border-brand-500 flex flex-col items-center justify-center">
              <span className="text-2xl font-extrabold text-brand-700">{result.percentage}%</span>
              <span className="text-[10px] font-bold text-ink-500">SCORE</span>
            </div>
            <div className="space-y-1 text-sm">
              <div>
                Marks:{' '}
                <strong className="text-ink-900">
                  {result.scored_marks} / {result.total_marks}
                </strong>
              </div>
              <div className="text-emerald-700 font-semibold">
                Correct: {result.correct_count} / {result.total_questions}
              </div>
              <div className="flex gap-2 pt-2">
                <Link
                  to="/exam"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  New Exam
                </Link>
                <Link
                  to="/"
                  className="px-3 py-1.5 rounded-lg bg-ink-100 text-ink-700 text-xs font-semibold hover:bg-ink-200"
                >
                  Home
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Self Grade Save */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-white border border-ink-200 rounded-xl p-1">
          {[
            { id: 'all', label: `All (${result.answers.length})` },
            { id: 'correct', label: `Correct (${result.answers.filter((a) => a.is_correct === true).length})` },
            { id: 'wrong', label: `Wrong (${result.answers.filter((a) => a.is_correct === false).length})` },
          ].map(({ id, label }) => (
            <button
              key={id}
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                filter === id ? 'bg-ink-900 text-white' : 'text-ink-600 hover:bg-ink-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {hasWritten && (
          <div className="flex items-center gap-3">
            {savedMsg && <span className="text-xs font-semibold text-emerald-700">{savedMsg}</span>}
            <button
              disabled={saving}
              onClick={saveSelfGrades}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Self-Evaluation'}
            </button>
          </div>
        )}
      </div>

      {/* Review List */}
      <div className="space-y-4">
        {visible.map((a, idx) => (
          <article
            key={a.question_id}
            className="bg-white rounded-2xl border border-ink-200/80 shadow-card p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-lg bg-ink-100 text-ink-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${Q_TYPE_META[a.q_type].badgeClass}`}>
                      {a.marks} {a.marks === 1 ? 'Mark' : 'Marks'}
                    </span>
                    <span className="text-[11px] text-ink-400">
                      Lesson {a.lesson_number}
                    </span>
                  </div>
                  <h3 className="font-semibold text-ink-900 text-sm sm:text-[15px] tamil-leading preserve-lines">
                    {a.question_text}
                  </h3>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${
                  a.is_correct === true
                    ? 'bg-emerald-50 text-emerald-700'
                    : a.is_correct === false
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-amber-50 text-amber-700'
                }`}
              >
                {a.is_correct === true ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : a.is_correct === false ? (
                  <XCircle className="w-3.5 h-3.5" />
                ) : null}
                {a.awarded_marks}/{a.marks}
              </span>
            </div>

            {a.q_type === '1m' && Array.isArray(a.options) ? (
              <div className="sm:pl-10 grid sm:grid-cols-2 gap-2">
                {a.options.map((opt, oIdx) => {
                  const isCorrect = oIdx === a.correct_index
                  const isSelected = oIdx === a.selected_index
                  let cls = 'bg-ink-50 border-ink-200 text-ink-700'
                  if (isCorrect) cls = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold'
                  else if (isSelected && !isCorrect) cls = 'bg-rose-50 border-rose-400 text-rose-800'
                  return (
                    <div key={oIdx} className={`p-3 rounded-xl border text-xs sm:text-sm flex items-start gap-2 ${cls}`}>
                      <span className="font-bold">{TAMIL_OPTIONS[oIdx]})</span>
                      <span className="tamil-leading">{opt}</span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="sm:pl-10 grid md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-ink-50 border border-ink-200 p-4">
                  <div className="text-[11px] font-bold text-ink-500 mb-2">Your Answer</div>
                  <p className="text-sm text-ink-800 tamil-leading preserve-lines">
                    {a.written_answer?.trim() || '— (Not answered)'}
                  </p>
                </div>

                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-1.5">
                  <div className="text-[11px] font-bold text-emerald-700 mb-1">
                    Model Answer Points
                  </div>
                  {(a.answer_points || []).map((pt, i) => (
                    <div key={i} className="text-xs sm:text-sm text-ink-800 flex items-start gap-2 tamil-leading">
                      <span className="text-brand-600 font-bold text-[10px] mt-1">◆</span>
                      <span>{pt}</span>
                    </div>
                  ))}

                  <div className="pt-3 mt-3 border-t border-emerald-200 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink-700">Self Score:</span>
                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: a.marks + 1 }, (_, score) => (
                        <button
                          key={score}
                          type="button"
                          onClick={() =>
                            setSelfGrades((prev) => ({ ...prev, [a.question_id]: score }))
                          }
                          className={`w-7 h-7 rounded-lg text-xs font-bold transition-colors ${
                            Number(selfGrades[a.question_id] ?? 0) === score
                              ? 'bg-emerald-600 text-white'
                              : 'bg-white border border-ink-300 text-ink-700 hover:bg-emerald-100'
                          }`}
                        >
                          {score}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  )
}
