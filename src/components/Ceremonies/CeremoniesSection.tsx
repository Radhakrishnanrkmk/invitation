import { motion } from 'motion/react';
import { MapPin } from 'lucide-react';
import { UI_TRANSLATIONS } from '../../data/i18n.ts';
import type { Language, WeddingContent, WeddingEvent } from '../../types/wedding.ts';

interface CeremoniesSectionProps {
  content: WeddingContent;
  language: Language;
  filter: 'all' | 'wedding' | 'reception';
  showHeader?: boolean;
  showEventDetails?: boolean;
  showVenueLocation?: boolean;
}

function StarryReceptionDoves() {
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return null;

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-[26%] bottom-[38%] z-20 overflow-hidden"
      aria-hidden="true"
    >
      <motion.svg
        viewBox="0 0 64 42"
        className="absolute top-[34%] left-[14%] h-10 w-14 opacity-90 drop-shadow-[0_0_10px_rgba(255,255,255,0.65)]"
        animate={{
          x: [0, 32, 12, 0],
          y: [0, -14, -4, 0],
          rotate: [-4, 6, -2, -4],
        }}
        transition={{ duration: 7.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path
          d="M6 28 C16 24, 24 14, 34 6 C36 16, 44 18, 56 16 C48 22, 42 27, 32 30 C24 33, 14 34, 6 28 Z"
          fill="#FFFFFF"
        />
        <path
          d="M28 22 C24 12, 14 8, 8 10 C15 16, 18 22, 26 26 Z"
          fill="rgba(244,240,255,0.88)"
        />
      </motion.svg>

      <motion.svg
        viewBox="0 0 64 42"
        className="absolute top-[22%] right-[12%] h-9 w-12 -scale-x-100 opacity-85 drop-shadow-[0_0_10px_rgba(255,255,255,0.65)]"
        animate={{
          x: [0, -28, -10, 0],
          y: [0, -12, -3, 0],
          rotate: [4, -5, 2, 4],
        }}
        transition={{ duration: 8.6, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
      >
        <path
          d="M6 28 C16 24, 24 14, 34 6 C36 16, 44 18, 56 16 C48 22, 42 27, 32 30 C24 33, 14 34, 6 28 Z"
          fill="#FFFFFF"
        />
        <path
          d="M28 22 C24 12, 14 8, 8 10 C15 16, 18 22, 26 26 Z"
          fill="rgba(244,240,255,0.88)"
        />
      </motion.svg>
    </div>
  );
}

function classifyEvent(ev: WeddingEvent, idx: number): 'wedding' | 'reception' {
  if (ev.kind === 'reception') return 'reception';
  if (ev.kind === 'wedding') return 'wedding';
  const hay = `${ev.id} ${ev.title} ${ev.overlayTitle}`.toLowerCase();
  if (hay.includes('reception') || hay.includes('வரவேற்பு') || ev.atmosphere === 'starry_night') {
    return 'reception';
  }
  return idx === 1 ? 'reception' : 'wedding';
}

function EventShowcaseCard({
  event,
  content,
  language,
  index,
  showEventDetails,
  showVenueLocation,
}: {
  event: WeddingEvent;
  content: WeddingContent;
  language: Language;
  index: number;
  showEventDetails: boolean;
  showVenueLocation: boolean;
}) {
  const { theme, animations, typography } = content;
  const ui = UI_TRANSLATIONS[language];
  const isStarry = event.atmosphere === 'starry_night';

  const buttonRadius =
    theme.buttonStyle === 'editorial'
      ? 'rounded-md'
      : theme.buttonStyle === 'rounded'
        ? 'rounded-xl'
        : 'rounded-full';

  const safeMapHref =
    event.mapUrl && (event.mapUrl.startsWith('https://') || event.mapUrl.startsWith('http://'))
      ? event.mapUrl
      : '';

  return (
    <motion.article
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-70px' }}
      transition={{ duration: 0.85, delay: index * 0.1, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col"
    >
      <div className="mb-6 text-center">
        <p className="font-wedding-heading text-[11px] tracking-[0.32em] uppercase opacity-65">
          {event.dayLabel}
        </p>
        <h3
          className={`font-wedding-script mt-1 ${language === 'ta' ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'}`}
          style={{ color: theme.primaryColor }}
        >
          {event.title}
        </h3>
      </div>

      <div className="flex flex-1 flex-col overflow-hidden rounded-[26px] border border-[#E4D8C9] bg-[#FCF9F4] shadow-[0_20px_48px_rgba(86,62,52,0.1)]">
        <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#1D2436]">
          {event.imageUrl ? (
            <img
              src={event.imageUrl}
              alt={event.title}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition-transform duration-1000 hover:scale-[1.03]"
            />
          ) : (
            <div
              className="h-full w-full"
              style={{
                background: isStarry
                  ? 'linear-gradient(180deg, #101A33 0%, #243354 100%)'
                  : 'linear-gradient(180deg, #D5E4F0 0%, #F2DEC8 100%)',
              }}
            />
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: isStarry
                ? 'linear-gradient(180deg, rgba(10,16,32,0.58) 0%, rgba(10,16,32,0.34) 44%, rgba(10,16,32,0.1) 75%, rgba(10,16,32,0.45) 100%)'
                : 'linear-gradient(180deg, rgba(24,30,42,0.42) 0%, rgba(24,30,42,0.22) 42%, rgba(24,30,42,0.04) 74%, rgba(24,30,42,0.36) 100%)',
            }}
          />

          {isStarry && animations.enableReceptionDoves && <StarryReceptionDoves />}

          <div className="absolute inset-x-0 top-[14%] z-20 px-6 text-center text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]">
            <p className="font-wedding-heading text-2xl font-medium tracking-wide sm:text-4xl">
              {event.overlayTitle || event.title}
            </p>
            <div className="font-wedding-heading mt-3 inline-flex items-center gap-3 text-sm tracking-[0.14em] sm:text-base">
              <span>{event.dayOfWeek}</span>
              <span className="h-5 w-px bg-white/60" aria-hidden="true" />
              <span className="text-2xl font-semibold tabular-nums sm:text-3xl">
                {event.dayNumber}
              </span>
              <span className="h-5 w-px bg-white/60" aria-hidden="true" />
              <span>{event.monthYear}</span>
            </div>
            <p className="font-wedding-heading mt-2 text-xs tracking-[0.2em] uppercase opacity-95">
              {event.timeRange}
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between px-6 py-8 text-center sm:px-8">
          <div>
            <p className="font-wedding-heading text-[11px] tracking-[0.26em] uppercase opacity-65">
              {event.dateDisplay}
            </p>
            <h4
              className={`font-wedding-script mt-1.5 ${language === 'ta' ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl'}`}
              style={{ color: theme.primaryColor }}
            >
              {event.title}
            </h4>
            <p
              className="font-wedding-heading mt-2 text-xs font-medium tracking-[0.24em] uppercase"
              style={{ color: typography.textColor }}
            >
              {event.timeHeadline}
            </p>

            {showVenueLocation && (
              <>
                <div className="mt-5 space-y-1">
                  <p
                    className="font-wedding-heading text-base font-medium sm:text-lg"
                    style={{ color: typography.textColor }}
                  >
                    {event.venueName}
                  </p>
                  {event.venueAddress && (
                    <p className="font-wedding-body text-sm opacity-75">{event.venueAddress}</p>
                  )}
                </div>

                {safeMapHref && (
                  <div className="mt-6">
                    <a
                      href={safeMapHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`font-admin-ui inline-flex min-h-[44px] items-center justify-center gap-2 px-7 py-2.5 text-xs font-semibold tracking-[0.18em] text-white uppercase shadow-[0_8px_20px_rgba(156,65,70,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 whitespace-nowrap ${buttonRadius}`}
                      style={{ backgroundColor: theme.accentColor }}
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      {ui.viewOnMap}
                    </a>
                  </div>
                )}
              </>
            )}

            {showEventDetails && event.description && (
              <p className="font-wedding-body mx-auto mt-5 max-w-sm text-xs leading-relaxed opacity-75 sm:text-sm">
                {event.description}
              </p>
            )}
          </div>

          {showEventDetails && event.schedule.length > 0 && (
            <div className="mt-8 border-t border-[#E6DACB] pt-4 text-left">
              <dl className="divide-y divide-[#EDE3D6]">
                {event.schedule.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-4 py-3 text-xs sm:text-sm"
                  >
                    <dt className="font-wedding-heading tracking-wider tabular-nums opacity-70">
                      {row.time}
                    </dt>
                    <dd
                      className="font-wedding-heading text-right font-medium tracking-wide"
                      style={{ color: typography.textColor }}
                    >
                      {row.label}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>
    </motion.article>
  );
}

export function CeremoniesSection({
  content,
  language,
  filter,
  showHeader = true,
  showEventDetails = true,
  showVenueLocation = true,
}: CeremoniesSectionProps) {
  const { ceremonies, theme } = content;
  const allSorted = [...ceremonies.events].sort((a, b) => a.sortOrder - b.sortOrder);

  const visibleEvents = allSorted.filter((ev, idx) => {
    if (filter === 'all') return true;
    return classifyEvent(ev, idx) === filter;
  });

  if (visibleEvents.length === 0) return null;

  return (
    <section
      id={filter === 'reception' ? 'reception' : 'ceremonies'}
      className="relative px-6 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-5xl">
        {showHeader && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="mb-14 text-center"
          >
            <p className="font-wedding-heading text-xs tracking-[0.32em] uppercase opacity-65">
              {ceremonies.kicker}
            </p>
            <h2
              className={`font-wedding-script mt-2 ${language === 'ta' ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'}`}
              style={{ color: theme.primaryColor }}
            >
              {ceremonies.heading}
            </h2>
          </motion.div>
        )}

        <div
          className={`grid grid-cols-1 gap-14 ${
            visibleEvents.length >= 2 ? 'lg:grid-cols-2 lg:gap-10' : 'mx-auto max-w-lg'
          }`}
        >
          {visibleEvents.map((event, idx) => (
            <EventShowcaseCard
              key={event.id}
              event={event}
              content={content}
              language={language}
              index={idx}
              showEventDetails={showEventDetails}
              showVenueLocation={showVenueLocation}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
