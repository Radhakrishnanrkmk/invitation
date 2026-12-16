import { useCallback, useEffect, useState } from 'react';
import {
  BookHeart,
  CalendarHeart,
  CheckCircle2,
  Database,
  ExternalLink,
  Eye,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Palette,
  Save,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  clearAdminSession,
  deleteMediaAsset,
  discardDraftChanges,
  fetchAdminCmsState,
  publishWeddingContent,
  restorePublishedVersion,
  saveDraftContent,
  uploadMediaAsset,
} from '../services/contentService.ts';
import type { CmsState, Language, MediaAsset, WeddingContent } from '../types/wedding.ts';
import { CoupleDateEditor } from '../admin/CoupleDateEditor.tsx';
import { EventManager } from '../admin/EventManager.tsx';
import { StoryGalleryEditor } from '../admin/StoryGalleryEditor.tsx';
import { DesignMotionMusicEditor } from '../admin/DesignMotionMusicEditor.tsx';
import { PublishManager } from '../admin/PublishManager.tsx';
import { SectionVisibilityManager } from '../admin/SectionVisibilityManager.tsx';
import { SupabaseConfigPage } from '../admin/SupabaseConfigPage.tsx';
import { AdminAccountSettings } from '../admin/AdminAccountSettings.tsx';
import { WeddingPage } from './WeddingPage.tsx';

type AdminTab =
  | 'overview'
  | 'visibility'
  | 'couple'
  | 'events'
  | 'story'
  | 'design'
  | 'supabase'
  | 'account';

interface AdminDashboardProps {
  adminEmail: string;
  onAdminEmailChange: (nextEmail: string) => void;
  onLogout: () => void;
  onViewLiveSite: () => void;
  onPublishedRefresh: () => void;
}

const NAV_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard; path: string }[] = [
  { id: 'overview', label: 'Overview & Publish', icon: LayoutDashboard, path: '/admin' },
  { id: 'visibility', label: 'Section Visibility', icon: SlidersHorizontal, path: '/admin' },
  { id: 'couple', label: 'Couple & Dates', icon: CalendarHeart, path: '/admin' },
  { id: 'events', label: 'Ceremonies & Events', icon: Sparkles, path: '/admin' },
  { id: 'story', label: 'Story & Gallery', icon: BookHeart, path: '/admin' },
  { id: 'design', label: 'Design, Motion & Music', icon: Palette, path: '/admin' },
  {
    id: 'supabase',
    label: 'Supabase Configuration',
    icon: Database,
    path: '/admin/supabase-settings',
  },
  { id: 'account', label: 'Admin Account', icon: ShieldCheck, path: '/admin' },
];

function getInitialAdminTab(): AdminTab {
  if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin/supabase-settings')) {
    return 'supabase';
  }
  return 'overview';
}

export function AdminDashboard({
  adminEmail,
  onAdminEmailChange,
  onLogout,
  onViewLiveSite,
  onPublishedRefresh,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>(getInitialAdminTab);
  const [cms, setCms] = useState<CmsState | null>(null);
  const [draft, setDraft] = useState<WeddingContent | null>(null);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [hasLocalEdits, setHasLocalEdits] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewViewport, setPreviewViewport] = useState<'mobile' | 'desktop'>('mobile');
  const [previewLang, setPreviewLang] = useState<Language>('ta');

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3400);
  }, []);

  const loadState = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminCmsState();
      setCms(res.cms);
      setDraft(res.cms.draft);
      setMedia(res.media);
      setHasLocalEdits(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard state.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const selectTab = useCallback((nextTab: AdminTab) => {
    setTab(nextTab);
    const targetPath = nextTab === 'supabase' ? '/admin/supabase-settings' : '/admin';
    if (typeof window !== 'undefined' && window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname.startsWith('/admin/supabase-settings')) {
        setTab('supabase');
      } else if (window.location.pathname.startsWith('/admin')) {
        setTab((prev) => (prev === 'supabase' ? 'overview' : prev));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!hasLocalEdits) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasLocalEdits]);

  const handleDraftChange = (next: WeddingContent) => {
    setDraft(next);
    setHasLocalEdits(true);
  };

  const handleSaveDraft = async () => {
    if (!draft) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await saveDraftContent(draft);
      setCms(updated);
      setDraft(updated.draft);
      setHasLocalEdits(false);
      showToast('Draft changes saved securely.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async (note: string) => {
    if (!draft) return;
    setPublishing(true);
    setError(null);
    try {
      const res = await publishWeddingContent(draft, note);
      setCms(res.cms);
      setDraft(res.cms.draft);
      setHasLocalEdits(false);
      onPublishedRefresh();
      showToast(`Published v${res.version.versionNumber} live to all guests.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to publish changes.');
    } finally {
      setPublishing(false);
    }
  };

  const handleDiscardDraft = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await discardDraftChanges();
      setCms(updated);
      setDraft(updated.draft);
      setHasLocalEdits(false);
      showToast('Draft reverted to current published version.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to discard draft.');
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    setSaving(true);
    setError(null);
    try {
      const updated = await restorePublishedVersion(versionId);
      setCms(updated);
      setDraft(updated.draft);
      setHasLocalEdits(false);
      showToast('Historical version loaded into Draft. Preview or Publish when ready.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to restore version.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadFile = async (file: File): Promise<string> => {
    setError(null);
    try {
      const res = await uploadMediaAsset(file);
      if (res.media.length > 0) setMedia(res.media);
      showToast(`Uploaded ${file.name}`);
      return res.asset.url;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'File upload failed.';
      setError(msg);
      throw err;
    }
  };

  const handleDeleteMedia = async (id: string) => {
    setError(null);
    try {
      const nextMedia = await deleteMediaAsset(id);
      setMedia(nextMedia);
      showToast('Media file removed.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete media file.');
    }
  };

  const handleSignOut = async () => {
    await clearAdminSession();
    onLogout();
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === tab);

  return (
    <div className="font-admin-ui flex min-h-screen bg-[#F7F8FA] text-slate-900">
      {/* Desktop Left Sidebar (240px) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="border-b border-slate-100 px-6 py-5">
          <p className="text-sm font-semibold tracking-tight text-slate-900">Velvet Seal CMS</p>
          <p className="mt-0.5 truncate text-xs text-slate-500">{adminEmail}</p>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={onViewLiveSite}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Live Invitation
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <span className="text-sm font-semibold text-slate-900">Velvet Seal CMS</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      selectTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-xs font-medium ${
                      tab === item.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="space-y-2 border-t border-slate-100 p-3">
              <button
                type="button"
                onClick={onViewLiveSite}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Live Invitation
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-500"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Action Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Admin</span>
                <span aria-hidden="true">/</span>
                <span className="truncate font-semibold text-slate-900">
                  {activeNav?.label}
                </span>
              </div>
              {cms && (
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {cms.hasUnpublishedChanges || hasLocalEdits
                    ? 'Unsaved or unpublished draft changes pending'
                    : cms.publishedVersionNumber > 0
                      ? `Live at v${cms.publishedVersionNumber}`
                      : 'Not published yet — public site is empty'}
                </p>
              )}
            </div>
          </div>

          {tab !== 'supabase' && tab !== 'account' && (
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSaveDraft()}
                disabled={saving || !draft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{saving ? 'Saving...' : 'Save Draft'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                disabled={!draft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Preview</span>
              </button>
              <button
                type="button"
                onClick={() => void handlePublish(`Published update v${(cms?.publishedVersionNumber ?? 0) + 1}`)}
                disabled={publishing || !draft}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                {publishing ? 'Publishing...' : 'Publish'}
              </button>
            </div>
          )}
        </header>

        {/* Main Content Scroll Canvas */}
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
          {error && (
            <div
              role="alert"
              className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
            >
              <span>{error}</span>
              {!cms && (
                <button
                  type="button"
                  onClick={() => void loadState()}
                  className="shrink-0 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-300 hover:bg-rose-100"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {toast && (
            <div className="mb-6 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {toast}
            </div>
          )}

          {tab === 'supabase' ? (
            <SupabaseConfigPage
              onConfigApplied={() => {
                void loadState();
                onPublishedRefresh();
              }}
              onNotify={showToast}
            />
          ) : tab === 'account' ? (
            <AdminAccountSettings
              currentEmail={adminEmail}
              onEmailUpdated={onAdminEmailChange}
              onNotify={showToast}
              onLogout={() => void handleSignOut()}
            />
          ) : loading || !cms || !draft ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-24 animate-pulse rounded-xl bg-slate-200/70" />
                ))}
              </div>
              <div className="h-72 animate-pulse rounded-xl bg-slate-200/70" />
            </div>
          ) : (
            <>
              {tab === 'overview' && (
                <PublishManager
                  cms={cms}
                  draft={draft}
                  media={media}
                  hasLocalEdits={hasLocalEdits}
                  saving={saving}
                  publishing={publishing}
                  onSaveDraft={handleSaveDraft}
                  onOpenPreview={() => setPreviewOpen(true)}
                  onPublish={handlePublish}
                  onDiscardDraft={handleDiscardDraft}
                  onRestoreVersion={handleRestoreVersion}
                />
              )}
              {tab === 'visibility' && (
                <SectionVisibilityManager
                  draft={draft}
                  saving={saving}
                  onChange={handleDraftChange}
                  onSaveDraft={handleSaveDraft}
                  onOpenPreview={() => setPreviewOpen(true)}
                />
              )}
              {tab === 'couple' && (
                <CoupleDateEditor
                  draft={draft}
                  onChange={handleDraftChange}
                  onUploadFile={handleUploadFile}
                />
              )}
              {tab === 'events' && (
                <EventManager
                  draft={draft}
                  onChange={handleDraftChange}
                  onUploadFile={handleUploadFile}
                />
              )}
              {tab === 'story' && (
                <StoryGalleryEditor
                  draft={draft}
                  media={media}
                  onChange={handleDraftChange}
                  onUploadFile={handleUploadFile}
                  onDeleteMedia={handleDeleteMedia}
                />
              )}
              {tab === 'design' && (
                <DesignMotionMusicEditor
                  draft={draft}
                  onChange={handleDraftChange}
                  onUploadFile={handleUploadFile}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Live Draft Preview Modal (Mobile & Desktop Responsive Switcher) */}
      {previewOpen && draft && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/80"
          role="dialog"
          aria-modal="true"
          aria-label="Live draft preview"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-3 text-white sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold">Live Draft Preview</span>
              <div className="inline-flex rounded-lg bg-slate-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                    previewViewport === 'mobile'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Smartphone className="h-3.5 w-3.5" />
                  Mobile
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium ${
                    previewViewport === 'desktop'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Monitor className="h-3.5 w-3.5" />
                  Desktop
                </button>
              </div>

              {/* Bilingual Preview Switcher */}
              <div className="inline-flex rounded-lg bg-slate-800 p-0.5">
                <button
                  type="button"
                  onClick={() => setPreviewLang('en')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    previewLang === 'en'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLang('ta')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                    previewLang === 'ta'
                      ? 'bg-white text-slate-900'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  தமிழ்
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await handlePublish(
                    `Published from Live Preview (v${(cms?.publishedVersionNumber ?? 0) + 1})`,
                  );
                  setPreviewOpen(false);
                }}
                disabled={publishing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                {publishing ? 'Publishing...' : 'Publish This Draft'}
              </button>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close live preview"
                className="rounded-lg bg-slate-800 p-2 text-slate-200 hover:bg-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-1 items-start justify-center overflow-auto p-4 sm:p-6">
            <div
              className={`relative overflow-y-auto bg-[#F7F2EA] shadow-2xl transition-all duration-300 ${
                previewViewport === 'mobile'
                  ? 'no-scrollbar h-[82vh] w-[390px] max-w-full rounded-[32px] border-[6px] border-slate-800'
                  : 'h-[84vh] w-full max-w-6xl rounded-2xl border border-slate-700'
              }`}
            >
              <WeddingPage
                content={{
                  ...draft,
                  animations: { ...draft.animations, enableOpeningEnvelope: false },
                }}
                language={previewLang}
                onLanguageChange={setPreviewLang}
                isPreview
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
