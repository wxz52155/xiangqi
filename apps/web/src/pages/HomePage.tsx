import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { contentStats } from '@qilian/content';
import { useGameStore, levelLabel, resultLabel } from '../stores/game';
import { listFinishedGames, listTrainingProgress } from '../lib/storage';
import { listChessRecords, loadCurrentChess, type ChessRecord } from '../lib/chess/history';
import { chessResultText } from '../lib/chess/rules';
import { formatDate } from '../lib/format';
import type { FinishedGame } from '../types';

export function HomePage() {
  const current = useGameStore((state) => state.current);
  const [recent, setRecent] = useState<FinishedGame[]>([]);
  const [completed, setCompleted] = useState(0);
  const [chessCurrent] = useState(() => loadCurrentChess());
  const [chessRecent] = useState<ChessRecord[]>(() => listChessRecords().slice(0, 3));

  useEffect(() => {
    let alive = true;
    void Promise.all([listFinishedGames(), listTrainingProgress()]).then(([games, progress]) => {
      if (!alive) return;
      setRecent(games.slice(0, 3));
      setCompleted(progress.filter((item) => item.status === 'completed').length);
    });
    return () => {
      alive = false;
    };
  }, [current?.updatedAt]);

  const xqActive = current && current.phase !== 'finished' && current.moves.length > 0;
  const chessActive = chessCurrent && !chessCurrent.result && chessCurrent.moves.length > 0;
  const totalTraining = contentStats.tactics + contentStats.endgame + contentStats.opening;

  return (
    <div className="page home2">
      <header className="home2-head">
        <h1>下一盘棋</h1>
        <p>中国象棋和国际象棋，和电脑下、和朋友同屏下，或者发一个联机码隔空对弈。</p>
      </header>

      <div className="home2-games">
        <Link to={xqActive ? '/play' : '/play?setup=1'} className="game-tile is-xiangqi" data-testid="home-xiangqi">
          <span className="game-tile-piece xq" aria-hidden="true">
            帥
          </span>
          <span className="game-tile-body">
            <strong>中国象棋</strong>
            <span>
              {xqActive
                ? `这盘下到第 ${current.moves.length} 手 · ${current.mode === 'human' ? '双人' : levelLabel(current.level)}`
                : '三档 AI、双人同屏、残局摆谱'}
            </span>
          </span>
          <span className="game-tile-cta">{xqActive ? '继续这盘' : '开始'}</span>
        </Link>

        <Link to="/chess" className="game-tile is-chess" data-testid="home-chess">
          <span className="game-tile-piece ch" aria-hidden="true">
            ♞
          </span>
          <span className="game-tile-body">
            <strong>国际象棋</strong>
            <span>{chessActive ? `这盘下到第 ${chessCurrent.moves.length} 步` : 'Stockfish 四档难度、面对面模式'}</span>
          </span>
          <span className="game-tile-cta">{chessActive ? '继续这盘' : '开始'}</span>
        </Link>

        <Link to="/online" className="game-tile is-online">
          <span className="game-tile-code" aria-hidden="true">
            <span>3</span>
            <span>8</span>
            <span>6</span>
          </span>
          <span className="game-tile-body">
            <strong>联机对战</strong>
            <span>建个房间，把 6 位联机码发给朋友</span>
          </span>
          <span className="game-tile-cta">建房 / 加入</span>
        </Link>
      </div>

      <div className="home2-columns">
        <section className="home2-section">
          <div className="home2-section-head">
            <h2>象棋训练</h2>
            <span className="muted small">
              已完成 {completed} / {totalTraining}
            </span>
          </div>
          <ul className="row-list">
            <li>
              <Link to="/train/tactics">
                <span className="row-main">
                  <strong>一步杀法</strong>
                  <span>找到那步将死，看见杀形</span>
                </span>
                <span className="row-meta">{contentStats.tactics} 题</span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link to="/train/endgame">
                <span className="row-main">
                  <strong>残棋定式</strong>
                  <span>古谱残局，学会把优势走成胜势</span>
                </span>
                <span className="row-meta">{contentStats.endgame} 节</span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link to="/train/opening">
                <span className="row-main">
                  <strong>开局训练</strong>
                  <span>经典开局主线，出子顺序走顺手</span>
                </span>
                <span className="row-meta">{contentStats.opening} 套</span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link to="/endgames">
                <span className="row-main">
                  <strong>自己摆残局</strong>
                  <span>摆好局面，和 AI 或朋友接着下</span>
                </span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </li>
          </ul>
        </section>

        <section className="home2-section">
          <div className="home2-section-head">
            <h2>最近对局</h2>
            <Link to="/history" className="text-link">
              全部棋谱
            </Link>
          </div>
          {recent.length === 0 && chessRecent.length === 0 ? (
            <p className="home2-empty">还没有下完的棋。下完一盘，会自动出现在这里。</p>
          ) : (
            <ul className="row-list">
              {recent.map((game) => (
                <li key={game.id}>
                  <Link to={`/review/${game.id}`}>
                    <span className="row-kind xq">象</span>
                    <span className="row-main">
                      <strong>{resultLabel(game.result, game.playerColor, game.mode)}</strong>
                      <span>
                        {formatDate(game.endedAt)} · {game.mode === 'human' ? '双人' : levelLabel(game.level)} · {game.moves.length} 手
                      </span>
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              ))}
              {chessRecent.map((record) => (
                <li key={record.id}>
                  <Link to={`/chess/review/${record.id}`}>
                    <span className="row-kind ch">♞</span>
                    <span className="row-main">
                      <strong>
                        {record.result
                          ? chessResultText(record.result, record.mode === 'ai' || record.mode === 'online' ? record.playerColor : undefined)
                          : '未下完'}
                      </strong>
                      <span>
                        {formatDate(record.endedAt ?? record.startedAt)} · {record.moves.length} 步
                      </span>
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
