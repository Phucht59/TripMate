import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import '@fontsource-variable/inter';
import './styles.css';
import './design-system.css';
import './surfaces.css';
import './interaction.css';
import './travel.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing TripMate root');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
