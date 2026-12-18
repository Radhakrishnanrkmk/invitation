import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Database, RefreshCw, ShieldCheck, WifiOff } from 'lucide-react';
import { checkFirebaseDatabaseHealth, getAdminSession } from '../services/contentService.ts';

interface FirebaseHealth {
  projectId: string;
  firestoreDatabaseId: string;
  authDomain: string;
  ok: boolean;
  offline: boolean;
  latencyMs: number;
  error?: string;
}

export function FirebaseDatabaseStatus() {
  const [health, setHealth] = useState<FirebaseHealth | null>(null);
  const [checking, setChecking] = useState(true);
  const session = getAdminSession();

  const runCheck = useCallback(async () => {
    setChecking(true);
    try {
      const res = await checkFirebaseDatabaseHealth();
      setHealth(res);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void runCheck();
  }, [runCheck]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">
            Firebase Cloud Firestore
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Real-time Cloud Firestore persistence and Firebase Authentication status for your wedding
            CMS.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void runCheck()}
          disabled={checking}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
          {checking ? 'Testing Connection...' : 'Test Firestore Connection'}
        </button>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Database Connection Health</h2>
              <p className="text-xs text-slate-500">
                Active sign-in mode:{' '}
                <strong className="text-slate-800">
                  {session.provider === 'firebase'
                    ? 'Firebase Google Auth (Cloud Firestore Active)'
                    : 'Built-in Server Fallback'}
                </strong>
              </p>
            </div>
          </div>

          {health && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                health.ok
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              {health.ok ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Connected ({health.latencyMs} ms)
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5" />
                  {health.offline ? 'Client Offline' : 'Connection Check Failed'}
                </>
              )}
            </span>
          )}
        </div>

        {health?.error && !health.ok && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            {health.error}
          </div>
        )}

        <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">
            <dt className="text-[11px] font-medium text-slate-500">Firebase Project ID</dt>
            <dd className="font-admin-mono mt-1 text-xs font-semibold text-slate-900">
              {health?.projectId || '—'}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">
            <dt className="text-[11px] font-medium text-slate-500">Firestore Database ID</dt>
            <dd className="font-admin-mono mt-1 truncate text-xs font-semibold text-slate-900">
              {health?.firestoreDatabaseId || '—'}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">
            <dt className="text-[11px] font-medium text-slate-500">Authentication Domain</dt>
            <dd className="font-admin-mono mt-1 text-xs font-semibold text-slate-900">
              {health?.authDomain || '—'}
            </dd>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-4">
            <dt className="text-[11px] font-medium text-slate-500">Signed-In Administrator</dt>
            <dd className="mt-1 text-xs font-semibold text-slate-900">{session.email || '—'}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Protected Firestore Collections</h2>
            <p className="text-xs text-slate-500">
              Security rules enforce strict administrator verification for drafts, media, and
              publishing.
            </p>
          </div>
        </div>

        <ul className="mt-4 space-y-2.5 text-xs text-slate-600">
          <li className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="font-admin-mono font-medium text-slate-900">
              public_wedding_site/primary
            </span>
            <span>Public read · Admin write</span>
          </li>
          <li className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="font-admin-mono font-medium text-slate-900">wedding_cms/primary</span>
            <span>Admin-only Draft &amp; Published state</span>
          </li>
          <li className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="font-admin-mono font-medium text-slate-900">
              wedding_cms/primary/versions
            </span>
            <span>Immutable publish snapshots</span>
          </li>
          <li className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="font-admin-mono font-medium text-slate-900">media_assets</span>
            <span>Uploaded gallery &amp; audio catalog</span>
          </li>
          <li className="flex items-center justify-between">
            <span className="font-admin-mono font-medium text-slate-900">admins</span>
            <span>Authorized administrator registry</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
