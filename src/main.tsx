import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { ThemeProvider, applyTheme, readStoredTheme } from './ui/theme/ThemeProvider';
import { LanguageProvider } from './i18n/LanguageProvider';
import './index.css';

// Apply the stored theme before the first paint so there is no flash of the wrong theme.
applyTheme(readStoredTheme());

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </ThemeProvider>
  </React.StrictMode>,
);
