import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import { COURSES } from '../data/coursesData';
import { CourseCategory, Lesson, QuickToolId } from '../types';
import { getDisplayIdentity } from '../utils/accountStorage';
import { QUICK_TOOL_MAP } from '../data/quickToolsData';
import {
  Flame,
  Settings,
  Play,
  Sparkles,
  ChevronRight,
  Trophy,
  Swords,
  BookOpen,
  FileText,
  Clock,
  Bot,
  Code2,
  CheckCircle2,
  Layers,
  GraduationCap,
  X,
  Gem,
  Music,
  VolumeX,
  ShoppingBag,
  Compass,
  ArrowRight,
  Sun,
  Moon,
  Gift
} from 'lucide-react';
import { sound } from '../utils/audio';
import { useDarkMode } from '../utils/theme';
import { KnowzaTab } from './KnowzaBottomNav';
import { KnowzaAvatar } from './KnowzaAvatar';
import { BearReaction } from './KnowzaBearModel';
import { KnowzaTestLogo } from './KnowzaTestLogo';
import { KnowzaWrappedModal } from './KnowzaWrappedModal';
import { LuckyWheelModal } from './LuckyWheelModal';
import { FriendStreakModal } from './FriendStreakModal';
import { KnowzaReferralModal } from './KnowzaGrowthModals';
import { buildSpacedReviewLesson } from '../utils/spacedRepetition';
import { getLocalizedTrack } from '../i18n/locale';
import { getCourseForRegion } from '../data/regionalCoursesData';
import { loadCachedOfficialManifest, OfficialSyncManifest, syncOfficialTests } from '../utils/officialSync';
import { getStreakTier } from '../utils/streakTiers';
import { generateDynamicAiLesson } from '../utils/geminiService';

interface KnowzaHomeProps {
  onStartQuiz: (subject: string) => void;
  onOpenLevelUp: () => void;
  onOpenSettings: () => void;
  onNavigateTab: (tab: KnowzaTab) => void;
  onOpenOnboarding?: () => void;
}

export const KnowzaHome: React.FC<KnowzaHomeProps> = ({
  onStartQuiz,
  onOpenLevelUp,
  onOpenSettings,
  onNavigateTab,
  onOpenOnboarding
}) => {
  const { stats, selectedCourseId, setSelectedCourseId, startLesson, regionCode } = useGame();
  const [showAllCategoriesModal, setShowAllCategoriesModal] = useState(false);
  const [showStreakSheet, setShowStreakSheet] = useState(false);
  const [showWrappedModal, setShowWrappedModal] = useState(false);
  const [showLuckyWheel, setShowLuckyWheel] = useState(false);
  const [showFriendStreakModal, setShowFriendStreakModal] = useState(false);
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [showTopicGuideModal, setShowTopicGuideModal] = useState(false);
  const [showMoreTools, setShowMoreTools] = useState(false);
  const [isGeneratingAiTest, setIsGeneratingAiTest] = useState(false);
  const [manualBearIdx, setManualBearIdx] = useState<number | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(() => sound.getBgmEnabled());
  const [isDark, toggleDarkMode] = useDarkMode();
  const [officialManifest, setOfficialManifest] = useState<OfficialSyncManifest | null>(() =>
    loadCachedOfficialManifest()
  );
  const [preferredQuestionCount, setPreferredQuestionCount] = useState<0 | 5 | 10 | 15 | 20>(0);

  React.useEffect(() => {
    let active = true;
    syncOfficialTests().then((manifest) => {
      if (active && manifest) setOfficialManifest(manifest);
    });
    return () => {
      active = false;
    };
  }, [regionCode]);

  // Dynamic user level calculation (Starts at Level 1 with 0 XP)
  const userLevel = Math.max(1, Math.floor((stats.xp || 0) / 100) + 1);

  // Available categories with country-localized metadata
  const rawCategories: { id: CourseCategory; icon: string; color: string }[] = [
    { id: 'yks', icon: '🎓', color: 'from-amber-500 to-orange-500' },
    { id: 'satranc', icon: '♟️', color: 'from-slate-800 to-amber-600' },
    { id: 'ehliyet', icon: '🚗', color: 'from-rose-500 to-red-600' },
    { id: 'dil', icon: '🇬🇧', color: 'from-cyan-500 to-blue-600' },
    { id: 'dil_alm', icon: '🇩🇪', color: 'from-yellow-500 to-amber-600' },
    { id: 'dil_fra', icon: '🇫🇷', color: 'from-indigo-500 to-blue-600' },
    { id: 'dil_isp', icon: '🇪🇸', color: 'from-orange-500 to-red-600' },
    { id: 'dil_bos', icon: '🇧🇦', color: 'from-blue-600 to-indigo-700' },
    { id: 'lgs', icon: '📚', color: 'from-blue-500 to-indigo-500' },
    { id: 'kpss', icon: '🏛️', color: 'from-emerald-500 to-teal-600' },
    { id: 'kodlama', icon: '💻', color: 'from-purple-500 to-pink-500' }
  ];
  const categories = rawCategories.map((c) => {
    const loc = getLocalizedTrack(c.id, regionCode);
    return { ...c, name: loc.title, badge: loc.badge };
  });

  // User's target category takes priority in ordering
  const userTargetGoal = stats.targetGoal || 'yks';
  const prioritizedCategories = [...categories].sort((a, b) => {
    if (a.id === userTargetGoal) return -1;
    if (b.id === userTargetGoal) return 1;
    return 0;
  });

  // Active course data localized by country + auto-synced official updates
  const currentCourse = getCourseForRegion(selectedCourseId, regionCode, officialManifest);
  const allUnits = currentCourse?.units || [];
  
  // Real playable lessons with actual questions (Zero 0-question lessons!)
  const primaryUnit = allUnits[0];
  const playableLessons: Lesson[] = allUnits
    .flatMap((u) => u.lessons)
    .filter((l) => l.questions && l.questions.length > 0);
  
  const primaryLesson: Lesson | undefined = playableLessons[0];
  const otherLessons: Lesson[] = playableLessons.slice(1, 7);

  const handleLaunchLesson = (lesson: Lesson) => {
    sound.playClick();
    if (!preferredQuestionCount || preferredQuestionCount === lesson.questions.length) {
      startLesson(lesson);
      return;
    }
    const targetCount = preferredQuestionCount;
    if (lesson.questions.length > targetCount) {
      startLesson({
        ...lesson,
        questions: lesson.questions.slice(0, targetCount),
      });
      return;
    }
    const seenIds = new Set(lesson.questions.map((q) => q.id));
    const poolExtras = playableLessons
      .flatMap((l) => l.questions)
      .filter((q) => !seenIds.has(q.id));
    const merged = [...lesson.questions, ...poolExtras].slice(0, targetCount);
    startLesson({
      ...lesson,
      questions: merged,
    });
  };

  const handleLaunchAiDynamicTest = async () => {
    if (isGeneratingAiTest) return;
    sound.playClick();
    setIsGeneratingAiTest(true);
    try {
      const dynamicLesson = await generateDynamicAiLesson(
        currentCourse.id,
        primaryLesson?.title || currentCourse.name,
        playableLessons
      );
      startLesson(dynamicLesson);
    } finally {
      setIsGeneratingAiTest(false);
    }
  };

  const currentStreak = stats.streak ?? 0;
  const streakTier = getStreakTier(currentStreak);
  const nowDate = new Date();
  const localTodayIso = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
  const isTodayDone = stats.lastActiveDate === localTodayIso;
  const currentHour = nowDate.getHours();
  const freezeCount = stats.inventory?.streakFreeze || 0;

  const autoBearReaction: BearReaction = isTodayDone
    ? currentHour >= 22
      ? 'sleeping'
      : 'celebrating'
    : currentHour >= 21
    ? 'melting'
    : currentHour >= 17
    ? 'angry'
    : freezeCount > 0 && currentStreak > 0
    ? 'frozen'
    : currentHour >= 11 && currentStreak > 0
    ? 'pleading'
    : 'normal';

  const displayIdentity = getDisplayIdentity(stats);
  const interactiveReactions: { reaction: BearReaction; label: string; quote: string }[] = [
    { reaction: 'fire_streak', label: '🔥 Süper Seri', quote: `Ateş gibisin ${displayIdentity.handle}! 🔥 3 soru üst üste bil, süper seri bonusunu kap!` },
    { reaction: 'celebrating', label: '🎉 Kutlama', quote: `Şampiyon enerjisi! 🎉 Bugün yeni rekor kırmaya hazır mıyız?` },
    { reaction: 'confident', label: '😎 Özgüven', quote: `Bu sınav bizim işimiz ${displayIdentity.handle}! 😎 Konu özetine göz at ve başla!` },
    { reaction: 'thinking', label: '🤔 Düşünen', quote: `Hmm... Takıldığın soru olursa fotoğrafını çek, adım adım çözelim! 🤔` },
    { reaction: 'shocked', label: '😱 Şaşkın', quote: `Eyvah! Yanlış yaptığın soruları sakın dert etme, Akıllı Tekrar'a kaydediyorum! 😱` },
    { reaction: 'pleading', label: '🥺 Yalvaran', quote: `Lütfen bugün beni unutma ${displayIdentity.handle}... 🥺 Sadece 3 dakikalık 1 test!` },
    { reaction: 'angry', label: '😠 Trip Modu', quote: `Kollarımı bağladım bekliyorum ${displayIdentity.handle}! 😠 Hadi seriyi koruyalım!` },
    { reaction: 'melting', label: '🫠 Eriyen', quote: `Gece yarısına kalmadan yetiş! 🫠 Serimiz erimesin!` },
    { reaction: 'frozen', label: '🥶 Buz Korumalı', quote: `Buz kalkanım hazır ama biz yine de ateşli serimizi sürdürelim! 🧊` },
    { reaction: 'sleeping', label: '😴 Uyku Modu', quote: `Zzz... 😴 Hedefini bitirdiğinde gönül rahatlığıyla uyurum!` },
  ];

  const activeManualBear = manualBearIdx !== null ? interactiveReactions[manualBearIdx] : null;
  const heroBearReaction: BearReaction = activeManualBear ? activeManualBear.reaction : autoBearReaction;

  const currentGems = stats.gems ?? 0;
  const formattedGems =
    currentGems >= 10000
      ? `${(currentGems / 1000).toFixed(currentGems >= 99000 ? 0 : 1)}k`
      : String(currentGems);

  const preferredToolIds: QuickToolId[] =
    stats.preferredQuickTools && stats.preferredQuickTools.length > 0
      ? stats.preferredQuickTools.slice(0, 4)
      : ['tests', 'duel', 'exams', 'aicoach'];

  const handleQuickToolPress = (toolId: QuickToolId) => {
    sound.playClick();
    if (toolId === 'tests') {
      if (primaryLesson) {
        handleLaunchLesson(primaryLesson);
      } else {
        onStartQuiz(currentCourse.name);
      }
      return;
    }
    onNavigateTab(toolId);
  };

  const getQuickToolSubtext = (toolId: QuickToolId): string => {
    switch (toolId) {
      case 'tests':
        return primaryLesson ? `${primaryLesson.questions.length} Soru • Hazır` : 'Hemen Başla';
      case 'duel':
        return `${stats.eloRating || 1200} ELO • Canlı`;
      case 'chess':
        return `${stats.chessElo || 1000} ELO • Canlı & AI`;
      case 'exams':
        return 'MEB & ÖSYM Simülasyon';
      case 'aicoach':
        return '7/24 AI Destek';
      case 'errors':
        return `${stats.errorList?.length || 0} Kayıtlı Soru`;
      case 'countdown':
        return 'Gün & Saat Sayacı';
      case 'widgets':
        return 'Canlı Seri & Ders Widgetları';
      default:
        return QUICK_TOOL_MAP[toolId]?.subtitle || 'Hızlı Giriş';
    }
  };

  return (
    <div className="flex-1 w-full px-4 py-4 space-y-4 pb-36 select-none animate-fade overflow-x-hidden">
      
      {/* ================= TOP HEADER BAR ================= */}
      <div className="flex items-center justify-between gap-2 pt-[max(0.25rem,env(safe-area-inset-top))]">
        {/* User Profile Pill */}
        <div
          onClick={() => onNavigateTab('profile')}
          className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer group active:scale-95 transition-all"
        >
          <div className="flex-shrink-0 p-1.5 mr-0.5 relative z-0">
            <KnowzaAvatar
              size="md"
              costume={stats.selectedCostume}
              customBear={stats.customBear}
              frameId={stats.equippedAvatarFrame ?? 'none'}
            />
          </div>
          <div className="min-w-0 flex-1 relative z-10">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[10px] font-bold text-[#8C7A5E] block leading-none truncate">
                {displayIdentity.secondary || (stats.authProvider === 'google' ? 'Google Hesabı' : 'Kayıtlı Hesap')}
              </span>
              {stats.isFounder && (
                <span className="bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider shadow-xs flex-shrink-0">
                  KURUCU
                </span>
              )}
              {stats.isPro && !stats.isFounder && (
                <span className="bg-amber-300 text-slate-950 text-[8px] font-black px-1.5 py-0.5 rounded-full uppercase tracking-wider flex-shrink-0">
                  PRO
                </span>
              )}
            </div>
            <h2 className="text-sm sm:text-base font-black text-[#2A1E00] flex items-center gap-1 leading-snug truncate mt-0.5">
              <span className="truncate">{displayIdentity.primary}</span>
              <span className="text-xs flex-shrink-0">👑</span>
            </h2>
          </div>
        </div>

        {/* Right Compact Action Pills: Gems, Streak & Settings */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {/* Gems & Direct Shop Pill */}
          <button
            onClick={() => {
              sound.playClick();
              onNavigateTab('shop');
            }}
            className="flex items-center gap-1 bg-[#EBF5FF] border border-[#BCE1FE] px-2 py-1.5 rounded-2xl text-[#1C8BD6] font-black text-xs shadow-xs hover:scale-105 active:scale-95 transition"
            title="Knowza Mağaza & Elmaslar"
          >
            <Gem className="w-3.5 h-3.5 fill-[#1CB0F6] text-[#1CB0F6] flex-shrink-0" />
            <span>{formattedGems}</span>
          </button>

          {/* Dynamic Evolving Streak Pill */}
          <button
            onClick={() => {
              sound.playClick();
              setShowStreakSheet((v) => !v);
            }}
            className={`flex items-center gap-1 ${streakTier.pillBg} border ${streakTier.pillBorder} px-2.5 py-1.5 rounded-2xl ${streakTier.pillText} font-black text-xs shadow-xs hover:scale-105 active:scale-95 transition`}
            title={streakTier.titleTr}
          >
            <Flame className={`w-3.5 h-3.5 ${streakTier.flameFill} flex-shrink-0`} />
            <span>{currentStreak}g</span>
          </button>

          {/* Music Toggle (hidden on ultra-narrow screens, available in Settings) */}
          <button
            onClick={() => {
              const bgmOn = sound.toggleBgm();
              setIsMusicPlaying(bgmOn);
            }}
            className={`hidden sm:flex w-8 h-8 rounded-2xl border items-center justify-center transition-all active:scale-90 shadow-xs ${
              isMusicPlaying
                ? 'bg-amber-100 border-amber-300 text-amber-900 shadow-sm'
                : 'bg-white border-[#F2E8D5] text-[#A0988A] hover:text-[#70685A]'
            }`}
            title={isMusicPlaying ? 'Müziği Duraklat' : 'Çalışma Müziğini Başlat 🎵'}
          >
            {isMusicPlaying ? <Music className="w-3.5 h-3.5 text-amber-600" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>

          {/* Settings / Theme Button */}
          <button
            onClick={() => {
              sound.playClick();
              onOpenSettings();
            }}
            className="w-8 h-8 rounded-2xl bg-white border border-[#F2E8D5] flex items-center justify-center text-[#70685A] hover:text-[#2A1E00] hover:bg-[#FFF9EC] shadow-xs active:scale-90 transition-all"
            title="Ayarlar & Profil"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ================= STREAK INFO BANNER (ON TAP) ================= */}
      {showStreakSheet && (
        <div className="bg-gradient-to-r from-orange-50 to-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 shadow-sm flex items-center justify-between gap-3 animate-fade">
          <div className="space-y-0.5 text-left">
            <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
              <span>{streakTier.emoji} {streakTier.titleTr}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-amber-200/80 text-[10px]">
                {currentStreak} Gün
              </span>
            </div>
            <p className="text-[11px] font-bold text-amber-900/80 leading-snug">
              {currentStreak === 0
                ? 'Bugün ilk dersini veya testini bitirdiğinde serin anında 1 güne çıkar! 🔥'
                : `Harika gidiyorsun! Elinde ${stats.inventory?.streakFreeze || 0} Seri Dondurma ve yılda ${Math.max(0, 3 - (stats.streakRestoresUsed || 0))} Kurtarma hakkı var.`}
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={() => {
                setShowStreakSheet(false);
                setShowFriendStreakModal(true);
              }}
              className="text-xs font-black text-white bg-orange-500 px-2.5 py-1.5 rounded-xl border-b-2 border-orange-700 duo-press"
            >
              Ortak Seri 🔥
            </button>
            <button
              onClick={() => setShowStreakSheet(false)}
              className="text-xs font-black text-amber-800 bg-white/80 px-2.5 py-1.5 rounded-xl border border-amber-200"
            >
              Tamam
            </button>
          </div>
        </div>
      )}

      {/* ================= BESPOKE 3D MASCOT HERO CARD ================= */}
      <div className="bg-gradient-to-br from-[#FFFDF6] via-[#FFF5DE] to-[#FFEAB6] rounded-[28px] p-4 sm:p-5 border-2 border-[#FFDA85] shadow-[0_10px_26px_rgba(255,184,0,0.18)] relative overflow-hidden">
        
        {/* Soft Background Radial Light */}
        <div className="absolute -top-12 -right-12 w-44 h-44 bg-amber-400/20 rounded-full pointer-events-none" />

        <div className="flex items-center justify-between gap-3 relative z-10">
          
          {/* Left Column: Companion Speech & Progress */}
          <div className="flex-1 space-y-2">
            
            {/* Top Companion Pill */}
            <div className="inline-flex items-center gap-1.5 bg-white/90 border border-amber-300/80 px-2.5 py-0.5 rounded-full text-[10px] font-black text-amber-900 shadow-xs">
              <Sparkles className="w-3 h-3 text-amber-600 fill-amber-400" />
              <span>2026 Sınav Koçun Yanında</span>
            </div>

            {/* Mascot Speech Bubble */}
            <div
              key={heroBearReaction}
              className="bg-white/95 rounded-2xl p-2.5 border border-amber-200 shadow-xs text-left relative animate-duo-slide-in"
            >
              {activeManualBear && (
                <span className="inline-block text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 mb-1">
                  {activeManualBear.label}
                </span>
              )}
              <p className="text-xs font-black text-slate-800 leading-snug">
                {activeManualBear
                  ? activeManualBear.quote
                  : heroBearReaction === 'sleeping'
                  ? `İyi geceler ${displayIdentity.handle}! 😴 Bugünün hedefi tamam, serin güvende.`
                  : heroBearReaction === 'celebrating' || heroBearReaction === 'happy'
                  ? `Harikasın ${displayIdentity.handle}! 🎉 Bugünkü serini tamamladın (${currentStreak} gün 🔥)!`
                  : heroBearReaction === 'melting'
                  ? `${displayIdentity.handle}, seri eriyor! 🫠 Gece yarısına az kaldı, hemen 1 test çöz!`
                  : heroBearReaction === 'angry'
                  ? `${displayIdentity.handle}! 😠 Akşam oldu, hâlâ bugünkü testini çözmedin mi?`
                  : heroBearReaction === 'frozen'
                  ? `Buz koruman aktif ${displayIdentity.handle} 🧊 Ama yine de 1 test çözüp serini ısıtalım!`
                  : heroBearReaction === 'pleading'
                  ? `3 dakikan var mı ${displayIdentity.handle}? 🥺 ${currentStreak} günlük serini birlikte koruyalım!`
                  : currentStreak === 0
                  ? `Selam ${displayIdentity.handle}! 🎓 Bugün senin ilk günün. İlk testini çözüp serini 1 güne çıkaralım mı?`
                  : `Harikasın ${displayIdentity.handle}! 🔥 ${currentStreak} gündür aralıksız çalışıyorsun. Bugünün hedefini tamamla!`}
              </p>
            </div>

            {/* Daily Real Progress & Action */}
            <div className="flex items-center gap-2 pt-0.5">
              {primaryLesson && (
                <button
                  onClick={() => handleLaunchLesson(primaryLesson)}
                  className="px-3 py-2 bg-gradient-to-r from-[#FFC700] via-[#FFB800] to-[#FFA000] text-slate-950 font-black text-xs rounded-xl border-b-3 border-[#D99000] active:border-b-0 active:translate-y-0.5 shadow-sm transition flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-slate-950" />
                  <span>{currentStreak === 0 ? 'İlk Testi Çöz 🚀' : 'Dersine Başla ⚡'}</span>
                </button>
              )}

              <button
                onClick={() => onNavigateTab('aicoach')}
                className="px-2.5 py-2 bg-white/90 hover:bg-white text-slate-800 font-extrabold text-[11px] rounded-xl border border-amber-200 shadow-xs transition flex items-center gap-1"
              >
                <Bot className="w-3.5 h-3.5 text-indigo-600" />
                <span>AI Koç</span>
              </button>
            </div>

          </div>

          {/* Right Column: Reactive 3D Mascot with Illuminated Golden Pedestal */}
          <div className="relative w-28 sm:w-32 flex flex-col items-center justify-center flex-shrink-0">
            <div className="absolute bottom-0 w-24 sm:w-28 h-7 bg-amber-400/35 rounded-[100%] border border-amber-300/60" />

            <div
              onClick={() => {
                sound.playClick();
                setManualBearIdx((prev) => {
                  if (prev === null) return 0;
                  if (prev + 1 >= interactiveReactions.length) return null;
                  return prev + 1;
                });
              }}
              className="relative z-10 duo-press cursor-pointer pb-1"
              title="3D Knowza Ayıcığı - Dokun ve İfadesini Değiştir!"
            >
              <KnowzaAvatar
                size="xl"
                animate={
                  heroBearReaction === 'celebrating' || heroBearReaction === 'fire_streak'
                    ? 'dance'
                    : heroBearReaction === 'happy'
                    ? 'bounce'
                    : heroBearReaction === 'angry' || heroBearReaction === 'melting'
                    ? 'wiggle'
                    : false
                }
                costume={stats.selectedCostume}
                frameId={stats.equippedAvatarFrame ?? 'none'}
                customBear={stats.customBear}
                reaction={heroBearReaction}
              />
            </div>

            {/* Real Streak Badge Pill + Tap Hint */}
            <div className="relative z-20 -mt-2 bg-slate-900 text-amber-400 font-black text-[9px] px-2 py-0.5 rounded-full border border-amber-400/50 shadow-xs flex items-center gap-1">
              <Flame className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
              <span>{currentStreak} Gün • 🐾 Dokun</span>
            </div>
          </div>

        </div>

      </div>

      {/* ================= UNUTMA EĞRİSİ TEKRAR VEYA KONU ÖZETİ (TEK AKILLI KART) ================= */}
      {(stats.errorList?.length || 0) > 0 ? (
        <div
          onClick={() => {
            sound.playClick();
            const review = buildSpacedReviewLesson(stats.errorList);
            if (review) startLesson(review);
          }}
          className="bg-gradient-to-r from-rose-600 via-pink-600 to-orange-500 rounded-3xl p-3.5 text-white shadow-md flex items-center justify-between gap-3 cursor-pointer active:scale-98 transition"
        >
          <div className="min-w-0 flex-1">
            <span className="inline-block text-[9px] font-black uppercase tracking-wider bg-black/25 px-2 py-0.5 rounded-full mb-1">
              🧠 AKILLI HATA TEKRARI
            </span>
            <h4 className="text-xs sm:text-sm font-black leading-tight">
              Kaçırdığın {stats.errorList.length} Soruyu Tekrar Çöz (+40 XP)
            </h4>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white text-rose-600 flex items-center justify-center flex-shrink-0 shadow-sm font-black">
            <Play className="w-4 h-4 fill-rose-600 ml-0.5" />
          </div>
        </div>
      ) : primaryLesson ? (
        <div
          onClick={() => {
            sound.playClick();
            setShowTopicGuideModal(true);
          }}
          className="bg-gradient-to-r from-indigo-600 via-blue-600 to-cyan-600 rounded-3xl p-3.5 text-white shadow-md flex items-center justify-between gap-3 cursor-pointer active:scale-98 transition"
        >
          <div className="min-w-0 flex-1">
            <span className="inline-block text-[9px] font-black uppercase tracking-wider bg-black/25 px-2 py-0.5 rounded-full mb-1">
              📘 ÖZEL KONU ÖZETİ
            </span>
            <h4 className="text-xs sm:text-sm font-black leading-tight truncate">
              {primaryLesson.title} — Önce Kurallara Göz At
            </h4>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center flex-shrink-0">
            <BookOpen className="w-4 h-4 text-white" />
          </div>
        </div>
      ) : null}

      {/* Arkadaşını Davet Et (+250 💎) Hızlı Banner */}
      <button
        onClick={() => setShowReferralModal(true)}
        className="w-full mb-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 hover:brightness-105 text-white rounded-3xl p-3.5 shadow-md border-b-4 border-indigo-900/40 flex items-center justify-between gap-3 text-left transition-all active:translate-y-0.5"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black truncate">Arkadaşını Davet Et, +250 💎 Kazan!</div>
            <div className="text-[11px] font-bold text-white/85 truncate">
              Davet kodunu paylaş veya arkadaş kodunu gir
            </div>
          </div>
        </div>
        <span className="px-3 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs shrink-0 shadow">
          Paylaş
        </span>
      </button>

      {/* ================= SINAV VE KATEGORİ SEÇİCİ ================= */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-black uppercase text-[#8C7A5E] tracking-wider flex items-center gap-1.5 truncate">
              <GraduationCap className="w-4 h-4 text-[#FFB800] flex-shrink-0" />
              Sınav / Alan Seç
            </span>
            {stats.targetGoal && (
              <span className="text-[9px] font-black bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full whitespace-nowrap">
                {categories.find(c => c.id === stats.targetGoal)?.badge || 'Seçildi'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {onOpenOnboarding && (
              <button
                onClick={onOpenOnboarding}
                className="text-xs font-black text-[#FFB800] hover:underline cursor-pointer flex items-center gap-1"
                title="Hedef Tercihlerini Değiştir"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Hedef</span>
              </button>
            )}
            <button
              onClick={() => setShowAllCategoriesModal(true)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              Tümü
            </button>
          </div>
        </div>

        {/* Category Horizontal Scroll Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none -mx-4 px-4 pr-4">
          {prioritizedCategories.map((cat) => {
            const isSelected = selectedCourseId === cat.id;
            const isTarget = stats.targetGoal === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setSelectedCourseId(cat.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl whitespace-nowrap text-xs font-black transition-all active:scale-95 border-2 relative ${
                  isSelected
                    ? 'bg-[#FFB800] border-[#D99000] text-[#2A1E00] shadow-sm'
                    : 'bg-white border-[#F2E8D5] text-[#70685A] hover:bg-[#FFFDF7]'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.name}</span>
                {isTarget && (
                  <span className={`text-[8px] font-black px-1 rounded uppercase ${
                    isSelected ? 'bg-black/20 text-[#2A1E00]' : 'bg-amber-100 text-amber-900'
                  }`}>
                    Hedef
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= BUGÜNÜN DERSLERİ & AI GÜNCEL TEST ================= */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-black text-[#2A1E00] truncate">
                {currentCourse?.name || 'Bugünün Dersleri'}
              </h3>
              {officialManifest?.version && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 border border-emerald-300 text-[9px] font-black text-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Canlı v{officialManifest.version}</span>
                </span>
              )}
            </div>
          </div>
          <button
            onClick={() => setShowAllCategoriesModal(true)}
            className="text-xs font-black text-[#FFB800] hover:underline whitespace-nowrap flex-shrink-0"
          >
            Tüm Testler ({playableLessons.length})
          </button>
        </div>

        {/* Custom Test Question Count Picker */}
        <div className="flex items-center justify-between gap-2 bg-white border border-[#F2E8D5] rounded-2xl px-3 py-2 shadow-xs">
          <span className="text-[11px] font-black text-[#2A1E00] whitespace-nowrap">
            📝 Test Soru Sayısı:
          </span>
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {([
              { val: 0, label: 'Standart' },
              { val: 5, label: '5' },
              { val: 10, label: '10' },
              { val: 15, label: '15' },
              { val: 20, label: '20' },
            ] as const).map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => {
                  sound.playClick();
                  setPreferredQuestionCount(opt.val);
                }}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-black transition whitespace-nowrap ${
                  preferredQuestionCount === opt.val
                    ? 'bg-[#FFB800] text-slate-950 shadow-xs'
                    : 'bg-amber-50/70 text-[#8C7A5E] hover:bg-amber-100'
                }`}
              >
                {opt.label}{opt.val > 0 ? ' Soru' : ''}
              </button>
            ))}
          </div>
        </div>

        {/* Featured Primary Subject Card */}
        {primaryLesson ? (
          <div
            onClick={() => handleLaunchLesson(primaryLesson)}
            className="bg-white rounded-3xl p-4 border-2 border-[#FFE2A3] hover:border-[#FFB800] shadow-[0_8px_24px_rgba(255,184,0,0.1)] flex items-center justify-between cursor-pointer active:scale-98 transition-all group"
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1 pr-2">
              <div className="group-hover:scale-105 transition-transform flex-shrink-0">
                <KnowzaTestLogo variant={currentCourse.id} size="md" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="inline-flex items-center gap-1 bg-amber-100 px-2 py-0.5 rounded-full text-[10px] font-black text-amber-900 mb-0.5">
                  <Sparkles className="w-3 h-3 text-[#FFB800]" />
                  <span>+{primaryLesson.xpReward} XP</span>
                </div>
                <h4 className="text-sm font-black text-[#2A1E00] line-clamp-2 leading-snug">
                  {primaryLesson.title}
                </h4>
                <p className="text-[10px] font-bold text-[#8C7A5E] truncate mt-0.5">
                  {primaryUnit?.title || 'Temel Seviye'}
                </p>
              </div>
            </div>

            {/* Golden Circle Play Button */}
            <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#FFB800] to-[#FFD54F] border-b-4 border-[#D99000] flex items-center justify-center text-[#2A1E00] shadow-md group-hover:scale-110 active:border-b-0 active:translate-y-1 transition-all flex-shrink-0">
              <Play className="w-4 h-4 fill-[#2A1E00] ml-0.5" />
            </div>
          </div>
        ) : null}

        {/* AI Dynamic Up-to-Date Test Generator Button */}
        <button
          onClick={() => void handleLaunchAiDynamicTest()}
          disabled={isGeneratingAiTest}
          className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 text-white font-black text-xs shadow-md border-b-4 border-indigo-800 active:border-b-0 active:translate-y-0.5 transition flex items-center justify-between gap-2 disabled:opacity-75"
        >
          <span className="flex items-center gap-2 truncate">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="truncate">
              {isGeneratingAiTest
                ? 'AI güncel 5 soruluk test hazırlıyor...'
                : `AI ile Güncel ${currentCourse?.name || ''} Testi Üret (+60 XP)`}
            </span>
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] shrink-0">
            {isGeneratingAiTest ? '⏳' : 'YENİ ✨'}
          </span>
        </button>

        {/* Secondary Real Lessons Grid */}
        <div className="grid grid-cols-2 gap-2">
          {otherLessons.slice(0, 4).map((lesson, idx) => (
            <button
              key={lesson.id}
              onClick={() => handleLaunchLesson(lesson)}
              className="bg-white p-3 rounded-2xl border border-[#F2E8D5] hover:border-[#FFB800] hover:bg-[#FFFDF7] shadow-xs flex flex-col justify-between text-left transition-all active:scale-95 h-24"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <span className="text-[9px] font-black text-[#FFB800] uppercase tracking-wider flex items-center gap-1">
                    <span>Bölüm {idx + 2} • +{lesson.xpReward} XP</span>
                    {lesson.id.startsWith('sync-') && (
                      <span className="px-1 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[8px]">CANLI</span>
                    )}
                  </span>
                  <span className="font-black text-xs text-[#2A1E00] line-clamp-2 mt-0.5 leading-tight">
                    {lesson.title}
                  </span>
                </div>
                <KnowzaTestLogo variant={currentCourse.id} size="sm" className="scale-90 -mr-1 -mt-0.5" />
              </div>
              <div className="flex items-center justify-between text-[10px] font-bold text-amber-600 mt-1">
                <span>{lesson.questions.length} Soru</span>
                <span className="text-xs">Çöz ►</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ================= SADELEŞTİRİLMİŞ MODLAR & ARAÇLAR ================= */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-[#2A1E00] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#FFB800]" />
            <span>Çalışma & Rekabet</span>
          </h3>
          <button
            onClick={() => {
              sound.playClick();
              setShowMoreTools((v) => !v);
            }}
            className="text-xs font-black text-amber-700 hover:underline"
          >
            {showMoreTools ? 'Daha Az ▲' : 'Diğer Araçlar ▼'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => onNavigateTab('exams')}
            className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-2xl p-3.5 text-white shadow-md text-left flex flex-col justify-between h-24 active:scale-95 transition-all"
          >
            <div>
              <h5 className="font-black text-sm leading-tight">Denemeler 📝</h5>
              <p className="text-[10px] text-white/80 font-bold mt-0.5">2026 TYT / KPSS / LGS</p>
            </div>
            <span className="text-[10px] font-black self-end bg-black/20 px-2 py-0.5 rounded-md">Süreli ⏱️</span>
          </button>

          <button
            onClick={() => onNavigateTab('duel')}
            className="bg-gradient-to-br from-rose-500 to-orange-500 rounded-2xl p-3.5 text-white shadow-md text-left flex flex-col justify-between h-24 active:scale-95 transition-all"
          >
            <div>
              <h5 className="font-black text-sm leading-tight">1v1 Düello ⚔️</h5>
              <p className="text-[10px] text-white/80 font-bold mt-0.5">Canlı Bilgi Ligi</p>
            </div>
            <span className="text-[10px] font-black self-end bg-black/20 px-2 py-0.5 rounded-md">👑 {stats.eloRating || 1000} ELO</span>
          </button>

          <button
            onClick={() => onNavigateTab('chess')}
            className="col-span-2 bg-gradient-to-r from-slate-900 via-[#1E293B] to-amber-800 rounded-2xl p-3.5 text-white shadow-md text-left flex items-center justify-between gap-3 active:scale-95 transition-all border border-amber-400/30"
          >
            <div>
              <span className="inline-block text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 mb-1">
                YENİ MOD • EĞİTİM + AI + ONLİNE
              </span>
              <h5 className="font-black text-sm leading-tight">Satranç Arena &amp; Eğitim ♟️</h5>
              <p className="text-[10px] text-slate-300 font-bold mt-0.5">
                Taktik bulmacalar, AI Büyükusta maçı &amp; 1v1 canlı oda!
              </p>
            </div>
            <span className="text-xs font-black bg-white/15 px-3 py-1.5 rounded-xl border border-white/15 shrink-0">
              ♟️ {stats.chessElo || 1000} ELO
            </span>
          </button>

          <button
            onClick={() => onNavigateTab('kahoot')}
            className="bg-gradient-to-br from-purple-600 to-indigo-700 rounded-2xl p-3.5 text-white shadow-md text-left flex flex-col justify-between h-24 active:scale-95 transition-all"
          >
            <div>
              <h5 className="font-black text-sm leading-tight">Soru Arenası 🏆</h5>
              <p className="text-[10px] text-white/80 font-bold mt-0.5">Çok Oyunculu Oda</p>
            </div>
            <span className="text-[10px] font-black self-end bg-white/20 px-2 py-0.5 rounded-md">Canlı ▲●</span>
          </button>

          <button
            onClick={() => onNavigateTab('study')}
            className="bg-gradient-to-br from-blue-600 to-violet-700 rounded-2xl p-3.5 text-white shadow-md text-left flex flex-col justify-between h-24 active:scale-95 transition-all"
          >
            <div>
              <h5 className="font-black text-sm leading-tight">Ders Merkezi 📚</h5>
              <p className="text-[10px] text-white/80 font-bold mt-0.5">Konu Özeti & Formül</p>
            </div>
            <span className="text-[10px] font-black self-end bg-white/20 px-2 py-0.5 rounded-md">Telaffuz 🎙️</span>
          </button>
        </div>

        {/* Essential Compact 4 Tools Row */}
        <div className="grid grid-cols-4 gap-2 pt-0.5">
          <button
            onClick={() => onNavigateTab('errors')}
            className="bg-white p-2.5 rounded-2xl border border-amber-200/70 shadow-xs flex flex-col items-center text-center active:scale-95 transition"
          >
            <CheckCircle2 className="w-5 h-5 text-rose-500 mb-1" />
            <span className="text-[10px] font-black text-slate-800">Hatalarım</span>
          </button>

          <button
            onClick={() => onNavigateTab('reels')}
            className="bg-white p-2.5 rounded-2xl border border-amber-200/70 shadow-xs flex flex-col items-center text-center active:scale-95 transition"
          >
            <Play className="w-5 h-5 text-amber-500 mb-1" />
            <span className="text-[10px] font-black text-slate-800">Soru Kaydır</span>
          </button>

          <button
            onClick={() => {
              sound.playClick();
              setShowLuckyWheel(true);
            }}
            className="bg-white p-2.5 rounded-2xl border border-amber-200/70 shadow-xs flex flex-col items-center text-center active:scale-95 transition"
          >
            <Sparkles className="w-5 h-5 text-orange-500 mb-1" />
            <span className="text-[10px] font-black text-slate-800">Şans Çarkı</span>
          </button>

          <button
            onClick={() => onNavigateTab('codelab')}
            className="bg-white p-2.5 rounded-2xl border border-amber-200/70 shadow-xs flex flex-col items-center text-center active:scale-95 transition"
          >
            <Code2 className="w-5 h-5 text-purple-600 mb-1" />
            <span className="text-[10px] font-black text-slate-800">Kod Lab</span>
          </button>
        </div>

        {/* Collapsible Extra Tools (Keeps Home Clean Yet Everything Accessible!) */}
        {showMoreTools && (
          <div className="grid grid-cols-4 gap-2 animate-fade">
            <button
              onClick={() => onNavigateTab('countdown')}
              className="bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col items-center text-center active:scale-95 transition"
            >
              <Clock className="w-5 h-5 text-indigo-600 mb-1" />
              <span className="text-[10px] font-black text-slate-800">Sayaç</span>
            </button>

            <button
              onClick={() => {
                sound.playClick();
                setShowFriendStreakModal(true);
              }}
              className="bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col items-center text-center active:scale-95 transition"
            >
              <Flame className="w-5 h-5 text-orange-500 mb-1" />
              <span className="text-[10px] font-black text-slate-800">Ortak Seri</span>
            </button>

            <button
              onClick={() => {
                sound.playClick();
                setShowWrappedModal(true);
              }}
              className="bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col items-center text-center active:scale-95 transition"
            >
              <Trophy className="w-5 h-5 text-pink-600 mb-1" />
              <span className="text-[10px] font-black text-slate-800">Özetim</span>
            </button>

            <button
              onClick={() => onNavigateTab('widgets')}
              className="bg-white p-2.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col items-center text-center active:scale-95 transition"
            >
              <Layers className="w-5 h-5 text-amber-600 mb-1" />
              <span className="text-[10px] font-black text-slate-800">Widget</span>
            </button>
          </div>
        )}
      </div>

      {/* ================= TÜM DERSLER MODALI ================= */}
      {showAllCategoriesModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 animate-fade"
          onClick={() => setShowAllCategoriesModal(false)}
        >
          <div
            className="w-full max-w-md md:max-w-2xl bg-white rounded-t-[36px] sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto space-y-4 shadow-2xl border border-amber-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 flex items-center justify-center text-xl">
                  🎓
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base">Tüm Sınavlar & Testler</h3>
                  <p className="text-xs text-slate-500 font-semibold">Hedefine göre dersini seç ve hemen çöz</p>
                </div>
              </div>
              <button
                onClick={() => setShowAllCategoriesModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 font-black"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Courses List */}
            <div className="space-y-3 pt-1">
              {COURSES.map((course) => {
                const isSelected = selectedCourseId === course.id;
                const totalQuestions = course.units.reduce(
                  (sum, u) => sum + u.lessons.reduce((lSum, l) => lSum + l.questions.length, 0),
                  0
                );

                return (
                  <div
                    key={course.id}
                    className={`p-3.5 rounded-3xl border-2 transition-all ${
                      isSelected
                        ? 'border-[#FFB800] bg-amber-50/70 shadow-sm'
                        : 'border-slate-100 hover:border-amber-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{course.icon}</span>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-black text-sm text-slate-900">{course.name}</h4>
                            {course.badge && (
                              <span className="text-[9px] font-black bg-amber-200/70 text-amber-900 px-2 py-0.5 rounded-md">
                                {course.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 font-medium mt-0.5">{course.subTitle}</p>
                        </div>
                      </div>
                    </div>

                    {/* Units & Quick Start */}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-600">
                        {course.units.length} Bölüm • {totalQuestions} Soru
                      </span>

                      <button
                        onClick={() => {
                          setSelectedCourseId(course.id as CourseCategory);
                          const firstLesson = course.units[0]?.lessons[0];
                          setShowAllCategoriesModal(false);
                          if (firstLesson) {
                            handleLaunchLesson(firstLesson);
                          }
                        }}
                        className="px-3.5 py-1.5 bg-[#FFB800] hover:bg-[#FFA500] text-slate-900 font-black text-xs rounded-xl shadow-xs transition active:scale-95 flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 fill-slate-900" />
                        <span>Hemen Başla</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showWrappedModal && <KnowzaWrappedModal onClose={() => setShowWrappedModal(false)} />}
      {showLuckyWheel && <LuckyWheelModal onClose={() => setShowLuckyWheel(false)} />}
      <FriendStreakModal
        open={showFriendStreakModal}
        onClose={() => setShowFriendStreakModal(false)}
        onStartQuickLesson={() => {
          if (primaryLesson) handleLaunchLesson(primaryLesson);
        }}
      />
      <KnowzaReferralModal open={showReferralModal} onClose={() => setShowReferralModal(false)} />

      {/* Özel Konu Özeti & Doğru Kurallar Rehberi Modalı */}
      {showTopicGuideModal && primaryLesson && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 animate-fade"
          onClick={() => setShowTopicGuideModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl p-5 border-2 border-indigo-200 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded-full">
                📘 ÖZEL KONU ÖZETİ • {currentCourse?.name}
              </span>
              <button
                onClick={() => setShowTopicGuideModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <h3 className="text-lg font-black text-slate-900">{primaryLesson.title}</h3>
              <p className="text-xs font-semibold text-slate-500 mt-0.5">{primaryLesson.description}</p>
            </div>

            <div className="bg-indigo-50/80 rounded-2xl p-3.5 border border-indigo-200/80 space-y-2 max-h-64 overflow-y-auto">
              {(primaryLesson.summaryNotes && primaryLesson.summaryNotes.length > 0
                ? primaryLesson.summaryNotes
                : primaryLesson.questions.map((q) => q.explanation).filter(Boolean).slice(0, 5)
              ).map((rule, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs font-bold text-slate-800">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-black flex items-center justify-center flex-shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{rule}</span>
                </div>
              ))}
            </div>

            <button
              onClick={() => {
                setShowTopicGuideModal(false);
                handleLaunchLesson(primaryLesson);
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#FFC700] to-[#FFB800] text-slate-950 font-black text-xs border-b-4 border-[#CC8800] active:border-b-0 active:translate-y-0.5 transition flex items-center justify-center gap-2 shadow-md"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>KONUYU ÖĞRENDİM, TESTE BAŞLA (+{primaryLesson.xpReward} XP)</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
