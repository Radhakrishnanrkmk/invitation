import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { UI_TRANSLATIONS } from '../../data/i18n.ts';
import type { Language, WeddingContent } from '../../types/wedding.ts';
import { ScratchCard } from './ScratchCard.tsx';

interface SaveTheDateSectionProps {
  content: WeddingContent;
  language: Language;
  mode: 'date' | 'countdown';
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

function calculateRemaining(targetISO: string): TimeRemaining {
  const target = new Date(targetISO).getTime();
  const now = Date.now();
  if (Number.isNaN(target)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false };
  }
  const diff = target - now;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, isPast: false };
}

export function SaveTheDateSection({
  content,
  language,
  mode,
}: SaveTheDateSectionProps) {
  const { dates, theme, typography } = content;
  const ui = UI_TRANSLATIONS[language];

  const parsedDate = useMemo(() => {
    if (!dates.weddingDateISO?.trim()) return null;
    const d = new Date(dates.weddingDateISO);
    if (Number.isNaN(d.getTime())) {
      return null;
    }
    return {
      month: ui.months[d.getMonth()] || ui.months[0],
      day: String(d.getDate()).padStart(2, '0'),
      year: String(d.getFullYear()),
    };
  }, [dates.weddingDateISO, ui.months]);

  const countdownTarget = (dates.countdownDateISO || dates.weddingDateISO || '').trim();
  const hasValidCountdown = Boolean(
    countdownTarget && !Number.isNaN(new Date(countdownTarget).getTime()),
  );

  const [revealed, setRevealed] = useState({
    month: !dates.enableScratchReveal,
    day: !dates.enableScratchReveal,
    year: !dates.enableScratchReveal,
  });

  useEffect(() => {
    if (!dates.enableScratchReveal) {
      setRevealed({ month: true, day: true, year: true });
    }
  }, [dates.enableScratchReveal]);

  const [remaining, setRemaining] = useState<TimeRemaining>(() =>
    calculateRemaining(countdownTarget),
  );

  useEffect(() => {
    if (mode !== 'countdown' || !hasValidCountdown) return;
    setRemaining(calculateRemaining(countdownTarget));
    const timer = window.setInterval(() => {
      setRemaining(calculateRemaining(countdownTarget));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdownTarget, hasValidCountdown, mode]);

  if (mode === 'countdown') {
    if (!hasValidCountdown) return null;
    return (
      <section id="countdown" className="relative px-6 py-10 sm:py-14">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-md border-y border-[#DFD4C4] py-7 text-center"
        >
          {remaining.isPast ? (
            <p
              className={`font-wedding-script ${language === 'ta' ? 'text-2xl' : 'text-3xl'}`}
              style={{ color: theme.primaryColor }}
            >
              {ui.celebrationBegun}
            </p>
          ) : (
            <div className="grid grid-cols-4 divide-x divide-[#DFD4C4]">
              {[
                { label: ui.countdownDays, value: remaining.days },
                { label: ui.countdownHours, value: remaining.hours },
                { label: ui.countdownMins, value: remaining.minutes },
                { label: ui.countdownSecs, value: remaining.seconds },
              ].map((item) => (
                <div key={item.label} className="px-2 text-center">
                  <div
                    className="font-wedding-heading text-3xl font-normal tabular-nums sm:text-4xl"
                    style={{ color: typography.textColor }}
                  >
                    {String(item.value).padStart(2, '0')}
                  </div>
                  <div className="font-wedding-heading mt-1 text-[10px] tracking-[0.26em] uppercase opacity-65 sm:text-xs">
                    {item.label}
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </section>
    );
  }

  if (!parsedDate && !dates.heading.trim() && !dates.poeticCaption.trim()) {
    return null;
  }

  const allRevealed = revealed.month && revealed.day && revealed.year;

  return (
    <section id="save-the-date" className="relative px-6 pt-16 pb-10 sm:pt-24 sm:pb-12">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-2xl text-center"
      >
        {dates.kicker && (
          <p className="font-wedding-heading text-xs tracking-[0.32em] uppercase opacity-65">
            {dates.kicker}
          </p>
        )}
        {dates.heading && (
          <h2
            className={`font-wedding-script mt-2 ${language === 'ta' ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'}`}
            style={{ color: theme.primaryColor }}
          >
            {dates.heading}
          </h2>
        )}
        {parsedDate && (
          <p className="font-wedding-body mt-3 text-sm opacity-75 sm:text-base">
            {dates.enableScratchReveal && !allRevealed
              ? dates.scratchSubtitle
              : ui.revealedSubtitle}
          </p>
        )}

        {/* Three Interactive Scratch-to-Reveal Date Cards */}
        {parsedDate && (
          <div className="mx-auto mt-9 grid max-w-md grid-cols-3 gap-3 sm:max-w-lg sm:gap-5">
            <ScratchCard
              label={ui.monthLabel}
              value={parsedDate.month}
              scratchPrompt={ui.scratchLabel}
              foilColor={theme.secondaryColor}
              accentColor={typography.textColor}
              revealed={revealed.month}
              onReveal={() => setRevealed((prev) => ({ ...prev, month: true }))}
            />
            <ScratchCard
              label={ui.dayLabel}
              value={parsedDate.day}
              scratchPrompt={ui.scratchLabel}
              foilColor={theme.secondaryColor}
              accentColor={typography.textColor}
              revealed={revealed.day}
              onReveal={() => setRevealed((prev) => ({ ...prev, day: true }))}
            />
            <ScratchCard
              label={ui.yearLabel}
              value={parsedDate.year}
              scratchPrompt={ui.scratchLabel}
              foilColor={theme.secondaryColor}
              accentColor={typography.textColor}
              revealed={revealed.year}
              onReveal={() => setRevealed((prev) => ({ ...prev, year: true }))}
            />
          </div>
        )}

        {parsedDate && dates.enableScratchReveal && !allRevealed && (
          <button
            type="button"
            onClick={() => setRevealed({ month: true, day: true, year: true })}
            className="font-wedding-heading mt-5 text-xs tracking-[0.22em] underline decoration-dotted underline-offset-4 opacity-60 transition-opacity hover:opacity-100"
          >
            {ui.revealAllCards}
          </button>
        )}

        {/* Poetic Quote & Location Stamp */}
        {dates.poeticCaption && (
          <p className="font-wedding-body mx-auto mt-9 max-w-md text-base leading-relaxed italic opacity-85 sm:text-lg">
            {dates.poeticCaption}
          </p>
        )}
        {dates.locationStamp && (
          <p className="font-wedding-heading mt-3 text-[11px] tracking-[0.26em] uppercase opacity-60">
            {dates.locationStamp}
          </p>
        )}
      </motion.div>
    </section>
  );
}
