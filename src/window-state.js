'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { app, screen } = require('electron');

const MIN_WIDTH = 1000;
const MIN_HEIGHT = 700;
const MAX_DEFAULT_WIDTH = 1720;

let saveTimer = null;

function stateFile() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function readState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const { x, y, width, height } = parsed;

    if (![x, y, width, height].every(Number.isFinite)) return null;
    if (width < MIN_WIDTH || height < MIN_HEIGHT) return null;

    return { x, y, width, height, maximized: Boolean(parsed.maximized) };
  } catch {
    return null;
  }
}

function visibleOnSomeDisplay(bounds) {
  return screen.getAllDisplays().some(({ workArea }) => (
    bounds.x < workArea.x + workArea.width
    && bounds.x + bounds.width > workArea.x
    && bounds.y < workArea.y + workArea.height
    && bounds.y + bounds.height > workArea.y
  ));
}

function fitToDisplay(bounds) {
  const { workArea } = screen.getDisplayMatching(bounds);
  const width = Math.min(bounds.width, workArea.width);
  const height = Math.min(bounds.height, workArea.height);

  return {
    width,
    height,
    x: Math.min(Math.max(bounds.x, workArea.x), workArea.x + workArea.width - width),
    y: Math.min(Math.max(bounds.y, workArea.y), workArea.y + workArea.height - height),
    maximized: bounds.maximized,
  };
}

function defaultBounds() {
  const { workArea } = screen.getPrimaryDisplay();
  const width = Math.min(
    MAX_DEFAULT_WIDTH,
    Math.max(MIN_WIDTH, Math.round(workArea.width * 0.92)),
  );
  const height = Math.max(MIN_HEIGHT, Math.round(workArea.height * 0.94));

  return {
    width,
    height,
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 2),
    maximized: false,
  };
}

function getInitialBounds() {
  const saved = readState();
  if (saved && visibleOnSomeDisplay(saved)) return fitToDisplay(saved);
  return defaultBounds();
}

function writeState(win) {
  if (!win || win.isDestroyed()) return;

  const { x, y, width, height } = win.getNormalBounds();
  const state = { x, y, width, height, maximized: win.isMaximized() };

  try {
    fs.mkdirSync(path.dirname(stateFile()), { recursive: true });
    fs.writeFileSync(stateFile(), `${JSON.stringify(state, null, 2)}\n`);
  } catch {
    // Losing window state is not worth bothering the user about.
  }
}

function trackWindowState(win) {
  const scheduleSave = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => writeState(win), 500);
  };

  win.on('resize', scheduleSave);
  win.on('move', scheduleSave);
  win.on('maximize', scheduleSave);
  win.on('unmaximize', scheduleSave);
  win.on('close', () => {
    clearTimeout(saveTimer);
    writeState(win);
  });
}

module.exports = { getInitialBounds, trackWindowState };
