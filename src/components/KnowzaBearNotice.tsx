import React, { useEffect, useState } from 'react';
import { Sparkles, X, ArrowRight, Heart, Gem, Crown, Bot, CheckCircle2 } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { KnowzaCostume, AvatarFrameId, CustomBearConfig } from '../types';
import { KnowzaAvatar } from './KnowzaAvatar';

export type BearNoticeKind = 'coach_24h' | 'purchased' | 'no_gems' | 'no_hearts' | 'miss_you';

export interface BearNoticeData {
  kind: BearNoticeKind;
  title: string;
  message: string;
  ctaLabel?: string;
  onCta?: () => void;
  costume?: KnowzaCostume;
  frameId?: AvatarFrameId;
  customBear?: CustomBearConfig;
  rewardBadge?: string;
}

const DAILY_COACH_MESSAGES_TR = [
  {
    title: 'Seni Çok Özledim Şampiyon! 🐻💛',
    message: '24 saat geçti, bal kavanozun seni bekliyor! Bugün 1 kısa test çözerek serini ve hızını koruyalım.',
  },
  {
    title: 'Knowza Koçun Hazır! 🎓',
    message: 'Günün yeni soruları ve ülke müfredatın güncellendi. 5 dakikalık bir pratikle rakiplerinin önüne geç!',
  },
  {
    title: 'Alevin Sönmesin! 🔥',
    message: 'Düzenli çalışanlar hedeflerine 3 kat daha hızlı ulaşıyor. Bugünkü dersini şimdi başlat!',
  },
  {
    title: 'AI Koçundan Özel Not 🤖',
    message: 'Takıldığın bir konu veya ehliyet/sınav sorusu varsa fotoğrafını çekip bana sorabilirsin, 7/24 buradayım!',
  },
];

const DAILY_COACH_MESSAGES_EN = [
  {
    title: 'I Missed You, Champ! 🐻💛',
    message: 'It has been 24 hours! Solve 1 quick lesson today to keep your streak and momentum alive.',
  },
  {
    title: 'Your Knowza Coach is Ready! 🎓',
    message: 'Fresh official questions are synced. Spend 5 minutes today and stay ahead on the leaderboard!',
  },
  {
    title: 'Keep Your Flame Burning! 🔥',
    message: 'Daily consistency beats cramming every time. Let’s complete today’s mini quiz together!',
  },
];

const LAST_24H_KEY = 'knowza_last_24h_bear_notice_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

export const KnowzaBearNotice: React.FC<{
  notice: BearNoticeData | null;
  onClose: () => void;
}> = ({ notice, onClose }) => {
  const { stats } = useGame();
  if (!notice) return null;

  const isPurchased = notice.kind === 'purchased';

  const palette = isPurchased
    ? {
        border: 'border-amber-400',
        badgeBg: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-md',
        badgeText: notice.rewardBadge || 'ALINDI & KUŞANILDI ✓',
        img: '/assets/knowza_icon.png',
        icon: <Crown className="w-3.5 h-3.5 text-yellow-300" />,
      }
    : notice.kind === 'no_gems'
    ? {
        border: 'border-sky-300',
        badgeBg: 'bg-sky-100 text-sky-800',
        badgeText: 'ELMAS YETERSİZ',
        img: '/assets/knowza_thinking.png',
        icon: <Gem className="w-3.5 h-3.5" />,
      }
    : notice.kind === 'no_hearts'
    ? {
        border: 'border-rose-300',
        badgeBg: 'bg-rose-100 text-rose-800',
        badgeText: 'CAN TÜKENDİ',
        img: '/assets/knowza_thinking.png',
        icon: <Heart className="w-3.5 h-3.5" />,
      }
    : {
        border: 'border-amber-300',
        badgeBg: 'bg-amber-100 text-amber-900',
        badgeText: '24 SAAT KOÇ UYARISI',
        img: '/assets/knowza_icon.png',
        icon: <Bot className="w-3.5 h-3.5" />,
      };

  const previewCostume = notice.costume || stats.selectedCostume || 'classic';
  const previewFrame = notice.frameId || stats.equippedAvatarFrame || 'none';
  const previewCustomBear = notice.costume ? undefined : notice.customBear || stats.customBear;

  return (
    <div className="fixed inset-0 z-[135] bg-slate-950/75 flex items-center justify-center p-4 animate-fade">
      <div
        className={`w-full max-w-sm rounded-[32px] ${
          isPurchased
            ? 'bg-gradient-to-b from-[#1E1500] via-[#2A1E04] to-[#120D00] text-white shadow-[0_0_50px_rgba(255,184,0,0.35)]'
            : 'bg-[#FFFDF7] text-slate-900 shadow-2xl'
        } p-6 text-center border-2 ${palette.border} space-y-4 relative overflow-hidden`}
      >
        {/* Animated Golden Sunburst Rays & Floating Sparkles on Purchase */}
        {isPurchased && (
          <>
            <div
              className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full pointer-events-none opacity-30 animate-spin"
              style={{
                animationDuration: '14s',
                background:
                  'repeating-conic-gradient(from 0deg, rgba(250,204,21,0.55) 0deg 15deg, transparent 15deg 30deg)',
              }}
            />
            <div className="absolute top-6 left-8 text-amber-300 animate-bounce text-lg pointer-events-none">✨</div>
            <div className="absolute top-10 right-8 text-yellow-200 animate-pulse text-xl pointer-events-none">⭐</div>
            <div className="absolute bottom-24 left-6 text-emerald-300 animate-pulse text-base pointer-events-none">💎</div>
            <div className="absolute bottom-24 right-7 text-amber-400 animate-bounce text-base pointer-events-none">🎉</div>
          </>
        )}

        <button
          onClick={onClose}
          className={`absolute top-3.5 right-3.5 w-8 h-8 rounded-full flex items-center justify-center transition z-20 ${
            isPurchased
              ? 'bg-white/10 hover:bg-white/20 text-amber-200'
              : 'bg-amber-50 hover:bg-amber-100 text-slate-500'
          }`}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Center 3D Animated Showcase Stage */}
        {isPurchased ? (
          <div className="relative w-32 h-32 mx-auto flex items-center justify-center my-1 z-10">
            <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-amber-500/35 via-yellow-300/25 to-emerald-400/30 animate-ping" style={{ animationDuration: '2.2s' }} />
            <div className="absolute inset-1.5 rounded-full bg-gradient-to-b from-amber-400/25 to-amber-900/40 border-2 border-amber-300/60 shadow-[0_0_24px_rgba(251,191,36,0.5)]" />
            <KnowzaAvatar
              size="2xl"
              animate="dance"
              costume={previewCostume}
              frameId={previewFrame}
              customBear={previewCustomBear}
              showFrameGlow={true}
            />
          </div>
        ) : notice.kind === 'coach_24h' || notice.kind === 'miss_you' ? (
          <div className="w-24 h-24 mx-auto rounded-3xl overflow-hidden border-2 border-amber-300 shadow-lg">
            <img src="/assets/knowza_icon.png" alt="Knowza" className="w-full h-full object-cover" />
          </div>
        ) : (
          <div className="w-24 h-24 mx-auto drop-shadow-md">
            <img src={palette.img} alt="Knowza Ayı" className="w-full h-full object-contain" />
          </div>
        )}

        <div className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-black relative z-10 ${palette.badgeBg}`}>
          {palette.icon}
          <span>{palette.badgeText}</span>
        </div>

        <div className="space-y-1.5 relative z-10">
          <h3 className={`text-lg font-black leading-snug ${isPurchased ? 'text-amber-300' : 'text-slate-900'}`}>
            {notice.title}
          </h3>
          <p className={`text-xs font-semibold leading-relaxed ${isPurchased ? 'text-amber-100/90' : 'text-slate-600'}`}>
            {notice.message}
          </p>
        </div>

        <div className="space-y-2 pt-1 relative z-10">
          {notice.ctaLabel && notice.onCta && (
            <button
              onClick={() => {
                notice.onCta?.();
                onClose();
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#FFC700] to-[#FFB800] text-slate-950 font-black text-sm border-b-4 border-[#CC8800] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 shadow-md"
            >
              <span>{notice.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onClose}
            className={`w-full py-3 rounded-2xl font-black text-xs transition flex items-center justify-center gap-1.5 ${
              isPurchased
                ? 'bg-gradient-to-r from-[#FFC700] to-[#FFB800] text-slate-950 shadow-lg border-b-4 border-[#CC8800] active:border-b-0 active:translate-y-0.5'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            {isPurchased ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-slate-950" />
                <span>Harika! Devam Et ✨</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Tamam</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export const DailyCoachReminderHost: React.FC<{
  onOpenCoach: () => void;
}> = ({ onOpenCoach }) => {
  const { appLang, stats } = useGame();
  const [notice, setNotice] = useState<BearNoticeData | null>(null);

  useEffect(() => {
    if (!stats.hasCompletedOnboarding) return;
    try {
      const lastStr = localStorage.getItem(LAST_24H_KEY);
      const lastTs = lastStr ? Number(lastStr) : 0;
      const now = Date.now();
      if (!lastTs || now - lastTs >= DAY_MS) {
        localStorage.setItem(LAST_24H_KEY, String(now));
        const pool = appLang === 'tr' ? DAILY_COACH_MESSAGES_TR : DAILY_COACH_MESSAGES_EN;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        setNotice({
          kind: 'coach_24h',
          title: pick.title,
          message: pick.message,
          ctaLabel: appLang === 'tr' ? 'AI Koç ile Başla' : 'Open AI Coach',
          onCta: onOpenCoach,
        });
      }
    } catch {
      // ignore storage errors
    }
  }, [stats.hasCompletedOnboarding, appLang]);

  return <KnowzaBearNotice notice={notice} onClose={() => setNotice(null)} />;
};
