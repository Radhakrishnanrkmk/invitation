import { useState } from 'react';
import { AnimatePresence, motion, type PanInfo } from 'motion/react';
import { ArrowLeft, ArrowRight, BookOpen, LayoutGrid } from 'lucide-react';
import { UI_TRANSLATIONS } from '../../data/i18n.ts';
import type { Language, WeddingContent } from '../../types/wedding.ts';

interface OurStorySectionProps {
  content: WeddingContent;
  language: Language;
}

export function OurStorySection({ content, language }: OurStorySectionProps) {
  const { story, theme, typography } = content;
  const ui = UI_TRANSLATIONS[language];
  const entries = [...story.entries].sort((a, b) => a.sortOrder - b.sortOrder);
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [viewMode, setViewMode] = useState<'deck' | 'timeline'>('deck');

  if (entries.length === 0) return null;

  const safeIndex = Math.min(activeIndex, entries.length - 1);
  const current = entries[safeIndex];

  const goNext = () => {
    setDirection(1);
    setActiveIndex((prev) => (prev + 1) % entries.length);
  };

  const goPrev = () => {
    setDirection(-1);
    setActiveIndex((prev) => (prev - 1 + entries.length) % entries.length);
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -45) {
      goNext();
    } else if (info.offset.x > 45) {
      goPrev();
    }
  };

  return (
    <section id="our-story" className="relative px-6 py-20 sm:py-28">
      <div className="mx-auto max-w-4xl">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-xl text-center"
        >
          <p className="font-wedding-heading text-xs tracking-[0.32em] uppercase opacity-65">
            {story.kicker}
          </p>
          <h2
            className={`font-wedding-script mt-2 ${language === 'ta' ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'}`}
            style={{ color: theme.primaryColor }}
          >
            {story.heading}
          </h2>
          <p className="font-wedding-body mt-4 text-sm leading-relaxed opacity-80 sm:text-base">
            {story.intro}
          </p>

          <div className="mt-6 inline-flex items-center gap-1 rounded-xl border border-[#E2D6C6] bg-[#FBF8F3] p-1">
            <button
              type="button"
              onClick={() => setViewMode('deck')}
              className={`font-admin-ui inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === 'deck'
                  ? 'bg-[#4A3933] text-white'
                  : 'text-[#6D5B53] hover:text-[#4A3933]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              {ui.storyDeckMode}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`font-admin-ui inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                viewMode === 'timeline'
                  ? 'bg-[#4A3933] text-white'
                  : 'text-[#6D5B53] hover:text-[#4A3933]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {ui.storyAllChapters}
            </button>
          </div>
        </motion.div>

        {viewMode === 'deck' ? (
          <div className="mx-auto mt-10 max-w-md sm:max-w-lg">
            <div className="relative mx-auto min-h-[430px] sm:min-h-[470px]">
              {entries.length > 1 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-3 bottom-3 rotate-[2.2deg] rounded-[24px] border border-[#E4D8C9] bg-[#F4ECE1] shadow-sm"
                />
              )}

              <AnimatePresence mode="wait" custom={direction}>
                <motion.article
                  key={`${language}-${current.id}`}
                  custom={direction}
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.22}
                  onDragEnd={handleDragEnd}
                  initial={{ opacity: 0, x: direction * 54, rotate: direction * 2.5 }}
                  animate={{ opacity: 1, x: 0, rotate: 0 }}
                  exit={{ opacity: 0, x: direction * -54, rotate: direction * -2.5 }}
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                  onClick={goNext}
                  className="relative z-10 cursor-pointer overflow-hidden rounded-[24px] border border-[#E4D8C9] bg-[#FCF9F4] p-3.5 shadow-[0_18px_42px_rgba(92,70,56,0.12)] sm:p-4"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[18px] bg-[#EFE7DB]">
                    {current.imageUrl ? (
                      <img
                        src={current.imageUrl}
                        alt={current.title}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#EFE6F3] to-[#F5E8DC] p-6 text-center">
                        <span className="font-wedding-script text-3xl text-[#8B5E6F]">
                          {current.title}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="px-2 pt-5 pb-3 text-center">
                    <div className="font-wedding-heading flex items-center justify-center gap-2 text-xs tracking-[0.22em] uppercase opacity-65">
                      <span>{current.milestoneDate}</span>
                      <span aria-hidden="true">·</span>
                      <span>{current.title}</span>
                    </div>
                    <p
                      className="font-wedding-body mt-2.5 text-base leading-relaxed sm:text-lg"
                      style={{ color: typography.textColor }}
                    >
                      {current.caption}
                    </p>
                  </div>
                </motion.article>
              </AnimatePresence>
            </div>

            <div className="mt-7 flex items-center justify-between gap-4 px-2">
              <button
                type="button"
                onClick={goPrev}
                aria-label={ui.prevChapterAria}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#D8CBB8] bg-[#FCF9F4] text-[#5C4940] transition-colors hover:bg-[#EFE6DA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E6F]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              <div className="text-center">
                <p className="font-wedding-heading text-xs tracking-[0.18em] uppercase tabular-nums opacity-70">
                  {String(safeIndex + 1).padStart(2, '0')} / {String(entries.length).padStart(2, '0')}
                  <span className="mx-2" aria-hidden="true">
                    ·
                  </span>
                  {ui.swipeOrTap}
                </p>
                <div className="mt-2.5 flex items-center justify-center gap-1.5">
                  {entries.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setDirection(idx > safeIndex ? 1 : -1);
                        setActiveIndex(idx);
                      }}
                      aria-label={`${idx + 1}: ${item.title}`}
                      className="h-1.5 rounded-full transition-all duration-300"
                      style={{
                        width: idx === safeIndex ? 22 : 6,
                        backgroundColor:
                          idx === safeIndex ? theme.primaryColor : '#D6C7B5',
                      }}
                    />
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={goNext}
                aria-label={ui.nextChapterAria}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#D8CBB8] bg-[#FCF9F4] text-[#5C4940] transition-colors hover:bg-[#EFE6DA] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5E6F]"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2">
            {entries.map((entry, idx) => (
              <motion.article
                key={entry.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.6, delay: idx * 0.08 }}
                className="overflow-hidden rounded-[22px] border border-[#E4D8C9] bg-[#FCF9F4] p-3.5 shadow-[0_10px_28px_rgba(92,70,56,0.08)]"
              >
                <div className="aspect-[4/3] w-full overflow-hidden rounded-[16px] bg-[#EFE7DB]">
                  {entry.imageUrl ? (
                    <img
                      src={entry.imageUrl}
                      alt={entry.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#EFE6F3] to-[#F5E8DC]" />
                  )}
                </div>
                <div className="px-2 pt-4 pb-2">
                  <div className="font-wedding-heading flex items-center gap-2 text-xs tracking-[0.2em] uppercase opacity-65">
                    <span>{entry.milestoneDate}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.title}</span>
                  </div>
                  <p className="font-wedding-body mt-2 text-sm leading-relaxed opacity-85 sm:text-base">
                    {entry.caption}
                  </p>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
