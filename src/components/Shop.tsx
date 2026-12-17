import React, { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import { KNOWZA_COSTUMES } from '../data/costumesData';
import { AVATAR_FRAMES, getFrame } from '../data/framesData';
import {
  GEM_PACKS,
  STORE_PACKAGES,
  VIP_THEMES,
  getActiveVipTheme,
  GemPackItem,
  StorePackageItem,
} from '../data/packagesData';
import { KnowzaCostume, AvatarFrameId, CustomBearConfig, AvatarFrameInfo, BearPoseId, VipThemeId } from '../types';
import { KnowzaAvatar, getBearConfigFromCostume } from './KnowzaAvatar';
import { ChessPieceSvg } from './ChessPieceSvg';
import {
  ShoppingBag,
  Sparkles,
  Check,
  Zap,
  Heart,
  Crown,
  Tv,
  ArrowRight,
  Frame,
  X,
  Palette,
  RefreshCw,
  ShieldCheck,
  Gem
} from 'lucide-react';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import { getGeoPricing, t } from '../i18n/locale';
import { BearNoticeData, KnowzaBearNotice } from './KnowzaBearNotice';
import { isNativeUnityAdsAvailable, showUnityRewarded } from '../utils/unityAds';
import {
  getPlayStoreFormattedPrice,
  isNativePlayBillingAvailable,
  launchPlayStorePurchase,
  queryPlayStoreProducts,
  restorePlayStorePurchases,
} from '../utils/playBilling';

type ShopTab = 'pro' | 'bear_studio' | 'frames' | 'costumes' | 'boosters' | 'ads';

export const Shop: React.FC = () => {
  const {
    stats,
    buyShopItem,
    buyCostume,
    selectCostume,
    addXpAndGems,
    upgradeToPro,
    equipFrame,
    buyFrameWithGems,
    updateCustomBear,
    regionCode,
    appLang,
    purchasePackage,
    purchaseGemPack,
    setActiveVipTheme,
    setActiveBearPose,
    applyRestoredPlayProducts,
    buyCostumeDirect,
    buyFrameDirect,
    refillHeartsFromAd,
    unlockChessMasterPack,
  } = useGame();
  const pricing = getGeoPricing(regionCode, appLang);

  const [activeTab, setActiveTab] = useState<ShopTab>('pro');
  const [vipPlanPeriod, setVipPlanPeriod] = useState<'monthly' | 'yearly'>('yearly');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [bearNotice, setBearNotice] = useState<BearNoticeData | null>(null);
  const [watchingAd, setWatchingAd] = useState<{ active: boolean; secondsLeft: number; rewardType: 'gems' | 'heart' } | null>(null);
  const [playPrices, setPlayPrices] = useState<Record<string, string>>({});
  const [restoringPlay, setRestoringPlay] = useState(false);
  const [purchasingSku, setPurchasingSku] = useState<string | null>(null);
  const [pendingPlayPreview, setPendingPlayPreview] = useState<{
    sku: string;
    title: string;
    priceLabel: string;
    description: string;
    detail?: string;
    onConfirmPreview: () => void;
  } | null>(null);

  // Discord-style frame preview modal state
  const [previewFrame, setPreviewFrame] = useState<AvatarFrameInfo | null>(null);

  // Bear Studio state
  const defaultBear = getBearConfigFromCostume(stats.selectedCostume, stats.customBear);
  const [bearDraft, setBearDraft] = useState<CustomBearConfig>(defaultBear);
  const [bearStudioTab, setBearStudioTab] = useState<'fur' | 'headwear' | 'eyewear' | 'outfit' | 'heldItem' | 'aura'>('fur');
  const [bearStudioPose, setBearStudioPose] = useState<BearPoseId>(stats.activeBearPose || 'dance');

  useEffect(() => {
    setBearDraft(getBearConfigFromCostume(stats.selectedCostume, stats.customBear));
  }, [stats.selectedCostume, stats.customBear]);

  useEffect(() => {
    if (stats.activeBearPose) {
      setBearStudioPose(stats.activeBearPose);
    }
  }, [stats.activeBearPose]);

  useEffect(() => {
    const skuRequests = [
      ...STORE_PACKAGES.map((p) => ({ id: p.playProductId, type: p.productType })),
      ...GEM_PACKS.map((g) => ({ id: g.playProductId, type: 'inapp' as const })),
    ];
    return queryPlayStoreProducts(skuRequests, (map) => setPlayPrices({ ...map }));
  }, []);

  const isPlayConnected = isNativePlayBillingAvailable();
  const canUseTestPreview = Boolean(stats.isFounder);

  const resolvePackagePrice = (pkg: StorePackageItem) => {
    const fallback = pricing.isTurkey ? pkg.priceTR : pkg.priceUSD;
    return playPrices[pkg.playProductId] || getPlayStoreFormattedPrice(pkg.playProductId, fallback);
  };

  const resolveGemPackPrice = (pack: GemPackItem) => {
    const fallback = pricing.isTurkey ? pack.priceTR : pack.priceUSD;
    return playPrices[pack.playProductId] || getPlayStoreFormattedPrice(pack.playProductId, fallback);
  };

  const completePackageGrant = (pkg: StorePackageItem, playToken?: string) => {
    purchasePackage(pkg.id, playToken);
    setBearNotice({
      kind: 'purchased',
      costume: pkg.costume,
      frameId: pkg.frameId,
      rewardBadge: `👑 ${pkg.specialPerkTr}`,
      title: `${pkg.titleTr} Aktif! 🎉`,
      message: `Özel "${VIP_THEMES[pkg.vipTheme]?.nameTr}" profil/ayıcık teması ve tüm avantajlar hesabına tanımlandı!`,
    });
  };

  const handleBuyStorePackage = async (pkg: StorePackageItem) => {
    if (purchasingSku) return;
    sound.playClick();
    setPurchasingSku(pkg.playProductId);
    try {
      const priceLabel = `${resolvePackagePrice(pkg)}${pkg.periodLabel || ''}`;
      const res = await launchPlayStorePurchase(pkg.playProductId, pkg.productType, false);
      if (res.status === 'PURCHASED') {
        completePackageGrant(pkg, res.purchaseToken);
        return;
      }
      if (res.status === 'CANCELED') {
        showToast('Satın alma kullanıcı tarafından iptal edildi.');
        return;
      }
      if (res.status === 'UNAVAILABLE') {
        setPendingPlayPreview({
          sku: pkg.playProductId,
          title: pkg.titleTr,
          priceLabel,
          description: pkg.taglineTr,
          detail: res.message,
          onConfirmPreview: () => completePackageGrant(pkg, 'preview_alpha_token'),
        });
        return;
      }
      showToast(`⚠️ Play Ödeme Hatası: ${res.message}`);
    } finally {
      setPurchasingSku(null);
    }
  };

  const handleBuyGemPack = async (pack: GemPackItem) => {
    if (purchasingSku) return;
    sound.playClick();
    setPurchasingSku(pack.playProductId);
    try {
      const priceLabel = resolveGemPackPrice(pack);
      const res = await launchPlayStorePurchase(pack.playProductId, 'inapp', true);
      if (res.status === 'PURCHASED') {
        purchaseGemPack(pack.id, res.purchaseToken);
        setBearNotice({
          kind: 'purchased',
          rewardBadge: `💎 +${pack.gems} ELMAS EKLENDİ`,
          title: `${pack.titleTr} Açıldı! 💎`,
          message: `${pack.gems} Elmas Google Play üzerinden hesabına yüklendi!`,
        });
        return;
      }
      if (res.status === 'CANCELED') {
        showToast('Satın alma iptal edildi.');
        return;
      }
      if (res.status === 'UNAVAILABLE') {
        setPendingPlayPreview({
          sku: pack.playProductId,
          title: `${pack.gems} 💎 ${pack.titleTr}`,
          priceLabel,
          description: `Anında +${pack.gems} Elmas hesabına eklenir.`,
          detail: res.message,
          onConfirmPreview: () => {
            purchaseGemPack(pack.id, 'preview_alpha_token');
            setBearNotice({
              kind: 'purchased',
              rewardBadge: `💎 +${pack.gems} ELMAS EKLENDİ`,
              title: `${pack.titleTr} Açıldı! 💎`,
              message: `${pack.gems} Elmas hesabına eklendi!`,
            });
          },
        });
        return;
      }
      showToast(`⚠️ Play Ödeme Hatası: ${res.message}`);
    } finally {
      setPurchasingSku(null);
    }
  };

  const handleRestorePlay = async () => {
    sound.playClick();
    setRestoringPlay(true);
    const res = await restorePlayStorePurchases();
    setRestoringPlay(false);
    const restoredCount = applyRestoredPlayProducts(res.ownedProductIds, res.tokens);
    if (restoredCount > 0) {
      showToast(`✅ ${restoredCount} adet Play Store paketi geri yüklendi!`);
    } else if (!isPlayConnected) {
      showToast('ℹ️ Test ortamı: Google Play Store yüklemesinde önceki alımlar otomatik geri yüklenir.');
    } else {
      showToast('ℹ️ Aktif Play Store aboneliği veya bekleyen paket bulunamadı.');
    }
  };

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const grantAdReward = (rewardType: 'gems' | 'heart') => {
    if (rewardType === 'gems') {
      addXpAndGems(0, 50);
      showToast('🎉 Tebrikler! Reklam izleyerek +50 Elmas kazandın!');
    } else {
      refillHeartsFromAd();
      showToast('❤️ Canların reklam izlediğin için tamamen dolduruldu!');
    }
    sound.playVictory();
    confetti({ particleCount: 55, spread: 60 });
  };

  // Native Unity Rewarded Ad + Fullscreen Interactive Video Ad Fallback
  const handleWatchAd = async (rewardType: 'gems' | 'heart') => {
    sound.playClick();
    if (isNativeUnityAdsAvailable()) {
      const nativeRewarded = await showUnityRewarded();
      if (nativeRewarded) {
        grantAdReward(rewardType);
        return;
      }
    }

    setWatchingAd({ active: true, secondsLeft: 5, rewardType });
    const interval = window.setInterval(() => {
      setWatchingAd((prev) => {
        if (!prev) {
          window.clearInterval(interval);
          return null;
        }
        if (prev.secondsLeft <= 1) {
          window.clearInterval(interval);
          grantAdReward(rewardType);
          return null;
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
  };

  const goToGemTopUp = () => {
    setActiveTab('pro');
    window.setTimeout(() => {
      document.getElementById('knowza-gem-vaults')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  };

  const handleBuyBooster = (item: 'refill' | 'freeze' | 'double', cost: number) => {
    if (item === 'refill' && (stats.isPro || stats.isFounder)) {
      showToast('👑 Sınırsız canın zaten aktif!');
      return;
    }
    if (item === 'refill' && stats.hearts >= stats.maxHearts) {
      showToast('❤️ Canların zaten tamamen dolu!');
      return;
    }
    if ((stats.gems || 0) < cost) {
      setBearNotice({
        kind: 'no_gems',
        title: 'Elmasın Yetersiz! 💎',
        message: 'Bu güçlendirici için yeterli elmasın yok. Elmas Kasası alabilir veya ödüllü reklam izleyerek hemen +50 elmas kazanabilirsin!',
        ctaLabel: '💎 Elmas Kasasına Git',
        onCta: goToGemTopUp,
      });
      return;
    }
    const success = buyShopItem(item);
    if (success) {
      const badgeMap = {
        refill: '❤️ TÜM CANLAR DOLDU',
        freeze: '❄️ SERİ KORUMA AKTİF',
        double: '⚡ 30 DK 2X XP AKTİF',
      };
      setBearNotice({
        kind: 'purchased',
        rewardBadge: badgeMap[item],
        title: 'Güçlendirici Alındı! ⚡',
        message: 'Seçtiğin güçlendirici hesabına tanımlandı, başarılar şampiyon!',
      });
    } else {
      showToast('⚠️ İşlem gerçekleştirilemedi, lütfen tekrar dene.');
    }
  };

  const handleCostumeAction = (costume: typeof KNOWZA_COSTUMES[0]) => {
    const ownedList = stats.unlockedCostumes ?? ['classic'];
    const isUnlocked = stats.isFounder || ownedList.includes(costume.id);

    if (isUnlocked) {
      selectCostume(costume.id);
      showToast(`✨ "${costume.name}" kostümü kuşandı!`);
      return;
    }

    if ((stats.gems || 0) < costume.priceGems) {
      setBearNotice({
        kind: 'no_gems',
        title: `${costume.priceGems} Elmas Gerekli 💎`,
        message: `Bu kostüm için ${costume.priceGems - (stats.gems || 0)} Elmas daha gerekiyor. Elmas Kasası ile hemen yükleyebilir veya test çözebilirsin!`,
        ctaLabel: '💎 Elmas Yükle',
        onCta: goToGemTopUp,
      });
      return;
    }

    const success = buyCostume(costume.id);
    if (success) {
      setBearNotice({
        kind: 'purchased',
        costume: costume.id,
        rewardBadge: '🐻 YENİ 3D KOSTÜM KUŞANILDI',
        title: `${costume.name} Alındı! 🎉`,
        message: 'Yeni 3D kostümün kalıcı olarak açıldı ve ayıcığına giydirildi!',
      });
    }
  };

  const handleSaveBearStudio = () => {
    updateCustomBear(bearDraft);
    setActiveBearPose(bearStudioPose);
    sound.playVictory();
    confetti({ particleCount: 70, spread: 60 });
    showToast('✨ Özel Ayıcık Tasarımın kaydedildi — Profilinde aktif!');
  };

  return (
    <div className="flex-1 w-full max-w-md md:max-w-3xl lg:max-w-5xl mx-auto px-4 py-4 space-y-4 pb-36 select-none animate-fade">
      <KnowzaBearNotice notice={bearNotice} onClose={() => setBearNotice(null)} />
      {/* Toast Notification */}
      {feedback && (
        <div className="fixed top-4 inset-x-4 max-w-sm mx-auto z-[150] bg-[#2A1E00] text-amber-300 font-black text-xs px-4 py-2.5 rounded-full shadow-2xl border border-amber-400/50 animate-bounceSubtle flex items-center justify-center gap-2 text-center">
          <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* ================= FOUNDER BANNER (If Founder Account) ================= */}
      {stats.isFounder && (
        <div className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 rounded-3xl p-4 text-slate-950 font-black shadow-lg border-2 border-amber-200 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[10px] uppercase tracking-wider bg-slate-950 text-amber-300 px-2 py-0.5 rounded-full font-black">
              KURUCU STATÜSÜ
            </span>
            <h3 className="text-sm font-black">👑 Kurucu Mimar & VIP Hesabı</h3>
            <p className="text-[11px] font-bold text-slate-900 leading-snug">
              Tüm PRO avantajlar, Discord çerçeveleri ve ayıcık kostümleri hesabınıza ömür boyu sınırsız tanımlanmıştır!
            </p>
          </div>
          <span className="text-3xl">✨</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 rounded-3xl p-4 text-slate-950 shadow-md text-center relative overflow-hidden border-2 border-amber-300">
        <div className="flex items-center justify-center gap-2 mb-1">
          <ShoppingBag className="w-5 h-5 text-slate-950" />
          <h2 className="text-lg font-black tracking-tight">Knowza VIP Mağaza</h2>
        </div>
        <p className="text-xs font-bold text-slate-900">
          Özel Discord çerçeveleri, ayıcık modelleri ve VIP avantajlar!
        </p>

        {/* Current Balance Bar */}
        <div className="mt-3 flex items-center justify-center gap-4 bg-black/20 py-1.5 px-4 rounded-2xl ">
          <div className="flex items-center gap-1 text-xs font-extrabold text-amber-200">
            <span>💎</span>
            <span>{stats.gems} Elmas</span>
          </div>
          <div className="w-1 h-3 bg-white/20 rounded-full" />
          <div className="flex items-center gap-1 text-xs font-extrabold text-rose-200">
            <span>❤️</span>
            <span>{stats.isPro ? 'Sınırsız Can' : `${stats.hearts}/${stats.maxHearts} Can`}</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="grid grid-cols-6 gap-1 bg-white p-1 rounded-2xl border border-amber-100 shadow-xs">
        <button
          onClick={() => {
            sound.playClick();
            setActiveTab('pro');
          }}
          className={`py-2 rounded-xl text-[10px] font-black transition flex flex-col items-center gap-0.5 ${
            activeTab === 'pro'
              ? 'bg-[#FFB800] text-slate-900 shadow-sm'
              : 'text-slate-600 hover:bg-amber-50'
          }`}
        >
          <Crown className="w-3.5 h-3.5" />
          <span>Paketler</span>
        </button>

        <button
          onClick={() => {
            sound.playClick();
            setActiveTab('bear_studio');
          }}
          className={`py-2 rounded-xl text-[10px] font-black transition flex flex-col items-center gap-0.5 ${
            activeTab === 'bear_studio'
              ? 'bg-[#FFB800] text-slate-900 shadow-sm'
              : 'text-slate-600 hover:bg-amber-50'
          }`}
        >
          <Palette className="w-3.5 h-3.5 text-orange-600" />
          <span>Ayıcık</span>
        </button>

        <button
          onClick={() => {
            sound.playClick();
            setActiveTab('frames');
          }}
          className={`py-2 rounded-xl text-[10px] font-black transition flex flex-col items-center gap-0.5 ${
            activeTab === 'frames'
              ? 'bg-[#FFB800] text-slate-900 shadow-sm'
              : 'text-slate-600 hover:bg-amber-50'
          }`}
        >
          <Frame className="w-3.5 h-3.5 text-purple-600" />
          <span>Çerçeveler</span>
        </button>

        <button
          onClick={() => {
            sound.playClick();
            setActiveTab('costumes');
          }}
          className={`py-2 rounded-xl text-[10px] font-black transition flex flex-col items-center gap-0.5 ${
            activeTab === 'costumes'
              ? 'bg-[#FFB800] text-slate-900 shadow-sm'
              : 'text-slate-600 hover:bg-amber-50'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
          <span>Kostüm</span>
        </button>

        <button
          onClick={() => {
            sound.playClick();
            setActiveTab('boosters');
          }}
          className={`py-2 rounded-xl text-[10px] font-black transition flex flex-col items-center gap-0.5 ${
            activeTab === 'boosters'
              ? 'bg-[#FFB800] text-slate-900 shadow-sm'
              : 'text-slate-600 hover:bg-amber-50'
          }`}
        >
          <Zap className="w-3.5 h-3.5 text-blue-600" />
          <span>İksirler</span>
        </button>

        <button
          onClick={() => {
            sound.playClick();
            setActiveTab('ads');
          }}
          className={`py-2 rounded-xl text-[10px] font-black transition flex flex-col items-center gap-0.5 ${
            activeTab === 'ads'
              ? 'bg-[#FFB800] text-slate-900 shadow-sm'
              : 'text-slate-600 hover:bg-amber-50'
          }`}
        >
          <Tv className="w-3.5 h-3.5 text-emerald-600" />
          <span>Reklam</span>
        </button>
      </div>

      {/* ================= TAB 1: VIP PRO, TEMALI GÜÇ PAKETLERİ & PLAY BILLING ================= */}
      {activeTab === 'pro' && (
        <div className="space-y-4 animate-fade">
          {/* Play Store Billing Status & Restore Purchases Bar */}
          <div className="flex items-center justify-between gap-2 bg-white rounded-2xl px-3.5 py-2.5 border border-amber-200/80 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldCheck className={`w-4 h-4 flex-shrink-0 ${isPlayConnected ? 'text-emerald-600' : 'text-amber-600'}`} />
              <div className="min-w-0">
                <p className="text-[11px] font-black text-slate-900 truncate">
                  {isPlayConnected ? 'Google Play Faturalandırma Bağlı' : 'Play Billing Hazır (Test Önizleme)'}
                </p>
                <p className="text-[10px] font-semibold text-slate-500 truncate">
                  Üst paketler profil rengini, ayıcık aurasını ve XP çarpanını değiştirir
                </p>
              </div>
            </div>
            <button
              onClick={handleRestorePlay}
              disabled={restoringPlay}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[10px] font-black text-amber-900 whitespace-nowrap active:scale-95 transition"
            >
              <RefreshCw className={`w-3 h-3 ${restoringPlay ? 'animate-spin' : ''}`} />
              <span>Geri Yükle</span>
            </button>
          </div>

          {/* Monthly vs Annual VIP Pass Selector Card */}
          {(() => {
            const subPkg = STORE_PACKAGES.find((p) => p.id === (vipPlanPeriod === 'yearly' ? 'pro_yearly' : 'pro_monthly'))!;
            const isSubOwned = Boolean(
              stats.isFounder ||
                (vipPlanPeriod === 'yearly'
                  ? stats.purchasedPackages?.includes('pro_yearly')
                  : stats.isPro)
            );
            return (
              <div className={`bg-gradient-to-b ${subPkg.cardGradient} rounded-3xl p-5 shadow-2xl border-2 ${subPkg.borderClass} relative overflow-hidden`}>
                {/* Rotating Sunburst Rays for Top VIP Tier */}
                <div
                  className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-20 animate-spin"
                  style={{
                    animationDuration: '18s',
                    background:
                      'repeating-conic-gradient(from 0deg, rgba(250,204,21,0.75) 0deg 12deg, transparent 12deg 24deg)',
                  }}
                />
                {/* Plan Switcher */}
                <div className="flex items-center justify-between gap-2 mb-3 relative z-10">
                  <div className="inline-flex items-center gap-1.5 bg-[#FFB800] text-slate-950 px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-black tracking-wide uppercase shadow-sm whitespace-nowrap shrink-0">
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>{vipPlanPeriod === 'yearly' ? 'İmparatorluk VIP' : 'Knowza PRO'}</span>
                  </div>
                  <div className="inline-flex bg-black/45 p-1 rounded-full border border-white/15 shrink-0">
                    <button
                      onClick={() => {
                        sound.playClick();
                        setVipPlanPeriod('monthly');
                      }}
                      className={`px-2 sm:px-2.5 py-1 rounded-full text-[10px] font-black transition whitespace-nowrap ${
                        vipPlanPeriod === 'monthly' ? 'bg-amber-400 text-slate-950' : 'text-white/75'
                      }`}
                    >
                      Aylık
                    </button>
                    <button
                      onClick={() => {
                        sound.playClick();
                        setVipPlanPeriod('yearly');
                      }}
                      className={`px-2 sm:px-2.5 py-1 rounded-full text-[10px] font-black transition whitespace-nowrap ${
                        vipPlanPeriod === 'yearly' ? 'bg-yellow-300 text-slate-950' : 'text-white/75'
                      }`}
                    >
                      Yıllık %50 🔥
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 mb-3 relative z-10">
                  <div>
                    <h3 className="text-lg font-black">{subPkg.titleTr}</h3>
                    <p className="text-[11px] text-white/80 font-semibold">{subPkg.taglineTr}</p>
                  </div>
                  {subPkg.costume && (
                    <div className="flex-shrink-0">
                      <KnowzaAvatar
                        size="lg"
                        costume={subPkg.costume}
                        frameId={subPkg.frameId}
                        pose={subPkg.poseReward}
                      />
                    </div>
                  )}
                </div>

                {/* Triple Prestige Value Strip */}
                <div className="grid grid-cols-3 gap-1.5 mb-3.5 relative z-10">
                  <div className="bg-black/35 border border-white/10 rounded-2xl py-2 px-2 text-center">
                    <div className="text-xs font-black text-rose-300">❤️ ∞ Can</div>
                    <div className="text-[9px] font-bold text-white/65">Sınırsız</div>
                  </div>
                  <div className="bg-black/35 border border-white/10 rounded-2xl py-2 px-2 text-center">
                    <div className="text-xs font-black text-amber-300">⚡ {subPkg.xpMultiplier}x XP</div>
                    <div className="text-[9px] font-bold text-white/65">Lig Çarpanı</div>
                  </div>
                  <div className="bg-black/35 border border-white/10 rounded-2xl py-2 px-2 text-center">
                    <div className="text-xs font-black text-sky-300">💎 +{subPkg.gemsBonus}</div>
                    <div className="text-[9px] font-bold text-white/65">Anında Bonus</div>
                  </div>
                </div>

                <div className="space-y-1.5 my-3 relative z-10">
                  {subPkg.perks.map((feat, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs font-bold text-amber-100">
                      <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>

                {!isSubOwned ? (
                  <button
                    onClick={() => handleBuyStorePackage(subPkg)}
                    disabled={purchasingSku !== null}
                    className={`w-full py-3.5 rounded-2xl bg-gradient-to-r ${subPkg.ctaClass} font-black text-sm shadow-lg active:scale-95 transition flex items-center justify-center gap-2 relative z-10 disabled:opacity-70`}
                  >
                    <span>
                      {purchasingSku === subPkg.playProductId
                        ? 'Google Play Açılıyor...'
                        : `Google Play ile Başla (${resolvePackagePrice(subPkg)} ${subPkg.periodLabel})`}
                    </span>
                    <ArrowRight className="w-4 h-4 stroke-[3]" />
                  </button>
                ) : (
                  <div className="w-full py-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-extrabold text-xs text-center relative z-10">
                    ✨ Bu VIP Plan Hesabında Aktif
                  </div>
                )}
              </div>
            );
          })()}

          {/* Tiered Power & Theme Packages (Increasing Price -> Stronger Power + Special Profile & Bear Color!) */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between px-1">
              <h4 className="text-xs font-black uppercase text-slate-600 tracking-wider">
                🌟 Özel Güç, Kostüm & Tema Paketleri ({STORE_PACKAGES.length - 2} Kademe)
              </h4>
              <span className="text-[10px] font-black text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                Tema + XP Çarpanı
              </span>
            </div>

            {/* Dedicated Chess Grandmaster Package (Gem Unlockable) */}
            {(() => {
              const chessOwned = Boolean(stats.hasChessMasterPack || stats.isPro || stats.isFounder);
              const isChessThemeActive = stats.activeVipTheme === 'grandmaster_gold';
              return (
                <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950 text-white rounded-3xl p-4 border-2 border-amber-400 shadow-lg space-y-2.5 relative overflow-hidden">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 uppercase">
                          ♟️ ÖZEL SATRANÇ PAKETİ
                        </span>
                        <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-white/15 text-amber-200">
                          +250 XP
                        </span>
                      </div>
                      <h4 className="font-black text-sm">Satranç Büyükustası Paketi</h4>
                      <p className="text-[11px] text-white/80 font-medium mt-0.5">
                        Zümrüt Turnuva, Gece Büyükusta ve Altın İmparator tahtaları + Büyükusta profil teması!
                      </p>
                    </div>
                    <div className="bg-black/35 px-3 py-1.5 rounded-2xl border border-amber-400/30 text-right shrink-0">
                      <span className="text-sm font-black text-amber-300 block">450 💎</span>
                      <span className="text-[9px] font-bold text-white/60">Elmas ile Aç</span>
                    </div>
                  </div>
                  {!chessOwned ? (
                    <button
                      type="button"
                      onClick={() => {
                        const ok = unlockChessMasterPack();
                        if (ok) {
                          setBearNotice({
                            kind: 'purchased',
                            rewardBadge: '♟️ SATRANÇ BÜYÜKUSTASI AKTİF',
                            title: 'Satranç Paketi Açıldı! 🎉',
                            message: 'Tüm VIP satranç tahtaları, Büyükusta teması ve +250 XP hesabına eklendi!',
                          });
                        } else {
                          setBearNotice({
                            kind: 'no_gems',
                            title: '450 Elmas Gerekli 💎',
                            message: `Satranç Büyükustası paketi için ${450 - (stats.gems || 0)} Elmas daha gerekiyor (şu an ${stats.gems || 0} 💎). Hemen elmas yükleyebilirsin!`,
                            ctaLabel: '💎 Elmas Kasasına Git',
                            onCta: goToGemTopUp,
                          });
                        }
                      }}
                      className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-xs shadow-md active:scale-95 transition"
                    >
                      ♟️ Elmasla Hemen Aç (450 💎)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveVipTheme('grandmaster_gold');
                        showToast('♟️ "Satranç Büyükustası Kraliyet" teması aktif edildi!');
                      }}
                      className="w-full py-2.5 rounded-2xl bg-emerald-500/25 border border-emerald-400 text-emerald-200 font-black text-xs"
                    >
                      {isChessThemeActive ? '✓ Satranç Paketi & Tema Aktif' : '✓ Sahipsin — Büyükusta Temasını Uygula'}
                    </button>
                  )}
                </div>
              );
            })()}

            {STORE_PACKAGES.filter((p) => p.productType === 'inapp').map((pkg) => {
              const isOwned = Boolean(
                stats.isFounder ||
                  stats.purchasedPackages?.includes(pkg.id) ||
                  (pkg.id === 'ad_free' && (stats.hasAdFree || stats.isPro)) ||
                  (pkg.id === 'ai_coach' && (stats.hasAiPackage || stats.isPro)) ||
                  (pkg.id === 'moon_wolf' && stats.hasMoonBundle) ||
                  (pkg.id === 'cyber_warrior' && stats.hasCyberBundle) ||
                  (pkg.id === 'chess_master_vip' && Boolean(stats.hasChessMasterPack || stats.isPro)) ||
                  (pkg.id === 'chess_emperor_vip' && Boolean(stats.hasChessGrandmasterPack || stats.isPro))
              );
              const themeMeta = VIP_THEMES[pkg.vipTheme];
              const isThemeActive = stats.activeVipTheme === pkg.vipTheme;

              return (
                <div
                  key={pkg.id}
                  className={`bg-gradient-to-br ${pkg.cardGradient} rounded-3xl p-4 border-2 ${pkg.borderClass} shadow-lg space-y-3 relative overflow-hidden`}
                >
                  {/* Custom Per-Tier Signature Art Backdrop */}
                  {pkg.id === 'dragon_emperor_pack' && (
                    <div
                      className="pointer-events-none absolute -top-20 -right-20 w-64 h-64 rounded-full opacity-25 animate-spin"
                      style={{
                        animationDuration: '16s',
                        background:
                          'repeating-conic-gradient(from 0deg, rgba(250,204,21,0.8) 0deg 10deg, transparent 10deg 20deg)',
                      }}
                    />
                  )}
                  {pkg.id === 'cyber_warrior' && (
                    <>
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-cyan-300 to-transparent opacity-80" />
                      <span className="pointer-events-none absolute top-2 right-3 text-[8px] font-mono font-black tracking-widest text-cyan-300/40">
                        SYS // 2077
                      </span>
                    </>
                  )}
                  {pkg.id === 'moon_wolf' && (
                    <div className="pointer-events-none absolute -right-6 -top-6 w-28 h-28 rounded-full bg-violet-400/20 blur-xl" />
                  )}
                  {pkg.id === 'crimson_samurai_pack' && (
                    <div className="pointer-events-none absolute -right-10 -bottom-10 w-40 h-40 rounded-full bg-rose-500/25 blur-2xl" />
                  )}
                  {pkg.id === 'ai_coach' && (
                    <div className="pointer-events-none absolute -right-6 -top-6 w-32 h-32 rounded-full border border-sky-400/25" />
                  )}
                  {pkg.id === 'ad_free' && (
                    <div className="pointer-events-none absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-emerald-400/15" />
                  )}

                  <div className="flex items-start justify-between gap-3 relative z-10">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex-shrink-0">
                        {pkg.id === 'chess_master_vip' || pkg.id === 'chess_emperor_vip' ? (
                          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400/20 to-slate-900 border-2 border-amber-400/70 flex items-center justify-center p-1.5 shadow-lg">
                            <ChessPieceSvg
                              type={pkg.id === 'chess_emperor_vip' ? 'k' : 'q'}
                              color="w"
                              pieceSet={pkg.id === 'chess_emperor_vip' ? 'knowza_bear' : 'royal_crystal'}
                              className="w-full h-full"
                            />
                          </div>
                        ) : (
                          <KnowzaAvatar
                            size="lg"
                            costume={pkg.costume || 'classic'}
                            frameId={pkg.frameId || 'none'}
                            pose={pkg.poseReward || 'idle'}
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                          <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${pkg.badgeStyle}`}>
                            {pkg.badgeTr}
                          </span>
                          <span className="text-[9px] font-black bg-white/15 text-amber-200 px-2 py-0.5 rounded-full">
                            ⚡ {pkg.xpMultiplier}x XP
                          </span>
                        </div>
                        <h4 className="font-black text-sm leading-snug">{pkg.titleTr}</h4>
                        <p className="text-[11px] text-white/80 font-medium leading-snug mt-0.5">
                          {pkg.taglineTr}
                        </p>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0 bg-black/30 px-2.5 py-1.5 rounded-2xl border border-white/10">
                      <span className="block text-sm font-black text-amber-300">
                        {resolvePackagePrice(pkg)}
                      </span>
                      <span className="text-[9px] font-bold text-white/60">Tek Sefer</span>
                    </div>
                  </div>

                  {/* Mini Stat Tiles Strip per Package */}
                  <div className="grid grid-cols-3 gap-1.5 relative z-10">
                    <div className="bg-black/30 border border-white/10 rounded-xl py-1.5 px-2 text-center">
                      <div className="text-[10px] font-black text-amber-200">⚡ {pkg.xpMultiplier}x XP</div>
                    </div>
                    <div className="bg-black/30 border border-white/10 rounded-xl py-1.5 px-2 text-center">
                      <div className="text-[10px] font-black text-sky-200">💎 +{pkg.gemsBonus}</div>
                    </div>
                    <div className="bg-black/30 border border-white/10 rounded-xl py-1.5 px-1.5 text-center flex items-center justify-center min-w-0">
                      <div className="text-[9.5px] font-black text-emerald-200 whitespace-nowrap leading-tight">🎨 {themeMeta.badgeLabel}</div>
                    </div>
                  </div>

                  {/* Perks + Special Theme Bar */}
                  <div className="bg-black/25 rounded-2xl p-2.5 space-y-1 border border-white/10 relative z-10">
                    {pkg.perks.map((perk, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-[11px] font-bold text-white/90">
                        <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                        <span>{perk}</span>
                      </div>
                    ))}
                    <div className="pt-1 mt-1 border-t border-white/10 flex items-center justify-between text-[10px] font-black text-amber-200">
                      <span>🎨 Özel Tema & Ayıcık Sahnesi: {themeMeta.nameTr}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 relative z-10">
                    {!isOwned ? (
                      <button
                        onClick={() => handleBuyStorePackage(pkg)}
                        disabled={purchasingSku !== null}
                        className={`flex-1 py-2.5 rounded-2xl bg-gradient-to-r ${pkg.ctaClass} font-black text-xs shadow-md active:scale-95 transition flex items-center justify-center gap-1.5 disabled:opacity-70`}
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>
                          {purchasingSku === pkg.playProductId
                            ? 'Play Açılıyor...'
                            : `Satın Al (${resolvePackagePrice(pkg)})`}
                        </span>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setActiveVipTheme(pkg.vipTheme);
                          showToast(`🎨 "${themeMeta.nameTr}" teması profil & ayarlara uygulandı!`);
                        }}
                        className={`flex-1 py-2.5 rounded-2xl font-black text-xs transition flex items-center justify-center gap-1.5 ${
                          isThemeActive
                            ? 'bg-emerald-500/25 border border-emerald-400 text-emerald-200'
                            : 'bg-white/15 hover:bg-white/25 text-white border border-white/25'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isThemeActive ? 'Tema & Paket Aktif ✨' : 'Bu Paket Temasını Uygula'}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Gem Top-Up Packs (Play Store Consumables) */}
          <div id="knowza-gem-vaults" className="space-y-2.5 pt-2">
            <h4 className="text-xs font-black uppercase text-slate-600 tracking-wider px-1 flex items-center gap-1.5">
              <Gem className="w-3.5 h-3.5 text-sky-600" />
              <span>Elmas Kasaları (Google Play Anında Yükleme)</span>
            </h4>
            <div className="grid grid-cols-3 gap-2.5">
              {GEM_PACKS.map((pack) => {
                const isDarkPack = pack.id === 'gems_3500';
                return (
                  <button
                    key={pack.id}
                    onClick={() => handleBuyGemPack(pack)}
                    disabled={purchasingSku !== null}
                    className={`rounded-3xl p-3 border-2 bg-gradient-to-b ${pack.gradient} flex flex-col items-center justify-between text-center gap-1.5 shadow-sm active:scale-95 transition relative overflow-hidden disabled:opacity-70`}
                  >
                    {pack.badge && (
                      <span className="text-[8px] font-black uppercase px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950">
                        {pack.badge}
                      </span>
                    )}
                    <span className="text-2xl">💎</span>
                    <div>
                      <div className={`text-sm font-black ${isDarkPack ? 'text-white' : 'text-slate-900'}`}>
                        +{pack.gems}
                      </div>
                      <div className={`text-[10px] font-bold ${isDarkPack ? 'text-purple-200' : 'text-slate-600'}`}>
                        {pack.titleTr}
                      </div>
                    </div>
                    <span className={`w-full py-1.5 rounded-xl text-[11px] font-black ${
                      isDarkPack ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-amber-300'
                    }`}>
                      {resolveGemPackPrice(pack)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 2: ÖZEL AYICIK STÜDYOSU (GARDROP + PAKET RENKLERİ) ================= */}
      {activeTab === 'bear_studio' && (() => {
        const activeThemeMeta = getActiveVipTheme(stats.activeVipTheme);
        return (
        <div className="space-y-4 animate-fade">
          {/* Live 3D Bear Preview Stage synced with Active Package Color/Theme */}
          <div className={`bg-gradient-to-b ${activeThemeMeta.cardGradient} rounded-3xl p-5 border-2 ${activeThemeMeta.cardBorder} shadow-lg flex flex-col items-center justify-center relative overflow-hidden`}>
            <div className="w-full flex items-center justify-between mb-1">
              <div className={`inline-flex items-center gap-1 ${activeThemeMeta.accentPillBg} text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase`}>
                <Sparkles className="w-3 h-3" />
                <span>{activeThemeMeta.badgeLabel} SAHNE</span>
              </div>
              <div className="flex items-center gap-1">
                {([
                  { id: 'dance', label: '🕺' },
                  { id: 'wave', label: '👋' },
                  { id: 'fire', label: '🔥' },
                  { id: 'trophy', label: '🏆' },
                ] as const).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      sound.playClick();
                      setBearStudioPose(p.id);
                    }}
                    className={`w-7 h-7 rounded-full text-xs flex items-center justify-center transition ${
                      bearStudioPose === p.id
                        ? 'bg-amber-400 text-slate-950 scale-110 shadow-sm'
                        : 'bg-black/25 text-white hover:bg-black/40'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Glowing Interactive Stage */}
            <div className="w-36 h-36 relative flex items-center justify-center mt-2">
              <KnowzaAvatar
                size="3xl"
                customBear={bearDraft}
                frameId={stats.equippedAvatarFrame ?? 'none'}
                showFrameGlow={true}
                pose={bearStudioPose}
                onClick={() => {
                  sound.playClick();
                  const order: BearPoseId[] = ['dance', 'wave', 'fire', 'trophy'];
                  setBearStudioPose(order[(order.indexOf(bearStudioPose) + 1) % order.length]);
                }}
              />
            </div>

            <div className="text-center mt-2">
              <h3 className="text-base font-black">
                {stats.username || 'Knowza Savaşçısı'}
              </h3>
              <p className="text-[11px] font-bold opacity-80">
                Paket rengine göre kürk, aura, başlık ve sahneyi özelleştir!
              </p>
            </div>

            {/* Save / Equip Button */}
            <button
              onClick={handleSaveBearStudio}
              className={`mt-3 w-full py-3 bg-gradient-to-r ${activeThemeMeta.accentButtonBg} font-black text-xs rounded-2xl shadow-md active:scale-95 transition flex items-center justify-center gap-1.5`}
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Ayıcık Modelini & Aurasını Kaydet</span>
            </button>
          </div>

          {/* Customization Sub-Tabs */}
          <div className="flex items-center gap-1 bg-white p-1 rounded-2xl border border-amber-200/80 shadow-xs overflow-x-auto scrollbar-none">
            {[
              { id: 'fur', label: '🎨 Kürk' },
              { id: 'aura', label: '✨ Paket Aurası' },
              { id: 'headwear', label: '🎩 Şapka' },
              { id: 'eyewear', label: '👓 Gözlük' },
              { id: 'outfit', label: '👔 Kıyafet' },
              { id: 'heldItem', label: '🪄 Aksesuar' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  sound.playClick();
                  setBearStudioTab(tab.id as any);
                }}
                className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-black whitespace-nowrap transition-all ${
                  bearStudioTab === tab.id
                    ? 'bg-[#2A1E00] text-amber-300 shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Items Grid for Current Tab */}
          <div className="bg-white rounded-3xl p-4 border border-amber-200/80 shadow-xs space-y-3">
            {/* Fur Color Options (VIP Package Furs Require Unlock!) */}
            {bearStudioTab === 'fur' && (
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'bal_sarisi', name: 'Bal Sarısı', color: 'bg-amber-400', reqCostume: null },
                  { id: 'kar_beyazi', name: 'Kutup Beyazı', color: 'bg-slate-100 border', reqCostume: null },
                  { id: 'cikolata', name: 'Çikolata Kahve', color: 'bg-amber-900', reqCostume: null },
                  { id: 'gece_siyahi', name: 'Gece Siyahı', color: 'bg-zinc-900', reqCostume: null },
                  { id: 'pembe_seker', name: 'Pamuk Şeker', color: 'bg-pink-400', reqCostume: 'party' as KnowzaCostume },
                  { id: 'siber_neon', name: 'Siber 2077 (VIP)', color: 'bg-cyan-500', reqCostume: 'cyber' as KnowzaCostume },
                  { id: 'moonlight_wolf', name: 'Ay Kurdu Gümüş (VIP)', color: 'bg-slate-400', reqCostume: 'moon_wolf' as KnowzaCostume },
                  { id: 'obsidian_raven', name: 'Obsidyen Kuzgun (VIP)', color: 'bg-violet-700', reqCostume: 'shadow_raven' as KnowzaCostume },
                  { id: 'crimson_hero', name: 'Kızıl Samuray (Efsane)', color: 'bg-rose-600', reqCostume: 'crimson_samurai' as KnowzaCostume },
                  { id: 'kraliyet_altini', name: 'Ejderha Saf Altın 👑', color: 'bg-yellow-400', reqCostume: 'dragon_emperor' as KnowzaCostume },
                ].map((f) => {
                  const isSelected = bearDraft.furColor === f.id;
                  const isUnlocked =
                    !f.reqCostume ||
                    Boolean(stats.isFounder) ||
                    Boolean(stats.unlockedCostumes?.includes(f.reqCostume)) ||
                    (f.id === 'kraliyet_altini' && Boolean(stats.isPro));
                  return (
                    <button
                      key={f.id}
                      onClick={() => {
                        sound.playClick();
                        if (!isUnlocked) {
                          showToast('🔒 Bu özel VIP kürk rengi için ilgili Paket veya Kostümü açmalısın!');
                          setActiveTab('pro');
                          return;
                        }
                        setBearDraft((prev) => ({ ...prev, furColor: f.id as any }));
                      }}
                      className={`p-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                        isSelected
                          ? 'border-[#FFB800] bg-amber-50 ring-2 ring-[#FFB800]/40 shadow-xs'
                          : isUnlocked
                          ? 'border-slate-200 hover:border-amber-200'
                          : 'border-slate-200 bg-slate-50 opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`w-5 h-5 rounded-full shadow-inner flex-shrink-0 ${f.color}`} />
                        <span className="text-xs font-black text-slate-900 truncate">{f.name}</span>
                      </div>
                      {!isUnlocked ? (
                        <span className="text-[10px] font-black text-amber-700 flex-shrink-0">🔒 VIP</span>
                      ) : isSelected ? (
                        <Check className="w-4 h-4 text-amber-600 stroke-[3] flex-shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Package Aura & Profile Color Selector */}
            {bearStudioTab === 'aura' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: 'none', name: 'Doğal Halesiz', dot: 'bg-amber-200', themeId: 'classic' as VipThemeId },
                    { id: 'emerald', name: 'Zümrüt Odak Halesi', dot: 'bg-emerald-500', themeId: 'emerald' as VipThemeId },
                    { id: 'cyan', name: 'Siber Neon 2077', dot: 'bg-cyan-400', themeId: 'cyber_neon' as VipThemeId },
                    { id: 'moon', name: 'Mistik Ay Işığı', dot: 'bg-violet-500', themeId: 'moon_aurora' as VipThemeId },
                    { id: 'crimson', name: 'Kızıl Alev Arenası', dot: 'bg-rose-600', themeId: 'crimson_flame' as VipThemeId },
                    { id: 'gold', name: 'İmparator Saf Altın', dot: 'bg-yellow-400', themeId: 'imperial_gold' as VipThemeId },
                  ].map((a) => {
                    const isUnlocked =
                      a.themeId === 'classic' ||
                      Boolean(stats.isFounder) ||
                      Boolean(stats.unlockedVipThemes?.includes(a.themeId));
                    const isSelected = (bearDraft.auraColor || 'none') === a.id;
                    return (
                      <button
                        key={a.id}
                        onClick={() => {
                          sound.playClick();
                          if (!isUnlocked) {
                            showToast('🔒 Bu özel aura için ilgili VIP paketini Paketler sekmesinden açabilirsin!');
                            setActiveTab('pro');
                            return;
                          }
                          setBearDraft((prev) => ({ ...prev, auraColor: a.id as any }));
                          setActiveVipTheme(a.themeId);
                        }}
                        className={`p-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                          isSelected
                            ? 'border-[#FFB800] bg-amber-50 ring-2 ring-[#FFB800]/40'
                            : isUnlocked
                            ? 'border-slate-200 hover:border-amber-200'
                            : 'border-slate-200 bg-slate-50 opacity-80'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-5 h-5 rounded-full shadow-inner flex-shrink-0 ${a.dot}`} />
                          <span className="text-xs font-black text-slate-900 truncate">{a.name}</span>
                        </div>
                        {!isUnlocked ? (
                          <span className="text-[10px] font-black text-amber-700">🔒 VIP</span>
                        ) : isSelected ? (
                          <Check className="w-4 h-4 text-amber-600 stroke-[3] flex-shrink-0" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Headwear Options */}
            {bearStudioTab === 'headwear' && (
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'none', name: 'Şapkasız (Doğal)', icon: '🐻' },
                  { id: 'graduate_cap', name: 'Mezuniyet Kepi', icon: '🎓' },
                  { id: 'royal_crown', name: 'Kraliyet Tacı', icon: '👑' },
                  { id: 'cyber_visor', name: 'Siber Kask & Kulaklık', icon: '🤖' },
                  { id: 'party_hat', name: 'Dansçı Parti Şapkası', icon: '🎉' },
                  { id: 'astronaut_helmet', name: 'Kozmik Astronot', icon: '👨‍🚀' },
                  { id: 'wizard_hat', name: 'Sihirbaz Kukuletası', icon: '🧙' },
                  { id: 'beanie', name: 'Kışlık Ponpon Bere', icon: '❄️' },
                ].map((h) => {
                  const isSelected = bearDraft.headwear === h.id;
                  return (
                    <button
                      key={h.id}
                      onClick={() => {
                        sound.playClick();
                        setBearDraft((prev) => ({ ...prev, headwear: h.id as any }));
                      }}
                      className={`p-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                        isSelected
                          ? 'border-[#FFB800] bg-amber-50 ring-2 ring-[#FFB800]/40 shadow-xs'
                          : 'border-slate-200 hover:border-amber-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-lg">{h.icon}</span>
                        <span className="text-xs font-black text-slate-900 truncate">{h.name}</span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-amber-600 stroke-[3] flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Eyewear Options */}
            {bearStudioTab === 'eyewear' && (
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'none', name: 'Gözlüksüz', icon: '👀' },
                  { id: 'sunshades', name: 'VIP Güneş Gözlüğü', icon: '🕶️' },
                  { id: 'professor', name: 'Profesör Gözlüğü', icon: '🧐' },
                  { id: 'neon_visor', name: 'Siber LED Vizör', icon: '⚡' },
                  { id: 'star_glasses', name: 'Altın Yıldız Gözlük', icon: '⭐' },
                ].map((e) => {
                  const isSelected = bearDraft.eyewear === e.id;
                  return (
                    <button
                      key={e.id}
                      onClick={() => {
                        sound.playClick();
                        setBearDraft((prev) => ({ ...prev, eyewear: e.id as any }));
                      }}
                      className={`p-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                        isSelected
                          ? 'border-[#FFB800] bg-amber-50 ring-2 ring-[#FFB800]/40 shadow-xs'
                          : 'border-slate-200 hover:border-amber-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-lg">{e.icon}</span>
                        <span className="text-xs font-black text-slate-900 truncate">{e.name}</span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-amber-600 stroke-[3] flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Outfit Options */}
            {bearStudioTab === 'outfit' && (
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'hoodie', name: '"K" Kapüşonlu (Klasik)', icon: '🧥' },
                  { id: 'royal_cape', name: 'Kraliyet Kadife Pelerini', icon: '👑' },
                  { id: 'cyber_suit', name: 'Siber Zırh & LED', icon: '🤖' },
                  { id: 'graduate_robe', name: 'Mezuniyet Cübbesi', icon: '🎓' },
                  { id: 'space_suit', name: 'Kozmik Uzay Tulumu', icon: '🚀' },
                  { id: 'tuxedo', name: 'Papyonlu Smokin', icon: '🤵' },
                ].map((o) => {
                  const isSelected = bearDraft.outfit === o.id;
                  return (
                    <button
                      key={o.id}
                      onClick={() => {
                        sound.playClick();
                        setBearDraft((prev) => ({ ...prev, outfit: o.id as any }));
                      }}
                      className={`p-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                        isSelected
                          ? 'border-[#FFB800] bg-amber-50 ring-2 ring-[#FFB800]/40 shadow-xs'
                          : 'border-slate-200 hover:border-amber-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-lg">{o.icon}</span>
                        <span className="text-xs font-black text-slate-900 truncate">{o.name}</span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-amber-600 stroke-[3] flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Held Item Options */}
            {bearStudioTab === 'heldItem' && (
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'book', name: 'Mor "K" Bilgi Kitabı', icon: '📖' },
                  { id: 'trophy', name: 'Şampiyonluk Kupası', icon: '🏆' },
                  { id: 'diploma', name: 'Mezuniyet Diploması', icon: '📜' },
                  { id: 'torch', name: 'Şampiyon Meşalesi', icon: '🔥' },
                  { id: 'wand', name: 'Sihirli Yıldız Asa', icon: '🪄' },
                ].map((item) => {
                  const isSelected = bearDraft.heldItem === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        sound.playClick();
                        setBearDraft((prev) => ({ ...prev, heldItem: item.id as any }));
                      }}
                      className={`p-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                        isSelected
                          ? 'border-[#FFB800] bg-amber-50 ring-2 ring-[#FFB800]/40 shadow-xs'
                          : 'border-slate-200 hover:border-amber-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-lg">{item.icon}</span>
                        <span className="text-xs font-black text-slate-900 truncate">{item.name}</span>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-amber-600 stroke-[3] flex-shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
        );
      })()}

      {/* ================= TAB 3: DİSCORD TARZI ANİMASYONLU ÇERÇEVELER ================= */}
      {activeTab === 'frames' && (
        <div className="space-y-4 animate-fade">
          <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200/80 rounded-2xl p-3 text-xs font-bold text-purple-950 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-purple-600" />
              <span>Özel Discord Nitro animasyonları & 3D Knowza maskotu!</span>
            </span>
            <span className="text-[10px] bg-purple-200/80 text-purple-900 px-2 py-0.5 rounded-full font-black">
              Zero Emoji • Full Vector
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {AVATAR_FRAMES.map((frame) => {
              const unlockedFrames = stats.unlockedAvatarFrames ?? ['none', 'gold_flame'];
              const isOwned = stats.isFounder || unlockedFrames.includes(frame.id as AvatarFrameId);
              const isEquipped = (stats.equippedAvatarFrame ?? 'none') === frame.id;

              return (
                <div
                  key={frame.id}
                  onClick={() => {
                    sound.playClick();
                    setPreviewFrame(frame);
                  }}
                  className={`relative rounded-3xl border-2 bg-white p-4 flex flex-col items-center gap-2.5 cursor-pointer transition-all hover:scale-102 active:scale-98 overflow-visible ${
                    isEquipped ? 'border-[#FFB800] shadow-md ring-2 ring-[#FFB800]/30' : 'border-slate-200 hover:border-amber-300'
                  }`}
                >
                  {isEquipped && (
                    <div className="absolute -top-2.5 -right-2 bg-emerald-500 text-white text-[9px] font-black rounded-full px-2 py-0.5 z-30 shadow-xs">
                      ✓ Aktif
                    </div>
                  )}

                  {/* Frame Decoration Stage with ample breathing room */}
                  <div className="w-20 h-20 relative flex items-center justify-center my-2">
                    <KnowzaAvatar
                      size="xl"
                      frameId={frame.id as AvatarFrameId}
                      showFrameGlow={true}
                      customBear={stats.customBear}
                      costume={stats.selectedCostume}
                    />
                  </div>

                  <div className="text-center w-full">
                    <h5 className="text-xs font-black text-slate-900 truncate">
                      {frame.name}
                    </h5>
                    <span className="text-[10px] font-bold text-amber-700 block mt-0.5">
                      {frame.rarityLabel}
                    </span>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isOwned) {
                        equipFrame(frame.id as AvatarFrameId);
                        showToast(`✨ "${frame.name}" çerçevesi kuşandı!`);
                      } else if ((stats.gems || 0) >= frame.priceGems) {
                        const ok = buyFrameWithGems(frame.id as AvatarFrameId);
                        if (ok) {
                          setBearNotice({
                            kind: 'purchased',
                            frameId: frame.id as AvatarFrameId,
                            rewardBadge: '✨ YENİ VIP ÇERÇEVE KUŞANILDI',
                            title: `${frame.name} Alındı! 👑`,
                            message: 'Özel animasyonlu Discord profil çerçeven kalıcı olarak açıldı ve kuşandı!',
                          });
                        }
                      } else {
                        setBearNotice({
                          kind: 'no_gems',
                          title: `${frame.priceGems} Elmas Gerekli 💎`,
                          message: `"${frame.name}" çerçevesi için ${frame.priceGems - (stats.gems || 0)} Elmas daha gerekiyor.`,
                          ctaLabel: '💎 Elmas Kasasına Git',
                          onCta: goToGemTopUp,
                        });
                      }
                    }}
                    className={`w-full py-2 rounded-xl font-black text-xs transition ${
                      isEquipped
                        ? 'bg-emerald-100 text-emerald-800'
                        : isOwned
                        ? 'bg-[#FFB800] text-slate-950 hover:bg-amber-400'
                        : 'bg-slate-900 text-white hover:bg-black'
                    }`}
                  >
                    {isEquipped ? 'Kuşanıldı' : isOwned ? 'Kuşan' : `${frame.priceGems} 💎`}
                  </button>
                  {!isOwned && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        sound.playClick();
                        goToGemTopUp();
                      }}
                      className="w-full py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-black text-[11px] transition"
                    >
                      💎 Elmas Kasası / Reklam ile Aç
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB 4: HAZIR KOSTÜMLER ================= */}
      {activeTab === 'costumes' && (
        <div className="grid grid-cols-2 gap-3 animate-fade">
          {KNOWZA_COSTUMES.map((costume) => {
            const isUnlocked = stats.isFounder || (stats.unlockedCostumes ?? ['classic']).includes(costume.id);
            const isSelected = stats.selectedCostume === costume.id;

            return (
              <div
                key={costume.id}
                className={`bg-white rounded-3xl p-3.5 border-2 flex flex-col items-center justify-between text-center gap-2.5 shadow-sm relative overflow-hidden ${
                  isSelected ? 'border-[#FFB800] ring-2 ring-[#FFB800]/40 bg-gradient-to-b from-amber-50/70 to-white' : 'border-slate-200'
                }`}
              >
                {isSelected && (
                  <div className="absolute top-2.5 right-2.5 bg-emerald-500 text-white text-[9px] font-black rounded-full px-2 py-0.5 z-20 shadow-xs">
                    ✓ Aktif
                  </div>
                )}

                <div className="w-20 h-20 relative flex items-center justify-center my-1">
                  <div className="absolute inset-1 rounded-full bg-gradient-to-b from-amber-300/25 to-amber-500/10 pointer-events-none" />
                  <KnowzaAvatar
                    size="xl"
                    animate="bounce"
                    costume={costume.id}
                    frameId={isSelected ? (stats.equippedAvatarFrame ?? 'none') : 'none'}
                    showFrameGlow={isSelected}
                  />
                </div>

                <div>
                  <span className="inline-block text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 mb-1">
                    {costume.priceGems >= 1000 ? '👑 EFSANEVİ' : costume.priceGems >= 600 ? '✨ DESTANSI' : '⭐ ÖZEL 3D'}
                  </span>
                  <h4 className="text-xs font-black text-slate-900">{costume.name}</h4>
                  <p className="text-[10px] text-slate-500 font-medium leading-tight mt-0.5 line-clamp-2">
                    {costume.description}
                  </p>
                </div>

                <button
                  onClick={() => handleCostumeAction(costume)}
                  className={`w-full py-2 rounded-xl text-xs font-black transition ${
                    isSelected
                      ? 'bg-emerald-100 text-emerald-800'
                      : isUnlocked
                      ? 'bg-[#FFB800] text-slate-950 hover:bg-amber-400'
                      : 'bg-slate-900 text-amber-300'
                  }`}
                >
                  {isSelected ? 'Kuşanıldı ✨' : isUnlocked ? 'Kuşan' : `${costume.priceGems} 💎`}
                </button>
                {!isUnlocked && (
                  <button
                    onClick={() => {
                      sound.playClick();
                      goToGemTopUp();
                    }}
                    className="w-full py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-black text-[11px] transition"
                  >
                    💎 Elmas Kasası ile Hemen Aç
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ================= TAB 5: İKSİRLER & GÜÇLENDİRİCİLER ================= */}
      {activeTab === 'boosters' && (
        <div className="space-y-3 animate-fade">
          {[
            {
              id: 'refill' as const,
              title: 'Can Doldurucu (Tüm Canlar)',
              desc: `Tüm canlarını anında doldurur. (Şu an: ${stats.isPro ? 'Sınırsız' : `${stats.hearts}/${stats.maxHearts}`})`,
              cost: 50,
              icon: '❤️',
            },
            {
              id: 'freeze' as const,
              title: 'Seri Dondurucu (1 Günlük Koruma)',
              desc: `Giremediğin bir günde serini korur. (Elinde: ${stats.inventory?.streakFreeze || 0} adet)`,
              cost: 100,
              icon: '❄️',
            },
            {
              id: 'double' as const,
              title: '2X XP İksiri (30 Dakika)',
              desc: `Çözdüğün her sorudan iki kat XP kazandırır. (Aktif: ${stats.inventory?.doubleXpMinutes || 0} dk)`,
              cost: 75,
              icon: '⚡',
            },
          ].map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-3xl p-4 border border-amber-200/80 shadow-xs flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-2xl">
                  {item.icon}
                </div>
                <div>
                  <h4 className="font-black text-sm text-slate-900">{item.title}</h4>
                  <p className="text-[11px] text-slate-500 font-bold">{item.desc}</p>
                </div>
              </div>
              <button
                onClick={() => handleBuyBooster(item.id, item.cost)}
                className="px-4 py-2 bg-[#FFB800] hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-xs active:scale-95 transition whitespace-nowrap"
              >
                {item.cost} 💎
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ================= TAB 6: ÖDÜLLÜ REKLAMLAR ================= */}
      {activeTab === 'ads' && (
        <div className="space-y-3.5 animate-fade">
          <div className="bg-white rounded-3xl p-5 border border-amber-200/70 shadow-sm space-y-2">
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Tv className="w-5 h-5 text-emerald-600" />
              <span>Ücretsiz Ödüllü Reklam İzle</span>
            </h3>
            <p className="text-xs text-slate-600 font-medium">
              Kısa bir sponsorlu video izleyerek anında ücretsiz elmas veya can kazanabilirsin!
            </p>
          </div>

          <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 dark:from-emerald-950/60 dark:via-teal-950/50 dark:to-emerald-950/60 rounded-3xl p-4 border border-emerald-200 dark:border-emerald-500/35 flex items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center text-2xl shrink-0">
                💎
              </div>
              <div className="min-w-0">
                <h4 className="font-black text-sm text-slate-900">+50 Elmas Paketi</h4>
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300 font-bold">5 saniyelik video izle</p>
              </div>
            </div>

            <button
              onClick={() => handleWatchAd('gems')}
              disabled={watchingAd?.active}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-sm active:scale-95 transition flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Tv className="w-3.5 h-3.5" />
              <span>İzle & Kazan</span>
            </button>
          </div>

          <div className="bg-gradient-to-r from-rose-50 via-pink-50 to-rose-50 dark:from-rose-950/60 dark:via-pink-950/50 dark:to-rose-950/60 rounded-3xl p-4 border border-rose-200 dark:border-rose-500/35 flex items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center text-2xl shrink-0">
                ❤️
              </div>
              <div className="min-w-0">
                <h4 className="font-black text-sm text-slate-900">Tüm Canları Doldur</h4>
                <p className="text-[11px] text-rose-800 dark:text-rose-300 font-bold">Beklemeden test çözmeye dön</p>
              </div>
            </div>

            <button
              onClick={() => handleWatchAd('heart')}
              disabled={watchingAd?.active}
              className="px-4 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-black text-xs shadow-sm active:scale-95 transition flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Heart className="w-3.5 h-3.5 fill-white" />
              <span>Canı Doldur</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= FULLSCREEN REWARDED AD PLAYER MODAL ================= */}
      {watchingAd?.active && (
        <div className="fixed inset-0 z-[130] bg-black/90 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#131f24] border-2 border-emerald-500/40 shadow-2xl overflow-hidden text-white">
            <div className="flex items-center justify-between px-4 py-3 bg-[#0e171b] border-b border-white/10">
              <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-black tracking-wider uppercase border border-emerald-400/30">
                ÖDÜLLÜ VİDEO REKLAM
              </span>
              <span className="px-3 py-1 rounded-full bg-white/10 text-amber-300 text-xs font-black">
                ⏳ {watchingAd.secondsLeft} sn kaldı
              </span>
            </div>

            <div className="p-6 text-center space-y-4">
              <div className="w-20 h-20 mx-auto rounded-3xl overflow-hidden border-2 border-amber-300 shadow-[0_0_24px_rgba(255,184,0,0.4)]">
                <img
                  src="/assets/knowza_icon.png"
                  alt="Knowza"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-lg font-black text-white">
                  {watchingAd.rewardType === 'gems'
                    ? '💎 +50 Ücretsiz Elmas Hazırlanıyor...'
                    : '❤️ Tüm Canların Dolduruluyor...'}
                </h3>
                <p className="text-xs text-slate-300 font-semibold leading-relaxed">
                  Knowza PRO ile sınavlara reklamsız, sınırsız can ve 2X XP avantajıyla hazırlanabilirsin!
                </p>
              </div>

              <div className="w-full bg-white/10 h-3 rounded-full overflow-hidden p-0.5">
                <div
                  className="bg-gradient-to-r from-emerald-400 to-teal-500 h-full rounded-full transition-all duration-700"
                  style={{ width: `${Math.min(100, ((6 - watchingAd.secondsLeft) / 5) * 100)}%` }}
                />
              </div>

              <div className="text-[11px] font-black text-emerald-400">
                Video tamamlandığında ödülün otomatik olarak hesabına eklenecek ✨
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= DISCORD-STYLE LIVE FRAME PREVIEW MODAL ================= */}
      {previewFrame && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 animate-fade">
          <div className="bg-[#181614] text-white rounded-3xl p-5 max-w-sm w-full border border-amber-500/40 shadow-2xl relative space-y-4">
            <button
              onClick={() => setPreviewFrame(null)}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 transition"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center pt-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2.5 py-0.5 rounded-full border border-amber-400/20">
                Discord Tarzı Canlı Önizleme
              </span>
              <h3 className="text-lg font-black text-white mt-1">
                {previewFrame.badge} {previewFrame.name}
              </h3>
              <p className="text-xs text-slate-400 font-medium">{previewFrame.description}</p>
            </div>

            {/* Discord Avatar Showcase Card */}
            <div className="bg-gradient-to-b from-slate-900 to-black p-6 rounded-2xl border border-white/10 flex flex-col items-center justify-center relative overflow-hidden">
              <div className="w-28 h-28 relative flex items-center justify-center filter drop-shadow-2xl my-2">
                <KnowzaAvatar
                  size="2xl"
                  frameId={previewFrame.id}
                  showFrameGlow={true}
                  customBear={stats.customBear}
                  costume={stats.selectedCostume}
                />
              </div>

              {/* Discord Chat Bubble Preview */}
              <div className="mt-4 bg-[#2B2D31] text-white px-3.5 py-2.5 rounded-2xl border border-white/10 text-left w-full flex items-center gap-3 shadow-md">
                <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0">
                  <KnowzaAvatar
                    size="sm"
                    frameId={previewFrame.id}
                    customBear={stats.customBear}
                    costume={stats.selectedCostume}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-amber-300">
                      {stats.username || 'Kertenkele Alp'}
                    </span>
                    <span className="text-[9px] text-slate-400">Şimdi</span>
                  </div>
                  <p className="text-[11px] text-slate-200">Güzel dekorasyonuma bak ✨</p>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2">
              {stats.isFounder || (stats.unlockedAvatarFrames && stats.unlockedAvatarFrames.includes(previewFrame.id)) ? (
                <button
                  onClick={() => {
                    equipFrame(previewFrame.id);
                    setPreviewFrame(null);
                    showToast(`✨ "${previewFrame.name}" çerçevesi kuşandı!`);
                  }}
                  className="w-full py-3 bg-[#FFB800] hover:bg-amber-400 text-slate-950 font-black text-sm rounded-2xl shadow-lg transition active:scale-95"
                >
                  Bu Çerçeveyi Kuşan ✨
                </button>
              ) : (
                <button
                  onClick={() => {
                    const targetFrame = previewFrame;
                    const success = buyFrameWithGems(targetFrame.id);
                    if (success) {
                      setPreviewFrame(null);
                      setBearNotice({
                        kind: 'purchased',
                        frameId: targetFrame.id,
                        rewardBadge: '✨ YENİ VIP ÇERÇEVE KUŞANILDI',
                        title: `${targetFrame.name} Alındı! 👑`,
                        message: 'Özel animasyonlu Discord profil çerçeven kalıcı olarak açıldı ve kuşandı!',
                      });
                    } else {
                      setPreviewFrame(null);
                      setBearNotice({
                        kind: 'no_gems',
                        title: `${targetFrame.priceGems} Elmas Gerekli 💎`,
                        message: `"${targetFrame.name}" çerçevesi için ${targetFrame.priceGems - (stats.gems || 0)} Elmas daha gerekiyor.`,
                        ctaLabel: '💎 Elmas Kasasına Git',
                        onCta: goToGemTopUp,
                      });
                    }
                  }}
                  className="w-full py-3 bg-gradient-to-r from-amber-400 to-[#FFB800] text-slate-950 font-black text-sm rounded-2xl shadow-lg transition active:scale-95 flex items-center justify-center gap-2"
                >
                  <span>{previewFrame.priceGems} 💎 Karşılığında Satın Al</span>
                </button>
              )}

              <button
                onClick={() => setPreviewFrame(null)}
                className="w-full py-2 text-xs font-bold text-slate-400 hover:text-white transition"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= GOOGLE PLAY CHECKOUT / TEST PREVIEW MODAL ================= */}
      {pendingPlayPreview && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-fade"
          onClick={() => setPendingPlayPreview(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-sm w-full p-5 border-2 border-amber-300 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 px-2.5 py-1 rounded-full text-[10px] font-black">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Google Play Store Ürünü</span>
              </div>
              <button
                onClick={() => setPendingPlayPreview(null)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <h3 className="text-lg font-black text-slate-900">{pendingPlayPreview.title}</h3>
              <p className="text-xs font-semibold text-slate-600 mt-1">{pendingPlayPreview.description}</p>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="font-bold text-slate-500">Play Console SKU:</span>
                <span className="font-mono font-black text-slate-900">{pendingPlayPreview.sku}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-bold text-slate-500">Fiyat:</span>
                <span className="font-black text-amber-600">{pendingPlayPreview.priceLabel}</span>
              </div>
            </div>

            <p className="text-[11px] font-medium text-slate-600 leading-snug">
              {canUseTestPreview
                ? 'Play Console -> Para Kazanma panelinde bu SKU tanımlandığında gerçek Google Play ödeme penceresi açılır. Kurucu hesabıyla test önizlemesi aktiftir.'
                : !isPlayConnected
                ? 'Bu üyelik/paket Android Google Play uygulaması üzerinden gerçek ödeme ile satın alınabilir. Tarayıcı önizlemesinde güvenlik nedeniyle ücretsiz açma kapalıdır.'
                : `${pendingPlayPreview.detail ? pendingPlayPreview.detail + ' — ' : ''}Uygulama Google Play Mağazasından indirildiğinde ve Play Console ürün durumu Etkin olduğunda ödeme penceresi otomatik açılır.`}
            </p>

            <div className="space-y-2">
              {canUseTestPreview && (
                <button
                  onClick={() => {
                    const fn = pendingPlayPreview.onConfirmPreview;
                    setPendingPlayPreview(null);
                    fn();
                  }}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FFC700] to-[#FFB800] text-slate-950 font-black text-xs shadow-md active:scale-95 transition"
                >
                  ✨ Kurucu / Test Önizlemesi ile Aç
                </button>
              )}
              {isPlayConnected && (
                <button
                  onClick={() => {
                    setPendingPlayPreview(null);
                    handleRestorePlay();
                  }}
                  className="w-full py-2.5 rounded-2xl bg-amber-100 text-amber-900 font-black text-xs active:scale-95 transition"
                >
                  🔄 Play Store Alımlarını Geri Yükle
                </button>
              )}
              <button
                onClick={() => setPendingPlayPreview(null)}
                className={`w-full py-2.5 rounded-2xl text-xs font-black ${
                  canUseTestPreview ? 'text-slate-500' : 'bg-slate-900 text-amber-300'
                }`}
              >
                {canUseTestPreview ? 'İptal' : 'Tamam'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
