import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Music2, VolumeX } from 'lucide-react';
import { EnvelopeOpening } from '../components/Envelope/EnvelopeOpening.tsx';
import { FloatingButterflies } from '../components/Butterfly/FloatingButterflies.tsx';
import { ThreeAmbientCanvas } from '../components/Petals/ThreeAmbientCanvas.tsx';
import { WelcomeSection } from '../components/Welcome/WelcomeSection.tsx';
import { SaveTheDateSection } from '../components/SaveTheDate/SaveTheDateSection.tsx';
import { OurStorySection } from '../components/OurStory/OurStorySection.tsx';
import { CeremoniesSection } from '../components/Ceremonies/CeremoniesSection.tsx';
import { PhotoGallerySection } from '../components/Gallery/PhotoGallerySection.tsx';
import { ClosingSection } from '../components/Footer/ClosingSection.tsx';
import { LanguageSwitcher } from '../components/LanguageSwitcher.tsx';
import { EmptyInvitationState } from '../components/EmptyInvitationState.tsx';
import {
  getVisibilityMap,
  hasWeddingContent,
  hydrateWeddingContent,
  resolveLocalizedContent,
} from '../data/defaultContent.ts';
import { UI_TRANSLATIONS } from '../data/i18n.ts';
import { musicEngine } from '../services/musicEngine.ts';
import type { Language, ManagedSectionId, WeddingContent } from '../types/wedding.ts';

interface WeddingPageProps {
  content: WeddingContent;
  language?: Language;
  onLanguageChange?: (lang: Language) => void;
  isPreview?: boolean;
  onNavigateAdmin?: () => void;
}

export function WeddingPage({
  content: rawContent,
  language: controlledLanguage,
  onLanguageChange,
  isPreview = false,
  onNavigateAdmin,
}: WeddingPageProps) {
  const [internalLang, setInternalLang] = useState<Language>('ta');
  const language = controlledLanguage ?? internalLang;
  const setLanguage = onLanguageChange ?? setInternalLang;

  const hydrated = useMemo(() => hydrateWeddingContent(rawContent), [rawContent]);
  const hasAnyContent = useMemo(() => hasWeddingContent(hydrated), [hydrated]);
  const content = useMemo(
    () => resolveLocalizedContent(hydrated, language),
    [hydrated, language],
  );
  const visibility = useMemo(() => getVisibilityMap(hydrated), [hydrated]);
  const ui = UI_TRANSLATIONS[language];

  const envelopeAllowed =
    hasAnyContent && visibility.openingEnvelope && content.animations.enableOpeningEnvelope;

  const [envelopeOpen, setEnvelopeOpen] = useState<boolean>(!envelopeAllowed);
  const [musicPlaying, setMusicPlaying] = useState(false);

  useEffect(() => {
    if (!envelopeAllowed) {
      setEnvelopeOpen(true);
    }
  }, [envelopeAllowed]);

  useEffect(() => {
    if (isPreview) return;
    const names = [content.couple.groomName, content.couple.brideName]
      .map((n) => n.trim())
      .filter(Boolean)
      .join(' & ');
    const subtitle = content.couple.envelopeSubtitle.trim();
    if (names && subtitle) {
      document.title = `${names} — ${subtitle}`;
    } else if (names) {
      document.title = names;
    } else if (subtitle) {
      document.title = subtitle;
    } else {
      document.title = ui.defaultPageTitle;
    }
    document.documentElement.lang = language;
  }, [
    content.couple.groomName,
    content.couple.brideName,
    content.couple.envelopeSubtitle,
    language,
    isPreview,
    ui.defaultPageTitle,
  ]);

  useEffect(() => {
    return () => {
      musicEngine.stop();
    };
  }, []);

  const handleStartMusicFromGesture = useCallback(async () => {
    if (!content.music.enabled || musicEngine.isPlaying()) return;
    const started = await musicEngine.start(content.music);
    setMusicPlaying(started);
  }, [content.music]);

  const handleToggleMusic = useCallback(async () => {
    if (musicPlaying) {
      musicEngine.stop();
      setMusicPlaying(false);
    } else {
      const started = await musicEngine.start(content.music);
      setMusicPlaying(started);
    }
  }, [musicPlaying, content.music]);

  const dynamicStyle = useMemo(
    () =>
      ({
        '--wedding-bg': content.theme.backgroundColor,
        '--wedding-surface': content.theme.surfaceColor,
        '--wedding-text': content.typography.textColor,
        '--wedding-primary': content.theme.primaryColor,
        '--wedding-secondary': content.theme.secondaryColor,
        '--wedding-accent': content.theme.accentColor,
        '--wedding-envelope-primary': content.theme.envelopePrimary,
        '--wedding-envelope-secondary': content.theme.envelopeSecondary,
        '--wedding-wax': content.theme.waxSealColor,
        '--font-heading': `'${content.typography.headingFont}', Georgia, serif`,
        '--font-body': `'${content.typography.bodyFont}', Georgia, serif`,
        '--font-script': `'${content.typography.scriptFont}', cursive`,
        fontSize: `${content.typography.baseFontSize}px`,
        backgroundColor: content.theme.backgroundColor,
        color: content.typography.textColor,
      }) as React.CSSProperties,
    [content.theme, content.typography],
  );

  // Build ordered render blocks from Section Visibility Manager, grouping adjacent Wedding + Reception cleanly
  const orderedBlocks = useMemo(() => {
    const items = [...(hydrated.sectionVisibility ?? [])]
      .filter((item) => item.kind === 'section' && item.enabled)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const blocks: Array<
      | { type: 'single'; id: ManagedSectionId }
      | { type: 'ceremoniesPair' }
    > = [];

    for (let i = 0; i < items.length; i++) {
      const curr = items[i];
      const next = items[i + 1];
      if (
        (curr.id === 'weddingCeremony' && next?.id === 'reception') ||
        (curr.id === 'reception' && next?.id === 'weddingCeremony')
      ) {
        blocks.push({ type: 'ceremoniesPair' });
        i += 1;
      } else {
        blocks.push({ type: 'single', id: curr.id });
      }
    }
    return blocks;
  }, [hydrated.sectionVisibility]);

  let ceremoniesHeaderRendered = false;

  const renderBlock = (
    block: { type: 'single'; id: ManagedSectionId } | { type: 'ceremoniesPair' },
  ) => {
    if (block.type === 'ceremoniesPair') {
      const showHeader = !ceremoniesHeaderRendered;
      ceremoniesHeaderRendered = true;
      return (
        <CeremoniesSection
          key="ceremonies-pair"
          content={content}
          language={language}
          filter="all"
          showHeader={showHeader}
          showEventDetails={visibility.eventDetails}
          showVenueLocation={visibility.venueLocation}
        />
      );
    }

    switch (block.id) {
      case 'welcome':
        return (
          <WelcomeSection
            key="welcome"
            content={content}
            language={language}
            mode="hero"
          />
        );
      case 'coupleIntroduction':
        return (
          <WelcomeSection
            key="coupleIntroduction"
            content={content}
            language={language}
            mode="couple"
            showScrollCue={visibility.saveTheDate}
          />
        );
      case 'saveTheDate':
        return (
          <SaveTheDateSection
            key="saveTheDate"
            content={content}
            language={language}
            mode="date"
          />
        );
      case 'countdown':
        return (
          <SaveTheDateSection
            key="countdown"
            content={content}
            language={language}
            mode="countdown"
          />
        );
      case 'ourStory':
        return (
          <OurStorySection key="ourStory" content={content} language={language} />
        );
      case 'weddingCeremony': {
        const showHeader = !ceremoniesHeaderRendered;
        ceremoniesHeaderRendered = true;
        return (
          <CeremoniesSection
            key="weddingCeremony"
            content={content}
            language={language}
            filter="wedding"
            showHeader={showHeader}
            showEventDetails={visibility.eventDetails}
            showVenueLocation={visibility.venueLocation}
          />
        );
      }
      case 'reception': {
        const showHeader = !ceremoniesHeaderRendered;
        ceremoniesHeaderRendered = true;
        return (
          <CeremoniesSection
            key="reception"
            content={content}
            language={language}
            filter="reception"
            showHeader={showHeader}
            showEventDetails={visibility.eventDetails}
            showVenueLocation={visibility.venueLocation}
          />
        );
      }
      case 'photoGallery':
        return (
          <PhotoGallerySection
            key="photoGallery"
            content={content}
            language={language}
          />
        );
      case 'closing':
        return (
          <ClosingSection
            key="closing"
            content={content}
            language={language}
            isPreview={isPreview}
            onReplayEnvelope={
              envelopeAllowed
                ? () => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    setEnvelopeOpen(false);
                  }
                : undefined
            }
            onOpenAdmin={onNavigateAdmin}
          />
        );
      default:
        return null;
    }
  };

  if (!hasAnyContent) {
    return (
      <EmptyInvitationState
        language={language}
        onLanguageChange={setLanguage}
        onNavigateAdmin={onNavigateAdmin}
        isPreview={isPreview}
      />
    );
  }

  return (
    <div
      data-lang={language}
      style={dynamicStyle}
      className="parchment-surface relative min-h-screen w-full overflow-x-clip"
    >
      {/* Opening 3D Embossed Lavender-Pink Envelope Curtain */}
      <AnimatePresence>
        {!envelopeOpen && envelopeAllowed && (
          <EnvelopeOpening
            content={content}
            language={language}
            onLanguageChange={setLanguage}
            onUserInteraction={handleStartMusicFromGesture}
            onOpened={() => setEnvelopeOpen(true)}
          />
        )}
      </AnimatePresence>

      {/* Ambient 3D WebGL Floating Petals + CSS Butterflies */}
      {envelopeOpen && !isPreview && (
        <ThreeAmbientCanvas
          enabled={content.animations.enableThreeEffects}
          intensity={content.animations.intensity}
          accentColor={content.theme.primaryColor}
        />
      )}
      {envelopeOpen && (
        <FloatingButterflies
          enableButterflies={content.animations.enableButterflies}
          enablePetals={content.animations.enableFallingPetals}
          intensity={content.animations.intensity}
          accentColor={content.theme.primaryColor}
        />
      )}

      {/* Desktop Top Navigation Bar (Clean 3-zone contract with bilingual links & Language Switcher) */}
      {envelopeOpen && (
        <header className="sticky top-0 z-30 hidden border-b border-[#E5DACB]/75 bg-[#F7F2EA]/92 md:block">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-8 py-3">
            <a
              href="#welcome"
              className={`font-wedding-script shrink-0 whitespace-nowrap ${
                language === 'ta' ? 'text-xl' : 'text-2xl'
              }`}
              style={{ color: content.theme.primaryColor }}
            >
              {content.couple.coupleInitials}
            </a>

            <nav className="font-wedding-heading flex items-center gap-7 text-xs tracking-[0.2em] uppercase">
              {visibility.saveTheDate && (
                <a
                  href="#save-the-date"
                  className="shrink-0 whitespace-nowrap opacity-75 transition-opacity hover:opacity-100"
                >
                  {ui.navSaveTheDate}
                </a>
              )}
              {visibility.ourStory && (
                <a
                  href="#our-story"
                  className="shrink-0 whitespace-nowrap opacity-75 transition-opacity hover:opacity-100"
                >
                  {ui.navOurStory}
                </a>
              )}
              {(visibility.weddingCeremony || visibility.reception) && (
                <a
                  href={visibility.weddingCeremony ? '#ceremonies' : '#reception'}
                  className="shrink-0 whitespace-nowrap opacity-75 transition-opacity hover:opacity-100"
                >
                  {ui.navCeremonies}
                </a>
              )}
              {visibility.photoGallery && (
                <a
                  href="#gallery"
                  className="shrink-0 whitespace-nowrap opacity-75 transition-opacity hover:opacity-100"
                >
                  {ui.navGallery}
                </a>
              )}
            </nav>

            <div className="flex shrink-0 items-center gap-3">
              <LanguageSwitcher
                language={language}
                onChange={setLanguage}
                variant="header"
                accentColor={content.theme.primaryColor}
              />
              {!isPreview && onNavigateAdmin && (
                <button
                  type="button"
                  onClick={onNavigateAdmin}
                  className="font-admin-ui shrink-0 rounded-full border border-[#D8CBB8] px-4 py-1.5 text-xs font-medium whitespace-nowrap transition-colors hover:bg-[#EFE6DA]"
                >
                  {ui.adminCms}
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Mobile Floating Top-Right Language Switcher (compact, unobtrusive, respects 15% sticky cap) */}
      {envelopeOpen && (
        <div
          className={`${
            isPreview ? 'sticky top-3 z-30 flex justify-end px-3 pt-3' : 'fixed top-3.5 right-3.5 z-40'
          } md:hidden`}
        >
          <LanguageSwitcher
            language={language}
            onChange={setLanguage}
            variant="floating"
            accentColor={content.theme.primaryColor}
          />
        </div>
      )}

      {/* Dynamically Ordered & Filtered Invitation Sections */}
      <main className="relative z-20">{orderedBlocks.map(renderBlock)}</main>

      {/* Floating Bottom-Right Music Control */}
      {envelopeOpen && content.music.enabled && (
        <button
          type="button"
          onClick={handleToggleMusic}
          aria-label={musicPlaying ? ui.musicOff : ui.musicOn}
          className="font-admin-ui fixed right-4 bottom-5 z-40 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#DDD0BE] bg-[#FCF9F4]/95 px-4 py-2 text-[11px] font-semibold tracking-[0.14em] uppercase shadow-[0_10px_24px_rgba(74,57,51,0.16)] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] sm:right-6 sm:bottom-6"
          style={{ color: content.typography.textColor }}
        >
          <span
            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#D4C3AE]"
            style={{
              backgroundColor: musicPlaying ? `${content.theme.primaryColor}18` : 'transparent',
            }}
          >
            {musicPlaying ? (
              <Music2 className="h-3.5 w-3.5" style={{ color: content.theme.primaryColor }} />
            ) : (
              <VolumeX className="h-3.5 w-3.5 opacity-60" />
            )}
          </span>
          <span className="whitespace-nowrap">{musicPlaying ? ui.musicOn : ui.musicOff}</span>
        </button>
      )}
    </div>
  );
}
