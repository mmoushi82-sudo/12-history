import { Navigate, Route, Routes } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { AuthProvider, useAuth } from './context/AuthContext'
import AppLayout from './components/AppLayout'
import LoadingScreen from './components/LoadingScreen'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import LessonPage from './pages/LessonPage'
import ExamCenterPage from './pages/ExamCenterPage'
import ExamRoomPage from './pages/ExamRoomPage'
import ExamResultPage from './pages/ExamResultPage'
import BookmarksPage from './pages/BookmarksPage'
import HistoryPage from './pages/HistoryPage'

function ProtectedRoutes() {
  const { user, authConfig, loading } = useAuth()

  const content = loading ? (
    <div className="min-h-screen flex items-center justify-center bg-ink-50">
      <LoadingScreen message="Checking sign-in status..." />
    </div>
  ) : !user ? (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  ) : (
    <AppLayout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/lessons/:lessonId" element={<LessonPage />} />
        <Route path="/exam" element={<ExamCenterPage />} />
        <Route path="/exam/:attemptId" element={<ExamRoomPage />} />
        <Route path="/results/:attemptId" element={<ExamResultPage />} />
        <Route path="/bookmarks" element={<BookmarksPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  )

  const clientId = authConfig?.google_client_id || 'not-configured'
  return <GoogleOAuthProvider clientId={clientId}>{content}</GoogleOAuthProvider>
}

export default function App() {
  return (
    <AuthProvider>
      <ProtectedRoutes />
    </AuthProvider>
  )
}
