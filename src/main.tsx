import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import './index.css';

declare global {
  interface Window {
    __PATRUL_MOUNTED__?: boolean;
    __PATRUL_BOOT_TIMER__?: number;
    __PATRUL_RENDER_BOOT_FALLBACK__?: (reason: string) => void;
  }
}

function showFatalFallback(message: string) {
  if (typeof window.__PATRUL_RENDER_BOOT_FALLBACK__ === 'function') {
    window.__PATRUL_MOUNTED__ = false;
    window.__PATRUL_RENDER_BOOT_FALLBACK__(message);
    return;
  }
  const rootEl = document.getElementById('root');
  if (!rootEl || rootEl.childElementCount > 0) return;
  rootEl.innerHTML = '';
  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f4f6f8;color:#0f172a;font-family:system-ui,-apple-system,sans-serif;';
  const card = document.createElement('div');
  card.style.cssText =
    'max-width:420px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:24px;text-align:center;';
  const title = document.createElement('h1');
  title.textContent = 'Tətbiq yüklənərkən xəta baş verdi';
  title.style.cssText = 'font-size:18px;font-weight:700;margin:0 0 8px;';
  const desc = document.createElement('p');
  desc.textContent = message;
  desc.style.cssText = 'font-size:13px;color:#475569;margin:0 0 16px;word-break:break-word;';
  const btn = document.createElement('button');
  btn.textContent = 'Yenidən yüklə';
  btn.style.cssText =
    'min-height:44px;padding:10px 20px;border:none;border-radius:12px;background:#1d4ed8;color:#fff;font-weight:600;cursor:pointer;';
  btn.onclick = () => window.location.reload();
  card.append(title, desc, btn);
  wrapper.appendChild(card);
  rootEl.appendChild(wrapper);
}

window.addEventListener('error', (event) => {
  if (event.message && !window.__PATRUL_MOUNTED__) {
    showFatalFallback(event.message);
  }
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason instanceof Error ? event.reason.message : String(event.reason ?? '');
  if (reason && !window.__PATRUL_MOUNTED__) {
    showFatalFallback(reason);
  }
});

try {
  const rootEl = document.getElementById('root');
  if (!rootEl) {
    throw new Error('Root elementi (#root) tapılmadı.');
  }
  rootEl.removeAttribute('data-boot-fallback');
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>,
  );
  window.__PATRUL_MOUNTED__ = true;
  if (typeof window.__PATRUL_BOOT_TIMER__ === 'number') {
    window.clearTimeout(window.__PATRUL_BOOT_TIMER__);
  }
} catch (error) {
  showFatalFallback(error instanceof Error ? error.message : String(error));
}
