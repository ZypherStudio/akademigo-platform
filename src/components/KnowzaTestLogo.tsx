import React, { useId } from 'react';

export type TestLogoVariant =
  | 'quiz'
  | 'yks'
  | 'lgs'
  | 'kpss'
  | 'ehliyet'
  | 'coding'
  | 'satranc'
  | 'english'
  | 'duel'
  | 'reels'
  | 'exams'
  | 'kahoot'
  | 'aicoach'
  | 'widget';

interface KnowzaTestLogoProps {
  variant?: TestLogoVariant | string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: 36,
  md: 48,
  lg: 60,
  xl: 76,
};

function normalizeVariant(raw?: string): TestLogoVariant {
  const v = (raw || 'quiz').toLowerCase();
  if (v.includes('duel') || v.includes('düello')) return 'duel';
  if (v.includes('reel') || v.includes('kaydır') || v.includes('akis')) return 'reels';
  if (v.includes('exam') || v.includes('deneme')) return 'exams';
  if (v.includes('kahoot') || v.includes('arena')) return 'kahoot';
  if (v.includes('ai') || v.includes('koç') || v.includes('coach')) return 'aicoach';
  if (v.includes('widget')) return 'widget';
  if (v.includes('satranc') || v.includes('satranç') || v.includes('chess')) return 'satranc';
  if (v.includes('ehliyet') || v.includes('drive') || v.includes('trafik')) return 'ehliyet';
  if (v.includes('kod') || v.includes('code') || v.includes('python') || v.includes('js')) return 'coding';
  if (v.includes('eng') || v.includes('dil') || v.includes('ydt') || v.includes('ielts')) return 'english';
  if (v.includes('lgs')) return 'lgs';
  if (v.includes('kpss')) return 'kpss';
  if (v.includes('yks') || v.includes('tyt') || v.includes('ayt')) return 'yks';
  return 'quiz';
}

const PALETTES: Record<
  TestLogoVariant,
  {
    bg1: string;
    bg2: string;
    ring: string;
    accent: string;
    badge: string;
  }
> = {
  quiz: { bg1: '#FFB800', bg2: '#EA580C', ring: '#FEF08A', accent: '#FFFBEB', badge: 'TEST' },
  yks: { bg1: '#F59E0B', bg2: '#B45309', ring: '#FDE047', accent: '#FEF3C7', badge: 'YKS' },
  lgs: { bg1: '#3B82F6', bg2: '#1D4ED8', ring: '#93C5FD', accent: '#EFF6FF', badge: 'LGS' },
  kpss: { bg1: '#10B981', bg2: '#047857', ring: '#6EE7B7', accent: '#ECFDF5', badge: 'KPSS' },
  ehliyet: { bg1: '#EF4444', bg2: '#B91C1C', ring: '#FCA5A5', accent: '#FEF2F2', badge: 'SRC' },
  coding: { bg1: '#8B5CF6', bg2: '#4C1D95', ring: '#C4B5FD', accent: '#F5F3FF', badge: 'DEV' },
  satranc: { bg1: '#334155', bg2: '#0F172A', ring: '#FBBF24', accent: '#FFFBEB', badge: '♟️ GM' },
  english: { bg1: '#06B6D4', bg2: '#0E7490', ring: '#67E8F9', accent: '#ECFEFF', badge: 'DİL' },
  duel: { bg1: '#F43F5E', bg2: '#9F1239', ring: '#FDA4AF', accent: '#FFF1F2', badge: '1v1' },
  reels: { bg1: '#F97316', bg2: '#C2410C', ring: '#FDBA74', accent: '#FFF7ED', badge: 'AKIŞ' },
  exams: { bg1: '#059669', bg2: '#065F46', ring: '#6EE7B7', accent: '#ECFDF5', badge: 'ÖSYM' },
  kahoot: { bg1: '#7C3AED', bg2: '#3730A3', ring: '#C4B5FD', accent: '#EEF2FF', badge: 'LİG' },
  aicoach: { bg1: '#6366F1', bg2: '#312E81', ring: '#FDE047', accent: '#EEF2FF', badge: 'AI' },
  widget: { bg1: '#F59E0B', bg2: '#D97706', ring: '#FEF08A', accent: '#FFFBEB', badge: 'CANLI' },
};

export const KnowzaTestLogo: React.FC<KnowzaTestLogoProps> = ({
  variant = 'quiz',
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const v = normalizeVariant(variant);
  const pal = PALETTES[v];
  const px = SIZE_MAP[size];

  return (
    <div
      className={`relative inline-flex items-center justify-center flex-shrink-0 select-none ${className}`}
      style={{ width: px, height: px }}
    >
      <svg
        viewBox="0 0 64 64"
        width={px}
        height={px}
        className="overflow-visible drop-shadow-[0_4px_10px_rgba(0,0,0,0.22)]"
      >
        <defs>
          <linearGradient id={`${uid}-bg`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={pal.bg1} />
            <stop offset="100%" stopColor={pal.bg2} />
          </linearGradient>
          <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="50%" stopColor="#FACC15" />
            <stop offset="100%" stopColor="#CA8A04" />
          </linearGradient>
          <linearGradient id={`${uid}-shine`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* 1. 3D Hexagonal / Squircle Crest Base */}
        <rect
          x="4"
          y="4"
          width="56"
          height="56"
          rx="18"
          fill={`url(#${uid}-bg)`}
          stroke={pal.ring}
          strokeWidth="2.5"
        />

        {/* Top Glossy Specular Highlight */}
        <path
          d="M10 16 C10 10, 14 7, 22 7 L42 7 C50 7, 54 10, 54 16 L54 24 C38 20, 26 20, 10 24 Z"
          fill={`url(#${uid}-shine)`}
        />

        {/* Inner Engraved Shield Ring */}
        <rect
          x="9"
          y="9"
          width="46"
          height="46"
          rx="14"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.22"
          strokeWidth="1.2"
        />

        {/* 2. Mode-Specific 3D Emblem */}
        {v === 'duel' ? (
          <g>
            {/* Crossed 3D Swords + Lightning Crest */}
            <path d="M18 44 L44 18" stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" />
            <path d="M16 38 L24 46" stroke={`url(#${uid}-gold)`} strokeWidth="3.2" strokeLinecap="round" />
            <path d="M46 44 L20 18" stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" />
            <path d="M40 46 L48 38" stroke={`url(#${uid}-gold)`} strokeWidth="3.2" strokeLinecap="round" />
            <polygon
              points="34,15 26,31 33,31 29,47 41,29 34,29"
              fill={`url(#${uid}-gold)`}
              stroke="#78350F"
              strokeWidth="1"
            />
          </g>
        ) : v === 'reels' ? (
          <g>
            {/* Stacked Swipe Cards + Lightning Flame */}
            <rect
              x="21"
              y="14"
              width="24"
              height="30"
              rx="6"
              transform="rotate(10 33 29)"
              fill="#FFFFFF"
              fillOpacity="0.3"
            />
            <rect
              x="17"
              y="16"
              width="26"
              height="32"
              rx="6"
              transform="rotate(-5 30 32)"
              fill="#FFFFFF"
              stroke={`url(#${uid}-gold)`}
              strokeWidth="1.5"
            />
            <polygon
              points="32,20 24,33 31,33 28,44 39,30 32,30"
              fill="#EA580C"
            />
          </g>
        ) : v === 'exams' ? (
          <g>
            {/* Target Bullseye + Golden Check Seal */}
            <circle cx="32" cy="31" r="15" fill="none" stroke="#FFFFFF" strokeWidth="3" />
            <circle cx="32" cy="31" r="9.5" fill="none" stroke={`url(#${uid}-gold)`} strokeWidth="3" />
            <circle cx="32" cy="31" r="4.5" fill="#FFFFFF" />
            <path
              d="M39 20 L48 11 M43 11 L48 11 L48 16"
              fill="none"
              stroke={`url(#${uid}-gold)`}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ) : v === 'kahoot' ? (
          <g>
            {/* 4-Arena Game Geometry + Crown */}
            <rect x="16" y="16" width="13" height="13" rx="3.5" fill="#F43F5E" />
            <rect x="35" y="16" width="13" height="13" rx="3.5" fill="#38BDF8" />
            <rect x="16" y="33" width="13" height="13" rx="3.5" fill="#FACC15" />
            <rect x="35" y="33" width="13" height="13" rx="3.5" fill="#22C55E" />
            <circle cx="32" cy="31" r="7.5" fill="#1E1B4B" stroke={`url(#${uid}-gold)`} strokeWidth="2" />
            <text x="32" y="34.5" textAnchor="middle" fontSize="10" fontWeight="900" fill="#FDE047">
              K
            </text>
          </g>
        ) : v === 'coding' ? (
          <g>
            {/* 3D Code Brackets < K / > */}
            <path
              d="M23 23 L15 31 L23 39"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M41 23 L49 31 L41 39"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text x="32" y="36" textAnchor="middle" fontSize="16" fontWeight="900" fill={`url(#${uid}-gold)`}>
              K
            </text>
          </g>
        ) : v === 'ehliyet' ? (
          <g>
            {/* 3D Steering Wheel + K Emblem */}
            <circle cx="32" cy="30" r="14.5" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
            <circle cx="32" cy="30" r="5" fill={`url(#${uid}-gold)`} />
            <line x1="32" y1="35" x2="32" y2="44" stroke="#FFFFFF" strokeWidth="3" />
            <line x1="18" y1="28" x2="27" y2="30" stroke="#FFFFFF" strokeWidth="3" />
            <line x1="46" y1="28" x2="37" y2="30" stroke="#FFFFFF" strokeWidth="3" />
          </g>
        ) : (
          <g>
            {/* Signature Knowza Test Shield: 3D Graduation Cap + Golden 'K' + Lightning Spark */}
            <path
              d="M20 27 L32 33 L44 27 L44 37 C44 43, 32 47, 32 47 C32 47, 20 43, 20 37 Z"
              fill="#1E1B4B"
              stroke={`url(#${uid}-gold)`}
              strokeWidth="2"
            />
            {/* Graduation Cap Top */}
            <polygon
              points="32,12 50,20 32,28 14,20"
              fill="#0F172A"
              stroke={`url(#${uid}-gold)`}
              strokeWidth="1.6"
            />
            {/* Tassel */}
            <path d="M46 21.5 L46 31" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="46" cy="32" r="2" fill="#F59E0B" />
            {/* Center Golden 'K' */}
            <text
              x="32"
              y="42"
              textAnchor="middle"
              fontSize="14.5"
              fontWeight="900"
              fill={`url(#${uid}-gold)`}
            >
              K
            </text>
          </g>
        )}

        {/* Top-Right Sparkle Star (Matching App Icon Signature!) */}
        <path
          d="M50 10 L51.8 14.2 L56 16 L51.8 17.8 L50 22 L48.2 17.8 L44 16 L48.2 14.2 Z"
          fill="#FFFFFF"
        />

        {/* Bottom Pill Tag */}
        <rect
          x="14"
          y="48"
          width="36"
          height="12"
          rx="6"
          fill="#0F172A"
          stroke={`url(#${uid}-gold)`}
          strokeWidth="1.4"
        />
        <text
          x="32"
          y="56.5"
          textAnchor="middle"
          fontSize="7.8"
          fontWeight="900"
          fill="#FDE047"
          letterSpacing="0.6"
        >
          {pal.badge}
        </text>
      </svg>
    </div>
  );
};

export default KnowzaTestLogo;
