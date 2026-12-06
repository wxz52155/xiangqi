import type { ChessColor, ChessResult } from './rules';

export type ChessMode = 'ai' | 'human' | 'face' | 'online';

export const CHESS_MODE_NAME: Record<ChessMode, string> = {
  ai: '人机对战',
  human: '双人同屏',
  face: '面对面',
  online: '联机对战',
};

/** 一盘国际象棋记录（只存 UCI 着法，局面随时可以重放出来） */
export interface ChessRecord {
  id: string;
  mode: ChessMode;
  /** 人机/联机时“我”执哪方 */
  playerColor: ChessColor;
  level?: number;
  moves: string[];
  san: string[];
  result: ChessResult | null;
  startedAt: string;
  endedAt?: string;
}

const HISTORY_KEY = 'nanpo-chess-history';
const CURRENT_KEY = 'nanpo-chess-current';
const MAX_RECORDS = 300;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 存储满了或隐私模式，忽略
  }
}

export function newRecordId(): string {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

export function listChessRecords(): ChessRecord[] {
  const records = read<ChessRecord[]>(HISTORY_KEY, []);
  return Array.isArray(records) ? records : [];
}

export function getChessRecord(id: string): ChessRecord | null {
  return listChessRecords().find((record) => record.id === id) ?? null;
}

/** 保存（或更新同 id 的）已结束对局，最新的排在前面 */
export function saveChessRecord(record: ChessRecord): void {
  if (record.moves.length === 0) return;
  const rest = listChessRecords().filter((item) => item.id !== record.id);
  write(HISTORY_KEY, [record, ...rest].slice(0, MAX_RECORDS));
}

export function deleteChessRecord(id: string): void {
  write(
    HISTORY_KEY,
    listChessRecords().filter((record) => record.id !== id),
  );
}

export function loadCurrentChess(): ChessRecord | null {
  const record = read<ChessRecord | null>(CURRENT_KEY, null);
  return record && Array.isArray(record.moves) ? record : null;
}

export function saveCurrentChess(record: ChessRecord | null): void {
  write(CURRENT_KEY, record);
}
