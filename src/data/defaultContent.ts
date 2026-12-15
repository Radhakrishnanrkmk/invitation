import type {
  CoupleDetails,
  DateSettings,
  Language,
  LocalizedWeddingContent,
  ManagedSectionId,
  SectionVisibilityItem,
  WeddingContent,
} from '../types/wedding.ts';

export const DEFAULT_SECTION_VISIBILITY: SectionVisibilityItem[] = [
  {
    id: 'openingEnvelope',
    label: 'Opening Envelope Animation',
    description: 'Full-screen 3D embossed wax-seal envelope curtain before the invitation opens.',
    kind: 'feature',
    enabled: true,
    sortOrder: 0,
  },
  {
    id: 'welcome',
    label: 'Welcome / Hero Section',
    description: 'Opening couple initials, centerpiece illustration, and invitation headline.',
    kind: 'section',
    enabled: true,
    sortOrder: 1,
  },
  {
    id: 'coupleIntroduction',
    label: 'Couple Introduction',
    description: 'Sacred blessing emblem, family invitation message, and bride & groom names.',
    kind: 'section',
    enabled: true,
    sortOrder: 2,
  },
  {
    id: 'saveTheDate',
    label: 'Save the Date Section',
    description: 'Interactive metallic foil scratch cards revealing the wedding date and caption.',
    kind: 'section',
    enabled: true,
    sortOrder: 3,
  },
  {
    id: 'countdown',
    label: 'Wedding Countdown Timer',
    description: 'Live countdown clock in days, hours, minutes, and seconds to the wedding.',
    kind: 'section',
    enabled: true,
    sortOrder: 4,
  },
  {
    id: 'ourStory',
    label: 'Our Story Section',
    description: 'Swipeable illustrated story card deck and milestone timeline.',
    kind: 'section',
    enabled: true,
    sortOrder: 5,
  },
  {
    id: 'weddingCeremony',
    label: 'Wedding Ceremony Details',
    description: 'Primary wedding ceremony card with date, timing, and auspicious schedule.',
    kind: 'section',
    enabled: true,
    sortOrder: 6,
  },
  {
    id: 'reception',
    label: 'Reception Details',
    description: 'Evening reception celebration card with atmospheric illustration and timeline.',
    kind: 'section',
    enabled: true,
    sortOrder: 7,
  },
  {
    id: 'eventDetails',
    label: 'Event Schedule & Descriptions',
    description: 'Detailed ceremony schedule rows and event descriptions inside ceremony cards.',
    kind: 'feature',
    enabled: true,
    sortOrder: 8,
  },
  {
    id: 'venueLocation',
    label: 'Venue & Location Map',
    description: 'Venue names, street addresses, and interactive View on Map buttons.',
    kind: 'feature',
    enabled: true,
    sortOrder: 9,
  },
  {
    id: 'photoGallery',
    label: 'Photo Gallery',
    description: 'Curated wedding portrait grid with full-screen lightbox viewer.',
    kind: 'section',
    enabled: true,
    sortOrder: 10,
  },
  {
    id: 'closing',
    label: 'Closing Invitation & Footer',
    description: 'Closing family gratitude message, stacked couple names, and replay envelope.',
    kind: 'section',
    enabled: true,
    sortOrder: 11,
  },
];

export const EMPTY_COUPLE_DETAILS: CoupleDetails = {
  brideName: '',
  groomName: '',
  brideParents: '',
  groomParents: '',
  coupleInitials: '',
  envelopeSubtitle: '',
  envelopePrompt: '',
  welcomeEyebrow: '',
  welcomeHeading: '',
  sacredEmblem: 'none',
  sacredTitle: '',
  sacredVerse: '',
  sacredAttribution: '',
  invitationLead: '',
  coupleDescription: '',
  closingEmblem: 'none',
  closingMessage: '',
  closingSubmessage: '',
  footerNote: '',
  heroButterflyImage: '',
};

export const EMPTY_DATE_SETTINGS: DateSettings = {
  kicker: '',
  heading: '',
  scratchSubtitle: '',
  weddingDateISO: '',
  receptionDateISO: '',
  countdownDateISO: '',
  ceremonyTimeLabel: '',
  poeticCaption: '',
  locationStamp: '',
  enableScratchReveal: true,
};

export const EMPTY_LOCALIZED_CONTENT: LocalizedWeddingContent = {
  couple: { ...EMPTY_COUPLE_DETAILS },
  dates: { ...EMPTY_DATE_SETTINGS },
  story: {
    kicker: '',
    heading: '',
    intro: '',
    entries: [],
  },
  ceremonies: {
    kicker: '',
    heading: '',
    events: [],
  },
  gallery: {
    kicker: '',
    heading: '',
    subtitle: '',
    images: [],
  },
};

function cloneLocalized(src: LocalizedWeddingContent): LocalizedWeddingContent {
  return {
    couple: { ...src.couple },
    dates: { ...src.dates },
    story: {
      ...src.story,
      entries: src.story.entries.map((entry) => ({ ...entry })),
    },
    ceremonies: {
      ...src.ceremonies,
      events: src.ceremonies.events.map((ev) => ({
        ...ev,
        schedule: ev.schedule.map((item) => ({ ...item })),
      })),
    },
    gallery: {
      ...src.gallery,
      images: src.gallery.images.map((img) => ({ ...img })),
    },
  };
}

export const EMPTY_WEDDING_CONTENT: WeddingContent = {
  couple: { ...EMPTY_COUPLE_DETAILS },
  dates: { ...EMPTY_DATE_SETTINGS },
  story: {
    kicker: '',
    heading: '',
    intro: '',
    entries: [],
  },
  ceremonies: {
    kicker: '',
    heading: '',
    events: [],
  },
  gallery: {
    kicker: '',
    heading: '',
    subtitle: '',
    images: [],
  },
  translations: {
    ta: cloneLocalized(EMPTY_LOCALIZED_CONTENT),
  },
  typography: {
    headingFont: 'Cormorant Garamond',
    bodyFont: 'Lora',
    scriptFont: 'Great Vibes',
    baseFontSize: 16,
    headingWeight: 500,
    textColor: '#4A3933',
  },
  theme: {
    envelopePrimary: '#E8D5EC',
    envelopeSecondary: '#D8BFE0',
    waxSealColor: '#E5C6DC',
    backgroundColor: '#F7F2EA',
    surfaceColor: '#FBF8F3',
    primaryColor: '#8B5E6F',
    secondaryColor: '#C5B1D3',
    accentColor: '#9C4146',
    buttonStyle: 'pill',
  },
  animations: {
    enableOpeningEnvelope: true,
    enableButterflies: true,
    enableFallingPetals: true,
    enableThreeEffects: true,
    enableParallax: true,
    enableReceptionDoves: true,
    intensity: 'balanced',
  },
  music: {
    enabled: false,
    preset: 'ambient_harp',
    customAudioUrl: '',
    trackLabel: '',
    volume: 0.45,
  },
  sections: [
    { id: 'welcome', label: 'Welcome & Sacred Blessing', enabled: true, sortOrder: 0 },
    { id: 'saveTheDate', label: 'Save the Date & Scratch Reveal', enabled: true, sortOrder: 1 },
    { id: 'ourStory', label: 'Our Story Swipe Deck', enabled: true, sortOrder: 2 },
    { id: 'ceremonies', label: 'Sacred Ceremonies & Venues', enabled: true, sortOrder: 3 },
    { id: 'gallery', label: 'Photo Gallery & Lightbox', enabled: true, sortOrder: 4 },
    { id: 'closing', label: 'Closing Blessing & Footer', enabled: true, sortOrder: 5 },
  ],
  sectionVisibility: DEFAULT_SECTION_VISIBILITY.map((item) => ({ ...item })),
};

export function createEmptyWeddingContent(): WeddingContent {
  return {
    ...cloneLocalized(EMPTY_LOCALIZED_CONTENT),
    translations: {
      ta: cloneLocalized(EMPTY_LOCALIZED_CONTENT),
    },
    typography: { ...EMPTY_WEDDING_CONTENT.typography },
    theme: { ...EMPTY_WEDDING_CONTENT.theme },
    animations: { ...EMPTY_WEDDING_CONTENT.animations },
    music: { ...EMPTY_WEDDING_CONTENT.music },
    sections: EMPTY_WEDDING_CONTENT.sections.map((s) => ({ ...s })),
    sectionVisibility: DEFAULT_SECTION_VISIBILITY.map((item) => ({ ...item })),
  };
}

function hydrateLocalizedSlice(raw?: Partial<LocalizedWeddingContent> | null): LocalizedWeddingContent {
  return {
    couple: {
      ...EMPTY_COUPLE_DETAILS,
      ...(raw?.couple ?? {}),
    },
    dates: {
      ...EMPTY_DATE_SETTINGS,
      ...(raw?.dates ?? {}),
    },
    story: {
      kicker: raw?.story?.kicker ?? '',
      heading: raw?.story?.heading ?? '',
      intro: raw?.story?.intro ?? '',
      entries: Array.isArray(raw?.story?.entries)
        ? raw.story.entries.map((entry, idx) => ({
            id: entry.id || `story-${idx}`,
            title: entry.title ?? '',
            milestoneDate: entry.milestoneDate ?? '',
            caption: entry.caption ?? '',
            imageUrl: entry.imageUrl ?? '',
            sortOrder: typeof entry.sortOrder === 'number' ? entry.sortOrder : idx,
          }))
        : [],
    },
    ceremonies: {
      kicker: raw?.ceremonies?.kicker ?? '',
      heading: raw?.ceremonies?.heading ?? '',
      events: Array.isArray(raw?.ceremonies?.events)
        ? raw.ceremonies.events.map((ev, idx) => ({
            id: ev.id || `event-${idx}`,
            kind: ev.kind,
            dayLabel: ev.dayLabel ?? '',
            title: ev.title ?? '',
            overlayTitle: ev.overlayTitle ?? '',
            dateDisplay: ev.dateDisplay ?? '',
            dayOfWeek: ev.dayOfWeek ?? '',
            dayNumber: ev.dayNumber ?? '',
            monthYear: ev.monthYear ?? '',
            timeRange: ev.timeRange ?? '',
            timeHeadline: ev.timeHeadline ?? '',
            venueName: ev.venueName ?? '',
            venueAddress: ev.venueAddress ?? '',
            description: ev.description ?? '',
            imageUrl: ev.imageUrl ?? '',
            mapUrl: ev.mapUrl ?? '',
            atmosphere: ev.atmosphere === 'starry_night' ? 'starry_night' : 'daylight',
            schedule: Array.isArray(ev.schedule)
              ? ev.schedule.map((s, sIdx) => ({
                  id: s.id || `sch-${idx}-${sIdx}`,
                  time: s.time ?? '',
                  label: s.label ?? '',
                }))
              : [],
            sortOrder: typeof ev.sortOrder === 'number' ? ev.sortOrder : idx,
          }))
        : [],
    },
    gallery: {
      kicker: raw?.gallery?.kicker ?? '',
      heading: raw?.gallery?.heading ?? '',
      subtitle: raw?.gallery?.subtitle ?? '',
      images: Array.isArray(raw?.gallery?.images)
        ? raw.gallery.images.map((img, idx) => ({
            id: img.id || `gal-${idx}`,
            url: img.url ?? '',
            caption: img.caption ?? '',
            category: img.category ?? '',
            sortOrder: typeof img.sortOrder === 'number' ? img.sortOrder : idx,
          }))
        : [],
    },
  };
}

/**
 * Ensures any persisted payload has complete structural keys (theme, typography,
 * visibility list, and empty Tamil translation container) WITHOUT injecting
 * any sample, placeholder, or demo wedding content.
 */
export function hydrateWeddingContent(raw?: Partial<WeddingContent> | null): WeddingContent {
  if (!raw) {
    return createEmptyWeddingContent();
  }

  const enSlice = hydrateLocalizedSlice({
    couple: raw.couple,
    dates: raw.dates,
    story: raw.story,
    ceremonies: raw.ceremonies,
    gallery: raw.gallery,
  });

  const taSlice = hydrateLocalizedSlice(raw.translations?.ta);

  const existingVisMap = new Map<ManagedSectionId, SectionVisibilityItem>();
  for (const item of raw.sectionVisibility ?? []) {
    existingVisMap.set(item.id, item);
  }

  const mergedVisibility: SectionVisibilityItem[] = DEFAULT_SECTION_VISIBILITY.map((def) => {
    const saved = existingVisMap.get(def.id);
    return saved
      ? {
          ...def,
          enabled: saved.enabled,
          sortOrder: typeof saved.sortOrder === 'number' ? saved.sortOrder : def.sortOrder,
        }
      : { ...def };
  }).sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    ...enSlice,
    translations: {
      ta: taSlice,
    },
    typography: {
      ...EMPTY_WEDDING_CONTENT.typography,
      ...(raw.typography ?? {}),
    },
    theme: {
      ...EMPTY_WEDDING_CONTENT.theme,
      ...(raw.theme ?? {}),
    },
    animations: {
      ...EMPTY_WEDDING_CONTENT.animations,
      ...(raw.animations ?? {}),
    },
    music: {
      ...EMPTY_WEDDING_CONTENT.music,
      ...(raw.music ?? {}),
    },
    sections:
      Array.isArray(raw.sections) && raw.sections.length > 0
        ? raw.sections.map((s) => ({ ...s }))
        : EMPTY_WEDDING_CONTENT.sections.map((s) => ({ ...s })),
    sectionVisibility: mergedVisibility,
  };
}

function localizedSliceHasContent(slice: LocalizedWeddingContent): boolean {
  const c = slice.couple;
  if (
    c.brideName.trim() ||
    c.groomName.trim() ||
    c.coupleInitials.trim() ||
    c.welcomeHeading.trim() ||
    c.welcomeEyebrow.trim() ||
    c.invitationLead.trim() ||
    c.closingMessage.trim() ||
    c.envelopeSubtitle.trim() ||
    c.heroButterflyImage.trim()
  ) {
    return true;
  }
  const d = slice.dates;
  if (
    d.weddingDateISO.trim() ||
    d.receptionDateISO.trim() ||
    d.countdownDateISO.trim() ||
    d.heading.trim() ||
    d.poeticCaption.trim()
  ) {
    return true;
  }
  if (slice.story.entries.length > 0 || slice.story.heading.trim()) {
    return true;
  }
  if (slice.ceremonies.events.length > 0 || slice.ceremonies.heading.trim()) {
    return true;
  }
  if (slice.gallery.images.length > 0 || slice.gallery.heading.trim()) {
    return true;
  }
  return false;
}

/**
 * Returns true only when the administrator has actually entered real wedding
 * content in English or Tamil. Used to ensure the public site displays a clean
 * empty invitation state rather than blank frames or demo content.
 */
export function hasWeddingContent(content?: WeddingContent | null): boolean {
  if (!content) return false;
  const hydrated = hydrateWeddingContent(content);
  return (
    localizedSliceHasContent(hydrated) ||
    Boolean(hydrated.translations?.ta && localizedSliceHasContent(hydrated.translations.ta))
  );
}

/**
 * Returns a view of WeddingContent resolved for the active public language.
 * Shared non-textual values (images & ISO dates) are read from the active slice
 * with fallback only to the other user-entered language slice — never demo data.
 */
export function resolveLocalizedContent(
  content: WeddingContent,
  language: Language,
): WeddingContent {
  const hydrated = hydrateWeddingContent(content);
  if (language === 'en') {
    const ta = hydrated.translations!.ta;
    return {
      ...hydrated,
      couple: {
        ...hydrated.couple,
        heroButterflyImage: hydrated.couple.heroButterflyImage || ta.couple.heroButterflyImage,
      },
      dates: {
        ...hydrated.dates,
        weddingDateISO: hydrated.dates.weddingDateISO || ta.dates.weddingDateISO,
        receptionDateISO: hydrated.dates.receptionDateISO || ta.dates.receptionDateISO,
        countdownDateISO: hydrated.dates.countdownDateISO || ta.dates.countdownDateISO,
      },
    };
  }
  const ta = hydrated.translations!.ta;
  return {
    ...hydrated,
    couple: {
      ...ta.couple,
      heroButterflyImage: ta.couple.heroButterflyImage || hydrated.couple.heroButterflyImage,
    },
    dates: {
      ...ta.dates,
      weddingDateISO: ta.dates.weddingDateISO || hydrated.dates.weddingDateISO,
      receptionDateISO: ta.dates.receptionDateISO || hydrated.dates.receptionDateISO,
      countdownDateISO: ta.dates.countdownDateISO || hydrated.dates.countdownDateISO,
    },
    story: ta.story,
    ceremonies: ta.ceremonies,
    gallery: ta.gallery,
  };
}

export function getVisibilityMap(content: WeddingContent): Record<ManagedSectionId, boolean> {
  const hydrated = hydrateWeddingContent(content);
  const map = {} as Record<ManagedSectionId, boolean>;
  for (const item of hydrated.sectionVisibility ?? DEFAULT_SECTION_VISIBILITY) {
    map[item.id] = item.enabled;
  }
  return map;
}
