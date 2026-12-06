import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';

declare global {
  const __APP_VERSION__: string;
}
import App from './App';
import { initializeBaiduAnalytics } from './lib/analytics';
import './styles/global.css';

initializeBaiduAnalytics({
  production: import.meta.env.PROD,
  hostname: window.location.hostname,
});

if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      void registration.unregister();
    }
  });
}

registerSW({
  immediate: true,
  onOfflineReady() {
    window.dispatchEvent(new Event('qilian:app-shell-ready'));
  },
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    // 定期和切回页面时检查新版本，避免一直用缓存里的旧页面
    const check = () => void registration.update().catch(() => undefined);
    window.setInterval(check, 15 * 60 * 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
  },
});

// 新版本的 service worker 接管后：不在对局中就直接刷新，对局中提示用户
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
  let handled = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (handled) return;
    handled = true;
    const path = window.location.pathname.replace(import.meta.env.BASE_URL, '/');
    const inGame = /^\/?(play|chess|online|train\/)/.test(path.replace(/^\//, ''));
    if (inGame) window.dispatchEvent(new Event('nanpo:update-ready'));
    else window.location.reload();
  });
}

const baseUrl = import.meta.env.BASE_URL;
const basename = baseUrl === '/' ? undefined : baseUrl.replace(/\/$/, '');

const root = document.getElementById('root');
if (!root) throw new Error('root element missing');

createRoot(root).render(
  <StrictMode>
    <BrowserRouter basename={basename}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
