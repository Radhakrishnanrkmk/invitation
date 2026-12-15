export type Language = 'en' | 'ta';
export type EmblemStyle = 'ganesha' | 'om' | 'floral' | 'monogram' | 'none';
export type AnimationIntensity = 'subtle' | 'balanced' | 'cinematic';
export type ButtonStyle = 'pill' | 'rounded' | 'editorial';
export type MusicPreset = 'ambient_harp' | 'royal_veena' | 'custom';

export interface CoupleDetails {
  brideName: string;
  groomName: string;
  brideParents: string;
  groomParents: string;
  coupleInitials: string;
  envelopeSubtitle: string;
  envelopePrompt: string;
  welcomeEyebrow: string;
  welcomeHeading: string;
  sacredEmblem: EmblemStyle;
  sacredTitle: string;
  sacredVerse: string;
  sacredAttribution: string;
  invitationLead: string;
  coupleDescription: string;
  closingEmblem: EmblemStyle;
  closingMessage: string;
  closingSubmessage: string;
  footerNote: string;
  heroButterflyImage: string;
}

export interface DateSettings {
  kicker: string;
  heading: string;
  scratchSubtitle: string;
  weddingDateISO: string; // ISO-8601 local date-time string
  receptionDateISO: string; // ISO-8601 local date-time string
  countdownDateISO: string; // target ISO date for countdown
  ceremonyTimeLabel: string;
  poeticCaption: string;
  locationStamp: string;
  enableScratchReveal: boolean;
}

export interface StoryEntry {
  id: string;
  title: string;
  milestoneDate: string;
  caption: string;
  imageUrl: string;
  sortOrder: number;
}

export interface StorySettings {
  kicker: string;
  heading: string;
  intro: string;
  entries: StoryEntry[];
}

export interface EventScheduleItem {
  id: string;
  time: string;
  label: string;
}

export interface WeddingEvent {
  id: string;
  kind?: 'wedding' | 'reception' | 'custom';
  dayLabel: string;
  title: string;
  overlayTitle: string;
  dateDisplay: string;
  dayOfWeek: string;
  dayNumber: string;
  monthYear: string;
  timeRange: string;
  timeHeadline: string;
  venueName: string;
  venueAddress: string;
  description: string;
  imageUrl: string;
  mapUrl: string;
  atmosphere: 'daylight' | 'starry_night';
  schedule: EventScheduleItem[];
  sortOrder: number;
}

export interface CeremoniesSettings {
  kicker: string;
  heading: string;
  events: WeddingEvent[];
}

export interface GalleryImage {
  id: string;
  url: string;
  caption: string;
  category: string;
  sortOrder: number;
}

export interface GallerySettings {
  kicker: string;
  heading: string;
  subtitle: string;
  images: GalleryImage[];
}

export interface LocalizedWeddingContent {
  couple: CoupleDetails;
  dates: DateSettings;
  story: StorySettings;
  ceremonies: CeremoniesSettings;
  gallery: GallerySettings;
}

export interface TypographySettings {
  headingFont: string;
  bodyFont: string;
  scriptFont: string;
  baseFontSize: number; // 14 - 18
  headingWeight: number; // 400 - 700
  textColor: string;
}

export interface ThemeSettings {
  envelopePrimary: string;
  envelopeSecondary: string;
  waxSealColor: string;
  backgroundColor: string;
  surfaceColor: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  buttonStyle: ButtonStyle;
}

export interface AnimationSettings {
  enableOpeningEnvelope: boolean;
  enableButterflies: boolean;
  enableFallingPetals: boolean;
  enableThreeEffects: boolean;
  enableParallax: boolean;
  enableReceptionDoves: boolean;
  intensity: AnimationIntensity;
}

export interface MusicSettings {
  enabled: boolean;
  preset: MusicPreset;
  customAudioUrl: string;
  trackLabel: string;
  volume: number; // 0.1 - 1.0
}

export type ManagedSectionId =
  | 'openingEnvelope'
  | 'welcome'
  | 'coupleIntroduction'
  | 'saveTheDate'
  | 'countdown'
  | 'ourStory'
  | 'photoGallery'
  | 'weddingCeremony'
  | 'reception'
  | 'eventDetails'
  | 'venueLocation'
  | 'closing';

export interface SectionVisibilityItem {
  id: ManagedSectionId;
  label: string;
  description: string;
  kind: 'section' | 'feature';
  enabled: boolean;
  sortOrder: number;
}

export interface WebsiteSectionConfig {
  id: 'welcome' | 'saveTheDate' | 'ourStory' | 'gallery' | 'ceremonies' | 'closing';
  label: string;
  enabled: boolean;
  sortOrder: number;
}

export interface WeddingContent {
  couple: CoupleDetails;
  dates: DateSettings;
  story: StorySettings;
  ceremonies: CeremoniesSettings;
  gallery: GallerySettings;
  translations?: {
    ta: LocalizedWeddingContent;
  };
  typography: TypographySettings;
  theme: ThemeSettings;
  animations: AnimationSettings;
  music: MusicSettings;
  sections: WebsiteSectionConfig[];
  sectionVisibility?: SectionVisibilityItem[];
}

export interface PublishedVersion {
  id: string;
  versionNumber: number;
  publishedAt: string;
  publishedBy: string;
  note: string;
  content: WeddingContent;
}

export interface CmsState {
  draft: WeddingContent;
  published: WeddingContent;
  hasUnpublishedChanges: boolean;
  lastDraftSavedAt: string;
  lastPublishedAt: string;
  publishedVersionNumber: number;
  versions: PublishedVersion[];
}

export interface MediaAsset {
  id: string;
  name: string;
  url: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}
