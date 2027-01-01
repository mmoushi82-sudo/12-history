const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const TOKEN_KEY = 'tn12_history_token'

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export async function apiFetch(path, options = {}) {
  const token = getStoredToken()
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  })

  if (res.status === 401) {
    setStoredToken(null)
    window.dispatchEvent(new Event('auth:expired'))
  }

  const contentType = res.headers.get('content-type') || ''
  const isJson = contentType.includes('application/json')
  const data = isJson ? await res.json().catch(() => null) : null
  if (!res.ok) {
    const err = new Error(data?.detail || `Request failed (${res.status})`)
    err.status = res.status
    err.data = data
    throw err
  }
  if (!isJson) {
    throw new Error('Backend API URL is not configured (expected JSON response).')
  }
  return data
}

export const api = {
  getAuthConfig: () => apiFetch('/api/auth/config'),
  loginWithGoogle: (credential) =>
    apiFetch('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    }),
  devLogin: (name, email) =>
    apiFetch('/api/auth/dev-login', {
      method: 'POST',
      body: JSON.stringify({ name, email }),
    }),
  getMe: () => apiFetch('/api/auth/me'),
  logout: () => apiFetch('/api/auth/logout', { method: 'POST' }),

  getLessons: (section) =>
    apiFetch(`/api/lessons${section ? `?section=${section}` : ''}`),
  getLesson: (id) => apiFetch(`/api/lessons/${id}`),
  getLessonQuestions: (id, { qType, bookmarkedOnly, search } = {}) => {
    const params = new URLSearchParams()
    if (qType) params.set('q_type', qType)
    if (bookmarkedOnly) params.set('bookmarked_only', 'true')
    if (search) params.set('search', search)
    const qs = params.toString()
    return apiFetch(`/api/lessons/${id}/questions${qs ? `?${qs}` : ''}`)
  },

  getProgressSummary: () => apiFetch('/api/progress/summary'),
  markProgress: (payload) =>
    apiFetch('/api/progress/mark', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getBookmarks: (qType) =>
    apiFetch(`/api/progress/bookmarks${qType ? `?q_type=${qType}` : ''}`),

  startExam: (payload) =>
    apiFetch('/api/exams/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  submitExam: (attemptId, payload) =>
    apiFetch(`/api/exams/${attemptId}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  selfGradeExam: (attemptId, grades) =>
    apiFetch(`/api/exams/${attemptId}/self-grade`, {
      method: 'PATCH',
      body: JSON.stringify({ grades }),
    }),
  getExamHistory: () => apiFetch('/api/exams/history'),
  getExamAttempt: (attemptId) => apiFetch(`/api/exams/${attemptId}`),
}
