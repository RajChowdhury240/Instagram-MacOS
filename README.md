# Instagram for macOS

An unofficial Electron wrapper that runs [instagram.com](https://www.instagram.com/) in its full desktop layout inside a real macOS window — crisp at native Retina resolution, with a persistent login, native menus, and right-click actions.

Not affiliated with Instagram or Meta.

## Features

- **Full desktop layout** — presents as desktop Chrome, so Instagram serves its normal 3-column web app instead of a mobile or embedded-browser view. No Electron branding in the user agent.
- **Native Retina rendering** — no forced scale factor. The window renders at 2× on Retina displays (`NSHighResolutionCapable` is set in the built app).
- **Remembers everything** — window size, position, and maximized state are restored on launch. Login cookies live in a persistent session.
- **Native window** — standard macOS traffic lights, resizable, full-screen, zoom, and keyboard shortcuts.
- **Native menu bar** — App, File, Edit, View, Navigate, Window, and Help menus, with working cut/copy/paste, reload, zoom, and back/forward.
- **Right-click actions** — save or copy images, copy/open links, and the usual edit actions in text fields.
- **Links behave like a browser** — Instagram and Facebook stay in the app; everything else opens in your default browser. Login popups stay in-app so `window.opener` and the shared session keep working.
- **Permissions** — notifications and full screen are allowed. Microphone/camera access asks once with a native dialog.
- **One login for dev and the packaged app** — both use the same data directory.

## Requirements

- macOS on Apple Silicon (the packaging config targets `arm64`)
- Node.js 22.12 or newer (you have Node 26)
- Xcode command line tools for `codesign` / `iconutil` (already present on most Macs)

## Run it

```bash
npm install
npm start
```

`npm run dev` does the same and opens DevTools. The first `npm start` downloads the Electron binary (~100 MB) if needed. The first launch loads Instagram's login page; sign in with your username/password or "Log in with Facebook" and the session persists.

## Build a real app

```bash
npm run pack   # dist/mac-arm64/Instagram.app
npm run dist   # dist/Instagram-1.0.0-arm64.dmg
```

Then drag **Instagram.app** into `/Applications` (the DMG includes the shortcut). The build is automatically ad-hoc signed, so it launches on Apple Silicon without a Developer ID.

If you move the app between machines and Gatekeeper complains, either right-click the app and choose **Open**, or run:

```bash
xattr -dr com.apple.quarantine "/Applications/Instagram.app"
```

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `⌘R` | Reload |
| `⇧⌘R` | Force reload (ignore cache) |
| `⌘0` | Actual size |
| `⌘+` / `⌘-` | Zoom in / out |
| `⌘[` / `⌘]` | Back / forward |
| `⇧⌘H` | Go to Instagram home |
| `⌃⌘F` | Toggle full screen |
| `⌥⌘I` | Toggle Developer Tools |
| `⌘W` | Close window (app stays in the Dock) |
| `⌘Q` | Quit |

## Where your data lives

```
~/Library/Application Support/Instagram/
```

That directory holds the Chromium profile (cookies, local storage, service workers) and `window-state.json`. To log out completely or start fresh, quit the app and delete that folder.

## Project layout

```
src/main.js           App lifecycle, main window, navigation guards, retries
src/constants.js      URLs, host allowlists, Chrome user agent
src/session.js        User-agent/client-hint rewrite, permission prompts
src/menu.js           macOS application menu
src/context-menu.js   Right-click menu for links, images, text
src/window-state.js   Window bounds persistence and display fitting
build/icon.svg        Icon source
scripts/make-icon.sh  SVG → .icns/.png using built-in macOS tools
scripts/after-pack.js Ad-hoc signing after packaging
```

## Notes and limitations

- **Unofficial.** This is a personal wrapper around the website. Instagram may change its web app or terms at any time.
- **Push notifications** — the page's notification permission is granted, but Chromium's Web Push service is not available in Electron builds. Instagram's server-sent push alerts may not arrive; in-app badges and direct `Notification` API calls still work.
- **Sign-in options** — username/password and Facebook login are supported. Instagram's site does not currently offer Google sign-in on this page; Apple sign-in, if shown, is allowed in-app too.
- **DRM** — not needed. Instagram video is standard MP4/H.264.
- **"Native resolution"** — the app never forces `deviceScaleFactor`, so it uses the display's native 2× backing store. The default window is 92% of the work area (capped at 1720 pt wide, where Instagram's layout is comfortable) and can be resized or taken full screen.

## Customizing

- Change the default size cap in `src/window-state.js` (`MAX_DEFAULT_WIDTH`).
- Change or add allowed hosts in `src/constants.js` (`APP_HOSTS`, `AUTH_HOSTS`).
- Replace `build/icon.svg` and run `npm run icon` to regenerate the macOS icon.
- Building for Intel as well: change the `build.mac.target` arch list in `package.json` to `["arm64", "x64"]` or build a universal binary.
