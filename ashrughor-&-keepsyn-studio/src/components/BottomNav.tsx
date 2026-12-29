import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Feather, Home, Mail, PenLine, Share2, User } from 'lucide-react';
import { COPY } from '../constants/i18n';
import type { BottomNavTab, Language } from '../types';

interface BottomNavProps {
  lang: Language;
  activeTab: BottomNavTab;
  onSelectTab: (tab: BottomNavTab) => void;
  onToggleLang: (next: Language) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  lang,
  activeTab,
  onSelectTab,
  onToggleLang,
}) => {
  const t = COPY[lang];
  const [navVisible, setNavVisible] = useState(true);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const lastScrollYRef = useRef(0);

  // Always show mobile bottom nav when switching tabs
  useEffect(() => {
    setNavVisible(true);
    setKeyboardOpen(false);
    lastScrollYRef.current = window.scrollY || 0;
  }, [activeTab]);

  // Detect text input focus & mobile virtual keyboard to hide BottomNav cleanly
  useEffect(() => {
    const isTextEntry = (el: EventTarget | null): el is HTMLElement => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (tag === 'INPUT') {
        const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
        return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file'].includes(type);
      }
      return el.isContentEditable;
    };

    let blurTimer: number | null = null;
    const onFocusIn = (e: FocusEvent) => {
      if (blurTimer) window.clearTimeout(blurTimer);
      if (isTextEntry(e.target)) {
        setKeyboardOpen(true);
      }
    };
    const onFocusOut = () => {
      if (blurTimer) window.clearTimeout(blurTimer);
      blurTimer = window.setTimeout(() => {
        if (!isTextEntry(document.activeElement)) {
          setKeyboardOpen(false);
          setNavVisible(true);
        }
      }, 90);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!isTextEntry(e.target)) {
        setKeyboardOpen(false);
        setNavVisible(true);
      }
    };

    const vv = window.visualViewport;
    const onViewportResize = () => {
      if (!vv) return;
      const shrunk = window.innerHeight - vv.height > 130;
      if (shrunk && isTextEntry(document.activeElement)) {
        setKeyboardOpen(true);
      } else if (!shrunk) {
        setKeyboardOpen(false);
        setNavVisible(true);
      }
    };

    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    vv?.addEventListener('resize', onViewportResize);
    return () => {
      if (blurTimer) window.clearTimeout(blurTimer);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('pointerdown', onPointerDown);
      vv?.removeEventListener('resize', onViewportResize);
    };
  }, []);

  // Smart scroll direction hide/reveal on mobile (never stays trapped hidden on Write Story)
  useEffect(() => {
    let ticking = false;
    let idleTimer: number | null = null;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const y = window.scrollY || 0;
        const delta = y - lastScrollYRef.current;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        const nearBottom = maxScroll > 80 && y >= maxScroll - 80;

        if (y < 48 || nearBottom) {
          setNavVisible(true);
        } else if (delta > 12 && y > 96) {
          setNavVisible(false);
        } else if (delta < -4) {
          setNavVisible(true);
        }

        if (idleTimer) window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(() => {
          setNavVisible(true);
        }, 650);

        lastScrollYRef.current = y;
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const items: {
    id: BottomNavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'home', label: t.bottomHome, icon: Home },
    { id: 'write', label: t.bottomWrite, icon: PenLine },
    { id: 'social', label: t.bottomSocial, icon: Share2 },
    { id: 'contact', label: t.bottomContact, icon: Mail },
    { id: 'profile', label: t.bottomProfile, icon: User },
  ];

  const shouldShowMobileNav = navVisible && !keyboardOpen;

  return (
    <>
      {/* MOBILE (< 1024px): Floating Warm Clay Bottom Bar (auto-hides on scroll down & when typing/keyboard open) */}
      <motion.nav
        aria-label={lang === 'bn' ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
        initial={false}
        animate={{
          y: shouldShowMobileNav ? 0 : 120,
          opacity: shouldShowMobileNav ? 1 : 0,
        }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className={`lg:hidden fixed bottom-3 left-3 right-3 z-40 max-w-md mx-auto rounded-3xl clay-bottom-bar ${
          shouldShowMobileNav ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="relative grid grid-cols-5 h-16 px-1.5 items-center">
          {items.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative z-10 flex flex-col items-center justify-center gap-0.5 h-13 px-1 rounded-2xl text-[10px] leading-tight transition-colors ${
                  active
                    ? 'text-[#1B2936] font-bold'
                    : 'text-[#627585] hover:text-[#1B2936] font-medium'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="clayMobileTab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    aria-hidden="true"
                    className="absolute inset-0.5 rounded-2xl bg-gradient-to-b from-[#FFFFFF] to-[#E7EFF4] shadow-[0_4px_10px_-3px_rgba(39,59,78,0.22),inset_0_1px_0_#FFFFFF] -z-10"
                  />
                )}
                <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-[#7B63B8]' : ''}`} />
                <span className="truncate max-w-full">{item.label}</span>
              </motion.button>
            );
          })}
        </div>
      </motion.nav>

      {/* DESKTOP (>= 1024px): Deep Slate-Navy Sculpted Clay Sidebar (Ref 2) */}
      <aside
        aria-label={lang === 'bn' ? 'সাইডবার নেভিগেশন' : 'Sidebar navigation'}
        className="hidden lg:flex flex-col justify-between w-[232px] fixed left-4 top-4 bottom-4 z-40 rounded-[28px] clay-sidebar p-5 text-[#E8F0F6]"
      >
        <div className="space-y-6">
          {/* Brand Emblem + Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="w-full flex flex-col items-center gap-2.5 text-center group"
          >
            <div className="w-16 h-16 rounded-full overflow-hidden bg-black ring-2 ring-white/25 shadow-[0_10px_22px_-6px_rgba(0,0,0,0.5)] transition-transform duration-200 group-hover:scale-105">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-12-29_at_9.04.07_AM_61935af5.jpeg"
                alt={t.brandName}
                className="w-full h-full object-cover scale-[1.28]"
              />
            </div>
            <div>
              <p className="font-editorial-display text-xl font-bold text-[#F5F8FA] leading-tight">
                {t.brandName}
              </p>
              <p className="text-[11px] text-[#9FB4C7] mt-0.5">
                {lang === 'bn' ? 'অ্যানিমেটেড গল্প স্টুডিও' : 'Story Animation Studio'}
              </p>
            </div>
          </button>

          {/* Navigation Stack with Raised Mist-Ivory Active Pill */}
          <nav className="flex flex-col gap-2">
            {items.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative z-10 w-full px-4 py-3 rounded-2xl flex items-center gap-3 text-sm transition-colors text-left ${
                    active
                      ? 'text-[#1C2E3E] font-bold'
                      : 'text-[#B5C7D6] hover:text-[#FFFFFF] hover:bg-white/[0.06] font-medium'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="clayDesktopNav"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-2xl clay-nav-active -z-10"
                    />
                  )}
                  <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-[#2D5E6E]' : 'text-[#8FA8BC]'}`} />
                  <span className="truncate">{item.label}</span>
                </motion.button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Language Switch + Quick Story CTA Card */}
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-white/[0.07] border border-white/10 text-center space-y-2.5">
            <div className="w-9 h-9 mx-auto rounded-xl clay-badge-teal flex items-center justify-center">
              <Feather className="w-4 h-4" />
            </div>
            <p className="text-xs font-semibold text-[#F5F8FA]">
              {lang === 'bn' ? 'নিজের গল্প পাঠান' : 'Share your story'}
            </p>
            <button
              type="button"
              onClick={() => onSelectTab('write')}
              className="clay-btn-teal w-full py-2 px-3 rounded-full text-xs font-semibold"
            >
              {lang === 'bn' ? 'গল্প লিখুন' : 'Write now'}
            </button>
          </div>

          <div
            role="group"
            aria-label={lang === 'bn' ? 'ভাষা নির্বাচন করুন' : 'Select language'}
            className="grid grid-cols-2 p-1 rounded-full bg-black/20 border border-white/10"
          >
            <button
              type="button"
              onClick={() => onToggleLang('bn')}
              className={`py-1.5 text-xs font-semibold rounded-full transition-all ${
                lang === 'bn' ? 'bg-[#E9F1F6] text-[#1B2936] shadow-sm' : 'text-[#A9BDCE] hover:text-white'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              className={`py-1.5 text-xs font-semibold rounded-full transition-all ${
                lang === 'en' ? 'bg-[#E9F1F6] text-[#1B2936] shadow-sm' : 'text-[#A9BDCE] hover:text-white'
              }`}
            >
              EN
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
