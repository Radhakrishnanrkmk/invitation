import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion } from 'motion/react';
import { UI_TRANSLATIONS } from '../../data/i18n.ts';
import type { Language, WeddingContent } from '../../types/wedding.ts';
import { LanguageSwitcher } from '../LanguageSwitcher.tsx';
import { WaxSeal } from './WaxSeal.tsx';

interface EnvelopeOpeningProps {
  content: WeddingContent;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onOpened: () => void;
  onUserInteraction?: () => void;
}

/**
 * Embossed botanical vine pattern rendered as crisp vector relief onto the lavender-pink flaps,
 * recreating the tactile letterpress floral envelope from frames 00:02–00:07 of the reference video.
 */
function EmbossedFloralArtwork({ side }: { side: 'left' | 'right' | 'top' | 'bottom' }) {
  const mirror = side === 'right' ? 'scale(-1, 1) translate(-400, 0)' : undefined;
  return (
    <svg
      viewBox="0 0 400 700"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
      aria-hidden="true"
    >
      <defs>
        <filter id={`emboss-${side}`} x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="-1.4" dy="-1.4" stdDeviation="0.9" floodColor="#FFFFFF" floodOpacity="0.82" />
          <feDropShadow dx="1.8" dy="2.2" stdDeviation="1.4" floodColor="#8F6998" floodOpacity="0.32" />
        </filter>
      </defs>
      <g transform={mirror} filter={`url(#emboss-${side})`} fill="rgba(246,236,249,0.55)" stroke="rgba(181,148,191,0.48)" strokeWidth="1.25">
        {/* Graceful botanical stem curving down the flap */}
        <path
          d="M28 40 C 86 125, 118 220, 62 340 C 20 430, 88 530, 142 645"
          fill="none"
          strokeWidth="2.1"
        />
        {/* Upper blossom */}
        <g transform="translate(88 148) rotate(-14)">
          <ellipse cx="0" cy="-22" rx="11" ry="20" />
          <ellipse cx="20" cy="-7" rx="11" ry="20" transform="rotate(72 20 -7)" />
          <ellipse cx="13" cy="18" rx="11" ry="20" transform="rotate(144 13 18)" />
          <ellipse cx="-13" cy="18" rx="11" ry="20" transform="rotate(216 -13 18)" />
          <ellipse cx="-20" cy="-7" rx="11" ry="20" transform="rotate(288 -20 -7)" />
          <circle cx="0" cy="0" r="8" fill="rgba(232,213,236,0.9)" />
        </g>
        {/* Mid-flap leaves & buds */}
        <path d="M84 246 C 122 222, 152 240, 134 268 C 114 274, 96 266, 84 246 Z" />
        <path d="M74 286 C 36 270, 14 298, 36 322 C 54 322, 66 306, 74 286 Z" />
        <path d="M54 388 C 96 368, 130 392, 108 424 C 84 426, 66 410, 54 388 Z" />
        {/* Lower grand flower cluster */}
        <g transform="translate(102 496) rotate(18)">
          <ellipse cx="0" cy="-26" rx="13" ry="23" />
          <ellipse cx="24" cy="-8" rx="13" ry="23" transform="rotate(72 24 -8)" />
          <ellipse cx="15" cy="21" rx="13" ry="23" transform="rotate(144 15 21)" />
          <ellipse cx="-15" cy="21" rx="13" ry="23" transform="rotate(216 -15 21)" />
          <ellipse cx="-24" cy="-8" rx="13" ry="23" transform="rotate(288 -24 -8)" />
          <circle cx="0" cy="0" r="9" fill="rgba(232,213,236,0.9)" />
        </g>
        {/* Delicate trailing sprig */}
        <path d="M126 575 C 166 560, 186 584, 162 608 C 144 606, 134 592, 126 575 Z" />
        <path d="M36 92 C 74 72, 102 88, 86 112 C 66 114, 48 106, 36 92 Z" />
      </g>
    </svg>
  );
}

export function EnvelopeOpening({
  content,
  language,
  onLanguageChange,
  onOpened,
  onUserInteraction,
}: EnvelopeOpeningProps) {
  const ui = UI_TRANSLATIONS[language];
  const [phase, setPhase] = useState<'sealed' | 'opening' | 'revealed'>('sealed');
  const stageRef = useRef<HTMLDivElement | null>(null);
  const leftFlapRef = useRef<HTMLDivElement | null>(null);
  const rightFlapRef = useRef<HTMLDivElement | null>(null);
  const topFlapRef = useRef<HTMLDivElement | null>(null);
  const bottomFlapRef = useRef<HTMLDivElement | null>(null);
  const sealGroupRef = useRef<HTMLDivElement | null>(null);
  const promptRef = useRef<HTMLParagraphElement | null>(null);
  const revealCardRef = useRef<HTMLDivElement | null>(null);
  const butterflyRef = useRef<HTMLDivElement | null>(null);
  const inviteTextRef = useRef<HTMLDivElement | null>(null);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const handleOpen = () => {
    if (phase !== 'sealed') return;
    setPhase('opening');
    onUserInteraction?.();

    if (reducedMotion) {
      setPhase('revealed');
      window.setTimeout(onOpened, 900);
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        setPhase('revealed');
        window.setTimeout(() => {
          onOpened();
        }, 1250);
      },
    });

    // 1. Tactile wax seal press + fade prompt
    tl.to(promptRef.current, { opacity: 0, y: 10, duration: 0.3, ease: 'power2.out' }, 0);
    tl.to(sealGroupRef.current, { scale: 0.92, duration: 0.18, ease: 'power2.in' }, 0);
    tl.to(sealGroupRef.current, { scale: 1.04, duration: 0.22, ease: 'back.out(2)' }, 0.18);

    // 2. Swing left flap (carrying the wax seal!) and right flap open in 3D perspective
    tl.to(
      leftFlapRef.current,
      {
        rotateY: -124,
        xPercent: -24,
        opacity: 0.12,
        duration: 1.35,
        ease: 'power3.inOut',
      },
      0.34,
    );
    tl.to(
      rightFlapRef.current,
      {
        rotateY: 124,
        xPercent: 24,
        opacity: 0.12,
        duration: 1.35,
        ease: 'power3.inOut',
      },
      0.34,
    );
    tl.to(
      topFlapRef.current,
      {
        rotateX: 112,
        yPercent: -22,
        opacity: 0,
        duration: 1.15,
        ease: 'power3.inOut',
      },
      0.42,
    );
    tl.to(
      bottomFlapRef.current,
      {
        rotateX: -95,
        yPercent: 24,
        opacity: 0,
        duration: 1.15,
        ease: 'power3.inOut',
      },
      0.45,
    );

    // 3. Reveal warm ivory card underneath + flutter the ivory-gold butterfly into center stage
    tl.fromTo(
      revealCardRef.current,
      { opacity: 0.35, scale: 0.96 },
      { opacity: 1, scale: 1, duration: 0.9, ease: 'power2.out' },
      0.55,
    );
    tl.fromTo(
      butterflyRef.current,
      { opacity: 0, scale: 0.38, y: 42, rotateZ: -12 },
      { opacity: 1, scale: 1, y: 0, rotateZ: 0, duration: 1.1, ease: 'power3.out' },
      0.82,
    );
    tl.fromTo(
      inviteTextRef.current,
      { opacity: 0, y: 20, letterSpacing: '0.32em' },
      { opacity: 1, y: 0, letterSpacing: '0.2em', duration: 0.95, ease: 'power2.out' },
      1.05,
    );
  };

  useEffect(() => {
    return () => {
      gsap.killTweensOf([
        leftFlapRef.current,
        rightFlapRef.current,
        topFlapRef.current,
        bottomFlapRef.current,
        sealGroupRef.current,
        revealCardRef.current,
        butterflyRef.current,
        inviteTextRef.current,
      ]);
    };
  }, []);

  const { couple, theme } = content;

  return (
    <motion.div
      ref={stageRef}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.03 }}
      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      className="perspective-stage fixed inset-0 z-50 flex items-center justify-center overflow-hidden select-none"
      style={{
        background: `linear-gradient(155deg, ${theme.envelopePrimary} 0%, ${theme.envelopeSecondary} 100%)`,
      }}
    >
      {/* Underlying warm ivory invitation reveal card (visible as flaps swing open) */}
      <div
        ref={revealCardRef}
        className="parchment-surface absolute inset-0 flex flex-col items-center justify-center px-6 text-center opacity-0"
        style={{ backgroundColor: theme.backgroundColor }}
      >
        <div className="mx-auto flex max-w-md flex-col items-center">
          {couple.coupleInitials && (
            <span
              className="font-wedding-script text-4xl sm:text-5xl"
              style={{ color: '#9D836E' }}
            >
              {couple.coupleInitials}
            </span>
          )}
          {couple.envelopeSubtitle && (
            <p
              className="font-wedding-heading mt-1 text-[11px] tracking-[0.34em] uppercase"
              style={{ color: '#A38C78' }}
            >
              {couple.envelopeSubtitle}
            </p>
          )}

          {/* Optional centerpiece illustration */}
          <div ref={butterflyRef} className={couple.heroButterflyImage ? 'relative my-6 h-48 w-48 sm:h-56 sm:w-56' : 'relative my-3'}>
            {couple.heroButterflyImage && (
              <img
                src={couple.heroButterflyImage}
                alt={couple.envelopeSubtitle || couple.welcomeHeading}
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain mix-blend-multiply drop-shadow-[0_18px_22px_rgba(92,70,52,0.16)]"
              />
            )}
          </div>

          <div ref={inviteTextRef} className="mt-2 space-y-2">
            {couple.welcomeEyebrow && (
              <p
                className="font-wedding-heading text-xs tracking-[0.28em]"
                style={{ color: '#8E755B' }}
              >
                {couple.welcomeEyebrow}
              </p>
            )}
            {couple.welcomeHeading && (
              <h2
                className="font-wedding-heading text-3xl font-normal tracking-[0.18em] sm:text-4xl"
                style={{ color: '#A38452' }}
              >
                {couple.welcomeHeading}
              </h2>
            )}
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 3D FOUR-FLAP EMBOSSED LAVENDER-PINK ENVELOPE                        */}
      {/* =================================================================== */}
      <div className="preserve-3d relative h-full w-full max-w-[680px] overflow-hidden sm:h-[92vh] sm:max-h-[860px] sm:rounded-[28px] sm:shadow-[0_32px_90px_rgba(74,44,82,0.34)]">
        {/* Top Diagonal Flap (Monogram Header) */}
        <div
          ref={topFlapRef}
          className="preserve-3d absolute inset-x-0 top-0 z-20 h-[52%] origin-top"
          style={{
            clipPath: 'polygon(0 0, 100% 0, 50% 98%)',
            background: `linear-gradient(180deg, #F0E3F3 0%, ${theme.envelopePrimary} 60%, ${theme.envelopeSecondary} 100%)`,
            boxShadow: 'inset 0 -2px 0 rgba(255,255,255,0.65)',
          }}
        >
          <EmbossedFloralArtwork side="top" />
          <div className="relative z-10 flex flex-col items-center pt-14 text-center sm:pt-16">
            {couple.coupleInitials && (
              <h1
                className="font-wedding-script text-5xl drop-shadow-[0_2px_6px_rgba(125,84,132,0.22)] sm:text-6xl"
                style={{ color: '#FFFFFF' }}
              >
                {couple.coupleInitials}
              </h1>
            )}
            {couple.envelopeSubtitle && (
              <p
                className="font-wedding-heading mt-1.5 text-[11px] font-medium tracking-[0.36em] uppercase sm:text-xs"
                style={{ color: 'rgba(255,255,255,0.92)' }}
              >
                {couple.envelopeSubtitle}
              </p>
            )}
          </div>
        </div>

        {/* Bottom Diagonal Flap */}
        <div
          ref={bottomFlapRef}
          className="preserve-3d absolute inset-x-0 bottom-0 z-10 h-[52%] origin-bottom"
          style={{
            clipPath: 'polygon(50% 2%, 100% 100%, 0 100%)',
            background: `linear-gradient(0deg, #E2CBE6 0%, ${theme.envelopePrimary} 75%, #F2E6F5 100%)`,
          }}
        >
          <EmbossedFloralArtwork side="bottom" />
        </div>

        {/* Left Gate Flap (carries the 3D wax seal outward when opening, just like 00:05!) */}
        <div
          ref={leftFlapRef}
          className="preserve-3d envelope-crease-shadow absolute inset-y-0 left-0 z-30 w-[56%] origin-left"
          style={{
            clipPath: 'polygon(0 0, 96% 50%, 0 100%)',
            background: `linear-gradient(115deg, #F3E8F6 0%, ${theme.envelopePrimary} 52%, ${theme.envelopeSecondary} 100%)`,
          }}
        >
          <EmbossedFloralArtwork side="left" />
          {/* Crisp diagonal paper seam highlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to right, transparent 86%, rgba(114, 74, 120, 0.14) 100%)',
            }}
          />
        </div>

        {/* Right Gate Flap */}
        <div
          ref={rightFlapRef}
          className="preserve-3d envelope-crease-shadow absolute inset-y-0 right-0 z-30 w-[56%] origin-right"
          style={{
            clipPath: 'polygon(100% 0, 4% 50%, 100% 100%)',
            background: `linear-gradient(245deg, #F3E8F6 0%, ${theme.envelopePrimary} 52%, ${theme.envelopeSecondary} 100%)`,
          }}
        >
          <EmbossedFloralArtwork side="right" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(to left, transparent 86%, rgba(114, 74, 120, 0.14) 100%)',
            }}
          />
        </div>

        {/* Crisp subtle diagonal crease lines */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className={`pointer-events-none absolute inset-0 z-30 h-full w-full transition-opacity duration-500 ${
            phase === 'sealed' ? 'opacity-45' : 'opacity-0'
          }`}
          aria-hidden="true"
        >
          <line x1="0" y1="0" x2="50" y2="50" stroke="#A67DAE" strokeWidth="0.35" />
          <line x1="100" y1="0" x2="50" y2="50" stroke="#A67DAE" strokeWidth="0.35" />
          <line x1="0" y1="100" x2="50" y2="50" stroke="#A67DAE" strokeWidth="0.35" />
          <line x1="100" y1="100" x2="50" y2="50" stroke="#A67DAE" strokeWidth="0.35" />
        </svg>

        {/* Center 3D Wax Seal + Tap Prompt */}
        <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center">
          <div
            ref={sealGroupRef}
            className={`pointer-events-auto transition-all duration-700 ${
              phase === 'opening' ? '-translate-x-28 -rotate-12 opacity-0' : ''
            }`}
          >
            <WaxSeal
              initials={couple.coupleInitials}
              waxColor={theme.waxSealColor}
              isOpening={phase !== 'sealed'}
              onClick={handleOpen}
            />
          </div>

          <p
            ref={promptRef}
            className="font-wedding-heading mt-6 text-xs font-medium tracking-[0.28em] text-white/95 uppercase drop-shadow-[0_1px_4px_rgba(92,55,98,0.35)]"
          >
            {couple.envelopePrompt}
          </p>
        </div>

        {/* Elegant Language Switcher on Opening Envelope */}
        {phase === 'sealed' && (
          <div className="absolute top-4 right-4 z-40 sm:top-5 sm:right-5">
            <LanguageSwitcher
              language={language}
              onChange={onLanguageChange}
              variant="envelope"
              accentColor={theme.primaryColor}
            />
          </div>
        )}

        {/* Discreet skip button for accessibility & fast repeat viewing */}
        {phase === 'sealed' && (
          <button
            type="button"
            onClick={handleOpen}
            className="font-admin-ui absolute right-5 bottom-5 z-40 rounded-full bg-white/35 px-4 py-2 text-xs font-medium tracking-wider text-purple-950/85 transition-colors hover:bg-white/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-white whitespace-nowrap"
          >
            {ui.openInvitation}
          </button>
        )}
      </div>
    </motion.div>
  );
}
