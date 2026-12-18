import React, { useState } from 'react';
import { useGame } from '../context/GameContext';
import {
  ArrowLeft,
  Settings,
  User,
  Globe,
  Bell,
  Sliders,
  HelpCircle,
  ChevronRight,
  LogOut,
  Sparkles,
  Check,
  Edit3,
  Download,
  Compass,
  GraduationCap,
  Sun,
  Moon,
  ShieldCheck,
  Gift,
  Star
} from 'lucide-react';
import { KvkkPrivacyModal } from './KvkkPrivacyModal';
import { KnowzaReferralModal, KnowzaReviewPromptModal } from './KnowzaGrowthModals';
import { soundSystem } from '../utils/audio';
import { KnowzaAvatar } from './KnowzaAvatar';
import { getDisplayIdentity } from '../utils/accountStorage';
import { useDarkMode } from '../utils/theme';
import { REGIONS, LANGUAGES, RegionCode, AppLang, getRegionInfo, t } from '../i18n/locale';
import { getStreakTier, getEloLeague } from '../utils/streakTiers';
import { FriendsAndChatModal } from './FriendsAndChatModal';
import { VIP_THEMES, getActiveVipTheme } from '../data/packagesData';
import { BearPoseId, VipThemeId } from '../types';
import { restorePlayStorePurchases } from '../utils/playBilling';
import confetti from 'canvas-confetti';

interface KnowzaProfileProps {
  onBack?: () => void;
  onOpenAuth?: () => void;
  onOpenOnboarding?: () => void;
}

export const KnowzaProfile: React.FC<KnowzaProfileProps> = ({
  onBack,
  onOpenAuth,
  onOpenOnboarding
}) => {
  const {
    stats,
    updateUsername,
    logoutUser,
    regionCode,
    appLang,
    setRegionAndLang,
    remainingStreakRestores,
    leaderboard,
    selectCostume,
    setActiveVipTheme,
    applyRestoredPlayProducts,
    deleteCurrentAccount,
  } = useGame();
  const activeVipThemeMeta = getActiveVipTheme(stats.activeVipTheme);
  const currentRegionInfo = getRegionInfo(regionCode);
  const streakTier = getStreakTier(stats.streak || 0);
  const eloLeague = getEloLeague(stats.eloRating || 1000);
  const userRank = Math.max(1, leaderboard.findIndex((u) => u.isCurrentUser) + 1);
  const [showFriendsModal, setShowFriendsModal] = useState(false);
  const [showReferralModal, setShowReferralModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [isDark, toggleDarkMode] = useDarkMode();
  const displayIdentity = getDisplayIdentity(stats);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [bgmOn, setBgmOn] = useState(() => soundSystem.getBgmEnabled());
  const [sfxOn, setSfxOn] = useState(() => soundSystem.getSfxEnabled());
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(stats.username || '');
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showKvkkModal, setShowKvkkModal] = useState(false);
  const [activeModal, setActiveModal] = useState<string | null>(null);

  React.useEffect(() => {
    setNameInput(stats.username || '');
  }, [stats.username]);

  const handleSaveName = () => {
    const res = updateUsername(nameInput.trim());
    if (!res.success) {
      soundSystem.playWrong();
      setNameFeedback(res.error || 'Kullanıcı adı kaydedilemedi.');
      return;
    }
    setNameFeedback('Profil adı kaydedildi ✅');
    setIsEditingName(false);
    soundSystem.playCorrect();
    window.setTimeout(() => setNameFeedback(null), 2500);
  };

  const currentLevel = Math.max(1, Math.floor((stats.xp || 0) / 100) + 1);
  const currentXp = (stats.xp || 0) % 100;
  const targetXp = 100;
  const xpPercent = Math.min(100, Math.round((currentXp / targetXp) * 100));

  return (
    <div className="min-h-screen bg-[#FFFDF7] text-slate-800 pb-28 select-none">
      {/* Top Header */}
      <div className="sticky top-0 z-30 bg-[#FFFDF7] px-4 py-3 flex items-center justify-between border-b border-amber-100/50">
        <button
          onClick={onBack}
          className="w-10 h-10 rounded-full flex items-center justify-center text-slate-700 hover:bg-amber-100/60 active:scale-95 transition"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <span className="text-base font-bold text-slate-900">Profil</span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              soundSystem.playClick();
              toggleDarkMode();
            }}
            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-700 hover:bg-amber-100/60 active:scale-95 transition"
            title={isDark ? 'Açık Mod' : 'Koyu Mod'}
          >
            {isDark ? <Sun className="w-5 h-5 text-amber-400" /> : <Moon className="w-5 h-5" />}
          </button>
          <button
            onClick={() => setActiveModal('settings')}
            className="w-10 h-10 rounded-full flex items-center justify-center text-slate-700 hover:bg-amber-100/60 active:scale-95 transition"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="max-w-md md:max-w-3xl lg:max-w-5xl mx-auto px-5 pt-4 space-y-6">
        {/* Interactive VIP Stage & Living Animated Character Card */}
        <div
          className={`flex flex-col items-center text-center pt-5 pb-5 px-4 rounded-[32px] border-2 shadow-lg relative overflow-hidden bg-gradient-to-b ${activeVipThemeMeta.cardGradient} ${activeVipThemeMeta.cardBorder} ${
            activeVipThemeMeta.id === 'classic' ? 'text-slate-950 dark:text-slate-100' : 'text-white'
          } transition-all duration-500`}
        >
          {/* Active VIP Theme & Multiplier Pill Row */}
          <div className="w-full flex items-center justify-between gap-2 mb-3 z-10">
            <span className={`text-[10px] font-black px-2.5 py-1 rounded-full uppercase tracking-wider whitespace-nowrap ${activeVipThemeMeta.accentPillBg}`}>
              ✨ {activeVipThemeMeta.badgeLabel}
            </span>
            {(stats.xpMultiplierBonus || 1) > 1 || stats.isPro || stats.isFounder ? (
              <span className="text-[10px] font-black bg-emerald-500/25 border border-emerald-400/50 text-emerald-700 dark:text-emerald-200 px-2.5 py-1 rounded-full whitespace-nowrap">
                ⚡ {Math.max(stats.xpMultiplierBonus || 1, stats.isPro || stats.isFounder ? 2 : 1)}x XP AKTİF
              </span>
            ) : (
              <button
                onClick={() => setActiveModal('settings')}
                className={`text-[10px] font-black px-2.5 py-1 rounded-full transition whitespace-nowrap ${
                  activeVipThemeMeta.id === 'classic'
                    ? 'bg-black/10 hover:bg-black/20 text-slate-950 dark:bg-white/15 dark:hover:bg-white/25 dark:text-amber-100'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                🎨 Temalar
              </button>
            )}
          </div>

          {/* Live 3D Customized Bear Avatar */}
          <div className="relative mb-2 flex flex-col items-center">
            <div
              className="relative flex items-center justify-center rounded-full p-2"
              style={{ boxShadow: `0 0 36px ${activeVipThemeMeta.bearGlowColor}` }}
            >
              <KnowzaAvatar
                size="3xl"
                costume={stats.selectedCostume}
                customBear={stats.customBear}
                frameId={stats.equippedAvatarFrame ?? 'none'}
                pose={stats.activeBearPose || 'dance'}
                showFrameGlow={true}
              />
              {/* Verified badge */}
              <div className="absolute bottom-1 right-1 z-30 w-8 h-8 rounded-full bg-[#FFB800] border-2 border-white flex items-center justify-center shadow-md pointer-events-none">
                <Check className="w-4 h-4 text-slate-900 stroke-[3]" />
              </div>
            </div>
          </div>

          {/* Name & Editing */}
          {isEditingName ? (
            <div className="flex items-center gap-2 mb-1">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="px-3 py-1 bg-white border-2 border-amber-400 rounded-xl font-extrabold text-lg text-slate-900 text-center w-36 outline-none shadow-inner"
                autoFocus
              />
              <button
                onClick={handleSaveName}
                className="px-2.5 py-1 bg-amber-400 hover:bg-amber-500 rounded-xl text-xs font-bold text-slate-900 shadow-sm"
              >
                Kaydet
              </button>
            </div>
          ) : (
            <button
              onClick={() => {
                setNameFeedback(null);
                setIsEditingName(true);
              }}
              className="group flex items-center gap-1.5 text-xl font-extrabold hover:opacity-90 transition mt-1"
            >
              <span>{displayIdentity.primary}</span>
              <Edit3 className="w-4 h-4 opacity-60 group-hover:opacity-100 transition" />
            </button>
          )}
          {nameFeedback && (
            <span className="text-[11px] font-black text-amber-400 mt-1 mb-1">{nameFeedback}</span>
          )}

          {/* Quick Unlocked Mascot Costume Switcher */}
          {(stats.unlockedCostumes?.length || 0) > 1 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 my-2">
              {stats.unlockedCostumes.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    soundSystem.playClick();
                    selectCostume(c);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border transition ${
                    stats.selectedCostume === c
                      ? 'bg-[#FFB800] border-amber-600 text-slate-950 shadow-xs'
                      : 'bg-white/90 border-amber-200 text-slate-700 hover:bg-amber-50'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          {/* Founder Badge */}
          {stats.isFounder && (
            <div className="inline-flex items-center gap-1.5 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 text-xs font-black px-3 py-1 rounded-full shadow-md border border-amber-200 mb-2 animate-pulse">
              <span>👑</span>
              <span>Kurucu Üye & VIP</span>
              <span>✨</span>
            </div>
          )}

          {/* PRO Badge */}
          {stats.isPro && !stats.isFounder && (
            <div className="inline-flex items-center gap-1.5 bg-gradient-to-r from-[#FFB800] via-amber-400 to-orange-400 text-slate-950 text-xs font-black px-3.5 py-1 rounded-full shadow-md border border-amber-200 mb-2">
              <span>👑</span>
              <span>{t(appLang, 'profile_pro_badge')}</span>
              <span>⚡</span>
            </div>
          )}

          {/* Evolving Streak Flame Tier Badge */}
          <div className={`inline-flex items-center gap-1.5 bg-gradient-to-r ${streakTier.badgeGradient} text-white text-xs font-black px-3.5 py-1 rounded-full shadow-md mb-1`}>
            <span>{streakTier.emoji}</span>
            <span>{appLang === 'tr' ? streakTier.titleTr : streakTier.titleEn}</span>
            <span className="bg-black/20 px-1.5 py-0.5 rounded-full text-[10px]">
              {stats.streak || 0} Gün
              {streakTier.nextMilestone ? ` / 🎯 ${streakTier.nextMilestone}` : ' MAX'}
            </span>
          </div>
          <div className="text-[11px] font-bold opacity-85 mb-1.5">
            🛡️ {appLang === 'tr' ? `Yıllık Seri Kurtarma Hakkı: ${remainingStreakRestores}/3` : `Annual Streak Restores: ${remainingStreakRestores}/3`}
          </div>

          {/* League & Global Leaderboard Rank Pill */}
          <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black mb-2 ${eloLeague.badgeClass}`}>
            <span>{eloLeague.emoji}</span>
            <span>{appLang === 'tr' ? eloLeague.titleTr : eloLeague.titleEn}</span>
            <span>•</span>
            <span>{stats.eloRating || 1000} ELO</span>
            <span>•</span>
            <span>🏆 #{userRank}</span>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-bold opacity-80 mb-2">
            <span>Seviye {currentLevel}</span>
            <span>•</span>
            <span className="font-bold truncate max-w-[140px]">
              {stats.email || 'Kayıtlı Hesap'}
            </span>
            <span>•</span>
            <span className="font-extrabold uppercase">
              {stats.targetGoal || 'YKS'}
            </span>
          </div>

          {/* XP Progress Bar */}
          <div className="w-full max-w-xs space-y-1">
            <div className="w-full bg-black/25 h-3 rounded-full overflow-hidden p-0.5">
              <div
                className="h-full bg-gradient-to-r from-amber-400 to-[#FFB800] rounded-full transition-all duration-500 shadow-sm"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
            <div className="text-[12px] font-bold opacity-80 text-center">
              {currentXp.toLocaleString()} / {targetXp.toLocaleString()} XP
            </div>
          </div>
        </div>

        {/* Menu Items matching Screen 8 */}
        <div className="bg-white rounded-3xl p-2 shadow-sm border border-amber-100/70 divide-y divide-amber-50">
          {/* Hedef Değiştirme */}
          {onOpenOnboarding && (
            <button
              onClick={onOpenOnboarding}
              className="w-full flex items-center justify-between p-3.5 hover:bg-amber-50/60 rounded-2xl transition text-left group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#FFB800] to-amber-400 text-slate-900 flex items-center justify-center shadow-xs">
                  <Compass className="w-5 h-5 text-slate-900" />
                </div>
                <div>
                  <span className="text-sm font-black text-slate-900 block">Hedef Sınavım</span>
                  <span className="text-[11px] font-bold text-amber-800">
                    🎯 {stats.targetGoal?.toUpperCase() || 'YKS'} ({stats.dailyGoalQuestions || 25} Soru/Gün)
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold text-amber-700 dark:text-amber-200 bg-amber-100 dark:bg-amber-900/40 px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0">
                  Değiştir
                </span>
                <ChevronRight className="w-5 h-5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>
          )}

          {/* Arkadaşlar & Kurallı Sohbet */}
          <button
            onClick={() => setShowFriendsModal(true)}
            className="w-full flex items-center justify-between p-3.5 hover:bg-amber-50/60 rounded-2xl transition text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              <div>
                <span className="text-sm font-black text-slate-900 block">Arkadaşlar & Kurallı Sohbet</span>
                <span className="text-[11px] font-bold text-slate-500">
                  Arkadaş ekle, lig/seri gör & güvenli sohbet (Otomatik ban korumalı)
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          {/* Arkadaşını Davet Et */}
          <button
            onClick={() => setShowReferralModal(true)}
            className="w-full flex items-center justify-between p-3.5 hover:bg-amber-50/60 rounded-2xl transition text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                <Gift className="w-5 h-5" />
              </div>
              <div>
                <span className="text-sm font-black text-slate-900 block">Arkadaşını Davet Et • +250 💎</span>
                <span className="text-[11px] font-bold text-slate-500">
                  Davet kodunu paylaş, arkadaşın katılsın, ödül kazan!
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          {/* Google Play Değerlendirme */}
          <button
            onClick={() => setShowReviewModal(true)}
            className="w-full flex items-center justify-between p-3.5 hover:bg-amber-50/60 rounded-2xl transition text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-yellow-100 text-yellow-700 flex items-center justify-center">
                <Star className="w-5 h-5 fill-yellow-500 text-yellow-600" />
              </div>
              <div>
                <span className="text-sm font-black text-slate-900 block">Knowza&apos;yı Değerlendir ⭐</span>
                <span className="text-[11px] font-bold text-slate-500">
                  Google Play&apos;de puan ver, uygulamayı büyütmemize destek ol
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          {/* Ülke & Dil / Sınav Sistemi */}
          <button
            onClick={() => setActiveModal('region')}
            className="w-full flex items-center justify-between p-3.5 hover:bg-amber-50/60 rounded-2xl transition text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <span className="text-sm font-black text-slate-900 block">{t(appLang, 'profile_region_title')}</span>
                <span className="text-[11px] font-bold text-slate-500">
                  {currentRegionInfo.flag} {currentRegionInfo.name} • {currentRegionInfo.examSystemName}
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          {/* Profil Bilgileri */}
          <button
            onClick={() => setActiveModal('profileInfo')}
            className="w-full flex items-center justify-between p-3.5 hover:bg-amber-50/60 rounded-2xl transition text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100/70 text-amber-900 flex items-center justify-center">
                <User className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-slate-800">Profil Bilgileri</span>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          {/* Dil Tercihleri */}
          <button
            onClick={() => setActiveModal('languages')}
            className="w-full flex items-center justify-between p-3.5 hover:bg-amber-50/60 rounded-2xl transition text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-purple-100/70 text-purple-700 flex items-center justify-center">
                <Globe className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-slate-800">Dil Tercihleri</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-400">Türkçe / İngilizce</span>
              <ChevronRight className="w-5 h-5 text-slate-400" />
            </div>
          </button>

          {/* Bildirimler (Toggle Switch) */}
          <div className="w-full flex items-center justify-between p-3.5 rounded-2xl">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-100/70 text-amber-800 flex items-center justify-center">
                <Bell className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-slate-800">Bildirimler</span>
            </div>
            <button
              onClick={() => {
                soundSystem.playClick();
                setNotificationsEnabled(!notificationsEnabled);
              }}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                notificationsEnabled ? 'bg-[#FFB800]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-md transition-transform ${
                  notificationsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Hesap Ayarları */}
          <button
            onClick={() => (onOpenAuth ? onOpenAuth() : setActiveModal('account'))}
            className="w-full flex items-center justify-between p-3.5 hover:bg-amber-50/60 rounded-2xl transition text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <span className="text-sm font-bold text-slate-800 block">Hesap Ayarları</span>
                <span className="text-[11px] font-medium text-slate-400">
                  {!stats.isLoggedIn ? 'Misafir Hesabı (Google ile bağla)' : stats.email || 'Giriş yapıldı'}
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          {/* Yardım & Destek */}
          <button
            onClick={() => setActiveModal('help')}
            className="w-full flex items-center justify-between p-3.5 hover:bg-amber-50/60 rounded-2xl transition text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center">
                <HelpCircle className="w-5 h-5" />
              </div>
              <span className="text-sm font-bold text-slate-800">Yardım & Destek</span>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>

          {/* KVKK & Gizlilik Politikası */}
          <button
            onClick={() => {
              soundSystem.playClick();
              setShowKvkkModal(true);
            }}
            className="w-full flex items-center justify-between p-3.5 hover:bg-amber-50/60 rounded-2xl transition text-left"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-sm font-bold text-slate-800 block">KVKK &amp; Gizlilik Politikası</span>
                <span className="text-[11px] font-medium text-slate-400">6698 Sayılı Kanun Aydınlatma Metni</span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400" />
          </button>
        </div>

        {/* Logout, Account Deletion (Play Store Policy) & Sign-In */}
        {stats.isLoggedIn ? (
          <div className="space-y-2">
            <button
              onClick={() => {
                soundSystem.playClick();
                setShowLogoutConfirm(true);
              }}
              className="w-full py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs flex items-center justify-center gap-2 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Hesaptan Çıkış Yap</span>
            </button>
            <button
              onClick={() => {
                soundSystem.playClick();
                setShowDeleteConfirm(true);
              }}
              className="w-full py-2 rounded-2xl text-slate-400 hover:text-rose-600 font-bold text-[11px] transition"
            >
              Hesabı ve Tüm Verileri Kalıcı Olarak Sil
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenAuth}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-[#FFB800] text-slate-900 font-extrabold text-sm shadow-md active:scale-95 transition flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>Google veya E-posta ile Kaydol / Giriş Yap</span>
          </button>
        )}
      </div>

      {/* Info & Settings Modal */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-amber-100 text-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-lg font-black text-slate-900 mb-3">
              {activeModal === 'profileInfo' && 'Profil Bilgileri 👤'}
              {activeModal === 'languages' && 'Dil Tercihleri 🌍'}
              {activeModal === 'settings' && 'Uygulama & Ses Ayarları ⚙️'}
              {activeModal === 'help' && 'Yardım & Destek 💬'}

            </h4>

            {activeModal === 'settings' ? (
              <div className="space-y-4 mb-5">
                {/* Background Music Toggle */}
                <div className="flex items-center justify-between p-3 bg-amber-50/70 rounded-2xl border border-amber-200/60">
                  <div>
                    <span className="font-extrabold text-sm text-slate-900 block">Arka Plan Müziği 🎵</span>
                    <span className="text-[11px] font-semibold text-slate-500">Sakinleştirici odaklanma melodisi</span>
                  </div>
                  <button
                    onClick={() => {
                      const newState = soundSystem.toggleBgm();
                      setBgmOn(newState);
                    }}
                    className={`w-12 h-7 rounded-full transition-colors relative p-1 ${
                      bgmOn ? 'bg-[#FFB800]' : 'bg-slate-300'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        bgmOn ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Sound Effects (SFX) Toggle */}
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-200/60">
                  <div>
                    <span className="font-extrabold text-sm text-slate-900 block">Ses Efektleri 🔔</span>
                    <span className="text-[11px] font-semibold text-slate-500">Doğru, yanlış ve kutlama sesleri</span>
                  </div>
                  <button
                    onClick={() => {
                      const newState = soundSystem.toggleSfx();
                      setSfxOn(newState);
                    }}
                    className={`w-12 h-7 rounded-full transition-colors relative p-1 ${
                      sfxOn ? 'bg-[#FFB800]' : 'bg-slate-300'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        sfxOn ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Daily Notifications Toggle */}
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-200/60">
                  <div>
                    <span className="font-extrabold text-sm text-slate-900 block">Günlük Hatırlatıcı ⏰</span>
                    <span className="text-[11px] font-semibold text-slate-500">Serini koruman için günde 1 bildirim</span>
                  </div>
                  <button
                    onClick={() => setNotificationsEnabled(!notificationsEnabled)}
                    className={`w-12 h-7 rounded-full transition-colors relative p-1 ${
                      notificationsEnabled ? 'bg-[#FFB800]' : 'bg-slate-300'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        notificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Package-Reactive VIP Theme Switcher inside Settings */}
                <div className="p-3 bg-amber-50/70 rounded-2xl border border-amber-200/70 space-y-2">
                  <span className="font-extrabold text-sm text-slate-900 block">🎨 Paket & Profil Teması</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(Object.values(VIP_THEMES) as typeof VIP_THEMES[VipThemeId][]).map((themeItem) => {
                      const isUnlocked =
                        themeItem.id === 'classic' ||
                        Boolean(stats.isFounder) ||
                        Boolean(stats.unlockedVipThemes?.includes(themeItem.id)) ||
                        (themeItem.id === 'grandmaster_gold' && Boolean(stats.hasChessMasterPack || stats.isPro));
                      const isCurrent = (stats.activeVipTheme || 'classic') === themeItem.id;
                      return (
                        <button
                          key={themeItem.id}
                          onClick={() => {
                            if (!isUnlocked) {
                              setNameFeedback(`🔒 "${themeItem.nameTr}" için Mağaza -> Paketler bölümünden kilidi aç!`);
                              return;
                            }
                            setActiveVipTheme(themeItem.id);
                          }}
                          className={`px-2.5 py-2 rounded-xl text-[10px] font-black border text-left transition flex items-center justify-between ${
                            isCurrent
                              ? 'bg-[#2A1E00] text-amber-300 border-amber-500'
                              : isUnlocked
                              ? 'bg-white text-slate-800 border-slate-200 hover:border-amber-300'
                              : 'bg-slate-100 text-slate-400 border-slate-200'
                          }`}
                        >
                          <span className="truncate">{themeItem.badgeLabel}</span>
                          <span>{!isUnlocked ? '🔒' : isCurrent ? '✓' : ''}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Play Store Restore Button */}
                <button
                  onClick={async () => {
                    const res = await restorePlayStorePurchases();
                    const count = applyRestoredPlayProducts(res.ownedProductIds, res.tokens);
                    setNameFeedback(
                      count > 0
                        ? `✅ ${count} Play Store paketi geri yüklendi!`
                        : 'ℹ️ Geri yüklenecek bekleyen Play Store alımı yok.'
                    );
                  }}
                  className="w-full py-2.5 rounded-2xl bg-slate-900 text-amber-300 font-black text-xs active:scale-95 transition"
                >
                  🔄 Play Store Satın Alımları Geri Yükle
                </button>
              </div>
            ) : activeModal === 'profileInfo' ? (
              <div className="space-y-2.5 mb-5 text-xs text-slate-700 bg-amber-50/60 p-4 rounded-2xl border border-amber-200/60">
                <div className="flex justify-between py-1 border-b border-amber-200/40">
                  <span className="font-bold text-slate-500">Hesap Kimliği:</span>
                  <span className="font-black text-slate-900">{displayIdentity.primary}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-amber-200/40">
                  <span className="font-bold text-slate-500">Hesap E-postası:</span>
                  <span className="font-black text-slate-900">{stats.email || 'Giriş yapılmadı'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-amber-200/40">
                  <span className="font-bold text-slate-500">Giriş Türü:</span>
                  <span className="font-black text-amber-900 uppercase">{stats.authProvider || 'Misafir'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-amber-200/40">
                  <span className="font-bold text-slate-500">Öncelikli Hedef:</span>
                  <span className="font-black text-amber-900">{stats.targetGoal?.toUpperCase() || 'YKS'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-amber-200/40">
                  <span className="font-bold text-slate-500">Günlük Hedef:</span>
                  <span className="font-black text-amber-800">{stats.dailyGoalQuestions || 25} Soru / gün</span>
                </div>
                <div className="flex justify-between gap-2 py-1 border-b border-amber-200/40">
                  <span className="font-bold text-slate-500">Toplam XP & Seviye:</span>
                  <span className="font-black text-slate-900 whitespace-nowrap text-right">{stats.xp} XP • Seviye {currentLevel}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-amber-200/40">
                  <span className="font-bold text-slate-500">Soru Kaydır İstatistiği:</span>
                  <span className="font-black text-orange-700">
                    {stats.reelsStats?.correct || 0}/{stats.reelsStats?.solved || 0} ({stats.reelsStats?.bestCombo || 0}x)
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="font-bold text-slate-500">Günlük Seri:</span>
                  <span className="font-black text-amber-600">🔥 {stats.streak} Gün</span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-600 mb-5 leading-relaxed">
                {activeModal === 'languages' &&
                  'Knowza üzerinde Türkçe, İngilizce, Almanca ve Fransızca dilleri arasında pratik yapabilirsiniz.'}
                {activeModal === 'help' &&
                  'Herhangi bir sorun, gizlilik talebi veya ödeme desteği için destek@knowza.app üzerinden bizimle 7/24 iletişime geçebilirsiniz. Tüm sınav ilerlemeleri ve abonelikler güvenli şekilde şifrelenir.'}
              </p>
            )}

            <button
              onClick={() => setActiveModal(null)}
              className="w-full py-3 rounded-2xl bg-[#FFB800] text-slate-900 font-extrabold text-sm shadow-sm active:scale-95 transition"
            >
              Tamam
            </button>
          </div>
        </div>
      )}

      {/* Discord-style Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 animate-fade">
          <div className="bg-[#FFFDF7] rounded-3xl p-5 max-w-sm w-full border-2 border-amber-300 shadow-2xl text-center space-y-3.5 relative">
            <div className="w-20 h-20 mx-auto rounded-3xl overflow-hidden border-2 border-amber-300 shadow-md">
              <img
                src="/assets/knowza_icon.png"
                alt="Knowza Maskot"
                className="w-full h-full object-cover animate-bounceSubtle"
              />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900 leading-tight">
                Ayrılmak İstediğine Emin misin? 🥺
              </h3>
              <p className="text-xs font-bold text-slate-600 mt-1 leading-snug">
                Bugünkü serin <span className="text-orange-600 font-black">🔥 {stats.streak} gün</span> olarak devam ediyor. Eğer çıkarsan bugünkü çalışma ritmin ve hedefin yarım kalabilir!
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <button
                onClick={() => {
                  soundSystem.playClick();
                  setShowLogoutConfirm(false);
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-[#FFB800] text-slate-950 font-black text-sm shadow-md active:scale-95 transition"
              >
                Çalışmaya Devam Et ⚡
              </button>
              <button
                onClick={() => {
                  setShowLogoutConfirm(false);
                  logoutUser();
                  soundSystem.playClick();
                }}
                className="w-full py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs transition"
              >
                Yine de Çıkış Yap
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Account Deletion Confirmation (Play Store Requirement) */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 animate-fade">
          <div className="bg-white rounded-3xl p-5 max-w-sm w-full border-2 border-rose-300 shadow-2xl text-center space-y-3">
            <h3 className="text-lg font-black text-rose-700">Hesabını Kalıcı Olarak Sil?</h3>
            <p className="text-xs font-semibold text-slate-600 leading-relaxed">
              Tüm XP, seri, hata defteri, kostümler ve yerel profil verilerin kalıcı olarak silinir. Bu işlem geri alınamaz.
            </p>
            <div className="space-y-2 pt-1">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="w-full py-3 rounded-2xl bg-slate-900 text-amber-300 font-black text-xs"
              >
                Vazgeç
              </button>
              <button
                onClick={async () => {
                  setShowDeleteConfirm(false);
                  await deleteCurrentAccount();
                }}
                className="w-full py-2.5 rounded-2xl bg-rose-600 text-white font-black text-xs"
              >
                Evet, Hesabımı Kalıcı Sil
              </button>
            </div>
          </div>
        </div>
      )}
      {activeModal === 'region' && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 animate-fade">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl border border-amber-200 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">{t(appLang, 'profile_region_title')}</h3>
              <button
                onClick={() => setActiveModal(null)}
                className="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-black text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-black uppercase text-slate-400">Ülke / Sınav Sistemi</span>
              <div className="grid grid-cols-1 gap-1.5 max-h-52 overflow-y-auto">
                {REGIONS.map((r) => (
                  <button
                    key={r.code}
                    onClick={() => {
                      soundSystem.playClick();
                      setRegionAndLang(r.code as RegionCode, r.defaultLang as AppLang);
                    }}
                    className={`w-full px-3 py-2.5 rounded-2xl border text-left flex items-center justify-between transition ${
                      regionCode === r.code
                        ? 'bg-amber-50 border-amber-400 text-slate-900'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg">{r.flag}</span>
                      <div>
                        <div className="text-xs font-black">{r.name}</div>
                        <div className="text-[10px] font-semibold text-slate-500">{r.examSystemName}</div>
                      </div>
                    </div>
                    {regionCode === r.code && <Check className="w-4 h-4 text-amber-600" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-[11px] font-black uppercase text-slate-400">Uygulama Dili / Language</span>
              <div className="flex flex-wrap gap-1.5">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    onClick={() => {
                      soundSystem.playClick();
                      setRegionAndLang(regionCode, l.code);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border transition ${
                      appLang === l.code
                        ? 'bg-slate-900 text-amber-300 border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {l.flag} {l.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => setActiveModal(null)}
              className="w-full py-3 rounded-2xl bg-[#FFB800] text-slate-950 font-black text-sm"
            >
              ✓ Kaydet & Uygula
            </button>
          </div>
        </div>
      )}
      <FriendsAndChatModal open={showFriendsModal} onClose={() => setShowFriendsModal(false)} />
      <KnowzaReferralModal open={showReferralModal} onClose={() => setShowReferralModal(false)} />
      <KnowzaReviewPromptModal open={showReviewModal} onClose={() => setShowReviewModal(false)} />
      <KvkkPrivacyModal isOpen={showKvkkModal} onClose={() => setShowKvkkModal(false)} />
    </div>
  );
};
