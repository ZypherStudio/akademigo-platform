import React from 'react';
import { Home, BarChart2, ShoppingBag, User, Sparkles } from 'lucide-react';
import { sound } from '../utils/audio';
import { useGame } from '../context/GameContext';
import { t } from '../i18n/locale';

export type KnowzaTab =
  | 'home'
  | 'stats'
  | 'shop'
  | 'badges'
  | 'profile'
  | 'kahoot'
  | 'duel'
  | 'chess'
  | 'reels'
  | 'aicoach'
  | 'exams'
  | 'countdown'
  | 'errors'
  | 'codelab'
  | 'learn'
  | 'widgets'
  | 'study'
  | 'speech';

interface KnowzaBottomNavProps {
  currentTab: KnowzaTab;
  onSelectTab: (tab: KnowzaTab) => void;
}

export const KnowzaBottomNav: React.FC<KnowzaBottomNavProps> = ({ currentTab, onSelectTab }) => {
  const { appLang } = useGame();
  const [keyboardOpen, setKeyboardOpen] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const baseHeight = window.innerHeight;
    const checkViewport = () => {
      const vv = window.visualViewport;
      const currentH = vv ? vv.height : window.innerHeight;
      const el = document.activeElement;
      const isTextFocused =
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        (el as HTMLElement | null)?.isContentEditable === true;
      setKeyboardOpen(isTextFocused && baseHeight - currentH > 120);
    };
    const onFocusOut = () => {
      window.setTimeout(checkViewport, 80);
    };
    window.addEventListener('resize', checkViewport);
    window.visualViewport?.addEventListener('resize', checkViewport);
    document.addEventListener('focusin', checkViewport);
    document.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('resize', checkViewport);
      window.visualViewport?.removeEventListener('resize', checkViewport);
      document.removeEventListener('focusin', checkViewport);
      document.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  if (keyboardOpen) return null;

  const tabs = [
    { id: 'home' as const, label: t(appLang, 'nav_home'), icon: Home },
    { id: 'stats' as const, label: appLang === 'tr' ? 'İstatistik' : 'Stats', icon: BarChart2 },
    { id: 'aicoach' as const, label: t(appLang, 'nav_coach'), icon: Sparkles, isCenterAi: true },
    { id: 'shop' as const, label: t(appLang, 'nav_shop'), icon: ShoppingBag, hasBadge: true },
    { id: 'profile' as const, label: t(appLang, 'nav_profile'), icon: User },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#F2E8D5] px-2 sm:px-4 py-1.5 pb-[max(0.55rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.05)] select-none">
      <div className="max-w-md md:max-w-3xl lg:max-w-5xl mx-auto flex items-end justify-around">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;

          if (tab.isCenterAi) {
            return (
              <button
                key={tab.id}
                onClick={() => {
                  sound.playClick();
                  onSelectTab(tab.id);
                }}
                className="flex-1 flex flex-col items-center -mt-4 transition-all active:scale-90 group"
              >
                <div className="relative">
                  <div
                    className={`w-12 h-12 rounded-2xl overflow-hidden flex items-center justify-center shadow-lg border-2 transition-all ${
                      isActive
                        ? 'border-[#D97706] scale-105 ring-4 ring-amber-400/45 shadow-amber-500/35'
                        : 'border-[#FFB800] group-hover:scale-105 shadow-amber-500/20'
                    }`}
                  >
                    <img
                      src="/assets/knowza_icon.png"
                      alt="Knowza AI Koç"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="absolute -top-1.5 -right-2 px-1.5 py-0.2 rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-[8px] font-black tracking-tight border border-amber-300 shadow-xs">
                    AI✨
                  </span>
                </div>
                <span
                  className={`text-[10px] tracking-tight mt-1 ${
                    isActive ? 'font-black text-[#D97706]' : 'font-black text-[#2A1E00]'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={tab.id}
              onClick={() => {
                sound.playClick();
                onSelectTab(tab.id);
              }}
              className={`flex-1 flex flex-col items-center py-1 transition-all active:scale-90 ${
                isActive ? 'text-[#FFB800]' : 'text-[#A0988A] hover:text-[#70685A]'
              }`}
            >
              <div className="relative">
                <Icon
                  className={`w-5 h-5 sm:w-6 sm:h-6 transition-all ${
                    isActive ? 'stroke-[2.8] drop-shadow-sm text-[#FFB800]' : 'stroke-[2]'
                  }`}
                />
                {tab.hasBadge && (
                  <span className="absolute -top-1.5 -right-2 bg-gradient-to-r from-amber-500 to-yellow-400 text-white text-[8px] font-black px-1 rounded-full shadow-xs">
                    💎
                  </span>
                )}
                {isActive && (
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#FFB800]" />
                )}
              </div>
              <span
                className={`text-[10px] tracking-tight mt-1 ${
                  isActive ? 'font-black text-[#FFB800]' : 'font-bold text-[#A0988A]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
