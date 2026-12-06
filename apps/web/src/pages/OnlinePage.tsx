import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Copy, Flag, Handshake, Link2, LogOut, RotateCcw, Users, Wifi, WifiOff } from 'lucide-react';
import { generateLegalMoves, opposite, type Color } from '@qilian/xiangqi';
import { Board } from '../components/Board';
import { ChessBoardView } from '../components/ChessBoardView';
import { checkedKingSquare, replayChess, type PromotionPiece } from '../lib/chess/rules';
import { saveChessRecord } from '../lib/chess/history';
import { Dialog } from '../components/Dialog';
import { VoicePanel, useVoiceChat } from '../components/VoiceChat';
import { copyText } from '../lib/clipboard';
import { announceChessMove, announceEnd, announceXiangqiMove, playEvent, preloadSounds } from '../lib/sounds';
import { useSettingsStore } from '../stores/settings';
import {
  colorOf,
  finish,
  isValidGame,
  makeRoomCode,
  mergeGames,
  newOnlineGame,
  fromChessColor,
  xiangqiMoveInfos,
  playUci,
  toChessColor,
  variantOf,
  type OnlineVariant,
  normalizeCode,
  playMove,
  rematch,
  replay,
  resultText,
  takeBack,
  undoCount,
  type OnlineGame,
} from '../lib/onlineGame';
import {
  OnlineLink,
  type AskKind,
  type LinkMessage,
  type LinkProblem,
  type LinkStatus,
  type Role,
} from '../lib/onlineLink';

const SESSION_KEY = 'nanpo-online-session';

interface SavedSession {
  code: string;
  role: Role;
  game: OnlineGame | null;
}

function loadSession(): SavedSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as SavedSession;
    if (!/^\d{6}$/.test(saved.code) || (saved.role !== 'host' && saved.role !== 'guest')) return null;
    return { ...saved, game: isValidGame(saved.game) ? saved.game : null };
  } catch {
    return null;
  }
}

function saveSession(session: SavedSession | null): void {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // 隐私模式下可能写不进去，忽略
  }
}

const COLOR_NAMES: Record<OnlineVariant, Record<Color, string>> = {
  xiangqi: { r: '红方', b: '黑方' },
  chess: { r: '白方', b: '黑方' },
};
const VARIANT_NAME: Record<OnlineVariant, string> = { xiangqi: '中国象棋', chess: '国际象棋' };
const ASK_TEXT: Record<AskKind, string> = { undo: '悔棋', draw: '和棋', rematch: '再来一局' };
const EMOTES = ['👍 好棋！', '😅 手滑了', '⏳ 让我想想', '😎 看招', '🤝 下得不错'];

export function OnlinePage() {
  const [params, setParams] = useSearchParams();
  const [session, setSession] = useState<SavedSession | null>(() => loadSession());
  const linkCode = normalizeCode(params.get('code') ?? '');

  const start = useCallback((next: SavedSession) => {
    saveSession(next);
    setSession(next);
  }, []);

  // 打开别人分享的链接（?code=123456）直接加入
  useEffect(() => {
    if (session || linkCode.length !== 6) return;
    start({ code: linkCode, role: 'guest', game: null });
  }, [linkCode, session, start]);

  const leave = useCallback(() => {
    saveSession(null);
    setSession(null);
    if (params.has('code')) setParams({}, { replace: true });
  }, [params, setParams]);

  if (!session) return <OnlineLobby initialCode={linkCode} initialVariant={params.get('game') === 'chess' ? 'chess' : 'xiangqi'} onStart={start} />;
  return <OnlineRoom key={`${session.role}-${session.code}`} session={session} onLeave={leave} />;
}

function OnlineLobby({
  initialCode,
  initialVariant,
  onStart,
}: {
  initialCode: string;
  initialVariant: OnlineVariant;
  onStart: (session: SavedSession) => void;
}) {
  const [pick, setPick] = useState<'r' | 'b' | 'random'>('r');
  const [variant, setVariant] = useState<OnlineVariant>(initialVariant);
  const names = COLOR_NAMES[variant];
  const [code, setCode] = useState(initialCode);

  const create = () => {
    const hostColor: Color = pick === 'random' ? (Math.random() < 0.5 ? 'r' : 'b') : pick;
    onStart({ code: makeRoomCode(), role: 'host', game: newOnlineGame(hostColor, 1, 0, variant) });
  };

  const join = () => {
    if (code.length !== 6) return;
    onStart({ code, role: 'guest', game: null });
  };

  return (
    <div className="page online-lobby">
      <Link to="/" className="back-link">
        <ArrowLeft size={15} aria-hidden="true" />
        返回首页
      </Link>
      <header className="online-hero">
        <span className="online-hero-seal" aria-hidden="true">联</span>
        <div>
          <h1>联机对战</h1>
          <p className="muted">不用注册、不用服务器：一人建房拿到 6 位联机码，另一人输入联机码，两台设备直接连上对弈。</p>
        </div>
      </header>

      <div className="online-lobby-grid">
        <section className="panel online-card">
          <h2>创建房间</h2>
          <div className="field">
            <span className="field-label">下什么棋</span>
            <div className="segmented">
              <button
                type="button"
                className={variant === 'xiangqi' ? 'is-selected' : ''}
                onClick={() => setVariant('xiangqi')}
                data-testid="online-variant-xiangqi"
              >
                中国象棋
              </button>
              <button
                type="button"
                className={variant === 'chess' ? 'is-selected' : ''}
                onClick={() => setVariant('chess')}
                data-testid="online-variant-chess"
              >
                国际象棋
              </button>
            </div>
          </div>
          <div className="field">
            <span className="field-label">我执</span>
            <div className="segmented">
              <button type="button" className={pick === 'r' ? 'is-selected' : ''} onClick={() => setPick('r')}>
                {names.r}（先走）
              </button>
              <button type="button" className={pick === 'b' ? 'is-selected' : ''} onClick={() => setPick('b')}>
                {names.b}
              </button>
              <button type="button" className={pick === 'random' ? 'is-selected' : ''} onClick={() => setPick('random')}>
                随机
              </button>
            </div>
          </div>
          <button type="button" className="btn btn-primary btn-large btn-block" onClick={create} data-testid="online-create">
            <Users size={18} aria-hidden="true" />
            创建房间，生成联机码
          </button>
        </section>

        <section className="panel online-card">
          <h2>加入房间</h2>
          <form
            className="online-join"
            onSubmit={(event) => {
              event.preventDefault();
              join();
            }}
          >
            <label className="field">
              <span className="field-label">输入对方给你的 6 位联机码</span>
              <input
                className="online-code-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                value={code}
                maxLength={6}
                onChange={(event) => setCode(normalizeCode(event.target.value))}
                data-testid="online-code-input"
              />
            </label>
            <button
              type="submit"
              className="btn btn-dark btn-large btn-block"
              disabled={code.length !== 6}
              data-testid="online-join"
            >
              <Link2 size={18} aria-hidden="true" />
              加入对局
            </button>
          </form>
        </section>
      </div>

      <section className="panel online-notes">
        <h2>说明</h2>
        <ul className="plain-list">
          <li>连接方式是浏览器之间的 WebRTC 直连（“打洞”）。公共的 MQTT / Nostr 服务器只在开局时帮双方交换一下地址，并且用联机码加密，棋步数据不经过服务器。</li>
          <li>家里宽带、同一个 Wi-Fi 下基本都能连上；如果一方是手机流量或公司/校园网，偶尔会打洞失败，可以换个网络或开热点再试。</li>
          <li>中途刷新或短暂断网不要紧，重新连上后棋局会自动同步。</li>
          <li>可以下中国象棋或国际象棋，由建房的一方选择，加入的一方自动跟随。</li>
          <li>悔棋、和棋、再来一局都需要对方同意；再来一局时双方交换先后手。</li>
        </ul>
      </section>
    </div>
  );
}

type Incoming = { kind: AskKind } | null;

function OnlineRoom({ session, onLeave }: { session: SavedSession; onLeave: () => void }) {
  const isHost = session.role === 'host';
  const sound = useSettingsStore((state) => state.sound);

  const [game, setGameState] = useState<OnlineGame>(() => session.game ?? newOnlineGame('r'));
  const [synced, setSynced] = useState(isHost || session.game !== null);
  const [status, setStatus] = useState<LinkStatus>('signaling');
  const [relays, setRelays] = useState(0);
  const [problem, setProblem] = useState<LinkProblem | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [incoming, setIncoming] = useState<Incoming>(null);
  const [outgoing, setOutgoing] = useState<AskKind | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [everConnected, setEverConnected] = useState(false);
  // 语音：消息回调里用 ref 调用，避免重新建立连接
  const setPeerMicRef = useRef<(on: boolean) => void>(() => undefined);
  const setRemoteRef = useRef<(stream: MediaStream | null) => void>(() => undefined);

  const gameRef = useRef(game);
  const syncedRef = useRef(synced);
  const linkRef = useRef<OnlineLink | null>(null);
  const toastId = useRef(0);

  const myColor = colorOf(game, isHost);
  const variant = variantOf(game);
  const COLOR_NAME = COLOR_NAMES[variant];
  const view = useMemo(() => {
    if (variantOf(game) === 'chess') {
      const { chess, history } = replayChess(game.moves);
      const last = history[history.length - 1];
      return {
        kind: 'chess' as const,
        turn: fromChessColor(chess.turn()),
        givesCheck: chess.inCheck(),
        fen: chess.fen(),
        chessLast: last ? { from: last.from, to: last.to } : null,
        checkSquare: checkedKingSquare(chess),
      };
    }
    const state = replay(game);
    return { kind: 'xiangqi' as const, turn: state.position.turn, givesCheck: state.givesCheck, state };
  }, [game]);
  const xq = view.kind === 'xiangqi' ? view.state : null;
  const position = xq?.position ?? null;
  const myTurn = view.turn === myColor;
  const disc = (color: Color) => (variant === 'chess' ? `chess-disc ${toChessColor(color)}` : `turn-disc ${color}`);

  const showToast = useCallback((text: string) => {
    toastId.current += 1;
    const id = toastId.current;
    setToast({ id, text });
    window.setTimeout(() => setToast((current) => (current?.id === id ? null : current)), 2600);
  }, []);

  useEffect(() => {
    preloadSounds(variantOf(gameRef.current) === 'chess' ? 'chess' : 'xiangqi');
  }, []);

  /** 棋局快照变化时的声音：落子播报、悔棋、终局、新一局 */
  const announceChange = useCallback(
    (prev: OnlineGame, next: OnlineGame) => {
      const chess = variantOf(next) === 'chess';
      const sfxGame = chess ? 'chess' : 'xiangqi';
      const me = colorOf(next, isHost);
      if (next.round !== prev.round) {
        playEvent(sfxGame, 'restart', 200);
        return;
      }
      if (next.moves.length > prev.moves.length) {
        const end = next.result;
        if (chess) {
          const { history } = replayChess(next.moves);
          const last = history[history.length - 1];
          if (last) {
            const ended = end?.reason === 'checkmate' ? 'mate' : end?.reason === 'stalemate' ? 'stalemate' : null;
            announceChessMove(last, ended, { byOpponent: fromChessColor(last.color) !== me });
          }
        } else {
          const infos = xiangqiMoveInfos(next);
          const last = infos[infos.length - 1];
          if (last) {
            announceXiangqiMove(last, infos.slice(0, -1), end ? { winner: end.winner, reason: end.reason } : null, {
              byOpponent: last.color !== me,
            });
          }
        }
      } else if (next.moves.length < prev.moves.length) {
        playEvent(sfxGame, 'undo');
      }
      if (next.result && !prev.result) {
        if (next.result.reason === 'resign') playEvent(sfxGame, 'resign');
        const delayMs = next.moves.length > prev.moves.length || next.result.reason === 'resign' ? 1500 : 0;
        announceEnd(sfxGame, { winner: next.result.winner, reason: next.result.reason }, { me, delayMs });
      }
    },
    [isHost],
  );

  const setGame = useCallback(
    (next: OnlineGame) => {
      const prev = gameRef.current;
      if (syncedRef.current && prev !== next) announceChange(prev, next);
      gameRef.current = next;
      setGameState(next);
      saveSession({ code: session.code, role: session.role, game: next });
    },
    [announceChange, session.code, session.role],
  );

  const markSynced = useCallback(() => {
    syncedRef.current = true;
    setSynced(true);
  }, []);

  /** 采用对方发来的快照（若更新），并根据变化播放提示音 */
  const adopt = useCallback(
    (theirs: OnlineGame) => {
      const mine = gameRef.current;
      const merged = syncedRef.current ? mergeGames(mine, theirs, isHost) : theirs;
      if (merged === mine) return false;
      setGame(merged);
      setSelected(null);
      return true;
    },
    [isHost, setGame],
  );

  const handleMessage = useCallback(
    (message: LinkMessage) => {
      const link = linkRef.current;
      switch (message.t) {
        case 'hello': {
          if (message.role === session.role) {
            setProblem({
              kind: 'full',
              message: isHost ? '这个联机码被别人占用了，请离开后重新建房。' : '对方也是“加入”的一方，需要有一人先创建房间。',
            });
            return;
          }
          if (message.game && isValidGame(message.game)) {
            const theirs = message.game;
            const hadGame = syncedRef.current;
            adopt(theirs);
            markSynced();
            // 我的更新，告诉对方
            if (hadGame && gameRef.current !== theirs) link?.send({ t: 'state', game: gameRef.current, cause: 'sync' });
          } else if (syncedRef.current) {
            link?.send({ t: 'state', game: gameRef.current, cause: 'sync' });
          }
          return;
        }
        case 'state': {
          if (!isValidGame(message.game)) return;
          const changed = adopt(message.game);
          markSynced();
          if (!changed) return;
          if (message.cause === 'undo') showToast('对方同意悔棋');
          if (message.cause === 'rematch') showToast(`新的一局开始，你执${COLOR_NAMES[variantOf(message.game)][colorOf(message.game, isHost)]}`);
          if (message.cause === 'resign') showToast('对方认输了');
          if (message.cause === 'draw') showToast('双方同意和棋');
          return;
        }
        case 'ask':
          setIncoming({ kind: message.kind });
          playEvent(variantOf(gameRef.current) === 'chess' ? 'chess' : 'xiangqi', message.kind === 'draw' ? 'draw_offer' : 'select');
          return;
        case 'answer':
          setOutgoing(null);
          if (!message.ok) showToast(`对方拒绝了${ASK_TEXT[message.kind]}`);
          return;
        case 'mic':
          setPeerMicRef.current(Boolean(message.on));
          return;
        case 'emote':
          showToast(`对方：${message.text.slice(0, 20)}`);
          return;
        case 'full':
          setProblem({ kind: 'full', message: '这个房间已经有两个人在下棋了。' });
          return;
        case 'bye':
          showToast('对方离开了房间');
          return;
      }
    },
    [adopt, isHost, markSynced, session.role, showToast, sound],
  );

  const handleMessageRef = useRef(handleMessage);
  handleMessageRef.current = handleMessage;

  useEffect(() => {
    const link = new OnlineLink(session.code, session.role, {
      onStatus: (next, count) => {
        setStatus(next);
        setRelays(count);
      },
      onMessage: (message) => handleMessageRef.current(message),
      onRemoteStream: (stream) => setRemoteRef.current(stream),
      onPeer: (connected) => {
        if (connected) {
          setEverConnected(true);
          link.send({
            t: 'hello',
            role: session.role,
            v: 1,
            game: syncedRef.current ? gameRef.current : undefined,
          });
        } else {
          setOutgoing(null);
          setIncoming(null);
        }
      },
      onProblem: setProblem,
    });
    linkRef.current = link;
    link.start();
    const onUnload = () => void link.leave();
    window.addEventListener('pagehide', onUnload);
    return () => {
      window.removeEventListener('pagehide', onUnload);
      linkRef.current = null;
      void link.leave();
    };
  }, [session.code, session.role]);

  const connected = status === 'connected';
  const voice = useVoiceChat({
    connected,
    publish: (stream) => linkRef.current?.setLocalStream(stream),
    announce: (on) => linkRef.current?.send({ t: 'mic', on }),
  });
  setPeerMicRef.current = voice.setPeerMicOn;
  setRemoteRef.current = voice.setRemote;
  const canPlay = connected && synced && !game.result;

  const legalTargets = useMemo(() => {
    if (selected === null || !canPlay || !myTurn || !position) return [];
    return generateLegalMoves(position)
      .filter((move) => move.from === selected)
      .map((move) => move.to);
  }, [canPlay, myTurn, position, selected]);

  const onPoint = (square: number) => {
    if (!canPlay || !myTurn || !position) return;
    const piece = position.board[square];
    if (piece && piece.color === myColor) {
      setSelected(square === selected ? null : square);
      return;
    }
    if (selected === null) return;
    const result = playMove(gameRef.current, selected, square);
    if (!result.ok) {
      setSelected(null);
      return;
    }
    setSelected(null);
    setGame(result.game);
    linkRef.current?.send({ t: 'state', game: result.game, cause: 'move' });
  };

  const onChessMove = (from: string, to: string, promotion?: PromotionPiece): boolean => {
    if (!canPlay || !myTurn) return false;
    const result = playUci(gameRef.current, `${from}${to}${promotion ?? ''}`);
    if (!result.ok) return false;
    setGame(result.game);
    linkRef.current?.send({ t: 'state', game: result.game, cause: 'move' });
    return true;
  };

  // 国际象棋联机对局结束后存进国际象棋棋谱，方便复盘
  useEffect(() => {
    if (variant !== 'chess' || !game.result || game.moves.length === 0) return;
    const now = new Date().toISOString();
    saveChessRecord({
      id: `online-${session.code}-${game.round}`,
      mode: 'online',
      playerColor: toChessColor(myColor),
      moves: game.moves,
      san: game.notations,
      result: { winner: game.result.winner ? toChessColor(game.result.winner) : null, reason: game.result.reason as never },
      startedAt: now,
      endedAt: now,
    });
  }, [game, myColor, session.code, variant]);

  const ask = (kind: AskKind) => {
    if (!connected) return;
    setOutgoing(kind);
    linkRef.current?.send({ t: 'ask', kind });
  };

  const answer = (ok: boolean) => {
    const request = incoming;
    setIncoming(null);
    if (!request) return;
    const link = linkRef.current;
    link?.send({ t: 'answer', kind: request.kind, ok });
    if (!ok) return;
    const current = gameRef.current;
    let next: OnlineGame | null = null;
    if (request.kind === 'undo') {
      const count = undoCount(current, opposite(colorOf(current, isHost)));
      if (count > 0) next = takeBack(current, count);
    } else if (request.kind === 'draw') {
      if (!current.result) next = finish(current, { winner: null, reason: 'draw-agreed' });
    } else if (request.kind === 'rematch') {
      next = rematch(current);
    }
    if (!next) return;
    setGame(next);
    setSelected(null);
    link?.send({ t: 'state', game: next, cause: request.kind === 'undo' ? 'undo' : request.kind === 'draw' ? 'draw' : 'rematch' });
    if (request.kind === 'rematch') showToast(`新的一局开始，你执${COLOR_NAMES[variantOf(next)][colorOf(next, isHost)]}`);
  };

  const resign = () => {
    setConfirmResign(false);
    const current = gameRef.current;
    if (current.result) return;
    const next = finish(current, { winner: opposite(colorOf(current, isHost)), reason: 'resign' });
    setGame(next);
    linkRef.current?.send({ t: 'state', game: next, cause: 'resign' });
  };

  const inviteUrl = `${window.location.origin}${import.meta.env.BASE_URL}online?code=${session.code}`;

  const statusInfo = (() => {
    if (connected) return { tone: 'ok', text: '已直连对方' };
    if (status === 'peer-left') return { tone: 'warn', text: '对方掉线了，等待重连…' };
    if (status === 'waiting') return { tone: 'wait', text: isHost ? '等待对方输入联机码…' : '正在寻找房间…' };
    return { tone: 'wait', text: '正在连接配对服务器…' };
  })();

  const turnText = (() => {
    if (!synced) return '等待房主同步棋局…';
    if (game.result) return resultText(game.result, myColor, variant);
    if (!connected) return everConnected ? '等待对方回来' : '等待对方加入';
    return myTurn ? (view.givesCheck ? '被将军了！轮到你走' : '轮到你走') : '等待对方走棋…';
  })();

  const checkedSquare =
    xq && xq.givesCheck ? xq.position.board.findIndex((piece) => piece?.type === 'K' && piece.color === xq.position.turn) : null;

  return (
    <div
      className="page online-room"
      data-testid="online-room"
      data-role={session.role}
      data-color={myColor}
      data-variant={variant}
    >
      <div className="online-topbar">
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={() => {
            void linkRef.current?.leave();
            onLeave();
          }}
          data-testid="online-leave"
        >
          <LogOut size={15} aria-hidden="true" />
          离开
        </button>
        <div className="online-code-box">
          <span className="online-code-label">联机码</span>
          <strong className="online-code" data-testid="online-code">
            {session.code}
          </strong>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => void copyText(session.code).then((ok) => ok && showToast('联机码已复制'))}
            aria-label="复制联机码"
          >
            <Copy size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => void copyText(inviteUrl).then((ok) => ok && showToast('邀请链接已复制，发给朋友打开即可'))}
          >
            <Link2 size={15} aria-hidden="true" />
            邀请链接
          </button>
        </div>
        <span className={`online-status is-${statusInfo.tone}`} data-testid="online-status" data-status={status}>
          {connected ? <Wifi size={15} aria-hidden="true" /> : <WifiOff size={15} aria-hidden="true" />}
          {statusInfo.text}
          {!connected && <span className="online-relays">配对通道 {relays}</span>}
        </span>
      </div>

      {problem && (
        <div className={`online-problem is-${problem.kind}`} role="alert" data-testid="online-problem">
          {problem.message}
        </div>
      )}

      <div className="online-layout">
        <section className="online-board">
          <div className={`online-seat is-top ${opposite(myColor)}`}>
            <span className={disc(opposite(myColor))} />
            对手 · {COLOR_NAME[opposite(myColor)]}
            {connected ? '' : '（未连接）'}
          </div>
          {!synced ? (
            <div className="online-placeholder">正在从房主那里同步棋局…</div>
          ) : view.kind === 'chess' ? (
            <ChessBoardView
              id={`online-${session.code}`}
              fen={view.fen}
              orientation={toChessColor(myColor)}
              movable={canPlay && myTurn ? toChessColor(myColor) : null}
              onMove={onChessMove}
              lastMove={view.chessLast}
              checkSquare={view.checkSquare}
            />
          ) : (
            position && xq && (
              <div className="board-frame">
                <Board
                  position={position}
                  orientation={myColor}
                  selected={selected}
                  legalTargets={legalTargets}
                  lastMove={xq.lastMove}
                  checkedSquare={checkedSquare !== null && checkedSquare >= 0 ? checkedSquare : null}
                  checkmate={game.result?.reason === 'checkmate'}
                  interactive={canPlay && myTurn}
                  onPoint={onPoint}
                />
              </div>
            )
          )}
          <div className={`online-seat is-bottom ${myColor}`}>
            <span className={disc(myColor)} />我 · {COLOR_NAME[myColor]}
          </div>
          {toast && (
            <div className="online-toast" key={toast.id} role="status">
              {toast.text}
            </div>
          )}
        </section>

        <aside className="panel online-side">
          <div
            className={`online-turn${myTurn && canPlay ? ' is-mine' : ''}${game.result ? ' is-over' : ''}`}
            data-testid="online-turn"
            aria-live="polite"
          >
            <span className={disc(view.turn)} />
            {turnText}
          </div>
          <p className="muted small">
            {VARIANT_NAME[variant]} · 第 {game.round} 局 · 已走 {game.moves.length} 步 · 你执{COLOR_NAME[myColor]}
          </p>

          <div className="online-actions">
            {game.result ? (
              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={!connected || outgoing !== null}
                onClick={() => ask('rematch')}
                data-testid="online-rematch"
              >
                <RotateCcw size={16} aria-hidden="true" />
                再来一局（交换先后手）
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={!canPlay || outgoing !== null || undoCount(game, myColor) === 0}
                  onClick={() => ask('undo')}
                  data-testid="online-undo"
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  悔棋
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={!canPlay || outgoing !== null}
                  onClick={() => ask('draw')}
                  data-testid="online-draw"
                >
                  <Handshake size={16} aria-hidden="true" />
                  求和
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  disabled={!connected || !synced || !!game.result}
                  onClick={() => setConfirmResign(true)}
                  data-testid="online-resign"
                >
                  <Flag size={16} aria-hidden="true" />
                  认输
                </button>
              </>
            )}
          </div>
          {outgoing && <p className="online-waiting">已发送{ASK_TEXT[outgoing]}请求，等待对方回应…</p>}

          <VoicePanel voice={voice} connected={connected} />

          <div className="online-emotes" aria-label="快捷表情">
            {EMOTES.map((text) => (
              <button
                key={text}
                type="button"
                className="online-emote"
                disabled={!connected}
                onClick={() => {
                  linkRef.current?.send({ t: 'emote', text });
                  showToast(`已发送：${text}`);
                }}
              >
                {text}
              </button>
            ))}
          </div>

          <div className="online-moves" data-testid="online-moves">
            {game.notations.length === 0 ? (
              <p className="muted small">还没有落子，{COLOR_NAME.r}先走</p>
            ) : (
              <ol>
                {Array.from({ length: Math.ceil(game.notations.length / 2) }, (_, row) => (
                  <li key={row}>
                    <span className="online-move-no">{row + 1}.</span>
                    <span className={variant === 'xiangqi' ? 'r' : ''}>{game.notations[row * 2]}</span>
                    <span className="b">{game.notations[row * 2 + 1] ?? ''}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </div>

      <Dialog
        open={incoming !== null}
        title={incoming ? `对方请求${ASK_TEXT[incoming.kind]}` : ''}
        onClose={() => answer(false)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => answer(false)} data-testid="online-deny">
              拒绝
            </button>
            <button type="button" className="btn btn-primary" onClick={() => answer(true)} data-testid="online-accept">
              同意
            </button>
          </>
        }
      >
        <p>
          {incoming?.kind === 'undo' && '对方想撤回上一步，同意吗？'}
          {incoming?.kind === 'draw' && '对方提议和棋，同意后本局以和棋结束。'}
          {incoming?.kind === 'rematch' && '对方想再来一局，新一局双方交换红黑。'}
        </p>
      </Dialog>

      <Dialog
        open={confirmResign}
        title="确定认输吗？"
        onClose={() => setConfirmResign(false)}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmResign(false)}>
              再想想
            </button>
            <button type="button" className="btn btn-danger" onClick={resign} data-testid="online-resign-confirm">
              认输
            </button>
          </>
        }
      >
        <p>认输后本局结束，对方获胜。</p>
      </Dialog>
    </div>
  );
}
