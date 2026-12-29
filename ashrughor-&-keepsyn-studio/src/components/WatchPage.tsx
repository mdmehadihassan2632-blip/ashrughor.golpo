import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Heart,
  MessageSquare,
  Send,
  Share2,
  Youtube,
  X,
} from 'lucide-react';
import { COPY, formatDate, formatNumber } from '../constants/i18n';
import { getYouTubeEmbedUrl } from '../lib/youtube';
import { buildShareUrl, copyTextSafely } from '../lib/shareUrl';
import {
  fetchApprovedComments,
  fetchUserVideoLibraryItem,
  fetchVideoBySlug,
  hasUserLikedVideo,
  recordVideoViewStart,
  setUserVideoLibraryFlag,
  submitVideoComment,
  toggleVideoLike,
  updateVideoViewDuration,
} from '../services/db';
import type { Language, PublishedVideo, VideoComment } from '../types';

interface WatchPageProps {
  slug: string;
  lang: Language;
  user: User | null;
  country?: string;
  onSignIn: () => Promise<void>;
  onBackHome: () => void;
}

export const WatchPage: React.FC<WatchPageProps> = ({
  slug,
  lang,
  user,
  country,
  onSignIn,
  onBackHome,
}) => {
  const t = COPY[lang];

  const [video, setVideo] = useState<PublishedVideo | null>(null);
  const [loading, setLoading] = useState(true);
  const [videoLang, setVideoLang] = useState<Language>(lang);

  const [liked, setLiked] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [likeCount, setLikeCount] = useState(0);

  const [saved, setSaved] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);

  const [offlineSaved, setOfflineSaved] = useState(false);
  const [offlineBusy, setOfflineBusy] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);

  const [shareCopied, setShareCopied] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<VideoComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentDone, setCommentDone] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const commentInputRef = useRef<HTMLTextAreaElement>(null);
  const trackedVideoIdRef = useRef<string | null>(null);
  const viewIdRef = useRef<string | null>(null);
  const watchStartRef = useRef<number>(Date.now());
  const progressTimerRef = useRef<number | null>(null);

  const showToast = (text: string, isError = false) => {
    setActionToast({ text, isError });
    window.setTimeout(() => {
      setActionToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  // Sync default selected video language to site auto-detected/chosen language
  useEffect(() => {
    if (!video) {
      setVideoLang(lang);
      return;
    }
    const hasEn = Boolean(video.youtubeIdEn && video.youtubeIdEn.length === 11);
    if (lang === 'en' && hasEn) {
      setVideoLang('en');
    } else {
      setVideoLang('bn');
    }
  }, [lang, video?.id, video?.youtubeIdEn]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setAuthNotice(null);
    void fetchVideoBySlug(slug)
      .then((found) => {
        if (!active) return;
        setVideo(found);
        setLikeCount(found?.likeCount ?? 0);
        if (found) {
          const title =
            lang === 'bn' ? found.titleBn || found.titleEn : found.titleEn || found.titleBn;
          document.title = `${title} — ${t.brandName}`;
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, lang, t.brandName]);

  useEffect(() => {
    if (!video) {
      setComments([]);
      return;
    }
    let active = true;
    setLoadingComments(true);
    void fetchApprovedComments(video.id)
      .then((list) => {
        if (active) setComments(list);
      })
      .finally(() => {
        if (active) setLoadingComments(false);
      });
    return () => {
      active = false;
    };
  }, [video]);

  useEffect(() => {
    if (!video || !user) {
      setLiked(false);
      setSaved(false);
      setOfflineSaved(false);
      return;
    }
    let active = true;
    void Promise.all([
      hasUserLikedVideo(video.id, user.uid),
      fetchUserVideoLibraryItem(user.uid, video.id),
    ]).then(([isLiked, lib]) => {
      if (!active) return;
      setLiked(isLiked);
      setSaved(Boolean(lib?.saved));
      setOfflineSaved(Boolean(lib?.offlineSaved));
    });
    return () => {
      active = false;
    };
  }, [video, user]);

  // Clear download animation timer on unmount
  useEffect(() => {
    return () => {
      if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
    };
  }, []);

  // Real view & watch duration tracking (once per video load)
  useEffect(() => {
    if (!video) return;
    if (trackedVideoIdRef.current === video.id) return;
    trackedVideoIdRef.current = video.id;
    watchStartRef.current = Date.now();
    let active = true;

    void recordVideoViewStart(video.id, country || 'Unknown', user).then((vid) => {
      if (active) viewIdRef.current = vid;
    });

    const flushWatchSeconds = () => {
      const id = viewIdRef.current;
      if (!id) return;
      const elapsedSec = Math.round((Date.now() - watchStartRef.current) / 1000);
      if (elapsedSec > 0) {
        void updateVideoViewDuration(id, elapsedSec);
      }
    };

    const interval = window.setInterval(flushWatchSeconds, 25000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushWatchSeconds();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushWatchSeconds);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushWatchSeconds);
      flushWatchSeconds();
    };
  }, [video?.id]);

  // Auto-focus comment input when opening drawer so mobile keyboard pops up cleanly
  useEffect(() => {
    if (commentsOpen && user) {
      const id = window.setTimeout(() => {
        commentInputRef.current?.focus();
      }, 220);
      return () => window.clearTimeout(id);
    }
  }, [commentsOpen, user]);

  const handleToggleLike = async () => {
    if (!video || likeBusy) return;
    if (!user) {
      setAuthNotice(
        lang === 'bn' ? 'লাইক দিতে Google অ্যাকাউন্টে লগইন করুন।' : 'Sign in to like this video.'
      );
      return;
    }
    setAuthNotice(null);
    setLikeBusy(true);
    const prevLiked = liked;
    const prevCount = likeCount;
    setLiked(!prevLiked);
    setLikeCount(Math.max(0, prevCount + (prevLiked ? -1 : 1)));
    try {
      const next = await toggleVideoLike(video.id, user.uid, prevLiked);
      setLiked(next);
    } catch {
      setLiked(prevLiked);
      setLikeCount(prevCount);
    } finally {
      setLikeBusy(false);
    }
  };

  const handleToggleSave = async () => {
    if (!video || saveBusy) return;
    if (!user) {
      setAuthNotice(
        lang === 'bn'
          ? 'ভিডিও সেভ করতে Google অ্যাকাউন্টে লগইন করুন।'
          : 'Sign in to save this video to your profile.'
      );
      return;
    }
    setAuthNotice(null);
    setSaveBusy(true);
    const prev = saved;
    setSaved(!prev);
    try {
      await setUserVideoLibraryFlag(user.uid, video.id, { saved: !prev });
      showToast(
        !prev
          ? lang === 'bn'
            ? 'প্রোফাইলে সেভ করা হয়েছে'
            : 'Saved to your profile'
          : lang === 'bn'
            ? 'সেভ তালিকা থেকে সরানো হয়েছে'
            : 'Removed from saved'
      );
    } catch {
      setSaved(prev);
      showToast(
        lang === 'bn' ? 'সেভ করতে সমস্যা হয়েছে, আবার চেষ্টা করুন।' : 'Could not save right now.',
        true
      );
    } finally {
      setSaveBusy(false);
    }
  };

  const handleToggleOffline = async () => {
    if (!video || offlineBusy || downloadProgress !== null) return;
    if (!user) {
      setAuthNotice(
        lang === 'bn'
          ? 'অ্যাপ প্রোফাইলে ডাউনলোড সংরক্ষণ করতে Google অ্যাকাউন্টে লগইন করুন।'
          : 'Sign in to save this episode in your app downloads.'
      );
      showToast(
        lang === 'bn' ? 'ডাউনলোডের জন্য আগে লগইন করুন' : 'Please sign in first to save',
        true
      );
      return;
    }
    setAuthNotice(null);
    setOfflineBusy(true);

    if (offlineSaved) {
      const prev = offlineSaved;
      setOfflineSaved(false);
      try {
        await setUserVideoLibraryFlag(user.uid, video.id, { offlineSaved: false });
        showToast(
          lang === 'bn' ? 'ডাউনলোড তালিকা থেকে সরানো হয়েছে' : 'Removed from in-app downloads'
        );
      } catch {
        setOfflineSaved(prev);
        showToast(
          lang === 'bn' ? 'আপডেট ব্যর্থ হয়েছে, আবার চেষ্টা করুন।' : 'Could not remove right now.',
          true
        );
      } finally {
        setOfflineBusy(false);
      }
      return;
    }

    // Smooth YouTube-style 0% -> 100% progress animation for in-app profile bookmark
    setDownloadProgress(0);
    const savePromise = setUserVideoLibraryFlag(user.uid, video.id, { offlineSaved: true });
    let pct = 0;
    if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
    progressTimerRef.current = window.setInterval(() => {
      pct = Math.min(92, pct + Math.floor(14 + Math.random() * 14));
      setDownloadProgress(pct);
    }, 110);

    try {
      await savePromise;
      if (progressTimerRef.current) {
        window.clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      setDownloadProgress(100);
      setOfflineSaved(true);
      showToast(
        lang === 'bn'
          ? 'অ্যাপ প্রোফাইলের ডাউনলোড তালিকায় সংরক্ষিত হয়েছে (ফোনের গ্যালারিতে নয়)'
          : 'Saved in your Ashrughor profile library (not phone gallery)'
      );
      window.setTimeout(() => {
        setDownloadProgress(null);
      }, 650);
    } catch {
      if (progressTimerRef.current) {
        window.clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      setDownloadProgress(null);
      setOfflineSaved(false);
      showToast(
        lang === 'bn'
          ? 'ডাউনলোড সংরক্ষণে সমস্যা হয়েছে — ইন্টারনেট যাচাই করে আবার চেষ্টা করুন।'
          : 'Could not save to downloads — please try again.',
        true
      );
    } finally {
      setOfflineBusy(false);
    }
  };

  const handleShare = async () => {
    if (!video) return;
    const shareUrl = buildShareUrl(`/watch/${encodeURIComponent(video.slug || video.id)}`);
    const shareTitle =
      videoLang === 'en' ? video.titleEn || video.titleBn : video.titleBn || video.titleEn;
    try {
      if (navigator.share) {
        await navigator.share({ title: shareTitle, url: shareUrl });
        return;
      }
    } catch {
      // Dismissed
    }
    const ok = await copyTextSafely(shareUrl);
    if (ok) {
      setShareCopied(true);
      showToast(t.shareCopied);
      window.setTimeout(() => setShareCopied(false), 2200);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!video || !user) return;
    const cleanText = commentText.trim();
    if (cleanText.length < 2) {
      setCommentError(
        lang === 'bn' ? 'দয়া করে আপনার মন্তব্য লিখুন।' : 'Please enter your comment.'
      );
      return;
    }
    setCommentBusy(true);
    setCommentError(null);
    setCommentDone(false);
    try {
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Viewer').slice(0, 80);
      const created = await submitVideoComment(video.id, user.uid, displayName, cleanText);
      setComments((prev) => [created, ...prev]);
      setCommentText('');
      setCommentDone(true);
      showToast(
        lang === 'bn' ? 'মন্তব্য সাথে সাথে প্রকাশ হয়েছে!' : 'Comment posted!'
      );
      window.setTimeout(() => setCommentDone(false), 2600);
    } catch {
      setCommentError(
        lang === 'bn'
          ? 'মন্তব্য পাঠানো যায়নি। আবার চেষ্টা করুন।'
          : 'Could not post comment. Please try again.'
      );
    } finally {
      setCommentBusy(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-[70dvh] max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        <div className="h-5 w-28 bg-white/60 rounded-full animate-pulse" />
        <div className="aspect-video w-full bg-white/60 rounded-3xl animate-pulse" />
        <div className="h-7 w-2/3 bg-white/60 rounded-full animate-pulse" />
      </main>
    );
  }

  if (!video) {
    return (
      <main className="min-h-[70dvh] max-w-2xl mx-auto px-5 py-20 text-center space-y-5">
        <h1 className="font-editorial-display text-2xl sm:text-3xl font-bold night-text text-[#1B2936]">
          {lang === 'bn' ? 'ভিডিওটি পাওয়া যায়নি' : 'Episode not found'}
        </h1>
        <p className="text-sm night-muted text-[#526576]">
          {lang === 'bn'
            ? 'এই লিংকের ভিডিওটি সরানো হয়েছে অথবা এখনো প্রকাশিত হয়নি।'
            : 'This video link may have been unpublished or moved.'}
        </p>
        <button
          type="button"
          onClick={onBackHome}
          className="clay-btn-teal inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-full"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.backToHome}</span>
        </button>
      </main>
    );
  }

  const hasEnVersion = Boolean(video.youtubeIdEn && video.youtubeIdEn.length === 11);
  const activeYoutubeId =
    videoLang === 'en' && hasEnVersion && video.youtubeIdEn
      ? video.youtubeIdEn
      : video.youtubeId;
  const activeChannelName =
    videoLang === 'en' && hasEnVersion
      ? 'Keepsyn'
      : video.channel === 'keepsyn'
        ? 'Keepsyn'
        : 'অশ্রুঘর';
  const activeTitle =
    videoLang === 'en'
      ? video.titleEn || video.titleBn
      : video.titleBn || video.titleEn;

  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="min-h-[calc(100dvh-3.5rem)] text-[#1B2936] pb-16"
    >
      {/* Subtle feedback toast */}
      <AnimatePresence>
        {actionToast && (
          <motion.div
            key={actionToast.text}
            initial={{ opacity: 0, y: 14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full text-xs font-semibold shadow-xl whitespace-nowrap max-w-[92vw] truncate ${
              actionToast.isError
                ? 'bg-[#991B1B] text-white'
                : 'bg-[#273B4E] text-[#F5F8FA]'
            }`}
          >
            {actionToast.text}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-4xl mx-auto px-3.5 sm:px-6 pt-3.5 sm:pt-6 space-y-4">
        {/* Top Row: Back button + Video Language Dropdown */}
        <div className="flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onBackHome}
            className="clay-row px-3.5 py-2 rounded-full inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#1B2936]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.backToHome}</span>
          </button>

          {hasEnVersion && (
            <label className="clay-row px-3 py-1.5 rounded-full inline-flex items-center gap-2 text-xs font-bold text-[#1B2936] cursor-pointer">
              <Globe className="w-3.5 h-3.5 text-[#3E7E8F] shrink-0" />
              <select
                value={videoLang}
                onChange={(e) => setVideoLang(e.target.value as Language)}
                aria-label={lang === 'bn' ? 'ভিডিও ভাষা নির্বাচন করুন' : 'Select video voice language'}
                className="bg-transparent text-xs font-bold text-[#1B2936] focus:outline-none cursor-pointer pr-1"
              >
                <option value="bn">বাংলা</option>
                <option value="en">English</option>
              </select>
            </label>
          )}
        </div>

        {/* Official YouTube IFrame Player — Unmodified, Uncovered, No Autoplay */}
        <div className="w-full aspect-video rounded-2xl sm:rounded-3xl overflow-hidden bg-black shadow-[0_18px_38px_-16px_rgba(27,41,54,0.42)]">
          <iframe
            key={activeYoutubeId}
            src={getYouTubeEmbedUrl(activeYoutubeId)}
            title={activeTitle}
            allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="w-full h-full border-0 block"
          />
        </div>

        {/* Title, Channel, Single-Row Action Bar & YouTube Subscribe */}
        <div className="clay-panel rounded-3xl p-4 sm:p-6 space-y-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#3E7E8F]">
              <span>{activeChannelName}</span>
              {video.createdAt && (
                <span className="night-muted text-[#627585] font-normal">
                  · {formatDate(video.createdAt, videoLang)}
                </span>
              )}
              {hasEnVersion && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#3E7E8F]/14 text-[#245A68]">
                  {videoLang === 'bn' ? 'বাংলা ভার্সন' : 'English Voice'}
                </span>
              )}
            </div>
            <h1 className="hero-clean-bn-title text-lg sm:text-2xl font-bold night-text text-[#1B2936] leading-snug">
              {activeTitle}
            </h1>
          </div>

          {/* YouTube-Style Single-Row Action Strip: Like · Comment · Share · Save · Download */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 -mx-1 px-1">
            <button
              type="button"
              disabled={likeBusy}
              onClick={() => void handleToggleLike()}
              className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                liked
                  ? 'clay-btn-lavender'
                  : 'bg-white/80 night-card-subtle text-[#1B2936] border border-white/90 hover:bg-white'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-white' : ''}`} />
              <span>{lang === 'bn' ? 'লাইক' : 'Like'}</span>
              <span className="font-num opacity-90">{formatNumber(likeCount, lang)}</span>
            </button>

            <button
              type="button"
              onClick={() => setCommentsOpen((prev) => !prev)}
              className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                commentsOpen
                  ? 'bg-[#273B4E] text-white'
                  : 'bg-white/80 night-card-subtle text-[#1B2936] border border-white/90 hover:bg-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'কমেন্ট' : 'Comment'}</span>
              <span className="font-num opacity-80">{formatNumber(comments.length, lang)}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 bg-white/80 night-card-subtle text-[#1B2936] border border-white/90 hover:bg-white transition-all active:scale-95 cursor-pointer"
            >
              {shareCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#2C7A5B]" />
                  <span className="text-[#2C7A5B]">{lang === 'bn' ? 'কপি!' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'শেয়ার' : 'Share'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={saveBusy}
              onClick={() => void handleToggleSave()}
              className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                saved
                  ? 'clay-btn-teal'
                  : 'bg-white/80 night-card-subtle text-[#1B2936] border border-white/90 hover:bg-white'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-white' : ''}`} />
              <span>
                {saved
                  ? lang === 'bn'
                    ? 'সেভড'
                    : 'Saved'
                  : lang === 'bn'
                    ? 'সেভ'
                    : 'Save'}
              </span>
            </button>

            <button
              type="button"
              disabled={offlineBusy}
              onClick={() => void handleToggleOffline()}
              title={
                lang === 'bn'
                  ? 'ফোনে নয়, শুধু অ্যাপ প্রোফাইলে ডাউনলোড হয়ে থাকবে'
                  : 'Saved inside your app profile (not phone storage)'
              }
              className={`relative overflow-hidden shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                offlineSaved || downloadProgress === 100
                  ? 'bg-[#2C7A68] text-white'
                  : downloadProgress !== null
                    ? 'bg-[#E2F1EC] text-[#1D5A4B] border border-[#2C7A68]/30'
                    : 'bg-white/80 night-card-subtle text-[#1B2936] border border-white/90 hover:bg-white'
              }`}
            >
              {downloadProgress !== null && downloadProgress < 100 && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 bg-[#2C7A68]/22 transition-all duration-150"
                  style={{ width: `${downloadProgress}%` }}
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {offlineSaved || downloadProgress === 100 ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Download className={`w-3.5 h-3.5 ${downloadProgress !== null ? 'animate-bounce' : ''}`} />
                )}
                <span className="tabular-nums">
                  {downloadProgress !== null && downloadProgress < 100
                    ? `${formatNumber(downloadProgress, lang)}%`
                    : offlineSaved || downloadProgress === 100
                      ? lang === 'bn'
                        ? 'ডাউনলোড ✓'
                        : 'Saved ✓'
                      : lang === 'bn'
                        ? 'ডাউনলোড'
                        : 'Download'}
                </span>
              </span>
            </button>
          </div>

          {offlineSaved && (
            <p className="text-[11px] font-medium text-[#246656] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                {lang === 'bn'
                  ? 'ভিডিওটি আপনার প্রোফাইলের “ডাউনলোড” তালিকায় সংরক্ষিত আছে (ফোন মেমোরিতে নয়)।'
                  : 'Saved inside your Profile → Downloads library (not stored on phone).'}
              </span>
            </p>
          )}

          {authNotice && !user && (
            <div className="p-3.5 rounded-2xl bg-[#EAE3F7] border border-white/80 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <span className="text-[#1B2936] font-semibold">{authNotice}</span>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="clay-btn-lavender px-4 py-1.5 text-xs font-bold rounded-full"
              >
                {t.authSignIn}
              </button>
            </div>
          )}

          {/* Expandable Comment Composer & Approved Comments (only opens when user taps Comment!) */}
          <AnimatePresence initial={false}>
            {commentsOpen && (
              <motion.section
                key="watch-comments-drawer"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden border-t border-white/60 pt-4 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold night-text text-[#1B2936]">
                    {t.commentsHeading}{' '}
                    <span className="text-xs font-normal night-muted text-[#627585] tabular-nums">
                      ({formatNumber(comments.length, lang)})
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setCommentsOpen(false)}
                    aria-label={lang === 'bn' ? 'কমেন্ট বন্ধ করুন' : 'Close comments'}
                    className="w-7 h-7 rounded-full bg-black/5 hover:bg-black/10 night-card-subtle flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5 night-text text-[#344658]" />
                  </button>
                </div>

                {!user ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-white/70 night-card-subtle border border-white/80">
                    <p className="text-xs night-muted text-[#526576]">{t.commentSignInPrompt}</p>
                    <button
                      type="button"
                      onClick={() => void onSignIn()}
                      className="clay-btn-teal px-4 py-2 text-xs font-bold rounded-full whitespace-nowrap shrink-0"
                    >
                      {t.authSignIn}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handlePostComment} noValidate className="space-y-2.5">
                    <textarea
                      ref={commentInputRef}
                      rows={2}
                      maxLength={1000}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder={t.commentTextPlaceholder}
                      className="clay-input w-full px-3.5 py-2.5 text-sm resize-none"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0 text-[11px]">
                        {commentError && (
                          <span className="font-medium text-[#C83E4D]">{commentError}</span>
                        )}
                        {commentDone && !commentError && (
                          <span className="font-medium text-[#2C7A5B]">
                            {lang === 'bn' ? 'মন্তব্য প্রকাশ হয়েছে!' : 'Posted live!'}
                          </span>
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={commentBusy}
                        className="clay-btn-lavender px-4 py-2 text-xs font-bold rounded-full disabled:opacity-60 inline-flex items-center gap-1.5 shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{t.commentSubmitBtn}</span>
                      </button>
                    </div>
                  </form>
                )}

                {loadingComments ? (
                  <p className="text-xs night-muted text-[#627585]">
                    {lang === 'bn' ? 'মন্তব্য লোড হচ্ছে...' : 'Loading comments...'}
                  </p>
                ) : comments.length === 0 ? (
                  <p className="text-xs night-muted text-[#627585]">{t.commentEmpty}</p>
                ) : (
                  <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                    {comments.map((c) => (
                      <div
                        key={c.id}
                        className="p-3 rounded-2xl bg-white/75 night-card-subtle border border-white/80 space-y-2"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold night-text text-[#1B2936]">{c.authorName}</span>
                            <span className="night-muted text-[#627585]">
                              {formatDate(c.createdAt, lang)}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm night-text text-[#425464] leading-relaxed whitespace-pre-wrap">
                            {c.text}
                          </p>
                        </div>

                        {c.adminReply && (
                          <div className="ml-3 pl-3 border-l-2 border-[#8E1F45] py-1 space-y-0.5 rounded-r-xl bg-[#FDF2F4]/80 pr-2.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                              <span className="font-bold text-[#8E1F45]">
                                {videoLang === 'en' && hasEnVersion ? 'Keepsyn' : 'অশ্রুঘর'}
                              </span>
                              <span className="px-1.5 py-0.2 rounded-full bg-[#8E1F45]/12 text-[#8E1F45] font-bold">
                                {lang === 'bn' ? 'স্টুডিও রিপ্লাই' : 'Creator'}
                              </span>
                              {c.adminRepliedAt && (
                                <span className="text-[#6B4E56]">
                                  · {formatDate(c.adminRepliedAt, lang)}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#2A171C] leading-relaxed whitespace-pre-wrap">
                              {c.adminReply}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </motion.section>
            )}
          </AnimatePresence>

          {/* Direct YouTube Like & Subscribe link kept intact below */}
          <div className="pt-2 border-t border-white/60">
            <a
              href={`https://www.youtube.com/watch?v=${encodeURIComponent(activeYoutubeId)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs sm:text-sm font-semibold text-[#316978] hover:underline inline-flex items-center gap-1.5"
            >
              <Youtube className="w-4 h-4 shrink-0" />
              <span>{t.watchOnYoutube}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        </div>
      </div>
    </motion.main>
  );
};
