import type { Language } from '../types/wedding.ts';

export interface UiTranslations {
  langName: string;
  openInvitation: string;
  tapSealAria: string;
  navSaveTheDate: string;
  navOurStory: string;
  navCeremonies: string;
  navGallery: string;
  adminCms: string;
  draftPreview: string;
  scrollToReveal: string;
  scratchLabel: string;
  monthLabel: string;
  dayLabel: string;
  yearLabel: string;
  revealAllCards: string;
  revealedSubtitle: string;
  countdownDays: string;
  countdownHours: string;
  countdownMins: string;
  countdownSecs: string;
  celebrationBegun: string;
  storyDeckMode: string;
  storyAllChapters: string;
  swipeOrTap: string;
  prevChapterAria: string;
  nextChapterAria: string;
  viewOnMap: string;
  musicOn: string;
  musicOff: string;
  replayEnvelope: string;
  preparingInvitation: string;
  closePreviewAria: string;
  prevPhotoAria: string;
  nextPhotoAria: string;
  andConnector: string;
  defaultPageTitle: string;
  emptyStateBadge: string;
  emptyStateTitle: string;
  emptyStateSubtitle: string;
  emptyStateOpenAdmin: string;
  months: string[];
}

export const UI_TRANSLATIONS: Record<Language, UiTranslations> = {
  en: {
    langName: 'English',
    openInvitation: 'Open Invitation',
    tapSealAria: 'Tap the wax seal to open the wedding invitation',
    navSaveTheDate: 'Save the Date',
    navOurStory: 'Our Story',
    navCeremonies: 'Ceremonies',
    navGallery: 'Gallery',
    adminCms: 'Admin CMS',
    draftPreview: 'Draft Preview',
    scrollToReveal: 'Scroll to Reveal',
    scratchLabel: '✦ SCRATCH',
    monthLabel: 'Month',
    dayLabel: 'Day',
    yearLabel: 'Year',
    revealAllCards: 'Tap to reveal all cards',
    revealedSubtitle: 'We look forward to celebrating this joyous day with you',
    countdownDays: 'Days',
    countdownHours: 'Hours',
    countdownMins: 'Mins',
    countdownSecs: 'Secs',
    celebrationBegun: 'The Celebration Has Begun',
    storyDeckMode: 'Story Deck',
    storyAllChapters: 'All Chapters',
    swipeOrTap: 'Swipe or tap to continue',
    prevChapterAria: 'Previous story chapter',
    nextChapterAria: 'Next story chapter',
    viewOnMap: 'View on Map',
    musicOn: 'Music On',
    musicOff: 'Music Off',
    replayEnvelope: 'Replay Envelope',
    preparingInvitation: 'Preparing Invitation',
    closePreviewAria: 'Close photo preview',
    prevPhotoAria: 'Previous photo',
    nextPhotoAria: 'Next photo',
    andConnector: '&',
    defaultPageTitle: 'Wedding Invitation',
    emptyStateBadge: 'Wedding Invitation',
    emptyStateTitle: 'Invitation Details Coming Soon',
    emptyStateSubtitle:
      'No wedding details have been published yet. Sign in to the Admin Panel to add couple names, dates, ceremonies, and photos, then publish your invitation.',
    emptyStateOpenAdmin: 'Open Admin Panel',
    months: [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ],
  },
  ta: {
    langName: 'தமிழ்',
    openInvitation: 'அழைப்பிதழைத் திறக்கவும்',
    tapSealAria: 'திருமண அழைப்பிதழைத் திறக்க முத்திரையைத் தட்டவும்',
    navSaveTheDate: 'திருமண நாள்',
    navOurStory: 'எங்கள் கதை',
    navCeremonies: 'நிகழ்வுகள்',
    navGallery: 'படத்தொகுப்பு',
    adminCms: 'நிர்வாகம்',
    draftPreview: 'மாதிரி முன்னோட்டம்',
    scrollToReveal: 'மேலும் காண கீழே நகர்த்தவும்',
    scratchLabel: '✦ சுரண்டிப் பார்க்க',
    monthLabel: 'மாதம்',
    dayLabel: 'தேதி',
    yearLabel: 'ஆண்டு',
    revealAllCards: 'அனைத்து அட்டைகளையும் திறக்க தட்டவும்',
    revealedSubtitle: 'இந்த மங்களகரமான நன்னாளில் உங்களோடு கொண்டாட ஆவலுடன் காத்திருக்கிறோம்',
    countdownDays: 'நாட்கள்',
    countdownHours: 'மணி',
    countdownMins: 'நிமிடம்',
    countdownSecs: 'வினாடி',
    celebrationBegun: 'மங்களக் கொண்டாட்டம் தொடங்கியது',
    storyDeckMode: 'கதை அட்டைகள்',
    storyAllChapters: 'அனைத்து நிகழ்வுகள்',
    swipeOrTap: 'தொடர தட்டவும் அல்லது ஸ்வைப் செய்யவும்',
    prevChapterAria: 'முந்தைய அத்தியாயம்',
    nextChapterAria: 'அடுத்த அத்தியாயம்',
    viewOnMap: 'வரைபடத்தில் பார்க்க',
    musicOn: 'இசை இயக்கத்தில்',
    musicOff: 'இசை நிறுத்தம்',
    replayEnvelope: 'அழைப்பிதழ் உரையை மீண்டும் காண',
    preparingInvitation: 'திருமண அழைப்பிதழ் தயாராகிறது',
    closePreviewAria: 'படத்தை மூடு',
    prevPhotoAria: 'முந்தைய படம்',
    nextPhotoAria: 'அடுத்த படம்',
    andConnector: 'மற்றும்',
    defaultPageTitle: 'திருமண அழைப்பிதழ்',
    emptyStateBadge: 'திருமண அழைப்பிதழ்',
    emptyStateTitle: 'அழைப்பிதழ் விவரங்கள் விரைவில் வெளியிடப்படும்',
    emptyStateSubtitle:
      'திருமண விவரங்கள் இன்னும் வெளியிடப்படவில்லை. நிர்வாகப் பக்கத்தில் மணமக்கள் பெயர், திருமணத் தேதி, நிகழ்வுகள் மற்றும் புகைப்படங்களைச் சேர்த்து வெளியிடவும்.',
    emptyStateOpenAdmin: 'நிர்வாகப் பக்கத்தைத் திறக்கவும்',
    months: [
      'ஜனவரி',
      'பிப்ரவரி',
      'மார்ச்',
      'ஏப்ரல்',
      'மே',
      'ஜூன்',
      'ஜூலை',
      'ஆகஸ்ட்',
      'செப்டம்பர்',
      'அக்டோபர்',
      'நவம்பர்',
      'டிசம்பர்',
    ],
  },
};
