import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock, History, Trophy } from 'lucide-react'
import { api } from '../lib/api'
import { formatDateEn, formatDuration } from '../lib/constants'
import LoadingScreen from '../components/LoadingScreen'

export default function HistoryPage() {
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api
      .getExamHistory()
      .then((res) => setHistory(res))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <LoadingScreen message="Loading exam history..." />

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Exam History</h1>
          <p className="text-sm text-ink-500 mt-1">
            Review scores and detailed answer breakdowns from past exams.
          </p>
        </div>
        <Link
          to="/exam"
          className="px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold"
        >
          New Exam
        </Link>
      </div>

      {history.length === 0 ? (
        <div className="bg-white rounded-3xl border border-ink-200 p-12 text-center space-y-3">
          <History className="w-10 h-10 text-ink-300 mx-auto" />
          <p className="font-semibold text-ink-700">No completed exams yet</p>
          <Link
            to="/exam"
            className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
          >
            Start Your First Exam
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((item) => (
            <Link
              key={item.attempt_id}
              to={`/results/${item.attempt_id}`}
              className="group block bg-white rounded-2xl border border-ink-200/80 shadow-card hover:shadow-lift hover:border-brand-200 transition-all p-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="font-bold text-ink-900 text-sm sm:text-base group-hover:text-brand-700 transition-colors">
                    {item.title_ta}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-ink-500">
                    <span>{formatDateEn(item.submitted_at || item.started_at)}</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {formatDuration(item.duration_seconds)}
                    </span>
                    <span>{item.total_questions} questions</span>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-ink-900 flex items-center gap-1.5 justify-end">
                      <Trophy className="w-4 h-4 text-amber-500" />
                      {item.percentage}%
                    </div>
                    <div className="text-xs text-ink-500">
                      {item.scored_marks} / {item.total_marks} marks
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-ink-400 group-hover:text-brand-600 group-hover:translate-x-0.5 transition-all" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
