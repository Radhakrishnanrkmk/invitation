import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Database,
  Eye,
  EyeOff,
  HardDrive,
  History,
  KeyRound,
  Loader2,
  PlugZap,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  clearSupabaseConfig,
  fetchSupabaseConfig,
  restorePreviousSupabaseConfig,
  saveSupabaseConfig,
  testSupabaseConnection,
} from '../services/contentService.ts';
import type {
  SupabaseConfigSummary,
  SupabaseConnectionStatus,
  SupabaseSubStatus,
  SupabaseTestResult,
} from '../types/supabaseConfig.ts';
import {
  normalizeProjectUrl,
  validateSupabasePublishableKey,
  validateSupabaseUrl,
} from '../utils/supabaseValidation.ts';

interface SupabaseConfigPageProps {
  onConfigApplied: () => void;
  onNotify: (message: string) => void;
}

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'Never';
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

function getStatusBadgeClasses(status: SupabaseConnectionStatus): {
  badge: string;
  dot: string;
} {
  switch (status) {
    case 'Connected':
      return {
        badge: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        dot: 'bg-emerald-500',
      };
    case 'Authentication Error':
    case 'Database Access Error':
      return {
        badge: 'border-amber-200 bg-amber-50 text-amber-800',
        dot: 'bg-amber-500',
      };
    case 'Connection Failed':
      return {
        badge: 'border-rose-200 bg-rose-50 text-rose-800',
        dot: 'bg-rose-500',
      };
    case 'Configuration Missing':
    default:
      return {
        badge: 'border-slate-200 bg-slate-100 text-slate-700',
        dot: 'bg-slate-400',
      };
  }
}

function getSubStatusClasses(status: SupabaseSubStatus): string {
  switch (status) {
    case 'Healthy':
      return 'text-emerald-700';
    case 'Missing Tables':
    case 'Access Restricted':
      return 'text-amber-700';
    case 'Unreachable':
      return 'text-rose-700';
    default:
      return 'text-slate-500';
  }
}

export function SupabaseConfigPage({
  onConfigApplied,
  onNotify,
}: SupabaseConfigPageProps) {
  const [summary, setSummary] = useState<SupabaseConfigSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  // Form fields
  const [projectName, setProjectName] = useState('');
  const [projectUrl, setProjectUrl] = useState('');
  const [publishableKey, setPublishableKey] = useState('');
  const [description, setDescription] = useState('');
  const [showKey, setShowKey] = useState(false);

  // Testing & verification state
  const [testingNew, setTestingNew] = useState(false);
  const [testingExisting, setTestingExisting] = useState(false);
  const [testResult, setTestResult] = useState<SupabaseTestResult | null>(null);
  const [verifiedSnapshot, setVerifiedSnapshot] = useState<{
    projectUrl: string;
    publishableKey: string;
    verificationToken: string;
  } | null>(null);

  // Action & dialog states
  const [saving, setSaving] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [confirmRestoreOpen, setConfirmRestoreOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const hydrateFormFromSummary = useCallback((cfg: SupabaseConfigSummary) => {
    setProjectName(cfg.projectName || '');
    setProjectUrl(cfg.projectUrl || '');
    setPublishableKey(cfg.publishableKey || '');
    setDescription(cfg.description || '');
    setVerifiedSnapshot(null);
  }, []);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setPageError(null);
    try {
      const cfg = await fetchSupabaseConfig();
      setSummary(cfg);
      hydrateFormFromSummary(cfg);
    } catch (err: unknown) {
      setPageError(err instanceof Error ? err.message : 'Unable to load Supabase configuration.');
    } finally {
      setLoading(false);
    }
  }, [hydrateFormFromSummary]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  // Real-time input validation
  const urlValidation = useMemo(
    () => (projectUrl.trim() ? validateSupabaseUrl(projectUrl) : { valid: false }),
    [projectUrl],
  );
  const keyValidation = useMemo(
    () => (publishableKey.trim() ? validateSupabasePublishableKey(publishableKey) : { valid: false }),
    [publishableKey],
  );

  // Check if current form inputs match the last verified connection test
  const isCurrentInputVerified = useMemo(() => {
    if (!verifiedSnapshot || !testResult?.ok) return false;
    return (
      normalizeProjectUrl(projectUrl) === verifiedSnapshot.projectUrl &&
      publishableKey.trim() === verifiedSnapshot.publishableKey
    );
  }, [verifiedSnapshot, testResult, projectUrl, publishableKey]);

  const hasUnsavedFormChanges = useMemo(() => {
    if (!summary) return false;
    return (
      projectName !== (summary.projectName || '') ||
      normalizeProjectUrl(projectUrl) !== normalizeProjectUrl(summary.projectUrl || '') ||
      publishableKey.trim() !== (summary.publishableKey || '').trim() ||
      description !== (summary.description || '')
    );
  }, [summary, projectName, projectUrl, publishableKey, description]);

  const handleCopy = async (label: string, value: string) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === label ? null : prev));
      }, 2000);
    } catch {
      setPageError('Clipboard access was blocked by the browser.');
    }
  };

  const handlePaste = async (target: 'url' | 'key') => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) return;
      if (target === 'url') {
        setProjectUrl(text);
      } else {
        setPublishableKey(text);
      }
      setVerifiedSnapshot(null);
    } catch {
      setPageError('Clipboard paste permission was denied. Paste manually with Ctrl/Cmd + V.');
    }
  };

  const handleTestNewConnection = async () => {
    setPageError(null);
    const uCheck = validateSupabaseUrl(projectUrl);
    if (!uCheck.valid) {
      setTestResult({
        ok: false,
        status: projectUrl.trim() ? 'Connection Failed' : 'Configuration Missing',
        databaseStatus: 'Not Configured',
        storageStatus: 'Not Configured',
        message: uCheck.error || 'Enter a valid HTTPS Supabase Project URL.',
        testedAt: new Date().toISOString(),
        latencyMs: 0,
        tables: [],
      });
      setVerifiedSnapshot(null);
      return;
    }

    const kCheck = validateSupabasePublishableKey(publishableKey);
    if (!kCheck.valid) {
      setTestResult({
        ok: false,
        status: publishableKey.trim() ? 'Authentication Error' : 'Configuration Missing',
        databaseStatus: 'Not Configured',
        storageStatus: 'Not Configured',
        message: kCheck.error || 'Enter a valid Supabase Publishable or Anon Key.',
        testedAt: new Date().toISOString(),
        latencyMs: 0,
        tables: [],
      });
      setVerifiedSnapshot(null);
      return;
    }

    setTestingNew(true);
    try {
      const { result, config } = await testSupabaseConnection({
        projectUrl: uCheck.normalizedUrl,
        publishableKey: publishableKey.trim(),
      });
      setTestResult(result);
      setSummary(config);
      if (result.ok && result.verificationToken && uCheck.normalizedUrl) {
        setVerifiedSnapshot({
          projectUrl: uCheck.normalizedUrl,
          publishableKey: publishableKey.trim(),
          verificationToken: result.verificationToken,
        });
      } else {
        setVerifiedSnapshot(null);
      }
    } catch (err: unknown) {
      setVerifiedSnapshot(null);
      setPageError(err instanceof Error ? err.message : 'Connection test request failed.');
    } finally {
      setTestingNew(false);
    }
  };

  const handleTestExistingConnection = async () => {
    setPageError(null);
    setTestingExisting(true);
    try {
      const { result, config } = await testSupabaseConnection({ useExisting: true });
      setTestResult(result);
      setSummary(config);
      if (result.ok) {
        onNotify('Existing Supabase project connection verified.');
      }
    } catch (err: unknown) {
      setPageError(err instanceof Error ? err.message : 'Could not test active connection.');
    } finally {
      setTestingExisting(false);
    }
  };

  const handleConfirmAndSave = async () => {
    if (!verifiedSnapshot) return;
    setSaving(true);
    setPageError(null);
    try {
      const updated = await saveSupabaseConfig({
        projectName: projectName.trim(),
        projectUrl: verifiedSnapshot.projectUrl,
        publishableKey: verifiedSnapshot.publishableKey,
        description: description.trim(),
        verificationToken: verifiedSnapshot.verificationToken,
      });
      setSummary(updated);
      hydrateFormFromSummary(updated);
      setConfirmSaveOpen(false);
      onConfigApplied();
      onNotify(
        `Supabase configuration "${updated.projectName}" saved and initialized safely.`,
      );
    } catch (err: unknown) {
      setPageError(err instanceof Error ? err.message : 'Failed to save Supabase configuration.');
      setConfirmSaveOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleRestorePrevious = async () => {
    setRestoring(true);
    setPageError(null);
    try {
      const restored = await restorePreviousSupabaseConfig();
      setSummary(restored);
      hydrateFormFromSummary(restored);
      setTestResult(null);
      setConfirmRestoreOpen(false);
      onConfigApplied();
      onNotify(`Restored previous working project "${restored.projectName}".`);
    } catch (err: unknown) {
      setPageError(
        err instanceof Error ? err.message : 'Failed to restore previous configuration.',
      );
      setConfirmRestoreOpen(false);
    } finally {
      setRestoring(false);
    }
  };

  const handleClearActiveConfig = async () => {
    setClearing(true);
    setPageError(null);
    try {
      const cleared = await clearSupabaseConfig();
      setSummary(cleared);
      hydrateFormFromSummary(cleared);
      setTestResult(null);
      setConfirmClearOpen(false);
      onConfigApplied();
      onNotify('Runtime Supabase override cleared. Existing database records were untouched.');
    } catch (err: unknown) {
      setPageError(err instanceof Error ? err.message : 'Failed to clear configuration.');
      setConfirmClearOpen(false);
    } finally {
      setClearing(false);
    }
  };

  const handleCancelChanges = () => {
    if (!summary) return;
    hydrateFormFromSummary(summary);
    setTestResult(null);
    setPageError(null);
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-xl bg-slate-200/70" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-xl bg-slate-200/70" />
      </div>
    );
  }

  const activeStatus = summary?.connectionStatus ?? 'Configuration Missing';
  const statusStyles = getStatusBadgeClasses(activeStatus);

  return (
    <div className="space-y-6">
      {/* Page Intro Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">
            Supabase Configuration
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Connect, test, and safely switch the active Supabase backend using your public Project
            URL and Publishable / Anon Key.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summary?.configured && (
            <button
              type="button"
              onClick={() => void handleTestExistingConnection()}
              disabled={testingExisting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {testingExisting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              {testingExisting ? 'Testing Active...' : 'Test Existing Connection'}
            </button>
          )}
          {summary?.hasPreviousConfig && (
            <button
              type="button"
              onClick={() => setConfirmRestoreOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore Previous Working Config
            </button>
          )}
        </div>
      </div>

      {pageError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
        >
          <div className="flex items-start gap-2.5">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{pageError}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void loadConfig()}
              className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-800 ring-1 ring-rose-300 hover:bg-rose-100"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
            <button
              type="button"
              onClick={() => setPageError(null)}
              className="text-[11px] text-rose-600 hover:text-rose-900 font-medium"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* 7. Configuration Status Dashboard */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-slate-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Configuration Status Dashboard
              </h2>
              <p className="text-xs text-slate-500">
                Live runtime status of your active Supabase connection, database, and storage.
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${statusStyles.badge}`}
          >
            <span className={`h-2 w-2 rounded-full ${statusStyles.dot}`} />
            {activeStatus}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">Active Project</p>
            <p className="mt-1 truncate text-sm font-semibold text-slate-900">
              {summary?.configured ? summary.projectName || 'Unnamed Project' : 'Not Connected'}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-slate-500">
              {summary?.configured
                ? summary.source === 'runtime'
                  ? 'Encrypted Runtime Override'
                  : 'Environment Variable'
                : 'Using built-in CMS server'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-medium text-slate-500">Project URL</p>
            <p className="font-admin-mono mt-1 truncate text-xs font-semibold text-slate-900">
              {summary?.projectUrl || '—'}
            </p>
            <p className="font-admin-mono mt-1 truncate text-[11px] text-slate-500">
              {summary?.maskedKey ? `Key: ${summary.maskedKey}` : 'No publishable key saved'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium text-slate-500">Database &amp; Storage</p>
              <HardDrive className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <p
              className={`mt-1 text-xs font-semibold ${getSubStatusClasses(
                summary?.databaseStatus ?? 'Not Configured',
              )}`}
            >
              Database: {summary?.databaseStatus ?? 'Not Configured'}
            </p>
            <p
              className={`mt-0.5 text-xs font-semibold ${getSubStatusClasses(
                summary?.storageStatus ?? 'Not Configured',
              )}`}
            >
              Storage: {summary?.storageStatus ?? 'Not Configured'}
            </p>
          </div>

          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium text-slate-500">Audit Timestamps</p>
              <History className="h-3.5 w-3.5 text-slate-400" />
            </div>
            <p className="mt-1 text-[11px] text-slate-700">
              <span className="font-medium text-slate-500">Last Verified:</span>{' '}
              {formatTimestamp(summary?.lastTestedAt ?? null)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-700">
              <span className="font-medium text-slate-500">Last Updated:</span>{' '}
              {formatTimestamp(summary?.lastUpdatedAt ?? null)}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Supabase Project Configuration Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-4 w-4 text-slate-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Supabase Project Configuration
              </h2>
              <p className="text-xs text-slate-500">
                Enter your public Project URL and Publishable Key, run a live connection test, then
                confirm to activate.
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            Service Role Keys Blocked
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          {/* Field 1: Project Name */}
          <div>
            <label
              htmlFor="sb-project-name"
              className="block text-xs font-medium text-slate-700"
            >
              Supabase Project Name
            </label>
            <input
              id="sb-project-name"
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="e.g., Wedding Production"
              maxLength={80}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Friendly label to identify this Supabase environment in the dashboard.
            </p>
          </div>

          {/* Field 2: Project URL */}
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="sb-project-url"
                className="block text-xs font-medium text-slate-700"
              >
                Supabase Project URL <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handlePaste('url')}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                >
                  <ClipboardPaste className="h-3 w-3" />
                  Paste
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy('url', projectUrl)}
                  disabled={!projectUrl}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Copy className="h-3 w-3" />
                  {copiedField === 'url' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <input
              id="sb-project-url"
              type="url"
              value={projectUrl}
              onChange={(e) => {
                setProjectUrl(e.target.value);
                setVerifiedSnapshot(null);
              }}
              placeholder="https://your-project-ref.supabase.co"
              autoComplete="off"
              spellCheck={false}
              className={`font-admin-mono mt-1.5 w-full rounded-lg border px-3 py-2 text-xs text-slate-900 focus:outline-none ${
                projectUrl.trim() && !urlValidation.valid
                  ? 'border-rose-300 bg-rose-50/40 focus:border-rose-500'
                  : 'border-slate-200 focus:border-slate-900'
              }`}
            />
            {projectUrl.trim() && !urlValidation.valid ? (
              <p className="mt-1 text-[11px] font-medium text-rose-600">{urlValidation.error}</p>
            ) : (
              <p className="mt-1 text-[11px] text-slate-500">
                Found in Supabase Dashboard → Project Settings → Data API.
              </p>
            )}
          </div>

          {/* Field 3: Publishable / Anon Key */}
          <div className="md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="sb-publishable-key"
                className="block text-xs font-medium text-slate-700"
              >
                Supabase Publishable Key (or legacy anon key){' '}
                <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                >
                  {showKey ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  {showKey ? 'Hide Key' : 'Show Key'}
                </button>
                <button
                  type="button"
                  onClick={() => void handlePaste('key')}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                >
                  <ClipboardPaste className="h-3 w-3" />
                  Paste
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy('key', publishableKey)}
                  disabled={!publishableKey}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  <Copy className="h-3 w-3" />
                  {copiedField === 'key' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <input
              id="sb-publishable-key"
              type={showKey ? 'text' : 'password'}
              value={publishableKey}
              onChange={(e) => {
                setPublishableKey(e.target.value);
                setVerifiedSnapshot(null);
              }}
              placeholder="sb_publishable_... or legacy eyJhbGciOi..."
              autoComplete="off"
              spellCheck={false}
              className={`font-admin-mono mt-1.5 w-full rounded-lg border px-3 py-2 text-xs text-slate-900 focus:outline-none ${
                publishableKey.trim() && !keyValidation.valid
                  ? 'border-rose-300 bg-rose-50/40 focus:border-rose-500'
                  : 'border-slate-200 focus:border-slate-900'
              }`}
            />
            {publishableKey.trim() && !keyValidation.valid ? (
              <p className="mt-1 text-[11px] font-medium text-rose-600">{keyValidation.error}</p>
            ) : (
              <p className="mt-1 text-[11px] text-slate-500">
                Use only the public Publishable Key (<code className="text-[10px]">sb_publishable_</code>)
                or legacy <code className="text-[10px]">anon</code> key. Never enter a{' '}
                <code className="text-[10px]">service_role</code> or secret key.
              </p>
            )}
          </div>

          {/* Field 4: Optional Description */}
          <div className="md:col-span-2">
            <label
              htmlFor="sb-description"
              className="block text-xs font-medium text-slate-700"
            >
              Configuration Description (optional)
            </label>
            <textarea
              id="sb-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={240}
              placeholder="Optional notes (e.g., Primary wedding production database in ap-south-1 region)"
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Action Workflow Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleTestNewConnection()}
              disabled={testingNew || !projectUrl.trim() || !publishableKey.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {testingNew ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlugZap className="h-3.5 w-3.5" />
              )}
              {testingNew ? 'Testing Connection...' : 'Test Supabase Connection'}
            </button>

            <button
              type="button"
              onClick={() => setConfirmSaveOpen(true)}
              disabled={!isCurrentInputVerified || saving}
              title={
                isCurrentInputVerified
                  ? 'Save and activate this verified Supabase project'
                  : 'Run a successful connection test first to enable saving'
              }
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${
                isCurrentInputVerified
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirm &amp; Save Configuration
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasUnsavedFormChanges && (
              <button
                type="button"
                onClick={handleCancelChanges}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel Changes
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (summary?.source === 'runtime') {
                  setConfirmClearOpen(true);
                } else {
                  setProjectName('');
                  setProjectUrl('');
                  setPublishableKey('');
                  setDescription('');
                  setTestResult(null);
                  setVerifiedSnapshot(null);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear Configuration
            </button>
          </div>
        </div>

        {/* Helper caption explaining two-step verified save */}
        {!isCurrentInputVerified && (projectUrl.trim() || publishableKey.trim()) && (
          <p className="mt-3 text-[11px] text-slate-500">
            <strong>Confirm &amp; Save Configuration</strong> unlocks automatically once{' '}
            <strong>Test Supabase Connection</strong> succeeds for the current URL and key.
          </p>
        )}
      </section>

      {/* 3. Live Connection Diagnostic Output */}
      {testResult && (
        <section
          className={`rounded-xl border p-5 ${
            testResult.ok
              ? 'border-emerald-200 bg-emerald-50/50'
              : 'border-amber-200 bg-amber-50/50'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {testResult.ok ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              )}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Connection Test Result: {testResult.status}
                  </h3>
                  <span className="rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {testResult.latencyMs} ms
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-700">{testResult.message}</p>
              </div>
            </div>

            <span className="text-[11px] text-slate-500">
              Tested {formatTimestamp(testResult.testedAt)}
            </span>
          </div>

          {testResult.tables.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {testResult.tables.map((t) => (
                <div
                  key={t.table}
                  className="flex items-start gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2"
                >
                  {t.accessible ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                  )}
                  <div className="min-w-0">
                    <p className="font-admin-mono truncate text-[11px] font-semibold text-slate-900">
                      {t.table}
                    </p>
                    <p className="text-[11px] text-slate-500">{t.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-4 border-t border-slate-200/70 pt-3 text-xs">
            <span className={getSubStatusClasses(testResult.databaseStatus)}>
              <strong>Database:</strong> {testResult.databaseStatus}
            </span>
            <span className={getSubStatusClasses(testResult.storageStatus)}>
              <strong>Storage Bucket (wedding-media):</strong> {testResult.storageStatus}
            </span>
          </div>
        </section>
      )}

      {/* 5. Security & Render Environment Deployment Reference */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <ShieldCheck className="h-4 w-4 text-slate-700" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Security &amp; Render / Production Hosting Guidance
            </h2>
            <p className="text-xs text-slate-500">
              How runtime configuration, encrypted server storage, Row Level Security, and hosting
              environment variables work together.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-4 text-xs text-slate-600 space-y-2">
            <p className="font-semibold text-slate-900">Server-Side Encrypted Storage</p>
            <p>
              Saved runtime configurations are encrypted with AES-256-GCM on the server—never stored
              in <code className="text-[11px]">localStorage</code> or exposed as private keys.
            </p>
            <p className="text-[11px]">
              Encryption key status:{' '}
              {summary?.encryptionPersistedViaEnv ? (
                <span className="font-semibold text-emerald-700">
                  Backed by server environment variable (persists across restarts)
                </span>
              ) : (
                <span className="font-semibold text-amber-700">
                  Using ephemeral server key — set <code>CONFIG_ENCRYPTION_KEY</code> in your server
                  environment to persist encrypted overrides across server restarts.
                </span>
              )}
            </p>
          </div>

          <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-4 text-xs text-slate-600 space-y-2">
            <p className="font-semibold text-slate-900">Render / Hosting Environment Variables</p>
            <p>
              Browser code cannot modify hosting environment variables directly. For permanent
              production deployments on Render, set these variables in{' '}
              <strong>Render → Environment Variables</strong> (or via <code>render.yaml</code>) and
              run <code className="text-[11px]">supabase/schema.sql</code> in your Supabase SQL Editor:
            </p>
            <div className="font-admin-mono rounded-md bg-slate-900 px-3 py-2 text-[11px] text-slate-100">
              <div>VITE_SUPABASE_URL=https://your-project.supabase.co</div>
              <div>VITE_SUPABASE_ANON_KEY=sb_publishable_...</div>
              <div>CONFIG_ENCRYPTION_KEY=your-32-char-server-secret</div>
            </div>
          </div>
        </div>
      </section>

      {/* Confirmation Dialog: Save / Switch Active Supabase Project */}
      {confirmSaveOpen && verifiedSnapshot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Supabase project configuration"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <PlugZap className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Confirm Active Supabase Configuration
                  </h3>
                  <p className="text-xs text-slate-500">
                    Switch runtime connection to the verified project
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmSaveOpen(false)}
                aria-label="Close confirmation dialog"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs">
              {summary?.configured && (
                <div>
                  <span className="text-[11px] font-medium text-slate-500">Current Active:</span>
                  <p className="font-admin-mono truncate text-slate-700">{summary.projectUrl}</p>
                </div>
              )}
              <div>
                <span className="text-[11px] font-medium text-emerald-700">New Verified Project:</span>
                <p className="font-semibold text-slate-900">
                  {projectName.trim() || new URL(verifiedSnapshot.projectUrl).hostname}
                </p>
                <p className="font-admin-mono truncate text-slate-700">
                  {verifiedSnapshot.projectUrl}
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-600">
              Your existing database records will <strong>not</strong> be deleted or overwritten, and
              your previous working configuration will be archived for one-click rollback.
            </p>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSaveOpen(false)}
                disabled={saving}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmAndSave()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {saving ? 'Activating...' : 'Confirm & Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Restore Previous Working Configuration */}
      {confirmRestoreOpen && summary?.previousConfigPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Restore previous Supabase configuration"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-sm font-semibold text-slate-900">
              Restore Previous Working Configuration?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              This will switch the active runtime connection back to:
            </p>
            <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
              <p className="font-semibold text-slate-900">
                {summary.previousConfigPreview.projectName}
              </p>
              <p className="font-admin-mono truncate text-slate-600">
                {summary.previousConfigPreview.projectUrl}
              </p>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmRestoreOpen(false)}
                disabled={restoring}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleRestorePrevious()}
                disabled={restoring}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {restoring ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Restore Configuration
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog: Clear Active Runtime Configuration */}
      {confirmClearOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Clear active Supabase runtime configuration"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-sm font-semibold text-slate-900">
              Clear Active Runtime Configuration?
            </h3>
            <p className="mt-2 text-xs text-slate-600">
              Clearing removes the saved runtime override and falls back to hosting environment
              variables (if set) or the built-in CMS server. Your external Supabase database records
              will remain completely untouched, and you can restore this configuration afterward.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                disabled={clearing}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleClearActiveConfig()}
                disabled={clearing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {clearing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                Clear Override
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
