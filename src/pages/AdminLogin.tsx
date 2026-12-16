import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  fetchAdminAuthStatus,
  loginAdmin,
  requestAdminPasswordReset,
  setupInitialAdmin,
  type AuthStatusResponse,
} from '../services/contentService.ts';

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
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetSent, setResetSent] = useState<string | null>(null);
  const [setupSuccess, setSetupSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSupabaseHelp, setShowSupabaseHelp] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAuthStatus();
      setStatus(res);
      if (res.adminEmailHint) {
        setEmail((prev) => prev || res.adminEmailHint || '');
      }
      if (res.statusError) {
        setError(res.statusError);
      }
    } catch {
      setError('Unable to reach the authentication service.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const sanitizedEmailForSql = (email.trim().toLowerCase() || 'admin@example.com').replace(/'/g, "''");
  const adminGrantSql = `insert into public.admin_users (id, email, role)\nselect id, email, 'super_admin' from auth.users\nwhere email = '${sanitizedEmailForSql}'\non conflict (email) do nothing;`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetSent(null);
    setSetupSuccess(null);
    setSubmitting(true);
    try {
      if (status?.needsSetup) {
        if (password.length < 6) {
          throw new Error('Please choose a password of at least 6 characters.');
        }
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        const res = await setupInitialAdmin(email.trim(), password);
        if (res.requiresLogin) {
          setStatus((prev) =>
            prev
              ? { ...prev, needsSetup: false, adminEmailHint: res.email }
              : {
                  needsSetup: false,
                  configuredViaEnv: true,
                  adminEmailHint: res.email,
                  mode: 'supabase',
                },
          );
          setEmail(res.email);
          setPassword('');
          setConfirmPassword('');
          setSetupSuccess(res.message);
        } else {
          onAuthenticated(res.email);
        }
      } else {
        const res = await loginAdmin(email.trim(), password);
        onAuthenticated(res.email);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setError(msg);
      if (status?.mode === 'supabase') {
        setShowSupabaseHelp(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async () => {
    setError(null);
    setResetSent(null);
    setResetting(true);
    try {
      await requestAdminPasswordReset(email);
      setResetSent(`Password reset email sent to ${email.trim().toLowerCase()}. Check your inbox.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not send password reset email.');
    } finally {
      setResetting(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(adminGrantSql);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Clipboard unavailable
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
              {status?.needsSetup ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <KeyRound className="h-5 w-5" />
              )}
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                {status?.needsSetup ? 'One-Time Admin Setup' : 'Wedding CMS Admin'}
              </h1>
              <p className="text-xs text-slate-500">
                {status?.needsSetup
                  ? 'Create the single permanent administrator account. Registration closes automatically after setup.'
                  : status?.mode === 'supabase'
                    ? 'Sign in with your authorized Supabase admin account.'
                    : 'Sign in to edit draft content and publish live updates.'}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="mt-8 space-y-3">
              <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
              <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
              <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {status?.mode === 'static_unconfigured' && !error && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900">
                  <p className="font-semibold">Supabase environment variables required for hosting</p>
                  <p className="mt-1 leading-relaxed text-amber-800">
                    Add <code className="font-semibold">VITE_SUPABASE_URL</code> and{' '}
                    <code className="font-semibold">VITE_SUPABASE_ANON_KEY</code> in{' '}
                    <strong>Render → Environment Variables</strong> (or your hosting settings) and
                    redeploy to sign in with your Supabase admin account.
                  </p>
                </div>
              )}

              {status?.schemaMigrationNeeded && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-900">
                  <p className="font-semibold">Database permanent-auth migration recommended</p>
                  <p className="mt-1 leading-relaxed text-amber-800">
                    Run <code className="font-semibold">supabase/migration_permanent_auth.sql</code>{' '}
                    in <strong>Supabase → SQL Editor</strong> to enable one-time admin checks and
                    permanent RLS protection. Existing admin accounts can still sign in below.
                  </p>
                </div>
              )}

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
                  className="flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-rose-700"
                >
                  <span>{error}</span>
                  {status?.statusError && (
                    <button
                      type="button"
                      onClick={() => void loadStatus()}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-300 hover:bg-rose-100"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Retry
                    </button>
                  )}
                </div>
              )}

              {setupSuccess && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-emerald-800">
                  {setupSuccess}
                </div>
              )}

              {resetSent && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  {resetSent}
                </div>
              )}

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
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Password
                  </label>
                  {status?.mode === 'supabase' && !status?.needsSetup && (
                    <button
                      type="button"
                      onClick={() => void handlePasswordReset()}
                      disabled={resetting}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-900 disabled:opacity-50"
                    >
                      {resetting ? 'Sending...' : 'Forgot password?'}
                    </button>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={status?.needsSetup ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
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

              {status?.needsSetup && (
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Confirm Password
                  </label>
                  <input
                    id="admin-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 flex h-11 w-full items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
              >
                {submitting
                  ? 'Verifying...'
                  : status?.needsSetup
                    ? 'Create Permanent Admin Account'
                    : 'Sign In to Dashboard'}
              </button>

              {status?.mode === 'supabase' && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowSupabaseHelp((prev) => !prev)}
                    className="w-full text-center text-[11px] font-medium text-slate-500 hover:text-slate-900"
                  >
                    {showSupabaseHelp
                      ? 'Hide Supabase Admin Setup Guide'
                      : 'Need help setting up Supabase Auth & schema?'}
                  </button>

                  {showSupabaseHelp && (
                    <div className="mt-3 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[11px] leading-relaxed text-slate-600">
                      <p className="font-semibold text-slate-900">
                        Supabase Admin Account Checklist (Render / Hosting)
                      </p>
                      <ol className="list-decimal space-y-1.5 pl-4">
                        <li>
                          Run <code className="font-semibold">supabase/schema.sql</code> (new
                          projects) or{' '}
                          <code className="font-semibold">
                            supabase/migration_permanent_auth.sql
                          </code>{' '}
                          (existing projects) in <strong>SQL Editor</strong>.
                        </li>
                        <li>
                          In <strong>Authentication → URL Configuration</strong>, add your Render
                          URL (e.g. <code className="font-semibold">https://your-app.onrender.com/admin</code>) to{' '}
                          <strong>Redirect URLs</strong>.
                        </li>
                        <li>
                          Or create a user directly in{' '}
                          <strong>Authentication → Users → Add user</strong> (Auto Confirm ON) and
                          authorize them with:
                        </li>
                      </ol>
                      <div className="relative rounded-lg bg-slate-900 p-2.5 text-[10px] text-slate-100">
                        <pre className="font-admin-mono overflow-x-auto pr-7 whitespace-pre-wrap">
                          {adminGrantSql}
                        </pre>
                        <button
                          type="button"
                          onClick={() => void handleCopySql()}
                          aria-label="Copy admin SQL snippet"
                          className="absolute top-2 right-2 rounded bg-slate-800 p-1 text-slate-300 hover:text-white"
                        >
                          {copiedSql ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
