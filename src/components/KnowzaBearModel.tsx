import React, { useId } from 'react';
import { CustomBearConfig } from '../types';

export type BearReaction =
  | 'normal'
  | 'happy'
  | 'pleading'
  | 'angry'
  | 'melting'
  | 'frozen'
  | 'sleeping'
  | 'thinking';

interface KnowzaBearModelProps {
  config: CustomBearConfig;
  size?: number;
  className?: string;
  speaking?: boolean;
  reaction?: BearReaction;
}

interface FurPalette {
  highlight: string;
  light: string;
  mid: string;
  dark: string;
  deep: string;
  muzzleLight: string;
  muzzleDark: string;
  earInner: string;
  irisOuter: string;
  irisInner: string;
}

const FUR_PALETTES: Record<string, FurPalette> = {
  bal_sarisi: {
    highlight: '#FEF08A',
    light: '#FACC15',
    mid: '#F59E0B',
    dark: '#D97706',
    deep: '#92400E',
    muzzleLight: '#FFFBEB',
    muzzleDark: '#FDE68A',
    earInner: '#D97706',
    irisOuter: '#451A03',
    irisInner: '#92400E',
  },
  kraliyet_altini: {
    highlight: '#FEF9C3',
    light: '#FDE047',
    mid: '#EAB308',
    dark: '#CA8A04',
    deep: '#854D0E',
    muzzleLight: '#FEFCE8',
    muzzleDark: '#FEF08A',
    earInner: '#CA8A04',
    irisOuter: '#451A03',
    irisInner: '#B45309',
  },
  kar_beyazi: {
    highlight: '#FFFFFF',
    light: '#F8FAFC',
    mid: '#E2E8F0',
    dark: '#94A3B8',
    deep: '#475569',
    muzzleLight: '#FFFFFF',
    muzzleDark: '#F1F5F9',
    earInner: '#FDA4AF',
    irisOuter: '#1E3A8A',
    irisInner: '#3B82F6',
  },
  cikolata: {
    highlight: '#FCD34D',
    light: '#D97706',
    mid: '#92400E',
    dark: '#78350F',
    deep: '#451A03',
    muzzleLight: '#FEF3C7',
    muzzleDark: '#FCD34D',
    earInner: '#B45309',
    irisOuter: '#271202',
    irisInner: '#78350F',
  },
  gece_siyahi: {
    highlight: '#94A3B8',
    light: '#64748B',
    mid: '#334155',
    dark: '#1E293B',
    deep: '#0F172A',
    muzzleLight: '#E2E8F0',
    muzzleDark: '#94A3B8',
    earInner: '#475569',
    irisOuter: '#0F172A',
    irisInner: '#38BDF8',
  },
  pembe_seker: {
    highlight: '#FCE7F3',
    light: '#F9A8D4',
    mid: '#EC4899',
    dark: '#DB2777',
    deep: '#9D174D',
    muzzleLight: '#FDF2F8',
    muzzleDark: '#FBCFE8',
    earInner: '#F43F5E',
    irisOuter: '#500724',
    irisInner: '#EC4899',
  },
  siber_neon: {
    highlight: '#CFFAFE',
    light: '#67E8F9',
    mid: '#06B6D4',
    dark: '#0891B2',
    deep: '#164E63',
    muzzleLight: '#ECFEFF',
    muzzleDark: '#A5F3FC',
    earInner: '#22D3EE',
    irisOuter: '#083344',
    irisInner: '#06B6D4',
  },
  obsidian_raven: {
    highlight: '#DDD6FE',
    light: '#A78BFA',
    mid: '#6D28D9',
    dark: '#4C1D95',
    deep: '#1E1B4B',
    muzzleLight: '#EDE9FE',
    muzzleDark: '#C4B5FD',
    earInner: '#8B5CF6',
    irisOuter: '#2E1065',
    irisInner: '#A855F7',
  },
  moonlight_wolf: {
    highlight: '#FFFFFF',
    light: '#E2E8F0',
    mid: '#94A3B8',
    dark: '#64748B',
    deep: '#334155',
    muzzleLight: '#FFFFFF',
    muzzleDark: '#E2E8F0',
    earInner: '#A78BFA',
    irisOuter: '#312E81',
    irisInner: '#818CF8',
  },
  crimson_hero: {
    highlight: '#FECDD3',
    light: '#FB7185',
    mid: '#E11D48',
    dark: '#BE123C',
    deep: '#881337',
    muzzleLight: '#FFE4E6',
    muzzleDark: '#FECDD3',
    earInner: '#F43F5E',
    irisOuter: '#4C0519',
    irisInner: '#F43F5E',
  },
};

export const KnowzaBearModel: React.FC<KnowzaBearModelProps> = ({
  config,
  size = 64,
  className = '',
  speaking = false,
  reaction = 'normal',
}) => {
  const uid = useId().replace(/:/g, '');
  const pal = FUR_PALETTES[config.furColor] || FUR_PALETTES.bal_sarisi;
  const isCyber =
    config.eyewear === 'neon_visor' ||
    config.headwear === 'cyber_visor' ||
    config.outfit === 'cyber_suit';
  const isClassicWink =
    reaction === 'normal' &&
    config.furColor === 'bal_sarisi' &&
    config.headwear === 'graduate_cap' &&
    config.eyewear === 'none' &&
    !speaking;
  const isAngry = reaction === 'angry';
  const isPleading = reaction === 'pleading';
  const isMelting = reaction === 'melting';
  const isFrozen = reaction === 'frozen';
  const isSleeping = reaction === 'sleeping';
  const isThinking = reaction === 'thinking';
  const isHappy = reaction === 'happy';

  return (
    <svg
      viewBox="10 8 100 100"
      width={size}
      height={size}
      className={`overflow-visible select-none pointer-events-none ${className}`}
    >
      <defs>
        {/* Multi-Stop 3D Fur Radial Shading (Pixar Vinyl/Plush Depth) */}
        <radialGradient id={`${uid}-furGrad`} cx="35%" cy="25%" r="75%">
          <stop offset="0%" stopColor={pal.highlight} />
          <stop offset="28%" stopColor={pal.light} />
          <stop offset="68%" stopColor={pal.mid} />
          <stop offset="92%" stopColor={pal.dark} />
          <stop offset="100%" stopColor={pal.deep} />
        </radialGradient>

        <radialGradient id={`${uid}-earInnerGrad`} cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor={pal.earInner} />
          <stop offset="100%" stopColor={pal.deep} />
        </radialGradient>

        <radialGradient id={`${uid}-muzzleGrad`} cx="46%" cy="28%" r="72%">
          <stop offset="0%" stopColor={pal.muzzleLight} />
          <stop offset="70%" stopColor={pal.muzzleDark} />
          <stop offset="100%" stopColor={pal.light} />
        </radialGradient>

        <radialGradient id={`${uid}-irisGrad`} cx="45%" cy="55%" r="60%">
          <stop offset="0%" stopColor={pal.irisInner} />
          <stop offset="70%" stopColor={pal.irisOuter} />
          <stop offset="100%" stopColor="#090605" />
        </radialGradient>

        <radialGradient id={`${uid}-cheekGlow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FB7185" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#FB7185" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`${uid}-hoodieGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isCyber ? '#1E293B' : '#2E232A'} />
          <stop offset="100%" stopColor="#120E10" />
        </linearGradient>

        <linearGradient id={`${uid}-royalGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#EF4444" />
          <stop offset="55%" stopColor="#B91C1C" />
          <stop offset="100%" stopColor="#450A0A" />
        </linearGradient>

        <linearGradient id={`${uid}-goldGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FEF9C3" />
          <stop offset="40%" stopColor="#FACC15" />
          <stop offset="80%" stopColor="#D97706" />
          <stop offset="100%" stopColor="#78350F" />
        </linearGradient>

        <linearGradient id={`${uid}-visorGrad`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A5F3FC" stopOpacity="0.88" />
          <stop offset="50%" stopColor="#06B6D4" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#0369A1" stopOpacity="0.9" />
        </linearGradient>

        <linearGradient id={`${uid}-domeGlass`} x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.52" />
          <stop offset="45%" stopColor="#BAE6FD" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.32" />
        </linearGradient>

        <filter id={`${uid}-softShadow`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.32" />
        </filter>
      </defs>

      {/* === 1. TORSO & OUTFIT === */}
      <g className="animate-knowza-breathe" style={{ transformOrigin: '60px 96px' }}>
        {config.outfit === 'royal_cape' ? (
          <g filter={`url(#${uid}-softShadow)`}>
            {/* Royal Velvet Cape */}
            <path d="M22 112 C25 82, 40 76, 60 76 C80 76, 95 82, 98 112 Z" fill={`url(#${uid}-royalGrad)`} />
            {/* Plush Ermine White Fur Collar */}
            <path d="M31 82 Q60 97 89 82 Q85 74 60 74 Q35 74 31 82 Z" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
            <circle cx="43" cy="83" r="1.6" fill="#1E293B" />
            <circle cx="53" cy="86" r="1.4" fill="#1E293B" />
            <circle cx="67" cy="86" r="1.4" fill="#1E293B" />
            <circle cx="77" cy="83" r="1.6" fill="#1E293B" />
            {/* Ornate Golden K Medallion Clasp */}
            <circle cx="60" cy="94" r="8" fill={`url(#${uid}-goldGrad)`} stroke="#78350F" strokeWidth="1.2" />
            <text x="60" y="98" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#451A03">
              K
            </text>
          </g>
        ) : config.outfit === 'space_suit' ? (
          <g filter={`url(#${uid}-softShadow)`}>
            <path d="M24 112 C27 83, 41 76, 60 76 C79 76, 93 83, 96 112 Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
            <path d="M35 81 Q60 90 85 81" fill="none" stroke="#F97316" strokeWidth="4.5" strokeLinecap="round" />
            <rect x="49" y="91" width="22" height="12" rx="3.5" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.2" />
            <text x="60" y="99.5" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#38BDF8">
              K-01
            </text>
          </g>
        ) : config.outfit === 'graduate_robe' ? (
          <g filter={`url(#${uid}-softShadow)`}>
            <path d="M24 112 C27 83, 41 76, 60 76 C79 76, 93 83, 96 112 Z" fill="#1E1B4B" />
            {/* Golden Academic Stole */}
            <path d="M44 78 L52 110 L60 110 L51 77 Z" fill={`url(#${uid}-goldGrad)`} />
            <path d="M76 78 L68 110 L60 110 L69 77 Z" fill={`url(#${uid}-goldGrad)`} />
          </g>
        ) : (
          <g filter={`url(#${uid}-softShadow)`}>
            {/* Signature Knowza Dark Hoodie / Cyber Jacket */}
            <path d="M25 112 C28 83, 42 76, 60 76 C78 76, 92 83, 95 112 Z" fill={`url(#${uid}-hoodieGrad)`} />
            <path d="M36 80 Q60 91 84 80" fill="none" stroke={isCyber ? '#22D3EE' : '#4A3B42'} strokeWidth="2.8" strokeLinecap="round" />
            <path d="M50 84 L48 97" stroke={isCyber ? '#22D3EE' : '#FACC15'} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M70 84 L72 97" stroke={isCyber ? '#22D3EE' : '#FACC15'} strokeWidth="2.2" strokeLinecap="round" />
            {isCyber && (
              <>
                <path d="M34 93 L44 100 L44 110" fill="none" stroke="#22D3EE" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M86 93 L76 100 L76 110" fill="none" stroke="#22D3EE" strokeWidth="1.8" strokeLinecap="round" />
              </>
            )}
            <text
              x="60"
              y="104"
              textAnchor="middle"
              fontSize="15"
              fontWeight="900"
              fill={isCyber ? '#22D3EE' : `url(#${uid}-goldGrad)`}
            >
              K
            </text>
          </g>
        )}

        {/* Left Thumbs-Up / Waving 3D Paw */}
        <g className="animate-wiggle" style={{ transformOrigin: '24px 90px' }}>
          <ellipse cx="23" cy="91" rx="9.5" ry="8.5" fill={`url(#${uid}-furGrad)`} filter={`url(#${uid}-softShadow)`} />
          <ellipse cx="21" cy="83" rx="3.8" ry="5.5" fill={`url(#${uid}-furGrad)`} transform="rotate(-14 21 83)" />
        </g>

        {/* Right Paw + Held Item */}
        <g>
          {config.heldItem === 'book' && (
            <g transform="translate(76, 82) rotate(8)" filter={`url(#${uid}-softShadow)`}>
              <rect x="0" y="0" width="19" height="23" rx="3.5" fill="#6D28D9" stroke="#C4B5FD" strokeWidth="1.2" />
              <rect x="2" y="2" width="3.5" height="19" rx="1" fill="#4C1D95" />
              <text x="11.5" y="15" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#FDE047">
                K
              </text>
            </g>
          )}
          {(config.heldItem === 'trophy' || config.heldItem === 'wand') && (
            <g transform="translate(86, 66)" filter={`url(#${uid}-softShadow)`}>
              <rect x="4" y="8" width="4" height="36" rx="2" fill={`url(#${uid}-goldGrad)`} />
              <circle cx="6" cy="6" r="6.5" fill={config.heldItem === 'wand' ? '#38BDF8' : `url(#${uid}-goldGrad)`} />
              <circle cx="6" cy="6" r="3.2" fill={config.heldItem === 'wand' ? '#E0F2FE' : '#EF4444'} />
            </g>
          )}
          {config.heldItem === 'diploma' && (
            <g transform="translate(77, 86) rotate(-18)" filter={`url(#${uid}-softShadow)`}>
              <rect x="0" y="0" width="20" height="7.5" rx="3.5" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.2" />
              <rect x="8" y="-1" width="4.5" height="9.5" rx="1" fill="#EF4444" />
            </g>
          )}
          {config.heldItem === 'torch' && (
            <g transform="translate(85, 70)" filter={`url(#${uid}-softShadow)`}>
              <rect x="4" y="14" width="4.2" height="23" rx="2" fill="#475569" />
              <path d="M6 1 Q13 9 6 16 Q-1 9 6 1 Z" fill="#F97316" />
              <path d="M6 5 Q9.5 10 6 14.5 Q2.5 10 6 5 Z" fill="#FEF08A" />
            </g>
          )}
          <ellipse cx="91" cy="94" rx="8.5" ry="7.5" fill={`url(#${uid}-furGrad)`} filter={`url(#${uid}-softShadow)`} />
        </g>
      </g>

      {/* === 2. PLUSH 3D CHIBI HEAD, EARS & EXPRESSIVE FACE === */}
      <g className="animate-knowza-breathe" style={{ transformOrigin: '60px 54px' }}>
        {/* Left & Right Round 3D Ears */}
        <g className="animate-wiggle" style={{ transformOrigin: '28px 31px' }}>
          <circle cx="27" cy="31" r="14.5" fill={`url(#${uid}-furGrad)`} filter={`url(#${uid}-softShadow)`} />
          <circle cx="27" cy="31.5" r="8.2" fill={`url(#${uid}-earInnerGrad)`} opacity="0.92" />
        </g>
        <g className="animate-wiggle" style={{ transformOrigin: '92px 31px' }}>
          <circle cx="93" cy="31" r="14.5" fill={`url(#${uid}-furGrad)`} filter={`url(#${uid}-softShadow)`} />
          <circle cx="93" cy="31.5" r="8.2" fill={`url(#${uid}-earInnerGrad)`} opacity="0.92" />
        </g>

        {/* Sculpted Chubby Cheek & Head Silhouette (Pixar 3D Bear Shape) */}
        <path
          d="M60 21 C82 21, 96 35, 97 54 C98 71, 83 84, 60 84 C37 84, 22 71, 23 54 C24 35, 38 21, 60 21 Z"
          fill={`url(#${uid}-furGrad)`}
          filter={`url(#${uid}-softShadow)`}
        />

        {/* Soft 3D Forehead Specular Highlight */}
        <ellipse cx="52" cy="31" rx="18" ry="6.5" fill="#FFFFFF" opacity="0.22" />

        {/* Warm Rosy Cheeks (Redder when Angry!) */}
        <ellipse
          cx="33"
          cy="61"
          rx={isAngry ? 9 : 7.5}
          ry={isAngry ? 5.8 : 4.8}
          fill={isAngry ? '#EF4444' : `url(#${uid}-cheekGlow)`}
          opacity={isAngry ? 0.55 : 1}
        />
        <ellipse
          cx="87"
          cy="61"
          rx={isAngry ? 9 : 7.5}
          ry={isAngry ? 5.8 : 4.8}
          fill={isAngry ? '#EF4444' : `url(#${uid}-cheekGlow)`}
          opacity={isAngry ? 0.55 : 1}
        />

        {/* Expressive Eyebrows (V-shape when angry, raised/sad when pleading, puzzled when thinking) */}
        {isAngry ? (
          <>
            <path d="M34 36 L51 43" fill="none" stroke="#3E1F0D" strokeWidth="4" strokeLinecap="round" />
            <path d="M86 36 L69 43" fill="none" stroke="#3E1F0D" strokeWidth="4" strokeLinecap="round" />
          </>
        ) : isPleading ? (
          <>
            <path d="M34 41 Q42 37 49 34" fill="none" stroke="#3E1F0D" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M86 41 Q78 37 71 34" fill="none" stroke="#3E1F0D" strokeWidth="3.2" strokeLinecap="round" />
          </>
        ) : isThinking ? (
          <>
            <path d="M35 35 Q43 31 50 35" fill="none" stroke="#3E1F0D" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M70 40 Q77 38 85 40" fill="none" stroke="#3E1F0D" strokeWidth="3.4" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M35 39 Q43 34.5 50 38.5" fill="none" stroke="#3E1F0D" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M70 38.5 Q77 34.5 85 39" fill="none" stroke="#3E1F0D" strokeWidth="3.4" strokeLinecap="round" />
          </>
        )}

        {/* Eyes by Duolingo-style Reaction */}
        {isSleeping ? (
          <>
            <path d="M36 51 Q44 57 52 51" fill="none" stroke="#2D1606" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M68 51 Q76 57 84 51" fill="none" stroke="#2D1606" strokeWidth="3.6" strokeLinecap="round" />
            <text x="86" y="34" fontSize="10" fontWeight="900" fill="#A5B4FC">Z</text>
            <text x="94" y="25" fontSize="13" fontWeight="900" fill="#818CF8">z</text>
          </>
        ) : isHappy ? (
          <>
            <path d="M36 51 Q44 41 52 51" fill="none" stroke="#2D1606" strokeWidth="4.2" strokeLinecap="round" />
            <path d="M68 51 Q76 41 84 51" fill="none" stroke="#2D1606" strokeWidth="4.2" strokeLinecap="round" />
          </>
        ) : (
          <>
            {/* Left Eye */}
            <g className="animate-eye-blink" style={{ transformOrigin: '44px 50px' }}>
              <ellipse cx="44" cy="50.5" rx={isPleading ? 10.5 : 9.5} ry={isPleading ? 11 : 10} fill="#FFFFFF" />
              <circle cx={isAngry ? 47 : 45} cy="50.5" r={isPleading ? 8.6 : 7.8} fill={`url(#${uid}-irisGrad)`} />
              <circle cx={isAngry ? 47 : 45} cy="50.5" r={isPleading ? 5.6 : 4.8} fill="#120B07" />
              <circle cx="47.5" cy="47.2" r={isPleading ? 3.2 : 2.6} fill="#FFFFFF" />
              <circle cx="42.2" cy="53.5" r={isPleading ? 1.8 : 1.2} fill="#FFFFFF" opacity="0.9" />
              {isAngry && <path d="M33 43 L54 47 L54 39 L33 39 Z" fill={pal.mid} />}
              {isPleading && <ellipse cx="38" cy="60" rx="2.2" ry="3.2" fill="#38BDF8" opacity="0.9" />}
            </g>

            {/* Right Eye */}
            {isClassicWink ? (
              <path
                d="M68 51 Q76 41 84 51"
                fill="none"
                stroke="#2D1606"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            ) : (
              <g className="animate-eye-blink" style={{ transformOrigin: '76px 50px' }}>
                <ellipse cx="76" cy="50.5" rx={isPleading ? 10.5 : 9.5} ry={isPleading ? 11 : 10} fill="#FFFFFF" />
                <circle cx={isAngry ? 79 : 75} cy="50.5" r={isPleading ? 8.6 : 7.8} fill={`url(#${uid}-irisGrad)`} />
                <circle cx={isAngry ? 79 : 75} cy="50.5" r={isPleading ? 5.6 : 4.8} fill="#120B07" />
                <circle cx="77.5" cy="47.2" r={isPleading ? 3.2 : 2.6} fill="#FFFFFF" />
                <circle cx="72.2" cy="53.5" r={isPleading ? 1.8 : 1.2} fill="#FFFFFF" opacity="0.9" />
                {isAngry && <path d="M66 47 L87 43 L87 39 L66 39 Z" fill={pal.mid} />}
                {isPleading && <ellipse cx="82" cy="60" rx="2.2" ry="3.2" fill="#38BDF8" opacity="0.9" />}
              </g>
            )}
          </>
        )}

        {/* Plush Cream 3D Muzzle */}
        <ellipse cx="60" cy="62" rx="15" ry="11.5" fill={`url(#${uid}-muzzleGrad)`} />

        {/* Glossy 3D Nose */}
        <ellipse cx="60" cy="56.8" rx="5.2" ry="3.6" fill="#271206" />
        <ellipse cx="58.4" cy="55.6" rx="1.8" ry="0.95" fill="#FFFFFF" opacity="0.72" />

        {/* Mouth by Reaction */}
        {speaking ? (
          <g className="animate-knowza-talk" style={{ transformOrigin: '60px 65px' }}>
            <ellipse cx="60" cy="65.5" rx="5.5" ry="4.5" fill="#450A0A" stroke="#271206" strokeWidth="1.6" />
            <ellipse cx="60" cy="67.2" rx="3.5" ry="2.2" fill="#FB7185" />
          </g>
        ) : isAngry ? (
          <path d="M53 66 Q60 61 67 66" fill="none" stroke="#271206" strokeWidth="2.8" strokeLinecap="round" />
        ) : isPleading || isMelting ? (
          <path d="M54 67 Q57 63 60 66 Q63 63 66 67" fill="none" stroke="#271206" strokeWidth="2.4" strokeLinecap="round" />
        ) : isThinking ? (
          <path d="M55 65 L65 63.5" fill="none" stroke="#271206" strokeWidth="2.4" strokeLinecap="round" />
        ) : isSleeping ? (
          <circle cx="60" cy="65" r="2.6" fill="#450A0A" />
        ) : (
          <g>
            <path
              d="M52.5 61.5 Q60 66 67.5 61.5 Q65.5 70.5 60 70.5 Q54.5 70.5 52.5 61.5 Z"
              fill="#451A03"
              stroke="#271206"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M55.5 66.5 Q60 64 64.5 66.5 Q63 70 60 70 Q57 70 55.5 66.5 Z" fill="#FB7185" />
          </g>
        )}

        {/* Melting Sweat & Dripping Effects */}
        {isMelting && (
          <g>
            <path d="M89 39 Q94 47 89 51 Q84 47 89 39 Z" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1" />
            <path d="M35 80 Q38 92 42 82 Q45 94 49 82" fill="none" stroke={pal.light} strokeWidth="3.5" strokeLinecap="round" opacity="0.85" />
          </g>
        )}

        {/* Frozen Streak-Freeze Ice Overlay */}
        {isFrozen && (
          <g opacity="0.72">
            <rect x="20" y="18" width="80" height="72" rx="22" fill="#BAE6FD" fillOpacity="0.32" stroke="#7DD3FC" strokeWidth="2.5" />
            <path d="M30 28 L42 40 M36 26 L36 42 M28 34 L44 34" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
            <path d="M84 62 L92 70 M88 60 L88 72 M82 66 L94 66" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        )}

        {/* === 3. EYEWEAR LAYER === */}
        {config.eyewear === 'neon_visor' && (
          <g filter={`url(#${uid}-softShadow)`}>
            <path
              d="M28 43 L54 43 L60 47.5 L66 43 L92 43 L89.5 57.5 L64.5 57.5 L60 54 L55.5 57.5 L30.5 57.5 Z"
              fill={`url(#${uid}-visorGrad)`}
              stroke="#67E8F9"
              strokeWidth="2"
            />
            <line x1="33" y1="48" x2="51" y2="48" stroke="#E0F2FE" strokeWidth="1.4" opacity="0.9" />
            <line x1="69" y1="48" x2="87" y2="48" stroke="#E0F2FE" strokeWidth="1.4" opacity="0.9" />
            <circle cx="44" cy="50.5" r="3.5" fill="none" stroke="#A5F3FC" strokeWidth="1" opacity="0.8" />
            <circle cx="76" cy="50.5" r="3.5" fill="none" stroke="#A5F3FC" strokeWidth="1" opacity="0.8" />
          </g>
        )}

        {config.eyewear === 'professor' && (
          <g filter={`url(#${uid}-softShadow)`}>
            <circle cx="44" cy="50.5" r="10.8" fill="#FFFFFF" fillOpacity="0.15" stroke={`url(#${uid}-goldGrad)`} strokeWidth="2.5" />
            <circle cx="76" cy="50.5" r="10.8" fill="#FFFFFF" fillOpacity="0.15" stroke={`url(#${uid}-goldGrad)`} strokeWidth="2.5" />
            <path d="M54.8 50 Q60 46.5 65.2 50" fill="none" stroke={`url(#${uid}-goldGrad)`} strokeWidth="2.4" />
          </g>
        )}

        {config.eyewear === 'star_glasses' && (
          <g filter={`url(#${uid}-softShadow)`}>
            <polygon
              points="44,38 47.5,45 55,46 49.5,51.5 51,59 44,55.5 37,59 38.5,51.5 33,46 40.5,45"
              fill="#EC4899"
              fillOpacity="0.78"
              stroke="#FEF08A"
              strokeWidth="1.8"
            />
            <polygon
              points="76,38 79.5,45 87,46 81.5,51.5 83,59 76,55.5 69,59 70.5,51.5 65,46 72.5,45"
              fill="#EC4899"
              fillOpacity="0.78"
              stroke="#FEF08A"
              strokeWidth="1.8"
            />
            <line x1="53" y1="48" x2="67" y2="48" stroke="#FEF08A" strokeWidth="2.4" />
          </g>
        )}

        {/* === 4. HEADWEAR LAYER === */}
        {config.headwear === 'graduate_cap' && (
          <g transform="translate(0, -3) rotate(-6 60 24)" filter={`url(#${uid}-softShadow)`}>
            {/* 3D Mortarboard Skull Cap */}
            <path d="M40 24 L40 32 Q60 38 80 32 L80 24 Z" fill="#1E1821" stroke="#3B2F40" strokeWidth="1" />
            {/* 3D Mortarboard Diamond Top */}
            <polygon points="60,8 98,20 60,31 22,20" fill="#2A222E" stroke="#4A3B52" strokeWidth="1.4" />
            <polygon points="60,10 93,20 60,28 27,20" fill="#1E1821" />
            {/* Center Button & Hanging Golden Tassel */}
            <circle cx="60" cy="19.5" r="2.6" fill={`url(#${uid}-goldGrad)`} />
            <path d="M60 19.5 L87 25 L88 40" fill="none" stroke="#FACC15" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="88" cy="40" r="3" fill="#F59E0B" />
          </g>
        )}

        {config.headwear === 'royal_crown' && (
          <g transform="translate(0, -5)" filter={`url(#${uid}-softShadow)`}>
            {/* 3D Imperial Golden Crown Base */}
            <path
              d="M37 30 L34 12 L48 21 L60 7 L72 21 L86 12 L83 30 Z"
              fill={`url(#${uid}-goldGrad)`}
              stroke="#78350F"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <rect x="37" y="26" width="46" height="5" rx="2.5" fill={`url(#${uid}-goldGrad)`} stroke="#78350F" strokeWidth="1.2" />
            {/* Crown Jewels & Pearls */}
            <polygon points="60,14 64,20 60,25 56,20" fill="#EF4444" stroke="#FCA5A5" strokeWidth="0.8" />
            <circle cx="46" cy="22" r="2.4" fill="#10B981" />
            <circle cx="74" cy="22" r="2.4" fill="#3B82F6" />
            <circle cx="34" cy="11" r="2" fill="#FEF9C3" />
            <circle cx="60" cy="6" r="2.4" fill="#FEF9C3" />
            <circle cx="86" cy="11" r="2" fill="#FEF9C3" />
          </g>
        )}

        {config.headwear === 'party_hat' && (
          <g transform="translate(0, -4) rotate(7 60 24)" filter={`url(#${uid}-softShadow)`}>
            <polygon points="60,4 43,29 77,29" fill="#EC4899" stroke="#F472B6" strokeWidth="1.4" />
            <line x1="51" y1="16" x2="71" y2="21" stroke="#FDE047" strokeWidth="3" strokeLinecap="round" />
            <line x1="47" y1="23" x2="74" y2="27" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" />
            <circle cx="60" cy="4" r="4.8" fill="#FEF08A" />
          </g>
        )}

        {config.headwear === 'wizard_hat' && (
          <g transform="translate(0, -4) rotate(-6 60 25)" filter={`url(#${uid}-softShadow)`}>
            <ellipse cx="60" cy="29" rx="29" ry="6" fill="#312E81" stroke="#818CF8" strokeWidth="1.4" />
            <path d="M40 28 L58 3 L80 28 Z" fill="#4338CA" stroke="#A5B4FC" strokeWidth="1.2" />
            <path d="M42 25 Q60 29 78 25" fill="none" stroke="#FDE047" strokeWidth="2.8" />
            <path d="M59 12 A4 4 0 1 0 59 20 A3 3 0 1 1 59 12 Z" fill="#FEF08A" />
          </g>
        )}

        {config.headwear === 'cyber_visor' && (
          <g filter={`url(#${uid}-softShadow)`}>
            <path d="M23 46 C23 15, 97 15, 97 46" fill="none" stroke="#1E293B" strokeWidth="6.5" strokeLinecap="round" />
            <path d="M26 43 C26 18, 94 18, 94 43" fill="none" stroke="#22D3EE" strokeWidth="2.2" strokeLinecap="round" />
            <rect x="16" y="39" width="10" height="21" rx="5" fill="#0F172A" stroke="#22D3EE" strokeWidth="2" />
            <rect x="94" y="39" width="10" height="21" rx="5" fill="#0F172A" stroke="#22D3EE" strokeWidth="2" />
          </g>
        )}

        {config.headwear === 'astronaut_helmet' && (
          <g>
            <circle cx="60" cy="52" r="43" fill={`url(#${uid}-domeGlass)`} stroke="#E2E8F0" strokeWidth="3" />
            <path d="M31 30 A30 30 0 0 1 56 16" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity="0.72" />
          </g>
        )}
      </g>
    </svg>
  );
};

export default KnowzaBearModel;
