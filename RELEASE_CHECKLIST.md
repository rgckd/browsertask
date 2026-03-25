# Quick Task Capture Release Checklist

Use this checklist when sharing updates with testers or preparing for public distribution.

## 1) Preflight

1. Reload the unpacked extension from chrome://extensions.
2. Verify keyboard shortcut works on normal web pages.
3. Verify toolbar popup actions:
   - Capture now
   - Change keyboard shortcut
   - Open screenshot folder
4. Create one text-only task.
5. Create one screenshot task.
6. Confirm screenshot uploads to the Drive folder named Quick Task Capture.

## 2) Google Cloud Configuration

1. Google Tasks API is enabled.
2. Google Drive API is enabled.
3. OAuth consent screen is configured.
4. Required scopes are present:
   - https://www.googleapis.com/auth/tasks
   - https://www.googleapis.com/auth/drive.file
5. OAuth client type is Chrome Extension.
6. Extension OAuth client id matches extension/manifest.json.

## 3) Tester Readiness

1. If OAuth consent is in testing, all testers are added as test users.
2. Testers can load unpacked extension from the extension folder.
3. README Quick Start steps are accurate.
4. Known limitations are documented in README.

## 4) GitHub Release Hygiene

1. git status is clean.
2. README reflects current features.
3. RELEASE_CHECKLIST is updated.
4. Commit message is clear and action-oriented.
5. Push to origin succeeds.

## 5) Optional Chrome Web Store Path

1. Add production icons in extension/icons.
2. Prepare store listing content and screenshots.
3. Publish extension to Chrome Web Store.
4. Re-check OAuth with published extension id.
5. Share store link instead of unpacked install instructions.
