import { useState } from 'react';
import {
  Music,
  Palette,
  Play,
  Sparkles,
  Square,
  Type,
  Upload,
} from 'lucide-react';
import { musicEngine } from '../services/musicEngine.ts';
import type {
  AnimationIntensity,
  ButtonStyle,
  MusicPreset,
  WeddingContent,
} from '../types/wedding.ts';

interface DesignMotionMusicEditorProps {
  draft: WeddingContent;
  onChange: (next: WeddingContent) => void;
  onUploadFile: (file: File) => Promise<string>;
}

const HEADING_FONTS = [
  'Cormorant Garamond',
  'Playfair Display',
  'Cinzel',
  'Lora',
];
const BODY_FONTS = ['Lora', 'Cormorant Garamond', 'Plus Jakarta Sans', 'Playfair Display'];
const SCRIPT_FONTS = ['Great Vibes', 'Pinyon Script', 'Alex Brush'];

const THEME_PRESETS = [
  {
    name: 'Lavender & Ivory (Signature)',
    theme: {
      envelopePrimary: '#E8D5EC',
      envelopeSecondary: '#D8BFE0',
      waxSealColor: '#E5C6DC',
      backgroundColor: '#F7F2EA',
      surfaceColor: '#FBF8F3',
      primaryColor: '#8B5E6F',
      secondaryColor: '#C5B1D3',
      accentColor: '#9C4146',
    },
  },
  {
    name: 'Blush Rose & Champagne',
    theme: {
      envelopePrimary: '#F1D9DE',
      envelopeSecondary: '#E4C1CB',
      waxSealColor: '#E8C5CA',
      backgroundColor: '#FAF5F0',
      surfaceColor: '#FFFDFB',
      primaryColor: '#8F5663',
      secondaryColor: '#D9B5BE',
      accentColor: '#A64D5A',
    },
  },
  {
    name: 'Champagne Gold & Pearl',
    theme: {
      envelopePrimary: '#EBE1D4',
      envelopeSecondary: '#DDD0BF',
      waxSealColor: '#E2CEB4',
      backgroundColor: '#F8F5EF',
      surfaceColor: '#FDFBF7',
      primaryColor: '#7F6547',
      secondaryColor: '#CEBA9F',
      accentColor: '#8E5A3C',
    },
  },
];

export function DesignMotionMusicEditor({
  draft,
  onChange,
  onUploadFile,
}: DesignMotionMusicEditorProps) {
  const [testingAudio, setTestingAudio] = useState(false);

  const toggleTestMusic = async () => {
    if (testingAudio) {
      musicEngine.stop();
      setTestingAudio(false);
    } else {
      const ok = await musicEngine.start({ ...draft.music, enabled: true });
      setTestingAudio(ok);
    }
  };

  return (
    <div className="space-y-8">
      {/* Section B: Typography Management */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Type className="h-4 w-4 text-slate-700" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Typography Management</h2>
            <p className="text-xs text-slate-500">
              Control heading serif, body prose, calligraphic script font, size, weight, and ink color.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Heading Serif Font</label>
            <select
              value={draft.typography.headingFont}
              onChange={(e) =>
                onChange({
                  ...draft,
                  typography: { ...draft.typography, headingFont: e.target.value },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {HEADING_FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Body Prose Font</label>
            <select
              value={draft.typography.bodyFont}
              onChange={(e) =>
                onChange({
                  ...draft,
                  typography: { ...draft.typography, bodyFont: e.target.value },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {BODY_FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Couple Name Script Font
            </label>
            <select
              value={draft.typography.scriptFont}
              onChange={(e) =>
                onChange({
                  ...draft,
                  typography: { ...draft.typography, scriptFont: e.target.value },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {SCRIPT_FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Base Font Size ({draft.typography.baseFontSize}px)
            </label>
            <input
              type="range"
              min={14}
              max={18}
              step={1}
              value={draft.typography.baseFontSize}
              onChange={(e) =>
                onChange({
                  ...draft,
                  typography: {
                    ...draft.typography,
                    baseFontSize: Number(e.target.value),
                  },
                })
              }
              className="mt-2 w-full accent-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Heading Weight</label>
            <select
              value={draft.typography.headingWeight}
              onChange={(e) =>
                onChange({
                  ...draft,
                  typography: {
                    ...draft.typography,
                    headingWeight: Number(e.target.value),
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value={400}>Regular (400)</option>
              <option value={500}>Medium (500)</option>
              <option value={600}>SemiBold (600)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Primary Ink Color</label>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="color"
                value={draft.typography.textColor}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    typography: { ...draft.typography, textColor: e.target.value },
                  })
                }
                className="h-9 w-11 cursor-pointer rounded border border-slate-200"
              />
              <input
                type="text"
                value={draft.typography.textColor}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    typography: { ...draft.typography, textColor: e.target.value },
                  })
                }
                className="font-admin-mono flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section H: Theme Customization */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Palette className="h-4 w-4 text-slate-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Theme &amp; Palette Customization</h2>
              <p className="text-xs text-slate-500">
                Customize envelope tones, wax seal color, ivory parchment background, accents, and button style.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() =>
                  onChange({
                    ...draft,
                    theme: { ...draft.theme, ...preset.theme },
                  })
                }
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { key: 'envelopePrimary', label: 'Envelope Lavender' },
            { key: 'envelopeSecondary', label: 'Envelope Shade' },
            { key: 'waxSealColor', label: '3D Wax Seal' },
            { key: 'backgroundColor', label: 'Page Background' },
            { key: 'surfaceColor', label: 'Card Surface' },
            { key: 'primaryColor', label: 'Script Primary' },
            { key: 'secondaryColor', label: 'Scratch Foil' },
            { key: 'accentColor', label: 'Map Button Accent' },
          ].map((item) => {
            const k = item.key as keyof WeddingContent['theme'];
            const val = String(draft.theme[k]);
            return (
              <div key={item.key}>
                <label className="block text-xs font-medium text-slate-700">{item.label}</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={val}
                    onChange={(e) =>
                      onChange({
                        ...draft,
                        theme: { ...draft.theme, [k]: e.target.value },
                      })
                    }
                    className="h-9 w-10 cursor-pointer rounded border border-slate-200"
                  />
                  <input
                    type="text"
                    value={val}
                    onChange={(e) =>
                      onChange({
                        ...draft,
                        theme: { ...draft.theme, [k]: e.target.value },
                      })
                    }
                    className="font-admin-mono w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-5">
          <label className="block text-xs font-medium text-slate-700">Action Button Style</label>
          <div className="mt-2 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            {(
              [
                { value: 'pill', label: 'Soft Capsule' },
                { value: 'rounded', label: 'Rounded Card' },
                { value: 'editorial', label: 'Sharp Editorial' },
              ] as { value: ButtonStyle; label: string }[]
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  onChange({
                    ...draft,
                    theme: { ...draft.theme, buttonStyle: opt.value },
                  })
                }
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  draft.theme.buttonStyle === opt.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Section G: Animation Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <Sparkles className="h-4 w-4 text-slate-700" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Animation &amp; 3D Effects</h2>
            <p className="text-xs text-slate-500">
              Toggle opening 3D envelope, butterflies, falling petals, WebGL shimmer, parallax, and intensity.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
          {(
            [
              {
                key: 'enableOpeningEnvelope',
                title: '3D Opening Wax-Seal Envelope',
                desc: 'Full-screen embossed lavender envelope curtain before the invitation.',
              },
              {
                key: 'enableButterflies',
                title: 'Floating 3D-Wing Butterflies',
                desc: 'Delicate butterflies gliding gently across the invitation.',
              },
              {
                key: 'enableFallingPetals',
                title: 'Falling Floral Petals',
                desc: 'Soft pastel cherry & jasmine petals drifting down the page.',
              },
              {
                key: 'enableThreeEffects',
                title: 'Three.js WebGL 3D Petals',
                desc: 'Hardware-accelerated 3D ambient petal shimmer in the background.',
              },
              {
                key: 'enableParallax',
                title: 'Hero Butterfly Parallax',
                desc: 'Subtle scroll-linked depth movement on the opening butterfly.',
              },
              {
                key: 'enableReceptionDoves',
                title: 'Starry Reception Flying Doves',
                desc: 'White doves gliding across starry-night event illustrations.',
              },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3"
            >
              <div>
                <p className="text-xs font-medium text-slate-900">{item.title}</p>
                <p className="text-[11px] text-slate-500">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={draft.animations[item.key]}
                onChange={(e) => {
                  const checked = e.target.checked;
                  const nextVisibility =
                    item.key === 'enableOpeningEnvelope' && draft.sectionVisibility
                      ? draft.sectionVisibility.map((v) =>
                          v.id === 'openingEnvelope' ? { ...v, enabled: checked } : v,
                        )
                      : draft.sectionVisibility;
                  onChange({
                    ...draft,
                    animations: { ...draft.animations, [item.key]: checked },
                    sectionVisibility: nextVisibility,
                  });
                }}
                className="h-4 w-4 accent-slate-900"
              />
            </label>
          ))}
        </div>

        <div className="mt-5">
          <label className="block text-xs font-medium text-slate-700">Animation Intensity</label>
          <div className="mt-2 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
            {(['subtle', 'balanced', 'cinematic'] as AnimationIntensity[]).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() =>
                  onChange({
                    ...draft,
                    animations: { ...draft.animations, intensity: level },
                  })
                }
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium capitalize whitespace-nowrap transition-colors ${
                  draft.animations.intensity === level
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Section I: Background Music Settings */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <Music className="h-4 w-4 text-slate-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Background Music Settings</h2>
              <p className="text-xs text-slate-500">
                Plays smoothly after tapping the wax seal or clicking Music On (autoplay-policy compliant).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTestMusic}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
          >
            {testingAudio ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {testingAudio ? 'Stop Preview' : 'Test Audio'}
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 md:col-span-2">
            <div>
              <p className="text-xs font-medium text-slate-900">Enable Wedding Music</p>
              <p className="text-[11px] text-slate-500">
                Shows the floating Music On/Off control on the public invitation.
              </p>
            </div>
            <input
              type="checkbox"
              checked={draft.music.enabled}
              onChange={(e) =>
                onChange({ ...draft, music: { ...draft.music, enabled: e.target.checked } })
              }
              className="h-4 w-4 accent-slate-900"
            />
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-700">Audio Source</label>
            <select
              value={draft.music.preset}
              onChange={(e) =>
                onChange({
                  ...draft,
                  music: { ...draft.music, preset: e.target.value as MusicPreset },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="ambient_harp">Built-in: Velvet Evening Harp</option>
              <option value="royal_veena">Built-in: Royal Temple Veena</option>
              <option value="custom">Custom Uploaded Audio Track</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Volume ({Math.round(draft.music.volume * 100)}%)
            </label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={draft.music.volume}
              onChange={(e) => {
                const vol = Number(e.target.value);
                musicEngine.updateVolume(vol);
                onChange({ ...draft, music: { ...draft.music, volume: vol } });
              }}
              className="mt-2.5 w-full accent-slate-900"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700">
              Upload Custom MP3 / WAV / OGG Audio
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={draft.music.customAudioUrl}
                placeholder="Upload an audio file or paste an https:// audio URL"
                onChange={(e) =>
                  onChange({
                    ...draft,
                    music: {
                      ...draft.music,
                      customAudioUrl: e.target.value,
                      preset: e.target.value ? 'custom' : draft.music.preset,
                    },
                  })
                }
                className="min-w-[220px] flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap">
                <Upload className="h-3.5 w-3.5" />
                Upload Audio
                <input
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await onUploadFile(file);
                    onChange({
                      ...draft,
                      music: {
                        ...draft.music,
                        preset: 'custom',
                        customAudioUrl: url,
                        trackLabel: file.name,
                      },
                    });
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
