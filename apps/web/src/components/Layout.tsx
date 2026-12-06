import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Crown, GraduationCap, Home, Settings, Swords, Wifi } from 'lucide-react';
import { EngineBadge } from './EngineBadge';
import { usePageSeo } from '../lib/seo';

const desktopNav = [
  { to: '/', label: '首页', end: true },
  { to: '/play', label: '中国象棋' },
  { to: '/chess', label: '国际象棋' },
  { to: '/online', label: '联机' },
  { to: '/train', label: '训练' },
  { to: '/history', label: '棋谱' },
];

const mobileNav = [
  { to: '/', label: '首页', icon: Home, end: true },
  { to: '/play', label: '象棋', icon: Swords },
  { to: '/chess', label: '国象', icon: Crown },
  { to: '/online', label: '联机', icon: Wifi },
  { to: '/train', label: '训练', icon: GraduationCap },
  { to: '/settings', label: '设置', icon: Settings },
];

export function Layout() {
  const location = useLocation();
  usePageSeo(location.pathname);
  const [updateReady, setUpdateReady] = useState(false);
  useEffect(() => {
    const onReady = () => setUpdateReady(true);
    window.addEventListener('nanpo:update-ready', onReady);
    return () => window.removeEventListener('nanpo:update-ready', onReady);
  }, []);
  const isHome = location.pathname === '/';
  const isGameRoute =
    location.pathname === '/play' ||
    location.pathname.startsWith('/play/');
  const isTrainingPlay = /^\/train\/(?:tactics|endgame|opening)\/[^/]+/.test(location.pathname);
  const isEndgameEditor = location.pathname.startsWith('/endgames/edit');
  const hideMobileNav =
    location.pathname === '/play' ||
    location.pathname.startsWith('/play/') ||
    location.pathname.startsWith('/endgames/edit') ||
    location.pathname.startsWith('/train/tactics/') ||
    location.pathname.startsWith('/train/endgame/') ||
    location.pathname.startsWith('/train/opening/') ||
    location.pathname.startsWith('/review/');
  const hideGlobalEngineStatus =
    isGameRoute || location.pathname === '/online' || location.pathname.startsWith('/chess');

  return (
    <div className={`app-shell${isGameRoute ? ' is-game-route' : ''}${isTrainingPlay ? ' is-training-play' : ''}${isEndgameEditor ? ' is-endgame-editor' : ''}${isHome ? ' is-home' : ''}`}>
      <a className="skip-link" href="#main-content">
        跳到主要内容
      </a>
      <header className="site-header">
        <div className="header-inner">
          <NavLink to="/" className="brand" aria-label="南坡象棋首页">
            <span className="brand-seal" aria-hidden="true">
              南
            </span>
            <span className="brand-word">南坡象棋</span>
          </NavLink>

          <nav className="desktop-nav" aria-label="主导航">
            {desktopNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="header-tools">
            {!hideGlobalEngineStatus && <EngineBadge />}
            <NavLink
              to="/settings"
              className={({ isActive }) => `header-icon${isActive ? ' is-active' : ''}`}
              aria-label="设置"
              title="设置"
            >
              <Settings size={18} aria-hidden="true" />
            </NavLink>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className="main-content"
      >
        <Outlet />
      </main>

      <nav className={`bottom-nav${hideMobileNav ? ' is-suppressed' : ''}`} aria-label="移动端主导航">
        {mobileNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `bottom-link${isActive ? ' is-active' : ''}`}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <footer className="site-footer">
        <span>南坡象棋</span>
        <span>棋谱只保存在这台设备上</span>
        <NavLink to="/about">关于与开源许可</NavLink>
        <span className="footer-version">版本 {__APP_VERSION__}</span>
      </footer>
      {updateReady && (
        <div className="app-update-bar" role="status">
          新版本已就绪
          <button type="button" onClick={() => window.location.reload()}>
            刷新
          </button>
        </div>
      )}
    </div>
  );
}
