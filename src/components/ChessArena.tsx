import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, PieceSymbol, Square } from 'chess.js';
import { useGame } from '../context/GameContext';
import { ChessBoardThemeId, ChessPieceSetId } from '../types';
import { ChessPieceSvg } from './ChessPieceSvg';
import { CHESS_PUZZLES } from '../data/chessPuzzles';
import { COURSES } from '../data/coursesData';
import {
  ChessDifficulty,
  evaluatePositionCp,
  getLocalChessCoachSuggestion,
  pickBestChessMove,
} from '../utils/chessAiEngine';
import { askGeminiCoach } from '../utils/geminiService';
import {
  cancelFirestoreChessRoom,
  createFirestoreChessRoom,
  findOrCreatePublicFirestoreChessMatch,
  joinFirestoreChessRoom,
  LiveChessRoom,
  pushFirestoreChessMove,
  subscribeFirestoreChessRoom,
} from '../utils/firebaseClient';
import { getDisplayIdentity } from '../utils/accountStorage';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import {
  Bot,
  BookOpen,
  CheckCircle2,
  Copy,
  Crown,
  Flag,
  Globe,
  Handshake,
  Lightbulb,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  Users,
} from 'lucide-react';
import { KnowzaTab } from './KnowzaBottomNav';

type ChessSubMode = 'ai_match' | 'training' | 'online';

const PIECE_UNICODE: Record<'w' | 'b', Record<PieceSymbol, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const BOARD_THEMES: Record<
  ChessBoardThemeId,
  { nameTr: string; light: string; dark: string; border: string; badge: string; premium?: boolean; ultra?: boolean }
> = {
  classic_wood: {
    nameTr: 'Klasik Ahşap',
    light: 'bg-[#F0D9B5]',
    dark: 'bg-[#B58863]',
    border: 'border-[#7C5230]',
    badge: 'ÜCRETSİZ',
  },
  emerald_tournament: {
    nameTr: 'Zümrüt Turnuva',
    light: 'bg-[#EEEED2]',
    dark: 'bg-[#769656]',
    border: 'border-[#4D6B33]',
    badge: 'VIP',
    premium: true,
  },
  midnight_gm: {
    nameTr: 'Gece Büyükusta',
    light: 'bg-[#CBD5E1]',
    dark: 'bg-[#334155]',
    border: 'border-[#0F172A]',
    badge: 'VIP',
    premium: true,
  },
  crimson_ruby: {
    nameTr: 'Yakut Arena',
    light: 'bg-[#FEE2E2]',
    dark: 'bg-[#991B1B]',
    border: 'border-[#450A0A]',
    badge: 'VIP',
    premium: true,
  },
  sakura_rose: {
    nameTr: 'Sakura Mermer',
    light: 'bg-[#FCE7F3]',
    dark: 'bg-[#9D174D]',
    border: 'border-[#500724]',
    badge: 'VIP',
    premium: true,
  },
  cyber_grid: {
    nameTr: 'Siber Neon 2077',
    light: 'bg-[#CFFAFE]',
    dark: 'bg-[#0E7490]',
    border: 'border-[#083344]',
    badge: 'VIP',
    premium: true,
  },
  imperial_marble: {
    nameTr: 'Altın İmparator',
    light: 'bg-[#FEF3C7]',
    dark: 'bg-[#B45309]',
    border: 'border-[#78350F]',
    badge: 'ULTRA',
    premium: true,
    ultra: true,
  },
  obsidian_gold: {
    nameTr: 'Obsidyen Altın',
    light: 'bg-[#E5E7EB]',
    dark: 'bg-[#18181B]',
    border: 'border-[#D97706]',
    badge: 'ULTRA 👑',
    premium: true,
    ultra: true,
  },
};

const PIECE_SETS: Record<
  ChessPieceSetId,
  { nameTr: string; premium?: boolean; ultra?: boolean }
> = {
  classic_staunton: { nameTr: 'Klasik Staunton' },
  royal_crystal: { nameTr: 'Kraliyet Altın', premium: true },
  neon_cyber: { nameTr: 'Siber Neon', premium: true },
  knowza_bear: { nameTr: 'Büyükusta Özel 👑', premium: true, ultra: true },
};

function renderFormattedCoachLine(text: string): React.ReactNode {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-black text-amber-300">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-white/15 text-amber-200 font-mono text-[11px] font-bold">
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function formatClock(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function computeMaterialSummary(chess: Chess) {
  const startCounts: Record<'w' | 'b', Record<PieceSymbol, number>> = {
    w: { q: 1, r: 2, b: 2, n: 2, p: 8, k: 1 },
    b: { q: 1, r: 2, b: 2, n: 2, p: 8, k: 1 },
  };
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (sq) {
        startCounts[sq.color][sq.type] = Math.max(0, startCounts[sq.color][sq.type] - 1);
      }
    }
  }
  const vals: Record<PieceSymbol, number> = { q: 9, r: 5, b: 3, n: 3, p: 1, k: 0 };
  const order: PieceSymbol[] = ['q', 'r', 'b', 'n', 'p'];
  let whitePts = 0;
  let blackPts = 0;
  const capturedByWhite: string[] = [];
  const capturedByBlack: string[] = [];
  for (const sym of order) {
    for (let i = 0; i < startCounts.b[sym]; i++) {
      capturedByWhite.push(PIECE_UNICODE.b[sym]);
      whitePts += vals[sym];
    }
    for (let i = 0; i < startCounts.w[sym]; i++) {
      capturedByBlack.push(PIECE_UNICODE.w[sym]);
      blackPts += vals[sym];
    }
  }
  return {
    capturedByWhite,
    capturedByBlack,
    diff: whitePts - blackPts,
  };
}

interface ChessArenaProps {
  onNavigateTab?: (tab: KnowzaTab) => void;
}

export const ChessArena: React.FC<ChessArenaProps> = ({ onNavigateTab }) => {
  const {
    stats,
    startLesson,
    addXpAndGems,
    setChessBoardTheme,
    setChessPieceSet,
    unlockChessMasterPack,
    recordChessResult,
  } = useGame();
  const displayIdentity = getDisplayIdentity(stats);

  const [subMode, setSubMode] = useState<ChessSubMode>('ai_match');
  const [boardFlipped, setBoardFlipped] = useState(false);

  const hasChessPack = Boolean(stats.hasChessMasterPack || stats.hasChessGrandmasterPack || stats.isPro || stats.isFounder);
  const hasUltraChessPack = Boolean(stats.hasChessGrandmasterPack || stats.isPro || stats.isFounder);
  const activeBoardThemeId: ChessBoardThemeId =
    stats.chessBoardTheme &&
    BOARD_THEMES[stats.chessBoardTheme] &&
    (!BOARD_THEMES[stats.chessBoardTheme].premium ||
      (BOARD_THEMES[stats.chessBoardTheme].ultra ? hasUltraChessPack : hasChessPack))
      ? stats.chessBoardTheme
      : 'classic_wood';
  const activePieceSetId: ChessPieceSetId =
    stats.chessPieceSet &&
    PIECE_SETS[stats.chessPieceSet] &&
    (!PIECE_SETS[stats.chessPieceSet].premium ||
      (PIECE_SETS[stats.chessPieceSet].ultra ? hasUltraChessPack : hasChessPack))
      ? stats.chessPieceSet
      : 'classic_staunton';
  const theme = BOARD_THEMES[activeBoardThemeId];

  // ── Shared board selection + promotion state ──
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // MODE 1: AI VS PLAYER + LIVE AI COACH
  // ─────────────────────────────────────────────────────────────────────────────
  const [aiDifficulty, setAiDifficulty] = useState<ChessDifficulty>('orta');
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
  const [aiChess, setAiChess] = useState<Chess>(() => new Chess());
  const [aiLastMove, setAiLastMove] = useState<{ from: string; to: string } | null>(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [coachAdvice, setCoachAdvice] = useState<string | null>(null);
  const [coachLoading, setCoachLoading] = useState(false);
  const [aiResultClaimed, setAiResultClaimed] = useState(false);

  const resetAiGame = (side: 'w' | 'b' = playerColor) => {
    sound.playClick();
    const fresh = new Chess();
    setAiChess(fresh);
    setAiLastMove(null);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setCoachAdvice(null);
    setAiResultClaimed(false);
    setBoardFlipped(side === 'b');
  };

  // Trigger AI move whenever it's AI's turn
  useEffect(() => {
    if (subMode !== 'ai_match') return;
    if (aiChess.isGameOver()) {
      if (!aiResultClaimed) {
        setAiResultClaimed(true);
        if (aiChess.isCheckmate()) {
          const winnerIsPlayer = aiChess.turn() !== playerColor;
          if (winnerIsPlayer) {
            sound.playVictory();
            confetti({ particleCount: 70, spread: 65 });
            const xp = aiDifficulty === 'usta' ? 80 : aiDifficulty === 'orta' ? 50 : 30;
            addXpAndGems(xp, 10);
            recordChessResult(true, false);
          } else {
            sound.playWrong();
            addXpAndGems(10, 2);
            recordChessResult(false, false);
          }
        } else {
          addXpAndGems(20, 4);
          recordChessResult(false, true);
        }
      }
      return;
    }

    if (aiChess.turn() !== playerColor) {
      setAiThinking(true);
      const timer = window.setTimeout(() => {
        const clone = new Chess(aiChess.fen());
        const move = pickBestChessMove(clone.fen(), aiDifficulty);
        if (move) {
          clone.move(move);
          setAiChess(clone);
          setAiLastMove({ from: move.from, to: move.to });
          sound.playClick();
        }
        setAiThinking(false);
      }, 360);
      return () => window.clearTimeout(timer);
    }
  }, [subMode, aiChess, playerColor, aiDifficulty, aiResultClaimed, addXpAndGems, recordChessResult]);

  const askAiChessCoach = async () => {
    sound.playClick();
    setCoachLoading(true);
    const local = getLocalChessCoachSuggestion(aiChess.fen());
    setCoachAdvice(local.explanationTr);

    // Enrich with Gemini AI commentary when connected online
    try {
      const turnLabel = aiChess.turn() === 'w' ? 'Beyaz' : 'Siyah';
      const prompt = `Satranç pozisyonu (FEN: ${aiChess.fen()}, Sıra: ${turnLabel}). En güçlü aday hamle: ${local.move?.san || 'yok'}. Bu hamlenin stratejik fikrini ve rakibin tehdidini 2 kısa, net Türkçe cümlede açıkla.`;
      const cloudRes = await askGeminiCoach(prompt, [], { track: 'satranc' });
      if (cloudRes?.text && cloudRes.provider !== 'local_tutor') {
        setCoachAdvice(`${local.explanationTr}\n\n🧠 **Koç Yorumu:** ${cloudRes.text}`);
      }
    } catch {
      // Keep fast local analysis
    } finally {
      setCoachLoading(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // MODE 2: TRAINING & PUZZLES
  // ─────────────────────────────────────────────────────────────────────────────
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const currentPuzzle = CHESS_PUZZLES[puzzleIdx];
  const [puzzleChess, setPuzzleChess] = useState<Chess>(() => new Chess(CHESS_PUZZLES[0].fen));
  const [puzzleStatus, setPuzzleStatus] = useState<'playing' | 'solved' | 'wrong'>('playing');
  const [puzzleShowHint, setPuzzleShowHint] = useState(false);
  const [solvedPuzzleIds, setSolvedPuzzleIds] = useState<string[]>([]);

  const loadPuzzle = (idx: number) => {
    sound.playClick();
    const safeIdx = ((idx % CHESS_PUZZLES.length) + CHESS_PUZZLES.length) % CHESS_PUZZLES.length;
    setPuzzleIdx(safeIdx);
    setPuzzleChess(new Chess(CHESS_PUZZLES[safeIdx].fen));
    setPuzzleStatus('playing');
    setPuzzleShowHint(false);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setBoardFlipped(new Chess(CHESS_PUZZLES[safeIdx].fen).turn() === 'b');
  };

  const chessCourse = useMemo(() => COURSES.find((c) => c.id === 'satranc'), []);

  // ─────────────────────────────────────────────────────────────────────────────
  // MODE 3: ONLINE 1v1 FIRESTORE CHESS
  // ─────────────────────────────────────────────────────────────────────────────
  const [onlineTimeSec, setOnlineTimeSec] = useState<number>(300);
  const [onlineView, setOnlineView] = useState<'lobby' | 'searching' | 'room_wait' | 'playing'>('lobby');
  const [onlineRoom, setOnlineRoom] = useState<LiveChessRoom | null>(null);
  const [myOnlineColor, setMyOnlineColor] = useState<'w' | 'b'>('w');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [liveClocks, setLiveClocks] = useState<{ w: number; b: number }>({ w: 300000, b: 300000 });
  const onlineResultRecordedRef = useRef<string | null>(null);
  const waitingRoomCodeRef = useRef<string | null>(null);

  const onlineChess = useMemo(() => {
    try {
      return new Chess(onlineRoom?.fen || undefined);
    } catch {
      return new Chess();
    }
  }, [onlineRoom?.fen]);

  // Subscribe to online room
  useEffect(() => {
    if (!onlineRoom?.code) return;
    const unsub = subscribeFirestoreChessRoom(onlineRoom.code, (updated) => {
      if (!updated) {
        setOnlineRoom(null);
        setOnlineView('lobby');
        waitingRoomCodeRef.current = null;
        return;
      }
      setOnlineRoom(updated);
      if (updated.status === 'active' || updated.status === 'finished') {
        waitingRoomCodeRef.current = null;
        setOnlineView('playing');
      }
    });
    return () => {
      unsub?.();
    };
  }, [onlineRoom?.code]);

  // Cleanup waiting room on unmount
  useEffect(() => {
    return () => {
      if (waitingRoomCodeRef.current) {
        void cancelFirestoreChessRoom(waitingRoomCodeRef.current);
        waitingRoomCodeRef.current = null;
      }
    };
  }, []);

  // Sync live ticking clocks for active online game
  useEffect(() => {
    if (!onlineRoom || onlineRoom.status !== 'active') {
      if (onlineRoom) {
        setLiveClocks({ w: onlineRoom.whiteClockMs, b: onlineRoom.blackClockMs });
      }
      return;
    }

    const tick = () => {
      const elapsed = Math.max(0, Date.now() - (onlineRoom.lastMoveAtMs || Date.now()));
      const nextW = onlineRoom.turn === 'w' ? Math.max(0, onlineRoom.whiteClockMs - elapsed) : onlineRoom.whiteClockMs;
      const nextB = onlineRoom.turn === 'b' ? Math.max(0, onlineRoom.blackClockMs - elapsed) : onlineRoom.blackClockMs;
      setLiveClocks({ w: nextW, b: nextB });

      if (nextW === 0 && onlineRoom.turn === 'w') {
        void pushFirestoreChessMove(onlineRoom.code, {
          status: 'finished',
          winner: 'b',
          endReason: 'Beyazın süresi doldu (Zaman)',
          whiteClockMs: 0,
        });
      } else if (nextB === 0 && onlineRoom.turn === 'b') {
        void pushFirestoreChessMove(onlineRoom.code, {
          status: 'finished',
          winner: 'w',
          endReason: 'Siyahın süresi doldu (Zaman)',
          blackClockMs: 0,
        });
      }
    };

    tick();
    const id = window.setInterval(tick, 400);
    return () => window.clearInterval(id);
  }, [onlineRoom]);

  // Record XP/ELO once when online match ends
  useEffect(() => {
    if (!onlineRoom || onlineRoom.status !== 'finished') return;
    if (onlineResultRecordedRef.current === onlineRoom.code) return;
    onlineResultRecordedRef.current = onlineRoom.code;

    if (onlineRoom.winner === 'draw') {
      addXpAndGems(30, 5);
      recordChessResult(false, true);
    } else if (onlineRoom.winner === myOnlineColor) {
      sound.playVictory();
      confetti({ particleCount: 90, spread: 75 });
      addXpAndGems(75, 15);
      recordChessResult(true, false);
    } else {
      sound.playWrong();
      addXpAndGems(15, 2);
      recordChessResult(false, false);
    }
  }, [onlineRoom, myOnlineColor, addXpAndGems, recordChessResult]);

  const handleStartOnlineSearch = async () => {
    sound.playClick();
    setOnlineError(null);
    setOnlineView('searching');

    const myId = stats.firebaseUid || stats.email || `guest_${stats.uniqueTag}`;
    const res = await findOrCreatePublicFirestoreChessMatch({
      playerId: myId,
      playerName: displayIdentity.primary || 'Knowza Oyuncu',
      playerElo: stats.chessElo || 1000,
      frameId: stats.equippedAvatarFrame || 'none',
      costume: stats.selectedCostume || 'classic',
      timeControlSec: onlineTimeSec,
    });

    if (!res) {
      setOnlineView('lobby');
      setOnlineError('Canlı sunucuya bağlanılamadı. İnternet bağlantını kontrol et.');
      return;
    }

    setMyOnlineColor(res.role);
    setBoardFlipped(res.role === 'b');
    setOnlineRoom(res.room);
    onlineResultRecordedRef.current = null;

    if (res.room.status === 'active') {
      waitingRoomCodeRef.current = null;
      setOnlineView('playing');
      sound.playVictory();
    } else {
      waitingRoomCodeRef.current = res.room.code;
    }
  };

  const handleCreatePrivateChessRoom = async () => {
    sound.playClick();
    setOnlineError(null);
    const myId = stats.firebaseUid || stats.email || `guest_${stats.uniqueTag}`;
    const created = await createFirestoreChessRoom({
      playerId: myId,
      playerName: displayIdentity.primary || 'Knowza Oyuncu',
      playerElo: stats.chessElo || 1000,
      frameId: stats.equippedAvatarFrame || 'none',
      costume: stats.selectedCostume || 'classic',
      timeControlSec: onlineTimeSec,
      isPublicMatch: false,
    });
    if (!created) {
      setOnlineError('Oda kurulamadı. Giriş veya internet bağlantını kontrol et.');
      return;
    }
    setMyOnlineColor('w');
    setBoardFlipped(false);
    setOnlineRoom(created);
    onlineResultRecordedRef.current = null;
    waitingRoomCodeRef.current = created.code;
    setOnlineView('room_wait');
  };

  const handleJoinPrivateChessRoom = async () => {
    sound.playClick();
    setOnlineError(null);
    const myId = stats.firebaseUid || stats.email || `guest_${stats.uniqueTag}`;
    const res = await joinFirestoreChessRoom({
      code: joinCodeInput,
      playerId: myId,
      playerName: displayIdentity.primary || 'Knowza Rakip',
      playerElo: stats.chessElo || 1000,
      frameId: stats.equippedAvatarFrame || 'none',
      costume: stats.selectedCostume || 'classic',
    });
    if (res.error || !res.room) {
      setOnlineError(res.error || 'Odaya katılınamadı.');
      return;
    }
    setMyOnlineColor(res.room.host.id === myId ? 'w' : 'b');
    setBoardFlipped(res.room.host.id !== myId);
    setOnlineRoom(res.room);
    onlineResultRecordedRef.current = null;
    setOnlineView('playing');
    sound.playVictory();
  };

  const handleCancelOnlineSearch = async () => {
    sound.playClick();
    if (onlineRoom?.code && onlineRoom.status === 'waiting') {
      await cancelFirestoreChessRoom(onlineRoom.code);
    }
    waitingRoomCodeRef.current = null;
    setOnlineRoom(null);
    setOnlineView('lobby');
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // UNIFIED MOVE EXECUTION HANDLER FOR ACTIVE BOARD
  // ─────────────────────────────────────────────────────────────────────────────
  const activeChess: Chess =
    subMode === 'ai_match' ? aiChess : subMode === 'training' ? puzzleChess : onlineChess;

  const activeLastMove =
    subMode === 'ai_match' ? aiLastMove : subMode === 'online' ? onlineRoom?.lastMove || null : null;

  const canPlayerInteract = (() => {
    if (subMode === 'ai_match') {
      return !aiChess.isGameOver() && !aiThinking && aiChess.turn() === playerColor;
    }
    if (subMode === 'training') {
      return puzzleStatus === 'playing';
    }
    return (
      onlineView === 'playing' &&
      onlineRoom?.status === 'active' &&
      onlineChess.turn() === myOnlineColor
    );
  })();

  const executeMove = async (from: Square, to: Square, promotion?: PieceSymbol) => {
    const clone = new Chess(activeChess.fen());
    let moved;
    try {
      moved = clone.move({ from, to, promotion });
    } catch {
      return;
    }
    if (!moved) return;

    setSelectedSquare(null);
    setPendingPromotion(null);

    if (subMode === 'ai_match') {
      sound.playClick();
      setAiChess(clone);
      setAiLastMove({ from: moved.from, to: moved.to });
      setCoachAdvice(null);
      return;
    }

    if (subMode === 'training') {
      const uci = `${moved.from}${moved.to}${moved.promotion || ''}`;
      if (uci === currentPuzzle.solutionUci || clone.isCheckmate()) {
        sound.playCorrect();
        setPuzzleChess(clone);
        setPuzzleStatus('solved');
        if (!solvedPuzzleIds.includes(currentPuzzle.id)) {
          setSolvedPuzzleIds((prev) => [...prev, currentPuzzle.id]);
          addXpAndGems(currentPuzzle.xpReward, 6);
        }
        confetti({ particleCount: 55, spread: 60 });
      } else {
        sound.playWrong();
        setPuzzleStatus('wrong');
        window.setTimeout(() => {
          setPuzzleChess(new Chess(currentPuzzle.fen));
          setPuzzleStatus('playing');
        }, 900);
      }
      return;
    }

    if (subMode === 'online' && onlineRoom) {
      sound.playClick();
      const nowMs = Date.now();
      const elapsed = Math.max(0, nowMs - (onlineRoom.lastMoveAtMs || nowMs));
      const newWhiteClock =
        onlineChess.turn() === 'w' ? Math.max(0, onlineRoom.whiteClockMs - elapsed) : onlineRoom.whiteClockMs;
      const newBlackClock =
        onlineChess.turn() === 'b' ? Math.max(0, onlineRoom.blackClockMs - elapsed) : onlineRoom.blackClockMs;

      let status: 'active' | 'finished' = 'active';
      let winner: 'w' | 'b' | 'draw' | null = null;
      let endReason = '';

      if (clone.isCheckmate()) {
        status = 'finished';
        winner = onlineChess.turn();
        endReason = `${winner === 'w' ? 'Beyaz' : 'Siyah'} Şah Mat ile kazandı!`;
      } else if (clone.isStalemate()) {
        status = 'finished';
        winner = 'draw';
        endReason = 'Pat — Berabere';
      } else if (clone.isInsufficientMaterial() || clone.isThreefoldRepetition() || clone.isDraw()) {
        status = 'finished';
        winner = 'draw';
        endReason = 'Yetersiz materyal / Kurallı beraberlik';
      }

      const nextMoves = [...(onlineRoom.movesSan || []), moved.san].slice(-250);
      await pushFirestoreChessMove(onlineRoom.code, {
        fen: clone.fen(),
        turn: clone.turn(),
        movesSan: nextMoves,
        lastMove: { from: moved.from, to: moved.to },
        whiteClockMs: newWhiteClock,
        blackClockMs: newBlackClock,
        lastMoveAtMs: nowMs,
        status,
        winner,
        endReason,
        drawOfferBy: null,
      });
    }
  };

  const handleSquareTap = (sq: Square) => {
    if (!canPlayerInteract) return;
    const piece = activeChess.get(sq);

    if (selectedSquare) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
        return;
      }

      const legalMoves = activeChess.moves({ square: selectedSquare, verbose: true });
      const matching = legalMoves.filter((m) => m.to === sq);
      if (matching.length > 0) {
        const needsPromo = matching.some((m) => m.promotion);
        if (needsPromo) {
          setPendingPromotion({ from: selectedSquare, to: sq });
          return;
        }
        void executeMove(selectedSquare, sq);
        return;
      }
    }

    if (piece && piece.color === activeChess.turn()) {
      sound.playClick();
      setSelectedSquare(sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const legalTargetsForSelection = useMemo(() => {
    if (!selectedSquare) return new Map<Square, boolean>();
    const map = new Map<Square, boolean>();
    for (const m of activeChess.moves({ square: selectedSquare, verbose: true })) {
      map.set(m.to, Boolean(m.captured));
    }
    return map;
  }, [activeChess, selectedSquare]);

  const evalCp = useMemo(() => evaluatePositionCp(activeChess), [activeChess]);
  const whitePct = useMemo(() => {
    const clamped = Math.max(-1000, Math.min(1000, evalCp));
    return Math.round(50 + (clamped / 1000) * 45);
  }, [evalCp]);

  const material = useMemo(() => computeMaterialSummary(activeChess), [activeChess]);
  const displayRanks = boardFlipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = boardFlipped ? [...FILES].reverse() : FILES;

  const myPlayerId = stats.firebaseUid || stats.email || `guest_${stats.uniqueTag}`;

  return (
    <div className="w-full max-w-md md:max-w-3xl lg:max-w-5xl mx-auto px-4 py-4 space-y-4 select-none">
      {/* ── HERO CARD ── */}
      <div className="bg-gradient-to-br from-slate-900 via-[#1E293B] to-amber-900 rounded-[28px] p-4 text-white shadow-xl border border-amber-400/25 relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-amber-400/10 blur-xl pointer-events-none" />
        <div className="flex items-center justify-between gap-3 relative z-10">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-[10px] font-black text-amber-300 uppercase mb-1">
              <span>♟️ Büyükusta Arenası</span>
              {hasChessPack && <span>• VIP PAKET AKTİF 👑</span>}
            </div>
            <h2 className="text-lg font-black leading-tight">Knowza Satranç Arena</h2>
            <p className="text-[11px] font-bold text-slate-300 mt-0.5">
              Eğitim bulmacaları, normal dersler, AI Koç ve Online 1v1 maçlar!
            </p>
          </div>
          <div className="flex flex-col items-end bg-black/30 px-3 py-2 rounded-2xl border border-white/10 shrink-0">
            <span className="text-[9px] font-black text-amber-300 uppercase">Satranç ELO</span>
            <span className="text-base font-black text-white">{stats.chessElo || 1000}</span>
            <span className="text-[9px] font-bold text-slate-300">
              {stats.chessWins || 0}G / {stats.chessLosses || 0}M
            </span>
          </div>
        </div>

        {/* 3 Mode Switcher Pills */}
        <div className="grid grid-cols-3 gap-1.5 mt-3 bg-black/30 p-1 rounded-2xl border border-white/10">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setSubMode('ai_match');
              setSelectedSquare(null);
            }}
            className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition ${
              subMode === 'ai_match' ? 'bg-[#FFB800] text-slate-950 shadow-sm' : 'text-white/80 hover:bg-white/10'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>AI Maç &amp; Koç</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setSubMode('training');
              setSelectedSquare(null);
            }}
            className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition ${
              subMode === 'training' ? 'bg-[#FFB800] text-slate-950 shadow-sm' : 'text-white/80 hover:bg-white/10'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Eğitim &amp; Test</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setSubMode('online');
              setSelectedSquare(null);
            }}
            className={`py-2 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1 transition ${
              subMode === 'online' ? 'bg-[#FFB800] text-slate-950 shadow-sm' : 'text-white/80 hover:bg-white/10'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Online 1v1</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="bg-amber-950 text-amber-200 px-3.5 py-2.5 rounded-2xl text-xs font-black border border-amber-400/50 shadow-md animate-fade">
          {toastMsg}
        </div>
      )}

      {/* ── SPECIAL CHESS PACK BANNER / BOARD & PIECE DESIGN PICKER ── */}
      <div className="bg-white rounded-3xl p-3.5 border border-amber-200/80 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Crown className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="text-xs font-black text-slate-900 truncate">
              Tahta &amp; Taş Tasarımları (8 Tahta • 4 Taş Seti)
            </span>
          </div>
          {!hasUltraChessPack && (
            <button
              type="button"
              onClick={() => {
                if (!hasChessPack) {
                  const ok = unlockChessMasterPack();
                  if (ok) {
                    showToast('♟️ Satranç Paketi açıldı! Özel tahtalar & taşlar aktif.');
                    return;
                  }
                }
                showToast('👑 Tüm VIP/Ultra Satranç paketleri için Mağaza -> Paketler bölümüne geçiliyor...');
                onNavigateTab?.('shop');
              }}
              className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 text-[10px] font-black shadow-xs active:scale-95 transition shrink-0"
            >
              {hasChessPack ? '👑 Mağazada Yükselt' : '♟️ Mağaza / 450 💎'}
            </button>
          )}
        </div>

        {/* 4 SVG Piece Sets */}
        <div className="grid grid-cols-4 gap-1.5">
          {(Object.keys(PIECE_SETS) as ChessPieceSetId[]).map((sid) => {
            const pm = PIECE_SETS[sid];
            const locked = Boolean(pm.premium && (pm.ultra ? !hasUltraChessPack : !hasChessPack));
            const isSel = activePieceSetId === sid;
            return (
              <button
                key={sid}
                type="button"
                onClick={() => {
                  if (locked) {
                    showToast('🔒 Bu özel taş seti Mağaza -> Satranç Paketleri ile açılır!');
                    return;
                  }
                  setChessPieceSet(sid);
                }}
                className={`p-1.5 rounded-2xl border-2 flex flex-col items-center gap-1 transition ${
                  isSel
                    ? 'border-[#FFB800] bg-amber-50'
                    : locked
                      ? 'border-slate-200 bg-slate-50 opacity-80'
                      : 'border-slate-200 bg-white hover:border-amber-300'
                }`}
              >
                <div className="w-9 h-9 rounded-xl bg-slate-900/5 flex items-center justify-center relative">
                  <ChessPieceSvg type="n" color="w" pieceSet={sid} className="w-7 h-7" />
                  {locked && (
                    <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-slate-900 flex items-center justify-center">
                      <Lock className="w-2.5 h-2.5 text-amber-300" />
                    </div>
                  )}
                </div>
                <span className="text-[9px] font-black text-slate-800 leading-tight text-center truncate w-full">
                  {pm.nameTr}
                </span>
              </button>
            );
          })}
        </div>

        {/* 8 Board Themes */}
        <div className="grid grid-cols-4 gap-1.5">
          {(Object.keys(BOARD_THEMES) as ChessBoardThemeId[]).map((tid) => {
            const tm = BOARD_THEMES[tid];
            const locked = Boolean(tm.premium && (tm.ultra ? !hasUltraChessPack : !hasChessPack));
            const isSel = activeBoardThemeId === tid;
            return (
              <button
                key={tid}
                type="button"
                onClick={() => {
                  if (locked) {
                    showToast('🔒 Bu özel tahta Mağaza -> Satranç Paketleri ile açılır!');
                    return;
                  }
                  setChessBoardTheme(tid);
                }}
                className={`p-1.5 rounded-2xl border-2 flex flex-col items-center gap-1 transition ${
                  isSel
                    ? 'border-[#FFB800] bg-amber-50'
                    : locked
                      ? 'border-slate-200 bg-slate-50 opacity-80'
                      : 'border-slate-200 bg-white hover:border-amber-300'
                }`}
              >
                <div className="w-8 h-8 rounded-lg overflow-hidden grid grid-cols-2 border border-slate-400/50 relative">
                  <div className={tm.light} />
                  <div className={tm.dark} />
                  <div className={tm.dark} />
                  <div className={tm.light} />
                  {locked && (
                    <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                      <Lock className="w-3 h-3 text-white" />
                    </div>
                  )}
                </div>
                <span className="text-[9px] font-black text-slate-800 leading-tight text-center truncate w-full">
                  {tm.nameTr}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── TRAINING HEADER / LESSON SHORTCUT ── */}
      {subMode === 'training' && (
        <div className="space-y-3">
          <div className="bg-white rounded-3xl p-3.5 border border-amber-200 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800">
                  Bulmaca {puzzleIdx + 1} / {CHESS_PUZZLES.length} • {currentPuzzle.difficulty}
                </span>
                <h3 className="text-sm font-black text-slate-900 mt-1">{currentPuzzle.title}</h3>
                <p className="text-[11px] font-bold text-slate-500">
                  Sıra {puzzleChess.turn() === 'w' ? 'Beyazda ⬜' : 'Siyahta ⬛'} — En iyi hamleyi tahtada oyna!
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 text-[10px] font-black shrink-0">
                +{currentPuzzle.xpReward} XP
              </span>
            </div>

            {puzzleStatus === 'solved' && (
              <div className="bg-emerald-50 border border-emerald-300 rounded-2xl p-2.5 text-xs font-bold text-emerald-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-black">Harika Hamle!</span> {currentPuzzle.explanation}
                </div>
              </div>
            )}
            {puzzleStatus === 'wrong' && (
              <div className="bg-rose-50 border border-rose-300 rounded-2xl p-2.5 text-xs font-black text-rose-800">
                ❌ Tam değil! Tahta sıfırlanıyor — ipucuna göz atabilirsin.
              </div>
            )}
            {puzzleShowHint && puzzleStatus === 'playing' && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-2.5 text-xs font-bold text-amber-900">
                💡 <strong>İpucu:</strong> {currentPuzzle.hint}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setPuzzleShowHint((v) => !v);
                }}
                className="flex-1 py-2 rounded-xl bg-amber-100 text-amber-950 font-black text-[11px] flex items-center justify-center gap-1"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                <span>İpucu</span>
              </button>
              <button
                type="button"
                onClick={() => loadPuzzle(puzzleIdx)}
                className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-black text-[11px] flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Sıfırla</span>
              </button>
              <button
                type="button"
                onClick={() => loadPuzzle(puzzleIdx + 1)}
                className="flex-1 py-2 rounded-xl bg-slate-900 text-amber-300 font-black text-[11px] flex items-center justify-center gap-1"
              >
                <span>Sonraki Bulmaca</span>
                <Play className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Launch Normal Chess Quizzes from Curriculum */}
          {chessCourse && (
            <div className="bg-gradient-to-r from-indigo-50 to-amber-50 rounded-3xl p-3.5 border border-indigo-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-indigo-950">🎓 Normal Satranç Eğitim Testleri</span>
                <span className="text-[10px] font-bold text-indigo-700">Kurallar, Açılış &amp; Taktik</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {chessCourse.units.flatMap((u) => u.lessons).map((lesson) => (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      startLesson(lesson);
                    }}
                    className="bg-white p-2.5 rounded-2xl border border-indigo-200/80 text-left hover:border-amber-400 active:scale-95 transition flex flex-col justify-between"
                  >
                    <span className="text-[9px] font-black text-amber-600 uppercase">
                      +{lesson.xpReward} XP • {lesson.questions.length} Soru
                    </span>
                    <span className="text-xs font-black text-slate-900 line-clamp-2 mt-0.5">
                      {lesson.title}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── ONLINE LOBBY / SEARCH / WAITING ROOM ── */}
      {subMode === 'online' && onlineView !== 'playing' && (
        <div className="bg-white rounded-3xl p-4 border border-amber-200 shadow-sm space-y-3">
          {onlineError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 px-3 py-2 rounded-2xl text-xs font-bold">
              {onlineError}
            </div>
          )}

          {onlineView === 'lobby' && (
            <>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                  <Swords className="w-4 h-4 text-rose-500" />
                  <span>Online 1v1 Satranç Lobisi</span>
                </h3>
                <span className="text-[10px] font-black bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                  Gerçek Oyuncular 🌐
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-2xl border border-slate-200">
                <span className="text-[11px] font-black text-slate-700 flex items-center gap-1">
                  <Timer className="w-3.5 h-3.5 text-amber-600" />
                  <span>Maç Süresi:</span>
                </span>
                <div className="flex gap-1.5">
                  {[
                    { sec: 180, label: '3 dk Blitz' },
                    { sec: 300, label: '5 dk Blitz' },
                    { sec: 600, label: '10 dk Rapid' },
                  ].map((opt) => (
                    <button
                      key={opt.sec}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setOnlineTimeSec(opt.sec);
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-black transition ${
                        onlineTimeSec === opt.sec
                          ? 'bg-slate-900 text-amber-300'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleStartOnlineSearch()}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-600 text-white font-black text-xs shadow-md border-b-4 border-orange-800 active:translate-y-0.5 transition flex items-center justify-center gap-2"
              >
                <Users className="w-4 h-4" />
                <span>CANLI RAKİP BUL ({Math.round(onlineTimeSec / 60)} DK)</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCreatePrivateChessRoom()}
                  className="py-3 px-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-sm flex items-center justify-center gap-1.5"
                >
                  <span>🔑 Arkadaş Odası Kur (CH-Kodu)</span>
                </button>
                <div className="flex gap-1.5">
                  <input
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="ÖRN: CH-482910"
                    className="flex-1 px-3 py-2 rounded-2xl border border-slate-200 text-xs font-black uppercase bg-slate-50 outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => void handleJoinPrivateChessRoom()}
                    className="px-3.5 py-2 rounded-2xl bg-emerald-600 text-white font-black text-xs"
                  >
                    Katıl
                  </button>
                </div>
              </div>
            </>
          )}

          {(onlineView === 'searching' || onlineView === 'room_wait') && (
            <div className="py-5 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-full border-4 border-amber-200 border-t-amber-600 animate-spin" />
              <h4 className="text-sm font-black text-slate-900">
                {onlineView === 'searching' ? 'Canlı Satranç Rakibi Aranıyor...' : 'Arkadaşın Bekleniyor...'}
              </h4>
              {onlineRoom?.code && (
                <div className="inline-flex items-center gap-2 bg-amber-50 border border-amber-300 px-3.5 py-2 rounded-2xl">
                  <span className="text-sm font-black tracking-wider text-slate-900">{onlineRoom.code}</span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(onlineRoom.code);
                      showToast(`📋 ${onlineRoom.code} kopyalandı!`);
                    }}
                    className="px-2 py-1 rounded-xl bg-amber-400 text-slate-950 text-[10px] font-black flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Kopyala</span>
                  </button>
                </div>
              )}
              <div>
                <button
                  type="button"
                  onClick={() => void handleCancelOnlineSearch()}
                  className="px-4 py-2 rounded-xl bg-rose-100 text-rose-700 font-black text-xs"
                >
                  Aramayı İptal Et
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── AI MATCH CONTROLS ── */}
      {subMode === 'ai_match' && (
        <div className="bg-white rounded-3xl p-3 border border-amber-200/80 shadow-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {(['kolay', 'orta', 'usta'] as ChessDifficulty[]).map((diff) => (
              <button
                key={diff}
                type="button"
                onClick={() => {
                  sound.playClick();
                  setAiDifficulty(diff);
                }}
                className={`px-2.5 py-1.5 rounded-xl text-[10px] font-black uppercase transition ${
                  aiDifficulty === diff
                    ? 'bg-slate-900 text-amber-300'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {diff === 'kolay' ? '🌱 Kolay' : diff === 'orta' ? '⚔️ Orta' : '👑 Usta'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const nextSide: 'w' | 'b' = playerColor === 'w' ? 'b' : 'w';
                setPlayerColor(nextSide);
                resetAiGame(nextSide);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-amber-100 text-amber-950 text-[10px] font-black"
            >
              {playerColor === 'w' ? '⬜ Beyaz Oyna' : '⬛ Siyah Oyna'}
            </button>
            <button
              type="button"
              onClick={() => void askAiChessCoach()}
              disabled={coachLoading || aiChess.isGameOver()}
              className="px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white text-[10px] font-black flex items-center gap-1 disabled:opacity-60"
            >
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>{coachLoading ? 'Analiz...' : 'AI Koç Hamle'}</span>
            </button>
          </div>
        </div>
      )}

      {subMode === 'ai_match' && coachAdvice && (
        <div className="bg-indigo-950 text-indigo-100 rounded-2xl p-3 border border-indigo-400/40 text-xs leading-relaxed shadow-md whitespace-pre-line">
          {renderFormattedCoachLine(coachAdvice)}
        </div>
      )}

      {/* ── INTERACTIVE CHESS BOARD STAGE (VISIBLE IN AI, TRAINING, AND ACTIVE ONLINE) ── */}
      {(subMode !== 'online' || onlineView === 'playing') && (
        <div className="bg-white rounded-[28px] p-3 sm:p-4 border border-amber-200 shadow-md space-y-2.5">
          {/* Top Opponent Bar */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-slate-900 text-amber-300 flex items-center justify-center text-sm font-black shrink-0">
                {subMode === 'online' ? '🌐' : subMode === 'ai_match' ? '🤖' : '🧩'}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-slate-900 truncate">
                  {subMode === 'online'
                    ? myOnlineColor === 'w'
                      ? onlineRoom?.guest?.name || 'Siyah Rakip'
                      : onlineRoom?.host.name || 'Beyaz Rakip'
                    : subMode === 'ai_match'
                      ? `Knowza Satranç AI (${aiDifficulty.toUpperCase()})`
                      : currentPuzzle.title}
                </div>
                <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1 flex-wrap">
                  {(boardFlipped ? material.capturedByWhite : material.capturedByBlack).map((p, idx) => (
                    <span key={idx} className="leading-none">
                      {p}
                    </span>
                  ))}
                  {subMode === 'ai_match' && aiThinking && (
                    <span className="text-indigo-600 font-black">• Düşünüyor...</span>
                  )}
                </div>
              </div>
            </div>

            {subMode === 'online' && onlineRoom ? (
              <div
                className={`px-3 py-1 rounded-xl font-mono text-xs font-black border ${
                  onlineRoom.turn === (boardFlipped ? 'w' : 'b')
                    ? 'bg-slate-900 text-amber-300 border-amber-400'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {formatClock(boardFlipped ? liveClocks.w : liveClocks.b)}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setBoardFlipped((f) => !f)}
                className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-black flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Tahtayı Çevir</span>
              </button>
            )}
          </div>

          {/* Live Evaluation Bar */}
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-300 flex">
            <div
              className="h-full bg-gradient-to-r from-white to-amber-200 transition-all duration-300"
              style={{ width: `${whitePct}%` }}
            />
          </div>

          {/* 8x8 Interactive Board */}
          <div className={`relative w-full max-w-[440px] mx-auto aspect-square rounded-2xl overflow-hidden border-4 ${theme.border} shadow-xl`}>
            <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
              {displayRanks.map((rank, rIdx) =>
                displayFiles.map((file, fIdx) => {
                  const sq = `${file}${rank}` as Square;
                  const piece = activeChess.get(sq);
                  const isLight = (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 === 0;
                  const isSelected = selectedSquare === sq;
                  const isLastFrom = activeLastMove?.from === sq;
                  const isLastTo = activeLastMove?.to === sq;
                  const isLegalTarget = legalTargetsForSelection.has(sq);
                  const isCaptureTarget = legalTargetsForSelection.get(sq) === true;
                  const isCheckedKing =
                    activeChess.inCheck() && piece?.type === 'k' && piece.color === activeChess.turn();

                  return (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => handleSquareTap(sq)}
                      className={`relative flex items-center justify-center select-none transition-colors ${
                        isSelected
                          ? 'bg-amber-300'
                          : isCheckedKing
                            ? 'bg-rose-500 animate-pulse'
                            : isLastFrom || isLastTo
                              ? isLight
                                ? 'bg-yellow-200/90'
                                : 'bg-amber-500/75'
                              : isLight
                                ? theme.light
                                : theme.dark
                      }`}
                    >
                      {/* Rank / File coordinates on edge */}
                      {fIdx === 0 && (
                        <span
                          className={`absolute top-0.5 left-1 text-[8px] font-black opacity-65 ${
                            isLight ? 'text-slate-800' : 'text-white'
                          }`}
                        >
                          {rank}
                        </span>
                      )}
                      {rIdx === 7 && (
                        <span
                          className={`absolute bottom-0.5 right-1 text-[8px] font-black opacity-65 ${
                            isLight ? 'text-slate-800' : 'text-white'
                          }`}
                        >
                          {file}
                        </span>
                      )}

                      {/* Legal move indicator */}
                      {isLegalTarget && !isCaptureTarget && (
                        <span className="w-3 h-3 rounded-full bg-slate-900/25 pointer-events-none" />
                      )}
                      {isCaptureTarget && (
                        <span className="absolute inset-1 rounded-full border-4 border-rose-600/75 pointer-events-none" />
                      )}

                      {/* Chess Piece (High-Detail SVG Set) */}
                      {piece && (
                        <div className={`w-full h-full flex items-center justify-center z-10 transition-transform ${isSelected ? 'scale-110' : ''}`}>
                          <ChessPieceSvg type={piece.type} color={piece.color} pieceSet={activePieceSetId} />
                        </div>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Pawn Promotion Modal Overlay */}
            {pendingPromotion && (
              <div className="absolute inset-0 bg-black/55 z-20 flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl p-4 shadow-2xl space-y-2.5 text-center border-2 border-amber-400">
                  <p className="text-xs font-black text-slate-900">Piyon Terfisi Seç</p>
                  <div className="grid grid-cols-4 gap-2">
                    {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((promo) => (
                      <button
                        key={promo}
                        type="button"
                        onClick={() => void executeMove(pendingPromotion.from, pendingPromotion.to, promo)}
                        className="w-12 h-12 rounded-2xl bg-amber-100 hover:bg-amber-300 flex items-center justify-center border border-amber-300 p-1.5"
                      >
                        <ChessPieceSvg type={promo} color={activeChess.turn()} pieceSet={activePieceSetId} className="w-full h-full" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Game Over Overlay */}
            {((subMode === 'ai_match' && aiChess.isGameOver()) ||
              (subMode === 'online' && onlineRoom?.status === 'finished')) && (
              <div className="absolute inset-0 bg-slate-950/75 z-20 flex items-center justify-center p-4">
                <div className="bg-white rounded-3xl p-5 max-w-xs w-full text-center space-y-3 border-2 border-amber-400 shadow-2xl">
                  <Trophy className="w-10 h-10 mx-auto text-amber-500" />
                  <h4 className="text-base font-black text-slate-900">
                    {subMode === 'online'
                      ? onlineRoom?.winner === 'draw'
                        ? 'Maç Berabere Bitti!'
                        : onlineRoom?.winner === myOnlineColor
                          ? 'Kazandın! 🎉'
                          : 'Maç Bitti'
                      : aiChess.isCheckmate()
                        ? aiChess.turn() !== playerColor
                          ? 'Şah Mat — Kazandın! 🏆'
                          : 'AI Şah Mat Etti!'
                        : 'Oyun Berabere!'}
                  </h4>
                  <p className="text-xs font-bold text-slate-600">
                    {subMode === 'online'
                      ? onlineRoom?.endReason
                      : aiChess.isCheckmate()
                        ? aiChess.turn() !== playerColor
                          ? 'Harika strateji! XP ve Elmas kazandın.'
                          : 'Analiz edip hemen rövanş alabilirsin!'
                        : 'Pat veya yetersiz materyal nedeniyle beraberlik.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (subMode === 'ai_match') {
                        resetAiGame(playerColor);
                      } else {
                        setOnlineRoom(null);
                        setOnlineView('lobby');
                      }
                    }}
                    className="w-full py-2.5 rounded-2xl bg-[#FFB800] text-slate-950 font-black text-xs border-b-4 border-[#CC7700]"
                  >
                    {subMode === 'ai_match' ? 'Yeni Maç Başlat' : 'Lobiye Dön'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Player Bar */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center text-sm font-black shrink-0">
                ♟️
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-slate-900 truncate">
                  {displayIdentity.primary || 'Sen'} ({activeChess.turn() === 'w' ? 'Sıra Beyazda' : 'Sıra Siyahta'})
                </div>
                <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1 flex-wrap">
                  {(boardFlipped ? material.capturedByBlack : material.capturedByWhite).map((p, idx) => (
                    <span key={idx} className="leading-none">
                      {p}
                    </span>
                  ))}
                  {material.diff !== 0 && (
                    <span className="font-black text-emerald-700">
                      {material.diff > 0 ? `Beyaz +${material.diff}` : `Siyah +${Math.abs(material.diff)}`}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {subMode === 'online' && onlineRoom ? (
              <div
                className={`px-3 py-1 rounded-xl font-mono text-xs font-black border ${
                  onlineRoom.turn === (boardFlipped ? 'b' : 'w')
                    ? 'bg-amber-400 text-slate-950 border-amber-500'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {formatClock(boardFlipped ? liveClocks.b : liveClocks.w)}
              </div>
            ) : (
              subMode === 'ai_match' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const c = new Chess(aiChess.fen());
                      // Undo two plies if AI already moved, or one
                      c.undo();
                      if (c.turn() !== playerColor) c.undo();
                      setAiChess(c);
                      setAiLastMove(null);
                      setCoachAdvice(null);
                    }}
                    disabled={aiChess.history().length === 0}
                    className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 text-[10px] font-black disabled:opacity-50"
                  >
                    Geri Al
                  </button>
                  <button
                    type="button"
                    onClick={() => resetAiGame(playerColor)}
                    className="px-2.5 py-1 rounded-xl bg-rose-100 text-rose-700 text-[10px] font-black"
                  >
                    Yeni Maç
                  </button>
                </div>
              )
            )}
          </div>

          {/* Online Resign / Draw Controls */}
          {subMode === 'online' && onlineRoom && onlineRoom.status === 'active' && (
            <div className="flex items-center gap-2 pt-1">
              {onlineRoom.drawOfferBy && onlineRoom.drawOfferBy !== myPlayerId ? (
                <button
                  type="button"
                  onClick={() =>
                    void pushFirestoreChessMove(onlineRoom.code, {
                      status: 'finished',
                      winner: 'draw',
                      endReason: 'Karşılıklı anlaşmayla berabere',
                      drawOfferBy: null,
                    })
                  }
                  className="flex-1 py-2 rounded-xl bg-emerald-500 text-white font-black text-xs animate-pulse"
                >
                  🤝 Beraberlik Teklifini Kabul Et
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void pushFirestoreChessMove(onlineRoom.code, { drawOfferBy: myPlayerId });
                    showToast('🤝 Rakibine beraberlik teklifi gönderildi.');
                  }}
                  className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs flex items-center justify-center gap-1"
                >
                  <Handshake className="w-3.5 h-3.5" />
                  <span>Beraberlik Teklif Et</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  void pushFirestoreChessMove(onlineRoom.code, {
                    status: 'finished',
                    winner: myOnlineColor === 'w' ? 'b' : 'w',
                    endReason: `${myOnlineColor === 'w' ? 'Beyaz' : 'Siyah'} terk etti`,
                  })
                }
                className="px-4 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 font-black text-xs flex items-center gap-1"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Terk Et</span>
              </button>
            </div>
          )}

          {/* Move Notation History Strip */}
          {activeChess.history().length > 0 && (
            <div className="bg-slate-50 rounded-2xl px-3 py-2 border border-slate-200/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[10px] font-mono font-bold text-slate-700">
              {activeChess.history().map((san, idx) => (
                <span key={idx} className="whitespace-nowrap px-1.5 py-0.5 rounded bg-white border border-slate-200">
                  {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ''}
                  {san}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
