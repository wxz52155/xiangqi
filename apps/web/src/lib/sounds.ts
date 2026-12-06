import { generatePseudoMoves, getKingSquare, type Color, type Position } from '@qilian/xiangqi';
import { useSettingsStore } from '../stores/settings';
import { SFX_BANK } from './sfxBank';

/**
 * 音效：用户提供的「棋类搞笑音效合集」（喜剧拟音 + 中文喊话）。
 * - 每个事件有主音效和 1~2 条备选，随机挑一条，同一事件不连续重复；
 * - 设置里关掉「语音」时改播同事件的纯拟音；
 * 文件在 public/sounds/{xq,ch}/，事件表见 lib/sfxBank.ts（tools/sfx/build_bank.py 生成）。
 */

export type SfxGame = 'xiangqi' | 'chess';
type Bank = typeof SFX_BANK;
export type XiangqiEvent = keyof Bank['xiangqi'];
export type ChessEvent = keyof Bank['chess'];
type Entry = { clips: readonly string[]; foley: string };

let audioContext: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();
const lastPicked = new Map<string, string>();
let lastPlayAt = 0;
let current: AudioBufferSourceNode | null = null;

function entryOf(game: SfxGame, event: string): Entry | undefined {
  return (SFX_BANK[game] as unknown as Record<string, Entry>)[event];
}

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioContext) audioContext = new Ctor();
  if (audioContext.state === 'suspended') void audioContext.resume().catch(() => undefined);
  return audioContext;
}

function load(name: string): Promise<AudioBuffer | null> {
  let cached = buffers.get(name);
  if (!cached) {
    cached = (async () => {
      const ctx = context();
      if (!ctx) return null;
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}sounds/${name.slice(0, 2)}/${name}.mp3`);
        if (!response.ok) return null;
        return await ctx.decodeAudioData(await response.arrayBuffer());
      } catch {
        return null;
      }
    })();
    buffers.set(name, cached);
  }
  return cached;
}

function playFile(name: string, delayMs = 0, volume = 1): void {
  void load(name).then((buffer) => {
    const ctx = context();
    if (!buffer || !ctx) return;
    // 一次只播一条：新的喊话盖过上一条，避免两句话叠在一起听不清
    try {
      current?.stop();
    } catch {
      // ignore
    }
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.buffer = buffer;
    source.connect(gain).connect(ctx.destination);
    source.start(ctx.currentTime + delayMs / 1000);
    current = source;
  });
}

function pick(game: SfxGame, event: string): string | null {
  const entry = entryOf(game, event);
  if (!entry) return null;
  if (!useSettingsStore.getState().voice) return entry.foley;
  const clips = entry.clips;
  if (clips.length === 1) return clips[0]!;
  const key = `${game}:${event}`;
  // 主音效概率高一点，备选随机；同一事件不连续播同一条
  const pool = clips.filter((clip) => clip !== lastPicked.get(key));
  const choice =
    pool.includes(clips[0]!) && Math.random() < 0.45 ? clips[0]! : pool[Math.floor(Math.random() * pool.length)]!;
  lastPicked.set(key, choice);
  return choice;
}

/** 播放一个音效事件 */
export function playEvent(game: SfxGame, event: XiangqiEvent | ChessEvent, delayMs = 0): void {
  if (!useSettingsStore.getState().sound) return;
  const name = pick(game, event);
  if (!name) return;
  lastPlayAt = Date.now() + delayMs;
  playFile(name, delayMs);
}

/** 选子 / 取消这类高频操作只播短拟音，不喊话 */
export function playTick(game: SfxGame, event: 'select' | 'cancel_select'): void {
  if (!useSettingsStore.getState().sound) return;
  // 刚播过喊话就别打断它
  if (Date.now() - lastPlayAt < 900) return;
  const entry = entryOf(game, event);
  if (entry) playFile(entry.foley, 0, 0.8);
}

/** 进入对局页时预加载常用音效，第一步就不会卡 */
export function preloadSounds(game: SfxGame): void {
  const settings = useSettingsStore.getState();
  if (!settings.sound) return;
  const common =
    game === 'xiangqi'
      ? ['move_horse', 'move_rook', 'move_pawn', 'move_cannon_setup', 'capture', 'check', 'select', 'opponent_move', 'game_start']
      : ['move_pawn', 'move_knight', 'move_bishop', 'capture', 'check', 'select', 'opponent_move', 'game_start'];
  for (const event of common) {
    const entry = entryOf(game, event);
    if (!entry) continue;
    if (settings.voice) entry.clips.forEach((clip) => void load(clip));
    void load(entry.foley);
  }
}

export function vibrateMove(kind: 'move' | 'capture' | 'check' | 'error'): void {
  if (!useSettingsStore.getState().haptics) return;
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    navigator.vibrate(kind === 'check' ? [20, 40, 20] : kind === 'error' ? [20, 30, 20] : 10);
  } catch {
    // ignore
  }
}

// ===== 中国象棋 =====

export interface XiangqiMoveInfo {
  color: Color;
  pieceType: string;
  from: number;
  to: number;
  capturedType: string | null;
  givesCheck: boolean;
}

const rankOf = (square: number) => Math.floor(square / 9);
const fileOf = (square: number) => square % 9;

function crossedRiver(color: Color, from: number, to: number): boolean {
  return color === 'r' ? rankOf(from) <= 4 && rankOf(to) >= 5 : rankOf(from) >= 5 && rankOf(to) <= 4;
}

/** 走完这步后，有几枚棋子同时在将对方（>=2 为双将） */
export function countCheckers(position: Position, mover: Color): number {
  const king = getKingSquare(position.board, mover === 'r' ? 'b' : 'r');
  if (king === null) return 0;
  return new Set(generatePseudoMoves(position, mover).filter((m) => m.to === king).map((m) => m.from)).size;
}

/**
 * 走不了的原因是不是“蹩马腿 / 塞象眼”：几何上是马、象的走法，但中间被挡住。
 * 用于把“这步不行”换成“卡住了”。
 */
export function isBlockedLeg(position: Position, from: number, to: number): boolean {
  const piece = position.board[from];
  if (!piece || (piece.type !== 'N' && piece.type !== 'B')) return false;
  const df = fileOf(to) - fileOf(from);
  const dr = rankOf(to) - rankOf(from);
  if (piece.type === 'N') {
    const isL = (Math.abs(df) === 1 && Math.abs(dr) === 2) || (Math.abs(df) === 2 && Math.abs(dr) === 1);
    if (!isL) return false;
    const leg = Math.abs(df) === 2 ? from + Math.sign(df) : from + 9 * Math.sign(dr);
    return position.board[leg] !== null;
  }
  if (Math.abs(df) !== 2 || Math.abs(dr) !== 2) return false;
  const eye = from + Math.sign(df) + 9 * Math.sign(dr);
  return position.board[eye] !== null;
}

const XQ_MOVE: Record<string, XiangqiEvent> = {
  K: 'move_king',
  A: 'move_advisor',
  B: 'move_elephant',
  N: 'move_horse',
  R: 'move_rook',
  C: 'move_cannon_setup',
  P: 'move_pawn',
};

const XQ_CAPTURE: Record<string, XiangqiEvent> = {
  R: 'capture_rook',
  C: 'capture_cannon',
  N: 'capture_horse',
  P: 'capture_pawn',
};

/**
 * 一步象棋落下后的音效（一步只播一条）。
 * @param history 这步之前的着法
 * @param end 这步之后的终局（没结束传 null）
 * @param options.byOpponent 对手（AI / 联机对方）走的：普通走子有时改喊“对方走了 / 轮到你啦”
 * @param options.checkers 这步之后将军的棋子数（>=2 为双将）
 */
export function announceXiangqiMove(
  move: XiangqiMoveInfo,
  history: readonly XiangqiMoveInfo[],
  end: { winner: Color | null; reason: string } | null,
  options: { byOpponent?: boolean; checkers?: number } = {},
): void {
  vibrateMove(move.givesCheck ? 'check' : move.capturedType ? 'capture' : 'move');
  if (end?.reason === 'checkmate') return playEvent('xiangqi', 'checkmate');
  if (end?.reason === 'stalemate') return playEvent('xiangqi', 'stalemate');
  if (move.givesCheck) {
    if ((options.checkers ?? 1) >= 2) return playEvent('xiangqi', 'double_check');
    // 炮将军时有时喊“开炮！/ 隔山打牛！”
    if (move.pieceType === 'C' && Math.random() < 0.5) return playEvent('xiangqi', 'move_cannon_fire');
    return playEvent('xiangqi', 'check');
  }
  const previous = history[history.length - 1];
  if (move.capturedType) {
    // 对方刚吃了我的子，我在同一格吃回同样的子：兑子
    if (previous && previous.to === move.to && previous.capturedType === move.capturedType) {
      return playEvent('xiangqi', 'exchange');
    }
    return playEvent('xiangqi', XQ_CAPTURE[move.pieceType] ?? 'capture');
  }
  if (previous?.givesCheck && previous.color !== move.color) return playEvent('xiangqi', 'respond_check');
  if (move.pieceType === 'P' && crossedRiver(move.color, move.from, move.to)) {
    return playEvent('xiangqi', 'pawn_cross_river');
  }
  if (options.byOpponent && Math.random() < 0.4) return playEvent('xiangqi', 'opponent_move');
  playEvent('xiangqi', XQ_MOVE[move.pieceType] ?? 'place');
}

/** 终局：有“我”时按胜负喊，双人同屏统一喊“赢啦” */
export function announceEnd(
  game: SfxGame,
  end: { winner: string | null; reason: string },
  options: { me?: string; delayMs?: number } = {},
): void {
  const delay = options.delayMs ?? 1400;
  const event: XiangqiEvent = !end.winner ? 'draw' : options.me && end.winner !== options.me ? 'lose' : 'win';
  playEvent(game, event, delay);
}

// ===== 国际象棋 =====

export interface ChessMoveInfo {
  color: 'w' | 'b';
  piece: string;
  captured?: string;
  flags: string;
  promotion?: string;
  san: string;
}

const CH_MOVE: Record<string, ChessEvent> = {
  k: 'move_king',
  q: 'move_queen',
  r: 'move_rook',
  b: 'move_bishop',
  n: 'move_knight',
  p: 'move_pawn',
};

export function announceChessMove(
  move: ChessMoveInfo,
  ended: 'mate' | 'stalemate' | null,
  options: { byOpponent?: boolean } = {},
): void {
  const check = move.san.includes('+') || move.san.includes('#');
  vibrateMove(check ? 'check' : move.captured ? 'capture' : 'move');
  if (ended === 'mate') return playEvent('chess', 'checkmate');
  if (ended === 'stalemate') return playEvent('chess', 'stalemate');
  if (check) return playEvent('chess', 'check');
  if (move.promotion) return playEvent('chess', move.promotion === 'q' ? 'promote_queen' : 'promote_other');
  if (move.flags.includes('k')) return playEvent('chess', 'castle_kingside');
  if (move.flags.includes('q')) return playEvent('chess', 'castle_queenside');
  if (move.flags.includes('e')) return playEvent('chess', 'en_passant');
  if (move.captured) return playEvent('chess', 'capture');
  if (options.byOpponent && Math.random() < 0.4) return playEvent('chess', 'opponent_move');
  playEvent('chess', CH_MOVE[move.piece] ?? 'place');
}
