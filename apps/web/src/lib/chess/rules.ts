import { Chess, DEFAULT_POSITION, type Move, type Square } from 'chess.js';

/** 国际象棋：w 白方（先走），b 黑方 */
export type ChessColor = 'w' | 'b';

export type ChessEndReason =
  | 'checkmate'
  | 'stalemate'
  | 'resign'
  | 'draw-agreed'
  | 'repetition'
  | 'fifty-move'
  | 'insufficient';

export interface ChessResult {
  /** null 表示和棋 */
  winner: ChessColor | null;
  reason: ChessEndReason;
}

export const CHESS_START_FEN = DEFAULT_POSITION;

export const CHESS_COLOR_NAME: Record<ChessColor, string> = { w: '白方', b: '黑方' };

export const PROMOTION_PIECES = ['q', 'r', 'b', 'n'] as const;
export type PromotionPiece = (typeof PROMOTION_PIECES)[number];

export const PIECE_NAMES: Record<string, string> = {
  k: '王',
  q: '后',
  r: '车',
  b: '象',
  n: '马',
  p: '兵',
};

export function uciOf(move: Pick<Move, 'from' | 'to' | 'promotion'>): string {
  return `${move.from}${move.to}${move.promotion ?? ''}`;
}

export function parseUci(uci: string): { from: Square; to: Square; promotion?: PromotionPiece } | null {
  const match = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(uci);
  if (!match) return null;
  return {
    from: match[1] as Square,
    to: match[2] as Square,
    promotion: match[3] as PromotionPiece | undefined,
  };
}

/** 从起始局面按 UCI 着法重放，非法着法会抛错 */
export function replayChess(moves: readonly string[], startFen: string = CHESS_START_FEN): { chess: Chess; history: Move[] } {
  const chess = new Chess(startFen);
  const history: Move[] = [];
  for (const uci of moves) {
    const parsed = parseUci(uci);
    if (!parsed) throw new Error(`bad move ${uci}`);
    history.push(chess.move(parsed));
  }
  return { chess, history };
}

/** 尝试走一步，非法返回 null（chess.js 对非法着法会抛错） */
export function tryMove(chess: Chess, from: string, to: string, promotion?: PromotionPiece): Move | null {
  try {
    return chess.move({ from, to, promotion: promotion ?? 'q' });
  } catch {
    return null;
  }
}

/** 这一步是否需要选择升变棋子 */
export function needsPromotion(chess: Chess, from: string, to: string): boolean {
  return chess
    .moves({ square: from as Square, verbose: true })
    .some((move) => move.to === to && move.promotion !== undefined);
}

export function legalTargets(chess: Chess, from: string): string[] {
  return chess.moves({ square: from as Square, verbose: true }).map((move) => move.to);
}

export function boardEnd(chess: Chess): ChessResult | null {
  if (chess.isCheckmate()) return { winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'checkmate' };
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' };
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient' };
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'repetition' };
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty-move' };
  return null;
}

/** 正被将军的王所在格 */
export function checkedKingSquare(chess: Chess): string | null {
  if (!chess.inCheck()) return null;
  const turn = chess.turn();
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.type === 'k' && cell.color === turn) return cell.square;
    }
  }
  return null;
}

const REASON_TEXT: Record<ChessEndReason, string> = {
  checkmate: '将死',
  stalemate: '逼和（无子可动）',
  resign: '认输',
  'draw-agreed': '双方同意和棋',
  repetition: '三次重复局面判和',
  'fifty-move': '五十回合规则判和',
  insufficient: '子力不足判和',
};

export function chessResultText(result: ChessResult, perspective?: ChessColor): string {
  if (!result.winner) return `和棋 · ${REASON_TEXT[result.reason]}`;
  if (!perspective) return `${CHESS_COLOR_NAME[result.winner]}胜 · ${REASON_TEXT[result.reason]}`;
  const won = result.winner === perspective;
  if (result.reason === 'resign') return won ? '对方认输，你赢了！' : '你认输了';
  return `${won ? '你赢了' : '你输了'} · ${REASON_TEXT[result.reason]}`;
}

export function resultTag(result: ChessResult | null): string {
  if (!result) return '*';
  if (!result.winner) return '1/2-1/2';
  return result.winner === 'w' ? '1-0' : '0-1';
}

/** 导出 PGN 文本 */
export function toPgn(moves: readonly string[], headers: Record<string, string>, result: ChessResult | null): string {
  const { chess } = replayChess(moves);
  for (const [key, value] of Object.entries(headers)) chess.setHeader(key, value);
  chess.setHeader('Result', resultTag(result));
  const body = chess.pgn();
  // chess.js 只在终局时写结果，这里补上认输/和棋等情况
  return body.endsWith(resultTag(result)) ? body : `${body} ${resultTag(result)}`;
}
