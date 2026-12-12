'use strict';

const fs = require('node:fs');
const path = require('node:path');

const {
  app,
  BrowserWindow,
  Menu,
  dialog,
  session,
  shell,
} = require('electron');

const {
  APP_NAME,
  HOME_URL,
  isInAppUrl,
  isAuthUrl,
  isSafeExternalUrl,
} = require('./constants');
const { configureSession } = require('./session');
const { buildApplicationMenu } = require('./menu');
const { attachContextMenu } = require('./context-menu');
const { getInitialBounds, trackWindowState } = require('./window-state');

const isDev = process.argv.includes('--dev');
const MAX_LOAD_RETRIES = 4;

app.setName(APP_NAME);

// Keep cookies, storage and window state in one place for both `npm start`
// and the packaged app, so you only ever log in once.
app.setPath('userData', path.join(app.getPath('appData'), APP_NAME));

let mainWindow = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', focusMainWindow);
  app.on('web-contents-created', handleWebContentsCreated);
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    else focusMainWindow();
  });

  app.whenReady().then(start);
}

function start() {
  app.setAboutPanelOptions({
    applicationName: `${APP_NAME} Desktop`,
    applicationVersion: app.getVersion(),
    version: `Electron ${process.versions.electron} · Chromium ${process.versions.chrome}`,
    copyright: 'Unofficial desktop wrapper for instagram.com.',
  });

  // In development the Dock would otherwise show the stock Electron icon.
  if (process.platform === 'darwin' && app.dock) {
    const dockIcon = path.join(__dirname, '..', 'build', 'icon.png');
    if (fs.existsSync(dockIcon)) app.dock.setIcon(dockIcon);
  }

  configureSession(session.defaultSession, () => mainWindow);
  createMainWindow();
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    if (app.isReady()) createMainWindow();
    return;
  }

  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    focusMainWindow();
    return;
  }

  const { maximized, ...bounds } = getInitialBounds();

  const win = new BrowserWindow({
    ...bounds,
    minWidth: 1000,
    minHeight: 700,
    title: APP_NAME,
    backgroundColor: '#ffffff',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      backgroundThrottling: false,
      webviewTag: false,
    },
  });

  mainWindow = win;

  trackWindowState(win);
  attachContextMenu(win);
  guardContents(win.webContents, { allowAuth: true });
  refreshMenu(win);

  if (maximized) win.maximize();

  win.once('ready-to-show', () => {
    win.show();
    if (isDev) win.webContents.openDevTools({ mode: 'detach' });
  });

  // A cached service-worker shell can occasionally skip ready-to-show.
  const revealTimer = setTimeout(() => {
    if (!win.isDestroyed() && !win.isVisible()) win.show();
  }, 4000);

  win.on('closed', () => {
    clearTimeout(revealTimer);
    if (mainWindow === win) mainWindow = null;
  });

  win.on('page-title-updated', (event) => event.preventDefault());
  win.on('unresponsive', handleUnresponsive);

  const contents = win.webContents;
  let loadAttempts = 0;
  let retryTimer = null;

  contents.on('did-finish-load', () => {
    loadAttempts = 0;
    refreshMenu(win);
  });

  contents.on('did-fail-load', (
    _event,
    errorCode,
    errorDescription,
    validatedURL,
    isMainFrame,
  ) => {
    // -3 is ERR_ABORTED, which is normal when a navigation is superseded.
    if (!isMainFrame || errorCode === -3) return;
    if (loadAttempts >= MAX_LOAD_RETRIES || retryTimer) return;

    loadAttempts += 1;
    const target = isInAppUrl(validatedURL) ? validatedURL : HOME_URL;

    console.warn(
      `[instagram] load failed (${errorCode} ${errorDescription}); `
      + `retry ${loadAttempts}/${MAX_LOAD_RETRIES}`,
    );

    retryTimer = setTimeout(() => {
      retryTimer = null;
      if (!win.isDestroyed()) win.loadURL(target);
    }, 1500 * loadAttempts);
  });

  contents.on('did-navigate', () => refreshMenu(win));
  contents.on('did-navigate-in-page', () => refreshMenu(win));

  contents.on('render-process-gone', (_event, details) => {
    if (details.reason === 'clean-exit' || win.isDestroyed()) return;

    dialog.showMessageBox(win, {
      type: 'error',
      buttons: ['Reload', 'Quit'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
      message: 'Instagram stopped unexpectedly.',
      detail: `Chromium reported: ${details.reason}.`,
    }).then(({ response }) => {
      if (win.isDestroyed()) return;
      if (response === 0) win.webContents.reload();
      else app.quit();
    });
  });

  win.loadURL(HOME_URL);
}

function handleUnresponsive() {
  const win = mainWindow;
  if (!win || win.isDestroyed()) return;

  dialog.showMessageBox(win, {
    type: 'warning',
    buttons: ['Keep Waiting', 'Reload'],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
    message: 'Instagram is not responding.',
    detail: 'You can keep waiting or reload the page.',
  }).then(({ response }) => {
    if (response === 1 && !win.isDestroyed()) win.webContents.reload();
  });
}

/**
 * Keep navigations inside the app only for Instagram/Facebook (plus the login
 * providers, so OAuth popups can complete and share the session). Everything
 * else goes to the default browser.
 */
function guardContents(contents, { allowAuth }) {
  const isAllowed = (url) => (
    isInAppUrl(url) || (allowAuth && isAuthUrl(url))
  );

  contents.on('will-navigate', (event, url) => {
    if (isAllowed(url)) return;
    event.preventDefault();
    openExternal(url);
  });

  contents.on('will-redirect', (event, url, _isInPlace, isMainFrame) => {
    if (!isMainFrame || isAllowed(url)) return;
    event.preventDefault();
    openExternal(url);
  });

  contents.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank' || isAllowed(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: popupWindowOptions(),
      };
    }

    openExternal(url);
    return { action: 'deny' };
  });
}

function popupWindowOptions() {
  return {
    width: 560,
    height: 760,
    minWidth: 420,
    minHeight: 520,
    parent: mainWindow ?? undefined,
    autoHideMenuBar: true,
    backgroundColor: '#ffffff',
    title: APP_NAME,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  };
}

// Child windows (OAuth, "open in new window") are created by Chromium, not by
// us, so apply the same guards and native context menu to them.
function handleWebContentsCreated(_event, contents) {
  setImmediate(() => {
    if (contents.isDestroyed()) return;
    if (mainWindow && contents === mainWindow.webContents) return;
    if (contents.getType() !== 'window') return;

    guardContents(contents, { allowAuth: true });

    const win = BrowserWindow.fromWebContents(contents);
    if (win && !win.isDestroyed()) attachContextMenu(win);
  });
}

function openExternal(url) {
  if (isSafeExternalUrl(url)) shell.openExternal(url);
}

function refreshMenu(win) {
  if (!win || win.isDestroyed()) return;
  Menu.setApplicationMenu(buildApplicationMenu(win));
}
