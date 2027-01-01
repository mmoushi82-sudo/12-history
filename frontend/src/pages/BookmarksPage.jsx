import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, CheckCircle2 } from 'lucide-react'
import { api } from '../lib/api'
import { Q_TYPE_META, TAMIL_OPTIONS } from '../lib/constants'
import LoadingScreen from '../components/LoadingScreen'

export default function BookmarksPage() {
  const [items, setItems] = useState([])
  const [qType, setQType] = useState('')
  const [loading, setLoading] = useState(true)

  const load = async (type) => {
    setLoading(true)
    try {
      const res = await api.getBookmarks(type || undefined)
      setItems(res)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load(qType)
  }, [qType])

  const removeBookmark = async (id) => {
    await api.markProgress({ question_id: id, is_bookmarked: false })
    setItems((prev) => prev.filter((x) => x.id !== id))
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-900">Bookmarks</h1>
          <p className="text-sm text-ink-500 mt-1">
            Quickly revise the important questions you saved.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { val: '', label: 'All' },
            { val: '1m', label: '1M' },
            { val: '2m', label: '2M' },
            { val: '3m', label: '3M' },
            { val: '5m', label: '5M' },
          ].map(({ val, label }) => (
            <button
              key={val || 'all'}
              onClick={() => setQType(val)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border ${
                qType === val
                  ? 'bg-brand-600 text-white border-brand-600'
                  : 'bg-white text-ink-700 border-ink-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingScreen />
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-ink-200 p-12 text-center space-y-3">
          <Bookmark className="w-10 h-10 text-ink-300 mx-auto" />
          <p className="font-semibold text-ink-700">No bookmarked questions yet</p>
          <p className="text-xs text-ink-500">
            Click the bookmark icon on any question while studying to save it here.
          </p>
          <Link
            to="/"
            className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
          >
            Browse Lessons
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((q) => (
            <article
              key={q.id}
              className="bg-white rounded-2xl border border-ink-200/80 shadow-card p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/lessons/${q.lesson_id}`}
                      className="text-xs font-bold text-brand-700 hover:underline"
                    >
                      Lesson {q.lesson_number}: {q.lesson_title_ta}
                    </Link>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${Q_TYPE_META[q.q_type].badgeClass}`}>
                      {q.marks} {q.marks === 1 ? 'Mark' : 'Marks'}
                    </span>
                    {q.is_learned && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="w-3 h-3" /> Learned
                      </span>
                    )}
                  </div>
                  <h3 className="font-semibold text-ink-900 text-sm sm:text-base tamil-leading preserve-lines">
                    {q.question_text}
                  </h3>
                </div>
                <button
                  onClick={() => removeBookmark(q.id)}
                  title="Remove bookmark"
                  className="p-2 rounded-lg bg-amber-50 text-amber-600 hover:bg-rose-50 hover:text-rose-600 shrink-0"
                >
                  <Bookmark className="w-4 h-4 fill-current" />
                </button>
              </div>

              {q.q_type === '1m' && q.correct_index !== null && Array.isArray(q.options) ? (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 font-semibold">
                  Answer: {TAMIL_OPTIONS[q.correct_index]}) {q.options[q.correct_index]}
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
                  {(q.answer_points || []).map((pt, i) => (
                    <div key={i} className="text-sm text-ink-800 flex items-start gap-2 tamil-leading">
                      <span className="text-brand-600 text-xs mt-1">◆</span>
                      <span>{pt}</span>
                    </div>
                  ))}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
