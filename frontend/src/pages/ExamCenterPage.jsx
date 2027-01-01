import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ClipboardCheck, Play, Shuffle, Sparkles, Zap } from 'lucide-react'
import { api } from '../lib/api'
import { Q_TYPE_META } from '../lib/constants'
import LoadingScreen from '../components/LoadingScreen'

export default function ExamCenterPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [lessons, setLessons] = useState([])
  const [lessonId, setLessonId] = useState(searchParams.get('lesson') || 'all')
  const [selectedTypes, setSelectedTypes] = useState(['1m'])
  const [questionCount, setQuestionCount] = useState(20)
  const [shuffle, setShuffle] = useState(true)
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api
      .getLessons()
      .then((res) => setLessons(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const toggleType = (t) => {
    setSelectedTypes((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
    )
  }

  const startCustomExam = async (overrides = null) => {
    setError('')
    const types = overrides?.q_types || selectedTypes
    if (!types.length) {
      setError('Select at least one question type (1M / 2M / 3M / 5M).')
      return
    }
    setStarting(true)
    try {
      const targetLesson =
        overrides?.lesson_id !== undefined
          ? overrides.lesson_id
          : lessonId === 'all'
            ? null
            : Number(lessonId)
      const count = overrides?.question_count !== undefined ? overrides.question_count : questionCount
      const res = await api.startExam({
        lesson_id: targetLesson,
        q_types: types,
        question_count: count === 0 ? null : count,
        shuffle: overrides?.shuffle ?? shuffle,
        title_ta: overrides?.title_ta || null,
      })
      navigate(`/exam/${res.attempt_id}`, { state: { exam: res } })
    } catch (err) {
      setError(err.message)
    } finally {
      setStarting(false)
    }
  }

  if (loading) return <LoadingScreen message="Loading exam center..." />

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-ink-900">
          Exam Center
        </h1>
        <p className="text-sm text-ink-500 mt-1.5 leading-relaxed">
          Create custom lesson-wise or full-syllabus exams across 1, 2, 3, and 5-mark questions.
        </p>
      </div>

      {/* Quick Presets */}
      <div className="grid sm:grid-cols-3 gap-4">
        <button
          disabled={starting}
          onClick={() =>
            startCustomExam({
              lesson_id: null,
              q_types: ['1m'],
              question_count: 20,
              shuffle: true,
              title_ta: 'Quick 1-Mark Mock Test (20)',
            })
          }
          className="text-left bg-gradient-to-br from-sky-600 to-sky-700 text-white rounded-2xl p-5 shadow-card hover:shadow-lift hover:-translate-y-0.5 transition-all"
        >
          <Zap className="w-6 h-6 text-sky-200 mb-3" />
          <div className="font-bold text-base">Quick 1M Test</div>
          <div className="text-xs text-sky-100 mt-1">
            20 random MCQs from all 15 lessons
          </div>
        </button>

        <button
          disabled={starting}
          onClick={() =>
            startCustomExam({
              lesson_id: null,
              q_types: ['2m', '3m'],
              question_count: 10,
              shuffle: true,
              title_ta: '2M & 3M Written Practice (10)',
            })
          }
          className="text-left bg-gradient-to-br from-emerald-600 to-emerald-700 text-white rounded-2xl p-5 shadow-card hover:shadow-lift hover:-translate-y-0.5 transition-all"
        >
          <ClipboardCheck className="w-6 h-6 text-emerald-200 mb-3" />
          <div className="font-bold text-base">2M & 3M Practice</div>
          <div className="text-xs text-emerald-100 mt-1">
            Write answers and self-grade with PDF key
          </div>
        </button>

        <button
          disabled={starting}
          onClick={() =>
            startCustomExam({
              lesson_id: null,
              q_types: ['1m', '2m', '3m'],
              question_count: 30,
              shuffle: true,
              title_ta: 'Full Mock Exam (1M + 2M + 3M)',
            })
          }
          className="text-left bg-gradient-to-br from-brand-600 to-brand-700 text-white rounded-2xl p-5 shadow-card hover:shadow-lift hover:-translate-y-0.5 transition-all"
        >
          <Sparkles className="w-6 h-6 text-brand-200 mb-3" />
          <div className="font-bold text-base">Full Mock Exam</div>
          <div className="text-xs text-brand-100 mt-1">
            30 mixed questions (1, 2 & 3 marks)
          </div>
        </button>
      </div>

      {/* Custom Exam Builder */}
      <div className="bg-white rounded-3xl border border-ink-200/80 shadow-card p-6 sm:p-8 space-y-6">
        <h2 className="text-lg font-bold text-ink-900">Build Custom Exam</h2>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        <div className="space-y-2">
          <label className="text-xs font-bold text-ink-600 uppercase tracking-wide">
            1. Select Lesson
          </label>
          <select
            value={lessonId}
            onChange={(e) => setLessonId(e.target.value)}
            className="w-full px-4 py-3 rounded-xl border border-ink-200 bg-ink-50 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-brand-500"
          >
            <option value="all">All 15 Lessons (Full Syllabus)</option>
            {lessons.map((l) => (
              <option key={l.id} value={String(l.id)}>
                Lesson {l.number}: {l.title_ta} (1M:{l.counts.m1}, 2M:{l.counts.m2}, 3M:{l.counts.m3}, 5M:{l.counts.m5})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-ink-600 uppercase tracking-wide">
            2. Question Types (Multi-select)
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {['1m', '2m', '3m', '5m'].map((t) => {
              const active = selectedTypes.includes(t)
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleType(t)}
                  className={`p-3.5 rounded-xl border-2 text-left transition-all ${
                    active
                      ? 'border-brand-500 bg-brand-50 text-brand-900'
                      : 'border-ink-200 bg-white text-ink-700 hover:border-ink-300'
                  }`}
                >
                  <div className="font-bold text-sm">{Q_TYPE_META[t].label}</div>
                  <div className="text-[11px] text-ink-500 mt-0.5">
                    {t === '1m' ? 'Auto-graded' : 'Self-graded'}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <label className="text-xs font-bold text-ink-600 uppercase tracking-wide">
              3. Question Count
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                { val: 10, label: '10' },
                { val: 20, label: '20' },
                { val: 30, label: '30' },
                { val: 50, label: '50' },
                { val: 0, label: 'All' },
              ].map(({ val, label }) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setQuestionCount(val)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
                    questionCount === val
                      ? 'bg-ink-900 text-white border-ink-900'
                      : 'bg-white text-ink-700 border-ink-200 hover:bg-ink-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-ink-600 uppercase tracking-wide">
              4. Question Order
            </label>
            <button
              type="button"
              onClick={() => setShuffle((v) => !v)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                shuffle
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-white border-ink-200 text-ink-600'
              }`}
            >
              <Shuffle className="w-4 h-4" />
              <span>{shuffle ? 'Shuffle: On' : 'Sequential Order'}</span>
            </button>
          </div>
        </div>

        <div className="pt-2">
          <button
            disabled={starting}
            onClick={() => startCustomExam()}
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-md transition-colors disabled:opacity-60"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{starting ? 'Starting exam...' : 'Start Exam'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
