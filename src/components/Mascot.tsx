import React, { useState, useEffect } from 'react';
import { sound } from '../utils/audio';
import { KnowzaCostume } from '../types';
import { useGame } from '../context/GameContext';
import { KnowzaAvatar } from './KnowzaAvatar';
import { BearReaction } from './KnowzaBearModel';

export type MascotMood =
  | 'idle'
  | 'happy'
  | 'thinking'
  | 'sad'
  | 'shocked'
  | 'pleading'
  | 'angry'
  | 'melting'
  | 'frozen'
  | 'sleeping'
  | 'excited'
  | 'cheering'
  | 'fire_streak'
  | 'confident';

interface MascotProps {
  mood?: MascotMood;
  speech?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  interactive?: boolean;
  onMascotClick?: () => void;
  className?: string;
  costume?: KnowzaCostume;
  dance?: boolean;
  compact?: boolean;
}

const KNOWZA_QUOTES = [
  'Knowza yanında! Her gün yeni bir bilgi keşfet! 🎓✨',
  'Günde 5 soru çöz, liglerde şampiyonluğa tırman! 🏆',
  'Hata yapmaktan korkma, Knowza ile pratik yaparak öğrenirsin! 🚀',
  'Bugün harika bir odaklanma günündesin! Hadi dersini tamamla! 🧠',
  'Serini koru şampiyon! Yoksa ayıcığın trip atmaya başlar! 😠🔥',
  '1v1 Düelloda ve Soru Arenasında arkadaşlarına meydan oku! ⚔️',
];

function mapMoodToReaction(mood: MascotMood): BearReaction {
  switch (mood) {
    case 'fire_streak':
      return 'fire_streak';
    case 'cheering':
    case 'excited':
      return 'celebrating';
    case 'happy':
      return 'happy';
    case 'confident':
      return 'confident';
    case 'shocked':
      return 'shocked';
    case 'thinking':
      return 'thinking';
    case 'sad':
    case 'pleading':
      return 'pleading';
    case 'angry':
      return 'angry';
    case 'melting':
      return 'melting';
    case 'frozen':
      return 'frozen';
    case 'sleeping':
      return 'sleeping';
    case 'idle':
    default:
      return 'normal';
  }
}

export const Mascot: React.FC<MascotProps> = ({
  mood = 'idle',
  speech,
  size = 'md',
  interactive = true,
  onMascotClick,
  className = '',
  costume,
  dance = false,
  compact = false,
}) => {
  const { stats } = useGame();
  const [currentSpeech, setCurrentSpeech] = useState<string>(speech || KNOWZA_QUOTES[0]);
  const [isHovered, setIsHovered] = useState(false);
  const [wiggle, setWiggle] = useState(false);

  useEffect(() => {
    if (speech !== undefined) {
      setCurrentSpeech(speech);
    }
  }, [speech]);

  const handleClick = () => {
    if (!interactive) return;
    sound.playClick();
    setWiggle(true);
    setTimeout(() => setWiggle(false), 600);

    if (!speech) {
      const randomQuote = KNOWZA_QUOTES[Math.floor(Math.random() * KNOWZA_QUOTES.length)];
      setCurrentSpeech(randomQuote);
    }
    onMascotClick?.();
  };

  const activeMood: MascotMood = isHovered && mood === 'idle' ? 'happy' : mood;
  const reaction = mapMoodToReaction(activeMood);
  const effectiveCostume = costume || stats.selectedCostume || 'classic';
  const effectiveFrame = stats.equippedAvatarFrame ?? 'none';

  const avatarAnimate =
    dance || effectiveCostume === 'party' || activeMood === 'cheering' || activeMood === 'fire_streak'
      ? 'dance'
      : wiggle || activeMood === 'angry' || activeMood === 'melting'
      ? 'wiggle'
      : activeMood === 'excited' || activeMood === 'happy'
      ? 'bounce'
      : false;

  const avatarSize =
    size === 'xs' ? 'sm' : size === 'sm' ? 'md' : size === 'md' ? 'lg' : size === 'lg' ? 'xl' : '2xl';

  if (compact) {
    return (
      <div
        onClick={handleClick}
        className={`inline-flex items-center gap-2.5 select-none cursor-pointer ${className}`}
        title="Knowza Maskotun"
      >
        <div className="flex-shrink-0">
          <KnowzaAvatar
            size="md"
            animate={avatarAnimate}
            costume={effectiveCostume}
            frameId={effectiveFrame}
            customBear={stats.customBear}
            reaction={reaction}
            speaking={false}
          />
        </div>
        {currentSpeech && (
          <div className="bg-white dark:bg-[#1a2c35] border-2 border-amber-300 dark:border-amber-500/60 text-slate-800 dark:text-slate-100 font-extrabold text-[11px] leading-snug px-3 py-1.5 rounded-2xl shadow-sm max-w-[230px] relative animate-duo-slide-in">
            {currentSpeech}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
      {currentSpeech && (
        <div
          onClick={handleClick}
          className="mb-2 max-w-[260px] sm:max-w-sm bg-white dark:bg-[#1a2c35] border-2 border-amber-400 dark:border-amber-500 text-gray-800 dark:text-gray-100 font-black text-xs sm:text-sm px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-2xl shadow-lg relative animate-pop cursor-pointer hover:border-amber-500 transition-transform text-center leading-snug"
        >
          {currentSpeech}
          <div className="absolute left-1/2 -bottom-2 -translate-x-1/2 w-0 h-0 border-x-8 border-x-transparent border-t-8 border-t-white dark:border-t-[#1a2c35]" />
          <div className="absolute left-1/2 -bottom-2.5 -translate-x-1/2 w-0 h-0 border-x-8 border-x-transparent border-t-8 border-t-amber-400 dark:border-t-amber-500 -z-10" />
        </div>
      )}

      <div
        onClick={handleClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="relative cursor-pointer transition-transform duration-200 active:scale-95 flex items-center justify-center"
        title="Knowza Maskotun - Tıkla ve konuş!"
      >
        <KnowzaAvatar
          size={avatarSize}
          animate={avatarAnimate}
          costume={effectiveCostume}
          frameId={effectiveFrame}
          customBear={stats.customBear}
          reaction={reaction}
          speaking={false}
        />
      </div>

      {interactive && (
        <span className="text-[10px] font-bold text-amber-700/70 dark:text-amber-300/70 mt-1 uppercase tracking-wider">
          Knowza'ya Tıkla! 🐾
        </span>
      )}
    </div>
  );
};
