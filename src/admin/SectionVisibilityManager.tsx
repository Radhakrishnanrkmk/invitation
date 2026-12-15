import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckSquare,
  Eye,
  EyeOff,
  GripVertical,
  Save,
  SlidersHorizontal,
  Square,
} from 'lucide-react';
import { hydrateWeddingContent } from '../data/defaultContent.ts';
import type { ManagedSectionId, SectionVisibilityItem, WeddingContent } from '../types/wedding.ts';

interface SectionVisibilityManagerProps {
  draft: WeddingContent;
  saving: boolean;
  onChange: (next: WeddingContent) => void;
  onSaveDraft: () => Promise<void>;
  onOpenPreview: () => void;
}

export function SectionVisibilityManager({
  draft,
  saving,
  onChange,
  onSaveDraft,
  onOpenPreview,
}: SectionVisibilityManagerProps) {
  const hydrated = hydrateWeddingContent(draft);
  const allItems = [...(hydrated.sectionVisibility ?? [])].sort(
    (a, b) => a.sortOrder - b.sortOrder,
  );
  const pageSections = allItems.filter((item) => item.kind === 'section');
  const featureControls = allItems.filter((item) => item.kind === 'feature');

  const [draggedId, setDraggedId] = useState<ManagedSectionId | null>(null);
  const [dragOverId, setDragOverId] = useState<ManagedSectionId | null>(null);

  const commitItems = (nextItems: SectionVisibilityItem[]) => {
    const normalized = nextItems.map((item, idx) => ({ ...item, sortOrder: idx }));
    const envelopeItem = normalized.find((i) => i.id === 'openingEnvelope');
    onChange({
      ...hydrated,
      sectionVisibility: normalized,
      animations: {
        ...hydrated.animations,
        enableOpeningEnvelope: envelopeItem
          ? envelopeItem.enabled
          : hydrated.animations.enableOpeningEnvelope,
      },
    });
  };

  const toggleItem = (id: ManagedSectionId, enabled: boolean) => {
    commitItems(allItems.map((item) => (item.id === id ? { ...item, enabled } : item)));
  };

  const setAll = (enabled: boolean) => {
    commitItems(allItems.map((item) => ({ ...item, enabled })));
  };

  const reorderPageSections = (sourceId: ManagedSectionId, targetId: ManagedSectionId) => {
    if (sourceId === targetId) return;
    const fromIdx = pageSections.findIndex((s) => s.id === sourceId);
    const toIdx = pageSections.findIndex((s) => s.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;

    const reorderedSections = [...pageSections];
    const [moved] = reorderedSections.splice(fromIdx, 1);
    reorderedSections.splice(toIdx, 0, moved);

    // Preserve features cleanly alongside ordered page sections
    const opening = featureControls.filter((f) => f.id === 'openingEnvelope');
    const otherFeatures = featureControls.filter((f) => f.id !== 'openingEnvelope');
    commitItems([...opening, ...reorderedSections, ...otherFeatures]);
  };

  const movePageSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= pageSections.length) return;
    reorderPageSections(pageSections[index].id, pageSections[target].id);
  };

  const enabledCount = allItems.filter((i) => i.enabled).length;

  return (
    <div className="space-y-6">
      {/* Header & Bulk Action Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Section Visibility Manager
              </h2>
              <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-slate-500">
                Toggle individual sections on or off and drag to reorder them. Disabled sections are
                removed completely in both English and Tamil with zero empty gaps.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAll(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <CheckSquare className="h-3.5 w-3.5" />
              Enable All Sections
            </button>
            <button
              type="button"
              onClick={() => setAll(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Square className="h-3.5 w-3.5" />
              Disable All Sections
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <p className="font-admin-mono">
            {enabledCount} of {allItems.length} sections &amp; features visible
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenPreview}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
            >
              <Eye className="h-3.5 w-3.5" />
              Preview Layout
            </button>
            <button
              type="button"
              onClick={() => void onSaveDraft()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Visibility Settings'}
            </button>
          </div>
        </div>
      </section>

      {/* Reorderable Page Sections (Drag & Drop + Accessible Arrows) */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="border-b border-slate-100 pb-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            Page Sections (Drag to Reorder)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Drag any row by the grip handle or use the arrow buttons to arrange how sections flow on
            the live wedding invitation.
          </p>
        </div>

        <div className="mt-3 divide-y divide-slate-100">
          {pageSections.map((item, idx) => {
            const isDragging = draggedId === item.id;
            const isDragOver = dragOverId === item.id && draggedId !== item.id;
            return (
              <div
                key={item.id}
                draggable
                onDragStart={(e) => {
                  setDraggedId(item.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', item.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverId !== item.id) setDragOverId(item.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === item.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const sourceId = (e.dataTransfer.getData('text/plain') ||
                    draggedId) as ManagedSectionId | null;
                  if (sourceId) reorderPageSections(sourceId, item.id);
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-lg px-2 py-3.5 transition-colors ${
                  isDragging
                    ? 'bg-slate-100 opacity-60'
                    : isDragOver
                      ? 'bg-slate-50 ring-1 ring-slate-400'
                      : 'hover:bg-slate-50/70'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span
                    className="cursor-grab text-slate-400 hover:text-slate-700 active:cursor-grabbing"
                    aria-hidden="true"
                  >
                    <GripVertical className="h-4 w-4" />
                  </span>

                  <span className="font-admin-mono w-6 text-xs text-slate-400">
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(e) => toggleItem(item.id, e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-slate-900"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{item.label}</p>
                      <p className="text-xs text-slate-500">{item.description}</p>
                    </div>
                  </label>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${
                      item.enabled ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    {item.enabled ? (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        Visible
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        Hidden
                      </>
                    )}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => movePageSection(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${item.label} up`}
                      className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => movePageSection(idx, 1)}
                      disabled={idx === pageSections.length - 1}
                      aria-label={`Move ${item.label} down`}
                      className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Experience & Event Sub-Block Visibility Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="border-b border-slate-100 pb-3.5">
          <h3 className="text-sm font-semibold text-slate-900">
            Envelope &amp; Event Card Visibility Controls
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Control the 3D opening curtain and optional detail blocks displayed inside ceremony cards.
          </p>
        </div>

        <div className="mt-3 divide-y divide-slate-100">
          {featureControls.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 py-3.5"
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={item.enabled}
                  onChange={(e) => toggleItem(item.id, e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-slate-900"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">{item.label}</p>
                  <p className="text-xs text-slate-500">{item.description}</p>
                </div>
              </label>

              <span
                className={`inline-flex shrink-0 items-center gap-1 text-xs font-medium ${
                  item.enabled ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                {item.enabled ? (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    Visible
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    Hidden
                  </>
                )}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
