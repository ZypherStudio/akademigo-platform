import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  CourseCategory,
  Lesson,
  UserStats,
  LeaderboardUser,
  StudyNote,
  AppTheme,
  UserAvatar,
  MistakeItem,
  KnowzaCostume,
  AchievementToastData,
  AvatarFrameId,
  QuickToolId,
  DuelMatchRecord,
  CustomBearConfig,
  BearPoseId,
  VipThemeId,
  ChessBoardThemeId,
  ChessPieceSetId
} from '../types';
import { GEM_PACKS, STORE_PACKAGES, VIP_THEMES } from '../data/packagesData';
import { KNOWZA_COSTUMES } from '../data/costumesData';
import { COURSES } from '../data/coursesData';
import { AVATAR_FRAMES, getFrame } from '../data/framesData';
import { isNativePlayBillingAvailable, restorePlayStorePurchases } from '../utils/playBilling';
import {
  getDisplayIdentity,
  isBlockedFakeAccount,
  listSavedAccounts,
  loadAccountRecord,
  normalizeEmail,
  saveAccountRecord,
  applyFounderPrivileges,
  isFounderAccount,
  FOUNDER_EMAILS,
  removeSavedAccount
} from '../utils/accountStorage';
import {
  evaluateWeeklyLeagueOutcome,
  getIsoWeekKey,
} from '../utils/weeklyLeague';
import { deleteCurrentFirebaseUser } from '../utils/firebaseClient';
import {
  fetchServerLeaderboard,
  ServerLeaderboardPlayer,
  setSessionToken,
  syncAccountToServer
} from '../utils/apiClient';
import {
  completeFirebaseRedirectSignIn,
  signOutFirebase,
  subscribeToFirebaseAuth,
} from '../utils/firebaseClient';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import {
  RegionCode,
  AppLang,
  detectInitialRegionAndLang,
  saveRegionAndLangStorage,
} from '../i18n/locale';

export const HEART_REGEN_MS = 15 * 60 * 1000; // 15 minutes per heart

export interface LoginUserOptions {
  username?: string;
  firebaseUid?: string;
  googleSub?: string;
  avatarUrl?: string;
  existingStats?: UserStats | null;
  existingNotes?: StudyNote[];
  isNewAccount?: boolean;
}

interface GameContextType {
  stats: UserStats;
  selectedCourseId: CourseCategory;
  setSelectedCourseId: (id: CourseCategory) => void;
  activeLesson: Lesson | null;
  startLesson: (lesson: Lesson) => void;
  closeLesson: () => void;
  completeLesson: (lessonId: string, earnedXp: number, earnedGems: number, accuracy: number) => void;
  openChest: (chestId: string, earnedXp: number, earnedGems: number) => void;
  loseHeart: (mistake?: Partial<MistakeItem>, skipQuestionCount?: boolean) => void;
  refillHearts: () => boolean;
  buyShopItem: (item: 'freeze' | 'refill' | 'double') => boolean;
  notes: StudyNote[];
  addNote: (title: string, content: string, category: CourseCategory) => void;
  deleteNote: (id: string) => void;
  soundMuted: boolean;
  toggleSound: () => void;
  leaderboard: LeaderboardUser[];
  refreshLeaderboard: () => Promise<void>;
  setTheme: (theme: AppTheme) => void;
  setAvatar: (avatar: UserAvatar) => void;
  setTitle: (title: string) => void;
  setBannerColor: (color: string) => void;
  userLevel: number;
  levelProgress: number;
  updateElo: (delta: number, won: boolean, matchRecord?: Omit<DuelMatchRecord, 'id' | 'playedAt'>) => void;
  addMistake: (mistake: MistakeItem) => void;
  removeMistake: (id: string) => void;
  clearAllMistakes: () => void;
  updateUsername: (newUsername: string) => { success: boolean; finalUsername: string; error?: string };
  loginUser: (provider: 'google' | 'email', email?: string, options?: LoginUserOptions) => void;
  logoutUser: () => void;
  buyCostume: (costumeId: KnowzaCostume) => boolean;
  selectCostume: (costumeId: KnowzaCostume) => void;
  equipFrame: (frameId: AvatarFrameId) => void;
  buyFrameWithGems: (frameId: AvatarFrameId) => boolean;
  addXpAndGems: (xp: number, gems: number) => void;
  upgradeToPro: () => void;
  updateCustomBear: (config: CustomBearConfig) => void;
  completeOnboarding: (data: {
    username?: string;
    targetGoal: CourseCategory;
    dailyGoalQuestions?: number;
    preferredQuickTools?: QuickToolId[];
    email?: string;
  }) => void;
  updateUserPreferences: (data: {
    username?: string;
    targetGoal?: CourseCategory;
    dailyGoalQuestions?: number;
    preferredQuickTools?: QuickToolId[];
  }) => void;
  activeAchievement: AchievementToastData | null;
  dismissAchievement: () => void;
  triggerAchievement: (achievement: AchievementToastData) => void;
  regionCode: RegionCode;
  appLang: AppLang;
  setRegionAndLang: (region: RegionCode, lang: AppLang) => void;
  grantRewardedHeart: () => void;
  refillHeartsFromAd: () => void;
  recordReelsAnswer: (isCorrect: boolean, xpEarned: number, currentCombo: number) => void;
  nextHeartInSec: number;
  purchasePackage: (pkg: string, playToken?: string) => void;
  purchaseGemPack: (packId: string, playToken?: string) => void;
  setActiveVipTheme: (themeId: VipThemeId) => void;
  setActiveBearPose: (pose: BearPoseId) => void;
  setChessBoardTheme: (themeId: ChessBoardThemeId) => void;
  setChessPieceSet: (setId: ChessPieceSetId) => void;
  unlockChessMasterPack: () => boolean;
  recordChessResult: (won: boolean, isDraw: boolean) => void;
  applyRestoredPlayProducts: (productIds: string[], tokens: Record<string, string>) => number;
  buyCostumeDirect: (costumeId: KnowzaCostume) => void;
  buyFrameDirect: (frameId: AvatarFrameId) => void;
  remainingStreakRestores: number;
  restoreBrokenStreak: () => { success: boolean; remaining: number };
  dismissBrokenStreak: () => void;
  claimWeeklyLeagueReward: () => { gems: number; xp: number; outcome: string } | null;
  deleteCurrentAccount: () => Promise<void>;
}

const DEFAULT_MISTAKES: MistakeItem[] = [
  {
    id: 'mis-1',
    subject: 'TYT Matematik',
    prompt: 'a ve b pozitif tam sayılardır. (3a + 5b) tek sayı ise a × b nedir?',
    correctAnswer: 'a × b çarpımı daima çifttir',
    userAnswer: 'a daima tektir',
    explanation: '3a ve 5b sayılarından biri tek, biri çifttir. Dolayısıyla en az biri çift olduğundan çarpımları kesinlikle çifttir.',
    addedAt: 'Bugün'
  },
  {
    id: 'mis-2',
    subject: 'KPSS Genel Kültür',
    prompt: 'Uluslararası Uzay İstasyonu\'na giden ilk Türk astronot kimdir?',
    correctAnswer: 'Alper Gezeravcı',
    userAnswer: 'Tuva Cihangir Atasever',
    explanation: 'Ocak 2024 Ax-3 misyonu ile ilk Türk astronot Alper Gezeravcı olmuştur.',
    addedAt: 'Dün'
  }
];

const DEFAULT_STATS: UserStats = {
  username: '',
  uniqueTag: '#2026',
  email: undefined,
  googleSub: undefined,
  avatarUrl: undefined,
  isLoggedIn: false,
  authProvider: 'guest',
  selectedCostume: 'classic',
  unlockedCostumes: ['classic'],
  xp: 0,
  gems: 0,
  hearts: 5,
  maxHearts: 5,
  streak: 0,
  lastActiveDate: new Date().toISOString().split('T')[0],
  completedLessons: [],
  openedChests: [],
  selectedCourseId: 'yks',
  theme: 'gold',
  avatar: 'haribo',
  title: '2026 Sınav Adayı 🎓',
  bannerColor: 'from-amber-500 to-yellow-600',
  totalQuestionsAnswered: 0,
  totalStudyMinutes: 0,
  eloRating: 1000,
  duelWins: 0,
  duelLosses: 0,
  duelHistory: [],
  errorList: [],
  inventory: {
    streakFreeze: 0,
    heartRefillCount: 0,
    doubleXpMinutes: 0
  },
  dailyQuestProgress: {
    completedLessonsToday: 0,
    xpGainedToday: 0,
    perfectLessonsToday: 0
  },
  reelsStats: {
    solved: 0,
    correct: 0,
    bestCombo: 0,
    xpEarned: 0
  },
  targetGoal: 'yks',
  dailyGoalQuestions: 25,
  preferredQuickTools: ['tests', 'duel', 'exams', 'aicoach'],
  hasCompletedOnboarding: false,
  currentLevel: 1,
  levelProgress: 0,
  streakBonusMultiplier: 1,
  achievementBadges: [],
  equippedAvatarFrame: 'none' as AvatarFrameId,
  unlockedAvatarFrames: ['none', 'gold_flame'] as AvatarFrameId[],
  activeVipTheme: 'classic' as VipThemeId,
  unlockedVipThemes: ['classic'] as VipThemeId[],
  purchasedPackages: [] as string[],
  xpMultiplierBonus: 1,
  activeBearPose: 'dance' as BearPoseId,
  weeklyLeagueKey: getIsoWeekKey(),
  weeklyLeagueXp: 0,
  leagueDivisionIndex: 0,
  pendingLeagueReward: null,
  chessElo: 1000,
  chessWins: 0,
  chessLosses: 0,
  chessBoardTheme: 'classic_wood' as ChessBoardThemeId,
  chessPieceSet: 'classic_staunton' as ChessPieceSetId,
};

const computeWeeklyXpState = (prev: UserStats, gainedXp: number) => {
  const currentWeek = getIsoWeekKey();
  const baseWeekly = prev.weeklyLeagueKey === currentWeek ? prev.weeklyLeagueXp || 0 : 0;
  return {
    weeklyLeagueKey: currentWeek,
    weeklyLeagueXp: baseWeekly + Math.max(0, gainedXp),
  };
};

const computeXpMultiplier = (prev: UserStats): number => {
  const pkgBonus = prev.xpMultiplierBonus || 1;
  const subBonus = prev.isPro || prev.isFounder || (prev.inventory?.doubleXpMinutes || 0) > 0 ? 2 : 1;
  return Math.max(pkgBonus, subBonus);
};

const DEFAULT_NOTES: StudyNote[] = [];

export const AVATAR_MAP: Record<UserAvatar, { emoji: string; name: string }> = {
  haribo: { emoji: '🍯', name: 'Knowza 3D Maskot (Özel Maskot)' },
  owl: { emoji: '🦉', name: 'Bilge Baykuş' },
  fox: { emoji: '🦊', name: 'Zeki Tilki' },
  robot: { emoji: '🤖', name: 'AI Robot' },
  astronaut: { emoji: '🚀', name: 'Kozmik Kaşif' },
  wizard: { emoji: '🧙‍♂️', name: 'Bilgi Büyücüsü' },
  coder_cat: { emoji: '🐱', name: 'Kodcu Kedi' }
};

const KNOWZA_STORAGE_VERSION = 'knowza_v2026_real_v5';

const getTodayIsoDate = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
const getCurrentYear = (): number => new Date().getFullYear();
export const MAX_ANNUAL_STREAK_RESTORES = 3;

const getDayDiff = (fromIso: string, toIso: string): number => {
  const a = new Date(fromIso + 'T00:00:00Z').getTime();
  const b = new Date(toIso + 'T00:00:00Z').getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
};

const computeNextStreakState = (prev: UserStats) => {
  const todayStr = getTodayIsoDate();
  const isNewDay = prev.lastActiveDate !== todayStr;
  const diffDays = prev.lastActiveDate ? getDayDiff(prev.lastActiveDate, todayStr) : 0;
  let nextStreakFreezeCount = prev.inventory?.streakFreeze || 0;
  let freezeProtected = false;
  if (diffDays === 2 && (prev.streak || 0) > 0 && nextStreakFreezeCount > 0) {
    nextStreakFreezeCount -= 1;
    freezeProtected = true;
  }
  const missedMultipleDays = diffDays >= 2 && !freezeProtected;
  const nextStreak =
    (prev.streak || 0) === 0 || missedMultipleDays
      ? 1
      : isNewDay
      ? (prev.streak || 0) + 1
      : (prev.streak || 0);
  const dailyQuest = isNewDay
    ? { completedLessonsToday: 0, xpGainedToday: 0, perfectLessonsToday: 0 }
    : (prev.dailyQuestProgress || {
        completedLessonsToday: 0,
        xpGainedToday: 0,
        perfectLessonsToday: 0,
      });
  return { nextStreak, todayStr, dailyQuest, nextStreakFreezeCount };
};

const GameContext = createContext<GameContextType | undefined>(undefined);

export const GameProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeAchievement, setActiveAchievement] = useState<AchievementToastData | null>(null);
  const [serverPlayers, setServerPlayers] = useState<ServerLeaderboardPlayer[]>([]);
  const initialLocale = detectInitialRegionAndLang();
  const [regionCode, setRegionCode] = useState<RegionCode>(initialLocale.region);
  const [appLang, setAppLang] = useState<AppLang>(initialLocale.lang);
  const [nextHeartInSec, setNextHeartInSec] = useState<number>(0);

  const [stats, setStats] = useState<UserStats>(() => {
    try {
      const version = localStorage.getItem('knowza_storage_version');
      const saved = localStorage.getItem('akademi_user_stats');

      if (version !== KNOWZA_STORAGE_VERSION) {
        localStorage.setItem('knowza_storage_version', KNOWZA_STORAGE_VERSION);
        // Preserve legitimate real accounts across version migration, wipe fake demo data
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.email && !isBlockedFakeAccount(parsed.email, parsed.username)) {
            const cleanedName = parsed.username === 'Öğrenci' ? '' : (parsed.username || '');
            return applyFounderPrivileges({
              ...DEFAULT_STATS,
              ...parsed,
              username: cleanedName,
              equippedAvatarFrame: parsed.equippedAvatarFrame ?? 'none',
              unlockedAvatarFrames: parsed.unlockedAvatarFrames ?? ['none', 'gold_flame'],
              preferredQuickTools: parsed.preferredQuickTools ?? ['tests', 'duel', 'exams', 'aicoach'],
              duelHistory: Array.isArray(parsed.duelHistory) ? parsed.duelHistory : [],
            });
          }
        }
        localStorage.removeItem('akademi_user_stats');
        localStorage.removeItem('knowza_has_started');
        return DEFAULT_STATS;
      }

      if (saved) {
        const parsed = JSON.parse(saved);
        // Wipe out any stale fake account values
        if (
          !parsed.email ||
          isBlockedFakeAccount(parsed.email, parsed.username)
        ) {
          localStorage.removeItem('akademi_user_stats');
          return DEFAULT_STATS;
        }

        const avatar = (parsed.avatar === 'owl' || !parsed.avatar) ? 'haribo' : parsed.avatar;
        const cleanedName = parsed.username === 'Öğrenci' ? '' : (parsed.username || '');
        return applyFounderPrivileges({
          ...DEFAULT_STATS,
          ...parsed,
          username: cleanedName,
          avatar,
          equippedAvatarFrame: parsed.equippedAvatarFrame ?? 'none',
          unlockedAvatarFrames: parsed.unlockedAvatarFrames ?? ['none', 'gold_flame'],
          preferredQuickTools: parsed.preferredQuickTools ?? ['tests', 'duel', 'exams', 'aicoach'],
          duelHistory: Array.isArray(parsed.duelHistory) ? parsed.duelHistory : [],
        });
      }
      return DEFAULT_STATS;
    } catch {
      return DEFAULT_STATS;
    }
  });

  const [notes, setNotes] = useState<StudyNote[]>(() => {
    try {
      const saved = localStorage.getItem('akademi_notes');
      return saved ? JSON.parse(saved) : DEFAULT_NOTES;
    } catch {
      return DEFAULT_NOTES;
    }
  });

  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [soundMuted, setSoundMuted] = useState<boolean>(() => sound.getMuted());
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const statsRef = useRef<UserStats>(stats);
  statsRef.current = stats;
  const restoredPlayEmailRef = useRef<string | null>(null);

  const refreshLeaderboard = async () => {
    const players = await fetchServerLeaderboard();
    setServerPlayers(players);
  };

  useEffect(() => {
    refreshLeaderboard();
  }, []);

  useEffect(() => {
    localStorage.setItem('akademi_user_stats', JSON.stringify(stats));
    if (stats.isLoggedIn && stats.email) {
      saveAccountRecord(stats, notes);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        syncAccountToServer(stats, notes);
      }, 600);
    }
    if (stats.theme === 'dark' || stats.theme === 'cyber') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    document.documentElement.setAttribute('data-theme', stats.theme);

    // Real-time sync to native Android home screen widget (if running inside Capacitor Android WebView)
    const activeCourse = COURSES.find((c) => c.id === stats.selectedCourseId) || COURSES[0];
    const activeLessons = activeCourse ? activeCourse.units.flatMap((u) => u.lessons) : [];
    const completedSet = new Set(stats.completedLessons || []);
    const completedInActive = activeLessons.filter((l) => completedSet.has(l.id)).length;
    const progressPct = activeLessons.length > 0
      ? Math.round((completedInActive / activeLessons.length) * 100)
      : 0;
    const currentLvl = Math.max(1, Math.floor((stats.xp || 0) / 100) + 1);
    const todayIso = getTodayIsoDate();
    const todayDone = stats.lastActiveDate === todayIso;
    const nativeBridge = (window as unknown as {
      KnowzaNativeWidget?: {
        updateWidget?: (
          streak: number,
          xp: number,
          level: number,
          courseTitle: string,
          progressPct: number,
          completedCount: number,
          totalCount: number,
          todayDone: boolean,
          streakFreeze: number
        ) => void;
      };
    }).KnowzaNativeWidget;
    if (nativeBridge && typeof nativeBridge.updateWidget === 'function') {
      try {
        nativeBridge.updateWidget(
          stats.streak || 0,
          stats.xp || 0,
          currentLvl,
          activeCourse?.name || 'Knowza',
          progressPct,
          completedInActive,
          activeLessons.length,
          todayDone,
          stats.inventory?.streakFreeze || 0
        );
      } catch {
        // Safe fallback on non-Android targets
      }
    }
  }, [stats]);

  useEffect(() => {
    localStorage.setItem('akademi_notes', JSON.stringify(notes));
    if (stats.isLoggedIn && stats.email) {
      saveAccountRecord(stats, notes);
    }
  }, [notes]);

  const toggleSound = () => {
    const isMuted = sound.toggleMute();
    setSoundMuted(isMuted);
  };

  const setSelectedCourseId = (id: CourseCategory) => {
    sound.playClick();
    setStats(prev => ({ ...prev, selectedCourseId: id }));
  };

  const setTheme = (theme: AppTheme) => {
    sound.playClick();
    setStats(prev => ({ ...prev, theme }));
  };

  const setAvatar = (avatar: UserAvatar) => {
    sound.playClick();
    setStats(prev => ({ ...prev, avatar }));
  };

  const setTitle = (title: string) => {
    sound.playClick();
    setStats(prev => ({ ...prev, title }));
  };

  const setBannerColor = (bannerColor: string) => {
    sound.playClick();
    setStats(prev => ({ ...prev, bannerColor }));
  };

  const startLesson = (lesson: Lesson) => {
    sound.playClick();
    setActiveLesson(lesson);
  };

  const closeLesson = () => {
    sound.playClick();
    setActiveLesson(null);
  };

  const loseHeart = (mistake?: Partial<MistakeItem>, skipQuestionCount = false) => {
    sound.playWrong();
    setStats(prev => {
      let updatedErrors = prev.errorList;
      if (mistake && mistake.prompt) {
        const newError: MistakeItem = {
          id: 'err-' + Date.now(),
          prompt: mistake.prompt,
          correctAnswer: mistake.correctAnswer || 'Doğru Seçenek',
          userAnswer: mistake.userAnswer || 'Hatalı Seçim',
          explanation: mistake.explanation || 'Konu tekrarı yapmalısın.',
          subject: mistake.subject || 'Genel',
          addedAt: 'Az önce'
        };
        // Avoid duplicate
        if (!updatedErrors.some(e => e.prompt === mistake.prompt)) {
          updatedErrors = [newError, ...updatedErrors];
        }
      }

      if (prev.isPro || prev.isFounder) {
        return {
          ...prev,
          totalQuestionsAnswered: prev.totalQuestionsAnswered + (skipQuestionCount ? 0 : 1),
          errorList: updatedErrors
        };
      }

      const nextHearts = Math.max(0, prev.hearts - 1);
      return {
        ...prev,
        hearts: nextHearts,
        lastHeartRegenAt: prev.lastHeartRegenAt || Date.now(),
        totalQuestionsAnswered: prev.totalQuestionsAnswered + (skipQuestionCount ? 0 : 1),
        errorList: updatedErrors
      };
    });
  };

  const refillHearts = (): boolean => {
    const cur = statsRef.current;
    if (cur.isPro || cur.isFounder || (cur.hearts || 0) >= (cur.maxHearts || 5)) return false;
    if ((cur.gems || 0) >= 50) {
      sound.playVictory();
      setStats(prev => ({
        ...prev,
        gems: Math.max(0, (prev.gems || 0) - 50),
        hearts: prev.maxHearts || 5,
        lastHeartRegenAt: undefined,
      }));
      return true;
    }
    return false;
  };

  const grantRewardedHeart = () => {
    sound.playVictory();
    setStats(prev => {
      if (prev.isPro || prev.isFounder) return prev;
      const nextHearts = Math.min(prev.maxHearts, prev.hearts + 1);
      return {
        ...prev,
        hearts: nextHearts,
        lastHeartRegenAt: nextHearts >= prev.maxHearts ? undefined : Date.now(),
      };
    });
  };

  useEffect(() => {
    if (stats.isPro || stats.isFounder || stats.hearts >= stats.maxHearts) {
      setNextHeartInSec(0);
      return;
    }

    const tick = () => {
      const anchor = stats.lastHeartRegenAt || Date.now();
      const elapsed = Date.now() - anchor;
      if (elapsed >= HEART_REGEN_MS) {
        const gained = Math.floor(elapsed / HEART_REGEN_MS);
        setStats(prev => {
          if (prev.isPro || prev.isFounder || prev.hearts >= prev.maxHearts) return prev;
          const nextHearts = Math.min(prev.maxHearts, prev.hearts + gained);
          return {
            ...prev,
            hearts: nextHearts,
            lastHeartRegenAt: nextHearts >= prev.maxHearts ? undefined : anchor + gained * HEART_REGEN_MS,
          };
        });
      } else {
        setNextHeartInSec(Math.ceil((HEART_REGEN_MS - elapsed) / 1000));
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [stats.isPro, stats.isFounder, stats.hearts, stats.maxHearts, stats.lastHeartRegenAt]);

  const dismissAchievement = () => {
    setActiveAchievement(null);
  };

  const triggerAchievement = (achievement: AchievementToastData) => {
    setStats(prev => {
      const alreadyEarned = (prev.achievementBadges || []).includes(achievement.id);
      if (alreadyEarned) return prev;

      const updatedBadges = [...(prev.achievementBadges || []), achievement.id];
      setActiveAchievement(achievement);

      return {
        ...prev,
        achievementBadges: updatedBadges,
        xp: prev.xp + (achievement.xpReward || 0),
        gems: prev.gems + (achievement.gemReward || 0)
      };
    });
  };

  const completeLesson = (lessonId: string, earnedXp: number, earnedGems: number, accuracy: number) => {
    sound.playVictory();

    confetti({
      particleCount: 95,
      spread: 75,
      origin: { y: 0.6 }
    });

    setStats(prev => {
      const isAlreadyCompleted = prev.completedLessons.includes(lessonId);
      const newCompleted = isAlreadyCompleted ? prev.completedLessons : [...prev.completedLessons, lessonId];
      const xpMultiplier = computeXpMultiplier(prev);
      const effectiveXp = earnedXp * xpMultiplier;
      const newXp = prev.xp + effectiveXp;
      const newGems = prev.gems + earnedGems;
      const { nextStreak: newStreak, todayStr, dailyQuest, nextStreakFreezeCount } = computeNextStreakState(prev);
      const newTotalQuestions = prev.totalQuestionsAnswered + 4;
      const prevLevel = Math.max(1, Math.floor((prev.xp || 0) / 100) + 1);
      const newLevel = Math.max(1, Math.floor(newXp / 100) + 1);

      const badges = [...(prev.achievementBadges || [])];
      let pendingAchievement: AchievementToastData | null = null;

      // 1. First Lesson Badge
      if (newCompleted.length === 1 && !badges.includes('first_lesson')) {
        badges.push('first_lesson');
        pendingAchievement = {
          id: 'first_lesson',
          title: 'İlk Ders Tamamlandı! 🎓',
          description: 'Knowza ile ilk dersini başarıyla bitirdin ve eğitime başladın!',
          icon: '🎓',
          xpReward: 25,
          gemReward: 10
        };
      }
      // 2. Perfect Lesson Badge (%100 Accuracy)
      else if (accuracy === 100 && !badges.includes('perfect_lesson')) {
        badges.push('perfect_lesson');
        pendingAchievement = {
          id: 'perfect_lesson',
          title: 'Kusursuz Çözüm! 🎯',
          description: 'Tüm soruları tek bir hata bile yapmadan %100 doğrulukla çözdün!',
          icon: '🎯',
          xpReward: 30,
          gemReward: 15
        };
      }
      // 3. Level Up Badge
      else if (newLevel > prevLevel && !badges.includes(`level_${newLevel}`)) {
        badges.push(`level_${newLevel}`);
        pendingAchievement = {
          id: `level_${newLevel}`,
          title: `${newLevel}. Seviyeye Ulaştın! 🌟`,
          description: `Tebrikler! ${newLevel}. seviye rütbesine yükseldin!`,
          icon: '🌟',
          xpReward: 50,
          gemReward: 20
        };
      }
      // 4. Streak Badges
      else if (newStreak >= 7 && !badges.includes('streak_7')) {
        badges.push('streak_7');
        pendingAchievement = {
          id: 'streak_7',
          title: '7 Günlük Seri Efsanesi! 🔥',
          description: 'Üst üste 7 gün boyunca her gün en az 1 ders çözerek serini korudun!',
          icon: '🔥',
          xpReward: 40,
          gemReward: 20
        };
      } else if (newStreak >= 3 && !badges.includes('streak_3')) {
        badges.push('streak_3');
        pendingAchievement = {
          id: 'streak_3',
          title: '3 Günlük Seri Ustası! 🔥',
          description: '3 gün boyunca aralıksız soru çözerek disiplinini kanıtladın!',
          icon: '🔥',
          xpReward: 25,
          gemReward: 10
        };
      } else if (newStreak === 1 && !badges.includes('streak_1')) {
        badges.push('streak_1');
        pendingAchievement = {
          id: 'streak_1',
          title: 'Seri Ateşi Yandı! 🔥',
          description: 'İlk gün serin başladı! Yarın tekrar gelip serini koru!',
          icon: '🔥',
          xpReward: 20,
          gemReward: 5
        };
      }
      // 5. Questions Count Milestone
      else if (newTotalQuestions >= 10 && !badges.includes('questions_10')) {
        badges.push('questions_10');
        pendingAchievement = {
          id: 'questions_10',
          title: '10 Soru Avcısı! 📚',
          description: '10 soruyu başarıyla geride bıraktın, hızını koru!',
          icon: '📚',
          xpReward: 20,
          gemReward: 5
        };
      }

      if (pendingAchievement) {
        setTimeout(() => {
          setActiveAchievement(pendingAchievement);
        }, 300);
      }

      const finalXp = newXp + (pendingAchievement?.xpReward || 0);
      const weeklyState = computeWeeklyXpState(prev, effectiveXp + (pendingAchievement?.xpReward || 0));
      return {
        ...prev,
        xp: finalXp,
        ...weeklyState,
        gems: newGems + (pendingAchievement?.gemReward || 0),
        streak: newStreak,
        inventory: {
          ...prev.inventory,
          streakFreeze: nextStreakFreezeCount,
        },
        lastActiveDate: todayStr,
        currentLevel: Math.floor(finalXp / 100) + 1,
        levelProgress: finalXp % 100,
        completedLessons: newCompleted,
        achievementBadges: badges,
        totalQuestionsAnswered: newTotalQuestions,
        totalStudyMinutes: prev.totalStudyMinutes + 10,
        dailyQuestProgress: {
          completedLessonsToday: dailyQuest.completedLessonsToday + 1,
          xpGainedToday: dailyQuest.xpGainedToday + earnedXp,
          perfectLessonsToday: dailyQuest.perfectLessonsToday + (accuracy === 100 ? 1 : 0)
        }
      };
    });
  };

  const openChest = (chestId: string, earnedXp: number, earnedGems: number) => {
    if (stats.openedChests.includes(chestId)) return;
    sound.playChest();
    confetti({
      particleCount: 65,
      spread: 60,
      origin: { y: 0.7 }
    });

    setStats(prev => {
      const badges = [...(prev.achievementBadges || [])];
      let pendingAchievement: AchievementToastData | null = null;
      if (prev.openedChests.length === 0 && !badges.includes('first_chest')) {
        badges.push('first_chest');
        pendingAchievement = {
          id: 'first_chest',
          title: 'Hazine Avcısı! 🎁',
          description: 'İlk ödül sandığını açarak gizemli hazineyi topladın!',
          icon: '🎁',
          xpReward: 30,
          gemReward: 15
        };
        setTimeout(() => {
          setActiveAchievement(pendingAchievement);
        }, 300);
      }

      return {
        ...prev,
        xp: prev.xp + earnedXp + (pendingAchievement?.xpReward || 0),
        gems: prev.gems + earnedGems + (pendingAchievement?.gemReward || 0),
        openedChests: [...prev.openedChests, chestId],
        achievementBadges: badges
      };
    });
  };

  const buyShopItem = (item: 'freeze' | 'refill' | 'double'): boolean => {
    sound.playClick();
    const cur = statsRef.current;
    if (item === 'refill') {
      if (!cur.isPro && !cur.isFounder && (cur.gems || 0) >= 50 && (cur.hearts || 0) < (cur.maxHearts || 5)) {
        setStats(prev => ({
          ...prev,
          gems: Math.max(0, (prev.gems || 0) - 50),
          hearts: prev.maxHearts || 5,
          lastHeartRegenAt: undefined,
        }));
        sound.playVictory();
        return true;
      }
    } else if (item === 'freeze') {
      if ((cur.gems || 0) >= 100) {
        setStats(prev => {
          const inv = prev.inventory || { streakFreeze: 0, doubleXpMinutes: 0 };
          return {
            ...prev,
            gems: Math.max(0, (prev.gems || 0) - 100),
            inventory: {
              ...inv,
              streakFreeze: (inv.streakFreeze || 0) + 1,
            },
          };
        });
        sound.playVictory();
        return true;
      }
    } else if (item === 'double') {
      if ((cur.gems || 0) >= 75) {
        setStats(prev => {
          const inv = prev.inventory || { streakFreeze: 0, doubleXpMinutes: 0 };
          return {
            ...prev,
            gems: Math.max(0, (prev.gems || 0) - 75),
            inventory: {
              ...inv,
              doubleXpMinutes: (inv.doubleXpMinutes || 0) + 30,
            },
          };
        });
        sound.playVictory();
        return true;
      }
    }
    sound.playWrong();
    return false;
  };

  const addNote = (title: string, content: string, category: CourseCategory) => {
    sound.playClick();
    const newNote: StudyNote = {
      id: 'note-' + Date.now(),
      title,
      content,
      category,
      createdAt: 'Az önce'
    };
    setNotes(prev => [newNote, ...prev]);
  };

  const deleteNote = (id: string) => {
    sound.playClick();
    setNotes(prev => prev.filter(n => n.id !== id));
  };

  // ELO updates for 1v1 Quiz Duel (saved per account)
  const updateElo = (
    delta: number,
    won: boolean,
    matchRecord?: Omit<DuelMatchRecord, 'id' | 'playedAt'>
  ) => {
    setStats(prev => {
      const nextHistory: DuelMatchRecord[] = matchRecord
        ? [
            {
              ...matchRecord,
              id: `duel-${Date.now()}`,
              playedAt: new Date().toISOString(),
            },
            ...(prev.duelHistory || []),
          ].slice(0, 25)
        : prev.duelHistory || [];

      const newXp = prev.xp + (won ? 25 : 10);
      const weeklyState = computeWeeklyXpState(prev, won ? 25 : 10);
      const { nextStreak, todayStr, dailyQuest, nextStreakFreezeCount } = computeNextStreakState(prev);
      return {
        ...prev,
        eloRating: Math.max(800, prev.eloRating + delta),
        duelWins: prev.duelWins + (won ? 1 : 0),
        duelLosses: prev.duelLosses + (won ? 0 : 1),
        xp: newXp,
        ...weeklyState,
        streak: nextStreak,
        inventory: {
          ...prev.inventory,
          streakFreeze: nextStreakFreezeCount,
        },
        lastActiveDate: todayStr,
        currentLevel: Math.floor(newXp / 100) + 1,
        levelProgress: newXp % 100,
        gems: prev.gems + (won ? 15 : 3),
        duelHistory: nextHistory,
        dailyQuestProgress: {
          ...dailyQuest,
          completedLessonsToday: dailyQuest.completedLessonsToday + 1,
          xpGainedToday: dailyQuest.xpGainedToday + (won ? 25 : 10),
        },
      };
    });
  };

  // Error Notebook actions (deduplicated by prompt so repeated mistakes update cleanly)
  const addMistake = (mistake: MistakeItem) => {
    setStats(prev => {
      const existing = prev.errorList || [];
      const filtered = existing.filter(e => e.prompt !== mistake.prompt && e.id !== mistake.id);
      return {
        ...prev,
        errorList: [mistake, ...filtered].slice(0, 50),
      };
    });
  };

  const removeMistake = (id: string) => {
    sound.playCorrect();
    setStats(prev => ({
      ...prev,
      errorList: prev.errorList.filter(e => e.id !== id),
      gems: prev.gems + 2, // reward for clearing an error!
      xp: prev.xp + 5
    }));
  };

  const clearAllMistakes = () => {
    sound.playVictory();
    setStats(prev => ({
      ...prev,
      errorList: []
    }));
  };

  // Optional Profile Nickname Management (empty allowed, never forces fake names)
  const updateUsername = (rawName: string) => {
    const trimmed = rawName.trim();
    if (trimmed.length > 0 && trimmed.length < 2) {
      return { success: false, finalUsername: stats.username, error: 'Kullanıcı adı en az 2 karakter olmalıdır.' };
    }

    sound.playClick();
    setStats(prev => ({
      ...prev,
      username: trimmed,
      uniqueTag: prev.uniqueTag && prev.uniqueTag !== '#2026' ? prev.uniqueTag : '#DOĞRULANDI'
    }));

    return { success: true, finalUsername: trimmed || getDisplayIdentity(stats).primary };
  };

  // Real Per-Account Google / Email Authentication
  const loginUser = (provider: 'google' | 'email', email?: string, options?: LoginUserOptions) => {
    const cleanEmail = email ? normalizeEmail(email) : '';
    if (!cleanEmail || isBlockedFakeAccount(cleanEmail)) {
      sound.playWrong();
      return;
    }

    // Save any current logged-in session before switching
    if (stats.isLoggedIn && stats.email && normalizeEmail(stats.email) !== cleanEmail) {
      saveAccountRecord(stats, notes);
    }

    const localRecord = loadAccountRecord(cleanEmail);
    const savedStats = options?.existingStats || localRecord?.stats || null;
    const savedNotes = (options?.existingNotes && options.existingNotes.length > 0)
      ? options.existingNotes
      : localRecord?.notes || [];

    const isFounder = isFounderAccount(cleanEmail);
    const isExistingAccount = Boolean(
      !options?.isNewAccount &&
      (savedStats || localRecord || isFounder)
    );

    sound.playVictory();
    confetti({ particleCount: 50, spread: 70 });

    if (isExistingAccount) {
      // Restore full existing account progress (XP, gems, streak, duel ELO, frames, preferences)
      const baseSaved = savedStats || localRecord?.stats;
      const cleanedSavedName = baseSaved?.username === 'Öğrenci' ? '' : (baseSaved?.username || '');

      const hasFinishedOnboarding = Boolean(
        isFounder ||
        baseSaved?.hasCompletedOnboarding ||
        (baseSaved && ((baseSaved.xp ?? 0) > 0 || (baseSaved.streak ?? 0) > 0)) ||
        (localRecord?.stats && ((localRecord.stats.xp ?? 0) > 0 || localRecord.stats.hasCompletedOnboarding))
      );

      const nextStats: UserStats = applyFounderPrivileges({
        ...DEFAULT_STATS,
        ...(baseSaved || {}),
        email: cleanEmail,
        authProvider: provider,
        isLoggedIn: true,
        firebaseUid: options?.firebaseUid || baseSaved?.firebaseUid,
        googleSub: options?.googleSub || baseSaved?.googleSub,
        avatarUrl: options?.avatarUrl || baseSaved?.avatarUrl,
        username: cleanedSavedName || (options?.username?.trim() || cleanEmail.split('@')[0]),
        uniqueTag: '#DOĞRULANDI',
        equippedAvatarFrame: baseSaved?.equippedAvatarFrame ?? 'none',
        unlockedAvatarFrames: baseSaved?.unlockedAvatarFrames ?? ['none', 'gold_flame'],
        preferredQuickTools: baseSaved?.preferredQuickTools ?? ['tests', 'duel', 'exams', 'aicoach'],
        duelHistory: Array.isArray(baseSaved?.duelHistory) ? baseSaved.duelHistory : [],
        hasCompletedOnboarding: hasFinishedOnboarding,
      });
      setStats(nextStats);
      setNotes(savedNotes);
      saveAccountRecord(nextStats, savedNotes);
    } else {
      // Brand new account: start fresh and go through Onboarding Questions
      const initialStats: UserStats = applyFounderPrivileges({
        ...DEFAULT_STATS,
        isLoggedIn: true,
        authProvider: provider,
        email: cleanEmail,
        firebaseUid: options?.firebaseUid,
        googleSub: options?.googleSub,
        avatarUrl: options?.avatarUrl,
        username: options?.username?.trim() || cleanEmail.split('@')[0],
        uniqueTag: '#DOĞRULANDI',
        hasCompletedOnboarding: isFounder ? true : false,
      });
      setStats(initialStats);
      setNotes(DEFAULT_NOTES);
      saveAccountRecord(initialStats, DEFAULT_NOTES);
    }

    localStorage.setItem('knowza_has_started', 'true');
    refreshLeaderboard();
  };

  // 1. Complete mobile Google signInWithRedirect return flow automatically on startup
  // 2. Subscribe to Firebase Auth state listener (auto-restore session across reloads)
  useEffect(() => {
    let active = true;

    completeFirebaseRedirectSignIn().then((res) => {
      if (!active || !res || !res.ok || !res.email) return;
      const cleanEmail = normalizeEmail(res.email);
      const localRec = loadAccountRecord(cleanEmail);
      const isFounder = isFounderAccount(cleanEmail);
      const isExisting = !res.isNewAccount || Boolean(localRec) || isFounder;

      loginUser('google', cleanEmail, {
        username: res.displayName || localRec?.stats?.username || '',
        firebaseUid: res.uid,
        googleSub: res.uid,
        avatarUrl: res.photoURL || localRec?.stats?.avatarUrl,
        existingStats: res.stats || localRec?.stats || null,
        existingNotes: res.notes?.length ? res.notes : localRec?.notes || [],
        isNewAccount: !isExisting,
      });
    });

    const unsubscribe = subscribeToFirebaseAuth((user) => {
      if (!active || !user || !user.email) return;
      const cleanEmail = normalizeEmail(user.email);
      setStats((currentStats) => {
        if (currentStats.isLoggedIn && normalizeEmail(currentStats.email || '') === cleanEmail) {
          return currentStats;
        }
        const localRec = loadAccountRecord(cleanEmail);
        const isFounder = isFounderAccount(cleanEmail);
        const saved = localRec?.stats || null;
        const savedNotes = localRec?.notes || [];

        const hasFinishedOnboarding = Boolean(
          isFounder ||
          saved?.hasCompletedOnboarding ||
          (saved && ((saved.xp ?? 0) > 0 || (saved.streak ?? 0) > 0))
        );

        const restored = applyFounderPrivileges({
          ...DEFAULT_STATS,
          ...(saved || {}),
          email: cleanEmail,
          authProvider: 'google',
          isLoggedIn: true,
          firebaseUid: user.uid,
          googleSub: user.uid,
          avatarUrl: user.photoURL || saved?.avatarUrl,
          username: saved?.username || user.displayName || cleanEmail.split('@')[0],
          uniqueTag: '#DOĞRULANDI',
          hasCompletedOnboarding: hasFinishedOnboarding,
        });

        saveAccountRecord(restored, savedNotes);
        localStorage.setItem('knowza_has_started', 'true');
        return restored;
      });
    });

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const logoutUser = () => {
    sound.playClick();
    if (stats.isLoggedIn && stats.email) {
      saveAccountRecord(stats, notes);
      syncAccountToServer(stats, notes);
    }
    setSessionToken('');
    signOutFirebase();
    setStats(DEFAULT_STATS);
    setNotes(DEFAULT_NOTES);
    localStorage.removeItem('knowza_has_started');
  };

  const deleteCurrentAccount = async () => {
    sound.playClick();
    if (stats.email) {
      removeSavedAccount(stats.email);
    }
    setSessionToken('');
    await deleteCurrentFirebaseUser();
    setStats(DEFAULT_STATS);
    setNotes(DEFAULT_NOTES);
    localStorage.removeItem('knowza_has_started');
    localStorage.removeItem('akademi_user_stats');
    localStorage.removeItem('akademi_notes');
  };

  // Knowza Costume Purchase & Equip
  const buyCostume = (costumeId: KnowzaCostume) => {
    const costume = KNOWZA_COSTUMES.find(c => c.id === costumeId);
    if (!costume) return false;
    const cur = statsRef.current;
    const ownedCostumes = cur.unlockedCostumes ?? ['classic'];

    if (cur.isFounder || ownedCostumes.includes(costumeId)) {
      selectCostume(costumeId);
      return true;
    }

    if ((cur.gems || 0) < costume.priceGems) {
      sound.playWrong();
      return false;
    }

    sound.playVictory();
    confetti({ particleCount: 70, spread: 80 });
    setStats(prev => {
      const prevCostumes = prev.unlockedCostumes ?? ['classic'];
      return {
        ...prev,
        gems: Math.max(0, (prev.gems || 0) - costume.priceGems),
        unlockedCostumes: prevCostumes.includes(costumeId) ? prevCostumes : [...prevCostumes, costumeId],
        selectedCostume: costumeId,
        customBear: undefined,
      };
    });
    return true;
  };

  const selectCostume = (costumeId: KnowzaCostume) => {
    const cur = statsRef.current;
    const ownedCostumes = cur.unlockedCostumes ?? ['classic'];
    if (!cur.isFounder && !ownedCostumes.includes(costumeId)) return;
    sound.playClick();
    setStats(prev => ({
      ...prev,
      selectedCostume: costumeId,
      customBear: undefined,
    }));
  };

  /** Equip an already-unlocked avatar frame */
  const equipFrame = (frameId: AvatarFrameId) => {
    const cur = statsRef.current;
    const unlocked = cur.unlockedAvatarFrames ?? ['none', 'gold_flame'];
    if (!cur.isFounder && !unlocked.includes(frameId)) return;
    sound.playClick();
    setStats(prev => ({ ...prev, equippedAvatarFrame: frameId }));
  };

  /** Buy a frame with gems and immediately equip it */
  const buyFrameWithGems = (frameId: AvatarFrameId): boolean => {
    const frame = getFrame(frameId);
    if (!frame) return false;
    const cur = statsRef.current;
    const unlocked = cur.unlockedAvatarFrames ?? ['none', 'gold_flame'];
    if (cur.isFounder || unlocked.includes(frameId)) {
      equipFrame(frameId);
      return true;
    }
    if (frame.priceGems <= 0 || (cur.gems || 0) < frame.priceGems) {
      sound.playWrong();
      return false;
    }
    sound.playVictory();
    confetti({ particleCount: 60, spread: 70, colors: [frame.glowColor, '#fbbf24'] });
    setStats(prev => {
      const prevFrames = prev.unlockedAvatarFrames ?? ['none', 'gold_flame'];
      return {
        ...prev,
        gems: Math.max(0, (prev.gems || 0) - frame.priceGems),
        unlockedAvatarFrames: prevFrames.includes(frameId) ? prevFrames : [...prevFrames, frameId],
        equippedAvatarFrame: frameId,
      };
    });
    return true;
  };

  const addXpAndGems = (xp: number, gems: number) => {
    setStats(prev => {
      const xpMultiplier = xp > 0 ? computeXpMultiplier(prev) : 1;
      const effectiveXp = xp * xpMultiplier;
      const newXp = prev.xp + effectiveXp;
      const newGems = prev.gems + gems;
      const weeklyState = effectiveXp > 0 ? computeWeeklyXpState(prev, effectiveXp) : {};
      if (effectiveXp <= 0) {
        return {
          ...prev,
          xp: newXp,
          gems: newGems,
        };
      }
      const { nextStreak, todayStr, dailyQuest, nextStreakFreezeCount } = computeNextStreakState(prev);
      return {
        ...prev,
        xp: newXp,
        gems: newGems,
        ...weeklyState,
        streak: nextStreak,
        inventory: {
          ...prev.inventory,
          streakFreeze: nextStreakFreezeCount,
        },
        lastActiveDate: todayStr,
        currentLevel: Math.floor(newXp / 100) + 1,
        levelProgress: newXp % 100,
        dailyQuestProgress: {
          ...dailyQuest,
          completedLessonsToday: dailyQuest.completedLessonsToday + 1,
          xpGainedToday: dailyQuest.xpGainedToday + effectiveXp,
        },
      };
    });
  };

  const recordReelsAnswer = (isCorrect: boolean, xpEarned: number, currentCombo: number) => {
    setStats(prev => {
      const prevReels = prev.reelsStats || { solved: 0, correct: 0, bestCombo: 0, xpEarned: 0 };
      const xpMultiplier = computeXpMultiplier(prev);
      const gainedXp = isCorrect ? Math.max(0, xpEarned * xpMultiplier) : 0;
      const gainedGems = isCorrect && currentCombo > 0 && currentCombo % 3 === 0 ? 2 : isCorrect ? 1 : 0;
      const newXp = prev.xp + gainedXp;
      const newGems = prev.gems + gainedGems;
      const weeklyState = computeWeeklyXpState(prev, gainedXp);
      const nextReels = {
        solved: prevReels.solved + 1,
        correct: prevReels.correct + (isCorrect ? 1 : 0),
        bestCombo: Math.max(prevReels.bestCombo || 0, currentCombo),
        xpEarned: prevReels.xpEarned + gainedXp,
      };
      if (gainedXp <= 0) {
        return {
          ...prev,
          totalQuestionsAnswered: (prev.totalQuestionsAnswered || 0) + 1,
          reelsStats: nextReels,
        };
      }
      const { nextStreak, todayStr, dailyQuest, nextStreakFreezeCount } = computeNextStreakState(prev);
      return {
        ...prev,
        xp: newXp,
        gems: newGems,
        ...weeklyState,
        streak: nextStreak,
        inventory: {
          ...prev.inventory,
          streakFreeze: nextStreakFreezeCount,
        },
        lastActiveDate: todayStr,
        currentLevel: Math.floor(newXp / 100) + 1,
        levelProgress: newXp % 100,
        totalQuestionsAnswered: (prev.totalQuestionsAnswered || 0) + 1,
        reelsStats: nextReels,
        dailyQuestProgress: {
          ...dailyQuest,
          xpGainedToday: dailyQuest.xpGainedToday + gainedXp,
        },
      };
    });
  };

  const upgradeToPro = () => {
    sound.playVictory();
    confetti({ particleCount: 80, spread: 75 });
    setStats(prev => {
      const prevFrames = prev.unlockedAvatarFrames ?? ['none', 'gold_flame'];
      const prevCostumes = prev.unlockedCostumes ?? ['classic'];
      const nextFrames = prevFrames.includes('royal_crown')
        ? prevFrames
        : [...prevFrames, 'royal_crown' as AvatarFrameId];
      const nextCostumes = prevCostumes.includes('king')
        ? prevCostumes
        : [...prevCostumes, 'king' as KnowzaCostume];
      return {
        ...prev,
        isPro: true,
        hearts: 9999,
        maxHearts: 9999,
        lastHeartRegenAt: undefined,
        hasAdFree: true,
        hasAiPackage: true,
        streakBonusMultiplier: 2,
        gems: (prev.gems || 0) + 1000,
        unlockedAvatarFrames: nextFrames,
        unlockedCostumes: nextCostumes,
        equippedAvatarFrame: 'royal_crown',
        selectedCostume: 'king',
        customBear: undefined,
      };
    });
  };

  const applyPackageRewards = (prev: UserStats, pkgId: string, playToken?: string): UserStats => {
    const pkg = STORE_PACKAGES.find((p) => p.id === pkgId);
    if (!pkg) return prev;
    const prevFrames = prev.unlockedAvatarFrames ?? ['none', 'gold_flame'];
    const prevCostumes = prev.unlockedCostumes ?? ['classic'];
    const nextFrames =
      pkg.frameId && !prevFrames.includes(pkg.frameId)
        ? [...prevFrames, pkg.frameId]
        : prevFrames;
    const nextCostumes =
      pkg.costume && !prevCostumes.includes(pkg.costume)
        ? [...prevCostumes, pkg.costume]
        : prevCostumes;
    const prevThemes = prev.unlockedVipThemes || ['classic'];
    const nextThemes = prevThemes.includes(pkg.vipTheme)
      ? prevThemes
      : [...prevThemes, pkg.vipTheme];
    const prevPurchased = prev.purchasedPackages || [];
    const nextPurchased = prevPurchased.includes(pkg.id) ? prevPurchased : [...prevPurchased, pkg.id];
    const themeMeta = VIP_THEMES[pkg.vipTheme];
    const nextTokens = playToken
      ? { ...(prev.playBillingTokens || {}), [pkg.playProductId]: playToken }
      : prev.playBillingTokens;
    const prevInv = prev.inventory || { streakFreeze: 0, doubleXpMinutes: 0 };

    return {
      ...prev,
      isPro: Boolean(prev.isPro || pkg.unlocksPro),
      hasAdFree: Boolean(prev.hasAdFree || pkg.unlocksAdFree || pkg.unlocksPro),
      hasAiPackage: Boolean(prev.hasAiPackage || pkg.unlocksAi || pkg.unlocksPro),
      hasMoonBundle: Boolean(prev.hasMoonBundle || pkg.id === 'moon_wolf'),
      hasCyberBundle: Boolean(prev.hasCyberBundle || pkg.id === 'cyber_warrior'),
      hasChessMasterPack: Boolean(prev.hasChessMasterPack || pkg.id === 'chess_master_vip' || pkg.id === 'chess_emperor_vip'),
      hasChessGrandmasterPack: Boolean(prev.hasChessGrandmasterPack || pkg.id === 'chess_emperor_vip'),
      chessBoardTheme:
        pkg.id === 'chess_emperor_vip'
          ? 'obsidian_gold'
          : pkg.id === 'chess_master_vip'
            ? 'emerald_tournament'
            : prev.chessBoardTheme,
      chessPieceSet:
        pkg.id === 'chess_emperor_vip'
          ? 'knowza_bear'
          : pkg.id === 'chess_master_vip'
            ? 'royal_crystal'
            : prev.chessPieceSet,
      hearts: pkg.unlimitedHearts ? 9999 : pkg.id === 'cyber_warrior' ? Math.max(prev.hearts, prev.maxHearts) : prev.hearts,
      maxHearts: pkg.unlimitedHearts ? 9999 : prev.maxHearts,
      lastHeartRegenAt: pkg.unlimitedHearts || pkg.id === 'cyber_warrior' ? undefined : prev.lastHeartRegenAt,
      gems: (prev.gems || 0) + (pkg.gemsBonus || 0),
      xpMultiplierBonus: Math.max(prev.xpMultiplierBonus || 1, pkg.xpMultiplier || 1),
      streakBonusMultiplier: Math.max(prev.streakBonusMultiplier || 1, pkg.xpMultiplier || 1),
      inventory: {
        ...prevInv,
        streakFreeze: (prevInv.streakFreeze || 0) + (pkg.streakFreezeBonus || 0),
      },
      unlockedAvatarFrames: nextFrames,
      unlockedCostumes: nextCostumes,
      equippedAvatarFrame: pkg.frameId || prev.equippedAvatarFrame,
      selectedCostume: pkg.costume || prev.selectedCostume,
      activeVipTheme: pkg.vipTheme,
      unlockedVipThemes: nextThemes,
      purchasedPackages: nextPurchased,
      activeBearPose: pkg.poseReward || prev.activeBearPose || 'dance',
      bannerColor: themeMeta ? themeMeta.cardGradient.replace(' text-white', '') : prev.bannerColor,
      customBear: pkg.costume
        ? undefined
        : prev.customBear
        ? { ...prev.customBear, auraColor: themeMeta?.auraColor || prev.customBear.auraColor }
        : undefined,
      playBillingTokens: nextTokens,
    };
  };

  const purchasePackage = (pkgId: string, playToken?: string) => {
    sound.playVictory();
    confetti({ particleCount: 85, spread: 75 });
    setStats((prev) => applyPackageRewards(prev, pkgId, playToken));
  };

  const purchaseGemPack = (packId: string, playToken?: string) => {
    const pack = GEM_PACKS.find((g) => g.id === packId);
    if (!pack) return;
    sound.playVictory();
    confetti({ particleCount: 75, spread: 70 });
    setStats((prev) => ({
      ...prev,
      gems: (prev.gems || 0) + pack.gems,
      playBillingTokens: playToken
        ? { ...(prev.playBillingTokens || {}), [pack.playProductId]: playToken }
        : prev.playBillingTokens,
    }));
  };

  const setActiveVipTheme = (themeId: VipThemeId) => {
    sound.playClick();
    const meta = VIP_THEMES[themeId];
    setStats((prev) => ({
      ...prev,
      activeVipTheme: themeId,
      bannerColor: meta ? meta.cardGradient.replace(' text-white', '') : prev.bannerColor,
      customBear: prev.customBear
        ? { ...prev.customBear, auraColor: meta?.auraColor || 'none' }
        : undefined,
    }));
  };

  const setActiveBearPose = (pose: BearPoseId) => {
    sound.playClick();
    setStats((prev) => ({
      ...prev,
      activeBearPose: pose,
    }));
  };

  const setChessBoardTheme = (themeId: ChessBoardThemeId) => {
    sound.playClick();
    setStats((prev) => ({
      ...prev,
      chessBoardTheme: themeId,
    }));
  };

  const setChessPieceSet = (setId: ChessPieceSetId) => {
    sound.playClick();
    setStats((prev) => ({
      ...prev,
      chessPieceSet: setId,
    }));
  };

  const unlockChessMasterPack = (): boolean => {
    const current = statsRef.current;
    if (current.hasChessMasterPack || current.isPro || current.isFounder) {
      setStats((prev) => ({
        ...prev,
        hasChessMasterPack: true,
        chessBoardTheme: 'imperial_marble',
        activeVipTheme: 'grandmaster_gold',
        unlockedVipThemes: (prev.unlockedVipThemes || ['classic']).includes('grandmaster_gold')
          ? prev.unlockedVipThemes
          : [...(prev.unlockedVipThemes || ['classic']), 'grandmaster_gold'],
      }));
      return true;
    }
    const cost = 450;
    if ((current.gems || 0) < cost) {
      sound.playWrong();
      return false;
    }
    sound.playVictory();
    confetti({ particleCount: 85, spread: 75 });
    setStats((prev) => {
      const gainedXp = 250;
      const newXp = (prev.xp || 0) + gainedXp;
      const prevThemes = prev.unlockedVipThemes || ['classic'];
      return {
        ...prev,
        gems: Math.max(0, (prev.gems || 0) - cost),
        xp: newXp,
        ...computeWeeklyXpState(prev, gainedXp),
        hasChessMasterPack: true,
        chessBoardTheme: 'imperial_marble',
        activeVipTheme: 'grandmaster_gold',
        unlockedVipThemes: prevThemes.includes('grandmaster_gold')
          ? prevThemes
          : [...prevThemes, 'grandmaster_gold'],
        purchasedPackages: (prev.purchasedPackages || []).includes('chess_master_pack')
          ? prev.purchasedPackages
          : [...(prev.purchasedPackages || []), 'chess_master_pack'],
        title: 'Satranç Büyükustası ♟️',
      };
    });
    return true;
  };

  const recordChessResult = (won: boolean, isDraw: boolean) => {
    const delta = won ? 18 : isDraw ? 2 : -12;
    setStats((prev) => ({
      ...prev,
      chessElo: Math.max(400, (prev.chessElo || 1000) + delta),
      chessWins: (prev.chessWins || 0) + (won ? 1 : 0),
      chessLosses: (prev.chessLosses || 0) + (!won && !isDraw ? 1 : 0),
    }));
  };

  const applyRestoredPlayProducts = (productIds: string[], tokens: Record<string, string>): number => {
    if (!productIds.length) return 0;
    const current = statsRef.current;
    let restoredCount = 0;

    productIds.forEach((sku) => {
      const pkg = STORE_PACKAGES.find((p) => p.playProductId === sku);
      if (pkg && !(current.purchasedPackages || []).includes(pkg.id)) {
        restoredCount += 1;
        return;
      }
      if (sku.startsWith('knowza_costume_')) {
        const costumeId = sku.replace('knowza_costume_', '') as KnowzaCostume;
        if (
          KNOWZA_COSTUMES.some((c) => c.id === costumeId) &&
          !(current.unlockedCostumes || []).includes(costumeId)
        ) {
          restoredCount += 1;
        }
        return;
      }
      if (sku.startsWith('knowza_frame_')) {
        const frameId = sku.replace('knowza_frame_', '') as AvatarFrameId;
        if (
          AVATAR_FRAMES.some((f) => f.id === frameId) &&
          !(current.unlockedAvatarFrames || []).includes(frameId)
        ) {
          restoredCount += 1;
        }
      }
    });

    if (restoredCount === 0) return 0;

    setStats((prev) => {
      let next = { ...prev };
      productIds.forEach((sku) => {
        const pkg = STORE_PACKAGES.find((p) => p.playProductId === sku);
        if (pkg && !(next.purchasedPackages || []).includes(pkg.id)) {
          next = applyPackageRewards(next, pkg.id, tokens[sku]);
          return;
        }
        if (sku.startsWith('knowza_costume_')) {
          const costumeId = sku.replace('knowza_costume_', '') as KnowzaCostume;
          if (
            KNOWZA_COSTUMES.some((c) => c.id === costumeId) &&
            !(next.unlockedCostumes || []).includes(costumeId)
          ) {
            next = {
              ...next,
              unlockedCostumes: [...(next.unlockedCostumes || []), costumeId],
              playBillingTokens: tokens[sku]
                ? { ...(next.playBillingTokens || {}), [sku]: tokens[sku] }
                : next.playBillingTokens,
            };
          }
          return;
        }
        if (sku.startsWith('knowza_frame_')) {
          const frameId = sku.replace('knowza_frame_', '') as AvatarFrameId;
          if (
            AVATAR_FRAMES.some((f) => f.id === frameId) &&
            !(next.unlockedAvatarFrames || []).includes(frameId)
          ) {
            next = {
              ...next,
              unlockedAvatarFrames: [...(next.unlockedAvatarFrames || []), frameId],
              playBillingTokens: tokens[sku]
                ? { ...(next.playBillingTokens || {}), [sku]: tokens[sku] }
                : next.playBillingTokens,
            };
          }
        }
      });
      return next;
    });

    sound.playVictory();
    confetti({ particleCount: 65, spread: 70 });
    return restoredCount;
  };

  useEffect(() => {
    const email = (stats.email || '').trim().toLowerCase();
    if (!stats.isLoggedIn || !email || !isNativePlayBillingAvailable()) return;
    if (restoredPlayEmailRef.current === email) return;
    restoredPlayEmailRef.current = email;

    restorePlayStorePurchases()
      .then((res) => {
        if (res.ownedProductIds.length > 0) {
          applyRestoredPlayProducts(res.ownedProductIds, res.tokens);
        }
      })
      .catch(() => {
        // ignore silent background restore failures
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats.isLoggedIn, stats.email]);

  const buyCostumeDirect = (costumeId: KnowzaCostume) => {
    sound.playVictory();
    confetti({ particleCount: 60, spread: 60 });
    setStats(prev => {
      const prevCostumes = prev.unlockedCostumes ?? ['classic'];
      return {
        ...prev,
        unlockedCostumes: prevCostumes.includes(costumeId)
          ? prevCostumes
          : [...prevCostumes, costumeId],
        selectedCostume: costumeId,
        customBear: undefined,
      };
    });
  };

  const refillHeartsFromAd = () => {
    sound.playVictory();
    setStats(prev => ({
      ...prev,
      hearts: prev.maxHearts || 5,
      lastHeartRegenAt: undefined,
    }));
  };

  const buyFrameDirect = (frameId: AvatarFrameId) => {
    sound.playVictory();
    confetti({ particleCount: 60, spread: 60 });
    setStats(prev => {
      const prevFrames = prev.unlockedAvatarFrames ?? ['none', 'gold_flame'];
      return {
        ...prev,
        unlockedAvatarFrames: prevFrames.includes(frameId)
          ? prevFrames
          : [...prevFrames, frameId],
        equippedAvatarFrame: frameId,
      };
    });
  };

  const setRegionAndLang = (region: RegionCode, lang: AppLang) => {
    saveRegionAndLangStorage(region, lang);
    setRegionCode(region);
    setAppLang(lang);
    setStats(prev => ({
      ...prev,
      regionCode: region,
      appLang: lang,
    }));
  };

  const currentYear = getCurrentYear();
  const usedThisYear =
    stats.streakRestoresYear === currentYear ? stats.streakRestoresUsed || 0 : 0;
  const remainingStreakRestores = Math.max(0, MAX_ANNUAL_STREAK_RESTORES - usedThisYear);

  // Detect if user missed 2+ days; auto-consume Streak Freeze if diffDays === 2, else trigger recovery modal
  useEffect(() => {
    if (!stats.lastActiveDate || (stats.streak || 0) <= 0 || stats.brokenStreakValue) return;
    const todayStr = getTodayIsoDate();
    const diffDays = getDayDiff(stats.lastActiveDate, todayStr);
    if (diffDays === 2 && (stats.inventory?.streakFreeze || 0) > 0) {
      setStats(prev => {
        if ((prev.inventory?.streakFreeze || 0) <= 0) return prev;
        return {
          ...prev,
          inventory: {
            ...prev.inventory,
            streakFreeze: prev.inventory.streakFreeze - 1,
          },
          lastActiveDate: todayStr,
        };
      });
      return;
    }
    if (diffDays >= 2) {
      setStats(prev => {
        if ((prev.streak || 0) <= 0) return prev;
        return {
          ...prev,
          brokenStreakValue: prev.streak,
          streak: 0,
        };
      });
    }
  }, [stats.lastActiveDate, stats.streak, stats.brokenStreakValue, stats.inventory?.streakFreeze]);

  const restoreBrokenStreak = (): { success: boolean; remaining: number } => {
    const yr = getCurrentYear();
    const used = stats.streakRestoresYear === yr ? stats.streakRestoresUsed || 0 : 0;
    if (used >= MAX_ANNUAL_STREAK_RESTORES || !stats.brokenStreakValue) {
      return { success: false, remaining: Math.max(0, MAX_ANNUAL_STREAK_RESTORES - used) };
    }
    const nextUsed = used + 1;
    const remaining = Math.max(0, MAX_ANNUAL_STREAK_RESTORES - nextUsed);
    sound.playVictory();
    confetti({ particleCount: 90, spread: 75 });
    setStats(prev => ({
      ...prev,
      streak: Math.max(1, prev.brokenStreakValue || 1),
      lastActiveDate: getTodayIsoDate(),
      streakRestoresYear: yr,
      streakRestoresUsed: nextUsed,
      brokenStreakValue: undefined,
    }));
    return { success: true, remaining };
  };

  const dismissBrokenStreak = () => {
    setStats(prev => ({
      ...prev,
      brokenStreakValue: undefined,
      streak: 0,
    }));
  };

  const updateCustomBear = (config: CustomBearConfig) => {
    sound.playClick();
    setStats(prev => {
      const next = {
        ...prev,
        customBear: config,
      };
      return isFounderAccount(prev.email) ? applyFounderPrivileges(next) : next;
    });
  };

  const completeOnboarding = (data: {
    username?: string;
    targetGoal: CourseCategory;
    dailyGoalQuestions?: number;
    preferredQuickTools?: QuickToolId[];
    email?: string;
  }) => {
    sound.playVictory();
    confetti({ particleCount: 90, spread: 80 });

    const goalTitles: Record<CourseCategory, string> = {
      yks: 'YKS Derece Adayı 🎓',
      lgs: 'LGS Şampiyonu 📚',
      kpss: 'KPSS Memur Adayı 🏛️',
      ehliyet: 'Ehliyet Sürücü Adayı 🚗',
      kodlama: 'Geleceğin Yazılımcısı 💻',
      dil: 'İngilizce Kaşifi 🇬🇧',
      dil_alm: 'Almanca Ustası 🇩🇪',
      dil_fra: 'Fransızca Hatibi 🇫🇷',
      dil_isp: 'İspanyolca Seyyahı 🇪🇸',
      dil_bos: 'Boşnakça Dostu 🇧🇦',
      satranc: 'Satranç Büyükustası ♟️',
    };

    const defaultToolsByGoal: Record<CourseCategory, QuickToolId[]> = {
      yks: ['tests', 'exams', 'duel', 'countdown'],
      lgs: ['tests', 'exams', 'duel', 'countdown'],
      kpss: ['tests', 'exams', 'countdown', 'errors'],
      ehliyet: ['tests', 'exams', 'aicoach', 'errors'],
      kodlama: ['tests', 'codelab', 'duel', 'aicoach'],
      satranc: ['chess', 'tests', 'aicoach', 'duel'],
      dil: ['tests', 'reels', 'aicoach', 'duel'],
      dil_alm: ['tests', 'reels', 'aicoach', 'duel'],
      dil_fra: ['tests', 'reels', 'aicoach', 'duel'],
      dil_isp: ['tests', 'reels', 'aicoach', 'duel'],
      dil_bos: ['tests', 'reels', 'aicoach', 'duel'],
    };

    setStats(prev => {
      const nextTools = (data.preferredQuickTools && data.preferredQuickTools.length > 0)
        ? data.preferredQuickTools
        : (prev.preferredQuickTools && prev.preferredQuickTools.length > 0
            ? prev.preferredQuickTools
            : defaultToolsByGoal[data.targetGoal]);

      const nextName = data.username !== undefined
        ? (data.username.trim() === 'Öğrenci' ? '' : data.username.trim())
        : prev.username;

      return {
        ...prev,
        username: nextName,
        email: data.email || prev.email,
        isLoggedIn: true,
        targetGoal: data.targetGoal,
        selectedCourseId: data.targetGoal,
        dailyGoalQuestions: data.dailyGoalQuestions || 25,
        preferredQuickTools: nextTools,
        title: goalTitles[data.targetGoal] || prev.title,
        hasCompletedOnboarding: true
      };
    });
    localStorage.setItem('knowza_has_started', 'true');
  };

  const updateUserPreferences = (data: {
    username?: string;
    targetGoal?: CourseCategory;
    dailyGoalQuestions?: number;
    preferredQuickTools?: QuickToolId[];
  }) => {
    setStats(prev => {
      const updated = { ...prev };
      if (data.username !== undefined) {
        updated.username = data.username.trim() === 'Öğrenci' ? '' : data.username.trim();
      }
      if (data.targetGoal) {
        updated.targetGoal = data.targetGoal;
        updated.selectedCourseId = data.targetGoal;
      }
      if (data.dailyGoalQuestions) updated.dailyGoalQuestions = data.dailyGoalQuestions;
      if (data.preferredQuickTools && data.preferredQuickTools.length > 0) {
        updated.preferredQuickTools = data.preferredQuickTools;
      }
      return updated;
    });
  };

  // User Level & XP calculation
  const userLevel = Math.floor(stats.xp / 100) + 1;
  const levelProgress = stats.xp % 100;

  // Dynamic Real-Account Leaderboard (Zero fake users)
  const userEmoji = stats.avatar === 'haribo' ? '🍯' : (AVATAR_MAP[stats.avatar]?.emoji || '🎓');
  const currentIdentity = getDisplayIdentity(stats);
  const currentTier: LeaderboardUser['tier'] =
    stats.xp >= 500 ? 'diamond' : stats.xp >= 250 ? 'gold' : stats.xp >= 100 ? 'silver' : 'bronze';

  const localSaved = listSavedAccounts().filter(
    (acc) => normalizeEmail(acc.email) !== normalizeEmail(stats.email || '')
  );

  const realEntries: LeaderboardUser[] = [
    {
      id: 'lb-user',
      name: `${currentIdentity.primary} (${stats.eloRating} ELO)`,
      avatar: userEmoji,
      xp: stats.xp,
      tier: currentTier,
      isCurrentUser: true,
      costume: stats.selectedCostume,
      frameId: stats.equippedAvatarFrame ?? 'none',
    },
    ...serverPlayers
      .filter((p) => p.xp !== stats.xp || p.name !== currentIdentity.primary)
      .slice(0, 15)
      .map((p) => ({
        id: p.id,
        name: `${p.name} (${p.eloRating} ELO)`,
        avatar: '🐻',
        xp: p.xp,
        tier: p.tier,
        costume: p.costume || 'classic',
        frameId: p.frameId || 'none',
      })),
  ];

  // Add other local saved accounts on this device if server list didn't already include them
  if (realEntries.length <= 1 && localSaved.length > 0) {
    const fallbackCostumes: KnowzaCostume[] = ['graduate', 'cyber', 'king', 'party', 'astronaut'];
    localSaved.forEach((acc, idx) => {
      const label = acc.username || acc.email.split('@')[0];
      realEntries.push({
        id: `local-${idx}`,
        name: `${label} (${acc.eloRating} ELO)`,
        avatar: '🐻',
        xp: acc.xp,
        tier: acc.xp >= 500 ? 'diamond' : acc.xp >= 250 ? 'gold' : acc.xp >= 100 ? 'silver' : 'bronze',
        costume: fallbackCostumes[idx % fallbackCostumes.length],
        frameId: 'gold_flame',
      });
    });
  }

  const leaderboard: LeaderboardUser[] = realEntries.sort((a, b) => b.xp - a.xp);

  // Evaluate Weekly League rollover rewards automatically whenever week key changes
  useEffect(() => {
    const currentWeek = getIsoWeekKey();
    if (!stats.isLoggedIn) return;
    if (stats.weeklyLeagueKey && stats.weeklyLeagueKey !== currentWeek && !stats.pendingLeagueReward) {
      const outcome = evaluateWeeklyLeagueOutcome(stats.leagueDivisionIndex || 0, stats.weeklyLeagueXp || 0);
      setStats((prev) => ({
        ...prev,
        weeklyLeagueKey: currentWeek,
        weeklyLeagueXp: 0,
        pendingLeagueReward: {
          weekKey: prev.weeklyLeagueKey || currentWeek,
          rank: outcome.estimatedRank,
          rewardGems: outcome.rewardGems,
          rewardXp: outcome.rewardXp,
          outcome: outcome.outcome,
          newDivision: outcome.newDivisionName,
          nextDivisionIndex: outcome.nextDivisionIndex,
        },
      }));
    } else if (!stats.weeklyLeagueKey) {
      setStats((prev) => ({ ...prev, weeklyLeagueKey: currentWeek }));
    }
  }, [stats.isLoggedIn, stats.weeklyLeagueKey]);

  const claimWeeklyLeagueReward = () => {
    if (!stats.pendingLeagueReward) return null;
    const reward = stats.pendingLeagueReward;
    sound.playVictory();
    confetti({ particleCount: 90, spread: 80 });
    setStats((prev) => {
      if (!prev.pendingLeagueReward) return prev;
      const nextXp = (prev.xp || 0) + reward.rewardXp;
      return {
        ...prev,
        gems: (prev.gems || 0) + reward.rewardGems,
        xp: nextXp,
        currentLevel: Math.floor(nextXp / 100) + 1,
        levelProgress: nextXp % 100,
        leagueDivisionIndex: reward.nextDivisionIndex,
        pendingLeagueReward: null,
      };
    });
    return { gems: reward.rewardGems, xp: reward.rewardXp, outcome: reward.outcome };
  };

  return (
    <GameContext.Provider
      value={{
        stats,
        selectedCourseId: stats.selectedCourseId,
        setSelectedCourseId,
        activeLesson,
        startLesson,
        closeLesson,
        completeLesson,
        openChest,
        loseHeart,
        refillHearts,
        buyShopItem,
        notes,
        addNote,
        deleteNote,
        soundMuted,
        toggleSound,
        leaderboard,
        refreshLeaderboard,
        setTheme,
        setAvatar,
        setTitle,
        setBannerColor,
        userLevel,
        levelProgress,
        updateElo,
        addMistake,
        removeMistake,
        clearAllMistakes,
        updateUsername,
        loginUser,
        logoutUser,
        buyCostume,
        selectCostume,
        equipFrame,
        buyFrameWithGems,
        addXpAndGems,
        upgradeToPro,
        updateCustomBear,
        completeOnboarding,
        updateUserPreferences,
        activeAchievement,
        dismissAchievement,
        triggerAchievement,
        regionCode,
        appLang,
        setRegionAndLang,
        grantRewardedHeart,
        refillHeartsFromAd,
        recordReelsAnswer,
        nextHeartInSec,
        purchasePackage,
        purchaseGemPack,
        setActiveVipTheme,
        setActiveBearPose,
        setChessBoardTheme,
        setChessPieceSet,
        unlockChessMasterPack,
        recordChessResult,
        applyRestoredPlayProducts,
        buyCostumeDirect,
        buyFrameDirect,
        remainingStreakRestores,
        restoreBrokenStreak,
        dismissBrokenStreak,
        claimWeeklyLeagueReward,
        deleteCurrentAccount,
      }}
    >
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};
