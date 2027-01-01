import { useState } from 'react'
import { GoogleLogin } from '@react-oauth/google'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const { authConfig, loginWithGoogle, devLogin } = useAuth()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [devName, setDevName] = useState('Student Demo')
  const [devEmail, setDevEmail] = useState('student@12history.local')

  const handleGoogleSuccess = async (credentialResponse) => {
    setError('')
    setBusy(true)
    try {
      await loginWithGoogle(credentialResponse.credential)
    } catch (err) {
      setError(err.message || 'Google sign-in failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const handleDevSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await devLogin(devName, devEmail)
    } catch (err) {
      setError(err.message || 'Demo login failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-ink-50">
      {/* Left Hero Panel */}
      <div className="lg:col-span-7 relative overflow-hidden bg-gradient-to-br from-ink-900 via-[#1d2538] to-brand-900 text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
        <div
          className="absolute inset-0 opacity-10 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.6) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-brand-500/20 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-2.5 bg-white/10 border border-white/15 backdrop-blur-sm px-4 py-2 rounded-full text-sm font-semibold text-brand-100">
            <GraduationCap className="w-4 h-4 text-brand-300" />
            <span>TN Class 12 History • Tamil Medium Content (2024–2025)</span>
          </div>

          <h1 className="mt-8 text-4xl sm:text-5xl font-bold leading-tight tracking-tight">
            Learn. Practice.
            <span className="block text-brand-300 mt-2">Ace Your Exam.</span>
          </h1>

          <p className="mt-5 text-base sm:text-lg text-ink-200 max-w-xl leading-relaxed">
            A modern study and online exam portal built from the Ranipettai District CEO 12th
            History Study Guide — organized lesson by lesson with Tamil medium questions and
            answers.
          </p>
        </div>

        <div className="relative z-10 mt-10 grid sm:grid-cols-2 gap-4">
          {[
            {
              icon: BookOpen,
              title: '15 Lessons Organized',
              desc: 'Indian History (1–9) & World History (10–15) clearly separated.',
            },
            {
              icon: Sparkles,
              title: '1M • 2M • 3M • 5M Questions',
              desc: 'Hide answers for practice mode, bookmark, and mark learned.',
            },
            {
              icon: ClipboardCheck,
              title: 'Timed Exams & Auto-Grading',
              desc: 'Instant MCQ scoring, review, and self-grading for written answers.',
            },
            {
              icon: Trophy,
              title: 'Synced Progress',
              desc: 'Scores and study progress are securely saved to your Google account.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl bg-white/10 border border-white/10 backdrop-blur-sm p-4"
            >
              <div className="w-9 h-9 rounded-lg bg-brand-500/20 text-brand-200 flex items-center justify-center mb-3">
                <Icon className="w-5 h-5" />
              </div>
              <div className="font-bold text-sm text-white">{title}</div>
              <div className="text-xs text-ink-200 mt-1 leading-relaxed">{desc}</div>
            </div>
          ))}
        </div>

        <div className="relative z-10 mt-10 pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-ink-200">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            377 Questions from PDF
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Google Sign-In Protected
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Neon PostgreSQL Storage
          </span>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-lift border border-ink-200/70 p-8 sm:p-10">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white flex items-center justify-center shadow-md mb-6">
            <ShieldCheck className="w-7 h-7" />
          </div>

          <h2 className="text-2xl font-bold text-ink-900">Student Sign In</h2>
          <p className="text-sm text-ink-500 mt-2 leading-relaxed">
            Sign in with your <strong>Google account</strong> to access all lessons, bookmarks,
            and exams.
          </p>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-7">
            {authConfig.auth_configured ? (
              <div className="flex flex-col items-center gap-4">
                <div className={`w-full flex justify-center ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
                  <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={() => setError('Google sign-in was cancelled or failed.')}
                    theme="outline"
                    size="large"
                    text="continue_with"
                    shape="pill"
                    width="320"
                  />
                </div>
                {busy && (
                  <p className="text-xs text-ink-500 font-medium">Verifying...</p>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 space-y-2 leading-relaxed">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  Google Client ID not configured
                </div>
                <p>
                  To enable Google Sign-In, add your Google Cloud OAuth Client ID to:
                </p>
                <div className="bg-white/80 border border-amber-200 rounded-lg p-2.5 font-mono text-[11px] text-ink-800 space-y-1">
                  <div>backend/.env → GOOGLE_CLIENT_ID=...</div>
                  <div>frontend/.env → VITE_GOOGLE_CLIENT_ID=...</div>
                </div>
                <p className="text-[11px] text-amber-800">
                  Authorized JavaScript Origin: <code>http://localhost:5173</code>
                </p>
              </div>
            )}

            {authConfig.dev_login_enabled && !authConfig.auth_configured && (
              <form onSubmit={handleDevSubmit} className="mt-6 pt-6 border-t border-ink-200 space-y-3">
                <div className="text-xs font-bold text-ink-600">
                  Local Test Login (Dev Mode Only)
                </div>
                <input
                  type="text"
                  value={devName}
                  onChange={(e) => setDevName(e.target.value)}
                  placeholder="Student Name"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-ink-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <input
                  type="email"
                  value={devEmail}
                  onChange={(e) => setDevEmail(e.target.value)}
                  placeholder="Email"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-ink-200 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm transition-colors disabled:opacity-60"
                >
                  {busy ? 'Signing in...' : 'Continue as Demo Student'}
                </button>
              </form>
            )}
          </div>

          <div className="mt-8 pt-5 border-t border-ink-100 text-center text-[11px] text-ink-400">
            Your exam scores and learning progress are saved privately to your account.
          </div>
        </div>
      </div>
    </div>
  )
}
