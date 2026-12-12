'use strict';

const { dialog } = require('electron');

const { USER_AGENT, CH_UA } = require('./constants');

// Safe to grant without asking. Everything else has to be a deliberate choice.
const ALWAYS_ALLOWED = new Set([
  'notifications',
  'fullscreen',
  'clipboard-sanitized-write',
  'pointerLock',
]);

// Remember microphone/camera choices for the lifetime of the app so the user
// is not asked on every Instagram call.
const mediaDecisions = new Map();

function describeMedia(types = []) {
  const hasAudio = types.includes('audio');
  const hasVideo = types.includes('video');

  if (hasAudio && hasVideo) return 'camera and microphone';
  if (hasVideo) return 'camera';
  return 'microphone';
}

function safeOrigin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return 'This site';
  }
}

function configureSession(ses, getParentWindow) {
  ses.setUserAgent(USER_AGENT);

  // Chromium's client hints would still advertise "Electron" even with the
  // user agent overridden, so rewrite them to match desktop Chrome.
  ses.webRequest.onBeforeSendHeaders((details, callback) => {
    const { requestHeaders } = details;

    for (const name of Object.keys(requestHeaders)) {
      const header = name.toLowerCase();

      if (header === 'user-agent') {
        requestHeaders[name] = USER_AGENT;
      } else if (header === 'sec-ch-ua') {
        requestHeaders[name] = CH_UA;
      } else if (header === 'sec-ch-ua-full-version-list') {
        delete requestHeaders[name];
      }
    }

    callback({ requestHeaders });
  });

  ses.setPermissionRequestHandler((contents, permission, callback, details) => {
    if (ALWAYS_ALLOWED.has(permission)) {
      callback(true);
      return;
    }

    if (permission !== 'media') {
      callback(false);
      return;
    }

    const types = details.mediaTypes ?? [];
    const origin = safeOrigin(details.requestingUrl || contents.getURL());
    const key = `${origin}|${[...types].sort().join(',')}`;

    if (mediaDecisions.has(key)) {
      callback(mediaDecisions.get(key));
      return;
    }

    const parent = getParentWindow?.();
    const options = {
      type: 'question',
      buttons: ['Allow', 'Deny'],
      defaultId: 1,
      cancelId: 1,
      noLink: true,
      message: `Allow ${origin} to use your ${describeMedia(types)}?`,
      detail:
        'Instagram uses the microphone for voice messages and the camera for video features.',
    };

    const prompt = parent
      ? dialog.showMessageBox(parent, options)
      : dialog.showMessageBox(options);

    prompt
      .then(({ response }) => {
        const allowed = response === 0;
        mediaDecisions.set(key, allowed);
        callback(allowed);
      })
      .catch(() => callback(false));
  });

  // Synchronous permission checks (navigator.permissions.query) must agree
  // with the asynchronous handler above or Chromium hides the feature.
  ses.setPermissionCheckHandler((_contents, permission) => (
    ALWAYS_ALLOWED.has(permission) || permission === 'media'
  ));
}

module.exports = { configureSession };
