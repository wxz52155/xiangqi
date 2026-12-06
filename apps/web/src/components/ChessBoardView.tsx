import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Chessboard, defaultPieces, type PieceRenderObject } from 'react-chessboard';
import { Chess } from 'chess.js';
import { PIECE_NAMES, PROMOTION_PIECES, legalTargets, needsPromotion, type ChessColor, type PromotionPiece } from '../lib/chess/rules';

interface ChessBoardViewProps {
  id: string;
  fen: string;
  orientation: ChessColor;
  /** 当前允许哪一方走子；null 表示只看不能动 */
  movable: ChessColor | null;
  onMove: (from: string, to: string, promotion?: PromotionPiece) => boolean;
  lastMove?: { from: string; to: string } | null;
  checkSquare?: string | null;
  /** 面对面模式：黑方棋子倒过来，坐对面的人看着是正的 */
  flipBlack?: boolean;
}

const LIGHT = '#f1e1c1';
const DARK = '#c49a6c';

const flippedPieces: PieceRenderObject = Object.fromEntries(
  Object.entries(defaultPieces).map(([key, render]) => [
    key,
    key.startsWith('b')
      ? (props?: Parameters<typeof render>[0]) => (
          <div style={{ width: '100%', height: '100%', transform: 'rotate(180deg)' }}>{render(props)}</div>
        )
      : render,
  ]),
);

export function ChessBoardView({
  id,
  fen,
  orientation,
  movable,
  onMove,
  lastMove = null,
  checkSquare = null,
  flipBlack = false,
}: ChessBoardViewProps) {
  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);
  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string; color: ChessColor } | null>(null);

  useEffect(() => {
    setSelected(null);
    setPromotion(null);
  }, [fen, movable]);

  const canMove = movable !== null && chess.turn() === movable;
  const targets = useMemo(() => (selected && canMove ? legalTargets(chess, selected) : []), [canMove, chess, selected]);

  const attempt = (from: string, to: string): boolean => {
    if (!canMove) return false;
    if (!legalTargets(chess, from).includes(to)) return false;
    if (needsPromotion(chess, from, to)) {
      setPromotion({ from, to, color: chess.turn() });
      setSelected(null);
      return false;
    }
    setSelected(null);
    return onMove(from, to);
  };

  const squareStyles = useMemo(() => {
    const styles: Record<string, CSSProperties> = {};
    if (lastMove) {
      styles[lastMove.from] = { background: 'rgba(235, 200, 60, 0.42)' };
      styles[lastMove.to] = { background: 'rgba(235, 200, 60, 0.55)' };
    }
    if (checkSquare) {
      styles[checkSquare] = {
        background: 'radial-gradient(circle, rgba(230, 40, 30, 0.95) 0%, rgba(230, 40, 30, 0.55) 45%, transparent 75%)',
      };
    }
    if (selected) styles[selected] = { ...styles[selected], boxShadow: 'inset 0 0 0 4px rgba(30, 110, 220, 0.85)' };
    for (const square of targets) {
      const occupied = chess.get(square as never);
      styles[square] = {
        ...styles[square],
        background: occupied
          ? 'radial-gradient(circle, transparent 58%, rgba(30, 110, 220, 0.55) 60%)'
          : 'radial-gradient(circle, rgba(30, 110, 220, 0.55) 18%, transparent 21%)',
        cursor: 'pointer',
      };
    }
    return styles;
  }, [checkSquare, chess, lastMove, selected, targets]);

  return (
    <div className="chess-board" data-testid="chess-board" data-fen={fen}>
      <Chessboard
        options={{
          id,
          position: fen,
          boardOrientation: orientation === 'w' ? 'white' : 'black',
          pieces: flipBlack ? flippedPieces : defaultPieces,
          lightSquareStyle: { backgroundColor: LIGHT },
          darkSquareStyle: { backgroundColor: DARK },
          squareStyles,
          boardStyle: { borderRadius: '10px', overflow: 'hidden', boxShadow: '0 1px 2px rgba(20, 24, 28, 0.08), 0 10px 24px rgba(20, 24, 28, 0.08)' },
          animationDurationInMs: 180,
          allowDrawingArrows: false,
          canDragPiece: ({ piece }) => canMove && piece.pieceType.startsWith(movable ?? '-'),
          onPieceDrop: ({ sourceSquare, targetSquare }) => (targetSquare ? attempt(sourceSquare, targetSquare) : false),
          onSquareClick: ({ square, piece }) => {
            if (!canMove) return;
            if (selected && targets.includes(square)) {
              attempt(selected, square);
              return;
            }
            if (piece && piece.pieceType.startsWith(chess.turn())) {
              setSelected(square === selected ? null : square);
            } else {
              setSelected(null);
            }
          },
        }}
      />
      {promotion && (
        <div className="chess-promotion" role="dialog" aria-label="选择升变棋子">
          <p>兵升变为：</p>
          <div className="chess-promotion-options">
            {PROMOTION_PIECES.map((piece) => {
              const key = `${promotion.color}${piece.toUpperCase()}`;
              const render = defaultPieces[key];
              return (
                <button
                  key={piece}
                  type="button"
                  aria-label={PIECE_NAMES[piece]}
                  data-testid={`promote-${piece}`}
                  onClick={() => {
                    const { from, to } = promotion;
                    setPromotion(null);
                    onMove(from, to, piece);
                  }}
                >
                  {render?.()}
                  <span>{PIECE_NAMES[piece]}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setPromotion(null)}>
            取消
          </button>
        </div>
      )}
    </div>
  );
}
