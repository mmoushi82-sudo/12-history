export const TAMIL_OPTIONS = ['அ', 'ஆ', 'இ', 'ஈ']

export const Q_TYPE_META = {
  '1m': {
    label: '1 Mark',
    shortLabel: '1M',
    fullLabel: '1-Mark Questions (MCQ)',
    marks: 1,
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    pillActive: 'bg-sky-600 text-white shadow-sm',
  },
  '2m': {
    label: '2 Marks',
    shortLabel: '2M',
    fullLabel: 'Short Answers (2 Marks)',
    marks: 2,
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pillActive: 'bg-emerald-600 text-white shadow-sm',
  },
  '3m': {
    label: '3 Marks',
    shortLabel: '3M',
    fullLabel: 'Medium Answers (3 Marks)',
    marks: 3,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    pillActive: 'bg-amber-600 text-white shadow-sm',
  },
  '5m': {
    label: '5 Marks',
    shortLabel: '5M',
    fullLabel: 'Long Answers (5 Marks)',
    marks: 5,
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    pillActive: 'bg-purple-600 text-white shadow-sm',
  },
}

export function getSectionLabel(section) {
  return section === 'indian' ? 'Indian History' : 'World History'
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds || 0))
  const m = Math.floor(s / 60)
  const rem = s % 60
  if (m >= 60) {
    const h = Math.floor(m / 60)
    const mm = m % 60
    return `${h}:${String(mm).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
  }
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
}

export function formatDateEn(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return new Date(iso).toLocaleString()
  }
}

export function getScoreFeedback(pct) {
  if (pct >= 90) return { title: 'Outstanding Score!', color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-200' }
  if (pct >= 75) return { title: 'Great Job! Keep it up!', color: 'text-sky-600', bg: 'bg-sky-50 border-sky-200' }
  if (pct >= 50) return { title: 'Good Attempt! Practice more.', color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' }
  return { title: 'Review the lesson and try again.', color: 'text-rose-600', bg: 'bg-rose-50 border-rose-200' }
}
