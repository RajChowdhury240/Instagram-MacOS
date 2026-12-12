'use strict';

const { app, Menu, shell } = require('electron');

const { APP_NAME, HOME_URL, isSafeExternalUrl } = require('./constants');

function buildApplicationMenu(win) {
  const isMac = process.platform === 'darwin';
  const contents = win.webContents;

  const run = (action) => () => {
    if (!win.isDestroyed()) action(contents);
  };

  const history = contents.navigationHistory;

  const template = [
    ...(isMac
      ? [{
        label: APP_NAME,
        submenu: [
          { role: 'about', label: `About ${APP_NAME}` },
          { type: 'separator' },
          { role: 'services' },
          { type: 'separator' },
          { role: 'hide', label: `Hide ${APP_NAME}` },
          { role: 'hideOthers' },
          { role: 'unhide' },
          { type: 'separator' },
          { role: 'quit', label: `Quit ${APP_NAME}` },
        ],
      }]
      : []),
    {
      label: 'File',
      submenu: [
        {
          label: 'Open in Browser',
          click: run((wc) => {
            const url = wc.getURL();
            if (isSafeExternalUrl(url)) shell.openExternal(url);
          }),
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        {
          label: 'Reload',
          accelerator: 'CmdOrCtrl+R',
          click: run((wc) => wc.reload()),
        },
        {
          label: 'Force Reload',
          accelerator: 'Shift+CmdOrCtrl+R',
          click: run((wc) => wc.reloadIgnoringCache()),
        },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        {
          label: 'Toggle Developer Tools',
          accelerator: isMac ? 'Alt+Cmd+I' : 'Ctrl+Shift+I',
          click: run((wc) => wc.toggleDevTools()),
        },
      ],
    },
    {
      label: 'Navigate',
      submenu: [
        {
          label: 'Back',
          accelerator: 'CmdOrCtrl+[',
          enabled: history.canGoBack(),
          click: run((wc) => wc.navigationHistory.goBack()),
        },
        {
          label: 'Forward',
          accelerator: 'CmdOrCtrl+]',
          enabled: history.canGoForward(),
          click: run((wc) => wc.navigationHistory.goForward()),
        },
        { type: 'separator' },
        {
          label: 'Home',
          accelerator: 'CmdOrCtrl+Shift+H',
          click: run((wc) => wc.loadURL(HOME_URL)),
        },
      ],
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        {
          label: 'Instagram Help Center',
          click: () => shell.openExternal('https://help.instagram.com/'),
        },
      ],
    },
  ];

  return Menu.buildFromTemplate(template);
}

module.exports = { buildApplicationMenu };
