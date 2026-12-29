import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/sf-pro-fonts.css';
import './index.css';
import './styles/apple-motion.css';
import './lightModeContrast.css';
import './styles/rda-native-design.css';
import './styles/notification-center.css';
import './styles/rda-intelligence-center.css';
import './styles/budget-approval-modal.css';
import './styles/budget-picker-modal.css';
import './styles/patio-vehicle-modal-desktop.css';
import './styles/patio-vehicle-modal-desktop-pilot.css';
import './styles/patio-vehicle-modal-touch.css';
import './styles/desktop-onmotor-shell.css';
import './styles/estoque-desktop.css';
import './styles/ajustes-desktop.css';
import './styles/ajustes-hub.css';
import './styles/stage-move-modal.css';
import './styles/patio-header-tools.css';
import './styles/ios-switch.css';
import './styles/tv-panels-hub.css';
import './styles/tv-panels-admin.css';
import './styles/rda-native-lab-tv.css';
import './styles/lab-lista.css';
import './styles/reminders-modal.css';
import './styles/loading-spinner.css';
import './styles/reports-view.css';
import App from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { DeviceTypeProvider } from './components/ui/DeviceTypeContext';
import { ensureSfProFonts } from './utils/ensureSfProFonts';

void ensureSfProFonts();

/** Após deploy, chunks antigos somem — recarrega uma vez em vez de travar a aba. */
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    if (sessionStorage.getItem('rda_chunk_reload_once') === '1') return;
    sessionStorage.setItem('rda_chunk_reload_once', '1');
  } catch {
    /* ignore */
  }
  window.location.reload();
});

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <AppErrorBoundary>
      <DeviceTypeProvider>
        <App />
      </DeviceTypeProvider>
    </AppErrorBoundary>
  </React.StrictMode>
);

// PWA Service Worker Registration
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/service-worker.js')
      .then((registration) => {
        if (import.meta.env.DEV) console.log('SW registered:', registration);

        const activateWaitingWorker = (worker: ServiceWorker) => {
          worker.postMessage({ type: 'SKIP_WAITING' });
          worker.addEventListener('statechange', () => {
            if (worker.state === 'activated') {
              window.location.reload();
            }
          });
        };

        if (registration.waiting) {
          activateWaitingWorker(registration.waiting);
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              activateWaitingWorker(installing);
            }
          });
        });
      })
      .catch((registrationError) => {
        if (import.meta.env.DEV) console.warn('SW registration failed:', registrationError);
      });
  });
}