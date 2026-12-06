import type { Color } from '@qilian/xiangqi';
import { useSettingsStore } from '../stores/settings';

/**
 * 音效与语音播报（和电视版共用同一套声音）：
 * - 木质落子 / 吃子 / 将军 / 终局音
 * - 语音由 tools/tv-voices/generate.py 用 Kokoro（Apache-2.0）合成，先手方男声、后手方女声
 * 文件在 public/sounds/*.mp3，按需加载并缓存解码结果。
 */

export type SfxName = 'piece_move' | 'piece_capture' | 'piece_select' | 'check' | 'finish' | 'error';

let audioContext: AudioContext | null = null;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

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
        const response = await fetch(`${import.meta.env.BASE_URL}sounds/${name}.mp3`);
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

function playBuffer(name: string, volume: number, delayMs = 0): void {
  void load(name).then((buffer) => {
    const ctx = context();
    if (!buffer || !ctx) return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.buffer = buffer;
    source.connect(gain).connect(ctx.destination);
    source.start(ctx.currentTime + delayMs / 1000);
  });
}

/** 进入对局页时预加载常用声音，第一步就不会卡 */
export function preloadSounds(voiceKeys: string[] = []): void {
  const settings = useSettingsStore.getState();
  if (!settings.sound) return;
  for (const name of ['piece_move', 'piece_capture', 'piece_select', 'check', 'finish', 'error']) void load(name);
  if (settings.voice) {
    for (const key of voiceKeys) {
      void load(`voice_${key}_m`);
      void load(`voice_${key}_f`);
    }
  }
}

export function sfx(name: SfxName, volume = 0.9): void {
  if (!useSettingsStore.getState().sound) return;
  playBuffer(name, volume);
}

/** 播一句语音。first=true 用男声（红方/白方），否则女声；稍微延后，落在木头声之后 */
let lastVoiceAt = 0;
export function say(key: string, first = true, delayMs = 130): void {
  const settings = useSettingsStore.getState();
  if (!settings.sound || !settings.voice) return;
  // 两句话挤在一起会听不清，间隔太近的只保留第一句
  const now = Date.now();
  if (now - lastVoiceAt < 400) return;
  lastVoiceAt = now;
  playBuffer(`voice_${key}_${first ? 'm' : 'f'}`, 1, delayMs);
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

// ===== 中国象棋播报 =====

export const XIANGQI_VOICES = [
  'check', 'check2', 'mate', 'stalemate',
  'eat_rook', 'eat_knight', 'eat_cannon', 'eat_bishop', 'eat_advisor', 'eat_pawn',
  'out_rook', 'out_knight', 'center_cannon', 'out_cannon', 'out_bishop', 'out_advisor', 'out_pawn',
  'cross_river', 'king_move', 'start', 'win', 'lose', 'draw', 'red_win', 'black_win', 'resign', 'undo',
];

export interface XiangqiMoveInfo {
  color: Color;
  pieceType: string;
  from: number;
  to: number;
  capturedType: string | null;
  givesCheck: boolean;
}

const EAT_KEY: Record<string, string> = {
  R: 'eat_rook',
  N: 'eat_knight',
  C: 'eat_cannon',
  B: 'eat_bishop',
  A: 'eat_advisor',
  P: 'eat_pawn',
};

const OUT_KEY: Record<string, string> = {
  R: 'out_rook',
  N: 'out_knight',
  C: 'out_cannon',
  B: 'out_bishop',
  A: 'out_advisor',
  P: 'out_pawn',
  K: 'king_move',
};

const fileOf = (square: number) => square % 9;
const rankOf = (square: number) => Math.floor(square / 9);

function crossedRiver(color: Color, from: number, to: number): boolean {
  return color === 'r' ? rankOf(from) <= 4 && rankOf(to) >= 5 : rankOf(from) >= 5 && rankOf(to) <= 4;
}

/**
 * 一步象棋落下后的声音：木头声 + 按优先级挑一句播报。
 * @param history 这步之前的着法（判断“第一次出车”“连续将军”等）
 * @param end 这步之后的终局情况（没结束传 null）
 */
export function announceXiangqiMove(
  move: XiangqiMoveInfo,
  history: readonly XiangqiMoveInfo[],
  end: { winner: Color | null; reason: string } | null,
): void {
  const first = move.color === 'r';
  if (end?.reason === 'checkmate') {
    sfx('piece_capture');
    sfx('check', 0.7);
    say('mate', first);
    vibrateMove('check');
    return;
  }
  if (end?.reason === 'stalemate') {
    sfx('piece_move');
    say('stalemate', first);
    return;
  }
  if (move.givesCheck) {
    sfx(move.capturedType ? 'piece_capture' : 'piece_move');
    sfx('check', 0.6);
    const previousOwn = history[history.length - 2];
    say(previousOwn?.color === move.color && previousOwn.givesCheck ? 'check2' : 'check', first);
    vibrateMove('check');
    return;
  }
  if (move.capturedType) {
    sfx('piece_capture');
    const key = EAT_KEY[move.capturedType];
    if (key) say(key, first);
    vibrateMove('capture');
    return;
  }
  sfx('piece_move');
  vibrateMove('move');
  const type = move.pieceType;
  const sameType = history.filter((item) => item.color === move.color && item.pieceType === type);
  if (type === 'C' && fileOf(move.to) === 4 && fileOf(move.from) !== 4 && !sameType.some((item) => fileOf(item.to) === 4)) {
    say('center_cannon', first);
  } else if (type === 'P' && crossedRiver(move.color, move.from, move.to)) {
    say('cross_river', first);
  } else if (sameType.length === 0 && OUT_KEY[type]) {
    say(OUT_KEY[type]!, first);
  }
}

/** 终局语音：vsAi 时按“我”的胜负播，双人对战按红黑播 */
export function announceXiangqiEnd(
  end: { winner: Color | null; reason: string },
  options: { me?: Color; delayMs?: number } = {},
): void {
  const delay = options.delayMs ?? 1100;
  window.setTimeout(() => {
    sfx('finish', 0.8);
    if (!end.winner) say('draw', true, 200);
    else if (options.me) say(end.winner === options.me ? 'win' : 'lose', options.me === 'r', 200);
    else say(end.winner === 'r' ? 'red_win' : 'black_win', end.winner === 'r', 200);
  }, delay);
}

// ===== 国际象棋播报 =====

export const CHESS_VOICES = [
  'check', 'check2', 'chess_mate', 'chess_stalemate', 'chess_castle', 'chess_promote', 'chess_en_passant',
  'chess_eat_queen', 'chess_eat_rook', 'eat_knight', 'eat_bishop', 'eat_pawn', 'chess_queen_out',
  'win', 'lose', 'draw', 'chess_white_win', 'black_win', 'resign',
];

export interface ChessMoveInfo {
  color: 'w' | 'b';
  piece: string;
  captured?: string;
  flags: string;
  promotion?: string;
  san: string;
}

const CHESS_EAT_KEY: Record<string, string> = {
  q: 'chess_eat_queen',
  r: 'chess_eat_rook',
  n: 'eat_knight',
  b: 'eat_bishop',
  p: 'eat_pawn',
};

export function announceChessMove(move: ChessMoveInfo, history: readonly ChessMoveInfo[], ended: 'mate' | 'stalemate' | null): void {
  const first = move.color === 'w';
  const check = move.san.includes('+') || move.san.includes('#');
  if (ended === 'mate') {
    sfx('piece_capture');
    sfx('check', 0.7);
    say('chess_mate', first);
    vibrateMove('check');
    return;
  }
  if (ended === 'stalemate') {
    sfx('piece_move');
    say('chess_stalemate', first);
    return;
  }
  if (check) {
    sfx(move.captured ? 'piece_capture' : 'piece_move');
    sfx('check', 0.6);
    const previousOwn = history[history.length - 2];
    const ownCheckBefore = previousOwn && (previousOwn.san.includes('+') || previousOwn.san.includes('#'));
    say(ownCheckBefore ? 'check2' : 'check', first);
    vibrateMove('check');
    return;
  }
  if (move.promotion) {
    sfx(move.captured ? 'piece_capture' : 'piece_move');
    say('chess_promote', first);
    return;
  }
  if (move.flags.includes('k') || move.flags.includes('q')) {
    sfx('piece_move');
    window.setTimeout(() => sfx('piece_move', 0.7), 140);
    say('chess_castle', first, 260);
    return;
  }
  if (move.flags.includes('e')) {
    sfx('piece_capture');
    say('chess_en_passant', first);
    return;
  }
  if (move.captured) {
    sfx('piece_capture');
    const key = CHESS_EAT_KEY[move.captured];
    if (key) say(key, first);
    vibrateMove('capture');
    return;
  }
  sfx('piece_move');
  vibrateMove('move');
  if (move.piece === 'q' && !history.some((item) => item.color === move.color && item.piece === 'q')) {
    say('chess_queen_out', first);
  }
}

export function announceChessEnd(
  result: { winner: 'w' | 'b' | null; reason: string },
  options: { me?: 'w' | 'b'; delayMs?: number } = {},
): void {
  const delay = options.delayMs ?? 1100;
  window.setTimeout(() => {
    sfx('finish', 0.8);
    if (!result.winner) say('draw', true, 200);
    else if (options.me) say(result.winner === options.me ? 'win' : 'lose', options.me === 'w', 200);
    else say(result.winner === 'w' ? 'chess_white_win' : 'black_win', result.winner === 'w', 200);
  }, delay);
}
