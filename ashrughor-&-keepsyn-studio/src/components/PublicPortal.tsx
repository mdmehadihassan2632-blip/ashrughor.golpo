import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpenText,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  Download,
  ExternalLink,
  EyeOff,
  Facebook,
  Feather,
  Film,
  Globe,
  Heart,
  Instagram,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  PenLine,
  Play,
  Rocket,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
  Youtube,
} from 'lucide-react';
import clayHeroStoryteller from '../assets/images/hero_girl_closed.png';
import clayHeroEyesOpen from '../assets/images/hero_girl_open.png';
import clayPeekingWriter from '../assets/images/peeking_girl.png';
import clayPeekingBoy from '../assets/images/peeking_boy.png';
import {
  COPY,
  countWords,
  DEFAULT_VISIBILITY,
  estimateReadingMinutes,
  formatDate,
  formatNumber,
  formatSerial,
  statusLabel,
} from '../constants/i18n';
import { isAdminEmail } from '../lib/firebase';
import { copyTextSafely } from '../lib/shareUrl';
import { getYouTubeEmbedUrl, getYouTubeThumbnailUrl } from '../lib/youtube';
import type {
  BottomNavTab,
  GeoInfo,
  Language,
  PublicSettings,
  PublicStats,
  PublishedVideo,
  SocialLinkItem,
  SocialPlatform,
  StoryRecord,
  UserVideoLibraryItem,
} from '../types';
import { CountrySelect } from './CountrySelect';
import { ThankYouModal } from './ThankYouModal';
import { BottomNav } from './BottomNav';
import {
  fetchMyStories,
  fetchPublishedVideos,
  fetchUserVideoLibrary,
  requestStoryDeletion,
  setUserVideoLibraryFlag,
  submitStory,
  toggleVideoLike,
} from '../services/db';

const XLogoIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const TikTokLogoIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
    <path
      d="M16.1 3c.3 2.1 1.6 3.5 3.7 3.8v2.6c-1.4 0-2.7-.4-3.7-1.1v6.2c0 3.1-2.5 5.5-5.6 5.5S4.9 17.6 4.9 14.5s2.5-5.5 5.6-5.5c.3 0 .7 0 1 .1v2.8c-.3-.1-.6-.2-1-.2-1.6 0-2.8 1.2-2.8 2.8s1.2 2.8 2.8 2.8 2.8-1.2 2.8-2.8V3h2.8z"
      fill="#25F4EE"
      transform="translate(-0.7, -0.5)"
    />
    <path
      d="M16.1 3c.3 2.1 1.6 3.5 3.7 3.8v2.6c-1.4 0-2.7-.4-3.7-1.1v6.2c0 3.1-2.5 5.5-5.6 5.5S4.9 17.6 4.9 14.5s2.5-5.5 5.6-5.5c.3 0 .7 0 1 .1v2.8c-.3-.1-.6-.2-1-.2-1.6 0-2.8 1.2-2.8 2.8s1.2 2.8 2.8 2.8 2.8-1.2 2.8-2.8V3h2.8z"
      fill="#FE2C55"
      transform="translate(0.7, 0.5)"
    />
    <path
      d="M16.1 3c.3 2.1 1.6 3.5 3.7 3.8v2.6c-1.4 0-2.7-.4-3.7-1.1v6.2c0 3.1-2.5 5.5-5.6 5.5S4.9 17.6 4.9 14.5s2.5-5.5 5.6-5.5c.3 0 .7 0 1 .1v2.8c-.3-.1-.6-.2-1-.2-1.6 0-2.8 1.2-2.8 2.8s1.2 2.8 2.8 2.8 2.8-1.2 2.8-2.8V3h2.8z"
      fill="#FFFFFF"
    />
  </svg>
);

const HIDDEN_STORIES_KEY_PREFIX = 'ashrughor_hidden_my_stories_';

/** Returns true only when entered phone digits match a complete number for the selected country */
function isPhoneCompleteForCountry(rawPhone: string, countryCode: string): boolean {
  const digits = rawPhone.replace(/[^0-9]/g, '');
  if (!digits) return false;
  switch (countryCode) {
    case 'BD':
      return (
        (digits.length === 11 && digits.startsWith('01')) ||
        (digits.length === 13 && digits.startsWith('8801')) ||
        (digits.length === 10 && digits.startsWith('1'))
      );
    case 'IN':
      return digits.length === 10 || (digits.length === 12 && digits.startsWith('91'));
    case 'US':
    case 'CA':
      return digits.length === 10 || (digits.length === 11 && digits.startsWith('1'));
    case 'PK':
      return (
        digits.length === 10 ||
        (digits.length === 11 && digits.startsWith('0')) ||
        (digits.length === 12 && digits.startsWith('92'))
      );
    case 'GB':
      return digits.length >= 10 && digits.length <= 13;
    case 'SA':
    case 'AE':
    case 'MY':
    case 'SG':
      return digits.length >= 8 && digits.length <= 13;
    default:
      return digits.length >= 8 && digits.length <= 15;
  }
}

const DRAFT_KEY = 'ashrughor_story_draft_v1';
const MONETAG_ROTATION_KEY = 'ashrughor_monetag_idx_v1';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface DraftPayload {
  title: string;
  body: string;
  submitterName: string;
  whatsapp: string;
  email: string;
  feedback: string;
  keepIdentityPrivate: boolean;
  identityNote: string;
}

interface FieldErrors {
  body?: string;
  submitterName?: string;
  email?: string;
}

interface PublicPortalProps {
  lang: Language;
  geo: GeoInfo;
  stats: PublicStats;
  settings: PublicSettings;
  user: User | null;
  authReady: boolean;
  activeTab: BottomNavTab;
  onSelectTab: (tab: BottomNavTab) => void;
  onToggleLang: (next: Language) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigateAdmin: () => void;
  onOpenVideo: (slug: string) => void;
}

function sanitizePhoneForWa(phone: string): string {
  return phone.replace(/[^0-9]/g, '');
}

function pickRotatedMonetagUrl(settings: PublicSettings): string {
  const pool = (settings.monetagLinks || [])
    .map((u) => u.trim())
    .filter((u) => u.startsWith('http://') || u.startsWith('https://'));

  if (pool.length === 0) {
    const legacy = (settings.monetagDirectLink || '').trim();
    return legacy.startsWith('http') ? legacy : '';
  }

  let idx = 0;
  try {
    const raw = localStorage.getItem(MONETAG_ROTATION_KEY);
    if (raw !== null) {
      const prev = Number(raw);
      if (Number.isInteger(prev) && prev >= 0) {
        idx = (prev + 1) % pool.length;
      }
    } else {
      idx = 0;
    }
    localStorage.setItem(MONETAG_ROTATION_KEY, String(idx));
  } catch {
    idx = 0;
  }
  return pool[idx];
}

export const PublicPortal: React.FC<PublicPortalProps> = ({
  lang,
  geo,
  stats,
  settings,
  user,
  authReady,
  activeTab,
  onSelectTab,
  onToggleLang,
  onSignIn,
  onSignOut,
  onNavigateAdmin,
  onOpenVideo,
}) => {
  const t = COPY[lang];

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitterName, setSubmitterName] = useState('');
  const [countryCode, setCountryCode] = useState(geo.countryCode || 'US');
  const [countryName, setCountryName] = useState(geo.country || 'United States');
  const [whatsapp, setWhatsapp] = useState('');
  const [hasWhatsapp, setHasWhatsapp] = useState<boolean | null>(null);
  const [email, setEmail] = useState('');
  const [feedback, setFeedback] = useState('');
  const [keepIdentityPrivate, setKeepIdentityPrivate] = useState<boolean>(true);
  const [identityNote, setIdentityNote] = useState('');

  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [shakeCount, setShakeCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [launchingPlane, setLaunchingPlane] = useState(false);
  const [storySealed, setStorySealed] = useState(false);

  // Interactive Hero Girl eye-opening + smooth cursor/touch gaze tracking
  const [girlAwake, setGirlAwake] = useState(false);
  const [girlGaze, setGirlGaze] = useState({ x: 0, y: 0 });
  const [planeOrbitKey, setPlaneOrbitKey] = useState(1);
  const [planeOrbiting, setPlaneOrbiting] = useState(true);
  const girlTimerRef = useRef<number | null>(null);
  const planeOrbitTimerRef = useRef<number | null>(null);
  const heroGirlRef = useRef<HTMLDivElement>(null);

  const triggerPlaneOrbit = () => {
    setPlaneOrbiting((prev) => {
      if (prev) return prev;
      setPlaneOrbitKey((k) => k + 1);
      if (planeOrbitTimerRef.current) window.clearTimeout(planeOrbitTimerRef.current);
      planeOrbitTimerRef.current = window.setTimeout(() => {
        setPlaneOrbiting(false);
      }, 3900);
      return true;
    });
  };

  useEffect(() => {
    planeOrbitTimerRef.current = window.setTimeout(() => {
      setPlaneOrbiting(false);
    }, 3900);
    return () => {
      if (planeOrbitTimerRef.current) window.clearTimeout(planeOrbitTimerRef.current);
    };
  }, []);

  const wakeAndTrackGirl = (clientX: number, clientY: number) => {
    const el = heroGirlRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = Math.max(-1, Math.min(1, (clientX - cx) / Math.max(rect.width * 0.8, 120)));
    const dy = Math.max(-1, Math.min(1, (clientY - cy) / Math.max(rect.height * 0.8, 120)));
    setGirlAwake(true);
    setGirlGaze({ x: dx, y: dy });
    if (girlTimerRef.current) window.clearTimeout(girlTimerRef.current);
  };

  const relaxGirl = () => {
    if (girlTimerRef.current) window.clearTimeout(girlTimerRef.current);
    girlTimerRef.current = window.setTimeout(() => {
      setGirlAwake(false);
      setGirlGaze({ x: 0, y: 0 });
    }, 450);
  };

  useEffect(() => {
    return () => {
      if (girlTimerRef.current) window.clearTimeout(girlTimerRef.current);
    };
  }, []);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const storyTextareaRef = useRef<HTMLTextAreaElement>(null);

  const [modalStage, setModalStage] = useState<'closed' | 'ad' | 'thankyou'>('closed');
  const [activeAdUrl, setActiveAdUrl] = useState('');
  const [submittedSerial, setSubmittedSerial] = useState<number | null>(null);

  const [expandedSocial, setExpandedSocial] = useState<SocialPlatform | null>(null);
  const [expandOriginPct, setExpandOriginPct] = useState<number>(50);
  const [websiteExpanded, setWebsiteExpanded] = useState(false);
  const [playingVideoId, setPlayingVideoId] = useState<string | null>(null);
  const scrollToVideosPendingRef = useRef(false);
  const scrollToPrivacyPendingRef = useRef(false);

  // Profile safe deletion states
  const [hiddenStoryIds, setHiddenStoryIds] = useState<string[]>([]);
  const [deleteDialogStory, setDeleteDialogStory] = useState<StoryRecord | null>(null);
  const [deleteDialogMode, setDeleteDialogMode] = useState<'choose' | 'reason'>('choose');
  const [deleteReasonDraft, setDeleteReasonDraft] = useState('');
  const [submittingDeleteReq, setSubmittingDeleteReq] = useState(false);

  const [myStories, setMyStories] = useState<StoryRecord[]>([]);
  const [loadingMyStories, setLoadingMyStories] = useState(false);
  const [storiesListOpen, setStoriesListOpen] = useState(false);
  const [userLibrary, setUserLibrary] = useState<UserVideoLibraryItem[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [libraryTab, setLibraryTab] = useState<'liked' | 'saved' | 'downloads'>('liked');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [portalToast, setPortalToast] = useState<{ id: number; text: string } | null>(null);
  const [confirmClearDraft, setConfirmClearDraft] = useState(false);
  const [clearingDraft, setClearingDraft] = useState(false);
  const [copiedContact, setCopiedContact] = useState<'wa' | 'email' | null>(null);

  const showPortalToast = (text: string) => {
    const id = Date.now();
    setPortalToast({ id, text });
    window.setTimeout(() => {
      setPortalToast((prev) => (prev?.id === id ? null : prev));
    }, 2600);
  };

  const handleCopyContactLink = async (kind: 'wa' | 'email', value: string) => {
    const ok = await copyTextSafely(value);
    if (ok) {
      setCopiedContact(kind);
      showPortalToast(
        lang === 'bn'
          ? kind === 'wa'
            ? 'হোয়াটসঅ্যাপ লিংক কপি হয়েছে'
            : 'ইমেইল লিংক কপি হয়েছে'
          : kind === 'wa'
          ? 'WhatsApp link copied'
          : 'Email link copied'
      );
      window.setTimeout(() => setCopiedContact((prev) => (prev === kind ? null : prev)), 2000);
    } else {
      showPortalToast(lang === 'bn' ? 'কপি করা যায়নি' : 'Could not copy link');
    }
  };

  const [publishedVideos, setPublishedVideos] = useState<PublishedVideo[]>([]);

  useEffect(() => {
    let active = true;
    if (activeTab === 'home' || activeTab === 'social') {
      void fetchPublishedVideos(false).then((list) => {
        if (active) setPublishedVideos(list);
      });
    }
    return () => {
      active = false;
    };
  }, [activeTab]);

  // Smoothly scroll directly to embedded YouTube videos when coming from Home's "Published Episodes" card
  useEffect(() => {
    if (activeTab !== 'social' || !scrollToVideosPendingRef.current) return;
    scrollToVideosPendingRef.current = false;
    const timer = window.setTimeout(() => {
      const target = document.getElementById('social-videos-section');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [activeTab]);

  // Smoothly scroll to Privacy & Usage Guide when coming from Home's "Safety & Privacy 100%" card
  useEffect(() => {
    if (activeTab !== 'contact' || !scrollToPrivacyPendingRef.current) return;
    scrollToPrivacyPendingRef.current = false;
    const timer = window.setTimeout(() => {
      const target = document.getElementById('contact-privacy-guide');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [activeTab]);

  // Load locally hidden story IDs for signed-in user
  useEffect(() => {
    if (!user?.uid) {
      setHiddenStoryIds([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`${HIDDEN_STORIES_KEY_PREFIX}${user.uid}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setHiddenStoryIds(parsed.map(String));
      } else {
        setHiddenStoryIds([]);
      }
    } catch {
      setHiddenStoryIds([]);
    }
  }, [user?.uid]);

  const handleHideStoryLocally = (storyId: string) => {
    if (!user?.uid) return;
    const next = Array.from(new Set([...hiddenStoryIds, storyId]));
    setHiddenStoryIds(next);
    try {
      localStorage.setItem(`${HIDDEN_STORIES_KEY_PREFIX}${user.uid}`, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
    setDeleteDialogStory(null);
    setDeleteDialogMode('choose');
    showPortalToast(
      lang === 'bn'
        ? 'আপনার তালিকা থেকে গল্পটি সরানো হয়েছে'
        : 'Removed from your profile list'
    );
  };

  const handleSubmitDeleteRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteDialogStory) return;
    const reason = deleteReasonDraft.trim();
    if (reason.length < 3) {
      showPortalToast(
        lang === 'bn'
          ? 'দয়া করে মুছে ফেলার একটি ছোট কারণ লিখুন'
          : 'Please enter a short reason'
      );
      return;
    }
    setSubmittingDeleteReq(true);
    try {
      await requestStoryDeletion(deleteDialogStory.id, reason);
      setMyStories((prev) =>
        prev.map((s) =>
          s.id === deleteDialogStory.id
            ? { ...s, deleteRequested: true, deleteReason: reason, deleteRequestedAt: new Date() }
            : s
        )
      );
      setDeleteDialogStory(null);
      setDeleteDialogMode('choose');
      setDeleteReasonDraft('');
      showPortalToast(
        lang === 'bn'
          ? 'ডিলিট অনুরোধ পাঠানো হয়েছে — অ্যাডমিন যাচাই করবেন'
          : 'Deletion request sent for admin review'
      );
    } catch {
      showPortalToast(
        lang === 'bn' ? 'অনুরোধ পাঠানো যায়নি, আবার চেষ্টা করুন' : 'Could not send request'
      );
    } finally {
      setSubmittingDeleteReq(false);
    }
  };

  // Stop inline playback when leaving Social tab
  useEffect(() => {
    if (activeTab !== 'social' && playingVideoId) {
      setPlayingVideoId(null);
    }
  }, [activeTab, playingVideoId]);

  const isLockedAdmin = Boolean(user?.email && isAdminEmail(user.email) && user.emailVerified);
  const isBangladesh = geo.countryCode === 'BD';
  const sanitizedWhatsapp = sanitizePhoneForWa(settings.whatsappNumber || '');
  const regionalEmail = (
    isBangladesh
      ? settings.contactEmailBd || settings.contactEmailIntl
      : settings.contactEmailIntl || settings.contactEmailBd
  ).trim();
  const visibility = settings.visibility || DEFAULT_VISIBILITY;
  const featuredVideos = useMemo(
    () => publishedVideos.filter((v) => v.published && v.featuredOnHome),
    [publishedVideos]
  );

  const countryTouchedRef = useRef(false);
  useEffect(() => {
    if (!countryTouchedRef.current && geo.countryCode) {
      setCountryCode(geo.countryCode);
      setCountryName(geo.country);
    }
  }, [geo.countryCode, geo.country]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<DraftPayload>;
      if (saved.title) setTitle(saved.title);
      if (saved.body) setBody(saved.body);
      if (saved.submitterName) setSubmitterName(saved.submitterName);
      if (saved.whatsapp) setWhatsapp(saved.whatsapp);
      if (saved.email) setEmail(saved.email);
      if (saved.feedback) setFeedback(saved.feedback);
      if (typeof saved.keepIdentityPrivate === 'boolean') {
        setKeepIdentityPrivate(saved.keepIdentityPrivate);
      }
      if (saved.identityNote) setIdentityNote(saved.identityNote);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (user) {
      setSubmitterName((prev) => prev || user.displayName || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [user]);

  useEffect(() => {
    if (!title && !body && !feedback && !identityNote) return;
    const timer = window.setTimeout(() => {
      try {
        const payload: DraftPayload = {
          title,
          body,
          submitterName,
          whatsapp,
          email,
          feedback,
          keepIdentityPrivate,
          identityNote,
        };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
        setDraftSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      } catch {
        // Ignore quota exceeded
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [title, body, submitterName, whatsapp, email, feedback, keepIdentityPrivate, identityNote]);

  const loadMyStories = async (uid: string) => {
    setLoadingMyStories(true);
    try {
      const list = await fetchMyStories(uid);
      setMyStories(list);
    } catch (err) {
      console.warn('Could not load user stories:', err);
    } finally {
      setLoadingMyStories(false);
    }
  };

  const loadUserLibrary = async (uid: string) => {
    setLoadingLibrary(true);
    try {
      const items = await fetchUserVideoLibrary(uid);
      setUserLibrary(items);
    } catch {
      setUserLibrary([]);
    } finally {
      setLoadingLibrary(false);
    }
  };

  useEffect(() => {
    if (authReady && user) {
      void loadMyStories(user.uid);
      void loadUserLibrary(user.uid);
    } else {
      setMyStories([]);
      setUserLibrary([]);
      setStoriesListOpen(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    if (activeTab === 'profile' && authReady && user) {
      void loadUserLibrary(user.uid);
    }
  }, [activeTab, authReady, user]);

  const handleRemoveLibraryItem = async (
    videoId: string,
    kind: 'liked' | 'saved' | 'downloads'
  ) => {
    if (!user) return;
    setUserLibrary((prev) =>
      prev.map((item) => {
        if (item.videoId !== videoId) return item;
        if (kind === 'liked') return { ...item, liked: false };
        if (kind === 'saved') return { ...item, saved: false };
        return { ...item, offlineSaved: false };
      })
    );
    try {
      if (kind === 'liked') {
        await toggleVideoLike(videoId, user.uid, true);
      } else if (kind === 'saved') {
        await setUserVideoLibraryFlag(user.uid, videoId, { saved: false });
      } else {
        await setUserVideoLibraryFlag(user.uid, videoId, { offlineSaved: false });
      }
      showPortalToast(lang === 'bn' ? 'তালিকা থেকে সরানো হয়েছে' : 'Removed from library');
    } catch {
      void loadUserLibrary(user.uid);
    }
  };

  const wordCount = useMemo(() => countWords(body), [body]);
  const readMinutes = useMemo(() => estimateReadingMinutes(wordCount), [wordCount]);
  const isLongManuscript = body.length > 80000;

  // Auto-grow full story textarea smoothly from 1 line — AND always re-expand fully when reopening the envelope!
  const resizeStoryTextarea = () => {
    const el = storyTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(48, el.scrollHeight)}px`;
  };

  useEffect(() => {
    if (storySealed) return;
    resizeStoryTextarea();
    const raf = window.requestAnimationFrame(resizeStoryTextarea);
    const timer = window.setTimeout(resizeStoryTextarea, 260);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [body, activeTab, storySealed]);

  const handleClearDraft = () => {
    setConfirmClearDraft(false);
    setClearingDraft(true);
    window.setTimeout(() => {
      setTitle('');
      setBody('');
      setFeedback('');
      setIdentityNote('');
      setKeepIdentityPrivate(true);
      setDraftSavedAt(null);
      setFieldErrors((prev) => ({ ...prev, body: undefined }));
      setClearingDraft(false);
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        // Ignore
      }
      showPortalToast(lang === 'bn' ? 'ড্রাফট মুছে ফেলা হয়েছে' : 'Draft cleared');
    }, 220);
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await onSignIn();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
          ? 'সাইন-ইন বাতিল করা হয়েছে।'
          : 'Sign-in cancelled.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const nextErrors: FieldErrors = {};
    if (body.trim().length < 20) {
      nextErrors.body = t.errStoryRequired;
    }
    if (!submitterName.trim()) {
      nextErrors.submitterName = t.errNameRequired;
    }
    if (email.trim() && !EMAIL_RE.test(email.trim())) {
      nextErrors.email =
        lang === 'bn'
          ? 'দয়া করে একটি সঠিক ইমেইল ঠিকানা লিখুন।'
          : 'Please enter a valid email address.';
    }

    setFieldErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      setShakeCount((c) => c + 1);
      const focusId = nextErrors.body
        ? 'story-body'
        : nextErrors.submitterName
        ? 'submitter-name'
        : 'submitter-email';
      const el = document.getElementById(focusId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus();
      return;
    }

    setSubmitting(true);
    setLaunchingPlane(true);
    try {
      const isPhoneComplete = isPhoneCompleteForCountry(whatsapp, countryCode);
      const formattedWhatsapp = whatsapp.trim()
        ? isPhoneComplete && hasWhatsapp !== null
          ? `${whatsapp.trim()} (${hasWhatsapp ? 'WhatsApp: Yes' : 'WhatsApp: No'})`
          : whatsapp.trim()
        : '';
      const [result] = await Promise.all([
        submitStory({
          title,
          body,
          language: lang,
          submitterName,
          country: countryName,
          countryCode,
          ipRegion: geo.region || '',
          whatsapp: formattedWhatsapp,
          email,
          feedback,
          keepIdentityPrivate,
          identityNote,
          user,
        }),
        new Promise((resolve) => window.setTimeout(resolve, 1300)),
      ]);

      setSubmittedSerial(result.serialNumber);

      setTitle('');
      setBody('');
      setFeedback('');
      setIdentityNote('');
      setKeepIdentityPrivate(true);
      setFieldErrors({});
      setDraftSavedAt(null);
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        // Ignore
      }

      if (user) {
        void loadMyStories(user.uid);
      }

      const rotatedUrl = settings.monetagEnabled ? pickRotatedMonetagUrl(settings) : '';
      if (rotatedUrl) {
        setActiveAdUrl(rotatedUrl);
        setModalStage('ad');
      } else {
        setActiveAdUrl('');
        setModalStage('thankyou');
      }
    } catch (err) {
      console.error('Story submit failed:', err);
      setFormError(t.errSubmitFailed);
      setShakeCount((c) => c + 1);
    } finally {
      setSubmitting(false);
      setLaunchingPlane(false);
    }
  };

  // Social platforms in exact requested order: YouTube, Facebook, Instagram, X, TikTok (Website shown as slim bar below)
  const activeSocialGroup = settings.socialLinksByLang?.[lang] || settings.socialLinks;
  const safeFilterLinks = (items?: SocialLinkItem[]) =>
    (items || []).filter((l) => {
      const u = l.url.trim();
      return u.startsWith('http://') || u.startsWith('https://');
    });

  const socialIconPlatforms: {
    key: Exclude<SocialPlatform, 'website'>;
    visible: boolean;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
    expandedSurfaceClass: string;
    links: SocialLinkItem[];
  }[] = [
    {
      key: 'youtube',
      visible: visibility.socialYoutube !== false,
      label: lang === 'bn' ? 'ইউটিউব' : 'YouTube',
      icon: Youtube,
      badgeClass: 'bg-[#E52D27] text-white shadow-[0_10px_20px_-8px_rgba(229,45,39,0.55)]',
      expandedSurfaceClass:
        'bg-gradient-to-br from-[#D62822] via-[#B81F1A] to-[#7D1512] text-white',
      links: safeFilterLinks(activeSocialGroup?.youtube),
    },
    {
      key: 'facebook',
      visible: visibility.socialFacebook !== false,
      label: lang === 'bn' ? 'ফেসবুক' : 'Facebook',
      icon: Facebook,
      badgeClass: 'bg-[#1877F2] text-white shadow-[0_10px_20px_-8px_rgba(24,119,242,0.55)]',
      expandedSurfaceClass:
        'bg-gradient-to-br from-[#1877F2] via-[#1262CA] to-[#0D448E] text-white',
      links: safeFilterLinks(activeSocialGroup?.facebook),
    },
    {
      key: 'instagram',
      visible: visibility.socialInstagram !== false,
      label: lang === 'bn' ? 'ইনস্টাগ্রাম' : 'Instagram',
      icon: Instagram,
      badgeClass:
        'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow-[0_10px_20px_-8px_rgba(221,42,123,0.48)]',
      expandedSurfaceClass:
        'bg-gradient-to-br from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white',
      links: safeFilterLinks(activeSocialGroup?.instagram),
    },
    {
      key: 'x',
      visible: visibility.socialX !== false,
      label: 'X',
      icon: XLogoIcon,
      badgeClass: 'bg-[#141D26] text-white shadow-[0_10px_20px_-8px_rgba(20,29,38,0.5)]',
      expandedSurfaceClass:
        'bg-gradient-to-br from-[#1A242F] via-[#121922] to-[#0A0F15] text-white',
      links: safeFilterLinks(activeSocialGroup?.x),
    },
    {
      key: 'tiktok',
      visible: visibility.socialTiktok !== false,
      label: lang === 'bn' ? 'টিকটক' : 'TikTok',
      icon: TikTokLogoIcon,
      badgeClass: 'bg-[#111111] text-white shadow-[0_10px_20px_-8px_rgba(0,0,0,0.52)]',
      expandedSurfaceClass:
        'bg-gradient-to-br from-[#121212] via-[#191E24] to-[#111111] text-white',
      links: safeFilterLinks(activeSocialGroup?.tiktok),
    },
  ];

  const visibleIconPlatforms = socialIconPlatforms.filter((p) => p.visible && p.links.length > 0);
  const websiteCandidates = safeFilterLinks(activeSocialGroup?.website);
  const websiteBnFallback = safeFilterLinks(settings.socialLinksByLang?.bn?.website);
  const websiteEnFallback = safeFilterLinks(settings.socialLinksByLang?.en?.website);
  const websiteSharedFallback = safeFilterLinks(settings.socialLinks?.website);
  const websiteLinks = websiteCandidates.length
    ? websiteCandidates
    : websiteBnFallback.length
      ? websiteBnFallback
      : websiteEnFallback.length
        ? websiteEnFallback
        : websiteSharedFallback;
  const showWebsiteBar = visibility.socialWebsite !== false && websiteLinks.length > 0;
  const activeExpandedPlatform =
    expandedSocial && expandedSocial !== 'website'
      ? visibleIconPlatforms.find((p) => p.key === expandedSocial) || null
      : null;

  return (
    <main className="min-h-dvh text-[#1B2936] pb-28 lg:pb-10 lg:pl-[264px] lg:pr-5">
      {/* Tactile Confirmation Toast */}
      <AnimatePresence>
        {portalToast && (
          <motion.div
            key={portalToast.id}
            role="status"
            initial={{ opacity: 0, y: 14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-24 lg:bottom-7 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#273B4E] text-[#F5F8FA] text-xs sm:text-sm font-semibold shadow-xl inline-flex items-center gap-2 whitespace-nowrap max-w-[90vw]"
          >
            <CheckCircle2 className="w-4 h-4 text-[#8CD0D6] shrink-0" />
            <span className="truncate">{portalToast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={`max-w-6xl mx-auto ${
          activeTab === 'home' || activeTab === 'write'
            ? 'px-0 sm:px-5 lg:px-3 pt-0 sm:pt-4 lg:pt-6'
            : 'px-4 sm:px-5 lg:px-3 pt-4 lg:pt-6'
        }`}
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* ================= TAB 1: HOME (Edge-to-Edge Mobile First + Scroll Reveal) ================= */}
            {activeTab === 'home' && (
              <div className="space-y-5 lg:space-y-6">
                {/* Desktop subtle top heading row */}
                <div className="hidden lg:flex items-center justify-between gap-4 px-1">
                  <h1 className="font-editorial-display text-2xl font-bold night-text text-[#1B2936]">
                    {lang === 'bn' ? 'স্টোরি স্টুডিও' : 'Story Studio'}
                  </h1>
                  <p className="text-xs font-semibold night-muted text-[#526576]">
                    {lang === 'bn'
                      ? 'প্রতিটি সত্য স্মৃতিই একটি অ্যানিমেশনের যোগ্য'
                      : 'Every untold truth deserves to be remembered'}
                  </p>
                </div>

                {/* HERO — Zenin-Inspired Calm Luxury Motion, True Transparent Girl + Orbiting 3D Paper Airplane */}
                {visibility.homeHero !== false && (
                  <section
                    className="clay-hero relative rounded-none sm:rounded-[28px] overflow-hidden"
                    onMouseEnter={triggerPlaneOrbit}
                    onMouseMove={(e) => wakeAndTrackGirl(e.clientX, e.clientY)}
                    onMouseLeave={relaxGirl}
                    onTouchStart={(e) => {
                      triggerPlaneOrbit();
                      const touch = e.touches[0];
                      if (touch) wakeAndTrackGirl(touch.clientX, touch.clientY);
                    }}
                    onTouchMove={(e) => {
                      const touch = e.touches[0];
                      if (touch) wakeAndTrackGirl(touch.clientX, touch.clientY);
                    }}
                    onTouchEnd={relaxGirl}
                  >
                    {/* Soft rising spotlight bloom behind storyteller */}
                    <motion.div
                      initial={{ opacity: 0, scale: 0.72, y: 26 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 1.15, ease: [0.16, 1, 0.3, 1] }}
                      className="hero-spotlight-bloom absolute right-[-4%] md:right-[3%] bottom-[-6%] w-[280px] h-[280px] sm:w-[340px] sm:h-[340px] md:w-[390px] md:h-[390px] rounded-full"
                    />

                    <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-4 sm:gap-6 px-5 pt-7 pb-0 sm:px-9 md:px-11 md:py-0">
                      <div className="md:col-span-7 space-y-3.5 md:py-11 text-left">
                        <motion.h2
                          initial={{ opacity: 0, y: 24 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                          className={`font-bold text-[#F5F8FA] text-left whitespace-nowrap ${
                            lang === 'bn'
                              ? 'hero-clean-bn-title text-[clamp(0.88rem,4.05vw,1.98rem)] leading-[1.34]'
                              : 'text-[clamp(0.92rem,3.4vw,2.05rem)] leading-[1.22]'
                          }`}
                        >
                          {lang === 'bn'
                            ? 'যে গল্প কখনো বলা হয়নি, এবার তা জেগে উঠুক'
                            : 'Let every unspoken story finally awaken'}
                        </motion.h2>

                        <motion.p
                          initial={{ opacity: 0, y: 18 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.85, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                          className="text-[13.5px] sm:text-[15.5px] text-[#C8D8E6] leading-[1.72] max-w-md text-left"
                        >
                          {lang === 'bn'
                            ? 'ভালোবাসা, একাকীত্ব কিংবা হারানোর স্মৃতি—পরিচয় সম্পূর্ণ গোপন রেখেই লিখুন। নির্বাচিত সত্য ঘটনাগুলো আমরা ফুটিয়ে তুলি অ্যানিমেশনের প্রতিটি ফ্রেমে।'
                            : 'Love, quiet loss, or the night that changed everything — write freely in complete privacy. Selected true stories are crafted into heartfelt animated films.'}
                        </motion.p>

                        {/* Redesigned Sculpted Editorial CTA Button */}
                        <motion.div
                          initial={{ opacity: 0, y: 16 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.85, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
                          className="pt-1.5 flex items-start justify-start gap-3"
                        >
                          <motion.button
                            type="button"
                            whileHover={{ scale: 1.03, y: -2 }}
                            whileTap={{ scale: 0.96 }}
                            onClick={() => onSelectTab('write')}
                            className="group relative min-h-[52px] pl-2.5 pr-6 py-2 rounded-full bg-gradient-to-r from-[#58A1B2] via-[#458B9D] to-[#7B63B8] text-white shadow-[0_16px_32px_-10px_rgba(14,26,38,0.68),inset_0_1px_1px_rgba(255,255,255,0.48)] inline-flex items-center gap-3 font-bold text-sm sm:text-base transition-shadow"
                          >
                            <span className="w-9 h-9 rounded-full bg-white text-[#2B4255] flex items-center justify-center shadow-sm shrink-0 transition-transform duration-300 group-hover:rotate-12">
                              <Feather className="w-4 h-4" />
                            </span>
                            <span>{lang === 'bn' ? 'আপনার গল্প লিখুন' : 'Write Your Story'}</span>
                            <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1" />
                          </motion.button>
                        </motion.div>
                      </div>

                      {/* True-Transparent 3D Storyteller + Orbiting Paper Airplane (passes behind z-0 & in front z-30!) */}
                      <motion.div
                        ref={heroGirlRef}
                        initial={{ opacity: 0, scale: 0.92, y: 24 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ duration: 0.95, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="md:col-span-5 flex justify-center md:justify-end self-end"
                        style={{ perspective: 900 }}
                      >
                        <motion.div
                          animate={{
                            x: girlGaze.x * 8,
                            y: girlGaze.y * 5,
                            rotateY: girlGaze.x * 8,
                            rotateX: -girlGaze.y * 5,
                          }}
                          transition={{ type: 'spring', stiffness: 180, damping: 20, mass: 0.6 }}
                          onClick={() => {
                            triggerPlaneOrbit();
                            setGirlAwake(true);
                            if (girlTimerRef.current) window.clearTimeout(girlTimerRef.current);
                            girlTimerRef.current = window.setTimeout(() => setGirlAwake(false), 1900);
                          }}
                          className="relative w-60 sm:w-68 md:w-74 lg:w-80 aspect-[15/16] cursor-pointer select-none"
                        >
                          {/* BACK HALF of 3D Paper Airplane Orbit (behind girl, z-0) */}
                          <motion.div
                            key={`plane-back-${planeOrbitKey}`}
                            aria-hidden="true"
                            initial={{ x: '112%', y: '18%', scale: 0.62, opacity: 0, rotate: -14 }}
                            animate={
                              planeOrbiting
                                ? {
                                    x: ['112%', '40%', '-50%', '-118%'],
                                    y: ['18%', '10%', '14%', '26%'],
                                    scale: [0.62, 0.56, 0.64, 0.72],
                                    opacity: [0, 0.72, 0.75, 0],
                                    rotate: [-14, -4, 8, 16],
                                  }
                                : { opacity: 0 }
                            }
                            transition={{
                              duration: 1.9,
                              delay: 1.9,
                              ease: 'easeInOut',
                            }}
                            className="absolute top-[18%] left-1/2 -translate-x-1/2 z-0 pointer-events-none"
                          >
                            <svg viewBox="0 0 64 40" className="w-10 h-7 sm:w-12 sm:h-8 drop-shadow-[0_6px_12px_rgba(0,0,0,0.28)]">
                              <path d="M62 8 L4 20 L26 24 Z" fill="#EAE0D3" />
                              <path d="M62 8 L26 24 L31 36 Z" fill="#C9BEB0" />
                              <path d="M62 8 L31 36 L44 26 Z" fill="#FBF5EC" />
                            </svg>
                          </motion.div>

                          {/* Girl layers (z-10) — TRUE transparent PNGs, zero box edge! */}
                          <img
                            src={clayHeroStoryteller}
                            alt={
                              lang === 'bn'
                                ? 'ডায়েরি ও কলম হাতে ৩ডি ক্লে গল্পকার'
                                : '3D clay storyteller holding an open journal and golden pen'
                            }
                            className={`absolute inset-0 z-10 w-full h-full object-contain object-bottom character-float-shadow transition-opacity duration-200 ${
                              girlAwake ? 'opacity-0' : 'opacity-100'
                            }`}
                          />
                          <img
                            src={clayHeroEyesOpen}
                            alt=""
                            aria-hidden="true"
                            className={`absolute inset-0 z-10 w-full h-full object-contain object-bottom character-float-shadow transition-opacity duration-200 ${
                              girlAwake ? 'opacity-100' : 'opacity-0'
                            }`}
                          />

                          {/* FRONT HALF of 3D Paper Airplane Orbit (in front of girl, z-30, slightly bigger & luminous!) */}
                          <motion.div
                            key={`plane-front-${planeOrbitKey}`}
                            aria-hidden="true"
                            initial={{ x: '-118%', y: '34%', scale: 0.9, opacity: 0, rotate: -10 }}
                            animate={
                              planeOrbiting
                                ? {
                                    x: ['-118%', '-32%', '46%', '112%'],
                                    y: ['34%', '46%', '36%', '18%'],
                                    scale: [0.85, 1.15, 1.06, 0.68],
                                    opacity: [0, 1, 1, 0],
                                    rotate: [-12, -2, 8, -8],
                                  }
                                : { opacity: 0 }
                            }
                            transition={{
                              duration: 1.9,
                              ease: 'easeInOut',
                            }}
                            className="absolute top-[22%] left-1/2 -translate-x-1/2 z-30 pointer-events-none flex items-center"
                          >
                            <span className="w-10 h-0.5 -mr-1 rounded-full bg-gradient-to-l from-[#FFF6E5]/85 via-white/40 to-transparent blur-[0.8px]" />
                            <svg viewBox="0 0 64 40" className="w-12 h-8 sm:w-14 sm:h-9 drop-shadow-[0_12px_18px_rgba(0,0,0,0.4)]">
                              <path d="M62 8 L4 20 L26 24 Z" fill="#FFF9F0" />
                              <path d="M62 8 L26 24 L31 36 Z" fill="#D4C7B7" />
                              <path d="M62 8 L31 36 L44 26 Z" fill="#F2E8DB" />
                              <path d="M62 8 L26 24 L44 26 Z" fill="#FFFFFF" opacity="0.65" />
                            </svg>
                          </motion.div>
                        </motion.div>
                      </motion.div>
                    </div>
                  </section>
                )}

                {/* 3 SLIM STACKED STAT BARS — Calm Zenin-inspired staggered scroll reveals + luminous hover glow */}
                <section className="px-4 sm:px-0 space-y-2.5">
                  <motion.div
                    initial={{ opacity: 0, y: 34, scale: 0.96 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.68, ease: [0.16, 1, 0.3, 1] }}
                    className="clay-tile-seafoam luminous-stat-hover rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl clay-icon-chip flex items-center justify-center text-[#1F5860] shrink-0">
                        <BookOpenText className="w-4 h-4" />
                      </span>
                      <span className="text-sm font-bold text-[#1B2936] truncate">
                        {lang === 'bn' ? 'গল্প জমা হয়েছে' : 'Stories Shared'}
                      </span>
                    </div>
                    <span className="font-num text-xl font-bold text-[#1B2936] shrink-0">
                      {formatNumber(stats.totalStories, lang)}
                    </span>
                  </motion.div>

                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 34, scale: 0.96 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.72, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => {
                      scrollToVideosPendingRef.current = true;
                      onSelectTab('social');
                    }}
                    className="w-full text-left clay-tile-mist luminous-stat-hover rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl clay-icon-chip flex items-center justify-center text-[#2D4559] shrink-0">
                        <Film className="w-4 h-4" />
                      </span>
                      <span className="text-sm font-bold text-[#1B2936] truncate">
                        {lang === 'bn' ? 'প্রকাশিত পর্ব' : 'Published Episodes'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-num text-xl font-bold text-[#1B2936]">
                        {formatNumber(publishedVideos.length, lang)}
                      </span>
                      <ArrowRight className="w-4 h-4 text-[#2D4559]/70" />
                    </div>
                  </motion.button>

                  <motion.button
                    type="button"
                    initial={{ opacity: 0, y: 34, scale: 0.96 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.76, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => {
                      scrollToPrivacyPendingRef.current = true;
                      onSelectTab('contact');
                    }}
                    className="w-full text-left clay-tile-lavender luminous-stat-hover rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl clay-icon-chip flex items-center justify-center text-[#4D3B82] shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </span>
                      <span className="text-sm font-bold text-[#1B2936] truncate">
                        {lang === 'bn' ? 'নিরাপত্তা ও গোপনীয়তা' : 'Safety & Privacy'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-num text-xl font-bold text-[#3F2E75]">
                        {lang === 'bn' ? '১০০%' : '100%'}
                      </span>
                      <ArrowRight className="w-4 h-4 text-[#4D3B82]/70" />
                    </div>
                  </motion.button>
                </section>

                {/* PUBLISHED FEATURED VIDEOS (Scroll reveal — only rendered when videos exist) */}
                {visibility.homeFeatured !== false && featuredVideos.length > 0 && (
                  <motion.section
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    className="px-4 sm:px-0 space-y-3"
                  >
                    <h2 className="font-editorial-display text-lg sm:text-xl font-bold night-text text-[#1B2936] px-1">
                      {t.featuredHeading}
                    </h2>
                    <div className="space-y-2.5">
                      {featuredVideos.slice(0, 4).map((video) => {
                        const displayTitle =
                          lang === 'bn'
                            ? video.titleBn || video.titleEn
                            : video.titleEn || video.titleBn;
                        return (
                          <button
                            key={video.id}
                            type="button"
                            onClick={() => onOpenVideo(video.slug || video.id)}
                            className="clay-row w-full p-2.5 rounded-2xl flex items-center justify-between gap-3 text-left"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-16 h-11 rounded-xl overflow-hidden bg-[#273B4E] shrink-0">
                                <img
                                  src={getYouTubeThumbnailUrl(video.youtubeId)}
                                  alt={displayTitle}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-bold truncate">
                                  {displayTitle}
                                </p>
                                <p className="text-xs opacity-70 truncate">
                                  {video.channel === 'keepsyn' ? 'Keepsyn' : 'অশ্রুঘর'}
                                </p>
                              </div>
                            </div>
                            <span className="w-9 h-9 rounded-full clay-btn-teal flex items-center justify-center shrink-0">
                              <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </motion.section>
                )}

                {/* Bottom Invitation Strip (Scroll-revealed at bottom of Home) */}
                <motion.section
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="mx-4 sm:mx-0 clay-hero rounded-2xl px-4 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 text-center sm:text-left"
                >
                  <div className="min-w-0">
                    <p className="text-sm sm:text-base font-bold text-[#F5F8FA]">
                      {lang === 'bn'
                        ? 'মনের ভেতরের না-বলা গল্পটা আজই লিখে ফেলুন'
                        : 'Have an untold memory on your heart?'}
                    </p>
                    <p className="text-xs text-[#C5D5E2] mt-0.5">
                      {lang === 'bn'
                        ? 'কোনো অ্যাকাউন্ট লাগবে না · সম্পূর্ণ গোপনীয়'
                        : 'No account required · Completely private'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectTab('write')}
                    className="clay-btn-teal px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 self-center sm:self-auto"
                  >
                    {lang === 'bn' ? 'এখনই লিখুন' : 'Start Writing'}
                  </button>
                </motion.section>
              </div>
            )}

            {/* ================= TAB 2: WRITE STORY (Zero Card Frames + Fixed 2-Handed Boy + Girl Duo) ================= */}
            {activeTab === 'write' && (
              <section className="clay-write-blend min-h-[calc(100dvh-56px)] sm:rounded-[28px] max-w-2xl mx-auto px-4 sm:px-8 pt-4 pb-10">
                {/* Side-by-side Cute Peeking Duo — TRUE transparent PNGs, zero box/card border on Daily & Night Mode! */}
                <div className="flex items-end justify-center gap-3 sm:gap-6 pointer-events-none select-none mb-2">
                  <motion.img
                    initial={{ opacity: 0, y: 18, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
                    src={clayPeekingBoy}
                    alt={lang === 'bn' ? 'বন্ধুত্বপূর্ণ ৩ডি গল্পকার ছেলে' : 'Friendly 3D clay boy storyteller'}
                    className="w-24 sm:w-32 h-auto object-contain duo-float-shadow"
                  />
                  <motion.img
                    initial={{ opacity: 0, y: 18, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.72, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                    src={clayPeekingWriter}
                    alt={lang === 'bn' ? 'বন্ধুত্বপূর্ণ ৩ডি গল্পলেখক মেয়ে' : 'Friendly 3D clay girl storyteller'}
                    className="w-28 sm:w-36 h-auto object-contain duo-float-shadow"
                  />
                </div>

                <motion.form
                  key={`form-shake-${shakeCount}`}
                  initial={false}
                  animate={shakeCount > 0 ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
                  transition={{ duration: 0.32 }}
                  onSubmit={handleSubmit}
                  noValidate
                  className="space-y-4 sm:space-y-5"
                >
                  <div className="text-center space-y-2 pb-1">
                    <h1 className="font-editorial-display clay-write-heading text-[1.68rem] sm:text-[2.1rem] font-bold leading-[1.34] tracking-[-0.01em]">
                      {lang === 'bn' ? 'মন খুলে লিখুন, আমরা শুনছি' : 'Write freely — we are listening'}
                    </h1>
                    <div className="w-12 h-0.5 rounded-full bg-gradient-to-r from-[#6F58AC] to-[#458B9D] mx-auto opacity-75" />
                    <p className="text-[11.5px] sm:text-[13px] font-medium italic night-muted text-[#4A5E70] whitespace-nowrap overflow-hidden text-ellipsis px-1">
                      {lang === 'bn'
                        ? 'আপনার মোবাইল নম্বর ও ইমেইল কখনোই প্রকাশ করা হবে না'
                        : 'Your mobile number and email are never made public.'}
                    </p>
                  </div>

                  {formError && (
                    <div className="p-3 rounded-xl bg-[#FCEBEC] border border-[#EAB2B8] flex items-center gap-2 text-xs sm:text-sm text-[#A52B39] font-medium">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{formError}</span>
                    </div>
                  )}

                  {/* Gorgeous Elevated Title Input Bar */}
                  <div className="space-y-1">
                    <div className="clay-field flex items-center gap-2.5 px-2.5 py-2 rounded-2xl border-[#8B76C8]/35 shadow-[0_6px_18px_-8px_rgba(111,88,172,0.22)] focus-within:border-[#6F58AC] focus-within:ring-2 focus-within:ring-[#7B63B8]/25">
                      <button
                        type="button"
                        onClick={() => titleInputRef.current?.focus()}
                        aria-label={t.placeholderTitle}
                        className="w-10 h-10 rounded-xl clay-badge-lavender flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                      >
                        <Feather className="w-4.5 h-4.5" />
                      </button>
                      <input
                        ref={titleInputRef}
                        id="story-title"
                        type="text"
                        maxLength={200}
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={t.placeholderTitle}
                        className="flex-1 min-w-0 bg-transparent text-sm sm:text-base font-semibold placeholder:font-medium focus:outline-none py-1 pr-2"
                      />
                    </div>
                  </div>

                  {/* Full Story — Slim 1-line auto-growing field + Envelope Seal Collapse ("গল্প ঠিক আছে ✓") */}
                  <motion.div
                    animate={
                      clearingDraft
                        ? { opacity: 0, scale: 0.96, height: 0 }
                        : { opacity: 1, scale: 1, height: 'auto' }
                    }
                    transition={{ duration: 0.22 }}
                    className="space-y-1.5 overflow-hidden"
                  >
                    {/* Tightly grouped compact header row — label + "গল্প ঠিক আছে ✓" + Trash right beside it */}
                    <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 px-1">
                      <label htmlFor="story-body" className="text-xs font-bold night-text text-[#223446]">
                        {t.labelStory} <span className="text-[#C83E4D]">*</span>
                      </label>

                      {body.trim().length > 0 && !storySealed && (
                        <button
                          type="button"
                          onClick={() => setStorySealed(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/85 night-card-subtle text-[#36495B] border border-[#CBD6DF] text-[11px] font-bold hover:bg-[#EFE9FB] hover:border-[#A896D6] hover:text-[#523C8C] active:scale-95 transition-all"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#6F58AC]" />
                          <span>{lang === 'bn' ? 'খামে রাখুন' : 'Seal Story'}</span>
                        </button>
                      )}

                      {wordCount > 0 && (
                        <span className="font-num tabular-nums text-[11px] font-semibold night-muted text-[#526576]">
                          · {formatNumber(wordCount, lang)} {t.wordsLabel}
                        </span>
                      )}

                      {body.length > 0 && (
                        <AnimatePresence mode="wait">
                          {confirmClearDraft ? (
                            <motion.span
                              key="confirm-clear"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              className="inline-flex items-center gap-1.5 text-[11px] ml-auto"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setStorySealed(false);
                                  handleClearDraft();
                                }}
                                className="text-[#C83E4D] font-bold hover:underline"
                              >
                                {lang === 'bn' ? 'হ্যাঁ' : 'Yes'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmClearDraft(false)}
                                className="night-muted text-[#526576]"
                              >
                                {lang === 'bn' ? 'না' : 'No'}
                              </button>
                            </motion.span>
                          ) : (
                            <motion.button
                              key="trash-btn"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              type="button"
                              onClick={() => setConfirmClearDraft(true)}
                              title={t.clearDraft}
                              className="night-muted text-[#526576] hover:text-[#C83E4D] transition-colors ml-auto"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </motion.button>
                          )}
                        </AnimatePresence>
                      )}
                    </div>

                    <AnimatePresence mode="wait" initial={false}>
                      {storySealed ? (
                        /* Compact 2-Line Sealed Letter Envelope View (keeps long 10,000-word stories tidy!) */
                        <motion.button
                          key="story-envelope-sealed"
                          type="button"
                          onClick={() => setStorySealed(false)}
                          initial={{ opacity: 0, scaleY: 0.72, y: -6 }}
                          animate={{ opacity: 1, scaleY: 1, y: 0 }}
                          exit={{ opacity: 0, scaleY: 0.85, y: 4 }}
                          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                          className="relative w-full text-left overflow-hidden rounded-2xl border border-[#C7BBE6] bg-gradient-to-br from-[#F7F3FB] via-[#EFEAF8] to-[#E6F0F4] px-4 pt-6 pb-3.5 shadow-[0_10px_22px_-12px_rgba(91,68,156,0.3)] group"
                        >
                          {/* Clean top envelope flap crease — positioned cleanly ABOVE text with zero overlap */}
                          <svg
                            viewBox="0 0 400 22"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                            className="absolute top-0 left-0 right-0 w-full h-4 opacity-50 pointer-events-none"
                          >
                            <path
                              d="M0,0 L200,20 L400,0"
                              fill="rgba(195,180,228,0.22)"
                              stroke="#9B87CC"
                              strokeWidth="1.2"
                            />
                          </svg>

                          <div className="relative flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-9 h-9 rounded-full clay-badge-lavender flex items-center justify-center shrink-0 shadow-sm">
                                <Mail className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#46337B] truncate leading-snug">
                                  {lang === 'bn'
                                    ? `খামে সংরক্ষিত · ${formatNumber(wordCount, lang)} শব্দ`
                                    : `Sealed safely · ${wordCount} words`}
                                </p>
                                <p className="text-[11px] text-[#5B6B7B] truncate mt-0.5 font-medium">
                                  {title.trim() || body.trim().slice(0, 80)}
                                </p>
                              </div>
                            </div>

                            <span className="shrink-0 px-2.5 py-1 rounded-full bg-white text-[#5B449C] text-[11px] font-bold shadow-xs group-hover:bg-[#5B449C] group-hover:text-white transition-colors">
                              {lang === 'bn' ? 'খুলুন' : 'Edit'}
                            </span>
                          </div>
                        </motion.button>
                      ) : (
                        <motion.div
                          key="story-textarea-open"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scaleY: 0.78 }}
                          transition={{ duration: 0.22 }}
                        >
                          <textarea
                            ref={(el) => {
                              storyTextareaRef.current = el;
                              if (el && el.value) {
                                el.style.height = 'auto';
                                el.style.height = `${Math.max(48, el.scrollHeight)}px`;
                              }
                            }}
                            id="story-body"
                            rows={1}
                            value={body}
                            onChange={(e) => {
                              setBody(e.target.value);
                              if (fieldErrors.body && e.target.value.trim().length >= 20) {
                                setFieldErrors((prev) => ({ ...prev, body: undefined }));
                              }
                            }}
                            placeholder={t.placeholderStory}
                            className={`clay-field w-full px-3.5 py-2.5 text-sm sm:text-base leading-[1.68] resize-none overflow-hidden min-h-[48px] ${
                              fieldErrors.body ? 'clay-input-error' : ''
                            }`}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {fieldErrors.body && (
                      <p className="text-xs font-semibold text-[#C83E4D] flex items-center gap-1.5 pl-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{fieldErrors.body}</span>
                      </p>
                    )}

                    {(draftSavedAt || isLongManuscript) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] px-1">
                        {draftSavedAt && (
                          <span className="text-[#266F52] font-semibold">
                            {t.draftSaved} · {draftSavedAt}
                          </span>
                        )}
                        {isLongManuscript && <span className="text-[#9E6B20]">{t.longScriptNote}</span>}
                      </div>
                    )}
                  </motion.div>

                  {/* Name & Country SIDE-BY-SIDE even on mobile (English + Native country labels!) */}
                  <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
                    <div className="space-y-1">
                      <label htmlFor="submitter-name" className="block text-xs font-bold night-text text-[#223446] pl-1">
                        {t.labelName} <span className="text-[#C83E4D]">*</span>
                      </label>
                      <input
                        id="submitter-name"
                        type="text"
                        maxLength={120}
                        autoComplete="name"
                        value={submitterName}
                        onChange={(e) => {
                          setSubmitterName(e.target.value);
                          if (fieldErrors.submitterName && e.target.value.trim()) {
                            setFieldErrors((prev) => ({ ...prev, submitterName: undefined }));
                          }
                        }}
                        placeholder={t.placeholderName}
                        className={`clay-field w-full min-h-[46px] px-3 py-2 text-xs sm:text-sm font-medium ${
                          fieldErrors.submitterName ? 'clay-input-error' : ''
                        }`}
                      />
                      {fieldErrors.submitterName && (
                        <p className="text-[11px] font-semibold text-[#C83E4D] pl-1">
                          {fieldErrors.submitterName}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-bold night-text text-[#223446] pl-1">
                        {t.labelCountry}
                      </label>
                      <CountrySelect
                        value={countryCode}
                        customName={countryName}
                        lang={lang}
                        searchPlaceholder={t.searchCountry}
                        onChange={(code, name) => {
                          countryTouchedRef.current = true;
                          setCountryCode(code);
                          setCountryName(name);
                        }}
                      />
                    </div>
                  </div>

                  {/* Mobile & Email */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 min-h-[22px]">
                        <label
                          htmlFor="submitter-whatsapp"
                          className="text-xs font-bold night-text text-[#223446] whitespace-nowrap"
                        >
                          {lang === 'bn' ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Mobile (Optional)'}
                        </label>
                        {/* Only appear once entered phone matches complete digits for selected country, with NO default pre-selected! */}
                        <AnimatePresence>
                          {isPhoneCompleteForCountry(whatsapp, countryCode) && (
                            <motion.div
                              key="wa-question-inline"
                              initial={{ opacity: 0, x: 4, scale: 0.94 }}
                              animate={{ opacity: 1, x: 0, scale: 1 }}
                              exit={{ opacity: 0, x: 4, scale: 0.94 }}
                              transition={{ duration: 0.2 }}
                              className="inline-flex items-center gap-1.5 shrink-0"
                            >
                              <span className="text-[10.5px] font-semibold night-muted text-[#526576] whitespace-nowrap">
                                {lang === 'bn' ? 'এই নাম্বারে হোয়াটসঅ্যাপ আছে?' : 'WhatsApp on this number?'}
                              </span>
                              <div className="inline-flex items-center p-0.5 rounded-full bg-white/85 night-card-subtle border border-[#CBD6DF]">
                                <button
                                  type="button"
                                  onClick={() => setHasWhatsapp(hasWhatsapp === true ? null : true)}
                                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold leading-none transition-all ${
                                    hasWhatsapp === true
                                      ? 'bg-[#2C7A68] text-white shadow-xs'
                                      : 'text-[#526576] hover:text-[#1B2936]'
                                  }`}
                                >
                                  {lang === 'bn' ? 'হ্যাঁ' : 'Yes'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setHasWhatsapp(hasWhatsapp === false ? null : false)}
                                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold leading-none transition-all ${
                                    hasWhatsapp === false
                                      ? 'bg-[#273B4E] text-white shadow-xs'
                                      : 'text-[#526576] hover:text-[#1B2936]'
                                  }`}
                                >
                                  {lang === 'bn' ? 'না' : 'No'}
                                </button>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-9 h-9 rounded-full clay-badge-teal flex items-center justify-center shrink-0">
                          <MessageCircle className="w-4 h-4" />
                        </span>
                        <input
                          id="submitter-whatsapp"
                          type="tel"
                          inputMode="tel"
                          maxLength={40}
                          autoComplete="tel"
                          value={whatsapp}
                          onChange={(e) => setWhatsapp(e.target.value)}
                          placeholder={lang === 'bn' ? '+৮৮০ ১৭...' : '+1 555...'}
                          className={`clay-field flex-1 min-w-0 min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium ${
                            whatsapp.trim().length > 0 && !isPhoneCompleteForCountry(whatsapp, countryCode)
                              ? 'clay-input-error'
                              : ''
                          }`}
                        />
                      </div>
                      {whatsapp.trim().length > 0 && !isPhoneCompleteForCountry(whatsapp, countryCode) && (
                        <p className="text-[11px] font-semibold text-[#C83E4D] flex items-center gap-1 pl-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {lang === 'bn'
                              ? 'নম্বরটি ভুল বা অসম্পূর্ণ — নির্বাচিত দেশ অনুযায়ী সঠিক নম্বর দিন।'
                              : 'This number looks invalid or incomplete for the selected country.'}
                          </span>
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="submitter-email" className="block text-xs font-bold night-text text-[#223446] pl-1">
                        {t.labelEmail}
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="w-9 h-9 rounded-full clay-badge-lavender flex items-center justify-center shrink-0">
                          <Mail className="w-4 h-4" />
                        </span>
                        <input
                          id="submitter-email"
                          type="email"
                          inputMode="email"
                          maxLength={160}
                          autoComplete="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (fieldErrors.email) {
                              setFieldErrors((prev) => ({ ...prev, email: undefined }));
                            }
                          }}
                          placeholder={t.placeholderEmail}
                          className={`clay-field flex-1 min-w-0 min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium ${
                            fieldErrors.email ? 'clay-input-error' : ''
                          }`}
                        />
                      </div>
                      {fieldErrors.email && (
                        <p className="text-[11px] font-semibold text-[#C83E4D] pl-1">{fieldErrors.email}</p>
                      )}
                    </div>
                  </div>

                  {/* Privacy Choice — Single-Line Fixed Height Buttons (NO wrapping on select!) */}
                  <div className="space-y-2.5 pt-1">
                    <p className="text-xs font-bold night-text text-[#223446] pl-1">
                      {lang === 'bn'
                        ? 'আপনার পরিচয় কি গোপন রাখতে চান?'
                        : 'Keep your identity private?'}
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setKeepIdentityPrivate(true)}
                        className={`relative h-[48px] px-2.5 sm:px-3.5 rounded-2xl text-[12px] sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all border ${
                          keepIdentityPrivate
                            ? 'bg-[#273B4E] text-white border-[#273B4E] shadow-md'
                            : 'night-card-subtle bg-white/90 text-[#34495A] border-[#CBD6DF] hover:bg-white'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>{lang === 'bn' ? 'হ্যাঁ, গোপন রাখুন' : 'Keep Private'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setKeepIdentityPrivate(false)}
                        className={`relative h-[48px] px-2.5 sm:px-3.5 rounded-2xl text-[12px] sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all border ${
                          !keepIdentityPrivate
                            ? 'bg-[#6F58AC] text-white border-[#6F58AC] shadow-md'
                            : 'night-card-subtle bg-white/90 text-[#34495A] border-[#CBD6DF] hover:bg-white'
                        }`}
                      >
                        <UserRound className="w-3.5 h-3.5 shrink-0" />
                        <span>{lang === 'bn' ? 'না, নাম বলা যাবে' : 'Show My Name'}</span>
                      </button>
                    </div>

                    {/* Conditional Identity Credit Note Box when "Show My Name" is selected */}
                    <AnimatePresence initial={false}>
                      {!keepIdentityPrivate && (
                        <motion.div
                          key="identity-credit-box"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22 }}
                          className="overflow-hidden pt-1"
                        >
                          <input
                            id="identity-note"
                            type="text"
                            maxLength={500}
                            value={identityNote}
                            onChange={(e) => setIdentityNote(e.target.value)}
                            placeholder={
                              lang === 'bn'
                                ? 'কীভাবে আপনার পরিচয় বলবো লিখুন (ঐচ্ছিক — না লিখলে আমাদের মতো করে বলবো)'
                                : "How should we credit you? (Optional — otherwise we'll mention you naturally)"
                            }
                            className="clay-field w-full min-h-[46px] px-3.5 py-2 text-xs sm:text-sm font-medium"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Purple Submit Button — Glowing Rocket Exhaust-Trail Launch Animation */}
                  <div className="pt-2 space-y-2.5">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="clay-btn-lavender relative w-full min-h-[56px] px-6 py-3 rounded-full text-sm sm:text-base font-bold overflow-hidden flex items-center justify-center disabled:opacity-100"
                    >
                      {/* Luminous sweep progress fill */}
                      {submitting && (
                        <motion.span
                          initial={{ width: '0%' }}
                          animate={{ width: '100%' }}
                          transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1] }}
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#57A0B2]/55 via-white/25 to-[#FFD89B]/45 pointer-events-none"
                        />
                      )}

                      {/* Rocket + glowing exhaust streak gliding left → right */}
                      {launchingPlane && (
                        <motion.div
                          initial={{ left: '4%', opacity: 0 }}
                          animate={{
                            left: ['4%', '8%', '96%'],
                            opacity: [0, 1, 1],
                            y: [0, -1, 0, 1, 0],
                          }}
                          transition={{
                            duration: 1.25,
                            times: [0, 0.14, 1],
                            ease: [0.32, 0, 0.18, 1],
                          }}
                          className="absolute top-1/2 -translate-y-1/2 flex items-center pointer-events-none z-20"
                        >
                          <span className="w-16 h-1.5 -mr-1 rounded-full bg-gradient-to-l from-[#FFE4A8] via-white/75 to-transparent blur-[1px]" />
                          <Rocket className="w-5.5 h-5.5 text-white rotate-45 drop-shadow-[0_0_8px_rgba(255,228,168,0.9)]" />
                        </motion.div>
                      )}

                      <span className="relative z-10 inline-flex items-center gap-2">
                        {!submitting && <Rocket className="w-4.5 h-4.5 rotate-45 shrink-0" />}
                        <span className={submitting ? 'opacity-90 text-xs sm:text-sm tracking-wide' : ''}>
                          {submitting
                            ? lang === 'bn'
                              ? 'আপনার গল্প নিরাপদে পাঠানো হচ্ছে...'
                              : 'Sending your story safely...'
                            : lang === 'bn'
                            ? 'গল্পটি সাবমিট করুন'
                            : 'Submit Story'}
                        </span>
                      </span>
                    </button>

                    <p className="text-[11px] night-muted text-[#526576] text-center flex items-center justify-center gap-1.5">
                      <Lock className="w-3 h-3 shrink-0 text-[#7B63B8]" />
                      <span>
                        {lang === 'bn'
                          ? 'শুধুমাত্র আমাদের অ্যাডমিন টিম আপনার গল্প দেখতে পারবে'
                          : 'Only our editorial team can read your submission'}
                      </span>
                    </p>
                  </div>
                </motion.form>
              </section>
            )}

            {/* ================= TAB 3: SOCIAL MEDIA (Expandable 5-Logo Row + Slim Website Bar + Inline YouTube Videos) ================= */}
            {activeTab === 'social' && (
              <section className="max-w-3xl mx-auto space-y-5 pt-2 pb-6">
                <div className="space-y-1.5 px-1">
                  <h1 className="font-editorial-display text-2xl sm:text-4xl font-bold night-text text-[#1B2936]">
                    {t.socialHeading}
                  </h1>
                  <p className="text-xs sm:text-sm night-muted text-[#526576] max-w-xl leading-relaxed">
                    {t.socialSub}
                  </p>
                </div>

                {/* 1. Liquid Brand-Color Morph Row (YouTube → Facebook → Instagram → X → TikTok)
                    Clicking ANY icon floods that brand's exact color outward across ALL neighbors from its center,
                    then smoothly unfolds downward showing ONLY its configured links! */}
                {visibleIconPlatforms.length > 0 && (
                  <motion.div
                    layout
                    transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                    className="relative rounded-3xl overflow-hidden clay-panel shadow-[0_14px_30px_-14px_rgba(34,53,70,0.24)]"
                  >
                    {/* Base Icon Strip (always rendered inside container, sits behind liquid flood on expand/exit) */}
                    <div
                      className={`flex items-stretch gap-2 sm:gap-3 p-2 sm:p-2.5 transition-opacity duration-200 ${
                        activeExpandedPlatform
                          ? 'opacity-0 pointer-events-none absolute inset-x-0 top-0 z-10'
                          : 'opacity-100 relative z-10'
                      }`}
                    >
                      {visibleIconPlatforms.map((platform, idx) => {
                        const Icon = platform.icon;
                        const originPct = ((idx + 0.5) / visibleIconPlatforms.length) * 100;
                        return (
                          <motion.button
                            key={platform.key}
                            type="button"
                            whileHover={{ y: -2, scale: 1.04 }}
                            whileTap={{ scale: 0.92 }}
                            onClick={() => {
                              setExpandOriginPct(originPct);
                              setExpandedSocial(platform.key);
                            }}
                            aria-label={platform.label}
                            title={platform.label}
                            className="flex-1 min-w-0 aspect-square max-h-[82px] rounded-2xl flex items-center justify-center cursor-pointer bg-white/60 night-card-subtle border border-white/80"
                          >
                            <span
                              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl ${platform.badgeClass} flex items-center justify-center shrink-0`}
                            >
                              <Icon className="w-5.5 h-5.5 sm:w-6 sm:h-6" />
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>

                    {/* Liquid Expanding Brand-Color Flood Overlay + Unfolding Link Stack */}
                    <AnimatePresence initial={false}>
                      {activeExpandedPlatform && (
                        <motion.div
                          key={`social-liquid-${activeExpandedPlatform.key}`}
                          initial={{
                            clipPath: `circle(0% at ${expandOriginPct}% 42px)`,
                            opacity: 0.92,
                          }}
                          animate={{
                            clipPath: `circle(165% at ${expandOriginPct}% 42px)`,
                            opacity: 1,
                          }}
                          exit={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            clipPath: `circle(0% at ${expandOriginPct}% 42px)`,
                            opacity: 0.88,
                          }}
                          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                          className={`relative z-20 p-4 sm:p-5 ${activeExpandedPlatform.expandedSurfaceClass}`}
                        >
                          <div className="flex items-center justify-between gap-3 mb-3.5">
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0 ring-1 ring-white/25">
                                <activeExpandedPlatform.icon className="w-5 h-5 text-white" />
                              </span>
                              <div className="min-w-0">
                                <h2 className="font-editorial-display text-lg sm:text-xl font-bold truncate">
                                  {activeExpandedPlatform.label}
                                </h2>
                                <p className="text-[11px] text-white/80">
                                  {lang === 'bn'
                                    ? `${formatNumber(activeExpandedPlatform.links.length, lang)}টি লিংক`
                                    : `${activeExpandedPlatform.links.length} link${activeExpandedPlatform.links.length > 1 ? 's' : ''}`}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setExpandedSocial(null)}
                              aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                              className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center shrink-0 active:scale-95 transition-all"
                            >
                              <X className="w-4.5 h-4.5" />
                            </button>
                          </div>

                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                            className="space-y-2 overflow-hidden"
                          >
                            {activeExpandedPlatform.links.map((item) => (
                              <a
                                key={item.id}
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-3 rounded-2xl bg-black/18 hover:bg-black/28 border border-white/18 px-3.5 py-3 transition-colors group"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-white truncate">
                                    {item.name || activeExpandedPlatform.label}
                                  </p>
                                  <p className="text-[11px] text-white/75 truncate mt-0.5">
                                    {item.url}
                                  </p>
                                </div>
                                <ArrowUpRight className="w-4 h-4 text-white/90 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0" />
                              </a>
                            ))}
                          </motion.div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}

                {/* 2. Slim Website Bar Below the 5 Icons (Matches Home Stat Strip Size!)
                    Expands downward into a sculpted slate card WITHOUT hiding the 5 social icons above */}
                {showWebsiteBar && (
                  <div className="space-y-2">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.99 }}
                      onClick={() => setWebsiteExpanded((prev) => !prev)}
                      className="w-full clay-tile-seafoam luminous-stat-hover rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl clay-icon-chip flex items-center justify-center text-[#1F5860] shrink-0">
                          <Globe className="w-4 h-4" />
                        </span>
                        <span className="text-sm font-bold text-[#1B2936] truncate">
                          {lang === 'bn' ? 'আমাদের ওয়েবসাইট' : 'Our Websites'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-num text-base font-bold text-[#1B2936]">
                          {formatNumber(websiteLinks.length, lang)}
                        </span>
                        {websiteExpanded ? (
                          <X className="w-4 h-4 text-[#1F5860]" />
                        ) : (
                          <ArrowRight className="w-4 h-4 text-[#1F5860]/80" />
                        )}
                      </div>
                    </motion.button>

                    <AnimatePresence initial={false}>
                      {websiteExpanded && (
                        <motion.div
                          key="website-expanded-panel"
                          initial={{ opacity: 0, height: 0, y: -6 }}
                          animate={{ opacity: 1, height: 'auto', y: 0 }}
                          exit={{ opacity: 0, height: 0, y: -6 }}
                          transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="clay-hero rounded-3xl p-4 sm:p-5 space-y-2.5">
                            <div className="flex items-center justify-between gap-2 pb-1">
                              <span className="text-xs font-bold text-[#C8D8E6]">
                                {lang === 'bn'
                                  ? `আমাদের ওয়েবসাইটসমূহ (${formatNumber(websiteLinks.length, lang)})`
                                  : `Our Websites (${websiteLinks.length})`}
                              </span>
                              <button
                                type="button"
                                onClick={() => setWebsiteExpanded(false)}
                                aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                                className="w-7 h-7 rounded-full bg-white/12 hover:bg-white/22 text-white flex items-center justify-center"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            {websiteLinks.map((item) => (
                              <a
                                key={item.id}
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-3 rounded-2xl bg-white/10 hover:bg-white/18 border border-white/12 px-3.5 py-3 transition-colors group"
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-[#F5F8FA] truncate">
                                    {item.name || item.url}
                                  </p>
                                  <p className="text-[11px] text-[#C5D5E2] truncate mt-0.5">
                                    {item.url}
                                  </p>
                                </div>
                                <ExternalLink className="w-4 h-4 text-[#8CD0D6] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                              </a>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {visibleIconPlatforms.length === 0 && !showWebsiteBar && (
                  <div className="clay-panel rounded-3xl p-8 text-center text-sm night-muted text-[#526576]">
                    {lang === 'bn'
                      ? 'এই মুহূর্তে কোনো সোশ্যাল লিংক প্রদর্শিত হচ্ছে না।'
                      : 'No social channels are currently visible.'}
                  </div>
                )}

                {/* 3. Published YouTube Story Episodes Section (Plays INLINE inside each card!) */}
                <div id="social-videos-section" className="pt-3 space-y-3.5 scroll-mt-20">
                  <div className="flex items-center justify-between gap-3 px-1">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#E52D27] text-white flex items-center justify-center shrink-0 shadow-sm">
                        <Film className="w-4 h-4" />
                      </span>
                      <h2 className="font-editorial-display text-lg sm:text-xl font-bold night-text text-[#1B2936] truncate">
                        {lang === 'bn' ? 'প্রকাশিত গল্পের ভিডিও' : 'Published Story Videos'}
                      </h2>
                    </div>
                    {publishedVideos.length > 0 && (
                      <span className="font-num text-xs font-bold night-muted text-[#526576] px-2.5 py-1 rounded-full bg-white/65 night-card-subtle shrink-0">
                        {formatNumber(publishedVideos.length, lang)}
                      </span>
                    )}
                  </div>

                  {publishedVideos.length === 0 ? (
                    <div className="clay-panel rounded-3xl p-8 text-center space-y-1.5">
                      <Youtube className="w-8 h-8 mx-auto text-[#E52D27]/70" />
                      <p className="text-sm font-semibold night-text text-[#1B2936]">
                        {lang === 'bn'
                          ? 'এখনো কোনো ভিডিও প্রকাশ করা হয়নি'
                          : 'No story videos published yet'}
                      </p>
                      <p className="text-xs night-muted text-[#526576]">
                        {lang === 'bn'
                          ? 'শীঘ্রই আমাদের নতুন অ্যানিমেটেড গল্পের ভিডিও এখানে যুক্ত হবে।'
                          : 'New animated story episodes will appear here soon.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {publishedVideos.map((video, idx) => {
                        const displayTitle =
                          lang === 'bn'
                            ? video.titleBn || video.titleEn
                            : video.titleEn || video.titleBn;
                        const isPlaying = playingVideoId === video.id;

                        return (
                          <motion.article
                            key={video.id}
                            initial={{ opacity: 0, y: 24 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, amount: 0.15 }}
                            transition={{
                              duration: 0.55,
                              delay: Math.min(idx * 0.05, 0.2),
                              ease: [0.16, 1, 0.3, 1],
                            }}
                            className="clay-panel rounded-3xl overflow-hidden shadow-[0_16px_34px_-18px_rgba(34,53,70,0.3)]"
                          >
                            {/* 16:9 Video Area — Thumbnail with Centered Play OR Live Inline Official YouTube Player */}
                            <div className="relative aspect-video w-full bg-[#131C26]">
                              {isPlaying ? (
                                <iframe
                                  src={getYouTubeEmbedUrl(video.youtubeId, true)}
                                  title={displayTitle || 'Story Episode'}
                                  className="w-full h-full border-0"
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                  allowFullScreen
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPlayingVideoId(video.id)}
                                  aria-label={
                                    lang === 'bn'
                                      ? `${displayTitle} প্লে করুন`
                                      : `Play ${displayTitle}`
                                  }
                                  className="group relative w-full h-full block cursor-pointer"
                                >
                                  <img
                                    src={getYouTubeThumbnailUrl(video.youtubeId)}
                                    alt={displayTitle}
                                    loading="lazy"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                  />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/15 to-transparent flex items-center justify-center">
                                    <span className="w-15 h-15 sm:w-16 sm:h-16 rounded-full bg-[#E52D27]/95 text-white flex items-center justify-center shadow-[0_10px_28px_rgba(229,45,39,0.55)] ring-4 ring-white/30 transition-transform duration-200 group-hover:scale-110 group-active:scale-95">
                                      <Play className="w-7 h-7 fill-white ml-1" />
                                    </span>
                                  </div>
                                </button>
                              )}
                            </div>

                            {/* Title neatly BELOW the video frame */}
                            <div className="px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
                              <h3 className="text-sm sm:text-base font-bold night-text text-[#1B2936] leading-snug line-clamp-2">
                                {displayTitle || (lang === 'bn' ? 'অ্যানিমেটেড গল্প' : 'Animated Story')}
                              </h3>
                              <button
                                type="button"
                                onClick={() => onOpenVideo(video.slug || video.id)}
                                title={lang === 'bn' ? 'আলাদা পেজে দেখুন' : 'Open episode page'}
                                className="w-9 h-9 rounded-full clay-icon-chip flex items-center justify-center text-[#2D4559] hover:text-[#6F58AC] shrink-0 active:scale-95 transition-transform"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </button>
                            </div>
                          </motion.article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* ================= TAB 4: CONTACT (Sculpted Clay, Privacy-Safe) ================= */}
            {activeTab === 'contact' && (
              <section className="max-w-3xl mx-auto space-y-6 pt-2">
                <div className="space-y-1.5 px-1">
                  <p className="text-xs font-semibold text-[#3E7E8F]">
                    {lang === 'bn' ? 'সরাসরি যোগাযোগ' : 'Direct Support'}
                  </p>
                  <h1 className="font-editorial-display text-3xl sm:text-4xl font-bold text-[#1B2936]">
                    {t.contactHeading}
                  </h1>
                  <p className="text-sm sm:text-base text-[#526576]">
                    {t.contactSub}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {/* WhatsApp Clay Card (never prints raw phone number) */}
                  <motion.div
                    whileHover={{ y: -4 }}
                    className="clay-tile-seafoam rounded-[28px] p-7 flex flex-col justify-between gap-7"
                  >
                    <div className="space-y-3">
                      <div className="w-13 h-13 rounded-2xl clay-icon-chip flex items-center justify-center text-[#1F6A57]">
                        <MessageCircle className="w-6 h-6" />
                      </div>
                      <h2 className="font-editorial-display text-2xl font-bold text-[#1B2936]">
                        {t.contactWhatsappTitle}
                      </h2>
                      <p className="text-sm text-[#2F4E54] leading-relaxed">
                        {t.contactWhatsappDesc}
                      </p>
                    </div>
                    {sanitizedWhatsapp ? (
                      <div className="flex items-center gap-2">
                        <a
                          href={`https://wa.me/${sanitizedWhatsapp}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="clay-btn-teal flex-1 min-h-[48px] px-4 py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2"
                        >
                          <MessageCircle className="w-4 h-4 shrink-0" />
                          <span>{t.contactWhatsappAction}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyContactLink('wa', `https://wa.me/${sanitizedWhatsapp}`)
                          }
                          aria-label={lang === 'bn' ? 'হোয়াটসঅ্যাপ লিংক কপি করুন' : 'Copy WhatsApp link'}
                          className="w-12 h-12 rounded-full clay-icon-chip text-[#1B2936] flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                        >
                          {copiedContact === 'wa' ? (
                            <Check className="w-4 h-4 text-[#1F6A57]" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-[#2F4E54]">{t.contactUnavailable}</p>
                    )}
                  </motion.div>

                  {/* Email Clay Card (never prints raw email address) */}
                  <motion.div
                    whileHover={{ y: -4 }}
                    className="clay-tile-lavender rounded-[28px] p-7 flex flex-col justify-between gap-7"
                  >
                    <div className="space-y-3">
                      <div className="w-13 h-13 rounded-2xl clay-icon-chip flex items-center justify-center text-[#5B449C]">
                        <Mail className="w-6 h-6" />
                      </div>
                      <h2 className="font-editorial-display text-2xl font-bold text-[#1B2936]">
                        {t.contactEmailTitle}
                      </h2>
                      <p className="text-sm text-[#3F3466] leading-relaxed">
                        {t.contactEmailDesc}
                      </p>
                    </div>
                    {regionalEmail ? (
                      <div className="flex items-center gap-2">
                        <a
                          href={`mailto:${regionalEmail}`}
                          className="clay-btn-lavender flex-1 min-h-[48px] px-4 py-3 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2"
                        >
                          <Mail className="w-4 h-4 shrink-0" />
                          <span>{t.contactEmailAction}</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleCopyContactLink('email', `mailto:${regionalEmail}`)}
                          aria-label={lang === 'bn' ? 'ইমেইল লিংক কপি করুন' : 'Copy email link'}
                          className="w-12 h-12 rounded-full clay-icon-chip text-[#1B2936] flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                        >
                          {copiedContact === 'email' ? (
                            <Check className="w-4 h-4 text-[#1F6A57]" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-[#3F3466]">{t.contactUnavailable}</p>
                    )}
                  </motion.div>
                </div>

                {/* Standalone Equal-Sized Privacy & Usage Cards (NO outer wrapper card nesting!) */}
                <div
                  id="contact-privacy-guide"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-5 scroll-mt-16"
                >
                  <div className="clay-tile-mist rounded-[28px] p-6 sm:p-7 flex flex-col gap-3">
                    <div className="w-12 h-12 rounded-2xl clay-icon-chip flex items-center justify-center text-[#4D3B82] shrink-0">
                      <Lock className="w-5 h-5" />
                    </div>
                    <h2 className="font-editorial-display text-xl font-bold text-[#1B2936]">
                      {lang === 'bn' ? 'নম্বর ও ইমেইল গোপন' : 'Private Contact Info'}
                    </h2>
                    <p className="text-sm text-[#2F4152] leading-relaxed">
                      {lang === 'bn'
                        ? 'আপনার মোবাইল নম্বর ও ইমেইল কখনোই কোনো ভিডিও বা ওয়েবসাইটে প্রকাশ করা হয় না।'
                        : 'Your mobile number and email address are never published anywhere.'}
                    </p>
                  </div>

                  <div className="clay-tile-seafoam rounded-[28px] p-6 sm:p-7 flex flex-col gap-3">
                    <div className="w-12 h-12 rounded-2xl clay-icon-chip flex items-center justify-center text-[#1F5860] shrink-0">
                      <UserRound className="w-5 h-5" />
                    </div>
                    <h2 className="font-editorial-display text-xl font-bold text-[#1B2936]">
                      {lang === 'bn' ? 'পরিচয়ের স্বাধীনতা' : 'Your Identity Choice'}
                    </h2>
                    <p className="text-sm text-[#25444A] leading-relaxed">
                      {lang === 'bn'
                        ? 'চাইলে নাম গোপন রেখে গল্প পাঠান, অথবা ‘নাম বলা যাবে’ বেছে নিলে আমরা ভিডিওতে আপনার পরিচয় উল্লেখ করব।'
                        : 'Stay anonymous or choose credit if you want your name mentioned in the episode.'}
                    </p>
                  </div>

                  <div className="clay-tile-lavender rounded-[28px] p-6 sm:p-7 flex flex-col gap-3">
                    <div className="w-12 h-12 rounded-2xl clay-icon-chip flex items-center justify-center text-[#5B449C] shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <h2 className="font-editorial-display text-xl font-bold text-[#1B2936]">
                      {lang === 'bn' ? 'অ্যাকাউন্টের সুবিধা' : 'Why Sign In?'}
                    </h2>
                    <p className="text-sm text-[#3F3466] leading-relaxed">
                      {lang === 'bn'
                        ? 'গুগল অ্যাকাউন্টে লগইন করলে আপনার সব গল্পের অবস্থা ট্র্যাক করতে, পছন্দের ভিডিও সেভ করতে ও ডিলিট অনুরোধ পাঠাতে পারবেন।'
                        : 'Track every story status, save favorite videos, and request deletion anytime with a reason.'}
                    </p>
                  </div>

                  <div className="clay-cream rounded-[28px] p-6 sm:p-7 flex flex-col gap-3">
                    <div className="w-12 h-12 rounded-2xl clay-icon-chip flex items-center justify-center text-[#9E6B20] shrink-0">
                      <PenLine className="w-5 h-5" />
                    </div>
                    <h2 className="font-editorial-display text-xl font-bold text-[#1B2936]">
                      {lang === 'bn' ? 'কীভাবে গল্প পাঠাবেন' : 'How to Submit'}
                    </h2>
                    <p className="text-sm text-[#574D43] leading-relaxed">
                      {lang === 'bn'
                        ? 'গল্প লিখুন ট্যাবে লিখে প্রয়োজনে ‘খামে রাখুন’ চাপুন, তারপর সাবমিট করুন। যেকোনো সহায়তায় উপরের হোয়াটসঅ্যাপ বা ইমেইল ব্যবহার করুন।'
                        : 'Write in the Write tab, seal it neatly if long, and submit. Reach us above anytime.'}
                    </p>
                  </div>
                </div>
              </section>
            )}

            {/* ================= TAB 5: PROFILE (Ref 1 Warm Clay Welcome Card + Peeking Character!) ================= */}
            {activeTab === 'profile' && (
              <section className="max-w-xl mx-auto pt-4 sm:pt-6 pb-8 space-y-5">
                {!user ? (
                  <div>
                    <div className="flex justify-center -mb-6 sm:-mb-7 relative z-10 pointer-events-none select-none">
                      <img
                        src={clayPeekingWriter}
                        alt={lang === 'bn' ? 'স্বাগতম জানাচ্ছে ৩ডি ক্লে চরিত্র' : 'Welcoming 3D clay mascot'}
                        className="w-44 sm:w-52 h-auto object-contain duo-float-shadow"
                      />
                    </div>
                    <div className="clay-cream relative rounded-[32px] p-7 sm:p-9 pt-10 text-center space-y-5">
                      <div className="space-y-1.5">
                        <h1 className="font-editorial-display text-3xl font-bold text-[#7A63B8]">
                          {lang === 'bn' ? 'স্বাগতম!' : 'Welcome Back'}
                        </h1>
                        <p className="text-sm text-[#6B6158] max-w-sm mx-auto leading-relaxed">
                          {t.authBarDesc}
                        </p>
                      </div>

                      {authError && (
                        <p className="text-xs font-medium text-[#C83E4D]">{authError}</p>
                      )}

                      <button
                        type="button"
                        disabled={authBusy}
                        onClick={handleGoogleSignIn}
                        className="clay-btn-lavender w-full min-h-[54px] px-6 py-3.5 rounded-full text-base font-bold inline-flex items-center justify-center gap-3 disabled:opacity-60"
                      >
                        <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center shrink-0">
                          <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                          </svg>
                        </span>
                        <span>{t.authSignIn}</span>
                      </button>

                      <p className="text-[11px] text-[#7A7066]">
                        {lang === 'bn'
                          ? 'গল্প পাঠাতে লগইন বাধ্যতামূলক নয় — শুধু স্ট্যাটাস দেখতে সাইন-ইন করুন।'
                          : 'Sign-in is optional — only needed to track your story status.'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Polished Profile Hero Header (Admin Vibe when isLockedAdmin!) */}
                    <div
                      className={`rounded-[30px] p-5 sm:p-6 text-[#F5F8FA] space-y-5 relative overflow-hidden ${
                        isLockedAdmin
                          ? 'admin-wine-hero shadow-[0_18px_40px_-14px_rgba(109,22,52,0.55)] ring-1 ring-white/25'
                          : 'clay-hero'
                      }`}
                    >
                      {isLockedAdmin && (
                        <div className="flex items-center justify-between gap-2 pb-1 border-b border-white/15">
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/18 text-[11px] font-bold tracking-wide text-[#FFE9EF] border border-white/20">
                            <Crown className="w-3.5 h-3.5 text-[#FFD166]" />
                            <span>{lang === 'bn' ? 'স্টুডিও অ্যাডমিন' : 'Studio Admin'}</span>
                          </span>
                          <button
                            type="button"
                            onClick={onNavigateAdmin}
                            className="px-3.5 py-1.5 rounded-full bg-white text-[#7A183B] hover:bg-[#FFF5F8] text-xs font-bold inline-flex items-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'অ্যাডমিন স্টুডিও খুলুন' : 'Open Admin Studio'}</span>
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          {user.photoURL ? (
                            <img
                              src={user.photoURL}
                              alt={user.displayName || 'User'}
                              referrerPolicy="no-referrer"
                              className={`w-14 h-14 rounded-full object-cover shadow-lg shrink-0 ${
                                isLockedAdmin ? 'ring-2 ring-[#FFD166]/80' : 'ring-2 ring-white/50'
                              }`}
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-full clay-badge-lavender flex items-center justify-center text-xl font-bold shrink-0">
                              {(user.displayName || user.email || 'S')[0].toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h1 className="font-editorial-display text-xl font-bold truncate">
                              {user.displayName || (lang === 'bn' ? 'গল্পকার' : 'Storyteller')}
                            </h1>
                            <p
                              className={`text-xs truncate ${
                                isLockedAdmin ? 'text-[#F8DCE4]' : 'text-[#C5D5E2]'
                              }`}
                            >
                              {user.email}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void onSignOut()}
                          className="px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-all"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">{t.authSignOut}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-2xl bg-white/12 border border-white/15 px-4 py-3">
                          <p
                            className={`text-[11px] ${
                              isLockedAdmin ? 'text-[#F8DCE4]' : 'text-[#C5D5E2]'
                            }`}
                          >
                            {lang === 'bn' ? 'মোট পাঠানো গল্প' : 'Stories Sent'}
                          </p>
                          <p className="font-num text-xl font-bold mt-0.5">
                            {formatNumber(myStories.length, lang)}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-white/12 border border-white/15 px-4 py-3">
                          <p
                            className={`text-[11px] ${
                              isLockedAdmin ? 'text-[#F8DCE4]' : 'text-[#C5D5E2]'
                            }`}
                          >
                            {lang === 'bn' ? 'সম্পন্ন ভিডিও' : 'Completed'}
                          </p>
                          <p className="font-num text-xl font-bold mt-0.5">
                            {formatNumber(
                              myStories.filter((s) => s.status === 'completed').length,
                              lang
                            )}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Profile Video Library: Liked / Saved / In-App Downloads */}
                    <div className="clay-panel rounded-[28px] p-4 sm:p-5 space-y-3.5">
                      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-black/5 night-card-subtle">
                        {(
                          [
                            {
                              id: 'liked' as const,
                              label: lang === 'bn' ? 'লাইক' : 'Liked',
                              icon: Heart,
                              count: userLibrary.filter(
                                (it) => it.liked && publishedVideos.some((v) => v.id === it.videoId)
                              ).length,
                            },
                            {
                              id: 'saved' as const,
                              label: lang === 'bn' ? 'সেভ' : 'Saved',
                              icon: Bookmark,
                              count: userLibrary.filter(
                                (it) => it.saved && publishedVideos.some((v) => v.id === it.videoId)
                              ).length,
                            },
                            {
                              id: 'downloads' as const,
                              label: lang === 'bn' ? 'ডাউনলোড' : 'Downloads',
                              icon: Download,
                              count: userLibrary.filter(
                                (it) =>
                                  it.offlineSaved && publishedVideos.some((v) => v.id === it.videoId)
                              ).length,
                            },
                          ]
                        ).map((tabItem) => {
                          const Icon = tabItem.icon;
                          const active = libraryTab === tabItem.id;
                          return (
                            <button
                              key={tabItem.id}
                              type="button"
                              onClick={() => setLibraryTab(tabItem.id)}
                              className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                                active
                                  ? 'bg-white text-[#1B2936] shadow-xs'
                                  : 'night-muted text-[#526576] hover:text-[#1B2936]'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{tabItem.label}</span>
                              {tabItem.count > 0 && (
                                <span className="font-num text-[10px] opacity-75">
                                  {formatNumber(tabItem.count, lang)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {loadingLibrary ? (
                        <p className="text-xs night-muted text-[#627585] py-3 text-center">
                          {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading...'}
                        </p>
                      ) : (() => {
                        const filteredVideos = userLibrary
                          .filter((it) =>
                            libraryTab === 'liked'
                              ? it.liked
                              : libraryTab === 'saved'
                                ? it.saved
                                : it.offlineSaved
                          )
                          .map((it) => publishedVideos.find((v) => v.id === it.videoId))
                          .filter((v): v is PublishedVideo => Boolean(v));

                        if (filteredVideos.length === 0) {
                          return (
                            <p className="text-xs night-muted text-[#627585] py-4 text-center">
                              {libraryTab === 'liked'
                                ? lang === 'bn'
                                  ? 'এখনও কোনো ভিডিওতে লাইক দেননি।'
                                  : 'No liked videos yet.'
                                : libraryTab === 'saved'
                                  ? lang === 'bn'
                                    ? 'এখনও কোনো ভিডিও সেভ করেননি।'
                                    : 'No saved videos yet.'
                                  : lang === 'bn'
                                    ? 'অ্যাপ প্রোফাইলে এখনও কোনো ভিডিও ডাউনলোড করেননি।'
                                    : 'No in-app downloaded videos yet.'}
                            </p>
                          );
                        }

                        return (
                          <div className="space-y-2">
                            {filteredVideos.map((video) => {
                              const useEn = lang === 'en' && Boolean(video.youtubeIdEn);
                              const thumbId = useEn && video.youtubeIdEn ? video.youtubeIdEn : video.youtubeId;
                              const vTitle = useEn
                                ? video.titleEn || video.titleBn
                                : video.titleBn || video.titleEn;
                              return (
                                <div
                                  key={video.id}
                                  className="flex items-center gap-2.5 p-2 rounded-2xl bg-white/75 night-card-subtle border border-white/85"
                                >
                                  <button
                                    type="button"
                                    onClick={() => onOpenVideo(video.slug || video.id)}
                                    className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                                  >
                                    <img
                                      src={getYouTubeThumbnailUrl(thumbId)}
                                      alt={vTitle}
                                      loading="lazy"
                                      referrerPolicy="no-referrer"
                                      className="w-20 aspect-video rounded-xl object-cover bg-black shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <p className="text-xs sm:text-sm font-bold night-text text-[#1B2936] line-clamp-2 leading-snug">
                                        {vTitle}
                                      </p>
                                      <p className="text-[10.5px] night-muted text-[#526576] mt-0.5 truncate">
                                        {useEn ? 'Keepsyn' : video.channel === 'keepsyn' ? 'Keepsyn' : 'অশ্রুঘর'}
                                      </p>
                                    </div>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleRemoveLibraryItem(video.id, libraryTab)}
                                    aria-label={lang === 'bn' ? 'তালিকা থেকে সরান' : 'Remove'}
                                    className="w-8 h-8 rounded-full hover:bg-[#FBE2E5] text-[#6B6158] hover:text-[#9A2835] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>

                    {/* Slim Clickable "আপনার পাঠানো গল্প সূচি" Card (opens dedicated serial stories panel) */}
                    <button
                      type="button"
                      onClick={() => setStoriesListOpen((prev) => !prev)}
                      className="w-full clay-tile-lavender luminous-stat-hover rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer active:scale-[0.99]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-xl clay-icon-chip flex items-center justify-center text-[#4D3B82] shrink-0">
                          <BookOpenText className="w-4 h-4" />
                        </span>
                        <span className="text-sm font-bold text-[#1B2936] truncate">
                          {lang === 'bn' ? 'আপনার পাঠানো গল্প সূচি' : 'Your Submitted Stories'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-num text-base font-bold text-[#3F2E75]">
                          {formatNumber(
                            myStories.filter((s) => !hiddenStoryIds.includes(s.id)).length,
                            lang
                          )}
                        </span>
                        <ChevronRight
                          className={`w-4 h-4 text-[#4D3B82] transition-transform duration-200 ${
                            storiesListOpen ? 'rotate-90' : ''
                          }`}
                        />
                      </div>
                    </button>

                    {/* Dedicated Openable Serial Story List View (with same Safe Dual Delete Controls) */}
                    <AnimatePresence initial={false}>
                      {storiesListOpen && (
                        <motion.div
                          key="profile-stories-panel"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                          className="overflow-hidden"
                        >
                          <div className="clay-cream rounded-[28px] p-5 space-y-3.5">
                            {loadingMyStories ? (
                              <p className="text-sm text-[#6B6158] py-3">
                                {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading your stories...'}
                              </p>
                            ) : myStories.filter((s) => !hiddenStoryIds.includes(s.id)).length === 0 ? (
                              <div className="py-4 text-center space-y-3">
                                <p className="text-sm text-[#6B6158]">{t.myStoriesEmpty}</p>
                                <button
                                  type="button"
                                  onClick={() => onSelectTab('write')}
                                  className="clay-btn-teal px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5"
                                >
                                  <Feather className="w-3.5 h-3.5" />
                                  <span>{lang === 'bn' ? 'গল্প লিখুন' : 'Write a Story'}</span>
                                </button>
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                <AnimatePresence initial={false}>
                                  {myStories
                                    .filter((s) => !hiddenStoryIds.includes(s.id))
                                    .map((story) => {
                                      const badgeTone =
                                        story.status === 'completed'
                                          ? 'bg-[#D6EFE5] text-[#1D6349]'
                                          : story.status === 'selected'
                                            ? 'bg-[#EAE2F9] text-[#5B449C]'
                                            : story.status === 'in_review'
                                              ? 'bg-[#DCECF6] text-[#285E7D]'
                                              : story.status === 'pending'
                                                ? 'bg-[#FCEFD9] text-[#8E5B14]'
                                                : 'bg-[#FBE2E5] text-[#9A2835]';
                                      return (
                                        <motion.div
                                          key={story.id}
                                          layout
                                          initial={{ opacity: 0, y: 10 }}
                                          animate={{ opacity: 1, y: 0 }}
                                          exit={{ opacity: 0, scale: 0.94, height: 0 }}
                                          transition={{ duration: 0.24 }}
                                          className="p-4 rounded-2xl bg-[#F2EBE3]/95 border border-white/85 space-y-2.5"
                                        >
                                          <div className="flex items-start justify-between gap-2.5">
                                            <div className="min-w-0 space-y-0.5">
                                              <p className="text-[11px] font-medium text-[#7A7066] tabular-nums">
                                                {formatSerial(story.serialNumber, lang)} ·{' '}
                                                {formatDate(story.createdAt, lang)}
                                              </p>
                                              <p className="text-sm font-bold text-[#1B2936] truncate">
                                                {story.title ||
                                                  (lang === 'bn' ? 'শিরোনামহীন গল্প' : 'Untitled story')}
                                              </p>
                                            </div>

                                            <div className="flex items-center gap-1.5 shrink-0">
                                              <span
                                                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${badgeTone}`}
                                              >
                                                {statusLabel(story.status, lang)}
                                              </span>
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setDeleteDialogStory(story);
                                                  setDeleteDialogMode('choose');
                                                  setDeleteReasonDraft('');
                                                }}
                                                aria-label={lang === 'bn' ? 'গল্প মুছুন' : 'Delete story'}
                                                title={lang === 'bn' ? 'মুছে ফেলার অপশন' : 'Remove options'}
                                                className="w-8 h-8 rounded-full bg-white/80 hover:bg-[#FBE2E5] text-[#6B6158] hover:text-[#9A2835] flex items-center justify-center transition-colors cursor-pointer"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </div>

                                          {story.deleteRequested && (
                                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FEF3C7] border border-[#F59E0B]/40 text-[11px] font-semibold text-[#92400E]">
                                              <Clock className="w-3.5 h-3.5 shrink-0" />
                                              <span>
                                                {lang === 'bn'
                                                  ? 'ডিলিট অনুরোধ পেন্ডিং আছে — অ্যাডমিন যাচাই করছেন'
                                                  : 'Deletion request pending admin review'}
                                              </span>
                                            </div>
                                          )}
                                        </motion.div>
                                      );
                                    })}
                                </AnimatePresence>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                  </div>
                )}
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Desktop Sculpted Slate Sidebar + Mobile Warm Clay Floating Bottom Bar */}
      <BottomNav
        lang={lang}
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        onToggleLang={onToggleLang}
      />



      {/* Safe Dual Story Deletion Dialog (Hide locally OR Request studio deletion with reason) */}
      <AnimatePresence>
        {deleteDialogStory && (
          <motion.div
            key="delete-story-dialog-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              if (!submittingDeleteReq) {
                setDeleteDialogStory(null);
                setDeleteDialogMode('choose');
                setDeleteReasonDraft('');
              }
            }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#18232E]/50 backdrop-blur-sm"
          >
            <motion.div
              key="delete-story-dialog-card"
              initial={{ opacity: 0, scale: 0.93, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              className="w-full max-w-md rounded-3xl clay-panel p-5 sm:p-6 shadow-[0_24px_60px_-20px_rgba(24,35,46,0.45)] border border-white/80 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-editorial-display text-lg sm:text-xl font-bold night-text text-[#1B2936]">
                    {deleteDialogMode === 'choose'
                      ? lang === 'bn'
                        ? 'গল্পটি কীভাবে সরাতে চান?'
                        : 'How would you like to remove this story?'
                      : lang === 'bn'
                        ? 'ডিলিট অনুরোধের কারণ লিখুন'
                        : 'Reason for deletion request'}
                  </h3>
                  <p className="text-xs night-muted text-[#526576] mt-0.5 truncate">
                    {deleteDialogStory.title ||
                      (lang === 'bn' ? 'শিরোনামহীন গল্প' : 'Untitled Story')}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={submittingDeleteReq}
                  onClick={() => {
                    setDeleteDialogStory(null);
                    setDeleteDialogMode('choose');
                    setDeleteReasonDraft('');
                  }}
                  aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close'}
                  className="w-8 h-8 rounded-full bg-black/5 hover:bg-black/10 night-card-subtle flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4 night-text text-[#394A5A]" />
                </button>
              </div>

              {deleteDialogMode === 'choose' ? (
                <div className="space-y-3">
                  {/* Option 1: Hide from local profile view only */}
                  <button
                    type="button"
                    onClick={() => handleHideStoryLocally(deleteDialogStory.id)}
                    className="w-full text-left rounded-2xl p-4 bg-white/75 night-card-subtle border border-[#D4DFE7] hover:border-[#6A8EA2] transition-all flex items-start gap-3.5 group cursor-pointer active:scale-[0.99]"
                  >
                    <span className="w-10 h-10 rounded-xl bg-[#EAF1F5] text-[#2F5368] flex items-center justify-center shrink-0">
                      <EyeOff className="w-4.5 h-4.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold night-text text-[#1B2936]">
                        {lang === 'bn'
                          ? 'শুধু আমার তালিকা থেকে সরান'
                          : 'Hide from my profile only'}
                      </p>
                      <p className="text-xs night-muted text-[#526576] mt-0.5 leading-relaxed">
                        {lang === 'bn'
                          ? 'স্টুডিওর কাছে গল্পটি নিরাপদ থাকবে, কেবল এই ডিভাইসের তালিকা থেকে লুকাবে।'
                          : 'The studio keeps your story safely; it is only hidden from this device.'}
                      </p>
                    </div>
                  </button>

                  {/* Option 2: Send admin-reviewed deletion request with reason */}
                  {deleteDialogStory.deleteRequested ? (
                    <div className="w-full rounded-2xl p-4 bg-amber-50/90 border border-amber-200 flex items-start gap-3.5">
                      <span className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                        <Clock className="w-4.5 h-4.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-amber-900">
                          {lang === 'bn'
                            ? 'ডিলিট অনুরোধ আগেই পাঠানো হয়েছে'
                            : 'Deletion request already pending'}
                        </p>
                        <p className="text-xs text-amber-800/90 mt-0.5 leading-relaxed">
                          {lang === 'bn'
                            ? 'আমাদের অ্যাডমিন টিম আপনার অনুরোধটি যাচাই করছেন।'
                            : 'Our admin team is currently reviewing your request.'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDeleteDialogMode('reason')}
                      className="w-full text-left rounded-2xl p-4 bg-rose-50/75 hover:bg-rose-50 border border-rose-200/90 hover:border-rose-300 transition-all flex items-start gap-3.5 cursor-pointer active:scale-[0.99]"
                    >
                      <span className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                        <AlertTriangle className="w-4.5 h-4.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-rose-900">
                          {lang === 'bn'
                            ? 'স্টুডিও থেকে ডিলিট অনুরোধ পাঠান'
                            : 'Request deletion from studio'}
                        </p>
                        <p className="text-xs text-rose-800/85 mt-0.5 leading-relaxed">
                          {lang === 'bn'
                            ? 'গল্পটি চূড়ান্তভাবে মুছতে কারণ লিখুন; অ্যাডমিন যাচাই করে মুছে দেবেন।'
                            : 'Tell us why you want it removed. An admin will review before deleting.'}
                        </p>
                      </div>
                    </button>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSubmitDeleteRequest} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="delete-story-reason"
                      className="block text-xs font-semibold night-text text-[#344658]"
                    >
                      {lang === 'bn'
                        ? 'কেন গল্পটি মুছে ফেলতে চান? *'
                        : 'Why should this story be deleted? *'}
                    </label>
                    <textarea
                      id="delete-story-reason"
                      rows={3}
                      maxLength={1000}
                      required
                      value={deleteReasonDraft}
                      onChange={(e) => setDeleteReasonDraft(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'যেমন: ভুল তথ্য চলে গেছে, অথবা নতুন করে সাজিয়ে পাঠাতে চাই...'
                          : 'e.g. Submitted by mistake, or want to revise and resend...'
                      }
                      className="w-full rounded-2xl clay-input px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-400/50 resize-none"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={submittingDeleteReq}
                      onClick={() => setDeleteDialogMode('choose')}
                      className="px-4 py-2.5 rounded-full text-xs font-semibold night-text text-[#455768] bg-black/5 hover:bg-black/10 night-card-subtle transition-colors cursor-pointer"
                    >
                      {lang === 'bn' ? 'পেছনে যান' : 'Back'}
                    </button>
                    <button
                      type="submit"
                      disabled={submittingDeleteReq || deleteReasonDraft.trim().length < 3}
                      className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all active:scale-95 cursor-pointer"
                    >
                      {submittingDeleteReq
                        ? lang === 'bn'
                          ? 'পাঠানো হচ্ছে...'
                          : 'Sending...'
                        : lang === 'bn'
                          ? 'অনুরোধ পাঠান'
                          : 'Send Request'}
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Monetag 19-Link Sequential Rotation Trigger + Thank-You Modal */}
      <ThankYouModal
        stage={modalStage}
        lang={lang}
        settings={settings}
        activeAdUrl={activeAdUrl}
        submittedSerial={submittedSerial}
        isSignedIn={Boolean(user)}
        onAdvanceFromAd={() => setModalStage('thankyou')}
        onOpenSocial={() => {
          setModalStage('closed');
          onSelectTab('social');
        }}
        onViewStatus={() => {
          setModalStage('closed');
          onSelectTab('profile');
        }}
        onRequestSignIn={() => {
          setModalStage('closed');
          void handleGoogleSignIn();
        }}
        onClose={() => setModalStage('closed')}
      />
    </main>
  );
};
