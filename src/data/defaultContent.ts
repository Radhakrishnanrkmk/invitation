import type {
  Language,
  LocalizedWeddingContent,
  ManagedSectionId,
  SectionVisibilityItem,
  WeddingContent,
} from '../types/wedding.ts';

export const DEFAULT_SECTION_VISIBILITY: SectionVisibilityItem[] = [
  {
    id: 'openingEnvelope',
    label: 'Opening Envelope',
    description: 'Full-screen 3D embossed lavender envelope & wax seal reveal.',
    kind: 'feature',
    enabled: true,
    sortOrder: 0,
  },
  {
    id: 'welcome',
    label: 'Welcome Section',
    description: 'Ivory butterfly centerpiece, monogram, and Cordially Invited hero.',
    kind: 'section',
    enabled: true,
    sortOrder: 1,
  },
  {
    id: 'coupleIntroduction',
    label: 'Couple Introduction',
    description: 'Sacred blessing emblem, verse, family parents, and Groom & Bride names.',
    kind: 'section',
    enabled: true,
    sortOrder: 2,
  },
  {
    id: 'saveTheDate',
    label: 'Save the Date',
    description: 'Interactive scratch-to-reveal Month, Day, and Year cards with caption.',
    kind: 'section',
    enabled: true,
    sortOrder: 3,
  },
  {
    id: 'countdown',
    label: 'Countdown',
    description: 'Live ticking Days, Hours, Minutes, and Seconds countdown timer.',
    kind: 'section',
    enabled: true,
    sortOrder: 4,
  },
  {
    id: 'ourStory',
    label: 'Our Story',
    description: 'Swipeable illustrated storybook deck and couple milestone timeline.',
    kind: 'section',
    enabled: true,
    sortOrder: 5,
  },
  {
    id: 'weddingCeremony',
    label: 'Wedding Ceremony',
    description: 'Day 1 Muhurtham / Wedding ceremony illustrated card and details.',
    kind: 'section',
    enabled: true,
    sortOrder: 6,
  },
  {
    id: 'reception',
    label: 'Reception',
    description: 'Day 2 Starry Night Reception card with animated doves and details.',
    kind: 'section',
    enabled: true,
    sortOrder: 7,
  },
  {
    id: 'eventDetails',
    label: 'Event Details',
    description: 'Ceremony descriptions and structured time-slot schedules inside event cards.',
    kind: 'feature',
    enabled: true,
    sortOrder: 8,
  },
  {
    id: 'venueLocation',
    label: 'Venue and Location',
    description: 'Venue name, address, and Google Maps View on Map buttons.',
    kind: 'feature',
    enabled: true,
    sortOrder: 9,
  },
  {
    id: 'photoGallery',
    label: 'Photo Gallery',
    description: 'Responsive masonry portrait gallery with full-screen lightbox.',
    kind: 'section',
    enabled: true,
    sortOrder: 10,
  },
  {
    id: 'closing',
    label: 'Final Invitation',
    description: 'Heartfelt closing blessing, stacked calligraphic names, and footer.',
    kind: 'section',
    enabled: true,
    sortOrder: 11,
  },
];

export const DEFAULT_TAMIL_CONTENT: LocalizedWeddingContent = {
  couple: {
    brideName: 'ஹேமஸ்ரீ',
    groomName: 'ஹேம்நாத்',
    brideParents: 'திரு. இரா. ராஜேந்திரன் & திருமதி. இரா. ஜெயந்தி அவர்களின் புதல்வி',
    groomParents: 'திரு. க. அசோக் குமார் & திருமதி. அ. வளர்மதி அவர்களின் புதல்வன்',
    coupleInitials: 'ஹே & ஹே',
    envelopeSubtitle: 'திருமண அழைப்பிதழ்',
    envelopePrompt: 'திறக்க முத்திரையைத் தட்டவும்',
    welcomeEyebrow: 'அன்புடன்',
    welcomeHeading: 'உங்களை வரவேற்கிறோம்',
    sacredEmblem: 'ganesha',
    sacredTitle: 'திருமண அழைப்பிதழ்',
    sacredVerse:
      'அன்பும் அறனும் உடைத்தாயின் இல்வாழ்க்கை பண்பும் பயனும் அது',
    sacredAttribution: 'திருக்குறள்',
    invitationLead:
      'எல்லாம் வல்ல இறைவனின் திருவருளாலும் இருவீட்டார் பெரியோர்களின் நல்லாசியுடனும் நடைபெறும் எங்கள் திருமண வைபவத்திற்கு உங்களை அன்புடன் அழைக்கிறோம்',
    coupleDescription:
      'இரு இதயங்கள், இரு குடும்பங்கள், ஒரு அழகிய தொடக்கம் — இனிதே மலரும் எங்கள் புதிய அத்தியாயம்.',
    closingEmblem: 'om',
    closingMessage:
      'இறைவனின் திருவருளாலும் இரு குடும்பங்களின் பேரன்பாலும் இணைந்து, நன்றியுடனும் மகிழ்ச்சியுடனும் எங்கள் புதிய வாழ்க்கைப் பயணத்தைத் தொடங்குகிறோம்.',
    closingSubmessage:
      'இந்த இனிய நன்னாளில் உங்கள் வருகையும் ஆசியும் எங்களுக்குப் பெருமகிழ்ச்சி அளிக்கும்.',
    footerNote: 'அன்புடன் வடிவமைக்கப்பட்டது',
    heroButterflyImage: '/src/assets/images/hero_butterfly_ivory_1797331646090.jpg',
  },
  dates: {
    kicker: 'மங்கள நாள்',
    heading: 'திருமணத் தேதி',
    scratchSubtitle: 'எங்கள் திருமண நாளைக் காண கீழே சுரண்டிப் பார்க்கவும்',
    weddingDateISO: '2026-12-30T06:00:00',
    receptionDateISO: '2026-12-31T18:30:00',
    countdownDateISO: '2026-12-30T06:00:00',
    ceremonyTimeLabel: 'காலை 6:00 – 7:30 மணி',
    poeticCaption:
      'இரு உள்ளங்களின் அன்பாலும் குடும்பத்தின் ஆசியாலும் நெய்யப்பட்ட புதிய அத்தியாயம்',
    locationStamp: 'திருமணம் · 30 · 12 · 2026 · வேலூர்',
    enableScratchReveal: true,
  },
  story: {
    kicker: 'எங்கள் பயணம்',
    heading: 'எங்கள் அழகிய கதை',
    intro:
      'இரு இதயங்கள், இரு குடும்பங்கள், ஒரு இனிய தொடக்கம் — காத்திருக்கும் எங்கள் புதிய வாழ்க்கை.',
    entries: [
      {
        id: 'story-1',
        title: 'முதல் சந்திப்பு',
        milestoneDate: 'அத்தியாயம் 01',
        caption: 'கல்லூரி வகுப்புத் தோழர்களாக இனிய நிழலில் முதன்முதலில் சந்தித்தோம்.',
        imageUrl: '/src/assets/images/story_college_meet_1797331650421.jpg',
        sortOrder: 0,
      },
      {
        id: 'story-2',
        title: 'இனிய நட்பு',
        milestoneDate: 'அத்தியாயம் 02',
        caption: 'எண்ணற்ற உரையாடல்களும் தேநீர் நேரங்களும் எங்களை சிறந்த நண்பர்களாக்கின.',
        imageUrl: '/src/assets/images/story_coffee_friends_1797331647752.jpg',
        sortOrder: 1,
      },
      {
        id: 'story-3',
        title: 'மாலைப் பொழுதில் காதல்',
        milestoneDate: 'அத்தியாயம் 03',
        caption: 'பொன்மாலை ஏரிக்கரையின் அமைதியில் எங்கள் நட்பு அழகிய காதலாக மலர்ந்தது.',
        imageUrl: '/src/assets/images/story_sunset_love_1797331648323.jpg',
        sortOrder: 2,
      },
      {
        id: 'story-4',
        title: 'என்றென்றும் இணைந்து',
        milestoneDate: 'அத்தியாயம் 04',
        caption: 'இரு குடும்பங்கள், ஒரே அன்பு — இப்போது வாழ்நாள் முழுவதும் இணைந்த பயணம்.',
        imageUrl: '/src/assets/images/ceremony_reception_night_1797331649042.jpg',
        sortOrder: 3,
      },
    ],
  },
  ceremonies: {
    kicker: 'மங்கள நிகழ்வுகள்',
    heading: 'திருமண வைபவங்கள்',
    events: [
      {
        id: 'event-wedding',
        kind: 'wedding',
        dayLabel: 'நாள் 1',
        title: 'திருமணம்',
        overlayTitle: 'முகூர்த்தம்',
        dateDisplay: 'புதன்கிழமை · 30 டிசம்பர் 2026',
        dayOfWeek: 'புதன்',
        dayNumber: '30',
        monthYear: 'டிசம்பர் 2026',
        timeRange: 'காலை 6:00 – 7:30 மணி',
        timeHeadline: 'காலை 5:30 மணி முதல்',
        venueName: 'ஸ்ரீ வள்ளி தெய்வானை சமேத பாலசுப்பிரமணியர் திருக்கோயில்',
        venueAddress: 'சத்துமதுரை, வேலூர்',
        description:
          'வேத மந்திரங்கள் ஒலிக்க, மல்லிகை மாலைகள் மணக்க, குடும்பத்தினர் ஆசியுடன் நடைபெறும் திருமாங்கல்ய தாரண வைபவத்தில் கலந்துகொண்டு வாழ்த்திட வேண்டுகிறோம்.',
        imageUrl: '/src/assets/images/ceremony_wedding_mandap_1797331650651.jpg',
        mapUrl: 'https://maps.google.com/?q=Balasubramaniyar+Temple+Sathumadurai+Vellore',
        atmosphere: 'daylight',
        sortOrder: 0,
        schedule: [
          { id: 'sch-1', time: 'காலை 5:30', label: 'வரவேற்பு' },
          { id: 'sch-2', time: 'காலை 6:00 – 7:30', label: 'முகூர்த்தம்' },
          { id: 'sch-3', time: 'காலை 8:00', label: 'ஆசீர்வாதம் & விருந்து' },
        ],
      },
      {
        id: 'event-reception',
        kind: 'reception',
        dayLabel: 'நாள் 2',
        title: 'வரவேற்பு விழா',
        overlayTitle: 'வரவேற்பு',
        dateDisplay: 'வியாழக்கிழமை · 31 டிசம்பர் 2026',
        dayOfWeek: 'வியாழன்',
        dayNumber: '31',
        monthYear: 'டிசம்பர் 2026',
        timeRange: 'மாலை 6:30 மணி முதல்',
        timeHeadline: 'மாலை 6:30 மணி முதல்',
        venueName: 'கே.எம். நாதன் பேலஸ் மஹால்',
        venueAddress: 'டோல்கேட், வேலூர்',
        description:
          'நட்சத்திர ஒளியில், இனிய இசையும் அன்புச் சந்திப்புகளும் நிறைந்த மாலை நேர வரவேற்பு மற்றும் அறுசுவை விருந்தில் பங்கேற்க அன்புடன் அழைக்கிறோம்.',
        imageUrl: '/src/assets/images/ceremony_reception_night_1797331649042.jpg',
        mapUrl: 'https://maps.google.com/?q=K.M.+Nathan+Palace+Vellore',
        atmosphere: 'starry_night',
        sortOrder: 1,
        schedule: [
          { id: 'sch-4', time: 'மாலை 6:30', label: 'அன்பு வரவேற்பு' },
          { id: 'sch-5', time: 'இரவு 7:00', label: 'இசை & கொண்டாட்டம்' },
          { id: 'sch-6', time: 'இரவு 7:30', label: 'அறுசுவை இரவு விருந்து' },
        ],
      },
    ],
  },
  gallery: {
    kicker: 'நினைவுத் தருணங்கள்',
    heading: 'படத்தொகுப்பு',
    subtitle: 'எங்கள் அழகிய பயணத்தின் பொக்கிஷ நினைவுகளும் ஓவியங்களும்',
    images: [
      {
        id: 'gal-1',
        url: '/src/assets/images/story_college_meet_1797331650421.jpg',
        caption: 'கல்லூரி வளாகத்தில் காலை நேர நடைப்பயணம்',
        category: 'தொடக்கம்',
        sortOrder: 0,
      },
      {
        id: 'gal-2',
        url: '/src/assets/images/ceremony_wedding_mandap_1797331650651.jpg',
        caption: 'மல்லிகை மாலைகளால் அலங்கரிக்கப்பட்ட திருக்கோயில் மண்டபம்',
        category: 'முகூர்த்தம்',
        sortOrder: 1,
      },
      {
        id: 'gal-3',
        url: '/src/assets/images/story_coffee_friends_1797331647752.jpg',
        caption: 'இனிய நட்பின் உரையாடல்களும் தேநீர் தருணங்களும்',
        category: 'நட்பு',
        sortOrder: 2,
      },
      {
        id: 'gal-4',
        url: '/src/assets/images/ceremony_reception_night_1797331649042.jpg',
        caption: 'நட்சத்திர வானின் கீழ் மின்னும் வரவேற்பு மாலை',
        category: 'வரவேற்பு',
        sortOrder: 3,
      },
      {
        id: 'gal-5',
        url: '/src/assets/images/story_sunset_love_1797331648323.jpg',
        caption: 'பொன்மாலை நேரத்தில் எங்கள் அன்பு வாக்குறுதி',
        category: 'நிச்சயதார்த்தம்',
        sortOrder: 4,
      },
    ],
  },
};

/**
 * Editable starter wedding invitation content seeded on first run.
 * Every single field (in both English and Tamil) is stored in the CMS persistence layer
 * and editable independently via /admin.
 */
export const DEFAULT_WEDDING_CONTENT: WeddingContent = {
  couple: {
    brideName: 'Hemasri',
    groomName: 'Hemnath',
    brideParents: 'D/o Mr. R. Rajendran & Mrs. R. Jayanthi',
    groomParents: 'S/o Mr. K. Ashok Kumar & Mrs. A. Valarmathi',
    coupleInitials: 'H & H',
    envelopeSubtitle: 'WEDDING INVITATION',
    envelopePrompt: 'TAP THE SEAL TO OPEN',
    welcomeEyebrow: "YOU'RE",
    welcomeHeading: 'CORDIALLY INVITED',
    sacredEmblem: 'ganesha',
    sacredTitle: 'Shubha Vivaha Invitation',
    sacredVerse:
      'Where love and grace dwell together, life unfolds in timeless harmony and enduring joy.',
    sacredAttribution: 'Sacred Blessing',
    invitationLead:
      'With the blessings of the Almighty and our beloved families, we joyfully invite you to grace the wedding of',
    coupleDescription:
      'Two hearts, two families, one beautiful beginning — and a new chapter waiting to unfold.',
    closingEmblem: 'om',
    closingMessage:
      'Bound by sacred vows, blessed by two loving families, and graced by the Almighty — we begin our forever with grateful, joyful hearts.',
    closingSubmessage:
      'We cannot wait to celebrate this beautiful chapter with you.',
    footerNote: 'Made with love',
    heroButterflyImage: '/src/assets/images/hero_butterfly_ivory_1797331646090.jpg',
  },
  dates: {
    kicker: 'THE DATE',
    heading: 'Save the Date',
    scratchSubtitle: 'Scratch below to reveal our wedding date',
    weddingDateISO: '2026-12-30T06:00:00',
    receptionDateISO: '2026-12-31T18:30:00',
    countdownDateISO: '2026-12-30T06:00:00',
    ceremonyTimeLabel: '6:00 AM – 7:30 AM',
    poeticCaption:
      'A new chapter, woven with two hearts and the blessings of family',
    locationStamp: 'MUHURTHAM · 30 · 12 · 2026 · VELLORE',
    enableScratchReveal: true,
  },
  story: {
    kicker: 'OUR STORY',
    heading: 'Our Little Story',
    intro:
      'Two hearts, two families, one beautiful beginning — and a new chapter waiting to unfold.',
    entries: [
      {
        id: 'story-1',
        title: 'Where It All Began',
        milestoneDate: 'Chapter 01',
        caption: 'We met as college classmates under sunlit campus trees.',
        imageUrl: '/src/assets/images/story_college_meet_1797331650421.jpg',
        sortOrder: 0,
      },
      {
        id: 'story-2',
        title: 'Best Friends First',
        milestoneDate: 'Chapter 02',
        caption: 'Countless study sessions and coffee cups turned us into best friends.',
        imageUrl: '/src/assets/images/story_coffee_friends_1797331647752.jpg',
        sortOrder: 1,
      },
      {
        id: 'story-3',
        title: 'A Promise at Sunset',
        milestoneDate: 'Chapter 03',
        caption: 'Somewhere along the way, by the golden twilight lake, we fell in love.',
        imageUrl: '/src/assets/images/story_sunset_love_1797331648323.jpg',
        sortOrder: 2,
      },
      {
        id: 'story-4',
        title: 'Forever Begins',
        milestoneDate: 'Chapter 04',
        caption: 'Two families, one love, and now a sacred lifetime together.',
        imageUrl: '/src/assets/images/ceremony_reception_night_1797331649042.jpg',
        sortOrder: 3,
      },
    ],
  },
  ceremonies: {
    kicker: 'THE CELEBRATIONS UNFOLD',
    heading: 'Sacred Ceremonies',
    events: [
      {
        id: 'event-wedding',
        kind: 'wedding',
        dayLabel: 'DAY 1',
        title: 'Wedding',
        overlayTitle: 'Muhurtham',
        dateDisplay: 'WEDNESDAY · 30 DECEMBER 2026',
        dayOfWeek: 'Wed',
        dayNumber: '30',
        monthYear: 'December 2026',
        timeRange: '6:00 AM – 7:30 AM',
        timeHeadline: '5:30 AM ONWARDS',
        venueName: 'Sri Valli Deivanai Samedha Balasubramaniyar Temple',
        venueAddress: 'Sathumadurai, Vellore',
        description:
          'Join us in the serene morning light as sacred mantras, fragrant jasmine garlands, and family blessings unite our lives forever.',
        imageUrl: '/src/assets/images/ceremony_wedding_mandap_1797331650651.jpg',
        mapUrl: 'https://maps.google.com/?q=Balasubramaniyar+Temple+Sathumadurai+Vellore',
        atmosphere: 'daylight',
        sortOrder: 0,
        schedule: [
          { id: 'sch-1', time: '5:30 AM', label: 'Welcoming' },
          { id: 'sch-2', time: '6:00 – 7:30 AM', label: 'Muhurtham' },
          { id: 'sch-3', time: '8:00 AM', label: 'Blessings & Feast' },
        ],
      },
      {
        id: 'event-reception',
        kind: 'reception',
        dayLabel: 'DAY 2',
        title: 'Reception',
        overlayTitle: 'Reception',
        dateDisplay: 'THURSDAY · 31 DECEMBER 2026',
        dayOfWeek: 'Thu',
        dayNumber: '31',
        monthYear: 'December 2026',
        timeRange: '6:30 PM Onwards',
        timeHeadline: 'FROM 6:30 PM ONWARDS',
        venueName: 'K.M. Nathan Palace Mahal',
        venueAddress: 'Tolgate, Vellore',
        description:
          'An enchanting evening beneath starlit chandeliers filled with warm embraces, music, celebration, and a grand royal dinner.',
        imageUrl: '/src/assets/images/ceremony_reception_night_1797331649042.jpg',
        mapUrl: 'https://maps.google.com/?q=K.M.+Nathan+Palace+Vellore',
        atmosphere: 'starry_night',
        sortOrder: 1,
        schedule: [
          { id: 'sch-4', time: '6:30 PM', label: 'Welcoming' },
          { id: 'sch-5', time: '7:00 PM', label: 'Music & Celebration' },
          { id: 'sch-6', time: '7:30 PM', label: 'Grand Feast' },
        ],
      },
    ],
  },
  gallery: {
    kicker: 'CAPTURED MOMENTS',
    heading: 'Portrait Gallery',
    subtitle: 'Cherished illustrations and keepsake memories from our journey together',
    images: [
      {
        id: 'gal-1',
        url: '/src/assets/images/story_college_meet_1797331650421.jpg',
        caption: 'Morning walks through sunlit campus arches',
        category: 'Beginning',
        sortOrder: 0,
      },
      {
        id: 'gal-2',
        url: '/src/assets/images/ceremony_wedding_mandap_1797331650651.jpg',
        caption: 'Sacred temple mandapam adorned with fresh jasmine',
        category: 'Muhurtham',
        sortOrder: 1,
      },
      {
        id: 'gal-3',
        url: '/src/assets/images/story_coffee_friends_1797331647752.jpg',
        caption: 'Warm conversations over afternoon coffee',
        category: 'Friendship',
        sortOrder: 2,
      },
      {
        id: 'gal-4',
        url: '/src/assets/images/ceremony_reception_night_1797331649042.jpg',
        caption: 'Under crystal chandeliers and a midnight sky',
        category: 'Reception',
        sortOrder: 3,
      },
      {
        id: 'gal-5',
        url: '/src/assets/images/story_sunset_love_1797331648323.jpg',
        caption: 'Golden hour promises beneath blossoming boughs',
        category: 'Engagement',
        sortOrder: 4,
      },
    ],
  },
  translations: {
    ta: DEFAULT_TAMIL_CONTENT,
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
    enabled: true,
    preset: 'ambient_harp',
    customAudioUrl: '',
    trackLabel: 'Velvet Evening Harp',
    volume: 0.45,
  },
  sections: [
    { id: 'welcome', label: 'Welcome & Blessing', enabled: true, sortOrder: 0 },
    { id: 'saveTheDate', label: 'Save the Date & Countdown', enabled: true, sortOrder: 1 },
    { id: 'ourStory', label: 'Our Little Story', enabled: true, sortOrder: 2 },
    { id: 'ceremonies', label: 'Sacred Ceremonies & Events', enabled: true, sortOrder: 3 },
    { id: 'gallery', label: 'Photo Gallery', enabled: true, sortOrder: 4 },
    { id: 'closing', label: 'Final Blessing & Invitation', enabled: true, sortOrder: 5 },
  ],
  sectionVisibility: DEFAULT_SECTION_VISIBILITY,
};

/**
 * Ensures any persisted WeddingContent record (including older saves) always has
 * complete bilingual Tamil content and the full 12-item Section Visibility Manager state.
 */
export function hydrateWeddingContent(raw: WeddingContent): WeddingContent {
  const existingVis = raw.sectionVisibility ?? [];
  const visMap = new Map(existingVis.map((item) => [item.id, item]));
  const mergedVisibility: SectionVisibilityItem[] = DEFAULT_SECTION_VISIBILITY.map((def) => {
    const found = visMap.get(def.id);
    if (found) {
      return {
        ...def,
        enabled: found.enabled,
        sortOrder: found.sortOrder,
      };
    }
    if (def.id === 'openingEnvelope') {
      return { ...def, enabled: raw.animations?.enableOpeningEnvelope ?? true };
    }
    return { ...def };
  }).sort((a, b) => a.sortOrder - b.sortOrder);

  const taRaw = raw.translations?.ta;
  const taHydrated: LocalizedWeddingContent = {
    couple: {
      ...DEFAULT_TAMIL_CONTENT.couple,
      ...(taRaw?.couple ?? {}),
      sacredEmblem: raw.couple.sacredEmblem,
      closingEmblem: raw.couple.closingEmblem,
      heroButterflyImage: raw.couple.heroButterflyImage,
    },
    dates: {
      ...DEFAULT_TAMIL_CONTENT.dates,
      ...(taRaw?.dates ?? {}),
      weddingDateISO: raw.dates.weddingDateISO,
      receptionDateISO: raw.dates.receptionDateISO,
      countdownDateISO: raw.dates.countdownDateISO,
      enableScratchReveal: raw.dates.enableScratchReveal,
    },
    story: {
      ...DEFAULT_TAMIL_CONTENT.story,
      ...(taRaw?.story ?? {}),
      entries: taRaw?.story?.entries?.length
        ? taRaw.story.entries
        : DEFAULT_TAMIL_CONTENT.story.entries,
    },
    ceremonies: {
      ...DEFAULT_TAMIL_CONTENT.ceremonies,
      ...(taRaw?.ceremonies ?? {}),
      events: taRaw?.ceremonies?.events?.length
        ? taRaw.ceremonies.events
        : DEFAULT_TAMIL_CONTENT.ceremonies.events,
    },
    gallery: {
      ...DEFAULT_TAMIL_CONTENT.gallery,
      ...(taRaw?.gallery ?? {}),
      images: taRaw?.gallery?.images?.length
        ? taRaw.gallery.images
        : DEFAULT_TAMIL_CONTENT.gallery.images,
    },
  };

  return {
    ...raw,
    translations: { ta: taHydrated },
    sectionVisibility: mergedVisibility,
  };
}

/**
 * Returns a resolved WeddingContent object for the active language ('en' or 'ta')
 * while keeping shared theme, typography, animations, music, and section visibility intact.
 */
export function resolveLocalizedContent(
  content: WeddingContent,
  lang: Language,
): WeddingContent {
  const hydrated = hydrateWeddingContent(content);
  if (lang === 'en') return hydrated;
  const ta = hydrated.translations!.ta;
  return {
    ...hydrated,
    couple: {
      ...ta.couple,
      sacredEmblem: hydrated.couple.sacredEmblem,
      closingEmblem: hydrated.couple.closingEmblem,
      heroButterflyImage: hydrated.couple.heroButterflyImage,
    },
    dates: {
      ...ta.dates,
      weddingDateISO: hydrated.dates.weddingDateISO,
      receptionDateISO: hydrated.dates.receptionDateISO,
      countdownDateISO: hydrated.dates.countdownDateISO,
      enableScratchReveal: hydrated.dates.enableScratchReveal,
    },
    story: ta.story,
    ceremonies: ta.ceremonies,
    gallery: ta.gallery,
  };
}

export function getVisibilityMap(
  content: WeddingContent,
): Record<ManagedSectionId, boolean> {
  const hydrated = hydrateWeddingContent(content);
  const result = {} as Record<ManagedSectionId, boolean>;
  for (const item of hydrated.sectionVisibility!) {
    result[item.id] = item.enabled;
  }
  return result;
}
