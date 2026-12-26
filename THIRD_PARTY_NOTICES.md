# Third-party notices

## Chrome Web Store release package

The active FastDial Revanced release package is assembled by scripts/prepare-release.js. It contains the active New Tab, settings, popup, and privacy-policy UI. The release builder excludes the donation page, donation scripts/styles, donation QR assets, unused legacy libs trees, and unused legacy scripts/styles.

The active release package does not bundle third-party JavaScript libraries or third-party web fonts. It uses browser-provided Chrome Extension APIs and local project-owned HTML, CSS, JavaScript, and image assets.

## Legacy source retained in the repository (not included in the release ZIP)

The source repository still contains historical components that are not copied into the active release package:

| Component | License declared by upstream |
|---|---|
| html2canvas | MIT |
| jQuery | MIT |
| jQuery UI | MIT |
| Material Design Lite | Apache License 2.0 |
| Farbtastic Color Picker | GNU GPL version 2 or later |
| ContextMenu jQuery plugin | Dual licensed under MIT and GNU GPL |
| UUID.core.js | MIT |
| Material Icons font | Apache License 2.0 |
| Roboto font | Apache License 2.0 |

These legacy files are retained for source-history/reference purposes only. Do not re-add them to the distributed package without rechecking the upstream license notices and including the applicable license texts. In particular, Farbtastic is GPL-licensed; keeping it out of the shipped package avoids introducing that legacy license into the active release.
