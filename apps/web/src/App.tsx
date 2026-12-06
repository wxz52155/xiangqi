import { Suspense, lazy, useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { PlayPage } from './pages/PlayPage';
import { CustomEndgameListPage } from './pages/CustomEndgameListPage';
import { CustomEndgameEditorPage } from './pages/CustomEndgameEditorPage';
import { LocalGamesPage } from './pages/LocalGamesPage';
import { JunglePage } from './pages/JunglePage';
import { CheckersPage } from './pages/CheckersPage';
import { GomokuPage } from './pages/GomokuPage';
import { Connect4Page } from './pages/Connect4Page';
import { TrainHomePage } from './pages/TrainHomePage';
import { TacticsListPage } from './pages/TacticsListPage';
import { TacticsPlayPage } from './pages/TacticsPlayPage';
import { LessonListPage } from './pages/LessonListPage';
import { LessonPlayPage } from './pages/LessonPlayPage';
import { HistoryPage } from './pages/HistoryPage';
import { ReviewPage } from './pages/ReviewPage';
import { SettingsPage } from './pages/SettingsPage';
import { AboutPage } from './pages/AboutPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { useEngineStore } from './stores/engine';
import { useGameStore } from './stores/game';

// 联机页带着 WebRTC/MQTT 信令库，按需加载，不拖慢其它页面
const OnlinePage = lazy(() => import('./pages/OnlinePage').then((m) => ({ default: m.OnlinePage })));

const ChessPage = lazy(() => import('./pages/ChessPage').then((m) => ({ default: m.ChessPage })));
const ChessHistoryPage = lazy(() => import('./pages/ChessHistoryPage').then((m) => ({ default: m.ChessHistoryPage })));
const ChessReviewPage = lazy(() => import('./pages/ChessHistoryPage').then((m) => ({ default: m.ChessReviewPage })));

function lazyPage(node: ReactNode) {
  return <Suspense fallback={<div className="page muted">正在加载…</div>}>{node}</Suspense>;
}

function ScrollToTop() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return null;
}

export default function App() {
  const bootstrap = useEngineStore((state) => state.bootstrap);
  const engineReady = useEngineStore((state) => state.engineReady);
  const hydrate = useGameStore((state) => state.hydrate);
  const current = useGameStore((state) => state.current);
  const aiInFlight = useGameStore((state) => state.aiInFlight);
  const aiError = useGameStore((state) => state.aiError);
  const requestAi = useGameStore((state) => state.requestAi);

  useEffect(() => {
    void hydrate();
    void bootstrap();
  }, [bootstrap, hydrate]);

  useEffect(() => {
    if (!engineReady) return;
    if (!current || current.phase !== 'ai_thinking') return;
    if (aiInFlight || aiError) return;
    void requestAi();
  }, [aiError, aiInFlight, current, engineReady, requestAi]);

  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="play" element={<PlayPage />} />
          <Route
            path="online"
            element={(
              <Suspense fallback={<div className="page muted">正在加载联机模块…</div>}>
                <OnlinePage />
              </Suspense>
            )}
          />
          <Route path="chess" element={lazyPage(<ChessPage />)} />
          <Route path="chess/history" element={lazyPage(<ChessHistoryPage />)} />
          <Route path="chess/review/:id" element={lazyPage(<ChessReviewPage />)} />
          <Route path="endgames" element={<CustomEndgameListPage />} />
          <Route path="endgames/edit" element={<CustomEndgameEditorPage />} />
          <Route path="local" element={<LocalGamesPage />} />
          {/* 象棋人人对战已并入人机对战流程 */}
          <Route path="local/chess" element={<Navigate to="/play?setup=1" replace />} />
          <Route path="local/gomoku" element={<GomokuPage />} />
          <Route path="local/jungle" element={<JunglePage />} />
          <Route path="local/checkers" element={<CheckersPage />} />
          <Route path="local/connect4" element={<Connect4Page />} />
          <Route path="train" element={<TrainHomePage />} />
          <Route path="train/tactics" element={<TacticsListPage />} />
          <Route path="train/tactics/:id" element={<TacticsPlayPage />} />
          <Route path="train/endgame" element={<LessonListPage kind="endgame" />} />
          <Route path="train/endgame/:id" element={<LessonPlayPage kind="endgame" />} />
          <Route path="train/opening" element={<LessonListPage kind="opening" />} />
          <Route path="train/opening/:id" element={<LessonPlayPage kind="opening" />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="review/:id" element={<ReviewPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </>
  );
}
