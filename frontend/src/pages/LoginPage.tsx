import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { AlertCircle, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { DEV_AUTH_ENABLED } from '../services/api';

export const LoginPage: React.FC = () => {
  const { user, authConfig, error, loginWithGoogle, signInDev } = useAuth();
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const displayError = localError || error;

  const handleGoogleSuccess = async (credentialResponse: { credential?: string }) => {
    if (!credentialResponse.credential) {
      setLocalError('Google did not return a credential. Please try again.');
      return;
    }
    setLocalError(null);
    setBusy(true);
    try {
      await loginWithGoogle(credentialResponse.credential);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-8 bg-[#F0EADA]">
      <div className="max-w-4xl w-full grid md:grid-cols-2 bg-cream border border-sand-border rounded-3xl shadow-editorial-lg overflow-hidden">
        {/* Left Branding Panel */}
        <div className="bg-espresso text-ivory p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3.5 mb-6">
              <div className="w-14 h-14 rounded-2xl bg-white/10 border border-champagne/40 p-2 flex items-center justify-center shrink-0">
                <img
                  src="/magizh-logo.png"
                  alt="Magizh Technologies logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="font-display text-lg font-bold text-champagne tracking-tight">
                  Magizh Technologies
                </div>
                <div className="text-xs font-medium text-[#E3D8CA]">
                  Tamil Nadu State Board • Class 12 History
                </div>
              </div>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold leading-snug mb-3 text-ivory">
              Class 12 History Exam & Learning Platform
            </h1>
            <p className="text-[#E3D8CA] text-sm mb-8">
              Tamil Medium Study Material Practice & Examination System — 15 Lessons, 377 Official Questions (Indian & World History).
            </p>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-champagne shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-ivory">5-Question Retry Learning Mode</div>
                  <div className="text-[#D2C6B8] text-xs">
                    Wrongly answered questions repeat in a retry queue until all 5 questions in the batch are mastered.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-champagne shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-ivory">Interactive & Oral 2M / 3M Modes</div>
                  <div className="text-[#D2C6B8] text-xs">
                    Point-by-point oral self-check, interactive blank-filling with hints, match-the-following, and 5-mark answers.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-champagne shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-ivory">Realistic Timed Examination</div>
                  <div className="text-[#D2C6B8] text-xs">
                    Server-synced countdown clock, balanced randomization across chapters, and detailed score breakdown.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-5 border-t border-white/15 text-[11px] text-[#C6B9AA]">
            Magizh Technologies • Source: Ranipettai District CEO 12th History Study Guide (2024–2025, Tamil Medium)
          </div>
        </div>

        {/* Right Sign-In Panel */}
        <div className="p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-8">
            <h2 className="font-display text-2xl font-bold text-espresso mb-2">Welcome</h2>
            <p className="text-sm text-slate-600">
              Sign in with your Google account to securely save your learning progress and examination history.
            </p>
          </div>

          {displayError && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          )}

          {authConfig.auth_configured ? (
            <div className="flex flex-col items-start gap-3">
              <div className={busy ? 'opacity-60 pointer-events-none' : ''}>
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => setLocalError('Google Sign-In was cancelled or failed.')}
                  useOneTap={false}
                  theme="outline"
                  size="large"
                  text="continue_with"
                  shape="pill"
                />
              </div>
              {busy && <p className="text-xs text-espresso-secondary">Signing in...</p>}
            </div>
          ) : (
            <div className="mt-2 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Setup Note:</strong> To enable live Google OAuth, add{' '}
              <code className="font-mono">GOOGLE_CLIENT_ID</code> to{' '}
              <code className="font-mono">backend/.env</code> and{' '}
              <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code> to{' '}
              <code className="font-mono">frontend/.env</code>.
            </div>
          )}

          {(DEV_AUTH_ENABLED || authConfig.dev_login_enabled) && (
            <div className="mt-6 pt-5 border-t border-slate-200 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Local Development Access
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    signInDev({
                      id: '11111111-1111-1111-1111-111111111111',
                      email: 'student@history12.local',
                      name: 'Demo Student',
                      role: 'student',
                    })
                  }
                  className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                >
                  Dev Student Login
                </button>
                <button
                  type="button"
                  onClick={() =>
                    signInDev({
                      id: '22222222-2222-2222-2222-222222222222',
                      email: 'admin@history12.local',
                      name: 'Admin Reviewer',
                      role: 'admin',
                    })
                  }
                  className="px-3 py-2 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-semibold"
                >
                  Dev Admin Login
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
