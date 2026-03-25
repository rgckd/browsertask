# Quick Task Capture

Chrome Extension scaffold for creating Google Tasks from a keyboard shortcut, with optional screenshot capture and Google Drive upload.

The toolbar icon opens a small control panel for shortcut settings and direct access to the screenshot folder in Drive.

This repository is ready to share on GitHub as source code for collaborators and testers.

Release guide: see [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md).

## Workspace Layout

The extension source lives in [extension/manifest.json](extension/manifest.json).

## GitHub Sharing

This repo is suitable for:

1. Source sharing on GitHub.
2. Developer collaboration.
3. Tester installs via `Load unpacked`.

This repo is not, by itself, a polished end-user distribution channel. For non-technical users, the correct next step is Chrome Web Store publishing.

## Quick Start

1. Clone or download this repository.
2. Open Chrome and go to `chrome://extensions`.
3. Turn on `Developer mode`.
4. Click `Load unpacked`.
5. Select the [extension](extension) folder.
6. Configure Google OAuth as described below.
7. Open a normal web page and press `Ctrl+Shift+K` or `Command+Shift+K`.

## Implemented Flow

1. Press `Ctrl+Shift+K` on Windows/Linux or `Command+Shift+K` on macOS.
2. The extension injects an overlay into the active tab.
3. Choose one of these paths:
   - Drag a selection to capture a screenshot.
   - Click `Text only` to create a task without an image.
4. Fill in task title, optional due date, and optional reminder text.
5. The extension authenticates with Google.
6. If a screenshot exists, it uploads the image to a dedicated Google Drive folder.
7. It creates a task in the default Google Tasks list.

## Toolbar Controls

Click the extension icon in the Chrome toolbar to:

1. Start a capture from the popup.
2. See the current keyboard shortcut.
3. Open `chrome://extensions/shortcuts` and change the keyboard shortcut.
4. Open the `Quick Task Capture` screenshot folder in Google Drive.

## Required Setup

1. Open Google Cloud Console.
2. Create or select a project.
3. Enable these APIs:
   - Google Tasks API
   - Google Drive API
4. Create an OAuth client for a Chrome Extension.
5. Set `oauth2.client_id` in [extension/manifest.json](extension/manifest.json) to your Chrome Extension OAuth client ID.
6. Load the [extension](extension) folder as an unpacked extension in Chrome.

## Tester Notes

If you share this repo with other people, keep these constraints in mind:

1. Google OAuth for Chrome extensions is tied to the extension identity.
2. If your Google OAuth consent screen is still in testing, only users added as test users can sign in.
3. People loading the repo unpacked may need to use the same allowed extension identity, or configure their own Google Cloud OAuth client.
4. Sharing the source code on GitHub is easy; sharing a frictionless install to non-technical users usually requires Chrome Web Store publishing.

## Recommended Repo Contents

Commit these files:

1. [extension/background.js](extension/background.js)
2. [extension/composer.js](extension/composer.js)
3. [extension/contentScript.js](extension/contentScript.js)
4. [extension/overlay.js](extension/overlay.js)
5. [extension/popup.html](extension/popup.html)
6. [extension/popup.js](extension/popup.js)
7. [extension/popup.css](extension/popup.css)
8. [extension/styles.css](extension/styles.css)
9. [extension/utils/imageCrop.js](extension/utils/imageCrop.js)
10. [extension/manifest.json](extension/manifest.json)
11. [README.md](README.md)
12. [.gitignore](.gitignore)

## Important Notes

- The Google Tasks API supports `due`, but it does not expose a first-class reminder field in this scaffold. The reminder input is preserved in task notes.
- Injected page scripts avoid ES module imports so the scaffold can run without a bundler.
- Crop coordinates are scaled against the captured image to reduce high-DPI offset issues.
- Screenshots are stored in a Drive folder named `Quick Task Capture`, with filenames based on the task title plus a timestamp.
- If Drive upload fails, the task is still created without the screenshot link.
- If token reuse fails with `401`, the extension clears the cached token and prompts for auth again.
- The toolbar icon uses Chrome's default extension icon until custom icons are added under [extension/icons](extension/icons).

## Files

- [extension/background.js](extension/background.js): command handler, CSS/script injection, screenshot capture bridge.
- [extension/contentScript.js](extension/contentScript.js): bootstraps the injected UI flow.
- [extension/overlay.js](extension/overlay.js): overlay mode picker, drag selection, screenshot fallback logic.
- [extension/composer.js](extension/composer.js): task form UI and local draft persistence.
- [extension/googleApi.js](extension/googleApi.js): OAuth, Drive upload, Google Tasks creation.
- [extension/popup.html](extension/popup.html): toolbar popup markup.
- [extension/popup.js](extension/popup.js): toolbar popup behavior and commands.
- [extension/popup.css](extension/popup.css): toolbar popup styles.
- [extension/utils/imageCrop.js](extension/utils/imageCrop.js): high-DPI-aware image cropping.
- [extension/styles.css](extension/styles.css): overlay and composer styling.

## Future Distribution

If you want broader distribution later:

1. Add real extension icons.
2. Publish to the Chrome Web Store.
3. Configure the final published extension ID in Google Cloud OAuth.
4. Share the store link instead of asking users to load the folder manually.