import { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { changeAdminCredentials, getAdminSession } from '../services/contentService.ts';

interface AdminAccountSettingsProps {
  currentEmail: string;
  onEmailUpdated: (nextEmail: string) => void;
  onNotify: (message: string) => void;
  onLogout: () => void;
}

export function AdminAccountSettings({
  currentEmail,
  onEmailUpdated,
  onNotify,
  onLogout,
}: AdminAccountSettingsProps) {
  const [newEmail, setNewEmail] = useState(currentEmail);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const provider = getAdminSession().provider;
  const isFirebase = provider === 'firebase';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = newEmail.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid administrator email address.');
      return;
    }

    if (!currentPassword) {
      setError('Enter your current password to confirm credential changes.');
      return;
    }

    if (newPassword) {
      if (newPassword.length < 6) {
        setError('New password must be at least 6 characters.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('New password and confirmation do not match.');
        return;
      }
    }

    if (trimmedEmail === currentEmail.toLowerCase() && !newPassword) {
      setError('Enter a new email address or a new password to update.');
      return;
    }

    setSaving(true);
    try {
      const updated = await changeAdminCredentials({
        currentPassword,
        newEmail: trimmedEmail,
        newPassword: newPassword || undefined,
      });
      onEmailUpdated(updated.email);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onNotify(updated.message || 'Administrator credentials updated securely.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update credentials.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight text-slate-900">
          Admin Account &amp; Security
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          View your active authentication provider or sign out securely.
        </p>
      </div>

      {isFirebase ? (
        <section className="max-w-xl rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Firebase Google Authentication
              </h2>
              <p className="text-xs text-slate-500">
                Active sign-in provider:{' '}
                <strong className="text-slate-700">Firebase Auth (Google)</strong>
              </p>
            </div>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-600">
            You are signed in with your verified Google account (
            <strong className="text-slate-900">{currentEmail}</strong>). Password, two-factor
            authentication, and recovery settings are managed directly through your Google Account.
          </p>
        </section>
      ) : (
        <section className="max-w-xl rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <KeyRound className="h-4 w-4 text-slate-700" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Change Login Credentials</h2>
                <p className="text-xs text-slate-500">
                  Active sign-in provider:{' '}
                  <strong className="text-slate-700">Built-in Admin Server</strong>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showPasswords ? 'Hide' : 'Show'}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              >
                {error}
              </div>
            )}

            <div>
              <label htmlFor="acc-email" className="block text-xs font-medium text-slate-700">
                Administrator Email
              </label>
              <input
                id="acc-email"
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="acc-current-password"
                className="block text-xs font-medium text-slate-700"
              >
                Current Password <span className="text-rose-500">*</span>
              </label>
              <input
                id="acc-current-password"
                type={showPasswords ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Verify current password before changing credentials"
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="acc-new-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  New Password
                </label>
                <input
                  id="acc-new-password"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Leave blank to keep current"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="acc-confirm-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Confirm New Password
                </label>
                <input
                  id="acc-confirm-password"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Credentials update the built-in server account
              </span>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {saving ? 'Updating...' : 'Save Credentials'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="max-w-xl rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Active Administrator Session</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Signed in as <strong className="text-slate-700">{currentEmail}</strong>. Your session
              persists across page reloads until you sign out.
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <LogOut className="h-3.5 w-3.5" />
            Secure Logout
          </button>
        </div>
      </section>
    </div>
  );
}
