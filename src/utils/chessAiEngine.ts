import { Chess, Move, PieceSymbol } from 'chess.js';

export type ChessDifficulty = 'kolay' | 'orta' | 'usta';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Positional piece-square tables (from White's perspective, rank 8 -> rank 1)
const PAWN_PST = [
  0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5,  5, 10, 27, 27, 10,  5,  5,
  0,  0,  0, 24, 24,  0,  0,  0,
  5, -5,-10,  0,  0,-10, -5,  5,
  5, 10, 10,-22,-22, 10, 10,  5,
  0,  0,  0,  0,  0,  0,  0,  0,
];

const KNIGHT_PST = [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 10, 15, 15, 10,  0,-30,
  -30,  5, 15, 20, 20, 15,  5,-30,
  -30,  0, 15, 20, 20, 15,  0,-30,
  -30,  5, 10, 15, 15, 10,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50,
];

const BISHOP_PST = [
  -20,-10,-10,-10,-10,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5, 10, 10,  5,  0,-10,
  -10,  5,  5, 10, 10,  5,  5,-10,
  -10,  0, 10, 10, 10, 10,  0,-10,
  -10, 10, 10, 10, 10, 10, 10,-10,
  -10,  5,  0,  0,  0,  0,  5,-10,
  -20,-10,-10,-10,-10,-10,-10,-20,
];

const ROOK_PST = [
  0,  0,  0,  0,  0,  0,  0,  0,
  5, 10, 10, 10, 10, 10, 10,  5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  0,  0,  0,  5,  5,  0,  0,  0,
];

const QUEEN_PST = [
  -20,-10,-10, -5, -5,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5,  5,  5,  5,  0,-10,
  -5,  0,  5,  5,  5,  5,  0, -5,
  0,  0,  5,  5,  5,  5,  0, -5,
  -10,  5,  5,  5,  5,  5,  0,-10,
  -10,  0,  5,  0,  0,  0,  0,-10,
  -20,-10,-10, -5, -5,-10,-10,-20,
];

const KING_MID_PST = [
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -20,-30,-30,-40,-40,-30,-30,-20,
  -10,-20,-20,-20,-20,-20,-20,-10,
  20, 20,  0,  0,  0,  0, 20, 20,
  20, 30, 10,  0,  0, 10, 30, 20,
];

function getPstBonus(type: PieceSymbol, color: 'w' | 'b', row: number, col: number): number {
  const r = color === 'w' ? row : 7 - row;
  const idx = r * 8 + col;
  switch (type) {
    case 'p': return PAWN_PST[idx];
    case 'n': return KNIGHT_PST[idx];
    case 'b': return BISHOP_PST[idx];
    case 'r': return ROOK_PST[idx];
    case 'q': return QUEEN_PST[idx];
    case 'k': return KING_MID_PST[idx];
  }
}

/** Static evaluation in centipawns from White's perspective (+ means White advantage). */
export function evaluatePositionCp(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
    return 0;
  }

  const board = chess.board();
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      const val = PIECE_VALUES[sq.type] + getPstBonus(sq.type, sq.color, r, c);
      score += sq.color === 'w' ? val : -val;
    }
  }
  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => {
    const scoreMove = (m: Move) => {
      let s = 0;
      if (m.captured) s += 10 * PIECE_VALUES[m.captured] - PIECE_VALUES[m.piece];
      if (m.promotion) s += PIECE_VALUES[m.promotion];
      if (m.san.includes('+')) s += 45;
      if (m.san === 'O-O' || m.san === 'O-O-O') s += 55;
      return s;
    };
    return scoreMove(b) - scoreMove(a);
  });
}

function alphabeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean
): number {
  if (depth === 0 || chess.isGameOver()) {
    const base = evaluatePositionCp(chess);
    if (chess.isCheckmate()) {
      return chess.turn() === 'w' ? -99000 - depth * 10 : 99000 + depth * 10;
    }
    return base;
  }

  const moves = orderMoves(chess.moves({ verbose: true }));
  if (maximizingWhite) {
    let best = -Infinity;
    for (const m of moves) {
      chess.move(m);
      const val = alphabeta(chess, depth - 1, alpha, beta, false);
      chess.undo();
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      chess.move(m);
      const val = alphabeta(chess, depth - 1, alpha, beta, true);
      chess.undo();
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function pickBestChessMove(fen: string, difficulty: ChessDifficulty): Move | null {
  const chess = new Chess(fen);
  const moves = orderMoves(chess.moves({ verbose: true }));
  if (moves.length === 0) return null;

  if (difficulty === 'kolay') {
    const pool = moves.slice(0, Math.min(5, moves.length));
    // Prefer mates or big captures if obvious, otherwise human-like easy mix
    const mateMove = pool.find((m) => m.san.includes('#'));
    if (mateMove) return mateMove;
    const captureOrGood = pool.filter((m) => m.captured || m.san.includes('+'));
    if (captureOrGood.length > 0 && Math.random() < 0.65) {
      return captureOrGood[0];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  }

  const depth = difficulty === 'usta' ? 3 : 2;
  const maximizingWhite = chess.turn() === 'w';
  let bestMove = moves[0];
  let bestScore = maximizingWhite ? -Infinity : Infinity;

  for (const m of moves) {
    chess.move(m);
    const val = alphabeta(chess, depth - 1, -Infinity, Infinity, !maximizingWhite);
    chess.undo();
    if (maximizingWhite ? val > bestScore : val < bestScore) {
      bestScore = val;
      bestMove = m;
    }
  }
  return bestMove;
}

const PIECE_NAMES_TR: Record<PieceSymbol, string> = {
  p: 'Piyon',
  n: 'At',
  b: 'Fil',
  r: 'Kale',
  q: 'Vezir',
  k: 'Şah',
};

export function getLocalChessCoachSuggestion(fen: string): {
  move: Move | null;
  explanationTr: string;
  evalCp: number;
} {
  const chess = new Chess(fen);
  const evalCp = evaluatePositionCp(chess);
  const best = pickBestChessMove(fen, 'usta');
  if (!best) {
    return { move: null, explanationTr: 'Bu pozisyonda oynanabilecek yasal hamle kalmadı.', evalCp };
  }

  const pieceTr = PIECE_NAMES_TR[best.piece];
  const reasons: string[] = [];
  if (best.san.includes('#')) {
    reasons.push('anında Şah Mat yapıyor');
  } else if (best.san.includes('+')) {
    reasons.push('rakip Şaha baskı kurup tempo kazandırıyor');
  }
  if (best.captured) {
    reasons.push(`rakibin ${PIECE_NAMES_TR[best.captured]} taşını alarak materyal üstünlüğü sağlıyor`);
  }
  if (best.san === 'O-O' || best.san === 'O-O-O') {
    reasons.push('Şahını güvene alıp Kaleyi oyuna sokuyor');
  }
  if (['e4', 'd4', 'e5', 'd5'].includes(best.to)) {
    reasons.push('tahtanın altın merkezini kontrol altına alıyor');
  }
  if (reasons.length === 0) {
    reasons.push('taş gelişimini ve pozisyonel alan üstünlüğünü artırıyor');
  }

  return {
    move: best,
    evalCp,
    explanationTr: `Önerilen en iyi hamle: **${best.san}** (${pieceTr}: \`${best.from} → ${best.to}\`). Bu hamle ${reasons.join(' ve ')}.`,
  };
}
