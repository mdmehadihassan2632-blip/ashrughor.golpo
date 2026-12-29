import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  countWords,
  createEmptyMonetagSlots,
  createEmptySocialGroup,
  DEFAULT_MONETAG_LINKS,
  DEFAULT_SETTINGS,
  DEFAULT_THANK_YOU_BN,
  DEFAULT_THANK_YOU_EN,
  DEFAULT_VISIBILITY,
} from '../constants/i18n';
import type {
  AIReviewResult,
  CommentStatus,
  GeoInfo,
  Language,
  MultiSocialLinks,
  PublicSettings,
  PublicStats,
  PublishedVideo,
  SocialLinkItem,
  SocialLinksByLang,
  SocialPlatform,
  StoryRecord,
  StoryStatus,
  UserProfile,
  UserVideoLibraryItem,
  VideoComment,
  VideoLikerRecord,
  VideoViewRecord,
  VisibilitySettings,
  VisitorLog,
} from '../types';
import { detectDeviceType, detectReferrerLabel } from './geo';

const CHUNK_CHAR_LIMIT = 80000;

function toDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function splitStoryIntoChunks(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < trimmed.length) {
    let end = Math.min(cursor + CHUNK_CHAR_LIMIT, trimmed.length);
    if (end < trimmed.length) {
      const nl = trimmed.lastIndexOf('\n', end);
      if (nl > cursor + CHUNK_CHAR_LIMIT * 0.8) {
        end = nl + 1;
      } else {
        const sp = trimmed.lastIndexOf(' ', end);
        if (sp > cursor + CHUNK_CHAR_LIMIT * 0.8) {
          end = sp + 1;
        }
      }
    }
    const piece = trimmed.slice(cursor, end);
    if (piece.length > 0) chunks.push(piece);
    cursor = end;
  }
  return chunks.slice(0, 199);
}

function mapStoryDoc(id: string, data: Record<string, unknown>): StoryRecord {
  const rawStatus = String(data.status || 'pending');
  const validStatus: StoryStatus = (
    ['pending', 'in_review', 'selected', 'completed', 'rejected'].includes(rawStatus)
      ? rawStatus
      : 'pending'
  ) as StoryStatus;

  return {
    id,
    serialNumber: Number(data.serialNumber) || 1,
    title: String(data.title || ''),
    preview: String(data.preview || ''),
    wordCount: Number(data.wordCount) || 0,
    charCount: Number(data.charCount) || 0,
    chunkCount: Number(data.chunkCount) || 1,
    language: data.language === 'bn' ? 'bn' : 'en',
    submitterName: String(data.submitterName || ''),
    submitterUid: data.submitterUid ? String(data.submitterUid) : undefined,
    country: String(data.country || 'Unknown'),
    countryCode: String(data.countryCode || 'US'),
    ipRegion: data.ipRegion ? String(data.ipRegion) : undefined,
    whatsapp: data.whatsapp ? String(data.whatsapp) : undefined,
    email: data.email ? String(data.email) : undefined,
    feedback: data.feedback ? String(data.feedback) : undefined,
    keepIdentityPrivate:
      typeof data.keepIdentityPrivate === 'boolean' ? data.keepIdentityPrivate : undefined,
    identityNote: data.identityNote ? String(data.identityNote) : undefined,
    status: validStatus,
    aiRating: Number(data.aiRating) || 0,
    aiRecommendedChannel: (['ashrughor', 'keepsyn', 'unassigned'].includes(
      String(data.aiRecommendedChannel)
    )
      ? String(data.aiRecommendedChannel)
      : 'unassigned') as StoryRecord['aiRecommendedChannel'],
    aiSummary: data.aiSummary ? String(data.aiSummary) : undefined,
    aiEmotionalHook: data.aiEmotionalHook ? String(data.aiEmotionalHook) : undefined,
    aiGenre: data.aiGenre ? String(data.aiGenre) : undefined,
    adminNotes: data.adminNotes ? String(data.adminNotes) : '',
    deleteRequested: Boolean(data.deleteRequested),
    deleteReason: data.deleteReason ? String(data.deleteReason) : '',
    deleteRequestedAt: toDate(data.deleteRequestedAt),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapVideoDoc(id: string, data: Record<string, unknown>): PublishedVideo {
  const youtubeId = String(data.youtubeId || '');
  const slug = String(data.slug || '').trim() || id;
  return {
    id,
    slug,
    youtubeUrl: String(data.youtubeUrl || ''),
    youtubeId,
    youtubeUrlEn: data.youtubeUrlEn ? String(data.youtubeUrlEn) : '',
    youtubeIdEn: data.youtubeIdEn ? String(data.youtubeIdEn) : '',
    titleBn: String(data.titleBn || ''),
    titleEn: String(data.titleEn || ''),
    channel: data.channel === 'keepsyn' ? 'keepsyn' : 'ashrughor',
    featuredOnHome: Boolean(data.featuredOnHome),
    published: Boolean(data.published),
    order: Number(data.order) || 0,
    likeCount: Math.max(0, Number(data.likeCount) || 0),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapCommentDoc(id: string, data: Record<string, unknown>): VideoComment {
  const s = String(data.status || 'approved');
  return {
    id,
    videoId: String(data.videoId || ''),
    authorUid: data.authorUid ? String(data.authorUid) : undefined,
    authorName: String(data.authorName || ''),
    text: String(data.text || ''),
    status: (['pending', 'approved', 'hidden'].includes(s) ? s : 'approved') as CommentStatus,
    adminReply: data.adminReply ? String(data.adminReply) : '',
    adminRepliedAt: toDate(data.adminRepliedAt),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

// ---------------------------------------------------------------------------
// Public Counters & Settings
// ---------------------------------------------------------------------------
export function subscribePublicStats(
  onUpdate: (stats: PublicStats) => void
): Unsubscribe {
  const ref = doc(db, 'stats', 'public');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ totalStories: 0, videosCompleted: 0, updatedAt: null });
        return;
      }
      const data = snap.data();
      onUpdate({
        totalStories: Number(data.totalStories) || 0,
        videosCompleted: Number(data.videosCompleted) || 0,
        updatedAt: toDate(data.updatedAt),
      });
    },
    (error) => {
      console.warn('Unable to subscribe to stats/public:', error.message);
      onUpdate({ totalStories: 0, videosCompleted: 0, updatedAt: null });
    }
  );
}

function sanitizeLinkArray(raw: unknown, fallback: SocialLinkItem[]): SocialLinkItem[] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .slice(0, 20)
    .map((item, idx) => {
      if (!item || typeof item !== 'object') return null;
      const obj = item as Record<string, unknown>;
      const url = String(obj.url || '').trim().slice(0, 500);
      const name = String(obj.name || '').trim().slice(0, 80);
      const id = String(obj.id || `lnk_${idx}_${Date.now().toString(36)}`).slice(0, 64);
      if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) return null;
      return { id, name: name || url, url };
    })
    .filter((x): x is SocialLinkItem => Boolean(x));
}

function sanitizeSocialGroup(raw: unknown, fallback: MultiSocialLinks): MultiSocialLinks {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    youtube: sanitizeLinkArray(obj.youtube, fallback.youtube),
    facebook: sanitizeLinkArray(obj.facebook, fallback.facebook),
    tiktok: sanitizeLinkArray(obj.tiktok, fallback.tiktok),
    instagram: sanitizeLinkArray(obj.instagram, fallback.instagram),
    x: sanitizeLinkArray(obj.x, fallback.x),
    website: sanitizeLinkArray(obj.website, fallback.website),
  };
}

function sanitizeVisibility(raw: unknown): VisibilitySettings {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    homeHero: typeof obj.homeHero === 'boolean' ? obj.homeHero : DEFAULT_VISIBILITY.homeHero,
    homeCounter: typeof obj.homeCounter === 'boolean' ? obj.homeCounter : DEFAULT_VISIBILITY.homeCounter,
    homeFeatured: typeof obj.homeFeatured === 'boolean' ? obj.homeFeatured : DEFAULT_VISIBILITY.homeFeatured,
    socialYoutube: typeof obj.socialYoutube === 'boolean' ? obj.socialYoutube : DEFAULT_VISIBILITY.socialYoutube,
    socialFacebook: typeof obj.socialFacebook === 'boolean' ? obj.socialFacebook : DEFAULT_VISIBILITY.socialFacebook,
    socialTiktok: typeof obj.socialTiktok === 'boolean' ? obj.socialTiktok : DEFAULT_VISIBILITY.socialTiktok,
    socialInstagram: typeof obj.socialInstagram === 'boolean' ? obj.socialInstagram : DEFAULT_VISIBILITY.socialInstagram,
    socialX: typeof obj.socialX === 'boolean' ? obj.socialX : DEFAULT_VISIBILITY.socialX,
    socialWebsite: typeof obj.socialWebsite === 'boolean' ? obj.socialWebsite : DEFAULT_VISIBILITY.socialWebsite,
  };
}

function normalizeMonetagSlots(raw: unknown, legacySingle: string): string[] {
  const slots = createEmptyMonetagSlots();
  if (Array.isArray(raw)) {
    raw.slice(0, 20).forEach((val, idx) => {
      if (typeof val === 'string') {
        slots[idx] = val.trim().slice(0, 500);
      }
    });
  }
  if (!slots.some(Boolean) && legacySingle.trim()) {
    slots[0] = legacySingle.trim().slice(0, 500);
  }
  if (!slots.some(Boolean)) {
    return [...DEFAULT_MONETAG_LINKS];
  }
  return slots;
}

export async function fetchPublicSettings(): Promise<PublicSettings> {
  const path = 'settings/public';
  try {
    const snap = await getDoc(doc(db, 'settings', 'public'));
    if (!snap.exists()) return DEFAULT_SETTINGS;
    const d = snap.data();

    const legacySingle = String(d.monetagDirectLink || '');
    const legacyYt: SocialLinkItem[] = [];
    if (d.youtubeAshrughor) {
      legacyYt.push({
        id: 'yt_ashrughor',
        name: 'অশ্রুঘর',
        url: String(d.youtubeAshrughor),
      });
    }
    if (d.youtubeKeepsyn) {
      legacyYt.push({
        id: 'yt_keepsyn',
        name: 'Keepsyn',
        url: String(d.youtubeKeepsyn),
      });
    }

    const legacyFallback: MultiSocialLinks = {
      youtube: legacyYt,
      facebook: d.facebookUrl
        ? [{ id: 'fb_main', name: 'Facebook', url: String(d.facebookUrl) }]
        : [],
      tiktok: d.tiktokUrl
        ? [{ id: 'tt_main', name: 'TikTok', url: String(d.tiktokUrl) }]
        : [],
      instagram: d.instagramUrl
        ? [{ id: 'ig_main', name: 'Instagram', url: String(d.instagramUrl) }]
        : [],
      x: d.xUrl
        ? [{ id: 'x_main', name: 'X', url: String(d.xUrl) }]
        : [],
      website: [],
    };

    const socialLinks = sanitizeSocialGroup(d.socialLinks, legacyFallback);
    const rawByLang =
      d.socialLinksByLang && typeof d.socialLinksByLang === 'object'
        ? (d.socialLinksByLang as Record<string, unknown>)
        : null;

    const socialLinksByLang: SocialLinksByLang = rawByLang
      ? {
          bn: sanitizeSocialGroup(rawByLang.bn, socialLinks),
          en: sanitizeSocialGroup(rawByLang.en, socialLinks),
        }
      : {
          bn: {
            youtube: [...socialLinks.youtube],
            facebook: [...socialLinks.facebook],
            tiktok: [...socialLinks.tiktok],
            instagram: [...socialLinks.instagram],
            x: [...socialLinks.x],
            website: [...socialLinks.website],
          },
          en: {
            youtube: [...socialLinks.youtube],
            facebook: [...socialLinks.facebook],
            tiktok: [...socialLinks.tiktok],
            instagram: [...socialLinks.instagram],
            x: [...socialLinks.x],
            website: [...socialLinks.website],
          },
        };

    return {
      monetagEnabled: Boolean(d.monetagEnabled),
      monetagDirectLink: legacySingle,
      monetagLinks: normalizeMonetagSlots(d.monetagLinks, legacySingle),
      youtubeAshrughor: String(d.youtubeAshrughor || socialLinksByLang.bn.youtube[0]?.url || ''),
      youtubeKeepsyn: String(d.youtubeKeepsyn || socialLinksByLang.en.youtube[0]?.url || ''),
      facebookUrl: String(d.facebookUrl || socialLinksByLang.bn.facebook[0]?.url || ''),
      instagramUrl: String(d.instagramUrl || socialLinksByLang.bn.instagram[0]?.url || ''),
      xUrl: String(d.xUrl || ''),
      tiktokUrl: String(d.tiktokUrl || socialLinksByLang.bn.tiktok[0]?.url || ''),
      socialLinks,
      socialLinksByLang,
      visibility: sanitizeVisibility(d.visibility),
      whatsappNumber: String(d.whatsappNumber ?? DEFAULT_SETTINGS.whatsappNumber),
      contactEmailBd: String(d.contactEmailBd ?? DEFAULT_SETTINGS.contactEmailBd),
      contactEmailIntl: String(d.contactEmailIntl ?? DEFAULT_SETTINGS.contactEmailIntl),
      thankYouBn: String(d.thankYouBn || DEFAULT_THANK_YOU_BN),
      thankYouEn: String(d.thankYouEn || DEFAULT_THANK_YOU_EN),
      updatedAt: toDate(d.updatedAt),
    };
  } catch (error) {
    console.warn(`Could not load ${path}, using defaults:`, error);
    return DEFAULT_SETTINGS;
  }
}

export function subscribePublicSettings(
  onUpdate: (settings: PublicSettings) => void
): Unsubscribe {
  const ref = doc(db, 'settings', 'public');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(DEFAULT_SETTINGS);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      const legacySingle = String(d.monetagDirectLink || '');
      const fallbackGroup: MultiSocialLinks = {
        youtube: [
          d.youtubeAshrughor ? { id: 'yt_bn', name: 'Ashrughor', url: String(d.youtubeAshrughor) } : null,
          d.youtubeKeepsyn ? { id: 'yt_en', name: 'Keepsyn', url: String(d.youtubeKeepsyn) } : null,
        ].filter((x): x is SocialLinkItem => Boolean(x)),
        facebook: d.facebookUrl ? [{ id: 'fb_1', name: 'Facebook', url: String(d.facebookUrl) }] : [],
        tiktok: d.tiktokUrl ? [{ id: 'tt_1', name: 'TikTok', url: String(d.tiktokUrl) }] : [],
        instagram: d.instagramUrl ? [{ id: 'ig_1', name: 'Instagram', url: String(d.instagramUrl) }] : [],
        x: d.xUrl ? [{ id: 'x_1', name: 'X', url: String(d.xUrl) }] : [],
        website: [],
      };
      const socialLinks = sanitizeSocialGroup(d.socialLinks, fallbackGroup);
      const rawByLang =
        d.socialLinksByLang && typeof d.socialLinksByLang === 'object'
          ? (d.socialLinksByLang as Record<string, unknown>)
          : null;
      const socialLinksByLang: SocialLinksByLang = rawByLang
        ? {
            bn: sanitizeSocialGroup(rawByLang.bn, createEmptySocialGroup()),
            en: sanitizeSocialGroup(rawByLang.en, createEmptySocialGroup()),
          }
        : {
            bn: { ...socialLinks },
            en: { ...socialLinks },
          };
      onUpdate({
        monetagEnabled: Boolean(d.monetagEnabled),
        monetagDirectLink: legacySingle,
        monetagLinks: normalizeMonetagSlots(d.monetagLinks, legacySingle),
        youtubeAshrughor: String(d.youtubeAshrughor || socialLinksByLang.bn.youtube[0]?.url || ''),
        youtubeKeepsyn: String(d.youtubeKeepsyn || socialLinksByLang.en.youtube[0]?.url || ''),
        facebookUrl: String(d.facebookUrl || socialLinksByLang.bn.facebook[0]?.url || ''),
        instagramUrl: String(d.instagramUrl || socialLinksByLang.bn.instagram[0]?.url || ''),
        xUrl: String(d.xUrl || ''),
        tiktokUrl: String(d.tiktokUrl || socialLinksByLang.bn.tiktok[0]?.url || ''),
        socialLinks,
        socialLinksByLang,
        visibility: sanitizeVisibility(d.visibility),
        whatsappNumber: String(d.whatsappNumber ?? DEFAULT_SETTINGS.whatsappNumber),
        contactEmailBd: String(d.contactEmailBd ?? DEFAULT_SETTINGS.contactEmailBd),
        contactEmailIntl: String(d.contactEmailIntl ?? DEFAULT_SETTINGS.contactEmailIntl),
        thankYouBn: String(d.thankYouBn || DEFAULT_THANK_YOU_BN),
        thankYouEn: String(d.thankYouEn || DEFAULT_THANK_YOU_EN),
        updatedAt: toDate(d.updatedAt),
      });
    },
    (error) => {
      console.warn('Unable to subscribe to settings/public:', error.message);
    }
  );
}

export async function savePublicSettings(settings: Omit<PublicSettings, 'updatedAt'>): Promise<void> {
  const path = 'settings/public';
  const cleanSlots = Array.from({ length: 20 }, (_, i) =>
    String(settings.monetagLinks?.[i] || '').trim().slice(0, 500)
  );
  const cleanPlatform = (group: MultiSocialLinks | undefined, platform: SocialPlatform): SocialLinkItem[] =>
    sanitizeLinkArray(group?.[platform], []).map((item) => ({
      id: item.id,
      name: item.name,
      url: item.url,
    }));

  const cleanedBn: MultiSocialLinks = {
    youtube: cleanPlatform(settings.socialLinksByLang?.bn, 'youtube'),
    facebook: cleanPlatform(settings.socialLinksByLang?.bn, 'facebook'),
    tiktok: cleanPlatform(settings.socialLinksByLang?.bn, 'tiktok'),
    instagram: cleanPlatform(settings.socialLinksByLang?.bn, 'instagram'),
    x: cleanPlatform(settings.socialLinksByLang?.bn, 'x'),
    website: cleanPlatform(settings.socialLinksByLang?.bn, 'website'),
  };
  const cleanedEn: MultiSocialLinks = {
    youtube: cleanPlatform(settings.socialLinksByLang?.en, 'youtube'),
    facebook: cleanPlatform(settings.socialLinksByLang?.en, 'facebook'),
    tiktok: cleanPlatform(settings.socialLinksByLang?.en, 'tiktok'),
    instagram: cleanPlatform(settings.socialLinksByLang?.en, 'instagram'),
    x: cleanPlatform(settings.socialLinksByLang?.en, 'x'),
    website: cleanPlatform(settings.socialLinksByLang?.en, 'website'),
  };

  const primarySocial: MultiSocialLinks = {
    youtube: cleanedBn.youtube.length ? cleanedBn.youtube : cleanedEn.youtube,
    facebook: cleanedBn.facebook.length ? cleanedBn.facebook : cleanedEn.facebook,
    tiktok: cleanedBn.tiktok.length ? cleanedBn.tiktok : cleanedEn.tiktok,
    instagram: cleanedBn.instagram.length ? cleanedBn.instagram : cleanedEn.instagram,
    x: cleanedBn.x.length ? cleanedBn.x : cleanedEn.x,
    website: cleanedBn.website.length ? cleanedBn.website : cleanedEn.website,
  };

  const cleanedVisibility = sanitizeVisibility(settings.visibility);

  try {
    await setDoc(doc(db, 'settings', 'public'), {
      monetagEnabled: Boolean(settings.monetagEnabled),
      monetagDirectLink: (cleanSlots.find(Boolean) || settings.monetagDirectLink || '').trim().slice(0, 500),
      monetagLinks: cleanSlots,
      youtubeAshrughor: (cleanedBn.youtube[0]?.url || '').trim().slice(0, 500),
      youtubeKeepsyn: (cleanedEn.youtube[0]?.url || cleanedBn.youtube[1]?.url || '').trim().slice(0, 500),
      facebookUrl: (primarySocial.facebook[0]?.url || '').trim().slice(0, 500),
      instagramUrl: (primarySocial.instagram[0]?.url || '').trim().slice(0, 500),
      xUrl: (primarySocial.x[0]?.url || settings.xUrl || '').trim().slice(0, 500),
      tiktokUrl: (primarySocial.tiktok[0]?.url || '').trim().slice(0, 500),
      socialLinks: primarySocial,
      socialLinksByLang: {
        bn: cleanedBn,
        en: cleanedEn,
      },
      visibility: cleanedVisibility,
      whatsappNumber: (settings.whatsappNumber || '').trim().slice(0, 40),
      contactEmailBd: (settings.contactEmailBd || '').trim().slice(0, 160),
      contactEmailIntl: (settings.contactEmailIntl || '').trim().slice(0, 160),
      thankYouBn: settings.thankYouBn.trim().slice(0, 1500),
      thankYouEn: settings.thankYouEn.trim().slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function getEmptySocialByLang(): SocialLinksByLang {
  return {
    bn: createEmptySocialGroup(),
    en: createEmptySocialGroup(),
  };
}

// ---------------------------------------------------------------------------
// Published Videos (PII-free public collection)
// ---------------------------------------------------------------------------
export async function fetchPublishedVideos(includeUnpublished = false): Promise<PublishedVideo[]> {
  const path = 'publishedVideos';
  try {
    const q = includeUnpublished
      ? query(collection(db, path), orderBy('createdAt', 'desc'), limit(200))
      : query(collection(db, path), where('published', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapVideoDoc(d.id, d.data()))
      .sort((a, b) => {
        if (a.order !== b.order) return a.order - b.order;
        return (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0);
      });
  } catch (error) {
    if (!includeUnpublished) {
      console.warn('Could not load publishedVideos:', error);
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface SaveVideoInput {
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
}

export async function fetchVideoBySlug(slug: string): Promise<PublishedVideo | null> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return null;
  try {
    const qSlug = query(
      collection(db, 'publishedVideos'),
      where('published', '==', true),
      where('slug', '==', cleanSlug),
      limit(1)
    );
    const snap = await getDocs(qSlug);
    if (!snap.empty) {
      const d = snap.docs[0];
      return mapVideoDoc(d.id, d.data());
    }
    const direct = await getDoc(doc(db, 'publishedVideos', cleanSlug));
    if (direct.exists() && direct.data().published === true) {
      return mapVideoDoc(direct.id, direct.data());
    }
    return null;
  } catch (error) {
    console.warn('Could not load video by slug:', error);
    return null;
  }
}

export async function createPublishedVideo(input: SaveVideoInput): Promise<string> {
  const id = generateId('vid');
  const path = `publishedVideos/${id}`;
  const cleanSlug = input.slug.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
  const cleanUrlEn = (input.youtubeUrlEn || '').trim().slice(0, 500);
  const cleanIdEn = (input.youtubeIdEn || '').trim().slice(0, 11);
  try {
    await setDoc(doc(db, 'publishedVideos', id), {
      slug: cleanSlug,
      youtubeUrl: input.youtubeUrl.trim().slice(0, 500),
      youtubeId: input.youtubeId.trim().slice(0, 11),
      youtubeUrlEn: cleanUrlEn,
      youtubeIdEn: cleanIdEn,
      titleBn: input.titleBn.trim().slice(0, 200),
      titleEn: input.titleEn.trim().slice(0, 200),
      channel: input.channel === 'keepsyn' ? 'keepsyn' : 'ashrughor',
      featuredOnHome: Boolean(input.featuredOnHome),
      published: Boolean(input.published),
      order: Math.max(0, Math.round(Number(input.order) || 0)),
      likeCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePublishedVideo(id: string, input: Partial<SaveVideoInput>): Promise<void> {
  const path = `publishedVideos/${id}`;
  const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (input.slug !== undefined) {
    patch.slug = input.slug.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 80);
  }
  if (input.youtubeUrl !== undefined) patch.youtubeUrl = input.youtubeUrl.trim().slice(0, 500);
  if (input.youtubeId !== undefined) patch.youtubeId = input.youtubeId.trim().slice(0, 11);
  if (input.youtubeUrlEn !== undefined) patch.youtubeUrlEn = input.youtubeUrlEn.trim().slice(0, 500);
  if (input.youtubeIdEn !== undefined) patch.youtubeIdEn = input.youtubeIdEn.trim().slice(0, 11);
  if (input.titleBn !== undefined) patch.titleBn = input.titleBn.trim().slice(0, 200);
  if (input.titleEn !== undefined) patch.titleEn = input.titleEn.trim().slice(0, 200);
  if (input.channel !== undefined) patch.channel = input.channel === 'keepsyn' ? 'keepsyn' : 'ashrughor';
  if (input.featuredOnHome !== undefined) patch.featuredOnHome = Boolean(input.featuredOnHome);
  if (input.published !== undefined) patch.published = Boolean(input.published);
  if (input.order !== undefined) patch.order = Math.max(0, Math.round(Number(input.order) || 0));

  try {
    await updateDoc(doc(db, 'publishedVideos', id), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePublishedVideo(id: string): Promise<void> {
  const path = `publishedVideos/${id}`;
  try {
    await deleteDoc(doc(db, 'publishedVideos', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Video Likes (per-user atomic subcollection)
// ---------------------------------------------------------------------------
export async function hasUserLikedVideo(videoId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'publishedVideos', videoId, 'likes', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleVideoLike(
  videoId: string,
  uid: string,
  currentlyLiked: boolean
): Promise<boolean> {
  const likeRef = doc(db, 'publishedVideos', videoId, 'likes', uid);
  const videoRef = doc(db, 'publishedVideos', videoId);
  const batch = writeBatch(db);
  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(videoRef, { likeCount: increment(-1) });
  } else {
    batch.set(likeRef, { uid, createdAt: serverTimestamp() });
    batch.update(videoRef, { likeCount: increment(1) });
  }
  try {
    await batch.commit();
    // Mirror liked flag in per-user videoLibrary for Profile quick access
    try {
      await setDoc(
        doc(db, 'users', uid, 'videoLibrary', videoId),
        { videoId, liked: !currentlyLiked, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch {
      // Non-fatal mirror write
    }
    return !currentlyLiked;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `publishedVideos/${videoId}/likes/${uid}`);
  }
}

// ---------------------------------------------------------------------------
// Per-user Video Library (Liked / Saved / In-App Offline)
// ---------------------------------------------------------------------------
export async function fetchUserVideoLibrary(uid: string): Promise<UserVideoLibraryItem[]> {
  if (!uid) return [];
  try {
    const q = query(collection(db, 'users', uid, 'videoLibrary'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        videoId: d.id,
        liked: Boolean(data.liked),
        saved: Boolean(data.saved),
        offlineSaved: Boolean(data.offlineSaved),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    console.warn('Could not load user videoLibrary:', error);
    return [];
  }
}

export async function fetchUserVideoLibraryItem(
  uid: string,
  videoId: string
): Promise<UserVideoLibraryItem | null> {
  if (!uid || !videoId) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'videoLibrary', videoId));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      videoId,
      liked: Boolean(data.liked),
      saved: Boolean(data.saved),
      offlineSaved: Boolean(data.offlineSaved),
      updatedAt: toDate(data.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function setUserVideoLibraryFlag(
  uid: string,
  videoId: string,
  patch: Partial<Pick<UserVideoLibraryItem, 'liked' | 'saved' | 'offlineSaved'>>
): Promise<void> {
  const path = `users/${uid}/videoLibrary/${videoId}`;
  try {
    await setDoc(
      doc(db, 'users', uid, 'videoLibrary', videoId),
      { videoId, ...patch, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Moderated Comments on Published Videos (sign-in required to post)
// ---------------------------------------------------------------------------
export async function fetchApprovedComments(videoId: string): Promise<VideoComment[]> {
  const path = 'comments';
  try {
    const q = query(
      collection(db, path),
      where('videoId', '==', videoId),
      where('status', '==', 'approved'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCommentDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  } catch (error) {
    console.warn('Could not load comments:', error);
    return [];
  }
}

export async function submitVideoComment(
  videoId: string,
  authorUid: string,
  authorName: string,
  text: string
): Promise<VideoComment> {
  const id = generateId('cmt');
  const path = `comments/${id}`;
  const cleanName = authorName.trim().slice(0, 80) || 'Viewer';
  const cleanText = text.trim().slice(0, 1000);
  try {
    await setDoc(doc(db, 'comments', id), {
      videoId: videoId.trim().slice(0, 128),
      authorUid: authorUid.trim().slice(0, 128),
      authorName: cleanName,
      text: cleanText,
      status: 'approved',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = new Date();
    return {
      id,
      videoId: videoId.trim().slice(0, 128),
      authorUid: authorUid.trim().slice(0, 128),
      authorName: cleanName,
      text: cleanText,
      status: 'approved',
      adminReply: '',
      adminRepliedAt: null,
      createdAt: now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function replyToComment(commentId: string, replyText: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'comments', commentId), {
      adminReply: replyText.trim().slice(0, 1500),
      adminRepliedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllComments(): Promise<VideoComment[]> {
  const path = 'comments';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapCommentDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateCommentStatus(commentId: string, status: CommentStatus): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'comments', commentId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteComment(commentId: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Visitor Analytics Logging (once per browser session)
// ---------------------------------------------------------------------------
const VISIT_ID_KEY = 'ashrughor_visit_id_v1';

export async function recordVisitorSession(geo: GeoInfo, lang: Language): Promise<void> {
  try {
    if (sessionStorage.getItem(VISIT_ID_KEY)) return;
  } catch {
    return;
  }

  const visitId = generateId('v');
  try {
    sessionStorage.setItem(VISIT_ID_KEY, visitId);
  } catch {
    return;
  }

  const today = new Date();
  const dateKey = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');

  try {
    await setDoc(doc(db, 'visitors', visitId), {
      country: (geo.country || 'Unknown').slice(0, 80),
      countryCode: (geo.countryCode || 'US').slice(0, 8),
      lang,
      device: detectDeviceType(),
      referrer: detectReferrerLabel().slice(0, 120),
      dateKey,
      submittedStory: false,
      submittedStoryId: '',
      videosWatchedCount: 0,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Visitor log skipped:', error);
    try {
      sessionStorage.removeItem(VISIT_ID_KEY);
    } catch {
      // Ignore
    }
  }
}

// ---------------------------------------------------------------------------
// Video Views & Watch Duration Tracking (for Admin Analytics Modal)
// ---------------------------------------------------------------------------
export async function recordVideoViewStart(
  videoId: string,
  country: string,
  user: User | null
): Promise<string | null> {
  const cleanVideoId = videoId.trim();
  if (!cleanVideoId) return null;

  let visitId = '';
  try {
    visitId = sessionStorage.getItem(VISIT_ID_KEY) || '';
    if (!visitId) {
      visitId = generateId('v');
      sessionStorage.setItem(VISIT_ID_KEY, visitId);
    }
  } catch {
    visitId = generateId('v');
  }

  const viewId = generateId('vw');
  try {
    await setDoc(doc(db, 'videoViews', viewId), {
      videoId: cleanVideoId,
      visitId,
      viewerUid: user ? user.uid.slice(0, 128) : '',
      viewerName: user ? (user.displayName || user.email?.split('@')[0] || 'Viewer').slice(0, 120) : '',
      country: (country || 'Unknown').slice(0, 80),
      device: detectDeviceType(),
      watchSeconds: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Best-effort increment on the visitor document
    try {
      await updateDoc(doc(db, 'visitors', visitId), {
        videosWatchedCount: increment(1),
      });
    } catch {
      // Non-fatal if visitor doc wasn't created yet
    }

    return viewId;
  } catch (error) {
    console.warn('Video view start skipped:', error);
    return null;
  }
}

export async function updateVideoViewDuration(viewId: string, watchSeconds: number): Promise<void> {
  if (!viewId) return;
  const clamped = Math.min(86400, Math.max(0, Math.round(watchSeconds)));
  if (clamped <= 0) return;
  try {
    await updateDoc(doc(db, 'videoViews', viewId), {
      watchSeconds: clamped,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal telemetry update
  }
}

export async function fetchAllVideoViews(): Promise<VideoViewRecord[]> {
  const path = 'videoViews';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        videoId: String(data.videoId || ''),
        visitId: String(data.visitId || ''),
        viewerUid: data.viewerUid ? String(data.viewerUid) : undefined,
        viewerName: data.viewerName ? String(data.viewerName) : undefined,
        country: String(data.country || 'Unknown'),
        device: (['Mobile', 'Tablet', 'Desktop', 'TV'].includes(String(data.device))
          ? String(data.device)
          : 'Desktop') as VideoViewRecord['device'],
        watchSeconds: Math.max(0, Number(data.watchSeconds) || 0),
        createdAt: toDate(data.createdAt),
        updatedAt: toDate(data.updatedAt),
      };
    });
  } catch (error) {
    console.warn('Could not load videoViews:', error);
    return [];
  }
}

export async function fetchVideoLikers(videoId: string): Promise<VideoLikerRecord[]> {
  if (!videoId) return [];
  try {
    const q = query(collection(db, 'publishedVideos', videoId, 'likes'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          createdAt: toDate(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  } catch (error) {
    console.warn('Could not load video likers:', error);
    return [];
  }
}

// ---------------------------------------------------------------------------
// Google Sign-In User Profiles
// ---------------------------------------------------------------------------
export async function upsertUserProfile(user: User, country: string): Promise<void> {
  const ref = doc(db, 'users', user.uid);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'Storyteller').slice(0, 120),
        email: (user.email || '').slice(0, 160),
        photoURL: (user.photoURL || '').slice(0, 500),
        country: (country || 'Unknown').slice(0, 80),
        storyCount: 0,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: (user.displayName || 'Storyteller').slice(0, 120),
        photoURL: (user.photoURL || '').slice(0, 500),
        country: (country || 'Unknown').slice(0, 80),
        lastLoginAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

// ---------------------------------------------------------------------------
// Story Submission (Chunked sub-collections + Atomic Counter Increment)
// ---------------------------------------------------------------------------
export interface SubmitStoryInput {
  title: string;
  body: string;
  language: Language;
  submitterName: string;
  country: string;
  countryCode: string;
  ipRegion: string;
  whatsapp: string;
  email: string;
  feedback: string;
  keepIdentityPrivate: boolean;
  identityNote: string;
  user: User | null;
}

export async function submitStory(input: SubmitStoryInput): Promise<{ id: string; serialNumber: number }> {
  const cleanBody = input.body.trim();
  const chunks = splitStoryIntoChunks(cleanBody);
  const wordCount = countWords(cleanBody);
  const storyId = generateId('story');
  const preview = cleanBody.replace(/\s+/g, ' ').slice(0, 540);

  const statsRef = doc(db, 'stats', 'public');
  let nextSerial = 1;
  let statsExists = false;
  try {
    const statsSnap = await getDoc(statsRef);
    if (statsSnap.exists()) {
      statsExists = true;
      nextSerial = (Number(statsSnap.data().totalStories) || 0) + 1;
    }
  } catch {
    // Proceed with serial 1 if unreadable
  }

  try {
    const batch = writeBatch(db);
    const storyRef = doc(db, 'stories', storyId);

    batch.set(storyRef, {
      serialNumber: nextSerial,
      title: input.title.trim().slice(0, 200),
      preview,
      wordCount,
      charCount: cleanBody.length,
      chunkCount: chunks.length,
      language: input.language,
      submitterName: input.submitterName.trim().slice(0, 120),
      submitterUid: input.user ? input.user.uid : '',
      country: input.country.trim().slice(0, 80),
      countryCode: input.countryCode.trim().slice(0, 8),
      ipRegion: input.ipRegion.trim().slice(0, 120),
      whatsapp: input.whatsapp.trim().slice(0, 40),
      email: input.email.trim().slice(0, 160),
      feedback: input.feedback.trim().slice(0, 3000),
      keepIdentityPrivate: Boolean(input.keepIdentityPrivate),
      identityNote: input.identityNote.trim().slice(0, 1000),
      status: 'pending',
      aiRating: 0,
      aiRecommendedChannel: 'unassigned',
      aiSummary: '',
      aiEmotionalHook: '',
      aiGenre: '',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    chunks.forEach((content, index) => {
      const chunkRef = doc(db, 'stories', storyId, 'chunks', String(index));
      batch.set(chunkRef, {
        index,
        content,
        createdAt: serverTimestamp(),
      });
    });

    if (statsExists) {
      batch.update(statsRef, {
        totalStories: increment(1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(statsRef, {
        totalStories: 1,
        videosCompleted: 0,
        updatedAt: serverTimestamp(),
      });
    }

    if (input.user) {
      const userRef = doc(db, 'users', input.user.uid);
      batch.update(userRef, {
        storyCount: increment(1),
        lastLoginAt: serverTimestamp(),
      });
    }

    await batch.commit();

    try {
      const activeVisitId = sessionStorage.getItem(VISIT_ID_KEY);
      if (activeVisitId) {
        await updateDoc(doc(db, 'visitors', activeVisitId), {
          submittedStory: true,
          submittedStoryId: storyId,
        });
      }
    } catch {
      // Non-critical analytics link update
    }

    return { id: storyId, serialNumber: nextSerial };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `stories/${storyId}`);
  }
}

export async function fetchMyStories(uid: string): Promise<StoryRecord[]> {
  const path = 'stories';
  try {
    const q = query(
      collection(db, path),
      where('submitterUid', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapStoryDoc(d.id, d.data()))
      .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------------------------------------------------------------------------
// Admin Queries & Mutations
// ---------------------------------------------------------------------------
export async function fetchAllStories(): Promise<StoryRecord[]> {
  const path = 'stories';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapStoryDoc(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStoryFullText(storyId: string): Promise<string> {
  const path = `stories/${storyId}/chunks`;
  try {
    const q = query(collection(db, 'stories', storyId, 'chunks'), orderBy('index', 'asc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().content || '')).join('');
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateStoryStatus(
  story: StoryRecord,
  newStatus: StoryStatus
): Promise<void> {
  const path = `stories/${story.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'stories', story.id), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });

    const statsRef = doc(db, 'stats', 'public');
    const wasCompleted = story.status === 'completed';
    const isNowCompleted = newStatus === 'completed';
    if (!wasCompleted && isNowCompleted) {
      batch.update(statsRef, {
        videosCompleted: increment(1),
        updatedAt: serverTimestamp(),
      });
    } else if (wasCompleted && !isNowCompleted) {
      batch.update(statsRef, {
        videosCompleted: increment(-1),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveStoryAIReview(storyId: string, review: AIReviewResult): Promise<void> {
  const path = `stories/${storyId}`;
  try {
    await updateDoc(doc(db, 'stories', storyId), {
      aiRating: review.rating,
      aiRecommendedChannel: review.recommendedChannel,
      aiSummary: review.summary.slice(0, 1500),
      aiEmotionalHook: review.emotionalHook.slice(0, 600),
      aiGenre: review.genre.slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveStoryAdminNotes(storyId: string, notes: string): Promise<void> {
  const path = `stories/${storyId}`;
  try {
    await updateDoc(doc(db, 'stories', storyId), {
      adminNotes: notes.slice(0, 4000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function requestStoryDeletion(storyId: string, reason: string): Promise<void> {
  const path = `stories/${storyId}`;
  try {
    await updateDoc(doc(db, 'stories', storyId), {
      deleteRequested: true,
      deleteReason: reason.trim().slice(0, 1000),
      deleteRequestedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearStoryDeleteRequest(storyId: string): Promise<void> {
  const path = `stories/${storyId}`;
  try {
    await updateDoc(doc(db, 'stories', storyId), {
      deleteRequested: false,
      deleteReason: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStory(story: StoryRecord): Promise<void> {
  const path = `stories/${story.id}`;
  try {
    const chunksSnap = await getDocs(collection(db, 'stories', story.id, 'chunks'));
    for (const chunkDoc of chunksSnap.docs) {
      await deleteDoc(chunkDoc.ref);
    }
    await deleteDoc(doc(db, 'stories', story.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllVisitors(): Promise<VisitorLog[]> {
  const path = 'visitors';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(400));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        country: String(data.country || 'Unknown'),
        countryCode: String(data.countryCode || 'US'),
        lang: data.lang === 'bn' ? 'bn' : 'en',
        device: (['Mobile', 'Tablet', 'Desktop', 'TV'].includes(String(data.device))
          ? String(data.device)
          : 'Desktop') as VisitorLog['device'],
        referrer: String(data.referrer || 'Direct/Other'),
        dateKey: String(data.dateKey || ''),
        submittedStory: Boolean(data.submittedStory),
        submittedStoryId: data.submittedStoryId ? String(data.submittedStoryId) : '',
        videosWatchedCount: Math.max(0, Number(data.videosWatchedCount) || 0),
        createdAt: toDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('lastLoginAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        displayName: String(data.displayName || 'Storyteller'),
        email: String(data.email || ''),
        photoURL: data.photoURL ? String(data.photoURL) : undefined,
        country: String(data.country || 'Unknown'),
        storyCount: Number(data.storyCount) || 0,
        createdAt: toDate(data.createdAt),
        lastLoginAt: toDate(data.lastLoginAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
