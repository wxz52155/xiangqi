import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { boardEnd, checkedKingSquare, chessResultText, needsPromotion, replayChess, toPgn, tryMove, uciOf } from './rules';
import { isValidGame, newOnlineGame, playUci, rematch, turnOf, undoCount, lastMoveCue } from '../onlineGame';

describe('chess rules helpers', () => {
  it('replays UCI moves and reports SAN', () => {
    const { chess, history } = replayChess(['e2e4', 'e7e5', 'g1f3']);
    expect(history.map((move) => move.san)).toEqual(['e4', 'e5', 'Nf3']);
    expect(chess.turn()).toBe('b');
  });

  it("detects fool's mate", () => {
    const { chess } = replayChess(['f2f3', 'e7e5', 'g2g4', 'd8h4']);
    expect(boardEnd(chess)).toEqual({ winner: 'b', reason: 'checkmate' });
    expect(checkedKingSquare(chess)).toBe('e1');
    expect(chessResultText({ winner: 'b', reason: 'checkmate' }, 'w')).toContain('你输了');
  });

  it('handles castling, en passant and promotion', () => {
    const castle = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    expect(tryMove(castle, 'e1', 'g1')?.san).toBe('O-O');

    const ep = replayChess(['e2e4', 'a7a6', 'e4e5', 'd7d5']).chess;
    expect(tryMove(ep, 'e5', 'd6')?.flags).toContain('e');

    const promo = new Chess('8/P7/8/8/8/8/8/k6K w - - 0 1');
    expect(needsPromotion(promo, 'a7', 'a8')).toBe(true);
    const move = tryMove(promo, 'a7', 'a8', 'n');
    expect(move && uciOf(move)).toBe('a7a8n');
  });

  it('rejects illegal moves without throwing', () => {
    const chess = new Chess();
    expect(tryMove(chess, 'e2', 'e5')).toBeNull();
    expect(() => replayChess(['e2e5'])).toThrow();
  });

  it('detects stalemate and insufficient material', () => {
    expect(boardEnd(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toEqual({ winner: null, reason: 'stalemate' });
    expect(boardEnd(new Chess('7k/8/6K1/8/8/8/8/8 b - - 0 1'))).toEqual({ winner: null, reason: 'insufficient' });
  });

  it('exports PGN with result', () => {
    const pgn = toPgn(['e2e4', 'e7e5'], { White: '我', Black: 'Stockfish' }, { winner: 'w', reason: 'resign' });
    expect(pgn).toContain('[White "我"]');
    expect(pgn).toContain('1. e4 e5');
    expect(pgn.trim().endsWith('1-0')).toBe(true);
  });
});

describe('online chess variant', () => {
  it('plays, validates and swaps sides', () => {
    let game = newOnlineGame('r', 1, 0, 'chess');
    expect(turnOf(game)).toBe('r');
    for (const uci of ['f2f3', 'e7e5', 'g2g4']) {
      const result = playUci(game, uci);
      if (!result.ok) throw new Error(result.message);
      game = result.game;
    }
    expect(game.notations).toEqual(['f3', 'e5', 'g4']);
    expect(undoCount(game, 'b')).toBe(2);
    const mate = playUci(game, 'd8h4');
    expect(mate.ok && mate.game.result).toEqual({ winner: 'b', reason: 'checkmate' });
    expect(mate.ok && lastMoveCue(mate.game)).toBe('check');
    expect(isValidGame(game)).toBe(true);
    expect(isValidGame({ ...game, moves: ['e2e5'] })).toBe(false);
    const next = rematch(game);
    expect(next.variant).toBe('chess');
    expect(next.hostColor).toBe('b');
  });

  it('rejects illegal online chess moves', () => {
    const game = newOnlineGame('r', 1, 0, 'chess');
    expect(playUci(game, 'e2e5').ok).toBe(false);
  });
});
