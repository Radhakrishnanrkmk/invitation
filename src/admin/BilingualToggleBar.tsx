import { Languages } from 'lucide-react';
import type { Language } from '../types/wedding.ts';

interface BilingualToggleBarProps {
  activeLang: Language;
  onChange: (lang: Language) => void;
  contextLabel: string;
}

export function BilingualToggleBar({
  activeLang,
  onChange,
  contextLabel,
}: BilingualToggleBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
      <div className="flex items-center gap-2.5">
        <Languages className="h-4 w-4 text-slate-700" />
        <div>
          <p className="text-xs font-semibold text-slate-900">
            Editing Language — {activeLang === 'en' ? 'English' : 'தமிழ் (Tamil)'}
          </p>
          <p className="text-[11px] text-slate-500">{contextLabel}</p>
        </div>
      </div>

      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => onChange('en')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
            activeLang === 'en'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          English
        </button>
        <button
          type="button"
          onClick={() => onChange('ta')}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
            activeLang === 'ta'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          தமிழ் (Tamil)
        </button>
      </div>
    </div>
  );
}
