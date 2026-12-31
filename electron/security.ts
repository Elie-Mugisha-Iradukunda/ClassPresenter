import { app, type WebContents } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Navigation and new-window restrictions (ADR-009 section 4.13).
// Applied to every WebContents the app creates, before any page loads.

function productionIndexUrl(): string {
  return pathToFileURL(path.join(__dirname, '../../dist/index.html')).href;
}

function isAllowedUrl(url: string, isDev: boolean, devServerUrl: string): boolean {
  // Always allow our own PDF presenter and presenter console windows
  if (url.includes('pdf-presenter.html') || url.includes('presenter-console.html')) {
    return true;
  }

  if (isDev) {
    try {
      // Development: only pages served by our Vite dev server origin
      return new URL(url).origin === new URL(devServerUrl).origin;
    } catch {
      return false;
    }
  }
  // Production: only the bundled dist/index.html loaded over file://
  return url.startsWith(productionIndexUrl());
}

function hardenContents(contents: WebContents, isDev: boolean, devServerUrl: string): void {
  // Never open new windows from page content (window.open, target="_blank")
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));

  // Block navigation to anything that is not our own app page
  contents.on('will-navigate', (event, url) => {
    if (!isAllowedUrl(url, isDev, devServerUrl)) {
      event.preventDefault();
    }
  });
}

export function installSecurityGuards(isDev: boolean, devServerUrl: string): void {
  app.on('web-contents-created', (_event, contents) => {
    hardenContents(contents, isDev, devServerUrl);
  });
}
