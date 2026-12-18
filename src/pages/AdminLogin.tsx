import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { loginAdmin, loginWithGoogle } from '../services/contentService.ts';

interface AdminLoginProps {
  sessionError?: string | null;
  onRetrySession?: () => void;
  onAuthenticated: (email: string) => void;
  onBackToSite: () => void;
}

export function AdminLogin({
  sessionError,
  onRetrySession,
  onAuthenticated,
  onBackToSite,
}: AdminLoginProps) {
  const [email, setEmail] = useState('madhan@gmail.com');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showServerLogin, setShowServerLogin] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleSubmitting(true);
    try {
      const res = await loginWithGoogle();
      onAuthenticated(res.email);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleServerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await loginAdmin(email.trim(), password);
      onAuthenticated(res.email);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="font-admin-ui flex min-h-screen flex-col items-center justify-center bg-[#F6F5F3] px-4 py-12 text-slate-900">
      <div className="w-full max-w-md">
        <button
          type="button"
          onClick={onBackToSite}
          className="mb-6 inline-flex items-center gap-2 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Wedding Invitation
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                Wedding CMS Admin
              </h1>
              <p className="text-xs text-slate-500">
                Sign in with Firebase Google Authentication to edit and publish live updates.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {sessionError && (
              <div
                role="alert"
                className="flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-amber-900"
              >
                <span>{sessionError}</span>
                {onRetrySession && (
                  <button
                    type="button"
                    onClick={onRetrySession}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                )}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-rose-700"
              >
                {error}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>Firebase Cloud Firestore Auth</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                Use your authorized Google account to sync drafts, published invitations, and version
                history across Cloud Firestore.
              </p>
              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                disabled={googleSubmitting}
                className="mt-3.5 flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.22-.92 2.25-1.95 2.94v2.45h3.15c1.84-1.7 2.9-4.2 2.9-7.17 0-.4-.04-.8-.2-1.2Z"
                  />
                  <path
                    fill="currentColor"
                    d="M12.18 22c2.64 0 4.86-.87 6.48-2.36l-3.15-2.45c-.88.59-2 .94-3.33.94-2.56 0-4.73-1.73-5.51-4.05H3.42v2.52C5.03 19.8 8.34 22 12.18 22Z"
                  />
                  <path
                    fill="currentColor"
                    d="M6.67 14.08a5.97 5.97 0 0 1 0-3.82V7.74H3.42a9.98 9.98 0 0 0 0 8.86l3.25-2.52Z"
                  />
                  <path
                    fill="currentColor"
                    d="M12.18 5.87c1.44 0 2.73.5 3.75 1.47l2.81-2.81C17.03 2.94 14.81 2 12.18 2 8.34 2 5.03 4.2 3.42 7.4l3.25 2.52c.78-2.32 2.95-4.05 5.51-4.05Z"
                  />
                </svg>
                {googleSubmitting ? 'Connecting to Google...' : 'Sign in with Google'}
              </button>
            </div>

            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => {
                  setShowServerLogin((prev) => !prev);
                  setError(null);
                }}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                {showServerLogin
                  ? 'Hide built-in server sign in'
                  : 'Or sign in with built-in server password'}
              </button>
            </div>

            {showServerLogin && (
              <form
                onSubmit={handleServerSubmit}
                className="space-y-3.5 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div>
                  <label
                    htmlFor="admin-email"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Administrator Email
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Server Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter server password"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-10 w-full items-center justify-center rounded-xl border border-slate-300 bg-slate-50 px-4 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-60"
                >
                  {submitting ? 'Verifying...' : 'Sign In (Built-in Server)'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
