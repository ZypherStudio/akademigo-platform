import { AvatarFrameId, BearPoseId, CustomBearConfig, KnowzaCostume, VipThemeId } from '../types';

export interface VipThemeConfig {
  id: VipThemeId;
  nameTr: string;
  nameEn: string;
  subtitleTr: string;
  badgeLabel: string;
  cardGradient: string;
  cardBorder: string;
  stageGradient: string;
  accentPillBg: string;
  accentButtonBg: string;
  bearGlowColor: string;
  particleColor: string;
  furRecommendation: CustomBearConfig['furColor'];
  auraColor: NonNullable<CustomBearConfig['auraColor']>;
  unlockPackageId?: string;
}

export const VIP_THEMES: Record<VipThemeId, VipThemeConfig> = {
  classic: {
    id: 'classic',
    nameTr: 'Sıcak Bal Sarısı (Klasik)',
    nameEn: 'Warm Honey Classic',
    subtitleTr: 'Knowza sıcak krem ve bal sarısı standart görünümü',
    badgeLabel: 'KLASİK',
    cardGradient: 'from-[#FFF9E6] via-[#FFF3CC] to-[#FFE799] dark:from-[#1B2234] dark:via-[#171E2E] dark:to-[#131826]',
    cardBorder: 'border-amber-300 dark:border-amber-500/40',
    stageGradient: 'from-amber-200/50 via-yellow-100/60 to-amber-300/40',
    accentPillBg: 'bg-amber-400 text-slate-950',
    accentButtonBg: 'from-[#FFC700] via-[#FFB800] to-[#FFA000] text-slate-950',
    bearGlowColor: 'rgba(245, 158, 11, 0.35)',
    particleColor: 'bg-amber-300',
    furRecommendation: 'bal_sarisi',
    auraColor: 'none',
  },
  emerald: {
    id: 'emerald',
    nameTr: 'Zümrüt Odak & Reklamsız',
    nameEn: 'Emerald Focus',
    subtitleTr: 'Sakin zümrüt yeşili odak teması & temiz arayüz',
    badgeLabel: 'ZÜMRÜT VIP',
    cardGradient: 'from-emerald-950 via-emerald-900 to-teal-950 text-white',
    cardBorder: 'border-emerald-400/70',
    stageGradient: 'from-emerald-500/25 via-teal-400/15 to-emerald-950/60',
    accentPillBg: 'bg-emerald-400 text-slate-950',
    accentButtonBg: 'from-emerald-400 via-teal-400 to-emerald-500 text-slate-950',
    bearGlowColor: 'rgba(16, 185, 129, 0.55)',
    particleColor: 'bg-emerald-300',
    furRecommendation: 'kar_beyazi',
    auraColor: 'emerald',
    unlockPackageId: 'ad_free',
  },
  ocean_ai: {
    id: 'ocean_ai',
    nameTr: 'Kozmik Okyanus AI',
    nameEn: 'Cosmic Ocean AI',
    subtitleTr: 'Derin safir ışık, AI parıltısı ve kozmik kürk uyumu',
    badgeLabel: 'AI OKYANUS',
    cardGradient: 'from-slate-950 via-indigo-950 to-sky-950 text-white',
    cardBorder: 'border-sky-400/70',
    stageGradient: 'from-sky-500/25 via-indigo-500/20 to-slate-950/70',
    accentPillBg: 'bg-sky-400 text-slate-950',
    accentButtonBg: 'from-sky-400 via-blue-500 to-indigo-500 text-white',
    bearGlowColor: 'rgba(56, 189, 248, 0.55)',
    particleColor: 'bg-sky-300',
    furRecommendation: 'kar_beyazi',
    auraColor: 'cyan',
    unlockPackageId: 'ai_coach',
  },
  moon_aurora: {
    id: 'moon_aurora',
    nameTr: 'Mistik Ay Işığı & Kuzgun',
    nameEn: 'Mystic Moonlight Aurora',
    subtitleTr: 'Mor-indigo ay halesi, mistik aurora ve yıldız parçacıkları',
    badgeLabel: 'AY KURDU',
    cardGradient: 'from-[#160B36] via-[#2A145A] to-[#0E0922] text-white',
    cardBorder: 'border-violet-400/80',
    stageGradient: 'from-violet-500/30 via-fuchsia-500/20 to-indigo-950/80',
    accentPillBg: 'bg-violet-400 text-slate-950',
    accentButtonBg: 'from-violet-500 via-purple-500 to-indigo-600 text-white',
    bearGlowColor: 'rgba(167, 139, 250, 0.65)',
    particleColor: 'bg-violet-300',
    furRecommendation: 'moonlight_wolf',
    auraColor: 'moon',
    unlockPackageId: 'moon_wolf',
  },
  cyber_neon: {
    id: 'cyber_neon',
    nameTr: 'Siber Neon 2077 Arena',
    nameEn: 'Cyber Neon 2077',
    subtitleTr: 'Lazer tarama ışını, neon camgöbeği & hologram sahne',
    badgeLabel: 'SİBER 2077',
    cardGradient: 'from-[#07111E] via-[#0B2239] to-[#1A0928] text-white',
    cardBorder: 'border-cyan-400',
    stageGradient: 'from-cyan-500/30 via-sky-500/15 to-fuchsia-950/70',
    accentPillBg: 'bg-cyan-400 text-slate-950',
    accentButtonBg: 'from-cyan-400 via-teal-400 to-blue-500 text-slate-950',
    bearGlowColor: 'rgba(34, 211, 238, 0.72)',
    particleColor: 'bg-cyan-300',
    furRecommendation: 'siber_neon',
    auraColor: 'cyan',
    unlockPackageId: 'cyber_warrior',
  },
  crimson_flame: {
    id: 'crimson_flame',
    nameTr: 'Kızıl Samuray Alev Arenası',
    nameEn: 'Crimson Flame Arena',
    subtitleTr: 'Yakut ateş korları, kızıl savaşçı kürkü ve yüksek aura',
    badgeLabel: 'KIZIL EFSANE',
    cardGradient: 'from-[#2A040E] via-[#5B081B] to-[#17060E] text-white',
    cardBorder: 'border-rose-400',
    stageGradient: 'from-rose-500/35 via-orange-500/20 to-red-950/80',
    accentPillBg: 'bg-rose-400 text-slate-950',
    accentButtonBg: 'from-rose-500 via-red-500 to-orange-500 text-white',
    bearGlowColor: 'rgba(244, 63, 94, 0.75)',
    particleColor: 'bg-rose-300',
    furRecommendation: 'crimson_hero',
    auraColor: 'crimson',
    unlockPackageId: 'crimson_samurai_pack',
  },
  imperial_gold: {
    id: 'imperial_gold',
    nameTr: 'Ejderha İmparatoru Saf Altın',
    nameEn: 'Dragon Emperor Gold',
    subtitleTr: '24 ayar altın halesi, yakut taç ve tüm VIP özel efektleri',
    badgeLabel: 'İMPARATOR',
    cardGradient: 'from-[#1F1500] via-[#452D00] to-[#140D00] text-white',
    cardBorder: 'border-yellow-400',
    stageGradient: 'from-yellow-400/35 via-amber-500/25 to-slate-950/85',
    accentPillBg: 'bg-gradient-to-r from-yellow-300 to-amber-400 text-slate-950',
    accentButtonBg: 'from-yellow-300 via-amber-400 to-orange-400 text-slate-950',
    bearGlowColor: 'rgba(250, 204, 21, 0.85)',
    particleColor: 'bg-yellow-300',
    furRecommendation: 'kraliyet_altini',
    auraColor: 'gold',
    unlockPackageId: 'dragon_emperor_pack',
  },
  grandmaster_gold: {
    id: 'grandmaster_gold',
    nameTr: 'Satranç Büyükustası Kraliyet',
    nameEn: 'Chess Grandmaster Royal',
    subtitleTr: 'Zümrüt, Gece & Altın Mermer satranç tahtaları + Büyükusta unvanı',
    badgeLabel: 'BÜYÜKUSTA ♟️',
    cardGradient: 'from-slate-950 via-slate-900 to-amber-950 text-white',
    cardBorder: 'border-amber-400',
    stageGradient: 'from-amber-400/30 via-slate-700/25 to-slate-950/80',
    accentPillBg: 'bg-amber-400 text-slate-950',
    accentButtonBg: 'from-amber-400 via-yellow-400 to-orange-500 text-slate-950',
    bearGlowColor: 'rgba(245, 158, 11, 0.72)',
    particleColor: 'bg-amber-300',
    furRecommendation: 'bal_sarisi',
    auraColor: 'gold',
    unlockPackageId: 'chess_master_pack',
  },
};

export interface StorePackageItem {
  id: string;
  playProductId: string;
  productType: 'inapp' | 'subs';
  tierRank: number;
  titleTr: string;
  titleEn: string;
  taglineTr: string;
  badgeTr: string;
  badgeStyle: string;
  priceTR: string;
  priceUSD: string;
  periodLabel?: string;
  gemsBonus: number;
  xpMultiplier: number;
  unlocksPro?: boolean;
  unlocksAdFree?: boolean;
  unlocksAi?: boolean;
  unlimitedHearts?: boolean;
  streakFreezeBonus?: number;
  costume?: KnowzaCostume;
  frameId?: AvatarFrameId;
  vipTheme: VipThemeId;
  poseReward?: BearPoseId;
  specialPerkTr: string;
  cardGradient: string;
  borderClass: string;
  ctaClass: string;
  perks: string[];
}

export const STORE_PACKAGES: StorePackageItem[] = [
  {
    id: 'pro_monthly',
    playProductId: 'knowza_pro_monthly',
    productType: 'subs',
    tierRank: 1,
    titleTr: 'Knowza PRO Pass (Aylık)',
    titleEn: 'Knowza PRO Monthly',
    taglineTr: 'Sınırsız can, reklamsız çalışma, AI Koç ve 2x XP ayrıcalığı',
    badgeTr: 'POPÜLER VIP',
    badgeStyle: 'bg-[#FFB800] text-slate-950',
    priceTR: '₺149,99',
    priceUSD: '$14.99',
    periodLabel: '/ Ay',
    gemsBonus: 1000,
    xpMultiplier: 2,
    unlocksPro: true,
    unlocksAdFree: true,
    unlocksAi: true,
    unlimitedHearts: true,
    costume: 'king',
    frameId: 'royal_crown',
    vipTheme: 'imperial_gold',
    poseReward: 'trophy',
    specialPerkTr: 'Kral Ayı + Altın Taç + 2x XP + Sınırsız Can',
    cardGradient: 'from-slate-900 via-indigo-950 to-slate-900 text-white',
    borderClass: 'border-amber-400/60',
    ctaClass: 'from-[#FFC700] via-[#FFB800] to-[#FFA000] text-slate-950',
    perks: [
      'Sınırsız Can & Reklamsız Deneyim',
      'Sınırsız Knowza AI Koç + Tüm Sınavlar',
      '+1.000 Elmas & Kral Knowza Kostümü',
      '2x XP Çarpanı & Özel Altın Profil Teması',
    ],
  },
  {
    id: 'pro_yearly',
    playProductId: 'knowza_imperial_yearly',
    productType: 'subs',
    tierRank: 2,
    titleTr: 'İmparatorluk Yıllık VIP',
    titleEn: 'Imperial Annual VIP',
    taglineTr: '%50 tasarruf! Yıl boyu 3x XP, Ejderha İmparatoru & 5.000 Elmas',
    badgeTr: 'EN AVANTAJLI • %50',
    badgeStyle: 'bg-gradient-to-r from-yellow-300 to-rose-400 text-slate-950',
    priceTR: '₺899,99',
    priceUSD: '$89.99',
    periodLabel: '/ Yıl',
    gemsBonus: 5000,
    xpMultiplier: 3,
    unlocksPro: true,
    unlocksAdFree: true,
    unlocksAi: true,
    unlimitedHearts: true,
    streakFreezeBonus: 5,
    costume: 'dragon_emperor',
    frameId: 'royal_crown',
    vipTheme: 'imperial_gold',
    poseReward: 'fire',
    specialPerkTr: '3x XP + +5.000 💎 + +5 Seri Koruma + Saf Altın Aura',
    cardGradient: 'from-[#231500] via-[#513200] to-[#1A0B00] text-white',
    borderClass: 'border-yellow-400',
    ctaClass: 'from-yellow-300 via-amber-400 to-orange-400 text-slate-950',
    perks: [
      'Tüm Yıl Sınırsız Can, Reklamsız & AI Koç',
      '3x XP & Haftalık Lig Yükselme Çarpanı',
      'Ejderha İmparatoru + +5.000 Elmas + 5 Seri Koruma',
      'Saf Altın Profil Sahnesi & Tüm Animasyon Pozları',
    ],
  },
  {
    id: 'ad_free',
    playProductId: 'knowza_ad_free',
    productType: 'inapp',
    tierRank: 3,
    titleTr: 'Zümrüt Reklamsız Odak',
    titleEn: 'Emerald Ad-Free Focus',
    taglineTr: 'Tüm geçiş reklamlarını kalıcı kaldır + Zümrüt profil rengi aç',
    badgeTr: 'BAŞLANGIÇ',
    badgeStyle: 'bg-emerald-100 text-emerald-800',
    priceTR: '₺99,99',
    priceUSD: '$9.99',
    gemsBonus: 150,
    xpMultiplier: 1,
    unlocksAdFree: true,
    vipTheme: 'emerald',
    specialPerkTr: 'Reklamsız + 150 💎 + Zümrüt Ayıcık Aurası',
    cardGradient: 'from-emerald-950 via-emerald-900 to-teal-950 text-white',
    borderClass: 'border-emerald-400/50',
    ctaClass: 'from-emerald-400 to-teal-400 text-slate-950',
    perks: [
      'Test sonrası reklamları ömür boyu kaldırır',
      '+150 Elmas & Zümrüt Yeşili Profil & Ayar Teması',
    ],
  },
  {
    id: 'ai_coach',
    playProductId: 'knowza_ai_coach',
    productType: 'inapp',
    tierRank: 4,
    titleTr: 'Knowza AI Süper Koç',
    titleEn: 'Knowza AI Super Coach',
    taglineTr: '7/24 sesli/yazılı özel hoca + Kozmik Okyanus teması',
    badgeTr: 'AKADEMİK',
    badgeStyle: 'bg-sky-200 text-sky-900',
    priceTR: '₺129,99',
    priceUSD: '$12.99',
    gemsBonus: 350,
    xpMultiplier: 1.25,
    unlocksAi: true,
    costume: 'graduate',
    frameId: 'cosmic_stars',
    vipTheme: 'ocean_ai',
    poseReward: 'wave',
    specialPerkTr: '1.25x XP + Mezun Kostüm + AI Okyanus Sahnesi',
    cardGradient: 'from-slate-950 via-indigo-950 to-sky-950 text-white',
    borderClass: 'border-sky-400/60',
    ctaClass: 'from-sky-400 to-indigo-500 text-white',
    perks: [
      '7/24 Sesli & Görüntülü Soru Çözücü + Çalışma Koçu',
      'Mezun Knowza Kostümü + Kozmik Galaksi Çerçevesi + 350 💎',
      '1.25x XP Bonusu & Okyanus Profil Rengi',
    ],
  },
  {
    id: 'moon_wolf',
    playProductId: 'knowza_pack_moon_wolf',
    productType: 'inapp',
    tierRank: 5,
    titleTr: 'Ay Kurdu Mistik Paketi',
    titleEn: 'Moon Wolf Mystic Bundle',
    taglineTr: 'Mor aurora sahnesi, Ay Kurdu kürkü ve gece çalışma gücü',
    badgeTr: 'MİSTİK VIP',
    badgeStyle: 'bg-violet-300 text-violet-950',
    priceTR: '₺179,99',
    priceUSD: '$17.99',
    gemsBonus: 500,
    xpMultiplier: 1.5,
    streakFreezeBonus: 2,
    costume: 'moon_wolf',
    frameId: 'moon_reverie',
    vipTheme: 'moon_aurora',
    poseReward: 'dance',
    specialPerkTr: '1.5x XP + +2 Seri Koruma + Mistik Mor Aura',
    cardGradient: 'from-[#190B3D] via-[#2F1669] to-[#110829] text-white',
    borderClass: 'border-violet-400/70',
    ctaClass: 'from-violet-400 to-purple-600 text-white',
    perks: [
      'Ay Kurdu 3D Kostümü + Hilal Rüyaları Nitro Çerçeve',
      'Mistik Ay Işığı Profil & Ayıcık Rengi + 500 💎',
      '1.5x XP Güçlendirmesi & +2 Seri Dondurma',
    ],
  },
  {
    id: 'cyber_warrior',
    playProductId: 'knowza_pack_cyber_warrior',
    productType: 'inapp',
    tierRank: 6,
    titleTr: 'Siber Savaşçı 2077 Paketi',
    titleEn: 'Cyber Warrior 2077 Pack',
    taglineTr: 'Neon camgöbeği glitch sahnesi, Siber kostüm ve tam enerji',
    badgeTr: 'NEON PRO',
    badgeStyle: 'bg-cyan-300 text-slate-950',
    priceTR: '₺229,99',
    priceUSD: '$22.99',
    gemsBonus: 750,
    xpMultiplier: 1.75,
    unlocksAdFree: true,
    costume: 'cyber',
    frameId: 'cyber_neon',
    vipTheme: 'cyber_neon',
    poseReward: 'dance',
    specialPerkTr: '1.75x XP + Reklamsız + Neon HUD & 750 💎',
    cardGradient: 'from-[#061322] via-[#0B2640] to-[#1E082E] text-white',
    borderClass: 'border-cyan-400',
    ctaClass: 'from-cyan-400 via-sky-400 to-blue-500 text-slate-950',
    perks: [
      'Siberpunk 3D Kostüm + Siber Neon 2077 Çerçeve',
      'Neon HUD Profil Teması + Hologram Ayıcık Taraması',
      '1.75x XP Çarpanı + Kalıcı Reklamsız + 750 💎',
    ],
  },
  {
    id: 'crimson_samurai_pack',
    playProductId: 'knowza_pack_crimson_samurai',
    productType: 'inapp',
    tierRank: 7,
    titleTr: 'Kızıl Samuray Efsane Paketi',
    titleEn: 'Crimson Samurai Legend',
    taglineTr: 'Yüksek lig prestiji: Kızıl Alev Sahnesi + 2x XP + Tam AI Gücü',
    badgeTr: 'EFSANEVİ',
    badgeStyle: 'bg-rose-400 text-slate-950',
    priceTR: '₺349,99',
    priceUSD: '$34.99',
    gemsBonus: 1400,
    xpMultiplier: 2,
    unlocksAdFree: true,
    unlocksAi: true,
    streakFreezeBonus: 3,
    costume: 'crimson_samurai',
    frameId: 'dragon_fire',
    vipTheme: 'crimson_flame',
    poseReward: 'fire',
    specialPerkTr: '2x XP + Ateş Ayıcık Modu + +1.400 💎 + AI',
    cardGradient: 'from-[#2A040E] via-[#66091F] to-[#16050B] text-white',
    borderClass: 'border-rose-400',
    ctaClass: 'from-rose-400 via-red-500 to-orange-500 text-white',
    perks: [
      'Kızıl Savaşçı 3D Kostümü + Ejderha Alevi Çerçevesi',
      'Kızıl Alev Arena Teması + Özel Ateşli Ayıcık Pozu',
      '2x XP Çarpanı + Reklamsız + Knowza AI + 1.400 💎',
    ],
  },
  {
    id: 'dragon_emperor_pack',
    playProductId: 'knowza_pack_dragon_emperor',
    productType: 'inapp',
    tierRank: 8,
    titleTr: 'EJDERHA İMPARATORU MEGA VIP',
    titleEn: 'DRAGON EMPEROR ULTRA',
    taglineTr: 'En üst zirve paket: Saf Altın İmparator Teması + 2.5x XP + Sınırsız Can!',
    badgeTr: '👑 ULTRA PRESTİJ',
    badgeStyle: 'bg-gradient-to-r from-yellow-300 via-amber-300 to-orange-400 text-slate-950',
    priceTR: '₺599,99',
    priceUSD: '$59.99',
    gemsBonus: 3000,
    xpMultiplier: 2.5,
    unlocksPro: true,
    unlocksAdFree: true,
    unlocksAi: true,
    unlimitedHearts: true,
    streakFreezeBonus: 5,
    costume: 'dragon_emperor',
    frameId: 'royal_crown',
    vipTheme: 'imperial_gold',
    poseReward: 'trophy',
    specialPerkTr: '2.5x XP + Sınırsız Can + +3.000 💎 + Altın İmparator',
    cardGradient: 'from-[#1F1300] via-[#4D3000] to-[#260D00] text-white',
    borderClass: 'border-yellow-300',
    ctaClass: 'from-yellow-300 via-amber-400 to-orange-500 text-slate-950',
    perks: [
      'Ejderha İmparatoru 3D Kostümü + Saf Altın Ayıcık Aurası',
      '2.5x XP Çarpanı + Ömür Boyu Sınırsız Can & Reklamsız',
      'Tüm AI Koç & Sınav Simülatörleri + +3.000 💎',
      'Özel Saf Altın Profil & Ayar Teması + Kupa Pozu',
    ],
  },
];

export interface GemPackItem {
  id: string;
  playProductId: string;
  gems: number;
  titleTr: string;
  titleEn: string;
  badge?: string;
  priceTR: string;
  priceUSD: string;
  gradient: string;
}

export const GEM_PACKS: GemPackItem[] = [
  {
    id: 'gems_300',
    playProductId: 'knowza_gems_300',
    gems: 300,
    titleTr: 'Başlangıç Kesesi',
    titleEn: 'Starter Pouch',
    priceTR: '₺39,99',
    priceUSD: '$3.99',
    gradient: 'from-sky-50 to-indigo-50 border-sky-200',
  },
  {
    id: 'gems_1000',
    playProductId: 'knowza_gems_1000',
    gems: 1000,
    titleTr: 'Bilge Sandığı',
    titleEn: 'Scholar Chest',
    badge: 'EN ÇOK SATAN',
    priceTR: '₺99,99',
    priceUSD: '$9.99',
    gradient: 'from-amber-50 to-yellow-100 border-amber-300',
  },
  {
    id: 'gems_3500',
    playProductId: 'knowza_gems_3500',
    gems: 3500,
    titleTr: 'İmparator Hazinesi',
    titleEn: 'Emperor Vault',
    badge: '+%40 BONUS',
    priceTR: '₺249,99',
    priceUSD: '$24.99',
    gradient: 'from-purple-900 to-indigo-950 text-white border-purple-400',
  },
];

export function getActiveVipTheme(themeId?: VipThemeId): VipThemeConfig {
  if (themeId && VIP_THEMES[themeId]) return VIP_THEMES[themeId];
  return VIP_THEMES.classic;
}
