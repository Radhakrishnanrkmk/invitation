import { Lock } from 'lucide-react';
import { UI_TRANSLATIONS } from '../data/i18n.ts';
import type { Language } from '../types/wedding.ts';
import { LanguageSwitcher } from './LanguageSwitcher.tsx';

interface EmptyInvitationStateProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onNavigateAdmin?: () => void;
  isPreview?: boolean;
}

export function EmptyInvitationState({
  language,
  onLanguageChange,
  onNavigateAdmin,
  isPreview = false,
}: EmptyInvitationStateProps) {
  const ui = UI_TRANSLATIONS[language];

  return (
    <div
      data-lang={language}
      className="parchment-surface relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#F7F2EA] px-6 py-16 text-center text-[#4A3933]"
    >
      {/* Top-right language switcher */}
      <div className="fixed top-4 right-4 z-30 sm:top-6 sm:right-6">
        <LanguageSwitcher
          language={language}
          onChange={onLanguageChange}
          variant="floating"
          accentColor="#8B5E6F"
        />
      </div>

      {/* Subtle corner botanical accents */}
      <svg
        viewBox="0 0 240 240"
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-44 w-44 opacity-[0.12] sm:h-64 sm:w-64"
        fill="none"
        stroke="#8B5E6F"
        strokeWidth="1"
      >
        <path d="M0 0 C50 45, 95 75, 165 95" />
        <path d="M22 0 C45 65, 55 120, 42 185" />
        <circle cx="88" cy="64" r="14" />
        <circle cx="132" cy="84" r="10" />
      </svg>
      <svg
        viewBox="0 0 240 240"
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 h-44 w-44 rotate-180 opacity-[0.12] sm:h-64 sm:w-64"
        fill="none"
        stroke="#8B5E6F"
        strokeWidth="1"
      >
        <path d="M0 0 C50 45, 95 75, 165 95" />
        <path d="M22 0 C45 65, 55 120, 42 185" />
        <circle cx="88" cy="64" r="14" />
        <circle cx="132" cy="84" r="10" />
      </svg>

      <div className="relative z-10 mx-auto max-w-lg rounded-3xl border border-[#E5DACB] bg-[#FBF8F3]/90 px-8 py-12 shadow-[0_24px_60px_rgba(74,57,51,0.08)] sm:px-12 sm:py-14">
        {/* Minimalist embossed wax-seal silhouette */}
        <div
          aria-hidden="true"
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#D8BFE0] bg-gradient-to-br from-[#F3E8F6] to-[#E5C6DC]/75 shadow-inner"
        >
          <svg
            viewBox="0 0 48 48"
            className="h-7 w-7"
            fill="none"
            stroke="#8B5E6F"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M24 22 C18 12, 8 11, 8 19 C8 25, 14 27, 20 25 C15 28, 13 35, 18 36 C22 37, 24 31, 24 28" />
            <path d="M24 22 C30 12, 40 11, 40 19 C40 25, 34 27, 28 25 C33 28, 35 35, 30 36 C26 37, 24 31, 24 28" />
            <line x1="24" y1="18" x2="24" y2="30" />
          </svg>
        </div>

        <p className="font-wedding-heading mt-6 text-xs tracking-[0.28em] text-[#8E755B] uppercase">
          {ui.emptyStateBadge}
        </p>

        <h1
          className={`font-wedding-heading mt-3 text-balance text-[#4A3933] ${
            language === 'ta' ? 'text-2xl leading-snug sm:text-3xl' : 'text-3xl sm:text-4xl'
          }`}
        >
          {ui.emptyStateTitle}
        </h1>

        <div className="mx-auto my-6 flex items-center justify-center gap-3" aria-hidden="true">
          <span className="h-px w-12 bg-[#D7C9B7]" />
          <span className="h-1.5 w-1.5 rotate-45 bg-[#C4A576]" />
          <span className="h-px w-12 bg-[#D7C9B7]" />
        </div>

        <p className="font-wedding-body mx-auto max-w-md text-sm leading-relaxed text-[#4A3933]/80 sm:text-base">
          {ui.emptyStateSubtitle}
        </p>

        {!isPreview && onNavigateAdmin && (
          <div className="mt-8">
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="font-admin-ui inline-flex items-center gap-2 rounded-full border border-[#D8CBB8] bg-white px-5 py-2.5 text-xs font-medium text-[#4A3933] shadow-xs transition-colors hover:bg-[#EFE6DA]"
            >
              <Lock className="h-3.5 w-3.5 text-[#8B5E6F]" />
              {ui.emptyStateOpenAdmin}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
