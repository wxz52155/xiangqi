import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowLeftRight, Bot, Flag, History, Plus, RotateCcw, Users, Wifi } from 'lucide-react';
import { ChessBoardView } from '../components/ChessBoardView';
import { Dialog } from '../components/Dialog';
import { announceChessEnd, announceChessMove, CHESS_VOICES, preloadSounds, say, sfx } from '../lib/sounds';
import { CHESS_LEVELS, chessEngine, levelById } from '../lib/chess/engine';
import {
  CHESS_COLOR_NAME,
  boardEnd,
  checkedKingSquare,
  chessResultText,
  replayChess,
  tryMove,
  uciOf,
  type ChessColor,
  type ChessResult,
  type PromotionPiece,
} from '../lib/chess/rules';
import {
  CHESS_MODE_NAME,
  loadCurrentChess,
  newRecordId,
  saveChessRecord,
  saveCurrentChess,
  type ChessMode,
  type ChessRecord,
} from '../lib/chess/history';

const other = (color: ChessColor): ChessColor => (color === 'w' ? 'b' : 'w');

export function ChessPage() {
  const [record, setRecordState] = useState<ChessRecord | null>(() => loadCurrentChess());

  const setRecord = useCallback((next: ChessRecord | null) => {
    setRecordState(next);
    saveCurrentChess(next);
  }, []);

  useEffect(() => {
    chessEngine.warmUp();
    preloadSounds(CHESS_VOICES);
  }, []);

  if (!record) return <ChessSetup onStart={setRecord} />;
  return <ChessGame key={record.id} record={record} setRecord={setRecord} />;
}

function ChessSetup({ onStart }: { onStart: (record: ChessRecord) => void }) {
  const [mode, setMode] = useState<Exclude<ChessMode, 'online'>>('ai');
  const [color, setColor] = useState<ChessColor | 'random'>('w');
  const [level, setLevel] = useState(2);

  const start = () => {
    const playerColor: ChessColor = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    say('start', true, 150);
    onStart({
      id: newRecordId(),
      mode,
      playerColor: mode === 'ai' ? playerColor : 'w',
      level: mode === 'ai' ? level : undefined,
      moves: [],
      san: [],
      result: null,
      startedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="page chess-setup">
      <Link to="/" className="back-link">
        <ArrowLeft size={15} aria-hidden="true" />
        返回首页
      </Link>
      <header className="online-hero">
        <span className="online-hero-seal chess-seal" aria-hidden="true">
          ♞
        </span>
        <div>
          <h1>国际象棋</h1>
          <p className="muted">和 Stockfish 下一盘、和朋友同屏对弈，或者用联机码远程对战。棋谱自动保存在本机，可以随时复盘。</p>
        </div>
      </header>

      <div className="online-lobby-grid">
        <section className="panel online-card">
          <h2>新对局</h2>
          <div className="field">
            <span className="field-label">对手</span>
            <div className="segmented">
              <button type="button" className={mode === 'ai' ? 'is-selected' : ''} onClick={() => setMode('ai')}>
                <Bot size={15} aria-hidden="true" /> 人机
              </button>
              <button type="button" className={mode === 'human' ? 'is-selected' : ''} onClick={() => setMode('human')}>
                <Users size={15} aria-hidden="true" /> 双人同屏
              </button>
              <button type="button" className={mode === 'face' ? 'is-selected' : ''} onClick={() => setMode('face')}>
                面对面
              </button>
            </div>
          </div>

          {mode === 'ai' ? (
            <>
              <div className="field">
                <span className="field-label">我执</span>
                <div className="segmented">
                  <button type="button" className={color === 'w' ? 'is-selected' : ''} onClick={() => setColor('w')}>
                    白方（先走）
                  </button>
                  <button type="button" className={color === 'b' ? 'is-selected' : ''} onClick={() => setColor('b')}>
                    黑方
                  </button>
                  <button type="button" className={color === 'random' ? 'is-selected' : ''} onClick={() => setColor('random')}>
                    随机
                  </button>
                </div>
              </div>
              <div className="field">
                <span className="field-label">AI 难度</span>
                <div className="chess-levels">
                  {CHESS_LEVELS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`chess-level${level === item.id ? ' is-selected' : ''}`}
                      onClick={() => setLevel(item.id)}
                      data-testid={`chess-level-${item.id}`}
                    >
                      <strong>{item.name}</strong>
                      <span>{item.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <p className="muted small">
              {mode === 'human'
                ? '两人在同一台设备上轮流走棋，可以随时翻转棋盘。'
                : '适合平板平放在桌上：两人面对面坐，黑方棋子和操作区都朝向对面。'}
            </p>
          )}

          <button type="button" className="btn btn-primary btn-large btn-block" onClick={start} data-testid="chess-start">
            开始对局
          </button>
        </section>

        <section className="panel online-card">
          <h2>更多</h2>
          <Link to="/online?game=chess" className="chess-more-link">
            <Wifi size={20} aria-hidden="true" />
            <span>
              <strong>联机对战</strong>
              <small>生成联机码，和远方的朋友直连对弈</small>
            </span>
          </Link>
          <Link to="/chess/history" className="chess-more-link">
            <History size={20} aria-hidden="true" />
            <span>
              <strong>棋谱与复盘</strong>
              <small>查看下过的对局，逐步回放、导出 PGN</small>
            </span>
          </Link>
          <ul className="plain-list muted small">
            <li>支持王车易位、吃过路兵、兵的升变。</li>
            <li>自动判定将死、逼和、三次重复、五十回合、子力不足。</li>
            <li>AI 是开源引擎 Stockfish 19（精简版），在浏览器本地运行。</li>
          </ul>
        </section>
      </div>
    </div>
  );
}

function ChessGame({ record, setRecord }: { record: ChessRecord; setRecord: (record: ChessRecord | null) => void }) {
  const [thinking, setThinking] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const recordRef = useRef(record);
  recordRef.current = record;

  const { chess, history } = useMemo(() => replayChess(record.moves), [record.moves]);
  const fen = chess.fen();
  const turn = chess.turn();
  const result = record.result;
  const last = history[history.length - 1];
  const level = levelById(record.level ?? 2);
  const isAi = record.mode === 'ai';
  const aiTurn = isAi && !result && turn !== record.playerColor;

  const commit = useCallback(
    (next: ChessRecord) => {
      if (next.result && !next.endedAt) next = { ...next, endedAt: new Date().toISOString() };
      setRecord(next);
      if (next.result) saveChessRecord(next);
    },
    [setRecord],
  );

  const applyMove = useCallback(
    (from: string, to: string, promotion?: PromotionPiece): boolean => {
      const current = recordRef.current;
      if (current.result) return false;
      const { chess: board, history: before } = replayChess(current.moves);
      const move = tryMove(board, from, to, promotion);
      if (!move) {
        sfx('error', 0.5);
        return false;
      }
      const end = boardEnd(board);
      commit({
        ...current,
        moves: [...current.moves, uciOf(move)],
        san: [...current.san, move.san],
        result: end,
      });
      announceChessMove(move, before, end?.reason === 'checkmate' ? 'mate' : end?.reason === 'stalemate' ? 'stalemate' : null);
      if (end) announceChessEnd(end, { me: current.mode === 'ai' ? current.playerColor : undefined });
      return true;
    },
    [commit],
  );

  // AI 走棋
  useEffect(() => {
    if (!aiTurn) return;
    let cancelled = false;
    setThinking(true);
    setAiError(null);
    const started = Date.now();
    chessEngine
      .bestMove(fen, level)
      .then(async (uci) => {
        // 入门难度太快了，稍微停顿一下更像在思考
        const wait = 450 - (Date.now() - started);
        if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
        if (cancelled) return;
        applyMove(uci.slice(0, 2), uci.slice(2, 4), (uci[4] as PromotionPiece | undefined) ?? undefined);
      })
      .catch((error: Error) => {
        if (!cancelled && error.message !== 'aborted') setAiError('AI 引擎加载失败，请刷新页面重试。');
      })
      .finally(() => {
        if (!cancelled) setThinking(false);
      });
    return () => {
      cancelled = true;
      chessEngine.stop();
      setThinking(false);
    };
  }, [aiTurn, applyMove, fen, level]);

  const undo = () => {
    const current = recordRef.current;
    let count = 1;
    if (current.mode === 'ai') {
      // 轮到自己时撤回两步（AI 的和自己的），AI 思考中则只撤自己的一步
      count = turn === current.playerColor ? 2 : 1;
    }
    count = Math.min(count, current.moves.length);
    if (count === 0) return;
    chessEngine.stop();
    say('undo', current.mode === 'ai' ? current.playerColor === 'w' : turn !== 'w', 0);
    setRecord({
      ...current,
      moves: current.moves.slice(0, -count),
      san: current.san.slice(0, -count),
      result: null,
      endedAt: undefined,
    });
  };

  const resign = () => {
    setConfirmResign(false);
    const current = recordRef.current;
    if (current.result) return;
    const loser = current.mode === 'ai' ? current.playerColor : turn;
    const finished: ChessResult = { winner: other(loser), reason: 'resign' };
    chessEngine.stop();
    commit({ ...current, result: finished });
    say('resign', loser === 'w', 0);
    announceChessEnd(finished, { me: current.mode === 'ai' ? current.playerColor : undefined, delayMs: 1200 });
  };

  const newGame = () => {
    chessEngine.stop();
    const current = recordRef.current;
    if (!current.result && current.moves.length > 0) saveChessRecord({ ...current, endedAt: new Date().toISOString() });
    setRecord(null);
  };

  const offerDraw = () => {
    const current = recordRef.current;
    if (current.result) return;
    commit({ ...current, result: { winner: null, reason: 'draw-agreed' } });
    announceChessEnd({ winner: null, reason: 'draw-agreed' }, { delayMs: 0 });
  };

  const orientation: ChessColor =
    record.mode === 'ai' ? record.playerColor : record.mode === 'face' ? 'w' : flipped ? 'b' : 'w';
  const movable: ChessColor | null = result ? null : isAi ? (aiTurn ? null : record.playerColor) : turn;
  const checkSquare = checkedKingSquare(chess);

  const statusText = (() => {
    if (result) return chessResultText(result, isAi ? record.playerColor : undefined);
    if (isAi) {
      if (aiTurn) return thinking ? 'AI 思考中…' : '轮到 AI';
      return chess.inCheck() ? '被将军了！轮到你走' : '轮到你走';
    }
    return `${CHESS_COLOR_NAME[turn]}走${chess.inCheck() ? ' · 被将军！' : ''}`;
  })();

  const board = (
    <ChessBoardView
      id={`chess-${record.id}`}
      fen={fen}
      orientation={orientation}
      movable={movable}
      onMove={applyMove}
      lastMove={last ? { from: last.from, to: last.to } : null}
      checkSquare={checkSquare}
      flipBlack={record.mode === 'face'}
    />
  );

  const moveList = (
    <div className="online-moves chess-moves" data-testid="chess-moves">
      {record.san.length === 0 ? (
        <p className="muted small">还没有走棋，白方先走</p>
      ) : (
        <ol>
          {Array.from({ length: Math.ceil(record.san.length / 2) }, (_, row) => (
            <li key={row}>
              <span className="online-move-no">{row + 1}.</span>
              <span>{record.san[row * 2]}</span>
              <span>{record.san[row * 2 + 1] ?? ''}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );

  const resultBanner = result && (
    <div className="chess-result" data-testid="chess-result">
      <strong>{chessResultText(result, isAi ? record.playerColor : undefined)}</strong>
      <div className="chess-result-actions">
        <Link to={`/chess/review/${record.id}`} className="btn btn-ghost btn-small">
          复盘这盘棋
        </Link>
        <button type="button" className="btn btn-primary btn-small" onClick={newGame}>
          再来一局
        </button>
      </div>
    </div>
  );

  if (record.mode === 'face') {
    const seat = (color: ChessColor) => (
      <div className={`chess-face-seat ${color === 'b' ? 'is-top' : ''}`}>
        <span className={`chess-disc ${color}`} />
        <strong>{CHESS_COLOR_NAME[color]}</strong>
        <span className="chess-face-status">
          {result ? chessResultText(result, color) : turn === color ? (chess.inCheck() ? '被将军！该你走' : '该你走') : '等待对方'}
        </span>
        <div className="chess-face-actions">
          <button type="button" className="btn btn-ghost btn-small" onClick={undo} disabled={record.moves.length === 0}>
            悔棋
          </button>
          {!result && turn === color && (
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setConfirmResign(true)}>
              认输
            </button>
          )}
          {color === 'w' && (
            <button type="button" className="btn btn-ghost btn-small" onClick={newGame}>
              新局
            </button>
          )}
        </div>
      </div>
    );
    return (
      <div className="page chess-face" data-testid="chess-game" data-mode="face">
        {seat('b')}
        <div className="chess-face-board">
          {board}
          {resultBanner}
        </div>
        {seat('w')}
        <ResignDialog open={confirmResign} onCancel={() => setConfirmResign(false)} onConfirm={resign} />
      </div>
    );
  }

  return (
    <div className="page chess-game" data-testid="chess-game" data-mode={record.mode} data-turn={turn}>
      <div className="online-topbar">
        <button type="button" className="btn btn-ghost btn-small" onClick={newGame} data-testid="chess-new">
          <Plus size={15} aria-hidden="true" />
          新对局
        </button>
        <span className="chess-mode-chip">
          {CHESS_MODE_NAME[record.mode]}
          {isAi ? ` · ${level.name}` : ''}
        </span>
        <Link to="/chess/history" className="btn btn-ghost btn-small">
          <History size={15} aria-hidden="true" />
          棋谱
        </Link>
      </div>

      <div className="online-layout">
        <section className="online-board">
          <div className="online-seat">
            <span className={`chess-disc ${other(orientation)}`} />
            {isAi ? `AI · ${CHESS_COLOR_NAME[other(orientation)]}` : CHESS_COLOR_NAME[other(orientation)]}
            {aiTurn && thinking && <span className="chess-thinking">思考中…</span>}
          </div>
          {board}
          <div className="online-seat">
            <span className={`chess-disc ${orientation}`} />
            {isAi ? `我 · ${CHESS_COLOR_NAME[orientation]}` : CHESS_COLOR_NAME[orientation]}
          </div>
        </section>

        <aside className="panel online-side">
          <div
            className={`online-turn${!result && movable === turn ? ' is-mine' : ''}${result ? ' is-over' : ''}`}
            data-testid="chess-status"
            aria-live="polite"
          >
            <span className={`chess-disc ${turn}`} />
            {statusText}
          </div>
          {aiError && <div className="online-problem">{aiError}</div>}
          {resultBanner}
          <div className="online-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={undo}
              disabled={record.moves.length === 0}
              data-testid="chess-undo"
            >
              <RotateCcw size={16} aria-hidden="true" />
              悔棋
            </button>
            {isAi ? (
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmResign(true)} disabled={!!result}>
                <Flag size={16} aria-hidden="true" />
                认输
              </button>
            ) : (
              <button type="button" className="btn btn-ghost" onClick={() => setFlipped((value) => !value)}>
                <ArrowLeftRight size={16} aria-hidden="true" />
                翻转
              </button>
            )}
            {isAi ? (
              <button type="button" className="btn btn-ghost" onClick={newGame}>
                <Plus size={16} aria-hidden="true" />
                新局
              </button>
            ) : (
              <button type="button" className="btn btn-ghost" onClick={offerDraw} disabled={!!result}>
                和棋
              </button>
            )}
          </div>
          {!isAi && !result && (
            <button type="button" className="btn btn-danger btn-block" onClick={() => setConfirmResign(true)}>
              <Flag size={16} aria-hidden="true" />
              {CHESS_COLOR_NAME[turn]}认输
            </button>
          )}
          {moveList}
        </aside>
      </div>
      <ResignDialog open={confirmResign} onCancel={() => setConfirmResign(false)} onConfirm={resign} />
    </div>
  );
}

function ResignDialog({ open, onCancel, onConfirm }: { open: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Dialog
      open={open}
      title="确定认输吗？"
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            再想想
          </button>
          <button type="button" className="btn btn-danger" onClick={onConfirm} data-testid="chess-resign-confirm">
            认输
          </button>
        </>
      }
    >
      <p>认输后本局结束，记入棋谱。</p>
    </Dialog>
  );
}
