# Chrome Web Store preparation — FastDial Revanced
Updated: 2026-12-27 | Reviewed release: v1.0.13

## Single purpose
FastDial Revanced replaces Chrome's New Tab page with a visual dashboard for viewing and organizing Chrome bookmarks. Related features include nested bookmark folders, layout customization, local screenshots and page previews, and backup/restore. Search uses Chrome's Search API and the default search provider configured by the user.

The unused Omnibox keyword/handler has been removed.

## Listing copy
**Short description:** A customizable new-tab dashboard for organizing Chrome bookmarks into visual tiles and folders.
**Detailed description:**
FastDial Revanced turns your Chrome New Tab page into a visual bookmark dashboard. Organize websites into tiles and nested folders, customize the layout, and use local screenshots and previews to recognize saved sites.
- Create, rename, move, and organize bookmark tiles and folders.
- Customize columns, tile sizes, page width, typography, and backgrounds.
- Use locally stored screenshots, page previews, and favicons.
- Search with the default search provider configured in Chrome.
- Export and restore FastDial settings, bookmark layout, and local image cache.
- Choose English or Russian for the interface.

Most-visited sites are imported only after the user chooses the import action and grants optional Top Sites permission. Page Preview requests access to the relevant saved-bookmark site. Bulk screenshot capture requests optional all-sites access only after the user starts that operation. Bookmarks and settings are processed locally and are not sent to the developer.

**Support:** berckof@gmail.com
**Project:** https://github.com/berkcoff/fastdial-revanced
**Privacy policy:** https://berkcoff.github.io/fastdial-revanced/privacy.html

## Permissions
| Permission | Status | Justification |
|---|---|---|
| bookmarks | Required | Read and manage FastDial bookmark tiles and folders. |
| storage | Required | Store settings, language, and local cache metadata. |
| unlimitedStorage | Required | Store locally generated screenshots and cached image data. |
| activeTab | Required | Temporary host access to the current tab after a user action for current-tab screenshot workflows. |
| search | Required | Submit search text through chrome.search.query() to Chrome's configured default provider. |
| contextMenus | Required | Provide bookmark and screenshot commands in Chrome's context menu. |
| favicon | Required | Display Chrome favicon resources for saved websites. |
| topSites | Optional | Read most-visited sites only after the user chooses import and approves access. |
| <all_urls> | Optional host permission | Used by bulk screenshot capture, which opens/navigates temporary tabs to bookmark URLs across different sites and calls tabs.captureVisibleTab() for the active tab in each temporary tab. The permission is requested only after the user explicitly starts a screenshot/refresh action. |

The extension does not request the broad tabs or scripting permission.

### Important review note: optional <all_urls>
Chrome documents that tabs.captureVisibleTab() requires either <all_urls> or activeTab. activeTab grants temporary host access to the tab associated with the user's invocation; it does not provide blanket access to every unrelated bookmark origin visited by the bulk workflow. The current implementation captures pages across arbitrary bookmark domains in temporary tabs, so it requests optional <all_urls> after the user initiates the operation.

This is an implementation-specific justification, not a claim that every captureVisibleTab() use requires <all_urls>. A narrower alternative would be to request optional host access for the exact bookmark origins being processed, then capture only those origins. That would require a separate implementation change and testing; it is not what v1.0.9 currently does.

Dashboard justification (suggested wording):
"Optional access to all websites is requested only when the user starts bulk screenshot creation or refresh. FastDial opens temporary tabs for the user's saved bookmark URLs and uses chrome.tabs.captureVisibleTab() to capture each active page. The permission is needed because the operation may span arbitrary website origins; it is not requested at installation and is not used for background browsing or data collection."

Do not describe this permission as harmless or minimize its scope. It grants broad site access while enabled, so the in-product explanation and Dashboard justification must be clear and consistent.

## Privacy and data declarations
The local and public Privacy Policy must remain identical and describe:
- Bookmark titles, URLs, and folder structure used by the dashboard.
- Top Sites data read only after explicit user action and optional permission approval.
- Search text passed to Chrome's configured default search provider.
- Local settings, screenshots, and image cache.
- Page preview metadata retrieved from the selected bookmark site after site access.
- Normal network requests to websites and image hosts for favicons, previews, and opened bookmarks.

Required Limited Use statement:
> The use of information received from Google APIs will adhere to the Chrome Web Store User Data Policy, including the Limited Use requirements.

Do not claim the extension never accesses browsing-related information: Top Sites and bookmark URLs are accessed for user-facing dashboard features.

## Store graphics
- Extension icon: 128×128 PNG (present in package).
- Screenshots: at least one, up to five, 1280×800 or 640×400, genuine captures of the running extension. These are required and are not interchangeable with promotional artwork.
- Small promotional tile: 440×280, store-assets/promo-440x280.png (optional).
- Marquee tile: 1400×560 (optional).
Do not submit mockups or screenshots with fabricated feature states.

## Developer Dashboard checklist
- [ ] Verify publisher identity, support email, and two-step verification.
- [ ] Set public Privacy Policy URL and verify it while logged out.
- [ ] Complete Privacy practices declarations for bookmarks, Top Sites, local data, and page metadata.
- [ ] Provide a justification for every required and optional permission. For optional <all_urls>, use the implementation-specific explanation above and clearly disclose its broad scope.
- [ ] Declare remote code: No, after verifying the final package.
- [ ] Set single purpose and Productivity category.
- [ ] Upload at least one genuine 1280×800 or 640×400 screenshot.
- [ ] Optionally upload the 440×280 promotional tile.
- [ ] Upload the exact reviewed v1.0.13 ZIP.
- [ ] Review all warnings before submission.
Dashboard account state and CWS submission status are not accessible from the local repository. A GitHub release is not a Chrome Web Store submission or approval.

## Build and verification
Run npm test and npm run package. The package builder validates the manifest version, required/optional permissions, Limited Use statement, JavaScript syntax, and required extension resources. Inspect dist/fastdial-revanced-1.0.13-cws.zip before upload.

## Version history
- 1.0.6 — previously published GitHub release; unchanged.
- 1.0.7 — superseded preparation candidate.
- 1.0.8 — previous GitHub release baseline; v1.0.9 includes subsequent navigation fixes.


## v1.0.9 release notes
- Preserve the FastDial dashboard when opening bookmark tiles in a new tab; use Chrome's tabs API rather than a delayed popup.
- Add localized folder breadcrumb navigation and a consistent Back action for nested folders.
- Keep the CWS package contents and permission model aligned with the reviewed v1.0.8 baseline.


## v1.0.12 release notes
- Show the welcome message only once on the first visit to an empty root dashboard; do not show it when creating or opening empty folders.
- Persist the first-run welcome state locally while preserving the welcome for users whose first visit is to a nested folder.
- Add a validator check for the one-time welcome behavior.

## v1.0.11 release notes
- Remove redundant screenshot-storage disclosure text from the New Tab page and popup; retain the separate notice explaining optional broad access for bulk screenshot actions.
- Remove the obsolete Apps bar setting from Settings and popup; replace the Settings lettermark with the extension icon.
- Validate the updated package and localized UI resources before publication.


## v1.0.10 release notes
- Keep release packaging cross-platform: ZIP creation now uses Node.js and does not depend on PowerShell, including on GitHub Actions runners.
- Include the v1.0.9 fixes for opening bookmark links in a new tab and localized nested-folder navigation.
- GitHub Actions validation and packaging passed on the release source commit.


## Interface localization
The extension UI currently includes English, Russian, Spanish, Brazilian Portuguese, German, French, and Simplified Chinese. Chrome locale folders use `en`, `ru`, `es`, `pt_BR`, `de`, `fr`, and `zh_CN`. On first launch the UI follows the Chrome language when supported; unsupported regional variants fall back to English. Users can also select the interface language in Settings.
`privacy.html` intentionally remains in English. All other extension interface surfaces use the shared locale catalogs.


### Localization architecture
- _locales/<locale>/messages.json is the only translation source for all seven supported languages.
- js/i18n.js loads the selected catalog and provides one API to New Tab, Settings, popup, and donations.
- Chrome-native context-menu, command, and manifest strings use the same catalogs through chrome.i18n.
- The previous independent Settings and donation translation scripts have been removed.
- privacy.html is intentionally English-only.


## v1.0.13 release notes
- Refresh the Chrome Web Store screenshot set with three genuine 1280x800 captures.
- Retain the 440x280 promotional tile.
- Synchronize package, manifest, and lockfile version to 1.0.13.
