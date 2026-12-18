import React, { useMemo, useState } from 'react';
import { Check, Copy, Gift, MessageSquareHeart, Share2, Star, Sparkles, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useGame } from '../context/GameContext';
import { sound } from '../utils/audio';
import { KnowzaAvatar } from './KnowzaAvatar';

const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.knowza.app';
const REVIEW_STORAGE_KEY = 'knowza_review_prompt_v1';
const REFERRAL_CLAIMED_KEY = 'knowza_referral_claimed_v1';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export function shouldShowAutoReviewPrompt(accuracyPct: number): boolean {
  if (accuracyPct < 70) return false;
  try {
    const raw = localStorage.getItem(REVIEW_STORAGE_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as { status?: string; lastShownAt?: number };
    if (parsed.status === 'rated') return false;
    if (parsed.lastShownAt && Date.now() - parsed.lastShownAt < SEVEN_DAYS_MS) return false;
    return true;
  } catch {
    return false;
  }
}

export function markReviewPromptShown(status: 'deferred' | 'rated'): void {
  try {
    localStorage.setItem(
      REVIEW_STORAGE_KEY,
      JSON.stringify({ status, lastShownAt: Date.now() })
    );
  } catch {
    // ignore storage errors
  }
}

export function getMyReferralCode(seedSource: string): string {
  const clean = (seedSource || 'knowza-user').trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    hash ^= clean.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const token = (hash >>> 0).toString(36).toUpperCase().padStart(5, 'X').slice(0, 5);
  return `KNZ-${token}`;
}

export const KnowzaReviewPromptModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { stats } = useGame();
  const [stars, setStars] = useState<number>(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [submittedNote, setSubmittedNote] = useState(false);

  if (!open) return null;

  const handleOpenPlayStore = () => {
    sound.playVictory();
    markReviewPromptShown('rated');
    confetti({ particleCount: 55, spread: 70 });
    try {
      window.open(PLAY_STORE_URL, '_blank', 'noopener,noreferrer');
    } catch {
      window.location.href = PLAY_STORE_URL;
    }
    onClose();
  };

  const handleSubmitInternalFeedback = () => {
    sound.playClick();
    markReviewPromptShown('rated');
    setSubmittedNote(true);
    window.setTimeout(() => {
      setSubmittedNote(false);
      setFeedbackText('');
      onClose();
    }, 1300);
  };

  const handleLater = () => {
    sound.playClick();
    markReviewPromptShown('deferred');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[140] bg-slate-950/75 flex items-center justify-center p-4 animate-fade"
      onClick={handleLater}
    >
      <div
        className="w-full max-w-sm rounded-[32px] bg-[#FFFDF7] dark:bg-[#151a28] text-slate-900 dark:text-slate-100 border-2 border-amber-300 shadow-2xl p-6 text-center space-y-4 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={handleLater}
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-amber-50 dark:bg-slate-800 flex items-center justify-center text-slate-500"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex justify-center">
          <KnowzaAvatar
            size="2xl"
            costume={stats.selectedCostume}
            customBear={stats.customBear}
            frameId={stats.equippedAvatarFrame ?? 'none'}
            reaction={stars >= 4 ? 'celebrating' : 'thinking'}
            pose={stars >= 4 ? 'trophy' : 'wave'}
          />
        </div>

        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-black uppercase">
            <Sparkles className="w-3 h-3" />
            <span>Knowza Deneyimin Nasıl?</span>
          </span>
          <h3 className="text-lg font-black">Görüşün Bizim İçin Çok Değerli! 🐻💛</h3>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Uygulamayı beğendiysen Play Store&apos;da değerlendirerek daha fazla öğrenciye ulaşmamıza destek olabilirsin.
          </p>
        </div>

        {/* Interactive 5 Stars */}
        <div className="flex items-center justify-center gap-2 py-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                sound.playClick();
                setStars(value);
              }}
              className="p-1 active:scale-90 transition-transform"
              aria-label={`${value} yıldız`}
            >
              <Star
                className={`w-8 h-8 transition-colors ${
                  value <= stars
                    ? 'fill-[#FFB800] text-[#FFB800] drop-shadow-sm'
                    : 'text-slate-300 dark:text-slate-600'
                }`}
              />
            </button>
          ))}
        </div>

        {stars >= 4 ? (
          <div className="space-y-2">
            <button
              type="button"
              onClick={handleOpenPlayStore}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#FFC700] to-[#FFB800] text-slate-950 font-black text-sm border-b-4 border-[#CC8800] active:border-b-0 active:translate-y-0.5 transition shadow-md flex items-center justify-center gap-2"
            >
              <Star className="w-4 h-4 fill-slate-950" />
              <span>Play Store&apos;da Değerlendir ⭐</span>
            </button>
            <button
              type="button"
              onClick={handleLater}
              className="w-full py-2 text-xs font-bold text-slate-400 hover:text-slate-600"
            >
              Daha Sonra
            </button>
          </div>
        ) : submittedNote ? (
          <div className="py-3 rounded-2xl bg-emerald-100 text-emerald-800 text-xs font-black">
            ✓ Geri bildirimin için teşekkürler! Ekibimiz inceleyecek.
          </div>
        ) : (
          <div className="space-y-2 text-left">
            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Geliştirmemizi istediğin bir şey varsa yazabilirsin..."
              rows={2}
              className="w-full rounded-2xl border border-amber-200 bg-white p-3 text-xs font-semibold outline-none focus:border-amber-400"
            />
            <button
              type="button"
              onClick={handleSubmitInternalFeedback}
              className="w-full py-3 rounded-2xl bg-slate-900 text-amber-300 font-black text-xs flex items-center justify-center gap-1.5"
            >
              <MessageSquareHeart className="w-4 h-4" />
              <span>Geri Bildirimi Gönder</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const KnowzaReferralModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { stats, addXpAndGems } = useGame();
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const myCode = useMemo(
    () => getMyReferralCode(stats.email || stats.username || 'knowza-hero'),
    [stats.email, stats.username]
  );

  const alreadyClaimed = useMemo(() => {
    try {
      return Boolean(localStorage.getItem(REFERRAL_CLAIMED_KEY));
    } catch {
      return false;
    }
  }, [open, statusMsg]);

  if (!open) return null;

  const shareMessage = `🔥 Knowza ile YKS, LGS, KPSS, Ehliyet ve Satranç çalışıyorum! Sesli AI koçu ve 1v1 düellosu efsane. Kaydolurken davet kodumu gir (+250 Elmas kazan): ${myCode}\nİndir: ${PLAY_STORE_URL}`;

  const handleCopyCode = async () => {
    sound.playClick();
    try {
      await navigator.clipboard.writeText(myCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatusMsg(`Davet Kodun: ${myCode}`);
    }
  };

  const handleShareInvite = async () => {
    sound.playClick();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Knowza — Sesli AI Sınav Koçu',
          text: shareMessage,
          url: PLAY_STORE_URL,
        });
        return;
      } catch {
        // user canceled or unsupported, fall through to WhatsApp/clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopied(true);
      setStatusMsg('✓ Davet mesajı ve Play Store linki kopyalandı!');
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`, '_blank', 'noopener,noreferrer');
    }
  };

  const handleClaimCode = () => {
    const cleaned = friendCodeInput.trim().toUpperCase();
    if (!/^KNZ-[A-Z0-9]{4,8}$/.test(cleaned)) {
      sound.playWrong();
      setStatusMsg('⚠️ Geçerli bir davet kodu gir (örn: KNZ-A1B2C).');
      return;
    }
    if (cleaned === myCode) {
      sound.playWrong();
      setStatusMsg('⚠️ Kendi davet kodunu kullanamazsın, bir arkadaşının kodunu gir!');
      return;
    }
    if (alreadyClaimed) {
      setStatusMsg('ℹ️ Hoş geldin davet ödülünü daha önce aldın.');
      return;
    }
    try {
      localStorage.setItem(REFERRAL_CLAIMED_KEY, cleaned);
    } catch {
      // ignore
    }
    addXpAndGems(50, 250);
    sound.playVictory();
    confetti({ particleCount: 80, spread: 75 });
    setStatusMsg('🎉 Harika! +250 💎 Elmas ve +50 XP hesabına eklendi!');
    setFriendCodeInput('');
  };

  return (
    <div
      className="fixed inset-0 z-[140] bg-slate-950/75 flex items-center justify-center p-4 animate-fade"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-[32px] bg-[#FFFDF7] dark:bg-[#151a28] text-slate-900 dark:text-slate-100 border-2 border-amber-300 shadow-2xl p-5 space-y-4 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-amber-50 dark:bg-slate-800 flex items-center justify-center text-slate-500"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-1 pt-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 text-[10px] font-black uppercase shadow-xs">
            <Gift className="w-3.5 h-3.5" />
            <span>Arkadaşını Davet Et • +250 💎</span>
          </div>
          <h3 className="text-lg font-black">Birlikte Çalış, Elmas Kazan! 🚀</h3>
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Kodunu paylaş, arkadaşın Knowza&apos;yı indirip kodunu girdiğinde <strong>+250 💎</strong> ve <strong>+50 XP</strong> kazansın!
          </p>
        </div>

        {/* My Code Box */}
        <div className="bg-amber-50 dark:bg-[#1b2234] border-2 border-amber-300/80 rounded-2xl p-3.5 flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase text-amber-800 dark:text-amber-300 block">
              Senin Davet Kodun
            </span>
            <span className="text-xl font-black tracking-widest text-slate-900 dark:text-white font-mono">
              {myCode}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-amber-200 text-xs font-black text-amber-900 dark:text-amber-200 flex items-center gap-1.5 active:scale-95 transition"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleShareInvite}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#FFC700] to-[#FFB800] text-slate-950 font-black text-sm border-b-4 border-[#CC8800] active:border-b-0 active:translate-y-0.5 transition shadow-md flex items-center justify-center gap-2"
        >
          <Share2 className="w-4 h-4" />
          <span>WhatsApp / Arkadaşlarınla Paylaş</span>
        </button>

        {/* Enter Friend's Referral Code */}
        <div className="pt-2 border-t border-amber-200/70 space-y-2">
          <span className="text-[11px] font-black uppercase text-slate-500 block">
            Arkadaşının Davet Kodu Var mı?
          </span>
          <div className="flex gap-2">
            <input
              type="text"
              value={friendCodeInput}
              onChange={(e) => setFriendCodeInput(e.target.value.toUpperCase())}
              placeholder="KNZ-XXXXX"
              disabled={alreadyClaimed}
              className="flex-1 px-3 py-2.5 rounded-xl border border-amber-200 bg-white text-xs font-black tracking-wider uppercase outline-none focus:border-amber-400 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={handleClaimCode}
              disabled={alreadyClaimed}
              className="px-4 py-2.5 rounded-xl bg-slate-900 text-amber-300 font-black text-xs active:scale-95 transition disabled:opacity-50"
            >
              {alreadyClaimed ? 'Alındı ✓' : 'Kullan'}
            </button>
          </div>
          {statusMsg && (
            <p className="text-xs font-black text-amber-800 dark:text-amber-300">{statusMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
};
