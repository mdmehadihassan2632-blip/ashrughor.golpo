import type {
  CountryOption,
  Language,
  MultiSocialLinks,
  PublicSettings,
  StoryStatus,
  VisibilitySettings,
} from '../types';

export const DEFAULT_ADMIN_EMAIL = 'md.mehadi.hassan2632@gmail.com';

export const DEFAULT_THANK_YOU_BN =
  'স্বাগতম! আপনার গল্পটি সফলভাবে সংরক্ষণ করা হয়েছে।\n\nআমাদের অ্যাডমিন টিম গল্পটি মনোযোগ দিয়ে যাচাই করবে এবং ইনশাআল্লাহ খুব শীঘ্রই এটি অ্যানিমেশন আকারে আমাদের ইউটিউব চ্যানেল ও ওয়েবসাইটে প্রকাশ করা হবে। পাশেই আমাদের সোশ্যাল মিডিয়া সেকশনে সব অ্যাকাউন্ট রয়েছে—চাইলে ঘুরে দেখতে পারেন এবং যেকোনো সময় ওয়েবসাইটে এসে আপনার গল্পটির প্রকাশনা দেখতে পারবেন।';

export const DEFAULT_THANK_YOU_EN =
  'Welcome! Your story has been saved successfully.\n\nOur editorial team will review it carefully and, InshaAllah, bring it to life as an animation on our YouTube channel and website very soon. All our social media accounts are right next door in the Social section—feel free to visit anytime and check back for your published story.';

export function createEmptyMonetagSlots(): string[] {
  return Array.from({ length: 20 }, () => '');
}

export const DEFAULT_MONETAG_LINKS: string[] = [
  'https://uplcm.com/4/10953977',
  'https://uplcm.com/4/10953976',
  'https://uplcm.com/4/10953973',
  'https://uplcm.com/4/10953968',
  'https://uplcm.com/4/10953963',
  'https://uplcm.com/4/10953955',
  'https://uplcm.com/4/10953957',
  'https://uplcm.com/4/10951803',
  'https://uplcm.com/4/10951813',
  'https://uplcm.com/4/10953975',
  'https://uplcm.com/4/10953971',
  'https://uplcm.com/4/10953877',
  'https://uplcm.com/4/10953958',
  'https://uplcm.com/4/10953969',
  'https://uplcm.com/4/10951814',
  'https://uplcm.com/4/10951804',
  'https://uplcm.com/4/10953970',
  'https://uplcm.com/4/10952553',
  'https://uplcm.com/4/10953953',
  '',
];

export function createEmptySocialGroup(): MultiSocialLinks {
  return {
    youtube: [],
    facebook: [],
    tiktok: [],
    instagram: [],
    x: [],
    website: [],
  };
}

export const DEFAULT_VISIBILITY: VisibilitySettings = {
  homeHero: true,
  homeCounter: true,
  homeFeatured: true,
  socialYoutube: true,
  socialFacebook: true,
  socialTiktok: true,
  socialInstagram: true,
  socialX: true,
  socialWebsite: true,
};

export const DEFAULT_SETTINGS: PublicSettings = {
  monetagEnabled: true,
  monetagDirectLink: DEFAULT_MONETAG_LINKS[0],
  monetagLinks: [...DEFAULT_MONETAG_LINKS],
  youtubeAshrughor: '',
  youtubeKeepsyn: '',
  facebookUrl: '',
  instagramUrl: '',
  xUrl: '',
  tiktokUrl: '',
  socialLinks: createEmptySocialGroup(),
  socialLinksByLang: {
    bn: createEmptySocialGroup(),
    en: createEmptySocialGroup(),
  },
  visibility: { ...DEFAULT_VISIBILITY },
  whatsappNumber: '+8801700000000',
  contactEmailBd: 'contact-bd@ashrughor.com',
  contactEmailIntl: 'hello@keepsyn.com',
  thankYouBn: DEFAULT_THANK_YOU_BN,
  thankYouEn: DEFAULT_THANK_YOU_EN,
  updatedAt: null,
};

export const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function formatNumber(value: number, lang: Language): string {
  const formatted = new Intl.NumberFormat('en-US').format(value);
  if (lang === 'en') return formatted;
  return formatted.replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function formatSerial(num: number, lang?: Language): string {
  const padded = String(num).padStart(3, '0');
  if (lang === 'bn') {
    return `#${padded.replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d)}`;
  }
  return `#${padded}`;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateReadingMinutes(words: number): number {
  if (words === 0) return 0;
  return Math.max(1, Math.ceil(words / 200));
}

export function formatDate(date: Date | null, lang: Language): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatDateTime(date: Date | null, lang: Language): string {
  if (!date) return '—';
  return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function statusLabel(status: StoryStatus, lang: Language): string {
  if (lang === 'bn') {
    switch (status) {
      case 'pending':
        return 'নতুন';
      case 'in_review':
        return 'পড়া হয়েছে';
      case 'selected':
        return 'বাছাই';
      case 'completed':
        return 'প্রকাশিত';
      case 'rejected':
        return 'বাতিল';
    }
  }
  switch (status) {
    case 'pending':
      return 'New';
    case 'in_review':
      return 'Read';
    case 'selected':
      return 'Selected';
    case 'completed':
      return 'Published';
    case 'rejected':
      return 'Rejected';
  }
}

export const COUNTRIES: CountryOption[] = [
  { code: 'BD', name: 'Bangladesh', nameBn: 'বাংলাদেশ', nativeName: 'বাংলাদেশ', flag: '🇧🇩' },
  { code: 'IN', name: 'India', nameBn: 'ভারত', nativeName: 'हिन्दी · भारत', flag: '🇮🇳' },
  { code: 'US', name: 'United States', nameBn: 'যুক্তরাষ্ট্র', nativeName: 'English', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', nameBn: 'যুক্তরাজ্য', nativeName: 'English', flag: '🇬🇧' },
  { code: 'CA', name: 'Canada', nameBn: 'কানাডা', nativeName: 'English · Français', flag: '🇨🇦' },
  { code: 'AE', name: 'United Arab Emirates', nameBn: 'আরব আমিরাত', nativeName: 'الإمارات العربية', flag: '🇦🇪' },
  { code: 'SA', name: 'Saudi Arabia', nameBn: 'সৌদি আরব', nativeName: 'السعودية', flag: '🇸🇦' },
  { code: 'MY', name: 'Malaysia', nameBn: 'মালয়েশিয়া', nativeName: 'Bahasa Melayu', flag: '🇲🇾' },
  { code: 'SG', name: 'Singapore', nameBn: 'সিঙ্গাপুর', nativeName: 'English · 中文', flag: '🇸🇬' },
  { code: 'AU', name: 'Australia', nameBn: 'অস্ট্রেলিয়া', nativeName: 'English (AU)', flag: '🇦🇺' },
  { code: 'QA', name: 'Qatar', nameBn: 'কাতার', nativeName: 'قطر', flag: '🇶🇦' },
  { code: 'KW', name: 'Kuwait', nameBn: 'কুয়েত', nativeName: 'الكويت', flag: '🇰🇼' },
  { code: 'OM', name: 'Oman', nameBn: 'ওমান', nativeName: 'عُمان', flag: '🇴🇲' },
  { code: 'BH', name: 'Bahrain', nameBn: 'বাহরাইন', nativeName: 'البحرين', flag: '🇧🇭' },
  { code: 'IT', name: 'Italy', nameBn: 'ইতালি', nativeName: 'Italia · Italiano', flag: '🇮🇹' },
  { code: 'DE', name: 'Germany', nameBn: 'জার্মানি', nativeName: 'Deutschland', flag: '🇩🇪' },
  { code: 'FR', name: 'France', nameBn: 'ফ্রান্স', nativeName: 'Français', flag: '🇫🇷' },
  { code: 'PT', name: 'Portugal', nameBn: 'পর্তুগাল', nativeName: 'Português', flag: '🇵🇹' },
  { code: 'ES', name: 'Spain', nameBn: 'স্পেন', nativeName: 'España · Español', flag: '🇪🇸' },
  { code: 'JP', name: 'Japan', nameBn: 'জাপান', nativeName: '日本 · 日本語', flag: '🇯🇵' },
  { code: 'KR', name: 'South Korea', nameBn: 'দক্ষিণ কোরিয়া', nativeName: '대한민국 · 한국어', flag: '🇰🇷' },
  { code: 'NZ', name: 'New Zealand', nameBn: 'নিউজিল্যান্ড', nativeName: 'English · Māori', flag: '🇳🇿' },
  { code: 'PK', name: 'Pakistan', nameBn: 'পাকিস্তান', nativeName: 'پاکستان · اردو', flag: '🇵🇰' },
  { code: 'NP', name: 'Nepal', nameBn: 'নেপাল', nativeName: 'नेपाल · नेपाली', flag: '🇳🇵' },
  { code: 'LK', name: 'Sri Lanka', nameBn: 'শ্রীলঙ্কা', nativeName: 'ශ්‍රී ලංකාව · தமிழ்', flag: '🇱🇰' },
  { code: 'ID', name: 'Indonesia', nameBn: 'ইন্দোনেশিয়া', nativeName: 'Bahasa Indonesia', flag: '🇮🇩' },
  { code: 'PH', name: 'Philippines', nameBn: 'ফিলিপাইন', nativeName: 'Pilipinas · Tagalog', flag: '🇵🇭' },
  { code: 'TH', name: 'Thailand', nameBn: 'থাইল্যান্ড', nativeName: 'ประเทศไทย · ไทย', flag: '🇹🇭' },
  { code: 'VN', name: 'Vietnam', nameBn: 'ভিয়েতনাম', nativeName: 'Việt Nam', flag: '🇻🇳' },
  { code: 'CN', name: 'China', nameBn: 'চীন', nativeName: '中国 · 中文', flag: '🇨🇳' },
  { code: 'TR', name: 'Turkey', nameBn: 'তুরস্ক', nativeName: 'Türkiye · Türkçe', flag: '🇹🇷' },
  { code: 'EG', name: 'Egypt', nameBn: 'মিশর', nativeName: 'مصر · العربية', flag: '🇪🇬' },
  { code: 'ZA', name: 'South Africa', nameBn: 'দক্ষিণ আফ্রিকা', nativeName: 'English · Afrikaans', flag: '🇿🇦' },
  { code: 'SE', name: 'Sweden', nameBn: 'সুইডেন', nativeName: 'Sverige · Svenska', flag: '🇸🇪' },
  { code: 'NL', name: 'Netherlands', nameBn: 'নেদারল্যান্ডস', nativeName: 'Nederland · Dutch', flag: '🇳🇱' },
  { code: 'NO', name: 'Norway', nameBn: 'নরওয়ে', nativeName: 'Norge · Norsk', flag: '🇳🇴' },
  { code: 'CH', name: 'Switzerland', nameBn: 'সুইজারল্যান্ড', nativeName: 'Schweiz · Suisse', flag: '🇨🇭' },
  { code: 'PL', name: 'Poland', nameBn: 'পোল্যান্ড', nativeName: 'Polska · Polski', flag: '🇵🇱' },
  { code: 'RU', name: 'Russia', nameBn: 'রাশিয়া', nativeName: 'Россия · Русский', flag: '🇷🇺' },
  { code: 'BR', name: 'Brazil', nameBn: 'ব্রাজিল', nativeName: 'Brasil · Português', flag: '🇧🇷' },
  { code: 'MX', name: 'Mexico', nameBn: 'মেক্সিকো', nativeName: 'México · Español', flag: '🇲🇽' },
  { code: 'AR', name: 'Argentina', nameBn: 'আর্জেন্টিনা', nativeName: 'Español', flag: '🇦🇷' },
  { code: 'NG', name: 'Nigeria', nameBn: 'নাইজেরিয়া', nativeName: 'English · Hausa', flag: '🇳🇬' },
  { code: 'KE', name: 'Kenya', nameBn: 'কেনিয়া', nativeName: 'Kiswahili · English', flag: '🇰🇪' },
  { code: 'MA', name: 'Morocco', nameBn: 'মরক্কো', nativeName: 'المغرب · العربية', flag: '🇲🇦' },
  { code: 'IR', name: 'Iran', nameBn: 'ইরান', nativeName: 'ایران · فارسی', flag: '🇮🇷' },
  { code: 'IQ', name: 'Iraq', nameBn: 'ইরাক', nativeName: 'العراق · العربية', flag: '🇮🇶' },
  { code: 'JO', name: 'Jordan', nameBn: 'জর্ডান', nativeName: 'الأردن · العربية', flag: '🇯🇴' },
  { code: 'MV', name: 'Maldives', nameBn: 'মালদ্বীপ', nativeName: 'ދިވެހިރާއްޖެ', flag: '🇲🇻' },
  { code: 'BT', name: 'Bhutan', nameBn: 'ভুটান', nativeName: 'འབྲུག་ཡུལ།', flag: '🇧🇹' },
  { code: 'GR', name: 'Greece', nameBn: 'গ্রিস', nativeName: 'Ελλάδα · Ελληνικά', flag: '🇬🇷' },
  { code: 'RO', name: 'Romania', nameBn: 'রোমানিয়া', nativeName: 'România', flag: '🇷🇴' },
  { code: 'DK', name: 'Denmark', nameBn: 'ডেনমার্ক', nativeName: 'Danmark · Dansk', flag: '🇩🇰' },
  { code: 'FI', name: 'Finland', nameBn: 'ফিনল্যান্ড', nativeName: 'Suomi · Finnish', flag: '🇫🇮' },
  { code: 'IE', name: 'Ireland', nameBn: 'আয়ারল্যান্ড', nativeName: 'Éire · English', flag: '🇮🇪' },
  { code: 'OTHER', name: 'Other Country', nameBn: 'অন্যান্য দেশ', nativeName: 'Custom', flag: '🌍' },
];

export const COPY = {
  bn: {
    brandName: 'অশ্রুঘর',
    brandAlt: 'অশ্রুঘর',
    navSubmit: 'গল্প পাঠান',
    navProcess: 'কিভাবে হয়',
    navStatus: 'আমার গল্প',
    navSocial: 'সোশ্যাল মিডিয়া',
    navContact: 'কন্টাক্ট',
    navAdmin: 'অ্যাডমিন',
    bottomHome: 'হোম',
    bottomWrite: 'গল্প লিখুন',
    bottomSocial: 'সোশ্যাল',
    bottomContact: 'কন্টাক্ট',
    bottomProfile: 'প্রোফাইল',
    heroKicker: 'অশ্রুঘর স্টুডিও · বাংলা অ্যানিমেটেড গল্প',
    heroHeadline: 'আপনার জীবনের না-বলা গল্প, আমাদের অ্যানিমেশনে',
    heroSubtitle:
      'মনের ভেতরে জমে থাকা সত্যি ঘটনা, ভালোবাসা, হারানোর বেদনা বা জীবনের গুরুত্বপূর্ণ মোড় লিখে পাঠান। নির্বাচিত গল্পগুলো পরম যত্নে অ্যানিমেটেড ভিডিও করে আমাদের ইউটিউব চ্যানেলে প্রকাশ করা হয়।',
    heroCta: 'আপনার গল্প লিখুন',
    heroSecondaryCta: 'কীভাবে কাজ করে',
    counterSuffix: 'জন মানুষ তাদের গল্প দিয়েছেন',
    completedLabel: 'টি ভিডিও ইতিমধ্যেই প্রকাশিত',
    socialHeading: 'আমাদের সাথে যুক্ত থাকুন',
    socialSub: 'আপনার পছন্দের মাধ্যমটি বেছে নিন এবং আমাদের নতুন গল্প ও আপডেটের সাথে থাকুন।',
    chooseChannelTitle: 'কোন চ্যানেল বা পেজ খুলতে চান?',
    contactHeading: 'যোগাযোগ করুন',
    contactSub: 'সরাসরি আমাদের টিমের সাথে যোগাযোগ করতে নিচের মাধ্যমটি বেছে নিন',
    contactWhatsappTitle: 'হোয়াটসঅ্যাপ',
    contactWhatsappDesc: 'দ্রুত বার্তা ও আপডেটের জন্য সরাসরি চ্যাট করুন',
    contactWhatsappAction: 'হোয়াটসঅ্যাপে মেসেজ দিন',
    contactEmailTitle: 'ইমেইল',
    contactEmailDesc: 'বিস্তারিত বার্তা বা গল্প সংক্রান্ত প্রশ্নের জন্য লিখুন',
    contactEmailAction: 'ইমেইল পাঠান',
    contactUnavailable: 'এই যোগাযোগ মাধ্যমটি এখনো সেট করা হয়নি।',
    featuredHeading: 'প্রকাশিত নির্বাচিত পর্ব',
    featuredSub: 'দর্শকদের পাঠানো সত্যি ঘটনা থেকে তৈরি আমাদের সাম্প্রতিক অ্যানিমেটেড ভিডিও',
    watchVideo: 'ভিডিও দেখুন',
    commentsHeading: 'দর্শকদের মন্তব্য',
    commentNamePlaceholder: 'আপনার নাম',
    commentTextPlaceholder: 'ভিডিওটি কেমন লাগল লিখুন...',
    commentSubmitBtn: 'মন্তব্য পাঠান',
    commentSubmittedNote: 'ধন্যবাদ! অ্যাডমিন অনুমোদন করলে আপনার মন্তব্যটি এখানে দেখা যাবে।',
    commentEmpty: 'এখনো কোনো অনুমোদিত মন্তব্য নেই।',
    commentSignInPrompt: 'লাইক দিতে বা মন্তব্য লিখতে গুগল দিয়ে সাইন-ইন করুন।',
    likeBtn: 'পছন্দ',
    likedBtn: 'পছন্দ করেছেন',
    shareBtn: 'শেয়ার',
    shareCopied: 'লিংক কপি হয়েছে!',
    watchOnYoutube: 'ইউটিউবে লাইক ও সাবস্ক্রাইব করুন',
    backToHome: 'হোমে ফিরুন',
    profileHeading: 'আমার প্রোফাইল',
    profileSub: 'গুগল দিয়ে সাইন-ইন করলে আপনার পাঠানো সব গল্পের স্ট্যাটাস এক জায়গায় দেখতে পারবেন।',
    profileAdminBtn: 'অ্যাডমিন প্যানেল খুলুন',
    profileMemberNote: 'সাধারণ সদস্য অ্যাকাউন্ট — আপনার পাঠানো গল্পের স্ট্যাটাস নিচে দেখুন।',
    processHeading: 'একটি গল্প থেকে অ্যানিমেটেড পর্ব',
    step1Title: '১. মন খুলে লিখুন',
    step1Desc: 'কোনো শব্দের সীমা নেই। সংক্ষিপ্ত স্মৃতি হোক বা ১,০০,০০০+ শব্দের দীর্ঘ স্ক্রিপ্ট—সব নিরাপদে সংরক্ষিত থাকে।',
    step2Title: '২. সম্পাদকীয় পর্যালোচনা',
    step2Desc: 'আমাদের টিম প্রতিটি গল্প মনোযোগ দিয়ে পড়ে এবং আবেগ, মৌলিকত্ব ও চিত্রনাট্য সম্ভাবনার ভিত্তিতে বাছাই করে।',
    step3Title: '৩. অ্যানিমেশনে প্রকাশ',
    step3Desc: 'নির্বাচিত গল্পটি কণ্ঠাভিনয় ও হাতে-আঁকা অ্যানিমেশনসহ আমাদের ইউটিউব চ্যানেলে প্রকাশ করা হয়।',
    authBarTitle: 'গুগল দিয়ে সংযুক্ত থাকুন (ঐচ্ছিক)',
    authBarDesc: 'সাইন-ইন করলে নাম ও ইমেইল নিজে থেকেই বসে যাবে এবং আপনার পাঠানো গল্পগুলোর লাইভ স্ট্যাটাস দেখতে পারবেন।',
    authSignIn: 'গুগল দিয়ে সাইন-ইন',
    authSignOut: 'সাইন-আউট',
    myStoriesTitle: 'আপনার পাঠানো গল্পসমূহ',
    myStoriesEmpty: 'আপনি এখনো কোনো গল্প পাঠাননি। "গল্প লিখুন" অংশ থেকে আপনার প্রথম গল্পটি পাঠিয়ে দিন।',
    formKicker: 'সম্পূর্ণ গোপনীয় ও নিরাপদ',
    formHeading: 'আপনার গল্পটি জমা দিন',
    formSub: 'আপনার ব্যক্তিগত তথ্য (মোবাইল নম্বর, ইমেইল) কখনোই ওয়েবসাইটে দেখানো হয় না। শুধু আমাদের টিমই দেখতে পারে।',
    labelTitle: 'শিরোনাম (ঐচ্ছিক)',
    placeholderTitle: 'আপনার শিরোনামটি লিখুন',
    labelStory: 'সম্পূর্ণ গল্প লিখুন',
    placeholderStory: 'আপনার গল্প লিখুন...',
    wordsLabel: 'শব্দ',
    minReadLabel: 'মিনিট পড়া',
    draftSaved: 'ড্রাফট সেভ হয়েছে',
    clearDraft: 'মুছুন',
    longScriptNote: 'বড় স্ক্রিপ্ট শনাক্ত হয়েছে — নিরাপদে সংরক্ষিত হবে।',
    labelName: 'আপনার নাম',
    placeholderName: 'নাম লিখুন',
    labelCountry: 'দেশ',
    searchCountry: 'ইংরেজি, বাংলা বা নিজের ভাষায় দেশ লিখুন...',
    labelWhatsapp: 'মোবাইল নম্বর / হোয়াটসঅ্যাপ (ঐচ্ছিক)',
    placeholderWhatsapp: '+৮৮০ ১৭০০-০০০০০০',
    labelEmail: 'ইমেইল ঠিকানা (ঐচ্ছিক)',
    placeholderEmail: 'আপনার ইমেইল ঠিকানা লিখুন',
    labelFeedback: 'আত্মীয় কথা / ব্যক্তিগত বার্তা (ঐচ্ছিক)',
    placeholderFeedback: 'ভাইয়া, পরের ভিডিওটা কবে আনবেন? বা কোনো আত্মীয় কথা / পরামর্শ লিখুন',
    privacyQuestion: 'আপনার পরিচয় কি আমরা গোপন রাখবো না ভিডিওতে বলবো?',
    privacyKeepPrivate: 'হ্যাঁ, পরিচয় গোপন রাখুন',
    privacyAllowMention: 'না, ভিডিওতে আমার নাম বলতে পারেন',
    privacyNoteLabel: 'কিভাবে পরিচয় উল্লেখ করব বা আপনার মতামত (ঐচ্ছিক)',
    privacyNotePlaceholder: 'যেমন: শুধু আমার ডাকনাম বলবেন, অথবা শহরের নাম উল্লেখ করবেন না...',
    submitBtn: 'গল্প সাবমিট করুন',
    submittingBtn: 'গল্প নিরাপদে সংরক্ষণ করা হচ্ছে...',
    errStoryRequired: 'দয়া করে আপনার গল্পটি লিখুন (ন্যূনতম ২০ অক্ষর)।',
    errNameRequired: 'দয়া করে আপনার নাম লিখুন।',
    errSubmitFailed: 'দুঃখিত, গল্প জমা দিতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।',
    adTitle: 'গল্পটি সংরক্ষিত হয়েছে!',
    adSubtitle: 'শেষ ধাপ: আমাদের ফ্রি স্টুডিও সাপোর্ট করতে নিচের লিংকটি দেখে ফিরে আসুন। ফিরে এলেই আপনার স্বাগতম বার্তা দেখাবে।',
    adOpenBtn: 'স্পনসর লিংক খুলুন',
    adCloseBtn: 'কেটে দিয়ে এগিয়ে যান',
    adBlockedNote: 'আপনার গল্পটি ইতিমধ্যেই আমাদের সার্ভারে নিরাপদে সংরক্ষিত হয়েছে।',
    thankYouTitle: 'স্বাগতম ও অসংখ্য ধন্যবাদ!',
    thankYouStatusBtn: 'আমার গল্পের স্ট্যাটাস দেখুন',
    thankYouHomeBtn: 'হোমপেজে ফিরুন',
    footerNote: 'আপনার প্রতিটি স্মৃতি ও ব্যক্তিগত তথ্য আমাদের কাছে নিরাপদ।',
  },
  en: {
    brandName: 'Keepsyn',
    brandAlt: 'Keepsyn',
    navSubmit: 'Share Story',
    navProcess: 'How It Works',
    navStatus: 'My Stories',
    navSocial: 'Social Media',
    navContact: 'Contact',
    navAdmin: 'Admin',
    bottomHome: 'Home',
    bottomWrite: 'Write Story',
    bottomSocial: 'Social',
    bottomContact: 'Contact',
    bottomProfile: 'Profile',
    heroKicker: 'Keepsyn Studio · Animated Life Stories',
    heroHeadline: 'Your untold life story, brought to life in animation',
    heroSubtitle:
      'Share the real moment that changed you — love, loss, quiet resilience, or an unforgettable turning point. Selected stories are crafted into heartfelt animated episodes on our YouTube channels.',
    heroCta: 'Write Your Story',
    heroSecondaryCta: 'How It Works',
    counterSuffix: 'people have shared their stories',
    completedLabel: 'animated episodes completed',
    socialHeading: 'Stay connected with our studio',
    socialSub: 'Choose your favorite platform to explore our latest stories and updates.',
    chooseChannelTitle: 'Choose a channel or page',
    contactHeading: 'Contact our studio',
    contactSub: 'Choose a direct channel below to reach our editorial team',
    contactWhatsappTitle: 'WhatsApp',
    contactWhatsappDesc: 'Chat directly with our studio for quick messages',
    contactWhatsappAction: 'Message on WhatsApp',
    contactEmailTitle: 'Email',
    contactEmailDesc: 'Write to us for detailed inquiries or story questions',
    contactEmailAction: 'Send Email',
    contactUnavailable: 'This contact option is not configured yet.',
    featuredHeading: 'Featured episodes',
    featuredSub: 'Recent animated stories brought to life from viewer submissions',
    watchVideo: 'Watch episode',
    commentsHeading: 'Viewer comments',
    commentNamePlaceholder: 'Your name',
    commentTextPlaceholder: 'Share your thoughts on this episode...',
    commentSubmitBtn: 'Post comment',
    commentSubmittedNote: 'Thank you! Your comment will appear here after admin approval.',
    commentEmpty: 'No approved comments yet.',
    commentSignInPrompt: 'Sign in with Google to like or post a comment.',
    likeBtn: 'Like',
    likedBtn: 'Liked',
    shareBtn: 'Share',
    shareCopied: 'Link copied!',
    watchOnYoutube: 'Like & subscribe on YouTube',
    backToHome: 'Back to Home',
    profileHeading: 'Your Profile',
    profileSub: 'Sign in with Google to track the live status of every story you submit.',
    profileAdminBtn: 'Open Admin Dashboard',
    profileMemberNote: 'Member account — view the live status of your submitted stories below.',
    processHeading: 'From a private memory to an animated film',
    step1Title: '01. Write freely',
    step1Desc: 'No word limits. Submit a quiet memory or a 100,000+ word full script with automatic local draft saving.',
    step2Title: '02. Editorial review',
    step2Desc: 'Our team reads every submission carefully, weighing emotional depth, originality, and visual storytelling potential.',
    step3Title: '03. Animated premiere',
    step3Desc: 'Selected stories receive voiceover narration and custom animation on Keepsyn or Ashrughor YouTube.',
    authBarTitle: 'Stay connected with Google (optional)',
    authBarDesc: 'Sign in to auto-fill your details and track the live review status of every story you submit.',
    authSignIn: 'Sign in with Google',
    authSignOut: 'Sign Out',
    myStoriesTitle: 'Your submitted stories',
    myStoriesEmpty: 'You have not submitted a story yet. Share your first story from Write Story.',
    formKicker: 'Private & confidential submission',
    formHeading: 'Submit your story',
    formSub: 'Your contact details (phone, email) and full story are never exposed publicly. Only our studio editors can view them.',
    labelTitle: 'Title (optional)',
    placeholderTitle: 'Write your story title',
    labelStory: 'Write full story',
    placeholderStory: 'Write your story...',
    wordsLabel: 'words',
    minReadLabel: 'min read',
    draftSaved: 'Draft saved',
    clearDraft: 'Clear',
    longScriptNote: 'Long manuscript detected — safely stored in chunks.',
    labelName: 'Your name',
    placeholderName: 'Enter name',
    labelCountry: 'Country',
    searchCountry: 'Search in English or native language...',
    labelWhatsapp: 'Mobile / WhatsApp number (optional)',
    placeholderWhatsapp: '+1 555 000 0000',
    labelEmail: 'Email address (optional)',
    placeholderEmail: 'name@example.com',
    labelFeedback: 'Relation / personal note (optional)',
    placeholderFeedback: 'Share any relation/context note, when you would like the video, or feedback',
    privacyQuestion: 'Should we keep your identity private or mention it in the video?',
    privacyKeepPrivate: 'Yes, keep my identity private',
    privacyAllowMention: 'No, you may mention my name in the video',
    privacyNoteLabel: 'How should we credit/mention you, or any preference? (optional)',
    privacyNotePlaceholder: 'e.g., Use only my first name, or omit city details...',
    submitBtn: 'Submit Story',
    submittingBtn: 'Saving your story safely...',
    errStoryRequired: 'Please share your story (at least 20 characters).',
    errNameRequired: 'Please enter your name.',
    errSubmitFailed: 'Unable to submit your story right now. Please try again.',
    adTitle: 'Your story is safely saved!',
    adSubtitle: 'Final step: open our optional sponsor link to support free storytelling, or continue straight to confirmation.',
    adOpenBtn: 'Open Sponsor Link & Continue',
    adCloseBtn: 'Close & Continue',
    adBlockedNote: 'Even if an ad-blocker is active, your story is already stored safely. Click below to finish.',
    thankYouTitle: 'Thank you so much!',
    thankYouStatusBtn: 'View My Story Status',
    thankYouHomeBtn: 'Back to Home',
    footerNote: 'Every personal memory and contact detail is kept strictly private.',
  },
} as const;
