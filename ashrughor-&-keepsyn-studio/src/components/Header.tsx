import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Mail,
  Moon,
  MoreVertical,
  PenLine,
  Share2,
  Sun,
  Type,
  UserRound,
  Users,
} from 'lucide-react';
import { COPY } from '../constants/i18n';
import { buildShareUrl, copyTextSafely } from '../lib/shareUrl';
import type { BottomNavTab, Language } from '../types';

interface HeaderProps {
  lang: Language;
  activeTab: BottomNavTab;
  largeText?: boolean;
  theme?: 'daily' | 'night';
  onToggleTheme?: (next: 'daily' | 'night') => void;
  onToggleLargeText?: () => void;
  onSelectTab: (tab: BottomNavTab) => void;
  onToggleLang: (next: Language) => void;
  onNavigate: (path: '/' | '/admin') => void;
  hideOnDesktop?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  lang,
  largeText = false,
  theme = 'daily',
  onToggleTheme,
  onToggleLargeText,
  onSelectTab,
  onToggleLang,
  onNavigate,
  hideOnDesktop = false,
}) => {
  const t = COPY[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleShareLink = async () => {
    const shareUrl = buildShareUrl('/');
    const ok = await copyTextSafely(shareUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      return;
    }
    try {
      if (navigator.share) {
        await navigator.share({ title: t.brandName, url: shareUrl });
      }
    } catch {
      // User dismissed share sheet
    }
  };

  const quickNav = (tab: BottomNavTab) => {
    setMenuOpen(false);
    onSelectTab(tab);
    onNavigate('/');
  };

  const isNight = theme === 'night';

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 w-full backdrop-blur-md border-b transition-colors ${
        hideOnDesktop ? 'lg:hidden' : ''
      } ${
        isNight
          ? 'bg-[#172330]/92 border-white/10 shadow-[0_6px_20px_-10px_rgba(0,0,0,0.55)]'
          : 'bg-[#F8F4EE]/94 border-[#E0D8CE]/90 shadow-[0_6px_18px_-12px_rgba(34,53,70,0.22)]'
      }`}
    >
      <div className="max-w-5xl mx-auto px-3 sm:px-5 h-[50px] flex items-center justify-between gap-2">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('home');
            onNavigate('/');
          }}
          className={`inline-flex items-center gap-2 font-editorial-display text-[17px] sm:text-xl font-bold whitespace-nowrap shrink-0 ${
            isNight ? 'text-[#F1F6FA]' : 'text-[#1B2936]'
          }`}
        >
          <span className="w-8 h-8 rounded-full overflow-hidden bg-black shrink-0 inline-flex items-center justify-center ring-1 ring-white/80 shadow-xs">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-29_at_9.04.07_AM_61935af5.jpeg"
              alt={t.brandName}
              className="w-full h-full object-cover scale-[1.28]"
            />
          </span>
          <span>{t.brandName}</span>
        </a>

        <div className="flex items-center gap-1.5 shrink-0">
          <div
            role="group"
            aria-label={lang === 'bn' ? 'ভাষা নির্বাচন করুন' : 'Select language'}
            className={`inline-flex items-center p-0.5 rounded-full border shadow-inner shrink-0 ${
              isNight
                ? 'bg-[#223142] border-white/15'
                : 'bg-white/80 border-white/95'
            }`}
          >
            <button
              type="button"
              onClick={() => onToggleLang('bn')}
              aria-pressed={lang === 'bn'}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-full transition-all whitespace-nowrap ${
                lang === 'bn'
                  ? 'bg-[#273B4E] text-[#FFFFFF] shadow-sm'
                  : isNight
                  ? 'text-[#B4C4D4] hover:text-white'
                  : 'text-[#526576] hover:text-[#1B2936]'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              aria-pressed={lang === 'en'}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-full transition-all whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-[#273B4E] text-[#FFFFFF] shadow-sm'
                  : isNight
                  ? 'text-[#B4C4D4] hover:text-white'
                  : 'text-[#526576] hover:text-[#1B2936]'
              }`}
            >
              EN
            </button>
          </div>

          {/* Three-dot quick options menu */}
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={lang === 'bn' ? 'আরও অপশন' : 'More options'}
              aria-expanded={menuOpen}
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors border ${
                menuOpen
                  ? 'bg-[#273B4E] text-white border-[#273B4E]'
                  : isNight
                  ? 'bg-[#223142] text-[#E6EEF5] border-white/15 hover:bg-[#2B3E54]'
                  : 'bg-white/80 text-[#273B4E] border-white/95 hover:bg-white'
              }`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.96 }}
                  transition={{ duration: 0.16 }}
                  className={`absolute right-0 mt-2 w-60 rounded-2xl border shadow-[0_18px_38px_-10px_rgba(10,18,28,0.4)] p-2 z-50 ${
                    isNight
                      ? 'bg-[#1F2C3B] border-white/15 text-[#EEF3F8]'
                      : 'bg-[#F8F3ED] border-white text-[#1B2936]'
                  }`}
                >
                  {/* Daily Mode / Night Mode Switcher */}
                  {onToggleTheme && (
                    <div
                      className={`p-1 rounded-xl grid grid-cols-2 gap-1 mb-1.5 ${
                        isNight ? 'bg-[#151F2B]' : 'bg-[#EAE2D8]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTheme('daily')}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                          !isNight
                            ? 'bg-white text-[#1B2936] shadow-sm'
                            : 'text-[#A7B8C8] hover:text-white'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5 text-[#D98A2B]" />
                        <span>{lang === 'bn' ? 'ডেইলি মোড' : 'Daily'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleTheme('night')}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                          isNight
                            ? 'bg-[#2E4258] text-white shadow-sm'
                            : 'text-[#526576] hover:text-[#1B2936]'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5 text-[#9C88DB]" />
                        <span>{lang === 'bn' ? 'নাইট মোড' : 'Night'}</span>
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => quickNav('write')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors text-left ${
                      isNight ? 'hover:bg-white/10' : 'hover:bg-white/85'
                    }`}
                  >
                    <PenLine className="w-4 h-4 text-[#8D77CF] shrink-0" />
                    <span>{lang === 'bn' ? 'গল্প লিখুন' : 'Write a Story'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => quickNav('social')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors text-left ${
                      isNight ? 'hover:bg-white/10' : 'hover:bg-white/85'
                    }`}
                  >
                    <Users className="w-4 h-4 text-[#4FA0B0] shrink-0" />
                    <span>{lang === 'bn' ? 'সোশ্যাল মিডিয়া' : 'Social Channels'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => quickNav('contact')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors text-left ${
                      isNight ? 'hover:bg-white/10' : 'hover:bg-white/85'
                    }`}
                  >
                    <Mail className="w-4 h-4 text-[#4FA0B0] shrink-0" />
                    <span>{lang === 'bn' ? 'যোগাযোগ করুন' : 'Contact Us'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => quickNav('profile')}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors text-left ${
                      isNight ? 'hover:bg-white/10' : 'hover:bg-white/85'
                    }`}
                  >
                    <UserRound className="w-4 h-4 text-[#9BB0C2] shrink-0" />
                    <span>{lang === 'bn' ? 'আমার প্রোফাইল' : 'My Profile'}</span>
                  </button>

                  <div className={`my-1 h-px ${isNight ? 'bg-white/10' : 'bg-[#DFD6CC]'}`} />

                  {onToggleLargeText && (
                    <button
                      type="button"
                      onClick={onToggleLargeText}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors text-left ${
                        isNight ? 'hover:bg-white/10' : 'hover:bg-white/85'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Type className="w-4 h-4 text-[#8D77CF] shrink-0" />
                        <span>{lang === 'bn' ? 'বড় ফন্ট মোড' : 'Larger Text'}</span>
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          largeText
                            ? 'bg-[#6F58AC] text-white'
                            : isNight
                            ? 'bg-white/10 text-[#B4C4D4]'
                            : 'bg-[#E5DCD2] text-[#526576]'
                        }`}
                      >
                        {largeText
                          ? lang === 'bn'
                            ? 'চালু'
                            : 'ON'
                          : lang === 'bn'
                          ? 'বন্ধ'
                          : 'OFF'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleShareLink()}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors text-left ${
                      isNight ? 'hover:bg-white/10' : 'hover:bg-white/85'
                    }`}
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-[#4EC496] shrink-0" />
                    ) : (
                      <Share2 className="w-4 h-4 text-[#4FA0B0] shrink-0" />
                    )}
                    <span>
                      {copied
                        ? lang === 'bn'
                          ? 'লিংক কপি হয়েছে!'
                          : 'Link copied!'
                        : lang === 'bn'
                        ? 'ওয়েবসাইট শেয়ার করুন'
                        : 'Share Website Link'}
                    </span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  );
};
