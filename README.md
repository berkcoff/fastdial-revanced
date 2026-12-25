# FastDial Revanced

Customizable visual bookmarks dashboard for Google Chrome (Manifest V3).

## Features
- Bookmark tiles and folders backed by Chrome Bookmarks API.
- Local screenshot capture and screenshot cache.
- JSON export/import for settings, bookmark trees and optional screenshots.
- English and Russian UI with a language selector.
- Solid, gradient, HTTPS image and local image backgrounds.
- Tile and folder title typography, height, background color and alignment controls.

## Development
Run `npm test` to validate the extension. Load this directory from `chrome://extensions/` with Developer mode enabled.

## Documentation
[Russian README](README_RU.md).

## Privacy
Screenshots are captured locally through Chrome `captureVisibleTab` and stored in `chrome.storage.local`. No third-party screenshot service is used.

## License
MIT (see [LICENSE](LICENSE)).

## Maintainer

**kot-begem0t**

Contact: [berckof@gmail.com](mailto:berckof@gmail.com)

## CI and release package

GitHub Actions runs `npm ci`, `npm test`, and prepares a clean extension package on pushes and pull requests. Run `npm run package` locally to prepare `dist/extension` for Chrome Web Store packaging. Store listing and submission notes are in [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md).
