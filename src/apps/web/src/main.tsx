import './lib/schema-runtime';
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useLanguage } from './lib/language';
import { App } from './App';
import { firebaseAuth, useSession } from './lib/session';
import './styles.css';
import './palette.css';
import './design-system.css';
import './surfaces.css';
import './interaction.css';
import './travel.css';
import './field-notes.css';
import './journeys.css';
import './coast.css';
import './journal.css';
import './editorial.css';
import './voyage.css';
import './journey-system.css';
import './social-layout.css';
import './trip-experience.css';
import './discovery.css';
import './iphone.css';
import './interface.css';
import './app-navigation.css';
import './community-desktop.css';
import './preferences.css';
import './motion.css';
import './features/assistant/tripControls.css';
import './features/travel-polish.css';
import './features/route-sheet.css';
import './features/personal-controls.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing TripMate root');

const incomplete = import.meta.env.PROD && import.meta.env.MODE !== 'device-review' && (
  !firebaseAuth || !import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
  !import.meta.env.VITE_API_BASE_URL?.startsWith('https://') ||
  !!import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL || import.meta.env.VITE_FIREBASE_PROJECT_ID?.startsWith('demo-')
);

function LocalizedApp() {
  const starting = useLanguage(state => state.starting);
  return starting ? <StartingEnglish /> : <App />;
}

function StartingEnglish() {
  const failed = useLanguage(state => state.failed);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), 350);
    return () => window.clearTimeout(timer);
  }, []);
  if (!slow && !failed) return null;
  return <main className="tm-screen tm-stack" lang="en">
    <p role="status">{failed ? 'Could not load English.' : 'Loading English…'}</p>
    {failed && <button className="tm-button" onClick={() => window.location.reload()}>Reload</button>}
    <button className="tm-button" lang="vi" onClick={() => void useLanguage.getState().select('vi')}>Dùng tiếng Việt</button>
  </main>;
}

// Preserve usable public links during the short session lookup. Never let
// stalled storage prevent the app's normal loading state from taking over.
const app = createRoot(root);
const mount = () => app.render(
  <StrictMode>
    {incomplete ? <main className="tm-screen" role="alert">
      <h1>TripMate</h1><p>Cấu hình kết nối chưa đầy đủ. Vui lòng liên hệ đội hỗ trợ.</p>
    </main> : <LocalizedApp />}
  </StrictMode>,
);

if (!incomplete && root.querySelector('[data-public-entry]') && document.documentElement.hasAttribute('data-new-visitor')
    && !useSession.getState().ready) {
  const start = () => {
    clearTimeout(timeout);
    unsubscribe();
    mount();
  };
  const timeout = setTimeout(start, 1000);
  const unsubscribe = useSession.subscribe(state => { if (state.ready) start(); });
} else mount();
