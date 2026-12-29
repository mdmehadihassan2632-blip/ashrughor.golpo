/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { DEFAULT_SETTINGS } from './constants/i18n';
import { auth, googleProvider } from './lib/firebase';
import {
  recordVisitorSession,
  subscribePublicSettings,
  subscribePublicStats,
  upsertUserProfile,
} from './services/db';
import { detectGeoLocation, fallbackLanguageFromBrowser } from './services/geo';
import type { BottomNavTab, GeoInfo, Language, PublicSettings, PublicStats } from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { PublicPortal } from './components/PublicPortal';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const WatchPage = lazy(() =>
  import('./components/WatchPage').then((m) => ({ default: m.WatchPage }))
);

const LANG_STORAGE_KEY = 'ashrughor_lang_pref_v1';
const FONT_SCALE_KEY = 'ashrughor_font_scale_v1';
const THEME_STORAGE_KEY = 'ashrughor_theme_v1';

interface ParsedRoute {
  type: 'home' | 'admin' | 'watch';
  slug?: string;
}

function getInitialRoute(): ParsedRoute {
  const p = window.location.pathname;
  if (p.startsWith('/admin')) return { type: 'admin' };
  const watchMatch = p.match(/^\/watch\/([^/?#]+)/);
  if (watchMatch && watchMatch[1]) {
    try {
      return { type: 'watch', slug: decodeURIComponent(watchMatch[1]) };
    } catch {
      return { type: 'watch', slug: watchMatch[1] };
    }
  }
  return { type: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<ParsedRoute>(getInitialRoute);
  const [activeTab, setActiveTab] = useState<BottomNavTab>('home');
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'bn' || saved === 'en') return saved;
    } catch {
      // Ignore storage errors
    }
    return fallbackLanguageFromBrowser();
  });
  const [largeText, setLargeText] = useState<boolean>(() => {
    try {
      return localStorage.getItem(FONT_SCALE_KEY) === 'large';
    } catch {
      return false;
    }
  });
  const [theme, setTheme] = useState<'daily' | 'night'>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'night' ? 'night' : 'daily';
    } catch {
      return 'daily';
    }
  });

  const [geo, setGeo] = useState<GeoInfo>({
    country: 'United States',
    countryCode: 'US',
    region: '',
  });
  const [stats, setStats] = useState<PublicStats>({
    totalStories: 0,
    videosCompleted: 0,
    updatedAt: null,
  });
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_SETTINGS);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const onPop = () => setRoute(getInitialRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = (nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
      setRoute(getInitialRoute());
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSelectTab = (tab: BottomNavTab) => {
    setActiveTab(tab);
    if (route.type !== 'home') {
      navigate('/');
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    let cancelled = false;
    void detectGeoLocation().then((info) => {
      if (cancelled) return;
      setGeo(info);

      let chosenLang: Language;
      try {
        const manual = localStorage.getItem(LANG_STORAGE_KEY);
        if (manual === 'bn' || manual === 'en') {
          chosenLang = manual;
        } else {
          chosenLang = info.countryCode === 'BD' ? 'bn' : 'en';
          setLang(chosenLang);
        }
      } catch {
        chosenLang = info.countryCode === 'BD' ? 'bn' : 'en';
        setLang(chosenLang);
      }

      if (!window.location.pathname.startsWith('/admin')) {
        void recordVisitorSession(info, chosenLang);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribePublicStats(setStats);
    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = subscribePublicSettings(setSettings);
    return unsubscribe;
  }, []);

  // Automatically scroll focused mobile input/textarea above the virtual keyboard
  useEffect(() => {
    const isScrollTarget = (el: EventTarget | null): el is HTMLElement => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
      if (el.tagName === 'INPUT') {
        const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
        return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(type);
      }
      return el.isContentEditable;
    };

    let timer: number | null = null;
    const ensureVisibleAboveKeyboard = (target: HTMLElement) => {
      const vv = window.visualViewport;
      const visibleHeight = vv ? vv.height : window.innerHeight;
      const rect = target.getBoundingClientRect();
      // Only scroll if field sits in bottom half or behind keyboard area (or above fixed header)
      const bottomMargin = Math.min(120, visibleHeight * 0.25);
      if (rect.bottom > visibleHeight - bottomMargin || rect.top < 64) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      if (window.innerWidth >= 1024) return;
      if (!isScrollTarget(e.target)) return;
      const target = e.target;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => ensureVisibleAboveKeyboard(target), 280);
    };

    const onViewportResize = () => {
      if (window.innerWidth >= 1024) return;
      const active = document.activeElement;
      if (isScrollTarget(active)) {
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(() => ensureVisibleAboveKeyboard(active), 120);
      }
    };

    document.addEventListener('focusin', onFocusIn);
    window.visualViewport?.addEventListener('resize', onViewportResize);
    return () => {
      if (timer) window.clearTimeout(timer);
      document.removeEventListener('focusin', onFocusIn);
      window.visualViewport?.removeEventListener('resize', onViewportResize);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const handleToggleLang = (next: Language) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const handleToggleLargeText = () => {
    setLargeText((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(FONT_SCALE_KEY, next ? 'large' : 'normal');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleToggleTheme = (next: 'daily' | 'night') => {
    setTheme(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSignIn = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    if (cred.user) {
      await upsertUserProfile(cred.user, geo.country || 'Unknown');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <div
          className={`min-h-screen overflow-x-hidden ${
            route.type === 'admin'
              ? 'admin-glass-bg'
              : `clay-canvas text-[#1B2936] ${theme === 'night' ? 'theme-night' : ''} ${
                  largeText ? 'text-scale-large' : ''
                }`
          } ${lang === 'bn' ? 'lang-bn' : 'lang-en'}`}
        >
          {route.type !== 'admin' && (
            <>
              <Header
                lang={lang}
                activeTab={activeTab}
                largeText={largeText}
                theme={theme}
                onToggleTheme={handleToggleTheme}
                onToggleLargeText={handleToggleLargeText}
                onSelectTab={handleSelectTab}
                onToggleLang={handleToggleLang}
                onNavigate={navigate}
                hideOnDesktop={route.type === 'home'}
              />
              <div
                aria-hidden="true"
                className={`h-[50px] shrink-0 ${route.type === 'home' ? 'lg:hidden' : ''}`}
              />
            </>
          )}

          {route.type === 'admin' ? (
            <Suspense
              fallback={
                <div className="min-h-screen flex items-center justify-center p-6 text-sm text-white/85">
                  {lang === 'bn' ? 'অ্যাডমিন স্টুডিও লোড হচ্ছে...' : 'Loading Admin Studio...'}
                </div>
              }
            >
              <AdminDashboard
                lang={lang}
                user={user}
                authReady={authReady}
                settings={settings}
                onSettingsUpdated={setSettings}
                onToggleLang={handleToggleLang}
                onNavigateHome={() => navigate('/')}
                onOpenWatch={(slug) => navigate(`/watch/${encodeURIComponent(slug)}`)}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
              />
            </Suspense>
          ) : route.type === 'watch' && route.slug ? (
            <Suspense
              fallback={
                <div className="min-h-[60vh] flex items-center justify-center p-6 text-sm text-[#526576]">
                  {lang === 'bn' ? 'ভিডিও লোড হচ্ছে...' : 'Loading episode...'}
                </div>
              }
            >
              <WatchPage
                slug={route.slug}
                lang={lang}
                user={user}
                country={geo.country}
                onSignIn={handleSignIn}
                onBackHome={() => navigate('/')}
              />
            </Suspense>
          ) : (
            <PublicPortal
              lang={lang}
              geo={geo}
              stats={stats}
              settings={settings}
              user={user}
              authReady={authReady}
              activeTab={activeTab}
              onSelectTab={handleSelectTab}
              onToggleLang={handleToggleLang}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onNavigateAdmin={() => navigate('/admin')}
              onOpenVideo={(slug) => navigate(`/watch/${encodeURIComponent(slug)}`)}
            />
          )}
        </div>
      </MotionConfig>
    </ErrorBoundary>
  );
}
