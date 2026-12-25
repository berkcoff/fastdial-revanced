# FastDial Revanced

Customizable visual bookmarks dashboard for Google Chrome (Manifest V3).

## Features
- Bookmark tiles and folders backed by Chrome Bookmarks API.
- Local screenshot capture and screenshot cache, including Yandex Weather URL normalization.
- JSON export/import for settings, bookmark trees and optional screenshots.
- English and Russian UI with a language selector.
- Solid, gradient and HTTPS image backgrounds.
- Folder title typography controls: font, size, weight, color and italic.

## Development
Run `npm test` to validate the extension. Load this directory from `chrome://extensions/` with Developer mode enabled.

## Privacy
Screenshots are captured locally through Chrome `captureVisibleTab` and stored in `chrome.storage.local`. No third-party screenshot service is used.

## License
MIT
