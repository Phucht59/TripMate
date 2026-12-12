import './lib/schema-runtime';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { firebaseAuth } from './lib/session';
import '@fontsource-variable/inter';
import './styles.css';
import './design-system.css';
import './surfaces.css';
import './interaction.css';
import './travel.css';
import './field-notes.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing TripMate root');

const incomplete = import.meta.env.PROD && import.meta.env.MODE !== 'device-review' && (
  !firebaseAuth || !import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
  !import.meta.env.VITE_API_BASE_URL?.startsWith('https://') ||
  !!import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL || import.meta.env.VITE_FIREBASE_PROJECT_ID?.startsWith('demo-')
);

createRoot(root).render(
  <StrictMode>
    {incomplete ? <main className="tm-screen" role="alert">
      <h1>TripMate</h1><p>Cấu hình kết nối chưa đầy đủ. Vui lòng liên hệ đội hỗ trợ.</p>
    </main> : <App />}
  </StrictMode>,
);
