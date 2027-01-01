import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Eye,
  EyeOff,
  Search,
  Sparkles,
} from 'lucide-react'
import { api } from '../lib/api'
import { getSectionLabel, Q_TYPE_META, TAMIL_OPTIONS } from '../lib/constants'
import LoadingScreen from '../components/LoadingScreen'

export default function LessonPage() {
  const { lessonId } = useParams()
  const navigate = useNavigate()
  const [lesson, setLesson] = useState(null)
  const [questions, setQuestions] = useState([])
  const [activeType, setActiveType] = useState('1m')
  const [showAnswers, setShowAnswers] = useState(true)
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false)
  const [search, setSearch] = useState('')
  const [pickedOptions, setPickedOptions] = useState({})
  const [expandedIds, setExpandedIds] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    async function load() {
      setLoading(true)
      try {
        const [lessonRes, qRes] = await Promise.all([
          api.getLesson(lessonId),
          api.getLessonQuestions(lessonId),
        ])
        if (mounted) {
          setLesson(lessonRes)
          setQuestions(qRes)
        }
      } catch (err) {
        if (mounted) setError(err.message)
      } finally {
        if (mounted) setLoading(false)
      }
    }
    load()
    return () => {
      mounted = false
    }
  }, [lessonId])

  const countsByType = useMemo(() => {
    const c = { '1m': 0, '2m': 0, '3m': 0, '5m': 0 }
    for (const q of questions) {
      if (c[q.q_type] !== undefined) c[q.q_type]++
    }
    return c
  }, [questions])

  const visibleQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (q.q_type !== activeType) return false
      if (bookmarkedOnly && !q.is_bookmarked) return false
      if (search.trim()) {
        const needle = search.trim().toLowerCase()
        const inText = q.question_text.toLowerCase().includes(needle)
        const inOpts = (q.options || []).some((o) => o.toLowerCase().includes(needle))
        const inAns = (q.answer_points || []).some((a) => a.toLowerCase().includes(needle))
        if (!inText && !inOpts && !inAns) return false
      }
      return true
    })
  }, [questions, activeType, bookmarkedOnly, search])

  const toggleProgress = async (q, field) => {
    const nextVal = !q[field]
    setQuestions((prev) =>
      prev.map((item) => (item.id === q.id ? { ...item, [field]: nextVal } : item)),
    )
    try {
      await api.markProgress({ question_id: q.id, [field]: nextVal })
      if (field === 'is_learned') {
        setLesson((prev) =>
          prev ? { ...prev, learned_count: prev.learned_count + (nextVal ? 1 : -1) } : prev,
        )
      }
    } catch {
      setQuestions((prev) =>
        prev.map((item) => (item.id === q.id ? { ...item, [field]: q[field] } : item)),
      )
    }
  }

  const handleStartLessonExam = async (type) => {
    try {
      const res = await api.startExam({
        lesson_id: Number(lessonId),
        q_types: [type],
        shuffle: true,
      })
      navigate(`/exam/${res.attempt_id}`, { state: { exam: res } })
    } catch (err) {
      setError(err.message)
    }
  }

  const toggleExpanded = (id) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  if (loading) return <LoadingScreen message="Loading lesson questions..." />
  if (!lesson) {
    return (
      <div className="bg-white rounded-2xl p-8 text-center border border-ink-200">
        <p className="text-ink-700 font-semibold">{error || 'Lesson not found'}</p>
        <Link to="/" className="mt-4 inline-block text-brand-600 font-semibold text-sm">
          ← Back to Home
        </Link>
      </div>
    )
  }

  const learnedPct =
    lesson.counts.total > 0 ? Math.round((lesson.learned_count / lesson.counts.total) * 100) : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-ink-200/80 shadow-card p-6 sm:p-7">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-500 hover:text-brand-600 mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Lessons</span>
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-brand-50 text-brand-700 border border-brand-200">
                Lesson {lesson.number}
              </span>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-ink-100 text-ink-600">
                {getSectionLabel(lesson.section)}
              </span>
            </div>
            {/* Lesson title in Tamil (study content) */}
            <h1 className="text-xl sm:text-2xl font-bold text-ink-900 tamil-leading">
              {lesson.title_ta}
            </h1>
            <div className="flex items-center gap-3 text-xs text-ink-500">
              <span>
                Learned: <strong className="text-ink-800">{lesson.learned_count}</strong> /{' '}
                {lesson.counts.total} ({learnedPct}%)
              </span>
              <div className="w-32 h-2 bg-ink-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all"
                  style={{ width: `${learnedPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {countsByType[activeType] > 0 && (
              <button
                onClick={() => handleStartLessonExam(activeType)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold shadow-sm transition-colors"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>Start {Q_TYPE_META[activeType].label} Exam</span>
              </button>
            )}
            <Link
              to={`/exam?lesson=${lesson.id}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ink-100 hover:bg-ink-200 text-ink-800 text-sm font-semibold transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Mixed Exam</span>
            </Link>
          </div>
        </div>

        {/* Type Tabs */}
        <div className="mt-6 pt-5 border-t border-ink-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {['1m', '2m', '3m', '5m'].map((t) => {
              const meta = Q_TYPE_META[t]
              const active = activeType === t
              return (
                <button
                  key={t}
                  onClick={() => setActiveType(t)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-2 ${
                    active ? meta.pillActive : 'bg-ink-100 text-ink-700 hover:bg-ink-200'
                  }`}
                >
                  <span>{meta.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] ${
                      active ? 'bg-white/25 text-white' : 'bg-white text-ink-600'
                    }`}
                  >
                    {countsByType[t]}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-ink-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions..."
                className="pl-9 pr-3 py-2 w-48 sm:w-56 rounded-xl border border-ink-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <button
              onClick={() => setBookmarkedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                bookmarkedOnly
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-ink-200 text-ink-600 hover:bg-ink-50'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${bookmarkedOnly ? 'fill-amber-500 text-amber-500' : ''}`} />
              <span>Bookmarked</span>
            </button>

            <button
              onClick={() => setShowAnswers((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                showAnswers
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-ink-900 border-ink-900 text-white'
              }`}
            >
              {showAnswers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{showAnswers ? 'Answers: Shown' : 'Answers: Hidden'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Question Cards */}
      {visibleQuestions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-ink-200 p-10 text-center text-ink-500 text-sm">
          No questions found for this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleQuestions.map((q, idx) => {
            const picked = pickedOptions[q.id]
            const isAnswerVisible = showAnswers || expandedIds[q.id]
            return (
              <article
                key={q.id}
                className={`bg-white rounded-2xl border transition-all shadow-card p-5 sm:p-6 ${
                  q.is_learned ? 'border-emerald-200/90' : 'border-ink-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-ink-100 text-ink-700 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${Q_TYPE_META[q.q_type].badgeClass}`}
                        >
                          {q.marks} {q.marks === 1 ? 'Mark' : 'Marks'}
                        </span>
                        {q.pdf_page && (
                          <span className="text-[10px] text-ink-400">
                            PDF Page {q.pdf_page}
                          </span>
                        )}
                      </div>
                      {/* Question text in Tamil (study content) */}
                      <h3 className="font-semibold text-ink-900 text-[15px] sm:text-base tamil-leading preserve-lines">
                        {q.question_text}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => toggleProgress(q, 'is_bookmarked')}
                      title="Bookmark question"
                      className={`p-2 rounded-lg transition-colors ${
                        q.is_bookmarked
                          ? 'bg-amber-50 text-amber-600'
                          : 'text-ink-400 hover:bg-ink-100 hover:text-ink-700'
                      }`}
                    >
                      <Bookmark className={`w-4 h-4 ${q.is_bookmarked ? 'fill-amber-500' : ''}`} />
                    </button>
                    <button
                      onClick={() => toggleProgress(q, 'is_learned')}
                      title={q.is_learned ? 'Marked as learned' : 'Mark as learned'}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        q.is_learned
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-ink-100 text-ink-600 hover:bg-emerald-50 hover:text-emerald-700'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{q.is_learned ? 'Learned' : 'Mark'}</span>
                    </button>
                  </div>
                </div>

                {/* 1-Mark Options */}
                {q.q_type === '1m' && Array.isArray(q.options) && (
                  <div className="mt-4 sm:pl-11 grid sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, optIdx) => {
                      const isCorrect = optIdx === q.correct_index
                      const isPicked = picked === optIdx
                      const revealThis = showAnswers || picked !== undefined

                      let style = 'bg-ink-50 border-ink-200 text-ink-800 hover:border-brand-300'
                      if (revealThis && isCorrect) {
                        style = 'bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold'
                      } else if (revealThis && isPicked && !isCorrect) {
                        style = 'bg-rose-50 border-rose-400 text-rose-800'
                      } else if (isPicked) {
                        style = 'bg-brand-50 border-brand-400 text-brand-900'
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() =>
                            setPickedOptions((prev) => ({ ...prev, [q.id]: optIdx }))
                          }
                          className={`text-left px-3.5 py-2.5 rounded-xl border text-sm transition-all flex items-start gap-2.5 ${style}`}
                        >
                          <span
                            className={`w-6 h-6 rounded-md text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                              revealThis && isCorrect
                                ? 'bg-emerald-600 text-white'
                                : revealThis && isPicked && !isCorrect
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-white border border-ink-200 text-ink-700'
                            }`}
                          >
                            {TAMIL_OPTIONS[optIdx]}
                          </span>
                          {/* Option text in Tamil (study content) */}
                          <span className="tamil-leading">{opt}</span>
                        </button>
                      )
                    })}
                  </div>
                )}

                {/* 2M / 3M / 5M Answer Points */}
                {q.q_type !== '1m' && (
                  <div className="mt-4 sm:pl-11">
                    {!showAnswers && (
                      <button
                        onClick={() => toggleExpanded(q.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700 mb-2"
                      >
                        {isAnswerVisible ? (
                          <>
                            <ChevronUp className="w-4 h-4" />
                            Hide Answer
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-4 h-4" />
                            Show Answer
                          </>
                        )}
                      </button>
                    )}

                    {isAnswerVisible && Array.isArray(q.answer_points) && (
                      <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 p-4 space-y-2">
                        <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide mb-1">
                          Answer Points
                        </div>
                        {q.answer_points.map((pt, i) => {
                          const isHeading = pt.trim().endsWith(':')
                          if (isHeading) {
                            return (
                              <div
                                key={i}
                                className="font-bold text-ink-900 text-sm pt-2 first:pt-0"
                              >
                                {pt}
                              </div>
                            )
                          }
                          return (
                            <div
                              key={i}
                              className="flex items-start gap-2.5 text-sm text-ink-800 tamil-leading"
                            >
                              <span className="text-brand-600 font-bold mt-1 text-xs">◆</span>
                              <span>{pt}</span>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
