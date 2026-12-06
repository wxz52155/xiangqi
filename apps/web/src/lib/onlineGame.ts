import {
  START_FEN,
  applyMove,
  evaluateBoard,
  hashPosition,
  opposite,
  parseFen,
  parseUcci,
  type Color,
  type Position,
} from '@qilian/xiangqi';
import { boardEnd, replayChess, tryMove, uciOf, type PromotionPiece } from './chess/rules';
import type { XiangqiMoveInfo } from './sounds';

/** 联机棋种。颜色统一用 r/b 表示“先走的一方/后走的一方”，国际象棋里 r 就是白方 */
export type OnlineVariant = 'xiangqi' | 'chess';

/** 联机对局的终局原因 */
export type OnlineEndReason =
  | 'checkmate'
  | 'stalemate'
  | 'resign'
  | 'draw-agreed'
  | 'repetition'
  | 'no-capture'
  | 'bare-kings'
  | 'fifty-move'
  | 'insufficient';

export interface OnlineResult {
  /** null 表示和棋 */
  winner: Color | null;
  reason: OnlineEndReason;
}

/**
 * 双方共同维护的对局快照。
 * seq 每次变化（走子、悔棋、认输、和棋、再来一局）都会加一，
 * 断线重连时双方交换快照，seq 大的一方为准，相同则以房主为准。
 */
export interface OnlineGame {
  /** 旧版本没有这个字段，视为中国象棋 */
  variant?: OnlineVariant;
  startFen: string;
  hostColor: Color;
  moves: string[];
  notations: string[];
  seq: number;
  /** 第几局，从 1 开始，再来一局时交换先后手 */
  round: number;
  result: OnlineResult | null;
}

export interface ReplayState {
  position: Position;
  hashes: string[];
  lastMove: { from: number; to: number } | null;
  givesCheck: boolean;
}

export function variantOf(game: Pick<OnlineGame, 'variant'>): OnlineVariant {
  return game.variant === 'chess' ? 'chess' : 'xiangqi';
}

export function newOnlineGame(hostColor: Color, round = 1, seq = 0, variant: OnlineVariant = 'xiangqi'): OnlineGame {
  if (variant === 'chess') {
    return { variant, startFen: 'startpos', hostColor, moves: [], notations: [], seq, round, result: null };
  }
  return { startFen: START_FEN, hostColor, moves: [], notations: [], seq, round, result: null };
}

/** 国际象棋：r/b 与 w/b 互换 */
export const toChessColor = (color: Color): 'w' | 'b' => (color === 'r' ? 'w' : 'b');
export const fromChessColor = (color: 'w' | 'b'): Color => (color === 'w' ? 'r' : 'b');

/** 当前轮到哪一方（r 先手 / b 后手） */
export function turnOf(game: OnlineGame): Color {
  if (variantOf(game) === 'chess') return fromChessColor(replayChess(game.moves).chess.turn());
  return replay(game).position.turn;
}

export function colorOf(game: OnlineGame, isHost: boolean): Color {
  return isHost ? game.hostColor : opposite(game.hostColor);
}

export function replay(game: Pick<OnlineGame, 'startFen' | 'moves'>): ReplayState {
  let position = parseFen(game.startFen);
  const hashes = [hashPosition(position)];
  let lastMove: ReplayState['lastMove'] = null;
  let givesCheck = false;
  for (const ucci of game.moves) {
    const parsed = parseUcci(ucci);
    if (!parsed) throw new Error(`bad move ${ucci}`);
    const result = applyMove(position, parsed.from, parsed.to);
    if (!result.ok) throw new Error(`illegal move ${ucci}: ${result.message}`);
    position = result.position;
    hashes.push(hashPosition(position));
    lastMove = parsed;
    givesCheck = result.givesCheck;
  }
  return { position, hashes, lastMove, givesCheck };
}

/** 校验快照里的每一步都合法，防止收到坏数据把本地棋局弄乱 */
export function isValidGame(value: unknown): value is OnlineGame {
  if (!value || typeof value !== 'object') return false;
  const game = value as OnlineGame;
  if (typeof game.startFen !== 'string' || (game.hostColor !== 'r' && game.hostColor !== 'b')) return false;
  if (!Array.isArray(game.moves) || !Array.isArray(game.notations)) return false;
  if (typeof game.seq !== 'number' || typeof game.round !== 'number') return false;
  try {
    if (variantOf(game) === 'chess') replayChess(game.moves);
    else replay(game);
    return true;
  } catch {
    return false;
  }
}

function boardResult(state: ReplayState): OnlineResult | null {
  const end = evaluateBoard(state.position, { positionHashes: state.hashes });
  if (end.status === 'playing') return null;
  if (end.status === 'win') return { winner: end.winner, reason: end.reason };
  return { winner: null, reason: end.reason };
}

export type MoveOutcome =
  | { ok: true; game: OnlineGame; notation: string; captured: boolean; givesCheck: boolean }
  | { ok: false; message: string };

/** 用 UCI/UCCI 字符串走一步，两种棋通用 */
export function playUci(game: OnlineGame, uci: string): MoveOutcome {
  if (variantOf(game) === 'xiangqi') {
    const parsed = parseUcci(uci);
    if (!parsed) return { ok: false, message: '着法格式不对' };
    return playMove(game, parsed.from, parsed.to);
  }
  if (game.result) return { ok: false, message: '对局已经结束' };
  const { chess } = replayChess(game.moves);
  const move = tryMove(chess, uci.slice(0, 2), uci.slice(2, 4), (uci[4] as PromotionPiece | undefined) ?? undefined);
  if (!move) return { ok: false, message: '这步棋不能走' };
  const end = boardEnd(chess);
  return {
    ok: true,
    notation: move.san,
    captured: Boolean(move.captured),
    givesCheck: chess.inCheck(),
    game: {
      ...game,
      moves: [...game.moves, uciOf(move)],
      notations: [...game.notations, move.san],
      seq: game.seq + 1,
      result: end ? { winner: end.winner ? fromChessColor(end.winner) : null, reason: end.reason } : null,
    },
  };
}

/** 中国象棋快照里每一步的信息（播报“吃车”“当头炮”等用） */
export function xiangqiMoveInfos(game: Pick<OnlineGame, 'startFen' | 'moves'>): XiangqiMoveInfo[] {
  let position = parseFen(game.startFen);
  const infos: XiangqiMoveInfo[] = [];
  for (const ucci of game.moves) {
    const parsed = parseUcci(ucci);
    if (!parsed) break;
    const piece = position.board[parsed.from];
    const captured = position.board[parsed.to];
    const result = applyMove(position, parsed.from, parsed.to);
    if (!piece || !result.ok) break;
    infos.push({
      color: piece.color,
      pieceType: piece.type,
      from: parsed.from,
      to: parsed.to,
      capturedType: captured?.type ?? null,
      givesCheck: result.givesCheck,
    });
    position = result.position;
  }
  return infos;
}

/** 最后一步的提示音类型 */
export function lastMoveCue(game: OnlineGame): 'move' | 'capture' | 'check' {
  if (game.moves.length === 0) return 'move';
  if (variantOf(game) === 'chess') {
    const { chess, history } = replayChess(game.moves);
    if (chess.inCheck()) return 'check';
    return history[history.length - 1]?.captured ? 'capture' : 'move';
  }
  const after = replay(game);
  if (after.givesCheck) return 'check';
  const before = replay({ startFen: game.startFen, moves: game.moves.slice(0, -1) });
  return after.lastMove && before.position.board[after.lastMove.to] ? 'capture' : 'move';
}

/** 在快照上走一步，返回新快照（不修改原对象） */
export function playMove(game: OnlineGame, from: number, to: number): MoveOutcome {
  if (game.result) return { ok: false, message: '对局已经结束' };
  const state = replay(game);
  const captured = state.position.board[to] !== null;
  const result = applyMove(state.position, from, to);
  if (!result.ok) return { ok: false, message: result.message };
  const moves = [...game.moves, result.ucci];
  const next: ReplayState = {
    position: result.position,
    hashes: [...state.hashes, hashPosition(result.position)],
    lastMove: { from, to },
    givesCheck: result.givesCheck,
  };
  return {
    ok: true,
    notation: result.notation,
    captured,
    givesCheck: result.givesCheck,
    game: {
      ...game,
      moves,
      notations: [...game.notations, result.notation],
      seq: game.seq + 1,
      result: boardResult(next),
    },
  };
}

/**
 * 悔棋需要撤回几步：轮到自己时（对方刚走完）撤两步，
 * 轮到对方时（自己刚走完）撤一步。返回 0 表示没法悔。
 */
export function undoCount(game: OnlineGame, requester: Color): number {
  if (game.result) return 0;
  const turn = turnOf(game);
  const count = turn === requester ? 2 : 1;
  return game.moves.length >= count ? count : 0;
}

export function takeBack(game: OnlineGame, count: number): OnlineGame {
  return {
    ...game,
    moves: game.moves.slice(0, game.moves.length - count),
    notations: game.notations.slice(0, game.notations.length - count),
    seq: game.seq + 1,
    result: null,
  };
}

export function finish(game: OnlineGame, result: OnlineResult): OnlineGame {
  return { ...game, result, seq: game.seq + 1 };
}

/** 再来一局：房主换颜色，红方先走 */
export function rematch(game: OnlineGame): OnlineGame {
  return newOnlineGame(opposite(game.hostColor), game.round + 1, game.seq + 1, variantOf(game));
}

/** 断线重连时合并双方快照 */
export function mergeGames(mine: OnlineGame, theirs: OnlineGame, iAmHost: boolean): OnlineGame {
  if (theirs.seq > mine.seq) return theirs;
  if (theirs.seq < mine.seq) return mine;
  return iAmHost ? mine : theirs;
}

export function resultText(result: OnlineResult, myColor: Color, variant: OnlineVariant = 'xiangqi'): string {
  const reasons: Record<OnlineEndReason, string> = {
    checkmate: variant === 'chess' ? '将死' : '绝杀',
    stalemate: variant === 'chess' ? '逼和' : '困毙',
    resign: '认输',
    'draw-agreed': '双方同意和棋',
    repetition: '重复局面判和',
    'no-capture': '六十回合无吃子判和',
    'bare-kings': '只剩将帅判和',
    'fifty-move': '五十回合规则判和',
    insufficient: '子力不足判和',
  };
  if (!result.winner) return `和棋 · ${reasons[result.reason]}`;
  const won = result.winner === myColor;
  if (result.reason === 'resign') return won ? '对方认输，你赢了！' : '你认输了';
  return `${won ? '你赢了' : '你输了'} · ${reasons[result.reason]}`;
}

/** 生成 6 位数字联机码 */
export function makeRoomCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(100000 + ((bytes[0] ?? 0) % 900000));
}

export function normalizeCode(input: string): string {
  return input.replace(/\D/g, '').slice(0, 6);
}
