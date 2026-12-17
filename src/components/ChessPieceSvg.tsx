import React, { useId } from 'react';
import { PieceSymbol } from 'chess.js';
import { ChessPieceSetId } from '../types';

interface ChessPieceSvgProps {
  type: PieceSymbol;
  color: 'w' | 'b';
  pieceSet?: ChessPieceSetId;
  className?: string;
}

interface SetStyle {
  wFill1: string;
  wFill2: string;
  wStroke: string;
  wAccent: string;
  bFill1: string;
  bFill2: string;
  bStroke: string;
  bAccent: string;
}

const SET_PALETTES: Record<ChessPieceSetId, SetStyle> = {
  classic_staunton: {
    wFill1: '#FFFFFF',
    wFill2: '#E2D6BF',
    wStroke: '#1E293B',
    wAccent: '#B45309',
    bFill1: '#334155',
    bFill2: '#0F172A',
    bStroke: '#020617',
    bAccent: '#94A3B8',
  },
  royal_crystal: {
    wFill1: '#FEF9C3',
    wFill2: '#F59E0B',
    wStroke: '#78350F',
    wAccent: '#DC2626',
    bFill1: '#1E1B4B',
    bFill2: '#090D16',
    bStroke: '#FACC15',
    bAccent: '#FDE047',
  },
  neon_cyber: {
    wFill1: '#E0F2FE',
    wFill2: '#22D3EE',
    wStroke: '#0F172A',
    wAccent: '#0284C7',
    bFill1: '#581C87',
    bFill2: '#1E1B4B',
    bStroke: '#F472B6',
    bAccent: '#38BDF8',
  },
  knowza_bear: {
    wFill1: '#FFFBEB',
    wFill2: '#FBBF24',
    wStroke: '#7C2D12',
    wAccent: '#EA580C',
    bFill1: '#292524',
    bFill2: '#1C1917',
    bStroke: '#FBBF24',
    bAccent: '#F59E0B',
  },
};

export const ChessPieceSvg: React.FC<ChessPieceSvgProps> = ({
  type,
  color,
  pieceSet = 'classic_staunton',
  className = 'w-[84%] h-[84%]',
}) => {
  const uid = useId().replace(/:/g, '');
  const pal = SET_PALETTES[pieceSet] || SET_PALETTES.classic_staunton;
  const fillId = `${uid}-f`;
  const c1 = color === 'w' ? pal.wFill1 : pal.bFill1;
  const c2 = color === 'w' ? pal.wFill2 : pal.bFill2;
  const stroke = color === 'w' ? pal.wStroke : pal.bStroke;
  const accent = color === 'w' ? pal.wAccent : pal.bAccent;
  const detailStroke = color === 'w' ? stroke : accent;

  return (
    <svg
      viewBox="0 0 45 45"
      className={`select-none pointer-events-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.42)] ${className}`}
    >
      <defs>
        <linearGradient id={fillId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
      </defs>

      {type === 'p' && (
        <g stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38-1.95 1.12-3.28 3.21-3.28 5.62 0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
            fill={`url(#${fillId})`}
          />
          <rect x="9.5" y="37" width="26" height="3.2" rx="1.4" fill={accent} stroke={stroke} strokeWidth="1.4" />
        </g>
      )}

      {type === 'r' && (
        <g stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"
            fill={`url(#${fillId})`}
          />
          <path d="M34 14l-3 3H14l-3-3" fill={`url(#${fillId})`} />
          <path d="M31 17v12.5H14V17" fill={`url(#${fillId})`} />
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" fill={accent} />
          <path d="M11 14h23" stroke={detailStroke} strokeWidth="1.4" fill="none" />
          <rect x="17" y="20" width="11" height="2.2" rx="1" fill={accent} stroke="none" opacity="0.7" />
        </g>
      )}

      {type === 'n' && (
        <g stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"
            fill={`url(#${fillId})`}
          />
          <path
            d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"
            fill={`url(#${fillId})`}
          />
          <circle cx="15" cy="15.5" r="1.15" fill={detailStroke} stroke="none" />
          <path d="M9.5 25.5a0.5 0.5 0 1 1-1 0" stroke={detailStroke} />
          <rect x="12" y="36.5" width="27" height="3" rx="1.4" fill={accent} stroke={stroke} strokeWidth="1.4" />
        </g>
      )}

      {type === 'b' && (
        <g stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"
            fill={accent}
          />
          <path
            d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"
            fill={`url(#${fillId})`}
          />
          <circle cx="22.5" cy="8" r="2.5" fill={accent} />
          <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke={detailStroke} strokeWidth="1.5" fill="none" />
        </g>
      )}

      {type === 'q' && (
        <g stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="6" cy="12" r="2.4" fill={accent} />
          <circle cx="14" cy="9" r="2.4" fill={accent} />
          <circle cx="22.5" cy="7.5" r="2.6" fill={accent} />
          <circle cx="31" cy="9" r="2.4" fill={accent} />
          <circle cx="39" cy="12" r="2.4" fill={accent} />
          <path
            d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"
            fill={`url(#${fillId})`}
          />
          <path
            d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"
            fill={`url(#${fillId})`}
          />
          <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" stroke={detailStroke} strokeWidth="1.4" fill="none" />
        </g>
      )}

      {type === 'k' && (
        <g stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22.5 11.63V6M20 8h5" stroke={detailStroke} strokeWidth="2.1" fill="none" />
          <path
            d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"
            fill={`url(#${fillId})`}
          />
          <path
            d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"
            fill={`url(#${fillId})`}
          />
          <path
            d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"
            stroke={detailStroke}
            strokeWidth="1.4"
            fill="none"
          />
          {pieceSet === 'knowza_bear' && (
            <circle cx="22.5" cy="21" r="2.1" fill={accent} stroke="none" />
          )}
        </g>
      )}
    </svg>
  );
};
