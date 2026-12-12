'use strict';

const APP_NAME = 'Instagram';
const HOME_URL = 'https://www.instagram.com/';

const CHROME_MAJOR = process.versions.chrome.split('.')[0];

// Present as desktop Chrome instead of Electron. Instagram serves its full
// desktop layout to desktop browsers, and a normal UA keeps login, video
// playback and the composer on the standard web paths.
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  `(KHTML, like Gecko) Chrome/${CHROME_MAJOR}.0.0.0 Safari/537.36`;

const CH_UA =
  `"Chromium";v="${CHROME_MAJOR}", "Google Chrome";v="${CHROME_MAJOR}", ` +
  '"Not-A.Brand";v="99"';

// Pages that belong inside the app window.
const APP_HOSTS = ['instagram.com', 'facebook.com'];

// Pages allowed to open in an in-app popup (login providers included so the
// popup can talk back to `window.opener` and share the session).
const AUTH_HOSTS = [
  'instagram.com',
  'facebook.com',
  'google.com',
  'gstatic.com',
  'googleusercontent.com',
  'apple.com',
];

function hostIn(url, domains) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;

  const hostname = parsed.hostname.toLowerCase();
  return domains.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
  );
}

const isInAppUrl = (url) => hostIn(url, APP_HOSTS);
const isAuthUrl = (url) => hostIn(url, AUTH_HOSTS);
const isHttpUrl = (url) => /^https?:\/\//i.test(url);
const isSafeExternalUrl = (url) => /^(https?:|mailto:|tel:)/i.test(url);

module.exports = {
  APP_NAME,
  HOME_URL,
  USER_AGENT,
  CH_UA,
  isInAppUrl,
  isAuthUrl,
  isHttpUrl,
  isSafeExternalUrl,
};
