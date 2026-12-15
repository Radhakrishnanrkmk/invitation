import { Languages } from 'lucide-react';
import type { Language } from '../types/wedding.ts';

interface LanguageSwitcherProps {
  language: Language;
  onChange: (lang: Language) => void;
  variant?: 'envelope' | 'header' | 'floating';
  accentColor?: string;
}

/**
 * Refined, mobile-friendly English / தமிழ் switcher.
 * Preserves layout geometry cleanly with zero layout shift when toggled.
 */
export function LanguageSwitcher({
  language,
  onChange,
  variant = 'header',
  accentColor = '#8B5E6F',
}: LanguageSwitcherProps) {
  const containerStyles =
    variant === 'envelope'
      ? 'border-white/50 bg-white/35 text-purple-950 shadow-[0_6px_18px_rgba(92,55,98,0.16)]'
      : variant === 'floating'
        ? 'border-[#DDD0BE] bg-[#FCF9F4]/95 text-[#4A3933] shadow-[0_8px_22px_rgba(74,57,51,0.14)]'
        : 'border-[#DFD3C3] bg-[#FCF9F4] text-[#4A3933]';

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className={`font-admin-ui inline-flex items-center gap-1 rounded-full border p-1 ${containerStyles}`}
    >
      <span className="flex h-7 w-7 items-center justify-center opacity-70" aria-hidden="true">
        <Languages className="h-3.5 w-3.5" />
      </span>
      <button
        type="button"
        onClick={() => onChange('en')}
        aria-pressed={language === 'en'}
        className={`min-h-[32px] rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
          language === 'en'
            ? 'text-white shadow-xs'
            : 'opacity-75 hover:opacity-100'
        }`}
        style={language === 'en' ? { backgroundColor: accentColor } : undefined}
      >
        English
      </button>
      <button
        type="button"
        onClick={() => onChange('ta')}
        aria-pressed={language === 'ta'}
        className={`min-h-[32px] rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
          language === 'ta'
            ? 'text-white shadow-xs'
            : 'opacity-75 hover:opacity-100'
        }`}
        style={language === 'ta' ? { backgroundColor: accentColor } : undefined}
      >
        தமிழ்
      </button>
    </div>
  );
}
