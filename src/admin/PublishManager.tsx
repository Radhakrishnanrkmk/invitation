import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  History,
  RotateCcw,
  Save,
  Send,
  AlertCircle,
} from 'lucide-react';
import type { CmsState, MediaAsset, WeddingContent } from '../types/wedding.ts';

interface PublishManagerProps {
  cms: CmsState;
  draft: WeddingContent;
  media: MediaAsset[];
  hasLocalEdits: boolean;
  saving: boolean;
  publishing: boolean;
  onSaveDraft: () => Promise<void>;
  onOpenPreview: () => void;
  onPublish: (note: string) => Promise<void>;
  onDiscardDraft: () => Promise<void>;
  onRestoreVersion: (versionId: string) => Promise<void>;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PublishManager({
  cms,
  draft,
  media,
  hasLocalEdits,
  saving,
  publishing,
  onSaveDraft,
  onOpenPreview,
  onPublish,
  onDiscardDraft,
  onRestoreVersion,
}: PublishManagerProps) {
  const [releaseNote, setReleaseNote] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const visList = draft.sectionVisibility ?? [];
  const activeSections = visList.length
    ? visList.filter((s) => s.enabled).length
    : draft.sections.filter((s) => s.enabled).length;
  const totalSections = visList.length || draft.sections.length;
  const totalImages = draft.gallery.images.length + media.filter((m) => m.mimeType.startsWith('image/')).length;
  const isDirty = cms.hasUnpublishedChanges || hasLocalEdits;

  return (
    <div className="space-y-8">
      {/* Top Overview Stat Strip (Clean, single-elevation, tabular numerals) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Visible Sections</p>
          <p className="font-admin-mono mt-2 text-2xl font-semibold text-slate-900">
            {activeSections} / {totalSections}
          </p>
          <p className="mt-1 text-xs text-slate-500">Active in English &amp; Tamil</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Gallery &amp; Media Assets</p>
          <p className="font-admin-mono mt-2 text-2xl font-semibold text-slate-900">
            {totalImages}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {draft.gallery.images.length} in gallery · {draft.ceremonies.events.length} events
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Publication Status</p>
          <div className="mt-2 flex items-center gap-2">
            {cms.publishedVersionNumber === 0 ? (
              <>
                <Clock className="h-5 w-5 text-slate-500" />
                <span className="text-base font-semibold text-slate-700">Not Published Yet</span>
              </>
            ) : isDirty ? (
              <>
                <AlertCircle className="h-5 w-5 text-amber-600" />
                <span className="text-base font-semibold text-amber-700">Draft Pending</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <span className="text-base font-semibold text-emerald-700">Live &amp; Synced</span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {cms.publishedVersionNumber > 0
              ? `Version v${cms.publishedVersionNumber} live to guests`
              : 'Public site displays empty state until published'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Last Published</p>
          <p className="font-admin-mono mt-2 text-sm font-semibold text-slate-900">
            {formatDateTime(cms.lastPublishedAt)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Draft saved {formatDateTime(cms.lastDraftSavedAt)}
          </p>
        </div>
      </div>

      {/* Live Preview & Publish Control Panel */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Draft &amp; Live Publication Workflow
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
              All edits are saved strictly to your private Draft state. Public guests always see the last
              published snapshot until you preview and click Publish Changes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void onSaveDraft()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Draft'}
            </button>
            <button
              type="button"
              onClick={onOpenPreview}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
            >
              <Eye className="h-3.5 w-3.5" />
              Preview Draft
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              disabled={publishing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              {publishing ? 'Publishing...' : 'Publish Changes'}
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Optional Release Note (Saved in Version History)
            </label>
            <input
              type="text"
              value={releaseNote}
              onChange={(e) => setReleaseNote(e.target.value)}
              placeholder="e.g. Updated reception venue map and added gallery photos"
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex items-end justify-start md:justify-end">
            {isDirty && (
              <button
                type="button"
                onClick={() => void onDiscardDraft()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Discard Unpublished Draft
              </button>
            )}
          </div>
        </div>

        {/* Publication Confirmation Box */}
        {confirmOpen && (
          <div className="mt-5 rounded-xl border border-slate-300 bg-slate-50 p-4">
            <p className="text-sm font-semibold text-slate-900">
              Confirm Live Publication (v{cms.publishedVersionNumber + 1})
            </p>
            <p className="mt-1 text-xs text-slate-600">
              This will immediately update the live public wedding invitation for all guests visiting
              your link, without requiring any redeployment.
            </p>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onPublish(releaseNote || `Published update v${cms.publishedVersionNumber + 1}`);
                  setReleaseNote('');
                  setConfirmOpen(false);
                }}
                disabled={publishing}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {publishing ? 'Publishing...' : 'Confirm & Publish Now'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Published Version History */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <History className="h-4 w-4 text-slate-700" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Published Version History</h2>
            <p className="text-xs text-slate-500">
              Restore any previous published snapshot back into your Draft editor.
            </p>
          </div>
        </div>

        <div className="mt-3 divide-y divide-slate-100">
          {cms.versions.length === 0 && (
            <p className="py-6 text-center text-xs text-slate-500">
              No versions published yet. Enter your wedding details and click Publish Changes to go live.
            </p>
          )}
          {cms.versions.map((ver) => (
            <div
              key={ver.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-xs"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-admin-mono font-semibold text-slate-900">
                    v{ver.versionNumber}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-medium text-slate-800">{ver.note || 'Published release'}</span>
                  {ver.versionNumber === cms.publishedVersionNumber && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-medium text-emerald-700">Current Live</span>
                    </>
                  )}
                </div>
                <p className="flex items-center gap-1.5 text-slate-500">
                  <Clock className="h-3 w-3" />
                  <span className="font-admin-mono">{formatDateTime(ver.publishedAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ver.publishedBy}</span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => void onRestoreVersion(ver.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <RotateCcw className="h-3 w-3" />
                Load into Draft
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
