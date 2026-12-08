import React, { useEffect, useState } from 'react';
import { X, Flame, BellRing, UserPlus, Copy, Check, Share2, Sparkles, CheckCircle2, Clock } from 'lucide-react';
import { useGame } from '../context/GameContext';
import { KnowzaAvatar } from './KnowzaAvatar';
import { sound } from '../utils/audio';
import { KnowzaCostume } from '../types';

export interface FriendStreakPartner {
  id: string;
  name: string;
  tag: string;
  targetExam: string;
  costume: KnowzaCostume;
  sharedStreak: number;
  partnerDoneToday: boolean;
  lastNudgedAt?: number;
}

const STORAGE_KEY = 'knowza_friend_streaks_v1';

const SUGGESTED_STUDY_BUDDIES: Omit<FriendStreakPartner, 'sharedStreak' | 'partnerDoneToday'>[] = [
  {
    id: 'buddy-zeynep',
    name: 'Zeynep K.',
    tag: 'KZ-4821',
    targetExam: 'YKS Sayısal • Hedef İlk 5K',
    costume: 'graduate',
  },
  {
    id: 'buddy-kerem',
    name: 'Kerem A.',
    tag: 'KZ-9104',
    targetExam: 'İngilizce B2 & Kodlama',
    costume: 'cyber',
  },
  {
    id: 'buddy-elif',
    name: 'Elif S.',
    tag: 'KZ-3372',
    targetExam: 'KPSS & Ehliyet 2026',
    costume: 'king',
  },
];

function getTodayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function loadSavedFriendStreaks(): FriendStreakPartner[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'buddy-zeynep',
      name: 'Zeynep K.',
      tag: 'KZ-4821',
      targetExam: 'YKS Sayısal • Hedef İlk 5K',
      costume: 'graduate',
      sharedStreak: 3,
      partnerDoneToday: false,
    },
  ];
}

export const FriendStreakModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onStartQuickLesson?: () => void;
}> = ({ open, onClose, onStartQuickLesson }) => {
  const { stats, addXpAndGems } = useGame();
  const [partners, setPartners] = useState<FriendStreakPartner[]>(() => loadSavedFriendStreaks());
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [nudgeBanner, setNudgeBanner] = useState<string | null>(null);

  const todayIso = getTodayIso();
  const userDoneToday = stats.lastActiveDate === todayIso;
  const myInviteCode = `KZ-${(stats.uniqueTag || '2026').replace(/[^A-Z0-9]/gi, '').slice(-4).padStart(4, '8')}`;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(partners));
    } catch {
      // ignore
    }
  }, [partners]);

  if (!open) return null;

  const handleCopyInvite = async () => {
    sound.playClick();
    const inviteText = `🔥 Knowza'da benimle Ortak Ders Serisi başlat! Davet Kodum: ${myInviteCode} — Her gün 1 test çözelim, serimiz sönmesin! https://play.google.com/store/apps/details?id=com.knowza.app`;
    try {
      await navigator.clipboard?.writeText(inviteText);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleShareInvite = async () => {
    sound.playClick();
    const inviteText = `🔥 Knowza'da benimle Ortak Ders Serisi başlat! Davet Kodum: ${myInviteCode} — Birlikte sınava hazırlanalım!`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Knowza Arkadaş Serisi 🔥',
          text: inviteText,
        });
        return;
      } catch {
        // fallback copy
      }
    }
    handleCopyInvite();
  };

  const handleAddByCode = () => {
    const clean = friendCodeInput.trim().toUpperCase();
    if (clean.length < 3) return;
    sound.playCorrect();
    const exists = partners.some((p) => p.tag.toUpperCase() === clean || p.name.toUpperCase() === clean);
    if (!exists) {
      const newBuddy: FriendStreakPartner = {
        id: `friend-${Date.now()}`,
        name: clean.startsWith('KZ-') ? `Çalışma Arkadaşı (${clean})` : clean,
        tag: clean.startsWith('KZ-') ? clean : `KZ-${Math.floor(1000 + Math.random() * 8999)}`,
        targetExam: '2026 Sınav & Dil Ortağı',
        costume: 'classic',
        sharedStreak: 1,
        partnerDoneToday: true,
      };
      setPartners((prev) => [newBuddy, ...prev]);
      setNudgeBanner(`🎉 ${newBuddy.name} ile 1 Günlük Ortak Seri başladı!`);
      setTimeout(() => setNudgeBanner(null), 3500);
    }
    setFriendCodeInput('');
  };

  const handleAddSuggested = (b: Omit<FriendStreakPartner, 'sharedStreak' | 'partnerDoneToday'>) => {
    if (partners.some((p) => p.id === b.id)) return;
    sound.playCorrect();
    setPartners((prev) => [
      ...prev,
      {
        ...b,
        sharedStreak: 1,
        partnerDoneToday: b.id === 'buddy-kerem',
      },
    ]);
    setNudgeBanner(`🔥 ${b.name} ortak seri listene eklendi!`);
    setTimeout(() => setNudgeBanner(null), 3000);
  };

  const handleNudgePartner = (partner: FriendStreakPartner) => {
    sound.playCorrect();
    const now = Date.now();
    const alreadyNudgedRecently = partner.lastNudgedAt && now - partner.lastNudgedAt < 60_000;

    setPartners((prev) =>
      prev.map((p) =>
        p.id === partner.id
          ? {
              ...p,
              lastNudgedAt: now,
              partnerDoneToday: true,
              sharedStreak: userDoneToday ? p.sharedStreak + (p.partnerDoneToday ? 0 : 1) : p.sharedStreak,
            }
          : p
      )
    );

    if (!alreadyNudgedRecently) {
      addXpAndGems(5, 0);
    }

    // Trigger Android native Bear notification preview if inside Capacitor
    const nativeNotif = (window as unknown as {
      KnowzaNativeNotifications?: { previewReminder?: (stage: string) => void };
    }).KnowzaNativeNotifications;
    nativeNotif?.previewReminder?.('evening');

    setNudgeBanner(
      `🐾 ${partner.name} dürtüldü! "Ayıcık bekliyor, ortak serimizi yakma!" bildirimi gönderildi (+5 XP)`
    );
    setTimeout(() => setNudgeBanner(null), 4000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3.5 select-none animate-fade">
      <div className="bg-[#FFFDF7] dark:bg-[#131f24] w-full max-w-md max-h-[88vh] overflow-y-auto rounded-[32px] border-2 border-amber-300 dark:border-amber-500/40 shadow-2xl p-5 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-orange-100 to-amber-100 border border-orange-300 text-orange-900 text-[11px] font-black uppercase">
            <Flame className="w-3.5 h-3.5 fill-orange-500 text-orange-600" />
            <span>Arkadaş Serisi & Dürt</span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <h3 className="text-xl font-black text-slate-900 dark:text-white">
            Birlikte Çalış, Ortak Alevi Büyüt! 🔥
          </h3>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            Her gün hem sen hem arkadaşın en az 1 test çözün. Çözmeyeni ayıcık patisiyle dürt! 🐾
          </p>
        </div>

        {/* Live Nudge Toast */}
        {nudgeBanner && (
          <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-black shadow-md animate-duo-slide-in">
            {nudgeBanner}
          </div>
        )}

        {/* Your Today Status Card */}
        {!userDoneToday && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-200 dark:border-rose-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-[10px] font-black uppercase text-rose-700 dark:text-rose-300 block">
                ⏳ Bugünkü Payın Bekliyor
              </span>
              <p className="text-xs font-bold text-rose-900 dark:text-rose-100 mt-0.5">
                Ortak serilerin yanmaması için bugün 1 kısa test çöz!
              </p>
            </div>
            {onStartQuickLesson && (
              <button
                onClick={() => {
                  onClose();
                  onStartQuickLesson();
                }}
                className="px-3 py-2 rounded-xl bg-rose-600 text-white font-black text-xs border-b-3 border-rose-800 duo-press whitespace-nowrap"
              >
                Test Çöz ⚡
              </button>
            )}
          </div>
        )}

        {/* Active Shared Streaks */}
        <div className="space-y-2.5">
          {partners.map((partner) => {
            const bothDone = userDoneToday && partner.partnerDoneToday;
            return (
              <div
                key={partner.id}
                className="bg-white dark:bg-[#1a2c35] rounded-3xl p-4 border-2 border-amber-200/90 dark:border-[#2b3d45] shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  {/* Side-by-Side 3D Bears + Shared Flame */}
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex items-center -space-x-2 flex-shrink-0">
                      <KnowzaAvatar
                        size="sm"
                        costume={stats.selectedCostume}
                        customBear={stats.customBear}
                        reaction={userDoneToday ? 'celebrating' : 'pleading'}
                      />
                      <KnowzaAvatar
                        size="sm"
                        costume={partner.costume}
                        reaction={partner.partnerDoneToday ? 'happy' : 'sleeping'}
                      />
                    </div>
                    <div className="min-w-0 pl-1">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                          {partner.name}
                        </h4>
                        <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                          {partner.tag}
                        </span>
                      </div>
                      <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                        {partner.targetExam}
                      </p>
                    </div>
                  </div>

                  {/* Shared Flame Counter */}
                  <div
                    className={`px-2.5 py-1.5 rounded-2xl border flex items-center gap-1 font-black text-xs flex-shrink-0 ${
                      bothDone
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-orange-600 shadow-xs'
                        : 'bg-orange-50 text-orange-700 border-orange-200'
                    }`}
                  >
                    <Flame className={`w-4 h-4 ${bothDone ? 'fill-yellow-200 text-yellow-100' : 'fill-orange-500 text-orange-500'}`} />
                    <span>{partner.sharedStreak}g</span>
                  </div>
                </div>

                {/* Daily Progress Split & Nudge Button */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-[#2b3d45]">
                  <div className="flex items-center gap-2 text-[10px] font-black flex-wrap">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                      userDoneToday ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {userDoneToday ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      <span>Sen</span>
                    </span>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${
                      partner.partnerDoneToday ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'
                    }`}>
                      {partner.partnerDoneToday ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      <span>{partner.name.split(' ')[0]}</span>
                    </span>
                  </div>

                  <button
                    onClick={() => handleNudgePartner(partner)}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FFC700] to-[#FF9500] text-slate-950 font-black text-[11px] border-b-2 border-[#CC7700] duo-press flex items-center gap-1 shadow-2xs"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    <span>{partner.partnerDoneToday ? 'Tebrik Dürt 🐾' : 'Dürt 🐾'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Invite Friend / Share My Code */}
        <div className="bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-950/40 dark:to-slate-900 rounded-3xl p-4 border border-indigo-200 dark:border-indigo-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black text-indigo-950 dark:text-indigo-200 uppercase">
              🔑 Senin Ortak Seri Kodun
            </span>
            <span className="font-mono font-black text-sm text-indigo-700 dark:text-indigo-300 bg-white dark:bg-slate-800 px-2.5 py-0.5 rounded-lg border border-indigo-200">
              {myInviteCode}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleCopyInvite}
              className="py-2 px-3 rounded-xl bg-white text-indigo-800 font-black text-xs border border-indigo-200 duo-press flex items-center justify-center gap-1.5"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Kopyalandı!' : 'Kodu Kopyala'}</span>
            </button>
            <button
              onClick={handleShareInvite}
              className="py-2 px-3 rounded-xl bg-indigo-600 text-white font-black text-xs border-b-2 border-indigo-800 duo-press flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>WhatsApp Davet</span>
            </button>
          </div>

          {/* Add Friend Code Input */}
          <div className="flex items-center gap-1.5 pt-1">
            <input
              type="text"
              value={friendCodeInput}
              onChange={(e) => setFriendCodeInput(e.target.value)}
              placeholder="Arkadaş kodu veya adı (örn: KZ-9104)"
              className="flex-1 px-3 py-2 rounded-xl bg-white border border-indigo-200 text-xs font-bold text-slate-900 outline-none focus:border-indigo-500"
            />
            <button
              onClick={handleAddByCode}
              className="px-3 py-2 rounded-xl bg-emerald-600 text-white font-black text-xs border-b-2 border-emerald-800 duo-press flex items-center gap-1"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Ekle</span>
            </button>
          </div>
        </div>

        {/* Suggested Study Buddies */}
        {SUGGESTED_STUDY_BUDDIES.some((b) => !partners.some((p) => p.id === b.id)) && (
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Önerilen Çalışma Arkadaşları</span>
            </span>
            <div className="space-y-1.5">
              {SUGGESTED_STUDY_BUDDIES.filter((b) => !partners.some((p) => p.id === b.id)).map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between bg-white dark:bg-[#1a2c35] px-3 py-2 rounded-2xl border border-slate-200 dark:border-[#2b3d45]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <KnowzaAvatar size="xs" costume={b.costume} />
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 dark:text-white truncate">{b.name}</p>
                      <p className="text-[10px] font-bold text-slate-400 truncate">{b.targetExam}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => handleAddSuggested(b)}
                    className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 font-black text-[11px] duo-press"
                  >
                    + Ortak Seri
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
