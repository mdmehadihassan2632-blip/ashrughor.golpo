export type Language = 'bn' | 'en';

export type StoryStatus = 'pending' | 'in_review' | 'selected' | 'completed' | 'rejected';

export type RecommendedChannel = 'ashrughor' | 'keepsyn' | 'unassigned';

export type SocialPlatform = 'youtube' | 'facebook' | 'tiktok' | 'instagram' | 'x' | 'website';

export type BottomNavTab = 'home' | 'write' | 'social' | 'contact' | 'profile';

export type CommentStatus = 'pending' | 'approved' | 'hidden';

export interface SocialLinkItem {
  id: string;
  name: string;
  url: string;
}

export type MultiSocialLinks = Record<SocialPlatform, SocialLinkItem[]>;

export interface SocialLinksByLang {
  bn: MultiSocialLinks;
  en: MultiSocialLinks;
}

export interface VisibilitySettings {
  homeHero: boolean;
  homeCounter: boolean;
  homeFeatured: boolean;
  socialYoutube: boolean;
  socialFacebook: boolean;
  socialTiktok: boolean;
  socialInstagram: boolean;
  socialX: boolean;
  socialWebsite: boolean;
}

export interface PublishedVideo {
  id: string;
  slug: string;
  youtubeUrl: string;
  youtubeId: string;
  youtubeUrlEn?: string;
  youtubeIdEn?: string;
  titleBn: string;
  titleEn: string;
  channel: 'ashrughor' | 'keepsyn';
  featuredOnHome: boolean;
  published: boolean;
  order: number;
  likeCount: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface UserVideoLibraryItem {
  videoId: string;
  liked?: boolean;
  saved?: boolean;
  offlineSaved?: boolean;
  updatedAt: Date | null;
}

export interface VideoComment {
  id: string;
  videoId: string;
  videoTitle?: string;
  authorUid?: string;
  authorName: string;
  text: string;
  status: CommentStatus;
  adminReply?: string;
  adminRepliedAt?: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface VideoViewRecord {
  id: string;
  videoId: string;
  visitId: string;
  viewerUid?: string;
  viewerName?: string;
  country: string;
  device: 'Mobile' | 'Tablet' | 'Desktop' | 'TV';
  watchSeconds: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface VideoLikerRecord {
  uid: string;
  createdAt: Date | null;
}

export interface StoryRecord {
  id: string;
  serialNumber: number;
  title: string;
  preview: string;
  wordCount: number;
  charCount: number;
  chunkCount: number;
  language: Language;
  submitterName: string;
  submitterUid?: string;
  country: string;
  countryCode: string;
  ipRegion?: string;
  whatsapp?: string;
  email?: string;
  feedback?: string;
  keepIdentityPrivate?: boolean;
  identityNote?: string;
  status: StoryStatus;
  aiRating: number; // 0 = unrated, 1-5 stars
  aiRecommendedChannel: RecommendedChannel;
  aiSummary?: string;
  aiEmotionalHook?: string;
  aiGenre?: string;
  adminNotes?: string;
  deleteRequested?: boolean;
  deleteReason?: string;
  deleteRequestedAt?: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface PublicStats {
  totalStories: number;
  videosCompleted: number;
  updatedAt: Date | null;
}

export interface PublicSettings {
  monetagEnabled: boolean;
  monetagDirectLink: string;
  monetagLinks: string[]; // 20-slot Monetag rotation array
  youtubeAshrughor: string;
  youtubeKeepsyn: string;
  facebookUrl: string;
  instagramUrl: string;
  xUrl: string;
  tiktokUrl: string;
  socialLinks: MultiSocialLinks;
  socialLinksByLang: SocialLinksByLang;
  visibility: VisibilitySettings;
  whatsappNumber: string;
  contactEmailBd: string;
  contactEmailIntl: string;
  thankYouBn: string;
  thankYouEn: string;
  updatedAt: Date | null;
}

export interface VisitorLog {
  id: string;
  country: string;
  countryCode: string;
  lang: Language;
  device: 'Mobile' | 'Tablet' | 'Desktop' | 'TV';
  referrer: string;
  dateKey: string;
  submittedStory?: boolean;
  submittedStoryId?: string;
  videosWatchedCount?: number;
  createdAt: Date | null;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  country: string;
  storyCount: number;
  createdAt: Date | null;
  lastLoginAt: Date | null;
}

export interface GeoInfo {
  country: string;
  countryCode: string;
  region: string;
}

export interface AIReviewResult {
  rating: number;
  recommendedChannel: 'ashrughor' | 'keepsyn';
  summary: string;
  emotionalHook: string;
  genre: string;
  chunkedAnalysis?: boolean;
  analyzedAt: string;
}

export interface CountryOption {
  code: string;
  name: string;
  nameBn: string;
  nativeName?: string;
  flag?: string;
}
