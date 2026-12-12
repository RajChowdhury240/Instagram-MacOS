'use strict';

const { clipboard, Menu, shell } = require('electron');

const { isHttpUrl } = require('./constants');

function attachContextMenu(win) {
  win.webContents.on('context-menu', (_event, params) => {
    if (win.isDestroyed()) return;

    const contents = win.webContents;
    const template = [];
    const selection = (params.selectionText ?? '').trim();

    if (params.linkURL && isHttpUrl(params.linkURL)) {
      template.push(
        {
          label: 'Open Link in Browser',
          click: () => shell.openExternal(params.linkURL),
        },
        {
          label: 'Copy Link',
          click: () => clipboard.writeText(params.linkURL),
        },
        { type: 'separator' },
      );
    }

    if (params.mediaType === 'image' && isHttpUrl(params.srcURL)) {
      template.push(
        {
          label: 'Save Image As…',
          click: () => contents.downloadURL(params.srcURL),
        },
        {
          label: 'Copy Image',
          click: () => contents.copyImageAt(params.x, params.y),
        },
        {
          label: 'Copy Image Address',
          click: () => clipboard.writeText(params.srcURL),
        },
        { type: 'separator' },
      );
    }

    if (params.mediaType === 'video' && isHttpUrl(params.srcURL)) {
      template.push(
        {
          label: 'Open Video in Browser',
          click: () => shell.openExternal(params.srcURL),
        },
        {
          label: 'Copy Video Address',
          click: () => clipboard.writeText(params.srcURL),
        },
        { type: 'separator' },
      );
    }

    if (params.isEditable) {
      template.push(
        { label: 'Undo', click: () => contents.undo() },
        { label: 'Redo', click: () => contents.redo() },
        { type: 'separator' },
        { label: 'Cut', click: () => contents.cut() },
        { label: 'Copy', click: () => contents.copy() },
        { label: 'Paste', click: () => contents.paste() },
        { type: 'separator' },
        { label: 'Select All', click: () => contents.selectAll() },
      );
    } else if (selection) {
      template.push(
        { label: 'Copy', click: () => contents.copy() },
        { type: 'separator' },
      );
    }

    const history = contents.navigationHistory;
    template.push(
      {
        label: 'Back',
        enabled: history.canGoBack(),
        click: () => history.goBack(),
      },
      {
        label: 'Forward',
        enabled: history.canGoForward(),
        click: () => history.goForward(),
      },
      { label: 'Reload', click: () => contents.reload() },
    );

    while (template.length > 0 && template.at(-1).type === 'separator') {
      template.pop();
    }

    Menu.buildFromTemplate(template).popup({ window: win });
  });
}

module.exports = { attachContextMenu };
