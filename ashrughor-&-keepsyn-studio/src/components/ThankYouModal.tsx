import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, ExternalLink, LogIn, Sparkles, Users, X } from 'lucide-react';
import { formatSerial } from '../constants/i18n';
import type { Language, PublicSettings } from '../types';

interface ThankYouModalProps {
  stage: 'closed' | 'ad' | 'thankyou';
  lang: Language;
  settings: PublicSettings;
  activeAdUrl: string;
  submittedSerial: number | null;
  isSignedIn: boolean;
  onAdvanceFromAd: () => void;
  onViewStatus: () => void;
  onOpenSocial?: () => void;
  onRequestSignIn?: () => void;
  onClose: () => void;
}

export const ThankYouModal: React.FC<ThankYouModalProps> = ({
  stage,
  lang,
  settings,
  activeAdUrl,
  submittedSerial,
  isSignedIn,
  onAdvanceFromAd,
  onViewStatus,
  onOpenSocial,
  onRequestSignIn,
  onClose,
}) => {
  const [adClicked, setAdClicked] = useState(false);

  useEffect(() => {
    if (stage !== 'ad' || !adClicked) return;
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        onAdvanceFromAd();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [stage, adClicked, onAdvanceFromAd]);

  useEffect(() => {
    if (stage !== 'ad') setAdClicked(false);
  }, [stage]);

  const welcomeMessage =
    lang === 'bn'
      ? settings.thankYouBn
      : settings.thankYouEn;

  return (
    <AnimatePresence>
      {stage !== 'closed' && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E1722]/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            className="relative w-full max-w-md clay-cream rounded-[28px] p-6 sm:p-8"
          >
            <button
              type="button"
              aria-label={lang === 'bn' ? 'বন্ধ করুন' : 'Close modal'}
              onClick={stage === 'ad' ? onAdvanceFromAd : onClose}
              className="absolute top-4 right-4 p-2 opacity-70 hover:opacity-100 rounded-full hover:bg-black/[0.06] transition-opacity"
            >
              <X className="w-4 h-4" />
            </button>

            {stage === 'ad' ? (
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl clay-badge-lavender flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>

                <div>
                  <h2 className="font-editorial-display text-xl sm:text-2xl font-bold mb-1.5">
                    {lang === 'bn' ? 'আপনার গল্পটি জমা হয়েছে!' : 'Your story is submitted!'}
                  </h2>
                  <p className="text-xs sm:text-sm opacity-80 leading-relaxed">
                    {lang === 'bn'
                      ? 'প্রক্রিয়াটি সম্পন্ন করতে নিচের বাটনে ট্যাপ করুন। ফিরে এলেই আপনার নিশ্চিতকরণ বার্তা দেখতে পাবেন।'
                      : 'Tap below to complete submission. Return here to see your confirmation and tracking options.'}
                  </p>
                </div>

                {activeAdUrl && (
                  <a
                    href={activeAdUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setAdClicked(true)}
                    className="clay-btn-lavender w-full min-h-[48px] px-5 py-3 text-sm font-bold rounded-full flex items-center justify-center gap-2"
                  >
                    <span>{lang === 'bn' ? 'সম্পন্ন করুন' : 'Continue'}</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={onAdvanceFromAd}
                  className="clay-row w-full min-h-[44px] px-5 py-2.5 text-xs sm:text-sm font-semibold rounded-full"
                >
                  {lang === 'bn' ? 'সরাসরি এগিয়ে যান' : 'Skip & Finish'}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl clay-badge-teal flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>

                <div>
                  {submittedSerial !== null && (
                    <p className="text-xs font-bold text-[#7A63B8] mb-1 font-num">
                      {lang === 'bn' ? 'সিরিয়াল নম্বর' : 'Reference'} · {formatSerial(submittedSerial, lang)}
                    </p>
                  )}
                  <h2 className="font-editorial-display text-xl sm:text-2xl font-bold mb-2.5">
                    {lang === 'bn' ? 'স্বাগতম ও অসংখ্য ধন্যবাদ!' : 'Welcome & Thank You!'}
                  </h2>
                  <p className="text-sm opacity-85 leading-[1.7] whitespace-pre-line">
                    {welcomeMessage}
                  </p>
                </div>

                {/* Tracking Tip based on Google Sign-In state */}
                <div className="p-3.5 rounded-2xl night-card-subtle bg-[#EFF3F7] border border-[#DCE5ED] text-xs leading-relaxed">
                  {isSignedIn ? (
                    <p>
                      {lang === 'bn'
                        ? 'আপনি গুগল দিয়ে লগইন আছেন — প্রোফাইল থেকে যেকোনো সময় আপনার গল্পের বর্তমান অবস্থা ট্র্যাক করতে পারবেন।'
                        : 'You are signed in with Google — track your story status anytime from your Profile.'}
                    </p>
                  ) : (
                    <p>
                      {lang === 'bn'
                        ? 'টিপস: গুগল দিয়ে লগইন করে রাখলে ভবিষ্যতে আপনার গল্পটি বাছাই ও প্রকাশের প্রতিটি ধাপ সহজেই ট্র্যাক করতে পারবেন।'
                        : 'Tip: Sign in with Google to easily track your story review and publication status anytime.'}
                    </p>
                  )}
                </div>

                <div className="pt-1 flex flex-col gap-2">
                  {onOpenSocial && (
                    <button
                      type="button"
                      onClick={onOpenSocial}
                      className="clay-btn-teal w-full min-h-[46px] px-5 py-2.5 text-sm font-bold rounded-full inline-flex items-center justify-center gap-2"
                    >
                      <Users className="w-4 h-4 shrink-0" />
                      <span>{lang === 'bn' ? 'সোশ্যাল মিডিয়ায় যুক্ত হোন' : 'Join Our Social Channels'}</span>
                    </button>
                  )}

                  {isSignedIn ? (
                    <button
                      type="button"
                      onClick={onViewStatus}
                      className="clay-btn-lavender w-full min-h-[44px] px-5 py-2.5 text-sm font-bold rounded-full"
                    >
                      {lang === 'bn' ? 'আমার গল্প ট্র্যাক করুন' : 'Track My Story'}
                    </button>
                  ) : (
                    onRequestSignIn && (
                      <button
                        type="button"
                        onClick={onRequestSignIn}
                        className="clay-btn-lavender w-full min-h-[44px] px-5 py-2.5 text-sm font-bold rounded-full inline-flex items-center justify-center gap-2"
                      >
                        <LogIn className="w-4 h-4 shrink-0" />
                        <span>
                          {lang === 'bn'
                            ? 'গুগল দিয়ে লগইন করে ট্র্যাক করুন'
                            : 'Sign in with Google to Track'}
                        </span>
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    className="clay-row w-full min-h-[42px] px-5 py-2 text-xs sm:text-sm font-semibold rounded-full"
                  >
                    {lang === 'bn' ? 'হোমপেজে ফিরুন' : 'Back to Home'}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
