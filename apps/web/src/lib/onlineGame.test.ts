import { describe, expect, it } from 'vitest';
import { parseUcci } from '@qilian/xiangqi';
import {
  colorOf,
  isValidGame,
  mergeGames,
  newOnlineGame,
  normalizeCode,
  makeRoomCode,
  playMove,
  rematch,
  replay,
  takeBack,
  undoCount,
  type OnlineGame,
} from './onlineGame';

function play(game: OnlineGame, ...uccis: string[]): OnlineGame {
  let next = game;
  for (const ucci of uccis) {
    const move = parseUcci(ucci)!;
    const result = playMove(next, move.from, move.to);
    if (!result.ok) throw new Error(`${ucci}: ${result.message}`);
    next = result.game;
  }
  return next;
}

describe('online game snapshot', () => {
  it('assigns colours to host and guest', () => {
    const game = newOnlineGame('b');
    expect(colorOf(game, true)).toBe('b');
    expect(colorOf(game, false)).toBe('r');
  });

  it('plays legal moves and rejects illegal ones', () => {
    const game = play(newOnlineGame('r'), 'h2e2', 'h9g7');
    expect(game.moves).toEqual(['h2e2', 'h9g7']);
    expect(game.notations[0]).toBe('炮二平五');
    expect(game.seq).toBe(2);
    const bad = playMove(game, parseUcci('a0a5')!.from, parseUcci('a0a5')!.to);
    expect(bad.ok).toBe(false);
  });

  it('detects checkmate', () => {
    const start = { ...newOnlineGame('r'), startFen: '3k5/9/9/9/9/9/9/9/8R/4K4 w - - 0 1' };
    const game = play(start, 'i1d1');
    expect(replay(game).givesCheck).toBe(true);
    expect(game.result).toEqual({ winner: 'r', reason: 'checkmate' });
    expect(playMove(game, 0, 1).ok).toBe(false);
  });

  it('computes undo counts for the requester', () => {
    const start = newOnlineGame('r');
    expect(undoCount(start, 'r')).toBe(0);
    const one = play(start, 'h2e2');
    expect(undoCount(one, 'r')).toBe(1); // 红刚走完，轮到黑
    expect(undoCount(one, 'b')).toBe(0); // 黑还没走过
    const two = play(one, 'h9g7');
    expect(undoCount(two, 'r')).toBe(2);
    expect(takeBack(two, 2).moves).toEqual([]);
  });

  it('merges snapshots by sequence number, host wins ties', () => {
    const a = play(newOnlineGame('r'), 'h2e2');
    const b = play(a, 'h9g7');
    expect(mergeGames(a, b, true)).toBe(b);
    expect(mergeGames(b, a, false)).toBe(b);
    const tie = { ...b, moves: ['b2e2', 'h9g7'], notations: ['炮八平五', '马8进7'] };
    expect(mergeGames(b, tie, true)).toBe(b);
    expect(mergeGames(b, tie, false)).toBe(tie);
  });

  it('validates incoming snapshots', () => {
    expect(isValidGame(play(newOnlineGame('r'), 'h2e2'))).toBe(true);
    expect(isValidGame({ ...newOnlineGame('r'), moves: ['a0a9'] })).toBe(false);
    expect(isValidGame(null)).toBe(false);
  });

  it('swaps sides on rematch', () => {
    const next = rematch(play(newOnlineGame('r'), 'h2e2'));
    expect(next.hostColor).toBe('b');
    expect(next.round).toBe(2);
    expect(next.moves).toEqual([]);
  });

  it('makes six digit codes', () => {
    for (let i = 0; i < 50; i += 1) expect(makeRoomCode()).toMatch(/^\d{6}$/);
    expect(normalizeCode(' 12-34 56 7')).toBe('123456');
  });
});
