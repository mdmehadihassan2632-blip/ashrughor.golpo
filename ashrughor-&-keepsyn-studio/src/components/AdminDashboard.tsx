import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  BookOpenText,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CornerDownRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Facebook,
  Globe,
  Heart,
  Instagram,
  LayoutDashboard,
  Link2,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  MessageSquare,
  Music2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Users,
  Video,
  X,
  Youtube,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  createEmptyMonetagSlots,
  createEmptySocialGroup,
  DEFAULT_THANK_YOU_BN,
  DEFAULT_THANK_YOU_EN,
  DEFAULT_VISIBILITY,
  formatDate,
  formatNumber,
  formatSerial,
  statusLabel,
} from '../constants/i18n';
import { isAdminEmail } from '../lib/firebase';
import { buildShareUrl, copyTextSafely } from '../lib/shareUrl';
import {
  createVideoSlug,
  extractYouTubeId,
  getYouTubeEmbedUrl,
  getYouTubeThumbnailUrl,
} from '../lib/youtube';
import { analyzeStoryWithAI } from '../services/ai';
import {
  clearStoryDeleteRequest,
  createPublishedVideo,
  deleteComment,
  deletePublishedVideo,
  deleteStory,
  fetchAllComments,
  fetchAllStories,
  fetchAllUsers,
  fetchAllVideoViews,
  fetchAllVisitors,
  fetchPublishedVideos,
  fetchStoryFullText,
  fetchVideoLikers,
  replyToComment,
  savePublicSettings,
  saveStoryAdminNotes,
  saveStoryAIReview,
  updateCommentStatus,
  updatePublishedVideo,
  updateStoryStatus,
} from '../services/db';
import type {
  CommentStatus,
  Language,
  MultiSocialLinks,
  PublicSettings,
  PublishedVideo,
  SocialLinkItem,
  SocialLinksByLang,
  SocialPlatform,
  StoryRecord,
  StoryStatus,
  UserProfile,
  VideoComment,
  VideoLikerRecord,
  VideoViewRecord,
  VisibilitySettings,
  VisitorLog,
} from '../types';

const LAST_SEEN_STORIES_KEY = 'ashrughor_admin_last_seen_stories_v1';
const LAST_SEEN_COMMENTS_KEY = 'ashrughor_admin_last_seen_comments_v1';

type AdminTab =
  | 'dashboard'
  | 'stories'
  | 'videos'
  | 'analytics'
  | 'social'
  | 'visibility'
  | 'comments'
  | 'settings';

interface AdminDashboardProps {
  lang: Language;
  user: User | null;
  authReady: boolean;
  settings: PublicSettings;
  onSettingsUpdated: (next: PublicSettings) => void;
  onToggleLang: (next: Language) => void;
  onNavigateHome: () => void;
  onOpenWatch: (slug: string) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

const ALL_STATUSES: StoryStatus[] = ['pending', 'in_review', 'selected', 'completed', 'rejected'];
const DONUT_COLORS = ['#8E1F45', '#C25B77', '#D98C4A', '#4B8378', '#6B5C63', '#A66F7B', '#3E2A31'];

const XLogoIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const SOCIAL_META: {
  key: SocialPlatform;
  visKey: keyof VisibilitySettings;
  labelBn: string;
  labelEn: string;
  accent: string;
  iconBg: string;
  icon: React.ComponentType<{ className?: string }>;
  placeholder: string;
}[] = [
  {
    key: 'youtube',
    visKey: 'socialYoutube',
    labelBn: 'ইউটিউব',
    labelEn: 'YouTube',
    accent: 'text-[#B81D24]',
    iconBg: 'bg-[#B81D24] text-white',
    icon: Youtube,
    placeholder: 'https://youtube.com/@channel',
  },
  {
    key: 'facebook',
    visKey: 'socialFacebook',
    labelBn: 'ফেসবুক',
    labelEn: 'Facebook',
    accent: 'text-[#1877F2]',
    iconBg: 'bg-[#1877F2] text-white',
    icon: Facebook,
    placeholder: 'https://facebook.com/page',
  },
  {
    key: 'tiktok',
    visKey: 'socialTiktok',
    labelBn: 'টিকটক',
    labelEn: 'TikTok',
    accent: 'text-[#0F172A]',
    iconBg: 'bg-[#0F172A] text-white',
    icon: Music2,
    placeholder: 'https://tiktok.com/@handle',
  },
  {
    key: 'instagram',
    visKey: 'socialInstagram',
    labelBn: 'ইনস্টাগ্রাম',
    labelEn: 'Instagram',
    accent: 'text-[#BE185D]',
    iconBg: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white',
    icon: Instagram,
    placeholder: 'https://instagram.com/handle',
  },
  {
    key: 'x',
    visKey: 'socialX',
    labelBn: 'X',
    labelEn: 'X',
    accent: 'text-[#0F1419]',
    iconBg: 'bg-[#0F1419] text-white',
    icon: XLogoIcon,
    placeholder: 'https://x.com/handle',
  },
  {
    key: 'website',
    visKey: 'socialWebsite',
    labelBn: 'ওয়েবসাইট',
    labelEn: 'Website',
    accent: 'text-[#8E1F45]',
    iconBg: 'bg-gradient-to-tr from-[#8E1F45] to-[#B81D24] text-white',
    icon: Globe,
    placeholder: 'https://example.com',
  },
];

function cloneSocialGroup(group?: MultiSocialLinks): MultiSocialLinks {
  return {
    youtube: (group?.youtube || []).map((l) => ({ ...l })),
    facebook: (group?.facebook || []).map((l) => ({ ...l })),
    tiktok: (group?.tiktok || []).map((l) => ({ ...l })),
    instagram: (group?.instagram || []).map((l) => ({ ...l })),
    x: (group?.x || []).map((l) => ({ ...l })),
    website: (group?.website || []).map((l) => ({ ...l })),
  };
}

function getGreeting(lang: Language): string {
  const hour = new Date().getHours();
  if (lang === 'bn') {
    if (hour < 12) return 'শুভ সকাল';
    if (hour < 16) return 'শুভ দুপুর';
    if (hour < 19) return 'শুভ বিকাল';
    return 'শুভ সন্ধ্যা';
  }
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function csvCell(value: unknown): string {
  const str = String(value ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

function getStatusBadgeClass(status: StoryStatus): string {
  switch (status) {
    case 'completed':
      return 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]';
    case 'selected':
      return 'bg-[#FDF2F4] text-[#8E1F45] border-[#F0C2D0]';
    case 'in_review':
      return 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]';
    case 'rejected':
      return 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]';
    default:
      return 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]';
  }
}

const CountUp: React.FC<{ target: number; lang: Language }> = ({ target, lang }) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 680;
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target]);

  return <>{formatNumber(display, lang)}</>;
};

const ProgressRing: React.FC<{ percent: number; lang: Language; label: string }> = ({
  percent,
  lang,
  label,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const size = 128;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const [animatedPct, setAnimatedPct] = useState(0);

  useEffect(() => {
    const id = window.setTimeout(() => setAnimatedPct(clamped), 90);
    return () => window.clearTimeout(id);
  }, [clamped]);

  const offset = circumference * (1 - animatedPct / 100);

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.20)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 800ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="text-2xl font-bold text-white tabular-nums leading-none">
          {formatNumber(clamped, lang)}%
        </span>
        <span className="text-[11px] font-medium text-white/80 mt-1 leading-tight">{label}</span>
      </div>
    </div>
  );
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  lang,
  user,
  authReady,
  settings,
  onSettingsUpdated,
  onToggleLang,
  onNavigateHome,
  onOpenWatch,
  onSignIn,
  onSignOut,
}) => {
  const isAuthorized = Boolean(user?.email && isAdminEmail(user.email) && user.emailVerified);

  // Navigation & animated transitions
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [displayedTab, setDisplayedTab] = useState<AdminTab>('dashboard');
  const [isExiting, setIsExiting] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navContainerRef = useRef<HTMLDivElement | null>(null);
  const navBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ top: number; height: number; ready: boolean }>({
    top: 0,
    height: 44,
    ready: false,
  });

  const navItems: {
    key: AdminTab;
    labelBn: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = useMemo(
    () => [
      { key: 'dashboard', labelBn: 'ড্যাশবোর্ড', labelEn: 'Dashboard', icon: LayoutDashboard },
      { key: 'stories', labelBn: 'গল্পসমূহ', labelEn: 'Stories', icon: BookOpenText },
      { key: 'videos', labelBn: 'ভিডিওসমূহ', labelEn: 'Videos', icon: Video },
      { key: 'analytics', labelBn: 'অ্যানালিটিক্স', labelEn: 'Analytics', icon: BarChart3 },
      { key: 'social', labelBn: 'সোশ্যাল লিংক', labelEn: 'Social links', icon: Share2 },
      { key: 'visibility', labelBn: 'দৃশ্যমানতা', labelEn: 'Visibility', icon: Eye },
      { key: 'comments', labelBn: 'মন্তব্যসমূহ', labelEn: 'Comments', icon: MessageSquare },
      { key: 'settings', labelBn: 'সেটিংস', labelEn: 'Settings', icon: Settings },
    ],
    []
  );

  const activeNavMeta = navItems.find((n) => n.key === activeTab) || navItems[0];

  const [lastSeenStoriesAt, setLastSeenStoriesAt] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(LAST_SEEN_STORIES_KEY));
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  });
  const [lastSeenCommentsAt, setLastSeenCommentsAt] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(LAST_SEEN_COMMENTS_KEY));
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  });

  const markStoriesSeen = useCallback(() => {
    const now = Date.now();
    setLastSeenStoriesAt(now);
    try {
      localStorage.setItem(LAST_SEEN_STORIES_KEY, String(now));
    } catch {
      // Ignore storage error
    }
  }, []);

  const markCommentsSeen = useCallback(() => {
    const now = Date.now();
    setLastSeenCommentsAt(now);
    try {
      localStorage.setItem(LAST_SEEN_COMMENTS_KEY, String(now));
    } catch {
      // Ignore storage error
    }
  }, []);

  const switchSection = (next: AdminTab) => {
    setMobileMenuOpen(false);
    if (next === 'stories') markStoriesSeen();
    if (next === 'comments') markCommentsSeen();
    if (next === activeTab) return;
    setActiveTab(next);
    setIsExiting(true);
    window.setTimeout(() => {
      setDisplayedTab(next);
      setIsExiting(false);
    }, 150);
  };

  useLayoutEffect(() => {
    const updatePill = () => {
      const container = navContainerRef.current;
      const btn = navBtnRefs.current[activeTab];
      if (!container || !btn) return;
      const cRect = container.getBoundingClientRect();
      const bRect = btn.getBoundingClientRect();
      setPillStyle({
        top: bRect.top - cRect.top,
        height: bRect.height,
        ready: true,
      });
    };
    updatePill();
    const timer = window.setTimeout(updatePill, 220);
    window.addEventListener('resize', updatePill);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', updatePill);
    };
  }, [activeTab, sidebarCollapsed, lang, isAuthorized]);

  // Remote data state
  const [stories, setStories] = useState<StoryRecord[]>([]);
  const [videos, setVideos] = useState<PublishedVideo[]>([]);
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [visitors, setVisitors] = useState<VisitorLog[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [videoViews, setVideoViews] = useState<VideoViewRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const showToast = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Auth gate state
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!isAuthorized) return;
    setLoading(true);
    setDataError(null);
    try {
      const [sList, vList, cList, visList, uList, vwList] = await Promise.all([
        fetchAllStories(),
        fetchPublishedVideos(true),
        fetchAllComments(),
        fetchAllVisitors(),
        fetchAllUsers(),
        fetchAllVideoViews(),
      ]);
      setStories(sList);
      setVideos(vList);
      setComments(cList);
      setVisitors(visList);
      setUsers(uList);
      setVideoViews(vwList);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : lang === 'bn' ? 'ডেটা লোড করা যায়নি।' : 'Failed to load data.'
      );
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, lang]);

  useEffect(() => {
    if (authReady && isAuthorized) {
      void loadAll();
    }
  }, [authReady, isAuthorized, loadAll]);

  // Stories filters & Reader Drawer
  const [storySearch, setStorySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StoryStatus | 'all'>('all');
  const [ratingFilter, setRatingFilter] = useState<'all' | 'unrated' | '4plus' | '5'>('all');
  const [langFilter, setLangFilter] = useState<'all' | Language>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [selectedStory, setSelectedStory] = useState<StoryRecord | null>(null);
  const [fullStoryText, setFullStoryText] = useState('');
  const [loadingFullText, setLoadingFullText] = useState(false);
  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const [confirmDeleteStoryId, setConfirmDeleteStoryId] = useState<string | null>(null);

  const uniqueCountries = useMemo(() => {
    const set = new Set<string>();
    stories.forEach((s) => {
      if (s.country) set.add(s.country);
    });
    return Array.from(set).sort();
  }, [stories]);

  const filteredStories = useMemo(() => {
    const q = storySearch.trim().toLowerCase();
    return stories.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (langFilter !== 'all' && s.language !== langFilter) return false;
      if (countryFilter !== 'all' && s.country !== countryFilter) return false;
      if (ratingFilter === 'unrated' && s.aiRating > 0) return false;
      if (ratingFilter === '4plus' && s.aiRating < 4) return false;
      if (ratingFilter === '5' && s.aiRating !== 5) return false;
      if (q) {
        const hay = `${s.serialNumber} ${s.title} ${s.submitterName} ${s.country} ${s.preview}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stories, storySearch, statusFilter, ratingFilter, langFilter, countryFilter]);

  const openStoryReader = async (story: StoryRecord) => {
    setSelectedStory(story);
    setNotesDraft(story.adminNotes || '');
    setConfirmDeleteStoryId(null);
    setLoadingFullText(true);
    setFullStoryText('');
    try {
      const full = await fetchStoryFullText(story.id);
      setFullStoryText(full || story.preview);
    } catch {
      setFullStoryText(story.preview);
    } finally {
      setLoadingFullText(false);
    }
  };

  const handleStatusChange = async (story: StoryRecord, nextStatus: StoryStatus) => {
    try {
      await updateStoryStatus(story, nextStatus);
      setStories((prev) => prev.map((s) => (s.id === story.id ? { ...s, status: nextStatus } : s)));
      setSelectedStory((prev) => (prev && prev.id === story.id ? { ...prev, status: nextStatus } : prev));
      showToast(lang === 'bn' ? 'স্ট্যাটাস আপডেট হয়েছে' : 'Status updated');
    } catch {
      showToast(lang === 'bn' ? 'স্ট্যাটাস আপডেট ব্যর্থ হয়েছে' : 'Could not update status', 'err');
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedStory) return;
    setSavingNotes(true);
    try {
      await saveStoryAdminNotes(selectedStory.id, notesDraft);
      setStories((prev) =>
        prev.map((s) => (s.id === selectedStory.id ? { ...s, adminNotes: notesDraft } : s))
      );
      setSelectedStory((prev) => (prev ? { ...prev, adminNotes: notesDraft } : prev));
      showToast(lang === 'bn' ? 'নোট সংরক্ষিত হয়েছে' : 'Notes saved');
    } catch {
      showToast(lang === 'bn' ? 'নোট সংরক্ষণ ব্যর্থ হয়েছে' : 'Failed to save notes', 'err');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleAnalyzeStory = async (story: StoryRecord, textOverride?: string) => {
    setAnalyzingId(story.id);
    try {
      const text = textOverride || (await fetchStoryFullText(story.id)) || story.preview;
      const review = await analyzeStoryWithAI({
        title: story.title,
        text,
        language: story.language,
        country: story.country,
      });
      await saveStoryAIReview(story.id, review);
      const patch = {
        aiRating: review.rating,
        aiRecommendedChannel: review.recommendedChannel,
        aiSummary: review.summary,
        aiEmotionalHook: review.emotionalHook,
        aiGenre: review.genre,
      };
      setStories((prev) => prev.map((s) => (s.id === story.id ? { ...s, ...patch } : s)));
      setSelectedStory((prev) => (prev && prev.id === story.id ? { ...prev, ...patch } : prev));
      showToast(lang === 'bn' ? 'AI রিভিউ সম্পন্ন হয়েছে' : 'AI review completed');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : lang === 'bn' ? 'AI রিভিউ ব্যর্থ হয়েছে' : 'AI review failed',
        'err'
      );
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleBatchRate = async () => {
    const unrated = stories.filter((s) => s.aiRating === 0).slice(0, 5);
    if (unrated.length === 0) {
      showToast(lang === 'bn' ? 'সব গল্প ইতিমধ্যে রেট করা হয়েছে' : 'All stories are already rated');
      return;
    }
    setBatchBusy(true);
    try {
      for (const s of unrated) {
        await handleAnalyzeStory(s);
      }
      showToast(
        lang === 'bn'
          ? `${formatNumber(unrated.length, lang)}টি গল্প রেট করা হয়েছে`
          : `Rated ${unrated.length} stories`
      );
    } finally {
      setBatchBusy(false);
    }
  };

  const handleDeleteStory = async (story: StoryRecord) => {
    try {
      await deleteStory(story);
      setStories((prev) => prev.filter((s) => s.id !== story.id));
      if (selectedStory?.id === story.id) setSelectedStory(null);
      setConfirmDeleteStoryId(null);
      showToast(lang === 'bn' ? 'গল্প মুছে ফেলা হয়েছে' : 'Story deleted');
    } catch {
      showToast(lang === 'bn' ? 'গল্প মুছতে সমস্যা হয়েছে' : 'Failed to delete story', 'err');
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Serial',
      'Title',
      'Author',
      'Country',
      'Language',
      'Words',
      'Status',
      'AI Rating',
      'Keep Identity Private',
      'Submitted At',
    ];
    const rows = filteredStories.map((s) => [
      s.serialNumber,
      s.title,
      s.submitterName,
      s.country,
      s.language,
      s.wordCount,
      s.status,
      s.aiRating,
      s.keepIdentityPrivate === false ? 'No' : 'Yes',
      s.createdAt ? s.createdAt.toISOString() : '',
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stories-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Videos management (strictly PII-free) with Dual-Channel Checkboxes
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [publishBn, setPublishBn] = useState(true);
  const [publishEn, setPublishEn] = useState(false);
  const [vidUrl, setVidUrl] = useState('');
  const [vidUrlEn, setVidUrlEn] = useState('');
  const [vidTitleBn, setVidTitleBn] = useState('');
  const [vidTitleEn, setVidTitleEn] = useState('');
  const [vidSlug, setVidSlug] = useState('');
  const [vidChannel, setVidChannel] = useState<'ashrughor' | 'keepsyn'>('ashrughor');
  const [vidOrder, setVidOrder] = useState(0);
  const [vidFeatured, setVidFeatured] = useState(true);
  const [vidPublished, setVidPublished] = useState(true);
  const [vidShowIframe, setVidShowIframe] = useState(false);
  const [savingVideo, setSavingVideo] = useState(false);
  const [confirmDeleteVideoId, setConfirmDeleteVideoId] = useState<string | null>(null);
  const [copiedSlugId, setCopiedSlugId] = useState<string | null>(null);

  // Per-video Analytics Modal
  const [analyticsVideo, setAnalyticsVideo] = useState<PublishedVideo | null>(null);
  const [analyticsLikers, setAnalyticsLikers] = useState<VideoLikerRecord[]>([]);
  const [loadingAnalyticsLikers, setLoadingAnalyticsLikers] = useState(false);

  const openVideoAnalytics = async (video: PublishedVideo) => {
    setAnalyticsVideo(video);
    setAnalyticsLikers([]);
    setLoadingAnalyticsLikers(true);
    try {
      const likers = await fetchVideoLikers(video.id);
      setAnalyticsLikers(likers);
    } catch {
      setAnalyticsLikers([]);
    } finally {
      setLoadingAnalyticsLikers(false);
    }
  };

  const previewYoutubeId = useMemo(
    () => extractYouTubeId(publishBn ? vidUrl : vidUrlEn),
    [publishBn, vidUrl, vidUrlEn]
  );
  const previewYoutubeIdEn = useMemo(
    () => (publishEn && vidUrlEn.trim() ? extractYouTubeId(vidUrlEn) : null),
    [publishEn, vidUrlEn]
  );

  const resetVideoForm = () => {
    setEditingVideoId(null);
    setPublishBn(true);
    setPublishEn(false);
    setVidUrl('');
    setVidUrlEn('');
    setVidTitleBn('');
    setVidTitleEn('');
    setVidSlug('');
    setVidChannel('ashrughor');
    setVidOrder(0);
    setVidFeatured(true);
    setVidPublished(true);
    setVidShowIframe(false);
  };

  const handleEditVideo = (video: PublishedVideo) => {
    setEditingVideoId(video.id);
    if (video.channel === 'keepsyn' && !video.youtubeIdEn) {
      setPublishBn(false);
      setPublishEn(true);
      setVidUrl('');
      setVidUrlEn(video.youtubeUrl);
    } else {
      setPublishBn(true);
      setPublishEn(Boolean(video.youtubeIdEn && video.youtubeUrlEn));
      setVidUrl(video.youtubeUrl);
      setVidUrlEn(video.youtubeUrlEn || '');
    }
    setVidTitleBn(video.titleBn);
    setVidTitleEn(video.titleEn);
    setVidSlug(video.slug || '');
    setVidChannel(video.channel);
    setVidOrder(video.order);
    setVidFeatured(video.featuredOnHome);
    setVidPublished(video.published);
    setVidShowIframe(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publishBn && !publishEn) {
      showToast(
        lang === 'bn'
          ? 'অন্তত একটি চ্যানেল নির্বাচন করুন (অশ্রুঘর বা Keepsyn)।'
          : 'Select at least one channel (Ashrughor or Keepsyn).',
        'err'
      );
      return;
    }

    const bnId = publishBn ? extractYouTubeId(vidUrl) : null;
    const enId = publishEn ? extractYouTubeId(vidUrlEn) : null;

    if (publishBn && !bnId) {
      showToast(
        lang === 'bn'
          ? 'সঠিক বাংলা (অশ্রুঘর) YouTube লিংক দিন।'
          : 'Enter a valid Bangla (Ashrughor) YouTube URL.',
        'err'
      );
      return;
    }
    if (publishEn && !enId) {
      showToast(
        lang === 'bn'
          ? 'সঠিক ইংরেজি (Keepsyn) YouTube লিংক দিন।'
          : 'Enter a valid English (Keepsyn) YouTube URL.',
        'err'
      );
      return;
    }

    if (publishBn && !vidTitleBn.trim() && !(publishEn && vidTitleEn.trim())) {
      showToast(
        lang === 'bn' ? 'বাংলা ভিডিওর শিরোনাম লিখুন।' : 'Enter a Bangla episode title.',
        'err'
      );
      return;
    }
    if (publishEn && !vidTitleEn.trim() && !(publishBn && vidTitleBn.trim())) {
      showToast(
        lang === 'bn' ? 'ইংরেজি ভিডিওর শিরোনাম লিখুন।' : 'Enter an English episode title.',
        'err'
      );
      return;
    }

    const primaryUrl = publishBn ? vidUrl.trim() : vidUrlEn.trim();
    const primaryId = (publishBn ? bnId : enId) || '';
    const secondaryUrl = publishBn && publishEn ? vidUrlEn.trim() : '';
    const secondaryId = publishBn && publishEn ? enId || '' : '';
    const primaryChannel: 'ashrughor' | 'keepsyn' = publishBn ? 'ashrughor' : 'keepsyn';

    const rawSlug = vidSlug.trim() || createVideoSlug(vidTitleEn || vidTitleBn, primaryId);
    const cleanSlug =
      rawSlug
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 80) || createVideoSlug('', primaryId);

    setSavingVideo(true);
    try {
      const payload = {
        slug: cleanSlug,
        youtubeUrl: primaryUrl,
        youtubeId: primaryId,
        youtubeUrlEn: secondaryUrl,
        youtubeIdEn: secondaryId,
        titleBn: vidTitleBn.trim(),
        titleEn: vidTitleEn.trim(),
        channel: primaryChannel,
        featuredOnHome: vidFeatured,
        published: vidPublished,
        order: Number(vidOrder) || 0,
      };
      if (editingVideoId) {
        await updatePublishedVideo(editingVideoId, payload);
        showToast(lang === 'bn' ? 'ভিডিও আপডেট হয়েছে' : 'Video updated');
      } else {
        await createPublishedVideo(payload);
        showToast(lang === 'bn' ? 'ভিডিও প্রকাশ করা হয়েছে' : 'Video published');
      }
      resetVideoForm();
      const fresh = await fetchPublishedVideos(true);
      setVideos(fresh);
    } catch {
      showToast(lang === 'bn' ? 'ভিডিও সংরক্ষণ করা যায়নি' : 'Failed to save video', 'err');
    } finally {
      setSavingVideo(false);
    }
  };

  const handleToggleVideoField = async (
    video: PublishedVideo,
    field: 'published' | 'featuredOnHome'
  ) => {
    const nextVal = !video[field];
    try {
      await updatePublishedVideo(video.id, { [field]: nextVal });
      setVideos((prev) => prev.map((v) => (v.id === video.id ? { ...v, [field]: nextVal } : v)));
      showToast(lang === 'bn' ? 'আপডেট হয়েছে' : 'Updated');
    } catch {
      showToast(lang === 'bn' ? 'আপডেট ব্যর্থ হয়েছে' : 'Update failed', 'err');
    }
  };

  const handleDeleteVideo = async (id: string) => {
    try {
      await deletePublishedVideo(id);
      setVideos((prev) => prev.filter((v) => v.id !== id));
      if (editingVideoId === id) resetVideoForm();
      setConfirmDeleteVideoId(null);
      showToast(lang === 'bn' ? 'ভিডিও মুছে ফেলা হয়েছে' : 'Video deleted');
    } catch {
      showToast(lang === 'bn' ? 'ভিডিও মোছা যায়নি' : 'Failed to delete video', 'err');
    }
  };

  const handleCopyWatchUrl = async (video: PublishedVideo) => {
    const slug = video.slug || video.id;
    const url = buildShareUrl(`/watch/${encodeURIComponent(slug)}`);
    const ok = await copyTextSafely(url);
    if (ok) {
      setCopiedSlugId(video.id);
      window.setTimeout(() => setCopiedSlugId(null), 1800);
    } else {
      showToast(url);
    }
  };

  // Settings / Social Links / Visibility state
  const [socialDraft, setSocialDraft] = useState<SocialLinksByLang>({
    bn: createEmptySocialGroup(),
    en: createEmptySocialGroup(),
  });
  const [socialLangTab, setSocialLangTab] = useState<Language>('bn');
  const [newLinkDrafts, setNewLinkDrafts] = useState<Record<SocialPlatform, { name: string; url: string }>>({
    youtube: { name: '', url: '' },
    facebook: { name: '', url: '' },
    tiktok: { name: '', url: '' },
    instagram: { name: '', url: '' },
    x: { name: '', url: '' },
    website: { name: '', url: '' },
  });
  const [editingLinkKey, setEditingLinkKey] = useState<{
    platform: SocialPlatform;
    id: string;
    name: string;
    url: string;
  } | null>(null);

  const [visibilityDraft, setVisibilityDraft] = useState<VisibilitySettings>({ ...DEFAULT_VISIBILITY });
  const [whatsappDraft, setWhatsappDraft] = useState('');
  const [emailBdDraft, setEmailBdDraft] = useState('');
  const [emailIntlDraft, setEmailIntlDraft] = useState('');
  const [monetagEnabledDraft, setMonetagEnabledDraft] = useState(true);
  const [monetagSlotsDraft, setMonetagSlotsDraft] = useState<string[]>(createEmptyMonetagSlots());
  const [bulkMonetagText, setBulkMonetagText] = useState('');
  const [thankYouBnDraft, setThankYouBnDraft] = useState(DEFAULT_THANK_YOU_BN);
  const [thankYouEnDraft, setThankYouEnDraft] = useState(DEFAULT_THANK_YOU_EN);
  const [savingSettings, setSavingSettings] = useState(false);
  const savingSettingsRef = useRef(false);

  useEffect(() => {
    if (savingSettingsRef.current) return;
    setSocialDraft({
      bn: cloneSocialGroup(settings.socialLinksByLang?.bn || settings.socialLinks),
      en: cloneSocialGroup(settings.socialLinksByLang?.en || settings.socialLinks),
    });
    setVisibilityDraft({ ...DEFAULT_VISIBILITY, ...(settings.visibility || {}) });
    setWhatsappDraft(settings.whatsappNumber || '');
    setEmailBdDraft(settings.contactEmailBd || '');
    setEmailIntlDraft(settings.contactEmailIntl || '');
    setMonetagEnabledDraft(Boolean(settings.monetagEnabled));
    const slots = createEmptyMonetagSlots();
    (settings.monetagLinks || []).slice(0, 20).forEach((u, i) => {
      slots[i] = u || '';
    });
    setMonetagSlotsDraft(slots);
    setThankYouBnDraft(settings.thankYouBn || DEFAULT_THANK_YOU_BN);
    setThankYouEnDraft(settings.thankYouEn || DEFAULT_THANK_YOU_EN);
  }, [settings]);

  const persistSettings = async (
    overrides?: Partial<{
      socialLinksByLang: SocialLinksByLang;
      visibility: VisibilitySettings;
    }>
  ) => {
    savingSettingsRef.current = true;
    setSavingSettings(true);
    try {
      const nextSocial = overrides?.socialLinksByLang || socialDraft;
      const nextVis = overrides?.visibility || visibilityDraft;
      const primarySocial: MultiSocialLinks = {
        youtube: nextSocial.bn.youtube.length ? nextSocial.bn.youtube : nextSocial.en.youtube,
        facebook: nextSocial.bn.facebook.length ? nextSocial.bn.facebook : nextSocial.en.facebook,
        tiktok: nextSocial.bn.tiktok.length ? nextSocial.bn.tiktok : nextSocial.en.tiktok,
        instagram: nextSocial.bn.instagram.length ? nextSocial.bn.instagram : nextSocial.en.instagram,
        x: nextSocial.bn.x.length ? nextSocial.bn.x : nextSocial.en.x,
        website: nextSocial.bn.website.length ? nextSocial.bn.website : nextSocial.en.website,
      };
      const payload: Omit<PublicSettings, 'updatedAt'> = {
        monetagEnabled: monetagEnabledDraft,
        monetagDirectLink: monetagSlotsDraft.find((u) => u.trim()) || '',
        monetagLinks: monetagSlotsDraft.map((u) => u.trim()),
        youtubeAshrughor: nextSocial.bn.youtube[0]?.url || '',
        youtubeKeepsyn: nextSocial.en.youtube[0]?.url || '',
        facebookUrl: primarySocial.facebook[0]?.url || '',
        instagramUrl: primarySocial.instagram[0]?.url || '',
        xUrl: primarySocial.x[0]?.url || '',
        tiktokUrl: primarySocial.tiktok[0]?.url || '',
        socialLinks: primarySocial,
        socialLinksByLang: nextSocial,
        visibility: nextVis,
        whatsappNumber: whatsappDraft.trim(),
        contactEmailBd: emailBdDraft.trim(),
        contactEmailIntl: emailIntlDraft.trim(),
        thankYouBn: thankYouBnDraft.trim() || DEFAULT_THANK_YOU_BN,
        thankYouEn: thankYouEnDraft.trim() || DEFAULT_THANK_YOU_EN,
      };
      await savePublicSettings(payload);
      onSettingsUpdated({ ...payload, updatedAt: new Date() });
      showToast(lang === 'bn' ? 'পরিবর্তন সংরক্ষিত হয়েছে' : 'Changes saved');
    } catch {
      showToast(lang === 'bn' ? 'সংরক্ষণ ব্যর্থ হয়েছে' : 'Failed to save changes', 'err');
    } finally {
      savingSettingsRef.current = false;
      setSavingSettings(false);
    }
  };

  const handleAddSocialLink = (platform: SocialPlatform) => {
    const draft = newLinkDrafts[platform];
    const url = draft.url.trim();
    const name = draft.name.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      showToast(
        lang === 'bn' ? 'http:// বা https:// দিয়ে সঠিক লিংক দিন।' : 'URL must start with http:// or https://',
        'err'
      );
      return;
    }
    const item: SocialLinkItem = {
      id: `${platform}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: name || url,
      url,
    };
    setSocialDraft((prev) => ({
      ...prev,
      [socialLangTab]: {
        ...prev[socialLangTab],
        [platform]: [...prev[socialLangTab][platform], item],
      },
    }));
    setNewLinkDrafts((prev) => ({ ...prev, [platform]: { name: '', url: '' } }));
  };

  const handleMoveSocialLink = (platform: SocialPlatform, idx: number, dir: -1 | 1) => {
    setSocialDraft((prev) => {
      const list = [...prev[socialLangTab][platform]];
      const target = idx + dir;
      if (target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return {
        ...prev,
        [socialLangTab]: { ...prev[socialLangTab], [platform]: list },
      };
    });
  };

  const [confirmDeleteLinkKey, setConfirmDeleteLinkKey] = useState<string | null>(null);

  const handleDeleteSocialLink = (platform: SocialPlatform, id: string) => {
    setSocialDraft((prev) => ({
      ...prev,
      [socialLangTab]: {
        ...prev[socialLangTab],
        [platform]: prev[socialLangTab][platform].filter((l) => l.id !== id),
      },
    }));
    setConfirmDeleteLinkKey(null);
    showToast(lang === 'bn' ? 'লিংক সরানো হয়েছে' : 'Link removed');
  };

  const handleSaveEditedSocialLink = () => {
    if (!editingLinkKey) return;
    const url = editingLinkKey.url.trim();
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      showToast(
        lang === 'bn' ? 'সঠিক http/https লিংক দিন।' : 'Enter a valid http/https URL.',
        'err'
      );
      return;
    }
    setSocialDraft((prev) => ({
      ...prev,
      [socialLangTab]: {
        ...prev[socialLangTab],
        [editingLinkKey.platform]: prev[socialLangTab][editingLinkKey.platform].map((l) =>
          l.id === editingLinkKey.id
            ? { ...l, name: editingLinkKey.name.trim() || url, url }
            : l
        ),
      },
    }));
    setEditingLinkKey(null);
  };

  const handleApplyBulkMonetag = () => {
    const urls = bulkMonetagText
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter((s) => s.startsWith('http://') || s.startsWith('https://'))
      .slice(0, 20);
    if (urls.length === 0) {
      showToast(
        lang === 'bn' ? 'কোনো বৈধ লিংক পাওয়া যায়নি।' : 'No valid URLs found.',
        'err'
      );
      return;
    }
    const slots = createEmptyMonetagSlots();
    urls.forEach((u, i) => {
      slots[i] = u;
    });
    setMonetagSlotsDraft(slots);
    setBulkMonetagText('');
    showToast(
      lang === 'bn'
        ? `${formatNumber(urls.length, lang)}টি লিংক বসানো হয়েছে`
        : `Loaded ${urls.length} links`
    );
  };

  // Comments moderation
  const [commentFilter, setCommentFilter] = useState<'all' | CommentStatus>('all');
  const videoById = useMemo(() => {
    const map = new Map<string, PublishedVideo>();
    videos.forEach((v) => map.set(v.id, v));
    return map;
  }, [videos]);

  const filteredComments = useMemo(
    () => (commentFilter === 'all' ? comments : comments.filter((c) => c.status === commentFilter)),
    [comments, commentFilter]
  );

  const handleCommentStatus = async (commentId: string, status: CommentStatus) => {
    try {
      await updateCommentStatus(commentId, status);
      setComments((prev) => prev.map((c) => (c.id === commentId ? { ...c, status } : c)));
      showToast(lang === 'bn' ? 'মন্তব্য আপডেট হয়েছে' : 'Comment updated');
    } catch {
      showToast(lang === 'bn' ? 'আপডেট ব্যর্থ হয়েছে' : 'Failed to update comment', 'err');
    }
  };

  const [confirmDeleteCommentId, setConfirmDeleteCommentId] = useState<string | null>(null);
  const [replyingCommentId, setReplyingCommentId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [savingReply, setSavingReply] = useState(false);

  const handleSaveCommentReply = async (commentId: string) => {
    const clean = replyDraft.trim();
    if (!clean) {
      showToast(lang === 'bn' ? 'রিপ্লাই লিখুন।' : 'Write a reply first.', 'err');
      return;
    }
    setSavingReply(true);
    try {
      await replyToComment(commentId, clean);
      const now = new Date();
      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId ? { ...c, adminReply: clean, adminRepliedAt: now } : c
        )
      );
      setReplyingCommentId(null);
      setReplyDraft('');
      showToast(lang === 'bn' ? 'রিপ্লাই পাঠানো হয়েছে!' : 'Reply posted!');
    } catch {
      showToast(lang === 'bn' ? 'রিপ্লাই পাঠানো যায়নি।' : 'Failed to post reply.', 'err');
    } finally {
      setSavingReply(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setConfirmDeleteCommentId(null);
      showToast(lang === 'bn' ? 'মন্তব্য মুছে ফেলা হয়েছে' : 'Comment deleted');
    } catch {
      showToast(lang === 'bn' ? 'মন্তব্য মোছা যায়নি' : 'Failed to delete comment', 'err');
    }
  };

  // Dashboard & Analytics computed metrics (100% real data)
  const pendingStoriesCount = useMemo(
    () => stories.filter((s) => s.status === 'pending').length,
    [stories]
  );
  const unreadStoriesCount = useMemo(
    () =>
      stories.filter((s) => (s.createdAt?.getTime() || 0) > lastSeenStoriesAt).length,
    [stories, lastSeenStoriesAt]
  );
  const unreadCommentsCount = useMemo(
    () =>
      comments.filter((c) => (c.createdAt?.getTime() || 0) > lastSeenCommentsAt).length,
    [comments, lastSeenCommentsAt]
  );
  const reviewedStoriesCount = Math.max(0, stories.length - pendingStoriesCount);
  const reviewedPercent = stories.length > 0 ? (reviewedStoriesCount / stories.length) * 100 : 0;
  const publishedVideosCount = useMemo(() => videos.filter((v) => v.published).length, [videos]);
  const pendingCommentsCount = useMemo(
    () => comments.filter((c) => c.status === 'pending').length,
    [comments]
  );

  // Per-video view stats map for cards & Analytics modal
  const videoStatsMap = useMemo(() => {
    const map = new Map<string, { views: number; maxSeconds: number }>();
    videoViews.forEach((vw) => {
      const cur = map.get(vw.videoId) || { views: 0, maxSeconds: 0 };
      cur.views += 1;
      if (vw.watchSeconds > cur.maxSeconds) cur.maxSeconds = vw.watchSeconds;
      map.set(vw.videoId, cur);
    });
    return map;
  }, [videoViews]);

  const userByUid = useMemo(() => {
    const map = new Map<string, UserProfile>();
    users.forEach((u) => map.set(u.uid, u));
    return map;
  }, [users]);

  const recentActivity = useMemo(() => {
    const items: {
      id: string;
      type: 'story' | 'comment';
      title: string;
      subtitle: string;
      date: Date | null;
      tab: AdminTab;
    }[] = [];

    stories.slice(0, 6).forEach((s) => {
      items.push({
        id: `s_${s.id}`,
        type: 'story',
        title: s.title || (lang === 'bn' ? 'শিরোনামহীন গল্প' : 'Untitled story'),
        subtitle: `${s.submitterName} · ${statusLabel(s.status, lang)}`,
        date: s.createdAt,
        tab: 'stories',
      });
    });

    comments.slice(0, 4).forEach((c) => {
      items.push({
        id: `c_${c.id}`,
        type: 'comment',
        title: c.text.slice(0, 60) + (c.text.length > 60 ? '...' : ''),
        subtitle: `${c.authorName} · ${
          c.status === 'pending'
            ? lang === 'bn'
              ? 'অপেক্ষমাণ মন্তব্য'
              : 'Pending comment'
            : c.status === 'approved'
            ? lang === 'bn'
              ? 'অনুমোদিত'
              : 'Approved'
            : lang === 'bn'
            ? 'লুকানো'
            : 'Hidden'
        }`,
        date: c.createdAt,
        tab: 'comments',
      });
    });

    return items.sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0)).slice(0, 5);
  }, [stories, comments, lang]);

  // Analytics: submissions per week (last 8 weeks)
  const weeklyData = useMemo(() => {
    const now = new Date();
    const startOfThisWeek = new Date(now);
    startOfThisWeek.setHours(0, 0, 0, 0);
    startOfThisWeek.setDate(startOfThisWeek.getDate() - startOfThisWeek.getDay());

    const buckets = Array.from({ length: 8 }, (_, idx) => {
      const start = new Date(startOfThisWeek);
      start.setDate(start.getDate() - (7 - idx) * 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      const label = start.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        month: 'short',
        day: 'numeric',
      });
      return { start, end, label, count: 0 };
    });

    stories.forEach((s) => {
      if (!s.createdAt) return;
      const t = s.createdAt.getTime();
      for (const b of buckets) {
        if (t >= b.start.getTime() && t < b.end.getTime()) {
          b.count += 1;
          break;
        }
      }
    });

    return buckets.map((b) => ({ name: b.label, count: b.count }));
  }, [stories, lang]);

  const [donutMode, setDonutMode] = useState<'country' | 'status'>('status');

  const countryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    stories.forEach((s) => {
      const key = s.country || 'Unknown';
      map.set(key, (map.get(key) || 0) + 1);
    });
    if (map.size === 0) {
      visitors.forEach((v) => {
        const key = v.country || 'Unknown';
        map.set(key, (map.get(key) || 0) + 1);
      });
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [stories, visitors]);

  const statusBreakdown = useMemo(() => {
    const counts: Record<StoryStatus, number> = {
      pending: 0,
      in_review: 0,
      selected: 0,
      completed: 0,
      rejected: 0,
    };
    stories.forEach((s) => {
      counts[s.status] += 1;
    });
    return ALL_STATUSES.map((st) => ({
      name: statusLabel(st, lang),
      value: counts[st],
    })).filter((x) => x.value > 0);
  }, [stories, lang]);

  const donutData = donutMode === 'country' ? countryBreakdown : statusBreakdown;

  const referrerRanking = useMemo(() => {
    const map = new Map<string, number>();
    visitors.forEach((v) => {
      const key = v.referrer || 'Direct';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [visitors]);

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
    [lang]
  );

  // Loading auth gate
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 text-white/85 text-sm">
        {lang === 'bn' ? 'যাচাই করা হচ্ছে...' : 'Checking session...'}
      </div>
    );
  }

  // Strictly locked admin gate
  if (!isAuthorized) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
        <div className="admin-glass-card w-full max-w-md rounded-3xl p-7 sm:p-9 text-center space-y-6">
          <div className="w-18 h-18 mx-auto rounded-full overflow-hidden bg-black ring-2 ring-white/80 shadow-lg flex items-center justify-center">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-29_at_9.04.07_AM_61935af5.jpeg"
              alt={lang === 'bn' ? 'অশ্রুঘর লোগো' : 'Keepsyn logo'}
              className="w-full h-full object-cover scale-[1.28]"
            />
          </div>
          <div className="space-y-2">
            <h1 className="font-editorial-display text-2xl sm:text-3xl font-bold text-[#2A171C]">
              {lang === 'bn' ? 'স্টুডিও অ্যাডমিন' : 'Studio Admin'}
            </h1>
            <p className="text-sm text-[#4A333A] leading-relaxed">
              {user
                ? lang === 'bn'
                  ? 'এই অ্যাকাউন্টটির অ্যাডমিন অনুমতি নেই। অনুমোদিত জিমেইল দিয়ে সাইন-ইন করুন।'
                  : 'This account is not authorized for admin access. Sign in with the approved admin Gmail.'
                : lang === 'bn'
                ? 'ড্যাশবোর্ডে প্রবেশ করতে অনুমোদিত জিমেইল দিয়ে সাইন-ইন করুন।'
                : 'Sign in with the verified admin Gmail account to open the studio dashboard.'}
            </p>
            {authError && <p className="text-xs font-semibold text-[#8E1F45] pt-1">{authError}</p>}
          </div>

          <div className="space-y-3">
            {!user ? (
              <button
                type="button"
                disabled={authBusy}
                onClick={async () => {
                  setAuthBusy(true);
                  setAuthError(null);
                  try {
                    await onSignIn();
                  } catch (e) {
                    setAuthError(e instanceof Error ? e.message : 'Sign-in cancelled');
                  } finally {
                    setAuthBusy(false);
                  }
                }}
                className="w-full min-h-[50px] px-5 py-3 rounded-2xl admin-wine-hero text-white text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-60"
              >
                {authBusy
                  ? lang === 'bn'
                    ? 'সাইন-ইন হচ্ছে...'
                    : 'Signing in...'
                  : lang === 'bn'
                  ? 'গুগল দিয়ে সাইন-ইন করুন'
                  : 'Sign in with Google'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="w-full min-h-[48px] px-5 py-2.5 rounded-2xl bg-[#2A171C] text-white text-sm font-semibold hover:bg-[#3F232A] transition-colors"
              >
                {lang === 'bn' ? 'অন্য অ্যাকাউন্ট ব্যবহার করুন' : 'Switch account'}
              </button>
            )}

            <button
              type="button"
              onClick={onNavigateHome}
              className="w-full min-h-[44px] px-4 py-2 rounded-2xl bg-white/70 border border-[#D8C5CA] text-sm font-semibold text-[#2A171C] hover:bg-white transition-colors"
            >
              {lang === 'bn' ? 'মূল সাইটে ফিরে যান' : 'Back to website'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const adminFirstName =
    user?.displayName?.trim().split(/\s+/)[0] || (lang === 'bn' ? 'অ্যাডমিন' : 'Admin');

  const renderSidebarContent = (isMobileDrawer = false) => {
    const collapsed = !isMobileDrawer && sidebarCollapsed;
    return (
      <div className="flex flex-col h-full p-3.5 gap-5">
        {/* Studio Brand Header */}
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between'} gap-2 px-1 pt-1`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full overflow-hidden bg-black ring-1 ring-white/30 shadow-md flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-12-29_at_9.04.07_AM_61935af5.jpeg"
                alt={lang === 'bn' ? 'অশ্রুঘর লোগো' : 'Keepsyn logo'}
                className="w-full h-full object-cover scale-[1.28]"
              />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {lang === 'bn' ? 'অশ্রুঘর স্টুডিও' : 'Keepsyn Studio'}
                </p>
                <p className="text-[11px] text-white/65 truncate">
                  {lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Admin Workspace'}
                </p>
              </div>
            )}
          </div>

          {isMobileDrawer ? (
            <button
              type="button"
              aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/12 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => setSidebarCollapsed((c) => !c)}
              className={`p-1.5 rounded-xl text-white/75 hover:text-white hover:bg-white/12 transition-colors ${
                collapsed ? 'hidden' : 'inline-flex'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <button
            type="button"
            aria-label="Expand sidebar"
            onClick={() => setSidebarCollapsed(false)}
            className="mx-auto p-1.5 rounded-xl text-white/75 hover:text-white hover:bg-white/12 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}

        {/* Nav Items with Sliding White Active Pill */}
        <div ref={!isMobileDrawer ? navContainerRef : undefined} className="relative flex-1 space-y-1">
          {!isMobileDrawer && pillStyle.ready && (
            <div
              aria-hidden="true"
              className="absolute left-0 right-0 rounded-2xl bg-white shadow-[0_12px_28px_-12px_rgba(0,0,0,0.45)] pointer-events-none"
              style={{
                height: pillStyle.height,
                transform: `translate3d(0, ${pillStyle.top}px, 0)`,
                transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), height 220ms ease',
              }}
            />
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            const label = lang === 'bn' ? item.labelBn : item.labelEn;
            const badgeCount =
              item.key === 'stories'
                ? active
                  ? 0
                  : unreadStoriesCount
                : item.key === 'comments'
                ? active
                  ? 0
                  : unreadCommentsCount
                : 0;

            return (
              <button
                key={item.key}
                ref={
                  !isMobileDrawer
                    ? (el) => {
                        navBtnRefs.current[item.key] = el;
                      }
                    : undefined
                }
                type="button"
                title={collapsed ? label : undefined}
                onClick={() => switchSection(item.key)}
                className={`relative z-10 w-full min-h-[44px] flex items-center ${
                  collapsed ? 'justify-center px-0' : 'justify-between px-3.5'
                } py-2.5 rounded-2xl text-sm font-semibold transition-colors duration-200 ${
                  active
                    ? isMobileDrawer
                      ? 'bg-white text-[#8E1F45] shadow-md'
                      : 'text-[#8E1F45]'
                    : 'text-white/82 hover:text-white hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  {!collapsed && <span className="truncate whitespace-nowrap">{label}</span>}
                </span>
                {!collapsed && badgeCount > 0 && (
                  <span className="text-[11px] font-bold tabular-nums px-2 py-0.5 rounded-full bg-[#EF4444] text-white shadow-sm">
                    {formatNumber(badgeCount, lang)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Footer Account Strip */}
        <div className="pt-3 border-t border-white/15 space-y-2">
          <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-2.5 px-1'}`}>
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Admin'}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-white/30 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-white/20 text-white text-xs font-bold flex items-center justify-center shrink-0">
                {adminFirstName[0]?.toUpperCase() || 'A'}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{user?.displayName || adminFirstName}</p>
                <p className="text-[11px] text-white/60 truncate">{user?.email}</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => void onSignOut()}
            title={collapsed ? (lang === 'bn' ? 'সাইন-আউট' : 'Sign out') : undefined}
            className={`w-full min-h-[40px] rounded-xl text-xs font-semibold text-white/80 hover:text-white hover:bg-white/12 transition-colors flex items-center ${
              collapsed ? 'justify-center' : 'justify-center gap-2 px-3'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>{lang === 'bn' ? 'সাইন-আউট' : 'Sign out'}</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex text-[#2A171C] overflow-x-hidden">
      {/* Animated Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.text}
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className={`fixed bottom-5 right-5 z-[70] px-4 py-3 rounded-2xl text-sm font-semibold shadow-2xl border backdrop-blur-xl ${
              toast.kind === 'err'
                ? 'bg-[#8E1F45] text-white border-white/25'
                : 'bg-white/95 text-[#2A171C] border-white'
            }`}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Collapsible Frosted Glass Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 p-3.5 pr-0 sticky top-0 h-screen transition-[width] duration-300 ${
          sidebarCollapsed ? 'w-[92px]' : 'w-[272px]'
        }`}
      >
        <div className="admin-glass-surface rounded-3xl h-full overflow-hidden">
          {renderSidebarContent(false)}
        </div>
      </aside>

      {/* Mobile Slide-In Glass Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="fixed inset-0 bg-[#1B0D11]/60 backdrop-blur-xs" />
          <aside
            className="relative z-10 w-[276px] max-w-[85vw] h-full p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-glass-surface bg-[#3B2228]/90 rounded-3xl h-full overflow-y-auto">
              {renderSidebarContent(true)}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col p-3 sm:p-4 lg:p-5 gap-4 max-w-[1440px] mx-auto w-full">
        {/* Glass Topbar */}
        <header className="admin-glass-surface rounded-2xl px-3.5 sm:px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label={lang === 'bn' ? 'মেনু খুলুন' : 'Open menu'}
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-white truncate">
                {lang === 'bn' ? activeNavMeta.labelBn : activeNavMeta.labelEn}
              </h1>
              <p className="text-[11px] text-white/70 hidden sm:block truncate">{todayFormatted}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Compact BN/EN switch */}
            <div className="inline-flex items-center p-0.5 rounded-xl bg-white/14 border border-white/20">
              <button
                type="button"
                onClick={() => onToggleLang('bn')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors whitespace-nowrap ${
                  lang === 'bn' ? 'bg-white text-[#8E1F45]' : 'text-white/80 hover:text-white'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onToggleLang('en')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors whitespace-nowrap ${
                  lang === 'en' ? 'bg-white text-[#8E1F45]' : 'text-white/80 hover:text-white'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              aria-label={lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}
              className="min-h-[36px] px-2.5 sm:px-3 rounded-xl bg-white/14 border border-white/20 text-white hover:bg-white/22 transition-colors inline-flex items-center gap-1.5 text-xs font-semibold disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>

            <button
              type="button"
              onClick={onNavigateHome}
              className="min-h-[36px] px-3 rounded-xl bg-white text-[#8E1F45] hover:bg-white/90 transition-colors inline-flex items-center gap-1.5 text-xs font-bold whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{lang === 'bn' ? 'সাইট দেখুন' : 'View site'}</span>
            </button>
          </div>
        </header>

        {dataError && (
          <div className="admin-glass-card rounded-2xl p-4 border-[#F0C2D0] text-sm font-semibold text-[#8E1F45]">
            {dataError}
          </div>
        )}

        {/* Active View Area with Blur-Out / Stagger-In Transition */}
        <div className={isExiting ? 'admin-view-exit' : 'admin-view-enter'} key={displayedTab}>
          {/* 1. DASHBOARD */}
          {displayedTab === 'dashboard' && (
            <div className="space-y-5">
              {/* Wine Gradient Hero Card with Progress Ring */}
              <section className="admin-wine-hero admin-stagger-1 rounded-3xl p-5 sm:p-8 text-white relative overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-20 -top-20 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.16)_0%,transparent_68%)]"
                />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-3 max-w-xl min-w-0">
                    <p className="text-xs font-medium text-white/75">{todayFormatted}</p>
                    <h2 className="font-editorial-display text-2xl sm:text-4xl font-bold leading-tight">
                      {getGreeting(lang)}, {adminFirstName}
                    </h2>
                    <p className="text-sm sm:text-base text-white/85 leading-relaxed">
                      {stories.length === 0
                        ? lang === 'bn'
                          ? 'নতুন গল্প এলে এখানে সাথে সাথে দেখতে পারবেন। এখন থেকেই ভিডিও বা সোশ্যাল লিংক সাজিয়ে রাখুন।'
                          : 'Incoming stories will appear here in real time. Manage videos and social links anytime.'
                        : lang === 'bn'
                        ? `মোট ${formatNumber(stories.length, lang)}টি গল্পের মধ্যে ${formatNumber(reviewedStoriesCount, lang)}টি পর্যালোচনা হয়েছে এবং ${formatNumber(pendingStoriesCount, lang)}টি অপেক্ষমাণ।`
                        : `${reviewedStoriesCount} of ${stories.length} stories have been reviewed, with ${pendingStoriesCount} waiting in queue.`}
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => switchSection('stories')}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-white text-[#8E1F45] text-xs sm:text-sm font-bold hover:bg-white/92 transition-colors inline-flex items-center gap-2"
                      >
                        <BookOpenText className="w-4 h-4" />
                        <span>{lang === 'bn' ? 'গল্প দেখুন' : 'Review stories'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => switchSection('videos')}
                        className="min-h-[42px] px-4 py-2 rounded-xl bg-white/15 border border-white/25 text-white text-xs sm:text-sm font-semibold hover:bg-white/22 transition-colors inline-flex items-center gap-2"
                      >
                        <Video className="w-4 h-4" />
                        <span>{lang === 'bn' ? 'ভিডিও প্রকাশ করুন' : 'Publish video'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-5 self-start md:self-center">
                    <ProgressRing
                      percent={reviewedPercent}
                      lang={lang}
                      label={lang === 'bn' ? 'পর্যালোচিত' : 'Reviewed'}
                    />
                  </div>
                </div>
              </section>

              {/* Four Frosted Glass Stat Cards with Count-Up Numbers */}
              <section className="admin-stagger-2 grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {[
                  {
                    label: lang === 'bn' ? 'মোট গল্প' : 'Total Stories',
                    value: stories.length,
                    sub: lang === 'bn' ? 'সকল জমা দেওয়া গল্প' : 'All submissions',
                    icon: BookOpenText,
                    tab: 'stories' as AdminTab,
                  },
                  {
                    label: lang === 'bn' ? 'পর্যালোচিত' : 'Reviewed',
                    value: reviewedStoriesCount,
                    sub:
                      lang === 'bn'
                        ? `${formatNumber(pendingStoriesCount, lang)}টি নতুন বাকি`
                        : `${pendingStoriesCount} pending`,
                    icon: CheckCircle2,
                    tab: 'stories' as AdminTab,
                  },
                  {
                    label: lang === 'bn' ? 'প্রকাশিত ভিডিও' : 'Published Videos',
                    value: publishedVideosCount,
                    sub:
                      lang === 'bn'
                        ? `${formatNumber(videos.length, lang)}টি মোট ভিডিও`
                        : `${videos.length} total videos`,
                    icon: Video,
                    tab: 'videos' as AdminTab,
                  },
                  {
                    label: lang === 'bn' ? 'অ্যাকাউন্টস' : 'Accounts',
                    value: users.length,
                    sub:
                      lang === 'bn'
                        ? `${formatNumber(visitors.length, lang)} জন ভিজিটর`
                        : `${visitors.length} visitors`,
                    icon: Users,
                    tab: 'analytics' as AdminTab,
                  },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <button
                      key={stat.label}
                      type="button"
                      onClick={() => switchSection(stat.tab)}
                      className="admin-glass-card text-left rounded-2xl p-4 sm:p-5 hover:bg-white/90 transition-all hover:-translate-y-0.5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#5C3D46]">{stat.label}</span>
                        <span className="w-8 h-8 rounded-xl bg-[#8E1F45]/10 text-[#8E1F45] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                      </div>
                      <div>
                        <p className="font-editorial-display text-2xl sm:text-3xl font-bold text-[#2A171C] tabular-nums">
                          <CountUp target={stat.value} lang={lang} />
                        </p>
                        <p className="text-[11px] font-medium text-[#6B4E56] mt-0.5">{stat.sub}</p>
                      </div>
                    </button>
                  );
                })}
              </section>

              {/* Recent Activity */}
              <section className="admin-stagger-3 admin-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-[#2A171C]">
                      {lang === 'bn' ? 'সাম্প্রতিক কার্যক্রম' : 'Recent activity'}
                    </h3>
                    <p className="text-xs text-[#6B4E56]">
                      {lang === 'bn' ? 'সর্বশেষ গল্প ও মন্তব্য' : 'Latest stories and comments'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => switchSection('analytics')}
                    className="text-xs font-bold text-[#8E1F45] hover:underline whitespace-nowrap"
                  >
                    {lang === 'bn' ? 'অ্যানালিটিক্স দেখুন' : 'View analytics'}
                  </button>
                </div>

                {recentActivity.length === 0 ? (
                  <div className="py-10 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#4A333A]">
                      {lang === 'bn' ? 'এখনও কোনো কার্যক্রম নেই' : 'No activity yet'}
                    </p>
                    <p className="text-xs text-[#6B4E56]">
                      {lang === 'bn'
                        ? 'ভিজিটররা গল্প বা মন্তব্য পাঠালে এখানে দেখা যাবে।'
                        : 'New submissions and comments will appear here.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#2A171C]/10">
                    {recentActivity.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => switchSection(item.tab)}
                        className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-white/45 rounded-xl px-2 -mx-2 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-xl bg-[#8E1F45]/10 text-[#8E1F45] flex items-center justify-center shrink-0">
                            {item.type === 'story' ? (
                              <BookOpenText className="w-4 h-4" />
                            ) : (
                              <MessageSquare className="w-4 h-4" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#2A171C] truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-[#6B4E56] truncate">{item.subtitle}</p>
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-[#6B4E56] shrink-0 whitespace-nowrap">
                          {formatDate(item.date, lang)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* 2. STORIES */}
          {displayedTab === 'stories' && (
            <div className="space-y-4">
              <div className="admin-stagger-1 admin-glass-card rounded-3xl p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-[#6B4E56] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={storySearch}
                      onChange={(e) => setStorySearch(e.target.value)}
                      placeholder={
                        lang === 'bn'
                          ? 'শিরোনাম, লেখক, দেশ বা সিরিয়াল দিয়ে খুঁজুন...'
                          : 'Search title, author, country, or serial...'
                      }
                      className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-white/85 border border-[#D8C5CA] rounded-xl text-sm text-[#2A171C] placeholder:text-[#7A5D66] focus:outline-none focus:border-[#8E1F45]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={batchBusy}
                      onClick={() => void handleBatchRate()}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl admin-wine-hero text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{batchBusy ? (lang === 'bn' ? 'রেট হচ্ছে...' : 'Rating...') : lang === 'bn' ? 'AI ব্যাচ রেট' : 'AI rate batch'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportCsv}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/85 border border-[#D8C5CA] text-[#2A171C] text-xs font-bold hover:bg-white inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as StoryStatus | 'all')}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/85 border border-[#D8C5CA] text-xs font-semibold text-[#2A171C]"
                  >
                    <option value="all">{lang === 'bn' ? 'সব স্ট্যাটাস' : 'All statuses'}</option>
                    {ALL_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {statusLabel(st, lang)}
                      </option>
                    ))}
                  </select>
                  <select
                    value={ratingFilter}
                    onChange={(e) => setRatingFilter(e.target.value as 'all' | 'unrated' | '4plus' | '5')}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/85 border border-[#D8C5CA] text-xs font-semibold text-[#2A171C]"
                  >
                    <option value="all">{lang === 'bn' ? 'সব রেটিং' : 'All ratings'}</option>
                    <option value="unrated">{lang === 'bn' ? 'রেট হয়নি' : 'Unrated'}</option>
                    <option value="4plus">{lang === 'bn' ? '৪+ স্টার' : '4+ stars'}</option>
                    <option value="5">{lang === 'bn' ? '৫ স্টার' : '5 stars'}</option>
                  </select>
                  <select
                    value={langFilter}
                    onChange={(e) => setLangFilter(e.target.value as 'all' | Language)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/85 border border-[#D8C5CA] text-xs font-semibold text-[#2A171C]"
                  >
                    <option value="all">{lang === 'bn' ? 'সব ভাষা' : 'All languages'}</option>
                    <option value="bn">বাংলা</option>
                    <option value="en">English</option>
                  </select>
                  <select
                    value={countryFilter}
                    onChange={(e) => setCountryFilter(e.target.value)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/85 border border-[#D8C5CA] text-xs font-semibold text-[#2A171C] max-w-[160px]"
                  >
                    <option value="all">{lang === 'bn' ? 'সব দেশ' : 'All countries'}</option>
                    {uniqueCountries.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs font-semibold text-[#6B4E56] ml-auto tabular-nums">
                    {formatNumber(filteredStories.length, lang)} {lang === 'bn' ? 'টি গল্প' : 'stories'}
                  </span>
                </div>
              </div>

              {filteredStories.length === 0 ? (
                <div className="admin-stagger-2 admin-glass-card rounded-3xl p-10 text-center space-y-2">
                  <BookOpenText className="w-8 h-8 text-[#8E1F45]/60 mx-auto" />
                  <p className="text-sm font-bold text-[#2A171C]">
                    {lang === 'bn' ? 'কোনো গল্প পাওয়া যায়নি' : 'No matching stories'}
                  </p>
                  <p className="text-xs text-[#6B4E56]">
                    {lang === 'bn'
                      ? 'ফিল্টার পরিবর্তন করে আবার দেখুন।'
                      : 'Try adjusting your search or filter selections.'}
                  </p>
                </div>
              ) : (
                <div className="admin-stagger-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <AnimatePresence initial={false}>
                  {filteredStories.map((story) => {
                    const keepPrivate = story.keepIdentityPrivate !== false;
                    return (
                      <motion.article
                        key={story.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, height: 0, overflow: 'hidden' }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="admin-glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 hover:bg-white/90 transition-colors"
                      >
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#8E1F45] tabular-nums">
                              {formatSerial(story.serialNumber, lang)}
                            </span>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {story.deleteRequested && (
                                <span className="px-2 py-0.5 rounded-full bg-[#FEF3C7] border border-[#F59E0B] text-[#92400E] font-bold">
                                  {lang === 'bn' ? 'ডিলিট অনুরোধ' : 'Delete Request'}
                                </span>
                              )}
                              <span
                                className={`px-2.5 py-0.5 rounded-full border font-semibold ${getStatusBadgeClass(
                                  story.status
                                )}`}
                              >
                                {statusLabel(story.status, lang)}
                              </span>
                            </div>
                          </div>

                          <div>
                            <h3 className="text-base font-bold text-[#2A171C] leading-snug line-clamp-1">
                              {story.title || (lang === 'bn' ? 'শিরোনামহীন গল্প' : 'Untitled story')}
                            </h3>
                            <p className="text-xs text-[#6B4E56] mt-0.5">
                              {story.submitterName} · {story.country} ·{' '}
                              {formatNumber(story.wordCount, lang)}{' '}
                              {lang === 'bn' ? 'শব্দ' : 'words'} · {formatDate(story.createdAt, lang)}
                            </p>
                          </div>

                          <p className="text-xs sm:text-sm text-[#4A333A] line-clamp-2 leading-relaxed">
                            {story.preview}
                          </p>

                          {/* Clear Identity Choice Indicator */}
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
                                keepPrivate
                                  ? 'bg-[#FDF2F4] text-[#8E1F45] border-[#F0C2D0]'
                                  : 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                              }`}
                            >
                              {keepPrivate ? (
                                <EyeOff className="w-3 h-3" />
                              ) : (
                                <Eye className="w-3 h-3" />
                              )}
                              <span>
                                {keepPrivate
                                  ? lang === 'bn'
                                    ? 'পরিচয় গোপন রাখবেন'
                                    : 'Keep identity private'
                                  : lang === 'bn'
                                  ? 'নাম বলা যাবে'
                                  : 'May mention name'}
                              </span>
                            </span>
                            {story.aiRating > 0 && (
                              <span className="inline-flex items-center gap-1 text-[#92400E]">
                                <Star className="w-3.5 h-3.5 fill-[#D98C4A] text-[#D98C4A]" />
                                {formatNumber(story.aiRating, lang)}/
                                {formatNumber(5, lang)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[#2A171C]/10 flex flex-wrap items-center justify-between gap-2">
                          <select
                            value={story.status}
                            onChange={(e) =>
                              void handleStatusChange(story, e.target.value as StoryStatus)
                            }
                            aria-label="Story status"
                            className="min-h-[36px] px-2.5 py-1 rounded-xl bg-white/85 border border-[#D8C5CA] text-xs font-semibold text-[#2A171C]"
                          >
                            {ALL_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {statusLabel(st, lang)}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => void openStoryReader(story)}
                            className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#2A171C] text-white text-xs font-bold hover:bg-[#8E1F45] active:scale-95 transition-all"
                          >
                            {lang === 'bn' ? 'সম্পূর্ণ পড়ুন' : 'Read full story'}
                          </button>
                        </div>
                      </motion.article>
                    );
                  })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}

          {/* 3. VIDEOS */}
          {displayedTab === 'videos' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Publisher Form */}
              <form
                onSubmit={handleSaveVideo}
                className="xl:col-span-5 admin-stagger-1 admin-glass-card rounded-3xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-[#2A171C]">
                      {editingVideoId
                        ? lang === 'bn'
                          ? 'ভিডিও এডিট করুন'
                          : 'Edit video'
                        : lang === 'bn'
                        ? 'নতুন ভিডিও প্রকাশ করুন'
                        : 'Publish a video'}
                    </h2>
                    <p className="text-xs text-[#6B4E56]">
                      {lang === 'bn'
                        ? 'প্রকাশিত ভিডিওগুলো সোশ্যাল মিডিয়া পেজে সরাসরি প্লে হবে ও হোমের পর্ব সংখ্যা আপডেট করবে।'
                        : 'Published videos play directly inside the Social tab and update the Home episode count.'}
                    </p>
                  </div>
                  {editingVideoId && (
                    <button
                      type="button"
                      onClick={resetVideoForm}
                      className="text-xs font-bold text-[#8E1F45] hover:underline"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                    </button>
                  )}
                </div>

                {/* Dual-Channel Selection Checkboxes */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-[#2A171C]">
                    {lang === 'bn' ? 'চ্যানেল নির্বাচন করুন (একটি বা উভয়)' : 'Select channel(s)'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        publishBn
                          ? 'bg-[#FDF2F4] border-[#8E1F45] text-[#8E1F45]'
                          : 'bg-white/75 border-[#D8C5CA] text-[#5C3D46]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={publishBn}
                        onChange={(e) => {
                          setPublishBn(e.target.checked);
                          if (e.target.checked) setVidChannel('ashrughor');
                        }}
                        className="w-4 h-4 accent-[#8E1F45]"
                      />
                      <span>অশ্রুঘর (বাংলা)</span>
                    </label>
                    <label
                      className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                        publishEn
                          ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                          : 'bg-white/75 border-[#D8C5CA] text-[#5C3D46]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={publishEn}
                        onChange={(e) => {
                          setPublishEn(e.target.checked);
                          if (e.target.checked && !publishBn) setVidChannel('keepsyn');
                        }}
                        className="w-4 h-4 accent-[#2563EB]"
                      />
                      <span>Keepsyn (English)</span>
                    </label>
                  </div>
                </div>

                {publishBn && (
                  <div className="p-3.5 rounded-2xl bg-[#FDF2F4]/60 border border-[#F0C2D0] space-y-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#8E1F45]">
                        {lang === 'bn' ? 'বাংলা YouTube লিংক (অশ্রুঘর)' : 'Bangla YouTube URL (Ashrughor)'}
                      </label>
                      <input
                        type="url"
                        value={vidUrl}
                        onChange={(e) => setVidUrl(e.target.value)}
                        placeholder="https://youtu.be/..."
                        className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-[#D8C5CA] rounded-xl text-sm text-[#2A171C] focus:outline-none focus:border-[#8E1F45]"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#2A171C]">
                        {lang === 'bn' ? 'বাংলা শিরোনাম' : 'Bangla title'}
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={vidTitleBn}
                        onChange={(e) => setVidTitleBn(e.target.value)}
                        placeholder={lang === 'bn' ? 'ভিডিওর বাংলা নাম' : 'Bangla episode title'}
                        className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-[#D8C5CA] rounded-xl text-sm text-[#2A171C] focus:outline-none focus:border-[#8E1F45]"
                      />
                    </div>
                  </div>
                )}

                {publishEn && (
                  <div className="p-3.5 rounded-2xl bg-[#EFF6FF]/70 border border-[#BFDBFE] space-y-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#1D4ED8]">
                        {lang === 'bn' ? 'ইংরেজি YouTube লিংক (Keepsyn)' : 'English YouTube URL (Keepsyn)'}
                      </label>
                      <input
                        type="url"
                        value={vidUrlEn}
                        onChange={(e) => setVidUrlEn(e.target.value)}
                        placeholder="https://youtu.be/..."
                        className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-[#BFDBFE] rounded-xl text-sm text-[#2A171C] focus:outline-none focus:border-[#2563EB]"
                      />
                      {previewYoutubeIdEn && (
                        <p className="text-[11px] font-semibold text-[#065F46]">
                          {lang === 'bn' ? '✓ ইংরেজি ভিডিও শনাক্ত হয়েছে' : '✓ English video linked'}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[#2A171C]">
                        {lang === 'bn' ? 'ইংরেজি শিরোনাম' : 'English title'}
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={vidTitleEn}
                        onChange={(e) => {
                          const val = e.target.value;
                          setVidTitleEn(val);
                          if (!editingVideoId && !vidSlug && previewYoutubeId) {
                            setVidSlug(createVideoSlug(val, previewYoutubeId));
                          }
                        }}
                        placeholder="English episode title"
                        className="w-full min-h-[42px] px-3.5 py-2 bg-white border border-[#BFDBFE] rounded-xl text-sm text-[#2A171C] focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                  </div>
                )}

                {previewYoutubeId && (
                  <div className="rounded-2xl overflow-hidden bg-black border border-[#D8C5CA] space-y-0">
                    {vidShowIframe ? (
                      <div className="aspect-video w-full">
                        <iframe
                          src={getYouTubeEmbedUrl(previewYoutubeId)}
                          title="YouTube preview"
                          className="w-full h-full border-0"
                          allow="encrypted-media; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <div className="aspect-video w-full relative">
                        <img
                          src={getYouTubeThumbnailUrl(previewYoutubeId)}
                          alt="YouTube thumbnail preview"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setVidShowIframe(true)}
                          className="absolute inset-0 bg-black/30 flex items-center justify-center text-white text-xs font-bold gap-2 hover:bg-black/40 transition-colors"
                        >
                          <Play className="w-5 h-5 fill-white" />
                          <span>{lang === 'bn' ? 'প্রিভিউ প্লে করুন' : 'Load preview player'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#2A171C]">
                      {lang === 'bn' ? 'পেজ স্লাগ (/watch/...)' : 'URL slug (/watch/...)'}
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={vidSlug}
                      onChange={(e) => setVidSlug(e.target.value)}
                      placeholder="my-episode-title"
                      className="w-full min-h-[42px] px-3 py-2 bg-white/85 border border-[#D8C5CA] rounded-xl text-xs text-[#2A171C] focus:outline-none focus:border-[#8E1F45]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#2A171C]">
                      {lang === 'bn' ? 'ক্রম নম্বর' : 'Display Order'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={vidOrder}
                      onChange={(e) => setVidOrder(Number(e.target.value) || 0)}
                      className="w-full min-h-[42px] px-3 py-1.5 bg-white/85 border border-[#D8C5CA] rounded-xl text-xs font-semibold text-[#2A171C] tabular-nums"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2A171C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vidFeatured}
                      onChange={(e) => setVidFeatured(e.target.checked)}
                      className="w-4 h-4 accent-[#8E1F45]"
                    />
                    <span>{lang === 'bn' ? 'হোম পেজে ফিচার করুন' : 'Featured on home'}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#2A171C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={vidPublished}
                      onChange={(e) => setVidPublished(e.target.checked)}
                      className="w-4 h-4 accent-[#8E1F45]"
                    />
                    <span>{lang === 'bn' ? 'প্রকাশিত রাখুন' : 'Published'}</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingVideo}
                  className="w-full min-h-[48px] px-5 py-3 rounded-2xl admin-wine-hero text-white text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {savingVideo
                      ? lang === 'bn'
                        ? 'সংরক্ষণ হচ্ছে...'
                        : 'Saving...'
                      : editingVideoId
                      ? lang === 'bn'
                        ? 'পরিবর্তন সংরক্ষণ করুন'
                        : 'Save video'
                      : lang === 'bn'
                      ? 'প্রকাশ করুন'
                      : 'Publish video'}
                  </span>
                </button>
              </form>

              {/* Videos List */}
              <div className="xl:col-span-7 admin-stagger-2 space-y-3.5">
                {videos.length === 0 ? (
                  <div className="admin-glass-card rounded-3xl p-10 text-center space-y-2">
                    <Video className="w-8 h-8 text-[#8E1F45]/60 mx-auto" />
                    <p className="text-sm font-bold text-[#2A171C]">
                      {lang === 'bn' ? 'এখনও কোনো ভিডিও নেই' : 'No videos published yet'}
                    </p>
                    <p className="text-xs text-[#6B4E56]">
                      {lang === 'bn'
                        ? 'পাশের ফর্ম থেকে একটি YouTube লিংক যোগ করুন।'
                        : 'Paste a YouTube link in the form to publish your first episode.'}
                    </p>
                  </div>
                ) : (
                  <AnimatePresence initial={false}>
                  {videos.map((v) => {
                    const displayTitle =
                      lang === 'bn' ? v.titleBn || v.titleEn : v.titleEn || v.titleBn;
                    const slug = v.slug || v.id;
                    return (
                      <motion.article
                        key={v.id}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, height: 0, overflow: 'hidden' }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="admin-glass-card rounded-3xl p-4 flex flex-col sm:flex-row gap-4"
                      >
                        <img
                          src={getYouTubeThumbnailUrl(v.youtubeId)}
                          alt={displayTitle}
                          referrerPolicy="no-referrer"
                          className="w-full sm:w-40 aspect-video rounded-2xl object-cover bg-black shrink-0"
                        />
                        <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                          <div className="space-y-1">
                            <h3 className="text-sm sm:text-base font-bold text-[#2A171C] line-clamp-1 flex items-center gap-2">
                              <span className="truncate">{displayTitle}</span>
                              {v.youtubeIdEn && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#065F46] border border-[#A7F3D0] shrink-0">
                                  BN + EN
                                </span>
                              )}
                            </h3>
                            <p className="text-[11px] font-medium text-[#6B4E56] truncate">
                              /watch/{slug} ·{' '}
                              {formatNumber(videoStatsMap.get(v.id)?.views || 0, lang)}{' '}
                              {lang === 'bn' ? 'ভিউ' : 'views'} ·{' '}
                              {formatNumber(v.likeCount || 0, lang)}{' '}
                              {lang === 'bn' ? 'লাইক' : 'likes'} ·{' '}
                              {v.published
                                ? lang === 'bn'
                                  ? 'প্রকাশিত'
                                  : 'Published'
                                : lang === 'bn'
                                ? 'ড্রাফট'
                                : 'Unpublished'}
                              {v.featuredOnHome
                                ? lang === 'bn'
                                  ? ' · ফিচার্ড'
                                  : ' · Featured'
                                : ''}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {v.published && (
                              <button
                                type="button"
                                onClick={() => onOpenWatch(slug)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#8E1F45] text-white text-[11px] font-bold inline-flex items-center gap-1"
                              >
                                <Play className="w-3 h-3" />
                                <span>{lang === 'bn' ? 'দেখুন' : 'Watch'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void openVideoAnalytics(v)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#2A171C] text-white text-[11px] font-bold inline-flex items-center gap-1"
                            >
                              <BarChart3 className="w-3 h-3" />
                              <span>{lang === 'bn' ? 'এনালিটিক্স' : 'Analytics'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopyWatchUrl(v)}
                              className="px-2.5 py-1.5 rounded-lg bg-white/85 border border-[#D8C5CA] text-[#2A171C] text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              {copiedSlugId === v.id ? (
                                <Check className="w-3 h-3 text-[#065F46]" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              <span>
                                {copiedSlugId === v.id
                                  ? lang === 'bn'
                                    ? 'কপি হয়েছে'
                                    : 'Copied'
                                  : lang === 'bn'
                                  ? 'লিংক কপি'
                                  : 'Copy URL'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleVideoField(v, 'featuredOnHome')}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                                v.featuredOnHome
                                  ? 'bg-[#FDF2F4] text-[#8E1F45] border-[#F0C2D0]'
                                  : 'bg-white/75 text-[#6B4E56] border-[#D8C5CA]'
                              }`}
                            >
                              {lang === 'bn' ? 'হোম ফিচার' : 'Home feature'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleVideoField(v, 'published')}
                              className="px-2.5 py-1.5 rounded-lg bg-white/85 border border-[#D8C5CA] text-[#2A171C] text-[11px] font-semibold"
                            >
                              {v.published
                                ? lang === 'bn'
                                  ? 'আনপাবলিশ'
                                  : 'Unpublish'
                                : lang === 'bn'
                                ? 'পাবলিশ'
                                : 'Publish'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditVideo(v)}
                              className="p-1.5 rounded-lg bg-white/85 border border-[#D8C5CA] text-[#2A171C]"
                              aria-label="Edit video"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {confirmDeleteVideoId === v.id ? (
                              <button
                                type="button"
                                onClick={() => void handleDeleteVideo(v.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-[#991B1B] text-white text-[11px] font-bold"
                              >
                                {lang === 'bn' ? 'নিশ্চিত মুছুন' : 'Confirm'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteVideoId(v.id)}
                                className="p-1.5 rounded-lg bg-white/85 border border-[#FECACA] text-[#991B1B]"
                                aria-label="Delete video"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                  </AnimatePresence>
                )}
              </div>
            </div>
          )}

          {/* 4. ANALYTICS */}
          {displayedTab === 'analytics' && (
            <div className="space-y-5">
              {stories.length === 0 && visitors.length === 0 ? (
                <div className="admin-stagger-1 admin-glass-card rounded-3xl p-12 text-center space-y-3">
                  <BarChart3 className="w-10 h-10 text-[#8E1F45]/60 mx-auto" />
                  <h2 className="font-editorial-display text-2xl font-bold text-[#2A171C]">
                    {lang === 'bn' ? 'এখনও কোনো পরিসংখ্যান নেই' : 'No analytics data yet'}
                  </h2>
                  <p className="text-sm text-[#6B4E56] max-w-md mx-auto">
                    {lang === 'bn'
                      ? 'প্রকৃত ভিজিটর ও গল্প জমা পড়ার সাথে সাথেই সাপ্তাহিক চার্ট ও দেশের তালিকা এখানে স্বয়ংক্রিয়ভাবে তৈরি হবে।'
                      : 'Weekly charts, country breakdowns, and referral rankings will populate automatically from real submissions and visits.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Weekly Submissions Bar Chart */}
                    <div className="lg:col-span-7 admin-stagger-1 admin-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
                      <div>
                        <h2 className="text-base font-bold text-[#2A171C]">
                          {lang === 'bn' ? 'সাপ্তাহিক গল্পের সংখ্যা' : 'Submissions per week'}
                        </h2>
                        <p className="text-xs text-[#6B4E56]">
                          {lang === 'bn' ? 'গত ৮ সপ্তাহের প্রকৃত ডেটা' : 'Real submissions over the last 8 weeks'}
                        </p>
                      </div>
                      <div className="h-[260px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={weeklyData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                            <defs>
                              <linearGradient id="wineBarGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#8E1F45" />
                                <stop offset="100%" stopColor="#C25B77" />
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(42,23,28,0.1)" vertical={false} />
                            <XAxis
                              dataKey="name"
                              tick={{ fill: '#5C3D46', fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              allowDecimals={false}
                              tick={{ fill: '#5C3D46', fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'rgba(255,255,255,0.96)',
                                borderRadius: 14,
                                border: '1px solid #E5CFD5',
                                fontSize: 12,
                              }}
                            />
                            <Bar dataKey="count" fill="url(#wineBarGrad)" radius={[8, 8, 2, 2]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Donut by Country or Status */}
                    <div className="lg:col-span-5 admin-stagger-2 admin-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-[#2A171C]">
                          {donutMode === 'country'
                            ? lang === 'bn'
                              ? 'দেশ অনুযায়ী বিভাজন'
                              : 'By country'
                            : lang === 'bn'
                            ? 'স্ট্যাটাস অনুযায়ী বিভাজন'
                            : 'By status'}
                        </h2>
                        <div className="inline-flex p-0.5 rounded-xl bg-[#2A171C]/8">
                          <button
                            type="button"
                            onClick={() => setDonutMode('status')}
                            className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors ${
                              donutMode === 'status' ? 'bg-white text-[#8E1F45] shadow-xs' : 'text-[#5C3D46]'
                            }`}
                          >
                            {lang === 'bn' ? 'স্ট্যাটাস' : 'Status'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDonutMode('country')}
                            className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors ${
                              donutMode === 'country' ? 'bg-white text-[#8E1F45] shadow-xs' : 'text-[#5C3D46]'
                            }`}
                          >
                            {lang === 'bn' ? 'দেশ' : 'Country'}
                          </button>
                        </div>
                      </div>

                      {donutData.length === 0 ? (
                        <div className="h-[220px] flex items-center justify-center text-xs text-[#6B4E56]">
                          {lang === 'bn' ? 'পর্যাপ্ত ডেটা নেই।' : 'Not enough data yet.'}
                        </div>
                      ) : (
                        <>
                          <div className="h-[190px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={donutData}
                                  dataKey="value"
                                  nameKey="name"
                                  innerRadius={52}
                                  outerRadius={78}
                                  paddingAngle={3}
                                >
                                  {donutData.map((_, i) => (
                                    <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                                  ))}
                                </Pie>
                                <Tooltip />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                            {donutData.map((entry, idx) => (
                              <div key={entry.name} className="flex items-center justify-between gap-2 min-w-0">
                                <span className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                                  />
                                  <span className="text-[#4A333A] truncate">{entry.name}</span>
                                </span>
                                <span className="font-bold text-[#2A171C] tabular-nums">
                                  {formatNumber(entry.value, lang)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Ranked Lists + Registered Users */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="admin-stagger-3 admin-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
                      <h3 className="text-base font-bold text-[#2A171C]">
                        {lang === 'bn' ? 'শীর্ষ দেশসমূহ' : 'Top countries'}
                      </h3>
                      {countryBreakdown.length === 0 ? (
                        <p className="text-xs text-[#6B4E56]">{lang === 'bn' ? 'ডেটা নেই' : 'No data yet'}</p>
                      ) : (
                        <div className="space-y-3">
                          {countryBreakdown.map((c, idx) => {
                            const maxVal = countryBreakdown[0]?.value || 1;
                            const widthPct = Math.max(8, Math.round((c.value / maxVal) * 100));
                            return (
                              <div key={c.name} className="space-y-1">
                                <div className="flex items-center justify-between text-xs font-semibold">
                                  <span className="text-[#2A171C]">
                                    {formatNumber(idx + 1, lang)}. {c.name}
                                  </span>
                                  <span className="text-[#8E1F45] tabular-nums">
                                    {formatNumber(c.value, lang)}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-[#2A171C]/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${widthPct}%`,
                                      background: 'linear-gradient(90deg, #8E1F45 0%, #C25B77 100%)',
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="admin-stagger-4 admin-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
                      <h3 className="text-base font-bold text-[#2A171C]">
                        {lang === 'bn' ? 'ট্র্যাফিক উৎস' : 'Referral sources'}
                      </h3>
                      {referrerRanking.length === 0 ? (
                        <p className="text-xs text-[#6B4E56]">{lang === 'bn' ? 'ডেটা নেই' : 'No visits logged yet'}</p>
                      ) : (
                        <div className="space-y-3">
                          {referrerRanking.map((r, idx) => {
                            const maxVal = referrerRanking[0]?.value || 1;
                            const widthPct = Math.max(8, Math.round((r.value / maxVal) * 100));
                            return (
                              <div key={r.name} className="space-y-1">
                                <div className="flex items-center justify-between text-xs font-semibold">
                                  <span className="text-[#2A171C] truncate">
                                    {formatNumber(idx + 1, lang)}. {r.name}
                                  </span>
                                  <span className="text-[#8E1F45] tabular-nums">
                                    {formatNumber(r.value, lang)}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-[#2A171C]/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${widthPct}%`,
                                      background: 'linear-gradient(90deg, #6D1634 0%, #D98C4A 100%)',
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Audience Tracking Table */}
                  <div className="admin-glass-card rounded-3xl p-5 sm:p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[#2A171C]">
                          {lang === 'bn' ? 'অডিয়েন্স ট্র্যাকিং' : 'Audience Tracking'}
                        </h3>
                        <p className="text-xs text-[#6B4E56]">
                          {lang === 'bn'
                            ? 'কোন দেশ থেকে কতগুলো ভিডিও দেখেছে ও গল্প পাঠিয়েছে কিনা'
                            : 'Country, device, videos watched, and story submission status'}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-[#8E1F45] tabular-nums">
                        {formatNumber(visitors.length, lang)} {lang === 'bn' ? 'সেশন' : 'sessions'}
                      </span>
                    </div>

                    {visitors.length === 0 ? (
                      <p className="text-xs text-[#6B4E56]">
                        {lang === 'bn' ? 'এখনও কোনো ভিজিটর রেকর্ড নেই।' : 'No visitor sessions logged yet.'}
                      </p>
                    ) : (
                      <div className="overflow-x-auto -mx-2 px-2">
                        <table className="w-full text-left text-xs min-w-[540px]">
                          <thead>
                            <tr className="border-b border-[#2A171C]/12 text-[#6B4E56] font-bold">
                              <th className="py-2 pr-3">{lang === 'bn' ? 'দেশ' : 'Country'}</th>
                              <th className="py-2 pr-3">{lang === 'bn' ? 'ডিভাইস' : 'Device'}</th>
                              <th className="py-2 pr-3">{lang === 'bn' ? 'ভিডিও দেখেছে' : 'Watched'}</th>
                              <th className="py-2 pr-3">{lang === 'bn' ? 'গল্প পাঠিয়েছে?' : 'Story Sent?'}</th>
                              <th className="py-2 pr-3">{lang === 'bn' ? 'ভাষা' : 'Lang'}</th>
                              <th className="py-2">{lang === 'bn' ? 'তারিখ' : 'Date'}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#2A171C]/8">
                            {visitors.slice(0, 40).map((vis) => (
                              <tr key={vis.id} className="text-[#2A171C]">
                                <td className="py-2.5 pr-3 font-semibold">{vis.country}</td>
                                <td className="py-2.5 pr-3 text-[#5C3D46]">{vis.device}</td>
                                <td className="py-2.5 pr-3 font-bold tabular-nums text-[#8E1F45]">
                                  {formatNumber(vis.videosWatchedCount || 0, lang)}
                                </td>
                                <td className="py-2.5 pr-3">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      vis.submittedStory
                                        ? 'bg-[#ECFDF5] text-[#065F46]'
                                        : 'bg-[#2A171C]/8 text-[#6B4E56]'
                                    }`}
                                  >
                                    {vis.submittedStory
                                      ? lang === 'bn'
                                        ? 'হ্যাঁ'
                                        : 'Yes'
                                      : lang === 'bn'
                                      ? 'না'
                                      : 'No'}
                                  </span>
                                </td>
                                <td className="py-2.5 pr-3 uppercase text-[11px] font-semibold">
                                  {vis.lang}
                                </td>
                                <td className="py-2.5 text-[#6B4E56] whitespace-nowrap">
                                  {vis.dateKey || formatDate(vis.createdAt, lang)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Signed-in Google Accounts Directory */}
                  <div className="admin-glass-card rounded-3xl p-5 sm:p-6 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#8E1F45]" />
                        <h3 className="text-base font-bold text-[#2A171C]">
                          {lang === 'bn'
                            ? `মোট অ্যাকাউন্টস (${formatNumber(users.length, lang)})`
                            : `Google Accounts (${users.length})`}
                        </h3>
                      </div>
                      <span className="text-[11px] font-semibold text-[#6B4E56]">
                        {lang === 'bn'
                          ? 'যারা Google দিয়ে লগইন করেছেন'
                          : 'Registered via Google Sign-In'}
                      </span>
                    </div>
                    {users.length === 0 ? (
                      <p className="text-xs text-[#6B4E56]">
                        {lang === 'bn' ? 'এখনও কোনো সাইন-ইন করা ব্যবহারকারী নেই।' : 'No signed-in users yet.'}
                      </p>
                    ) : (
                      <div className="divide-y divide-[#2A171C]/10">
                        {users.map((u) => (
                          <div
                            key={u.uid}
                            className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {u.photoURL ? (
                                <img
                                  src={u.photoURL}
                                  alt={u.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-8 h-8 rounded-full object-cover border border-[#D8C5CA] shrink-0"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-[#8E1F45]/12 text-[#8E1F45] font-bold flex items-center justify-center shrink-0">
                                  {(u.displayName || 'U')[0].toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-bold text-[#2A171C] truncate">{u.displayName}</p>
                                <p className="text-[#6B4E56] truncate">{u.email}</p>
                              </div>
                            </div>
                            <div className="text-right text-[#5C3D46] tabular-nums shrink-0">
                              <p className="font-semibold">
                                {u.country} · {formatNumber(u.storyCount, lang)}{' '}
                                {lang === 'bn' ? 'গল্প' : 'stories'}
                              </p>
                              {u.lastLoginAt && (
                                <p className="text-[10px] text-[#6B4E56]">
                                  {formatDate(u.lastLoginAt, lang)}
                                </p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* 5. SOCIAL LINKS (6 platforms + Eye toggle under every card) */}
          {displayedTab === 'social' && (
            <div className="space-y-4">
              <div className="admin-stagger-1 admin-glass-card rounded-3xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex p-1 rounded-xl bg-[#2A171C]/8">
                  <button
                    type="button"
                    onClick={() => setSocialLangTab('bn')}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors ${
                      socialLangTab === 'bn' ? 'bg-white text-[#8E1F45] shadow-xs' : 'text-[#5C3D46]'
                    }`}
                  >
                    বাংলা (BN)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSocialLangTab('en')}
                    className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors ${
                      socialLangTab === 'en' ? 'bg-white text-[#8E1F45] shadow-xs' : 'text-[#5C3D46]'
                    }`}
                  >
                    English (EN)
                  </button>
                </div>

                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => void persistSettings()}
                  className="min-h-[42px] px-4 py-2 rounded-xl admin-wine-hero text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingSettings ? (lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : lang === 'bn' ? 'সব লিংক সংরক্ষণ করুন' : 'Save social links'}</span>
                </button>
              </div>

              <div className="admin-stagger-2 grid grid-cols-1 lg:grid-cols-2 gap-4">
                {SOCIAL_META.map((meta) => {
                  const Icon = meta.icon;
                  const links = socialDraft[socialLangTab][meta.key] || [];
                  const isVisible = visibilityDraft[meta.visKey] !== false;
                  const draft = newLinkDrafts[meta.key];

                  return (
                    <section
                      key={meta.key}
                      className="admin-glass-card rounded-3xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className={`w-10 h-10 rounded-xl ${meta.iconBg} flex items-center justify-center shrink-0`}>
                              <Icon className="w-5 h-5" />
                            </span>
                            <div>
                              <h3 className="text-base font-bold text-[#2A171C]">
                                {lang === 'bn' ? meta.labelBn : meta.labelEn}
                              </h3>
                              <p className="text-[11px] text-[#6B4E56] tabular-nums">
                                {formatNumber(links.length, lang)} {lang === 'bn' ? 'টি লিংক' : 'links'}
                                {!isVisible && (
                                  <span className="ml-1.5 text-[#991B1B] font-bold">
                                    · {lang === 'bn' ? 'হাইড করা' : 'Hidden'}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={savingSettings}
                            onClick={() => {
                              const nextVis = { ...visibilityDraft, [meta.visKey]: !isVisible };
                              setVisibilityDraft(nextVis);
                              void persistSettings({ visibility: nextVis });
                            }}
                            title={isVisible ? (lang === 'bn' ? 'লুকান' : 'Hide') : lang === 'bn' ? 'দেখান' : 'Show'}
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${
                              isVisible
                                ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                                : 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]'
                            }`}
                          >
                            {isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                          </button>
                        </div>

                        {/* Existing links */}
                        <div className="space-y-2">
                          {links.length === 0 ? (
                            <p className="text-xs text-[#6B4E56] py-2">
                              {lang === 'bn'
                                ? 'কোনো লিংক নেই (পাবলিক পেজে কার্ড দেখাবে না)।'
                                : 'No links yet (hidden on public page until added).'}
                            </p>
                          ) : (
                            <AnimatePresence initial={false}>
                            {links.map((item, idx) => {
                              const isEditing =
                                editingLinkKey?.platform === meta.key &&
                                editingLinkKey.id === item.id;
                              if (isEditing && editingLinkKey) {
                                return (
                                  <motion.div
                                    key={item.id}
                                    layout
                                    initial={{ opacity: 0, scale: 0.96 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.92, height: 0, overflow: 'hidden' }}
                                    transition={{ duration: 0.2 }}
                                    className="p-3 bg-white/90 rounded-2xl border border-[#8E1F45]/30 space-y-2"
                                  >
                                    <input
                                      type="text"
                                      value={editingLinkKey.name}
                                      onChange={(e) =>
                                        setEditingLinkKey({ ...editingLinkKey, name: e.target.value })
                                      }
                                      className="w-full min-h-[36px] px-3 py-1.5 rounded-lg border border-[#D8C5CA] text-xs"
                                    />
                                    <input
                                      type="url"
                                      value={editingLinkKey.url}
                                      onChange={(e) =>
                                        setEditingLinkKey({ ...editingLinkKey, url: e.target.value })
                                      }
                                      className="w-full min-h-[36px] px-3 py-1.5 rounded-lg border border-[#D8C5CA] text-xs"
                                    />
                                    <div className="flex gap-2">
                                      <button
                                        type="button"
                                        onClick={handleSaveEditedSocialLink}
                                        className="px-3 py-1 rounded-lg bg-[#8E1F45] text-white text-xs font-bold active:scale-95 transition-transform"
                                      >
                                        {lang === 'bn' ? 'রাখুন' : 'Done'}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingLinkKey(null)}
                                        className="px-3 py-1 rounded-lg bg-[#F1F5F9] text-[#334155] text-xs font-semibold active:scale-95 transition-transform"
                                      >
                                        {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                                      </button>
                                    </div>
                                  </motion.div>
                                );
                              }

                              return (
                                <motion.div
                                  key={item.id}
                                  layout
                                  initial={{ opacity: 0, y: 6 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, scale: 0.92, height: 0, overflow: 'hidden' }}
                                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                  className="p-3 bg-white/75 rounded-2xl border border-[#E6D5DA] flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-[#2A171C] truncate">
                                      {item.name}
                                    </p>
                                    <p className="text-[11px] text-[#6B4E56] truncate">{item.url}</p>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() => handleMoveSocialLink(meta.key, idx, -1)}
                                      className="p-1.5 rounded-lg hover:bg-white disabled:opacity-30"
                                      aria-label="Move up"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === links.length - 1}
                                      onClick={() => handleMoveSocialLink(meta.key, idx, 1)}
                                      className="p-1.5 rounded-lg hover:bg-white disabled:opacity-30"
                                      aria-label="Move down"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingLinkKey({
                                          platform: meta.key,
                                          id: item.id,
                                          name: item.name,
                                          url: item.url,
                                        })
                                      }
                                      className="p-1.5 rounded-lg hover:bg-white"
                                      aria-label="Edit link"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    {confirmDeleteLinkKey === `${meta.key}:${item.id}` ? (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteSocialLink(meta.key, item.id)}
                                          className="px-2 py-1 rounded-lg bg-[#991B1B] text-white text-[10px] font-bold active:scale-95 transition-transform"
                                        >
                                          {lang === 'bn' ? 'মুছুন' : 'Delete'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteLinkKey(null)}
                                          className="px-1.5 py-1 rounded-lg bg-white border border-[#D8C5CA] text-[#4A333A] text-[10px] font-semibold active:scale-95 transition-transform"
                                        >
                                          {lang === 'bn' ? 'না' : 'No'}
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteLinkKey(`${meta.key}:${item.id}`)}
                                        className="p-1.5 rounded-lg text-[#991B1B] hover:bg-[#FEF2F2] active:scale-95 transition-transform"
                                        aria-label="Delete link"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </motion.div>
                              );
                            })}
                            </AnimatePresence>
                          )}
                        </div>

                        {/* Add link form */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <input
                            type="text"
                            maxLength={80}
                            value={draft.name}
                            onChange={(e) =>
                              setNewLinkDrafts((prev) => ({
                                ...prev,
                                [meta.key]: { ...prev[meta.key], name: e.target.value },
                              }))
                            }
                            placeholder={lang === 'bn' ? 'চ্যানেল/পেজের নাম' : 'Channel / page name'}
                            className="sm:col-span-4 min-h-[40px] px-3 py-1.5 rounded-xl bg-white/85 border border-[#D8C5CA] text-xs"
                          />
                          <input
                            type="url"
                            maxLength={500}
                            value={draft.url}
                            onChange={(e) =>
                              setNewLinkDrafts((prev) => ({
                                ...prev,
                                [meta.key]: { ...prev[meta.key], url: e.target.value },
                              }))
                            }
                            placeholder={meta.placeholder}
                            className="sm:col-span-6 min-h-[40px] px-3 py-1.5 rounded-xl bg-white/85 border border-[#D8C5CA] text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddSocialLink(meta.key)}
                            className="sm:col-span-2 min-h-[40px] px-3 py-1.5 rounded-xl bg-[#2A171C] text-white text-xs font-bold hover:bg-[#8E1F45] transition-colors inline-flex items-center justify-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{lang === 'bn' ? 'যোগ' : 'Add'}</span>
                          </button>
                        </div>
                      </div>

                      {/* Eye Toggle Under Every Social Card */}
                      <div className="pt-3 border-t border-[#2A171C]/10 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#5C3D46]">
                          {isVisible
                            ? lang === 'bn'
                              ? 'ভিজিটরদের জন্য দৃশ্যমান'
                              : 'Visible to visitors'
                            : lang === 'bn'
                            ? 'লুকানো আছে'
                            : 'Hidden from visitors'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setVisibilityDraft((prev) => ({
                              ...prev,
                              [meta.visKey]: !isVisible,
                            }))
                          }
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors ${
                            isVisible
                              ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                              : 'bg-white/80 text-[#6B4E56] border-[#D8C5CA]'
                          }`}
                        >
                          {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          <span>{isVisible ? (lang === 'bn' ? 'দেখাচ্ছে' : 'Shown') : lang === 'bn' ? 'লুকানো' : 'Hidden'}</span>
                        </button>
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. VISIBILITY */}
          {displayedTab === 'visibility' && (
            <div className="space-y-5">
              <div className="admin-stagger-1 admin-glass-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#2A171C]">
                    {lang === 'bn' ? 'দৃশ্যমানতা নিয়ন্ত্রণ' : 'Visibility controls'}
                  </h2>
                  <p className="text-xs text-[#6B4E56]">
                    {lang === 'bn'
                      ? 'বন্ধ করলে ভিজিটররা সংশ্লিষ্ট সেকশন বা সোশ্যাল কার্ড দেখতে পাবে না।'
                      : 'Toggle any home section or social card off to hide it from visitors.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => void persistSettings()}
                  className="min-h-[42px] px-4 py-2 rounded-xl admin-wine-hero text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingSettings ? (lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : lang === 'bn' ? 'সংরক্ষণ করুন' : 'Save changes'}</span>
                </button>
              </div>

              <section className="admin-stagger-2 admin-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
                <h3 className="text-sm font-bold text-[#8E1F45]">
                  {lang === 'bn' ? 'হোম পেজের সেকশনসমূহ' : 'Home page sections'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {[
                    {
                      key: 'homeHero' as const,
                      label: lang === 'bn' ? 'হিরো পরিচিতি' : 'Hero section',
                      desc: lang === 'bn' ? 'মূল শিরোনাম ও গল্প লেখার বাটন' : 'Intro headline & CTA',
                    },
                    {
                      key: 'homeCounter' as const,
                      label: lang === 'bn' ? 'গল্পের কাউন্টার' : 'Story counter',
                      desc: lang === 'bn' ? 'মোট জমা দেওয়া গল্পের সংখ্যা' : 'Live total story counter',
                    },
                    {
                      key: 'homeFeatured' as const,
                      label: lang === 'bn' ? 'ফিচার্ড ভিডিও' : 'Featured videos',
                      desc: lang === 'bn' ? 'হোমে প্রকাশিত পর্বসমূহ' : 'Published episodes grid',
                    },
                  ].map((item) => {
                    const on = visibilityDraft[item.key] !== false;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setVisibilityDraft((prev) => ({ ...prev, [item.key]: !on }))
                        }
                        className="p-4 rounded-2xl bg-white/80 border border-[#E2D0D5] flex items-center justify-between gap-3 text-left hover:bg-white transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#2A171C]">{item.label}</p>
                          <p className="text-[11px] text-[#6B4E56]">{item.desc}</p>
                        </div>
                        <span
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                            on
                              ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                              : 'bg-[#F1F5F9] text-[#64748B] border-[#CBD5E1]'
                          }`}
                        >
                          {on ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="admin-stagger-3 admin-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
                <h3 className="text-sm font-bold text-[#8E1F45]">
                  {lang === 'bn' ? 'সোশ্যাল মিডিয়া কার্ডসমূহ' : 'Social media cards'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {SOCIAL_META.map((meta) => {
                    const Icon = meta.icon;
                    const on = visibilityDraft[meta.visKey] !== false;
                    return (
                      <button
                        key={meta.key}
                        type="button"
                        disabled={savingSettings}
                        onClick={() => {
                          const nextVis = { ...visibilityDraft, [meta.visKey]: !on };
                          setVisibilityDraft(nextVis);
                          void persistSettings({ visibility: nextVis });
                        }}
                        className="p-4 rounded-2xl bg-white/80 border border-[#E2D0D5] flex items-center justify-between gap-3 text-left hover:bg-white transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className={`w-9 h-9 rounded-xl ${meta.iconBg} flex items-center justify-center shrink-0`}>
                            <Icon className="w-4 h-4" />
                          </span>
                          <span className="text-sm font-bold text-[#2A171C] truncate">
                            {lang === 'bn' ? meta.labelBn : meta.labelEn}
                          </span>
                        </div>
                        <span
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                            on
                              ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                              : 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]'
                          }`}
                        >
                          {on ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* 7. COMMENTS */}
          {displayedTab === 'comments' && (
            <div className="space-y-4">
              <div className="admin-stagger-1 admin-glass-card rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#2A171C]/8 gap-1">
                  {(['all', 'pending', 'approved', 'hidden'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setCommentFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        commentFilter === f ? 'bg-white text-[#8E1F45] shadow-xs' : 'text-[#5C3D46]'
                      }`}
                    >
                      {f === 'all'
                        ? lang === 'bn'
                          ? 'সব'
                          : 'All'
                        : f === 'pending'
                        ? lang === 'bn'
                          ? 'অপেক্ষমাণ'
                          : 'Pending'
                        : f === 'approved'
                        ? lang === 'bn'
                          ? 'অনুমোদিত'
                          : 'Approved'
                        : lang === 'bn'
                        ? 'লুকানো'
                        : 'Hidden'}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-semibold text-[#6B4E56] tabular-nums">
                  {formatNumber(filteredComments.length, lang)} {lang === 'bn' ? 'টি মন্তব্য' : 'comments'}
                </span>
              </div>

              {filteredComments.length === 0 ? (
                <div className="admin-stagger-2 admin-glass-card rounded-3xl p-10 text-center space-y-2">
                  <MessageSquare className="w-8 h-8 text-[#8E1F45]/60 mx-auto" />
                  <p className="text-sm font-bold text-[#2A171C]">
                    {lang === 'bn' ? 'কোনো মন্তব্য নেই' : 'No comments here'}
                  </p>
                </div>
              ) : (
                <div className="admin-stagger-2 space-y-3">
                  <AnimatePresence initial={false}>
                  {filteredComments.map((c) => {
                    const video = videoById.get(c.videoId);
                    const vTitle = video
                      ? lang === 'bn'
                        ? video.titleBn || video.titleEn
                        : video.titleEn || video.titleBn
                      : c.videoId;
                    return (
                      <motion.article
                        key={c.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.92, height: 0, overflow: 'hidden' }}
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="admin-glass-card rounded-3xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                      >
                        <div className="flex-1 space-y-2 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-bold text-[#2A171C]">{c.authorName}</span>
                            <span className="text-[#6B4E56]">· {formatDate(c.createdAt, lang)}</span>
                            <span className="text-[#8E1F45] font-semibold">
                              ·{' '}
                              {c.status === 'pending'
                                ? lang === 'bn'
                                  ? 'অপেক্ষমাণ'
                                  : 'Pending'
                                : c.status === 'approved'
                                ? lang === 'bn'
                                  ? 'প্রকাশিত'
                                  : 'Live'
                                : lang === 'bn'
                                ? 'লুকানো'
                                : 'Hidden'}
                            </span>
                          </div>
                          {video ? (
                            <button
                              type="button"
                              onClick={() => onOpenWatch(video.slug || video.id)}
                              className="text-xs font-semibold text-[#5C3D46] hover:text-[#8E1F45] underline"
                            >
                              {vTitle}
                            </button>
                          ) : (
                            <p className="text-xs text-[#6B4E56]">{vTitle}</p>
                          )}
                          <p className="text-sm text-[#2A171C] leading-relaxed whitespace-pre-wrap">
                            {c.text}
                          </p>

                          {c.adminReply && (
                            <div className="ml-2 pl-3 border-l-2 border-[#8E1F45] bg-[#FDF2F4] rounded-r-xl py-1.5 pr-3 text-xs space-y-0.5">
                              <p className="font-bold text-[#8E1F45]">
                                {lang === 'bn' ? 'আপনার রিপ্লাই:' : 'Your reply:'}
                              </p>
                              <p className="text-[#2A171C] whitespace-pre-wrap">{c.adminReply}</p>
                            </div>
                          )}

                          {replyingCommentId === c.id && (
                            <div className="pt-1 flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={replyDraft}
                                onChange={(e) => setReplyDraft(e.target.value)}
                                placeholder={
                                  lang === 'bn'
                                    ? 'স্টুডিও রিপ্লাই লিখুন...'
                                    : 'Write studio reply...'
                                }
                                className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-white border border-[#D8C5CA] text-xs"
                              />
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  disabled={savingReply}
                                  onClick={() => void handleSaveCommentReply(c.id)}
                                  className="px-3 py-1.5 rounded-xl bg-[#8E1F45] text-white text-xs font-bold inline-flex items-center gap-1 disabled:opacity-60"
                                >
                                  <Send className="w-3 h-3" />
                                  <span>{lang === 'bn' ? 'পাঠান' : 'Send'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReplyingCommentId(null);
                                    setReplyDraft('');
                                  }}
                                  className="px-2.5 py-1.5 rounded-xl bg-white border border-[#D8C5CA] text-xs font-semibold"
                                >
                                  {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingCommentId(c.id);
                              setReplyDraft(c.adminReply || '');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-[#FDF2F4] border border-[#F0C2D0] text-[#8E1F45] text-xs font-bold inline-flex items-center gap-1"
                          >
                            <CornerDownRight className="w-3.5 h-3.5" />
                            <span>{c.adminReply ? (lang === 'bn' ? 'রিপ্লাই এডিট' : 'Edit reply') : lang === 'bn' ? 'রিপ্লাই দিন' : 'Reply'}</span>
                          </button>
                          {c.status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => void handleCommentStatus(c.id, 'approved')}
                              className="px-3 py-1.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs font-bold"
                            >
                              {lang === 'bn' ? 'প্রকাশ করুন' : 'Publish'}
                            </button>
                          )}
                          {c.status !== 'hidden' && (
                            <button
                              type="button"
                              onClick={() => void handleCommentStatus(c.id, 'hidden')}
                              className="px-3 py-1.5 rounded-xl bg-white/85 border border-[#D8C5CA] text-[#4A333A] text-xs font-bold"
                            >
                              {lang === 'bn' ? 'লুকান' : 'Hide'}
                            </button>
                          )}
                          {confirmDeleteCommentId === c.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleDeleteComment(c.id)}
                                className="px-3 py-1.5 rounded-xl bg-[#991B1B] text-white text-xs font-bold active:scale-95 transition-transform"
                              >
                                {lang === 'bn' ? 'মুছে ফেলুন' : 'Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCommentId(null)}
                                className="px-2.5 py-1.5 rounded-xl bg-white/85 border border-[#D8C5CA] text-[#4A333A] text-xs font-semibold active:scale-95 transition-transform"
                              >
                                {lang === 'bn' ? 'না' : 'Cancel'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCommentId(c.id)}
                              className="p-2 rounded-xl bg-white/85 border border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2] active:scale-95 transition-transform"
                              aria-label="Delete comment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </motion.article>
                    );
                  })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}

          {/* 8. SETTINGS */}
          {displayedTab === 'settings' && (
            <div className="space-y-5">
              {/* Contact Settings */}
              <section className="admin-stagger-1 admin-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-[#2A171C]">
                    {lang === 'bn' ? 'যোগাযোগের তথ্য (গোপন রাখা হয়)' : 'Contact settings (kept private)'}
                  </h2>
                  <p className="text-xs text-[#6B4E56]">
                    {lang === 'bn'
                      ? 'এই নম্বর ও ইমেইল পাবলিক কন্টাক্ট পেজে কখনো লেখা হিসেবে দেখানো হয় না, শুধু বাটন লিংক হিসেবে কাজ করে।'
                      : 'These values are never printed on the public Contact page—only linked via wa.me and mailto buttons.'}
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2A171C]">WhatsApp</label>
                    <input
                      type="text"
                      value={whatsappDraft}
                      onChange={(e) => setWhatsappDraft(e.target.value)}
                      placeholder="+8801..."
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white/85 border border-[#D8C5CA] text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2A171C]">
                      {lang === 'bn' ? 'বাংলাদেশ ইমেইল' : 'Bangladesh email'}
                    </label>
                    <input
                      type="email"
                      value={emailBdDraft}
                      onChange={(e) => setEmailBdDraft(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white/85 border border-[#D8C5CA] text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#2A171C]">
                      {lang === 'bn' ? 'আন্তর্জাতিক ইমেইল' : 'International email'}
                    </label>
                    <input
                      type="email"
                      value={emailIntlDraft}
                      onChange={(e) => setEmailIntlDraft(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white/85 border border-[#D8C5CA] text-sm"
                    />
                  </div>
                </div>
              </section>

              {/* Thank-You Messages */}
              <section className="admin-stagger-2 admin-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-bold text-[#2A171C]">
                  {lang === 'bn' ? 'ধন্যবাদ বার্তা' : 'Thank-you messages'}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#2A171C]">বাংলা</label>
                    <textarea
                      rows={4}
                      maxLength={1500}
                      value={thankYouBnDraft}
                      onChange={(e) => setThankYouBnDraft(e.target.value)}
                      className="w-full p-3 rounded-xl bg-white/85 border border-[#D8C5CA] text-sm leading-relaxed"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-[#2A171C]">English</label>
                    <textarea
                      rows={4}
                      maxLength={1500}
                      value={thankYouEnDraft}
                      onChange={(e) => setThankYouEnDraft(e.target.value)}
                      className="w-full p-3 rounded-xl bg-white/85 border border-[#D8C5CA] text-sm leading-relaxed"
                    />
                  </div>
                </div>
              </section>

              {/* Monetag 20-Link Pool */}
              <section className="admin-stagger-3 admin-glass-card rounded-3xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-[#8E1F45]" />
                    <h2 className="text-base font-bold text-[#2A171C]">
                      {lang === 'bn' ? 'Monetag লিংক পুল (২০ স্লট)' : 'Monetag link pool (20 slots)'}
                    </h2>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-[#2A171C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={monetagEnabledDraft}
                      onChange={(e) => setMonetagEnabledDraft(e.target.checked)}
                      className="w-4 h-4 accent-[#8E1F45]"
                    />
                    <span>{lang === 'bn' ? 'সক্রিয়' : 'Enabled'}</span>
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <textarea
                    rows={2}
                    value={bulkMonetagText}
                    onChange={(e) => setBulkMonetagText(e.target.value)}
                    placeholder={lang === 'bn' ? 'একসাথে অনেক লিংক পেস্ট করুন...' : 'Paste multiple URLs separated by spaces or newlines...'}
                    className="flex-1 p-3 rounded-xl bg-white/85 border border-[#D8C5CA] text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleApplyBulkMonetag}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2A171C] text-white text-xs font-bold shrink-0"
                  >
                    {lang === 'bn' ? 'বসিয়ে দিন' : 'Load links'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {monetagSlotsDraft.map((slot, idx) => (
                    <input
                      key={idx}
                      type="url"
                      value={slot}
                      onChange={(e) => {
                        const next = [...monetagSlotsDraft];
                        next[idx] = e.target.value;
                        setMonetagSlotsDraft(next);
                      }}
                      placeholder={`#${idx + 1}`}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/80 border border-[#D8C5CA] text-[11px]"
                    />
                  ))}
                </div>
              </section>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => void persistSettings()}
                  className="min-h-[48px] px-6 py-3 rounded-2xl admin-wine-hero text-white text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {savingSettings
                      ? lang === 'bn'
                        ? 'সংরক্ষণ হচ্ছে...'
                        : 'Saving...'
                      : lang === 'bn'
                      ? 'সব সেটিংস সংরক্ষণ করুন'
                      : 'Save all settings'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Full Story Reader Drawer */}
      {selectedStory && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#1B0D11]/65 backdrop-blur-xs"
          onClick={() => setSelectedStory(null)}
        >
          <div
            className="w-full max-w-2xl h-full bg-[#FAF6F7] shadow-2xl overflow-y-auto p-5 sm:p-7 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E2D0D5]">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-bold text-[#8E1F45] tabular-nums">
                  {formatSerial(selectedStory.serialNumber, lang)} ·{' '}
                  {formatDate(selectedStory.createdAt, lang)}
                </p>
                <h2 className="font-editorial-display text-xl sm:text-2xl font-bold text-[#2A171C]">
                  {selectedStory.title || (lang === 'bn' ? 'শিরোনামহীন গল্প' : 'Untitled story')}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close reader"
                onClick={() => setSelectedStory(null)}
                className="p-2 rounded-xl bg-white border border-[#D8C5CA] text-[#2A171C] shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Identity choice banner */}
            <div
              className={`p-4 rounded-2xl border flex items-start gap-3 ${
                selectedStory.keepIdentityPrivate !== false
                  ? 'bg-[#FDF2F4] border-[#F0C2D0] text-[#8E1F45]'
                  : 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
              }`}
            >
              {selectedStory.keepIdentityPrivate !== false ? (
                <EyeOff className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <Eye className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5 text-sm">
                <p className="font-bold">
                  {selectedStory.keepIdentityPrivate !== false
                    ? lang === 'bn'
                      ? 'লেখকের পরিচয় ভিডিওতে গোপন রাখতে হবে'
                      : 'Keep submitter identity private in the video'
                    : lang === 'bn'
                    ? 'ভিডিওতে লেখকের নাম উল্লেখ করা যাবে'
                    : 'Submitter allowed mentioning their name'}
                </p>
                {selectedStory.identityNote && (
                  <p className="text-xs opacity-90">{selectedStory.identityNote}</p>
                )}
              </div>
            </div>

            {/* Private author contact */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-white border border-[#E2D0D5] space-y-1">
                <p className="text-[#6B4E56] font-semibold">{lang === 'bn' ? 'লেখক' : 'Author'}</p>
                <p className="font-bold text-[#2A171C]">{selectedStory.submitterName}</p>
                <p className="text-[#5C3D46]">{selectedStory.country}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-white border border-[#E2D0D5] space-y-1.5">
                <p className="text-[#6B4E56] font-semibold">{lang === 'bn' ? 'যোগাযোগ (ব্যক্তিগত)' : 'Private contact'}</p>
                <div className="flex flex-wrap gap-2">
                  {selectedStory.whatsapp && (
                    <a
                      href={`https://wa.me/${selectedStory.whatsapp.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#065F46] font-bold"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  {selectedStory.email && (
                    <a
                      href={`mailto:${selectedStory.email}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F1F5F9] text-[#0F172A] font-bold"
                    >
                      <Mail className="w-3 h-3" />
                      <span>Email</span>
                    </a>
                  )}
                  {!selectedStory.whatsapp && !selectedStory.email && (
                    <span className="text-[#6B4E56]">{lang === 'bn' ? 'দেওয়া হয়নি' : 'Not provided'}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Status & AI Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={selectedStory.status}
                onChange={(e) =>
                  void handleStatusChange(selectedStory, e.target.value as StoryStatus)
                }
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#D8C5CA] text-xs font-bold text-[#2A171C]"
              >
                {ALL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {statusLabel(st, lang)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={analyzingId === selectedStory.id}
                onClick={() => void handleAnalyzeStory(selectedStory, fullStoryText)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl admin-wine-hero text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {analyzingId === selectedStory.id
                    ? lang === 'bn'
                      ? 'বিশ্লেষণ হচ্ছে...'
                      : 'Analyzing...'
                    : lang === 'bn'
                    ? 'AI রিভিউ'
                    : 'AI review'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedStory(null);
                  resetVideoForm();
                  switchSection('videos');
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#2A171C] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'নতুন ভিডিও প্রকাশ' : 'Publish video'}</span>
              </button>
            </div>

            {selectedStory.aiSummary && (
              <div className="p-4 rounded-2xl bg-white border border-[#E2D0D5] space-y-1.5 text-xs">
                <p className="font-bold text-[#8E1F45]">
                  AI {lang === 'bn' ? 'সারসংক্ষেপ' : 'Summary'} · {formatNumber(selectedStory.aiRating, lang)}/5
                  {selectedStory.aiGenre ? ` · ${selectedStory.aiGenre}` : ''}
                </p>
                <p className="text-[#4A333A] leading-relaxed">{selectedStory.aiSummary}</p>
              </div>
            )}

            {/* Full story text */}
            <div className="p-5 rounded-2xl bg-white border border-[#E2D0D5] space-y-2">
              <p className="text-xs font-bold text-[#6B4E56]">
                {lang === 'bn' ? 'সম্পূর্ণ গল্প' : 'Full manuscript'} ·{' '}
                {formatNumber(selectedStory.wordCount, lang)}{' '}
                {lang === 'bn' ? 'শব্দ' : 'words'}
              </p>
              {loadingFullText ? (
                <p className="text-sm text-[#6B4E56]">
                  {lang === 'bn' ? 'গল্প লোড হচ্ছে...' : 'Loading full text...'}
                </p>
              ) : (
                <p className="text-sm sm:text-base text-[#2A171C] leading-[1.85] whitespace-pre-wrap">
                  {fullStoryText}
                </p>
              )}
            </div>

            {selectedStory.feedback && (
              <div className="p-4 rounded-2xl bg-white border border-[#E2D0D5] space-y-1 text-xs">
                <p className="font-bold text-[#6B4E56]">
                  {lang === 'bn' ? 'আত্মীয় কথা / নোট' : 'Relation / extra note'}
                </p>
                <p className="text-[#2A171C] whitespace-pre-wrap leading-relaxed">
                  {selectedStory.feedback}
                </p>
              </div>
            )}

            {/* Admin Notes */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#2A171C]">
                {lang === 'bn' ? 'অ্যাডমিন নোট' : 'Admin notes'}
              </label>
              <textarea
                rows={3}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                className="w-full p-3 rounded-2xl bg-white border border-[#D8C5CA] text-sm"
              />
              {selectedStory.deleteRequested && (
                <div className="p-3.5 rounded-2xl bg-[#FEF3C7] border border-[#F59E0B]/60 space-y-2">
                  <p className="text-xs font-bold text-[#92400E]">
                    {lang === 'bn'
                      ? 'লেখক এই গল্পটি মুছে ফেলার অনুরোধ পাঠিয়েছেন'
                      : 'The writer requested deletion of this story'}
                  </p>
                  {selectedStory.deleteReason && (
                    <p className="text-xs text-[#78350F] leading-relaxed">
                      {lang === 'bn' ? 'কারণ: ' : 'Reason: '}
                      {selectedStory.deleteReason}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await clearStoryDeleteRequest(selectedStory.id);
                        setStories((prev) =>
                          prev.map((s) =>
                            s.id === selectedStory.id
                              ? { ...s, deleteRequested: false, deleteReason: '' }
                              : s
                          )
                        );
                        setSelectedStory((prev) =>
                          prev ? { ...prev, deleteRequested: false, deleteReason: '' } : null
                        );
                        showToast(lang === 'bn' ? 'অনুরোধ বাতিল করা হয়েছে' : 'Request dismissed');
                      } catch {
                        showToast(lang === 'bn' ? 'আপডেট ব্যর্থ হয়েছে' : 'Failed', 'err');
                      }
                    }}
                    className="px-3 py-1 rounded-lg bg-white border border-[#F59E0B]/50 text-[#92400E] text-[11px] font-bold"
                  >
                    {lang === 'bn' ? 'অনুরোধ বাতিল করে গল্পটি রাখুন' : 'Dismiss request & keep story'}
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={savingNotes}
                  onClick={() => void handleSaveNotes()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#2A171C] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingNotes ? (lang === 'bn' ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : lang === 'bn' ? 'নোট রাখুন' : 'Save note'}</span>
                </button>

                {confirmDeleteStoryId === selectedStory.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDeleteStory(selectedStory)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#991B1B] text-white text-xs font-bold"
                    >
                      {lang === 'bn' ? 'নিশ্চিত মুছে ফেলুন' : 'Confirm delete'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteStoryId(null)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-white border border-[#D8C5CA] text-xs font-semibold"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteStoryId(selectedStory.id)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-[#FECACA] text-[#991B1B] text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{lang === 'bn' ? 'গল্প মুছুন' : 'Delete story'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Per-Video Real Analytics Modal */}
      {analyticsVideo && (() => {
        const vStats = videoStatsMap.get(analyticsVideo.id) || { views: 0, maxSeconds: 0 };
        const maxMinutes = (vStats.maxSeconds / 60).toFixed(1);
        const videoComments = comments.filter((c) => c.videoId === analyticsVideo.id);
        const displayTitle =
          lang === 'bn'
            ? analyticsVideo.titleBn || analyticsVideo.titleEn
            : analyticsVideo.titleEn || analyticsVideo.titleBn;
        return (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
            <div className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto rounded-3xl bg-[#FCF9FA] border border-[#E5CFD5] shadow-2xl p-5 sm:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#8E1F45] uppercase tracking-wider">
                    {lang === 'bn' ? 'ভিডিও এনালিটিক্স' : 'Video Analytics'}
                  </p>
                  <h2 className="font-editorial-display text-xl font-bold text-[#2A171C] truncate">
                    {displayTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAnalyticsVideo(null);
                    setReplyingCommentId(null);
                  }}
                  aria-label="Close analytics"
                  className="p-2 rounded-xl bg-white border border-[#D8C5CA] text-[#2A171C] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-white border border-[#E5CFD5] p-3.5 text-center space-y-1">
                  <Eye className="w-4 h-4 text-[#8E1F45] mx-auto" />
                  <p className="text-xl font-bold text-[#2A171C] tabular-nums">
                    {formatNumber(vStats.views, lang)}
                  </p>
                  <p className="text-[11px] text-[#6B4E56] font-semibold">
                    {lang === 'bn' ? 'মোট ভিউ' : 'Total Views'}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#E5CFD5] p-3.5 text-center space-y-1">
                  <Clock className="w-4 h-4 text-[#8E1F45] mx-auto" />
                  <p className="text-xl font-bold text-[#2A171C] tabular-nums">
                    {maxMinutes} {lang === 'bn' ? 'মিনিট' : 'min'}
                  </p>
                  <p className="text-[11px] text-[#6B4E56] font-semibold">
                    {lang === 'bn' ? 'সর্বোচ্চ দেখা সময়' : 'Max Watch Time'}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#E5CFD5] p-3.5 text-center space-y-1">
                  <Heart className="w-4 h-4 text-[#8E1F45] mx-auto" />
                  <p className="text-xl font-bold text-[#2A171C] tabular-nums">
                    {formatNumber(analyticsVideo.likeCount || 0, lang)}
                  </p>
                  <p className="text-[11px] text-[#6B4E56] font-semibold">
                    {lang === 'bn' ? 'মোট লাইক' : 'Total Likes'}
                  </p>
                </div>
              </div>

              {/* Liked Users */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-[#2A171C]">
                  {lang === 'bn'
                    ? `যারা লাইক দিয়েছেন (${formatNumber(analyticsLikers.length, lang)})`
                    : `Liked by (${analyticsLikers.length})`}
                </h3>
                {loadingAnalyticsLikers ? (
                  <p className="text-xs text-[#6B4E56]">
                    {lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading...'}
                  </p>
                ) : analyticsLikers.length === 0 ? (
                  <p className="text-xs text-[#6B4E56]">
                    {lang === 'bn' ? 'এখনও কেউ লাইক দেননি।' : 'No likes yet.'}
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {analyticsLikers.map((liker) => {
                      const prof = userByUid.get(liker.uid);
                      return (
                        <div
                          key={liker.uid}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#E5CFD5] text-xs"
                        >
                          {prof?.photoURL ? (
                            <img
                              src={prof.photoURL}
                              alt={prof.displayName}
                              referrerPolicy="no-referrer"
                              className="w-5 h-5 rounded-full object-cover"
                            />
                          ) : (
                            <Heart className="w-3.5 h-3.5 text-[#8E1F45] fill-[#8E1F45]" />
                          )}
                          <span className="font-semibold text-[#2A171C]">
                            {prof?.displayName || prof?.email?.split('@')[0] || 'Viewer'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Video Comments + Inline Admin Reply */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#2A171C]">
                  {lang === 'bn'
                    ? `মন্তব্য ও রিপ্লাই (${formatNumber(videoComments.length, lang)})`
                    : `Comments & Replies (${videoComments.length})`}
                </h3>
                {videoComments.length === 0 ? (
                  <p className="text-xs text-[#6B4E56]">
                    {lang === 'bn' ? 'এই ভিডিওতে এখনও কোনো মন্তব্য নেই।' : 'No comments on this video yet.'}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {videoComments.map((c) => (
                      <div
                        key={c.id}
                        className="p-3.5 rounded-2xl bg-white border border-[#E5CFD5] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[#2A171C]">{c.authorName}</span>
                          <span className="text-[#6B4E56]">{formatDate(c.createdAt, lang)}</span>
                        </div>
                        <p className="text-xs sm:text-sm text-[#2A171C] whitespace-pre-wrap">
                          {c.text}
                        </p>

                        {c.adminReply && (
                          <div className="ml-2 pl-3 border-l-2 border-[#8E1F45] bg-[#FDF2F4] rounded-r-xl py-1 pr-2 text-xs">
                            <span className="font-bold text-[#8E1F45]">
                              {lang === 'bn' ? 'আপনার রিপ্লাই: ' : 'Your reply: '}
                            </span>
                            <span className="text-[#2A171C]">{c.adminReply}</span>
                          </div>
                        )}

                        {replyingCommentId === c.id ? (
                          <div className="flex flex-col sm:flex-row gap-2 pt-1">
                            <input
                              type="text"
                              value={replyDraft}
                              onChange={(e) => setReplyDraft(e.target.value)}
                              placeholder={
                                lang === 'bn' ? 'রিপ্লাই লিখুন...' : 'Write reply...'
                              }
                              className="flex-1 min-h-[36px] px-3 py-1 rounded-xl bg-white border border-[#D8C5CA] text-xs"
                            />
                            <button
                              type="button"
                              disabled={savingReply}
                              onClick={() => void handleSaveCommentReply(c.id)}
                              className="px-3 py-1.5 rounded-xl bg-[#8E1F45] text-white text-xs font-bold"
                            >
                              {lang === 'bn' ? 'পাঠান' : 'Send'}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingCommentId(c.id);
                              setReplyDraft(c.adminReply || '');
                            }}
                            className="text-[11px] font-bold text-[#8E1F45] hover:underline inline-flex items-center gap-1"
                          >
                            <CornerDownRight className="w-3 h-3" />
                            <span>
                              {c.adminReply
                                ? lang === 'bn'
                                  ? 'রিপ্লাই এডিট করুন'
                                  : 'Edit reply'
                                : lang === 'bn'
                                ? 'রিপ্লাই দিন'
                                : 'Reply'}
                            </span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
