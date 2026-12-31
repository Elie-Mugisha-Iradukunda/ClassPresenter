import {
  app,
  BrowserWindow,
  dialog,
  Menu,
  type MenuItemConstructorOptions,
} from 'electron';

function showAboutDialog(): void {
  const detail = [
    `Version ${app.getVersion()}`,
    `Electron ${process.versions.electron}`,
    `Chromium ${process.versions.chrome}`,
    `Node.js ${process.versions.node}`,
  ].join('\n');

  const options = {
    type: 'info' as const,
    title: 'About Class Progress Presenter',
    message: 'Class Progress Presenter',
    detail,
    buttons: ['OK'],
    noLink: true,
  };

  // Parent the dialog to the focused window so it behaves as a modal child
  const parent = BrowserWindow.getFocusedWindow();
  if (parent) {
    void dialog.showMessageBox(parent, options);
  } else {
    void dialog.showMessageBox(options);
  }
}

export function buildMenuTemplate(isDev: boolean): MenuItemConstructorOptions[] {
  const isMac = process.platform === 'darwin';

  return [
    // macOS expects an application menu as the first item
    ...(isMac ? [{ role: 'appMenu' } as MenuItemConstructorOptions] : []),
    {
      label: '&File',
      submenu: [
        {
          label: 'Close Window',
          accelerator: 'CmdOrCtrl+W',
          click: (_item, focusedWindow) => {
            focusedWindow?.close();
          },
        },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: '&Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: '&View',
      submenu: [
        // Reload and DevTools are developer tools: hidden in production builds
        ...(isDev
          ? ([
              { role: 'reload' },
              { role: 'forceReload' },
              { type: 'separator' },
            ] as MenuItemConstructorOptions[])
          : []),
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        ...(isDev
          ? ([
              { type: 'separator' },
              { role: 'toggleDevTools' },
            ] as MenuItemConstructorOptions[])
          : []),
      ],
    },
    {
      role: 'help',
      label: '&Help',
      submenu: [
        {
          label: 'About Class Progress Presenter',
          click: () => showAboutDialog(),
        },
      ],
    },
  ];
}

export function installAppMenu(isDev: boolean): void {
  Menu.setApplicationMenu(Menu.buildFromTemplate(buildMenuTemplate(isDev)));
}
