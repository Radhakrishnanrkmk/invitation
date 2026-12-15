import { useState } from 'react';
import { Calendar, Heart, Upload } from 'lucide-react';
import { hydrateWeddingContent } from '../data/defaultContent.ts';
import type { EmblemStyle, Language, WeddingContent } from '../types/wedding.ts';
import { BilingualToggleBar } from './BilingualToggleBar.tsx';

interface CoupleDateEditorProps {
  draft: WeddingContent;
  onChange: (next: WeddingContent) => void;
  onUploadFile: (file: File) => Promise<string>;
}

const EMBLEM_OPTIONS: { value: EmblemStyle; label: string }[] = [
  { value: 'ganesha', label: 'Sacred Ganesha Line-Art' },
  { value: 'om', label: 'Sacred Om Symbol' },
  { value: 'floral', label: 'Botanical Floral Crest' },
  { value: 'monogram', label: 'Couple Monogram Seal' },
  { value: 'none', label: 'Hidden' },
];

export function CoupleDateEditor({
  draft,
  onChange,
  onUploadFile,
}: CoupleDateEditorProps) {
  const [editLang, setEditLang] = useState<Language>('en');
  const hydrated = hydrateWeddingContent(draft);
  const ta = hydrated.translations!.ta;

  const activeCouple = editLang === 'en' ? hydrated.couple : ta.couple;
  const activeDates = editLang === 'en' ? hydrated.dates : ta.dates;

  const updateCouple = (patch: Partial<WeddingContent['couple']>) => {
    // Keep visual assets & emblem selections synchronized across languages
    const sharedPatch: Partial<WeddingContent['couple']> = {};
    if ('sacredEmblem' in patch) sharedPatch.sacredEmblem = patch.sacredEmblem;
    if ('closingEmblem' in patch) sharedPatch.closingEmblem = patch.closingEmblem;
    if ('heroButterflyImage' in patch) sharedPatch.heroButterflyImage = patch.heroButterflyImage;

    if (editLang === 'en') {
      onChange({
        ...hydrated,
        couple: { ...hydrated.couple, ...patch },
        translations: {
          ta: {
            ...ta,
            couple: { ...ta.couple, ...sharedPatch },
          },
        },
      });
    } else {
      onChange({
        ...hydrated,
        couple: { ...hydrated.couple, ...sharedPatch },
        translations: {
          ta: {
            ...ta,
            couple: { ...ta.couple, ...patch },
          },
        },
      });
    }
  };

  const updateDates = (patch: Partial<WeddingContent['dates']>) => {
    // Keep ISO dates & scratch reveal toggle synchronized across languages
    const sharedPatch: Partial<WeddingContent['dates']> = {};
    if ('weddingDateISO' in patch) sharedPatch.weddingDateISO = patch.weddingDateISO;
    if ('receptionDateISO' in patch) sharedPatch.receptionDateISO = patch.receptionDateISO;
    if ('countdownDateISO' in patch) sharedPatch.countdownDateISO = patch.countdownDateISO;
    if ('enableScratchReveal' in patch) sharedPatch.enableScratchReveal = patch.enableScratchReveal;

    if (editLang === 'en') {
      onChange({
        ...hydrated,
        dates: { ...hydrated.dates, ...patch },
        translations: {
          ta: {
            ...ta,
            dates: { ...ta.dates, ...sharedPatch },
          },
        },
      });
    } else {
      onChange({
        ...hydrated,
        dates: { ...hydrated.dates, ...sharedPatch },
        translations: {
          ta: {
            ...ta,
            dates: { ...ta.dates, ...patch },
          },
        },
      });
    }
  };

  return (
    <div className="space-y-6">
      <BilingualToggleBar
        activeLang={editLang}
        onChange={setEditLang}
        contextLabel="Edit English and Tamil couple details, blessings, and Save the Date copy independently."
      />

      {/* Section A: Couple & Envelope Details */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Heart className="h-4 w-4 text-slate-700" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Couple &amp; Invitation Details ({editLang === 'en' ? 'English' : 'தமிழ்'})
            </h2>
            <p className="text-xs text-slate-500">
              Edit couple names, parent blessings, envelope seal initials, and welcome copy.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Groom Name</label>
            <input
              type="text"
              value={activeCouple.groomName}
              onChange={(e) => updateCouple({ groomName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Bride Name</label>
            <input
              type="text"
              value={activeCouple.brideName}
              onChange={(e) => updateCouple({ brideName: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Groom Parents Line</label>
            <input
              type="text"
              value={activeCouple.groomParents}
              onChange={(e) => updateCouple({ groomParents: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Bride Parents Line</label>
            <input
              type="text"
              value={activeCouple.brideParents}
              onChange={(e) => updateCouple({ brideParents: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Couple Initials (Envelope &amp; Wax Seal)
            </label>
            <input
              type="text"
              value={activeCouple.coupleInitials}
              onChange={(e) => updateCouple({ coupleInitials: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Envelope Subtitle</label>
            <input
              type="text"
              value={activeCouple.envelopeSubtitle}
              onChange={(e) => updateCouple({ envelopeSubtitle: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Envelope Seal Prompt</label>
            <input
              type="text"
              value={activeCouple.envelopePrompt}
              onChange={(e) => updateCouple({ envelopePrompt: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Welcome Eyebrow</label>
            <input
              type="text"
              value={activeCouple.welcomeEyebrow}
              onChange={(e) => updateCouple({ welcomeEyebrow: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Invitation Heading</label>
            <input
              type="text"
              value={activeCouple.welcomeHeading}
              onChange={(e) => updateCouple({ welcomeHeading: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Welcome Sacred Emblem</label>
            <select
              value={hydrated.couple.sacredEmblem}
              onChange={(e) => updateCouple({ sacredEmblem: e.target.value as EmblemStyle })}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            >
              {EMBLEM_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Closing Emblem</label>
            <select
              value={hydrated.couple.closingEmblem}
              onChange={(e) => updateCouple({ closingEmblem: e.target.value as EmblemStyle })}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            >
              {EMBLEM_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Sacred Heading</label>
            <input
              type="text"
              value={activeCouple.sacredTitle}
              onChange={(e) => updateCouple({ sacredTitle: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Quote Attribution</label>
            <input
              type="text"
              value={activeCouple.sacredAttribution}
              onChange={(e) => updateCouple({ sacredAttribution: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Sacred Blessing Quote</label>
            <textarea
              rows={2}
              value={activeCouple.sacredVerse}
              onChange={(e) => updateCouple({ sacredVerse: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Invitation Lead Copy</label>
            <textarea
              rows={2}
              value={activeCouple.invitationLead}
              onChange={(e) => updateCouple({ invitationLead: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">
              Final Closing Invitation Message
            </label>
            <textarea
              rows={3}
              value={activeCouple.closingMessage}
              onChange={(e) => updateCouple({ closingMessage: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Closing Sub-Message</label>
            <input
              type="text"
              value={activeCouple.closingSubmessage}
              onChange={(e) => updateCouple({ closingSubmessage: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Footer Note</label>
            <input
              type="text"
              value={activeCouple.footerNote}
              onChange={(e) => updateCouple({ footerNote: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">
              Opening Centerpiece Illustration (Shared across languages)
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-4">
              {hydrated.couple.heroButterflyImage ? (
                <img
                  src={hydrated.couple.heroButterflyImage}
                  alt="Centerpiece preview"
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-lg border border-slate-200 bg-[#F7F2EA] object-contain p-1"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-[10px] text-slate-400">
                  No Image
                </div>
              )}
              <input
                type="text"
                value={hydrated.couple.heroButterflyImage}
                placeholder="Upload an image or paste an https:// image URL"
                onChange={(e) => updateCouple({ heroButterflyImage: e.target.value })}
                className="min-w-[220px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">
                <Upload className="h-3.5 w-3.5" />
                Upload Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await onUploadFile(file);
                    updateCouple({ heroButterflyImage: url });
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* Section C: Date & Countdown Management */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Calendar className="h-4 w-4 text-slate-700" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Save the Date &amp; Countdown ({editLang === 'en' ? 'English' : 'தமிழ்'})
            </h2>
            <p className="text-xs text-slate-500">
              Date timestamps sync automatically across languages; headings and captions are editable per language.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Wedding Date &amp; Time (Feeds Scratch Cards)
            </label>
            <input
              type="datetime-local"
              value={hydrated.dates.weddingDateISO.slice(0, 16)}
              onChange={(e) =>
                updateDates({
                  weddingDateISO: e.target.value,
                  countdownDateISO: e.target.value,
                })
              }
              className="font-admin-mono mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Countdown Target Date &amp; Time
            </label>
            <input
              type="datetime-local"
              value={hydrated.dates.countdownDateISO.slice(0, 16)}
              onChange={(e) => updateDates({ countdownDateISO: e.target.value })}
              className="font-admin-mono mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Section Kicker</label>
            <input
              type="text"
              value={activeDates.kicker}
              onChange={(e) => updateDates({ kicker: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Section Heading</label>
            <input
              type="text"
              value={activeDates.heading}
              onChange={(e) => updateDates({ heading: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Scratch Prompt Subtitle</label>
            <input
              type="text"
              value={activeDates.scratchSubtitle}
              onChange={(e) => updateDates({ scratchSubtitle: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Location &amp; Date Stamp</label>
            <input
              type="text"
              value={activeDates.locationStamp}
              onChange={(e) => updateDates({ locationStamp: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Poetic Caption</label>
            <input
              type="text"
              value={activeDates.poeticCaption}
              onChange={(e) => updateDates({ poeticCaption: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 md:col-span-2">
            <div>
              <p className="text-xs font-medium text-slate-900">Interactive Scratch-to-Reveal Foil</p>
              <p className="text-xs text-slate-500">
                Cover Month, Day, and Year with lavender metallic foil that guests can scratch open.
              </p>
            </div>
            <input
              type="checkbox"
              checked={hydrated.dates.enableScratchReveal}
              onChange={(e) => updateDates({ enableScratchReveal: e.target.checked })}
              className="h-4 w-4 accent-slate-900"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
