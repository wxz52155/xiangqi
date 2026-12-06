import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Copy, Trash2 } from 'lucide-react';
import { ChessBoardView } from '../components/ChessBoardView';
import { copyText } from '../lib/clipboard';
import { levelById } from '../lib/chess/engine';
import {
  CHESS_MODE_NAME,
  deleteChessRecord,
  getChessRecord,
  listChessRecords,
  type ChessRecord,
} from '../lib/chess/history';
import { CHESS_COLOR_NAME, checkedKingSquare, chessResultText, replayChess, toPgn, type ChessColor } from '../lib/chess/rules';

function perspective(record: ChessRecord): ChessColor | undefined {
  return record.mode === 'ai' || record.mode === 'online' ? record.playerColor : undefined;
}

function summary(record: ChessRecord): string {
  if (!record.result) return '未下完';
  return chessResultText(record.result, perspective(record));
}

function formatTime(value: string): string {
  try {
    return new Date(value).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return value;
  }
}

export function ChessHistoryPage() {
  const [records, setRecords] = useState(() => listChessRecords());

  return (
    <div className="page chess-history">
      <div className="page-heading">
        <h1>棋谱</h1>
        <p>下完的国际象棋对局（包括联机对局）保存在这台设备上，可以逐步复盘、复制 PGN。</p>
        <div className="segmented history-switch">
          <Link to="/history" role="button">中国象棋</Link>
          <button type="button" className="is-selected">国际象棋</button>
        </div>
      </div>
      {records.length === 0 ? (
        <section className="panel online-card">
          <p className="muted">还没有对局记录。下完一盘棋（包括认输、和棋）会自动保存在这里。</p>
          <Link to="/chess" className="btn btn-primary">
            去下一盘
          </Link>
        </section>
      ) : (
        <ul className="chess-record-list" data-testid="chess-records">
          {records.map((record) => (
            <li key={record.id} className="panel chess-record">
              <Link to={`/chess/review/${record.id}`} className="chess-record-main">
                <strong>{summary(record)}</strong>
                <span className="muted small">
                  {CHESS_MODE_NAME[record.mode]}
                  {record.mode === 'ai' ? ` · ${levelById(record.level ?? 2).name}` : ''}
                  {perspective(record) ? ` · 我执${CHESS_COLOR_NAME[record.playerColor]}` : ''} · {record.moves.length} 步 ·{' '}
                  {formatTime(record.endedAt ?? record.startedAt)}
                </span>
              </Link>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                aria-label="删除这盘棋"
                onClick={() => {
                  deleteChessRecord(record.id);
                  setRecords(listChessRecords());
                }}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ChessReviewPage() {
  const { id = '' } = useParams();
  const record = useMemo(() => getChessRecord(id), [id]);
  const [ply, setPly] = useState(() => record?.moves.length ?? 0);
  const [copied, setCopied] = useState(false);

  const view = useMemo(() => {
    if (!record) return null;
    const { chess, history } = replayChess(record.moves.slice(0, ply));
    const last = history[history.length - 1];
    return { fen: chess.fen(), last: last ? { from: last.from, to: last.to } : null, check: checkedKingSquare(chess) };
  }, [ply, record]);

  if (!record || !view) {
    return (
      <div className="page">
        <Link to="/chess/history" className="back-link">
          <ArrowLeft size={15} aria-hidden="true" />
          返回棋谱
        </Link>
        <p className="muted">找不到这盘棋，可能已经被删除了。</p>
      </div>
    );
  }

  const total = record.moves.length;
  const pgn = () =>
    toPgn(
      record.moves,
      {
        Event: `南坡象棋 · ${CHESS_MODE_NAME[record.mode]}`,
        Date: (record.endedAt ?? record.startedAt).slice(0, 10).replaceAll('-', '.'),
        White: record.mode === 'ai' ? (record.playerColor === 'w' ? '我' : 'Stockfish') : '白方',
        Black: record.mode === 'ai' ? (record.playerColor === 'b' ? '我' : 'Stockfish') : '黑方',
      },
      record.result,
    );

  return (
    <div className="page chess-review" data-testid="chess-review">
      <Link to="/chess/history" className="back-link">
        <ArrowLeft size={15} aria-hidden="true" />
        返回棋谱
      </Link>
      <div className="online-layout">
        <section className="online-board">
          <ChessBoardView
            id={`review-${record.id}`}
            fen={view.fen}
            orientation={record.mode === 'ai' || record.mode === 'online' ? record.playerColor : 'w'}
            movable={null}
            onMove={() => false}
            lastMove={view.last}
            checkSquare={view.check}
          />
          <div className="chess-review-controls">
            <button type="button" className="btn btn-ghost" onClick={() => setPly(0)} disabled={ply === 0} aria-label="回到开局">
              <ChevronFirst size={18} />
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setPly((p) => Math.max(0, p - 1))} disabled={ply === 0} aria-label="上一步" data-testid="review-prev">
              <ChevronLeft size={18} />
            </button>
            <span className="chess-review-ply">
              {ply} / {total}
            </span>
            <button type="button" className="btn btn-ghost" onClick={() => setPly((p) => Math.min(total, p + 1))} disabled={ply === total} aria-label="下一步" data-testid="review-next">
              <ChevronRight size={18} />
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setPly(total)} disabled={ply === total} aria-label="最后一步">
              <ChevronLast size={18} />
            </button>
          </div>
        </section>
        <aside className="panel online-side">
          <div className={`online-turn${record.result ? ' is-over' : ''}`}>{summary(record)}</div>
          <p className="muted small">
            {CHESS_MODE_NAME[record.mode]}
            {record.mode === 'ai' ? ` · ${levelById(record.level ?? 2).name}` : ''} · {formatTime(record.endedAt ?? record.startedAt)}
          </p>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            onClick={() =>
              void copyText(pgn()).then((ok) => {
                setCopied(ok);
                window.setTimeout(() => setCopied(false), 2000);
              })
            }
          >
            <Copy size={15} aria-hidden="true" />
            {copied ? '已复制 PGN' : '复制 PGN 棋谱'}
          </button>
          <div className="online-moves chess-moves">
            <ol>
              {Array.from({ length: Math.ceil(record.san.length / 2) }, (_, row) => (
                <li key={row}>
                  <span className="online-move-no">{row + 1}.</span>
                  {[0, 1].map((offset) => {
                    const index = row * 2 + offset;
                    const san = record.san[index];
                    if (!san) return <span key={offset} />;
                    return (
                      <button
                        key={offset}
                        type="button"
                        className={`chess-move-btn${ply === index + 1 ? ' is-active' : ''}`}
                        onClick={() => setPly(index + 1)}
                      >
                        {san}
                      </button>
                    );
                  })}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
