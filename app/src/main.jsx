import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { startFileSync } from './fileSync.js';
import { WORKSPACE_KEY, exclusive, resolveConflict } from './storage.js';
import { keepLinksInside } from './demo/links.js';
import { startWithDemo } from './demo/seed.js';
import { LockGate } from './Lock.jsx';
// Fonts are bundled with the app, so the workspace works with no internet connection.
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/manrope';
import '@fontsource-variable/geist';
import '@fontsource-variable/inter';
import './styles.css';
import './dark.css';
import './calendar.css';
import './glass.css';
import './library.css';
import './talent/talent.css';
import './crm/crm.css';
import './daily/daily.css';
import './pixel/pixel.css';
import './pixel/cafe.css';
import './pixel/cozy.css';
import './alive/alive.css';
import './alive/scenes.css';
import './cabinet/cabinet.css';

keepLinksInside(); // no link of the demonstration reaches the internet
// Load the saved data first (the made-up workspace on the first visit), then start the app.
startFileSync({ exclusive, resolveConflict }).finally(() => {
  try {
    startWithDemo(WORKSPACE_KEY);
  } catch {
    /* the browser can't save: the app starts empty and says so */
  }
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <LockGate>
        <App />
      </LockGate>
    </StrictMode>,
  );
});
