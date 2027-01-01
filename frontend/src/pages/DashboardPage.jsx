import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  BookOpen,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  Target,
  TrendingUp,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../lib/api'
import { getSectionLabel } from '../lib/constants'
import LoadingScreen from '../components/LoadingScreen'

export default function DashboardPage() {
  const { user } = useAuth()
  const [lessons, setLessons] = useState([])
  const [summary, setSummary] = useState(null)
  const [sectionFilter, setSectionFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true
    async function load() {
      setLoading(true)
      try {
        const [lessonsRes, summaryRes] = await Promise.all([
          api.getLessons(),
          api.getProgressSummary(),
        ])
        if (mounted) {
          setLessons(lessonsRes)
          setSummary(summaryRes)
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
  }, [])

  if (loading) return <LoadingScreen message="Loading lessons and progress..." />

  const filtered =
    sectionFilter === 'all' ? lessons : lessons.filter((l) => l.section === sectionFilter)

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-ink-900 via-[#1f2940] to-brand-800 text-white p-6 sm:p-9 shadow-lift">
        <div className="absolute -right-16 -top-20 w-72 h-72 rounded-full bg-brand-400/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold bg-white/10 border border-white/15 px-3 py-1 rounded-full text-brand-200">
              <span>Class 12 History • Tamil Medium Study Guide</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold leading-snug">
              Welcome, {user?.name?.split(' ')[0] || 'Student'}!
            </h1>
            <p className="text-sm sm:text-base text-ink-200 leading-relaxed">
              Study 1, 2, 3, and 5-mark questions lesson by lesson, and take timed exams to track
              and improve your scores.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/exam"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm shadow-md transition-colors"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Take Exam</span>
            </Link>
            <Link
              to="/bookmarks"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold text-sm transition-colors"
            >
              <Bookmark className="w-4 h-4" />
              <span>Bookmarks ({summary?.total_bookmarked || 0})</span>
            </Link>
          </div>
        </div>
      </section>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      {summary && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-ink-200/80 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-500">Overall Progress</span>
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-bold text-ink-900">
              {summary.overall_percent}%
            </div>
            <div className="mt-1 text-xs text-ink-500">
              {summary.total_learned} / {summary.total_questions} learned
            </div>
            <div className="mt-3 h-2 rounded-full bg-ink-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${Math.min(100, summary.overall_percent)}%` }}
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-ink-200/80 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-500">1-Mark MCQs</span>
              <div className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                <Target className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-bold text-ink-900">
              {summary.by_type['1m']?.learned || 0}
              <span className="text-base font-medium text-ink-400">
                {' '}
                / {summary.by_type['1m']?.total || 0}
              </span>
            </div>
            <div className="mt-1 text-xs text-ink-500">Multiple choice questions</div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-ink-200/80 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-500">2M • 3M • 5M</span>
              <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <BookOpen className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-bold text-ink-900">
              {(summary.by_type['2m']?.learned || 0) +
                (summary.by_type['3m']?.learned || 0) +
                (summary.by_type['5m']?.learned || 0)}
              <span className="text-base font-medium text-ink-400">
                {' '}
                /{' '}
                {(summary.by_type['2m']?.total || 0) +
                  (summary.by_type['3m']?.total || 0) +
                  (summary.by_type['5m']?.total || 0)}
              </span>
            </div>
            <div className="mt-1 text-xs text-ink-500">Short, medium & long answers</div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-ink-200/80 shadow-card">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-500">Exam Average</span>
              <div className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-bold text-ink-900">
              {summary.average_score_percent}%
            </div>
            <div className="mt-1 text-xs text-ink-500 flex items-center gap-1">
              <Award className="w-3.5 h-3.5 text-amber-500" />
              {summary.total_exams_completed} exams • Best: {summary.best_score_percent}%
            </div>
          </div>
        </section>
      )}

      {/* Lesson Grid */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-ink-900">Lessons</h2>
            <p className="text-xs sm:text-sm text-ink-500 mt-0.5">
              All 15 lessons split into 1, 2, 3, and 5-mark questions.
            </p>
          </div>

          <div className="inline-flex bg-white border border-ink-200 rounded-xl p-1 self-start">
            {[
              { id: 'all', label: `All (${lessons.length})` },
              { id: 'indian', label: 'Indian History (1–9)' },
              { id: 'world', label: 'World History (10–15)' },
            ].map(({ id, label }) => (
              <button
                key={id}
                onClick={() => setSectionFilter(id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  sectionFilter === id
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-ink-600 hover:bg-ink-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((lesson) => {
            const pct =
              lesson.counts.total > 0
                ? Math.round((lesson.learned_count / lesson.counts.total) * 100)
                : 0
            return (
              <div
                key={lesson.id}
                className="group bg-white rounded-2xl border border-ink-200/80 shadow-card hover:shadow-lift hover:border-brand-200 transition-all p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`w-9 h-9 rounded-xl font-bold text-sm flex items-center justify-center shrink-0 ${
                          lesson.section === 'indian'
                            ? 'bg-brand-50 text-brand-700 border border-brand-200'
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                        }`}
                      >
                        {lesson.number}
                      </span>
                      <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-ink-100 text-ink-600">
                        {getSectionLabel(lesson.section)}
                      </span>
                    </div>
                    {lesson.best_exam_percent !== null && (
                      <span className="text-[11px] font-bold px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Best {lesson.best_exam_percent}%
                      </span>
                    )}
                  </div>

                  {/* Lesson title kept in Tamil (study content) */}
                  <h3 className="mt-4 font-bold text-ink-900 text-[15px] tamil-leading min-h-[3.2rem]">
                    {lesson.title_ta}
                  </h3>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200">
                      1M: {lesson.counts.m1}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                      2M: {lesson.counts.m2}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                      3M: {lesson.counts.m3}
                    </span>
                    {lesson.counts.m5 > 0 && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200">
                        5M: {lesson.counts.m5}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-ink-100">
                  <div className="flex items-center justify-between text-[11px] text-ink-500 mb-1.5">
                    <span>
                      Learned: {lesson.learned_count}/{lesson.counts.total}
                    </span>
                    <span className="font-bold text-ink-700">{pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-ink-100 overflow-hidden mb-4">
                    <div
                      className="h-full rounded-full bg-brand-500 transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <Link
                      to={`/lessons/${lesson.id}`}
                      className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-ink-900 hover:bg-brand-600 text-white text-xs font-semibold transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Learn</span>
                    </Link>
                    <Link
                      to={`/exam?lesson=${lesson.id}`}
                      className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200 text-xs font-semibold transition-colors"
                    >
                      <span>Exam</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
