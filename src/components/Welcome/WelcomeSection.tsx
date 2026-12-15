import { motion, useScroll, useTransform } from 'motion/react';
import { ChevronDown } from 'lucide-react';
import { useRef } from 'react';
import { UI_TRANSLATIONS } from '../../data/i18n.ts';
import type { Language, WeddingContent } from '../../types/wedding.ts';
import { SacredEmblem } from './SacredEmblem.tsx';

interface WelcomeSectionProps {
  content: WeddingContent;
  language: Language;
  mode: 'hero' | 'couple';
  showScrollCue?: boolean;
}

function WelcomeHeroBlock({
  content,
  language,
}: {
  content: WeddingContent;
  language: Language;
}) {
  const { couple, theme, animations } = content;
  const sectionRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const butterflyY = useTransform(
    scrollYProgress,
    [0, 1],
    animations.enableParallax ? [0, -48] : [0, 0],
  );
  const butterflyScale = useTransform(
    scrollYProgress,
    [0, 1],
    animations.enableParallax ? [1, 1.07] : [1, 1],
  );

  return (
    <section
      ref={sectionRef}
      id="welcome"
      className="relative overflow-hidden px-6 pt-16 pb-12 sm:pt-24 sm:pb-16"
    >
      {/* Delicate corner botanical watermarks */}
      <svg
        viewBox="0 0 240 240"
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 h-44 w-44 opacity-[0.14] sm:h-64 sm:w-64"
        fill="none"
        stroke={theme.primaryColor}
        strokeWidth="1"
      >
        <path d="M0 0 C50 45, 95 75, 165 95" />
        <path d="M22 0 C45 65, 55 120, 42 185" />
        <circle cx="88" cy="64" r="14" />
        <circle cx="132" cy="84" r="10" />
        <circle cx="46" cy="118" r="12" />
      </svg>
      <svg
        viewBox="0 0 240 240"
        aria-hidden="true"
        className="pointer-events-none absolute top-0 right-0 h-44 w-44 -scale-x-100 opacity-[0.14] sm:h-64 sm:w-64"
        fill="none"
        stroke={theme.primaryColor}
        strokeWidth="1"
      >
        <path d="M0 0 C50 45, 95 75, 165 95" />
        <path d="M22 0 C45 65, 55 120, 42 185" />
        <circle cx="88" cy="64" r="14" />
        <circle cx="132" cy="84" r="10" />
        <circle cx="46" cy="118" r="12" />
      </svg>

      <div className="relative z-20 mx-auto max-w-3xl text-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center"
        >
          {couple.coupleInitials && (
            <span
              className={`font-wedding-script ${language === 'ta' ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl'}`}
              style={{ color: '#9D836E' }}
            >
              {couple.coupleInitials}
            </span>
          )}
          {couple.envelopeSubtitle && (
            <p
              className="font-wedding-heading mt-1.5 text-[11px] tracking-[0.34em] uppercase"
              style={{ color: '#A38C78' }}
            >
              {couple.envelopeSubtitle}
            </p>
          )}

          {couple.heroButterflyImage && (
            <motion.div
              style={{ y: butterflyY, scale: butterflyScale }}
              className="animate-gentle-float relative my-6 h-48 w-48 sm:my-8 sm:h-60 sm:w-60"
            >
              <img
                src={couple.heroButterflyImage}
                alt={couple.envelopeSubtitle || couple.welcomeHeading}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain mix-blend-multiply drop-shadow-[0_18px_24px_rgba(92,70,52,0.16)]"
              />
            </motion.div>
          )}

          {couple.welcomeEyebrow && (
            <p
              className="font-wedding-heading text-xs tracking-[0.28em]"
              style={{ color: '#8E755B' }}
            >
              {couple.welcomeEyebrow}
            </p>
          )}
          {couple.welcomeHeading && (
            <h1
              className={`font-wedding-heading mt-2 text-balance ${
                language === 'ta'
                  ? 'text-2xl sm:text-4xl'
                  : 'text-3xl tracking-[0.16em] sm:text-5xl'
              }`}
              style={{
                color: '#A38452',
                fontWeight: content.typography.headingWeight,
              }}
            >
              {couple.welcomeHeading}
            </h1>
          )}
        </motion.div>
      </div>
    </section>
  );
}

export function WelcomeSection({
  content,
  language,
  mode,
  showScrollCue = true,
}: WelcomeSectionProps) {
  const { couple, theme } = content;

  if (mode === 'hero') {
    const hasHeroContent = Boolean(
      couple.coupleInitials.trim() ||
        couple.envelopeSubtitle.trim() ||
        couple.heroButterflyImage.trim() ||
        couple.welcomeEyebrow.trim() ||
        couple.welcomeHeading.trim(),
    );
    if (!hasHeroContent) return null;
    return <WelcomeHeroBlock content={content} language={language} />;
  }

  const ui = UI_TRANSLATIONS[language];
  const hasCoupleContent = Boolean(
    couple.sacredEmblem !== 'none' ||
      couple.sacredTitle.trim() ||
      couple.sacredVerse.trim() ||
      couple.invitationLead.trim() ||
      couple.groomName.trim() ||
      couple.brideName.trim(),
  );
  if (!hasCoupleContent) return null;

  // mode === 'couple': Sacred Blessing & Couple Introduction
  return (
    <section
      id="couple-introduction"
      className="relative overflow-hidden px-6 py-12 sm:py-16"
    >
      <div className="relative z-20 mx-auto max-w-3xl text-center">
        {/* Fine gold ornamental hairline */}
        <div
          className="mx-auto mb-10 flex items-center justify-center gap-3 sm:mb-12"
          aria-hidden="true"
        >
          <span className="h-px w-16 bg-gradient-to-r from-transparent to-[#C9B396]" />
          <span className="h-1.5 w-1.5 rotate-45 bg-[#C4A576]" />
          <span className="h-px w-16 bg-gradient-to-l from-transparent to-[#C9B396]" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-2xl"
        >
          <SacredEmblem
            style={couple.sacredEmblem}
            color="#5C4A3E"
            initials={couple.coupleInitials}
            size="lg"
          />

          {couple.sacredTitle && (
            <h2
              className="font-wedding-heading mt-4 text-xl font-medium tracking-wide sm:text-2xl"
              style={{ color: content.typography.textColor }}
            >
              {couple.sacredTitle}
            </h2>
          )}

          {couple.sacredVerse && (
            <p className="font-wedding-body mx-auto mt-3 max-w-lg text-sm leading-relaxed italic opacity-80 sm:text-base">
              &ldquo;{couple.sacredVerse}&rdquo;
            </p>
          )}
          {couple.sacredAttribution && (
            <p className="font-wedding-heading mt-1.5 text-xs tracking-[0.22em] uppercase opacity-65">
              — {couple.sacredAttribution} —
            </p>
          )}

          {couple.invitationLead && (
            <p className="font-wedding-body mx-auto mt-10 max-w-xl text-sm leading-relaxed opacity-85 sm:text-base">
              {couple.invitationLead}
            </p>
          )}

          {/* Side-by-Side Groom & Bride Lockup */}
          {(couple.groomName || couple.brideName) && (
            <div className="mt-10 grid grid-cols-1 items-center gap-6 sm:grid-cols-[1fr_auto_1fr] sm:gap-4">
              <motion.div
                initial={{ opacity: 0, x: -16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: 0.1 }}
                className="text-center"
              >
                {couple.groomName && (
                  <h3
                    className={`font-wedding-script leading-tight ${
                      language === 'ta' ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'
                    }`}
                    style={{ color: theme.primaryColor }}
                  >
                    {couple.groomName}
                  </h3>
                )}
                {couple.groomParents && (
                  <p className="font-wedding-body mt-2.5 text-xs leading-relaxed opacity-75 sm:text-sm">
                    {couple.groomParents}
                  </p>
                )}
              </motion.div>

              <div className="flex items-center justify-center py-1">
                {couple.groomName && couple.brideName && (
                  <span
                    className={`font-wedding-script ${language === 'ta' ? 'text-xl sm:text-2xl' : 'text-4xl sm:text-5xl'}`}
                    style={{ color: '#B89B72' }}
                    aria-hidden="true"
                  >
                    {ui.andConnector}
                  </span>
                )}
              </div>

              <motion.div
                initial={{ opacity: 0, x: 16 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.7, delay: 0.18 }}
                className="text-center"
              >
                {couple.brideName && (
                  <h3
                    className={`font-wedding-script leading-tight ${
                      language === 'ta' ? 'text-3xl sm:text-4xl' : 'text-5xl sm:text-6xl'
                    }`}
                    style={{ color: theme.primaryColor }}
                  >
                    {couple.brideName}
                  </h3>
                )}
                {couple.brideParents && (
                  <p className="font-wedding-body mt-2.5 text-xs leading-relaxed opacity-75 sm:text-sm">
                    {couple.brideParents}
                  </p>
                )}
              </motion.div>
            </div>
          )}

          {showScrollCue && (
            <a
              href="#save-the-date"
              className="font-wedding-heading mt-14 hidden flex-col items-center gap-2 text-[11px] tracking-[0.3em] uppercase opacity-65 transition-opacity hover:opacity-100 md:inline-flex"
            >
              <span>{ui.scrollToReveal}</span>
              <ChevronDown className="h-4 w-4 animate-bounce" />
            </a>
          )}
        </motion.div>
      </div>
    </section>
  );
}
