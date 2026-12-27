# FastDial Revanced — Chrome Web Store audit

Date: 2026-12-27
Repository: C:\Users\evgeny\fastDial
Reviewed version: 1.0.13
GitHub release: v1.0.13
Release base commit: e28a47c6ef7f156f9b884fff891c10e7e4ddfd8a (v1.0.12 baseline)
CWS status: not submitted; Developer Dashboard review remains outstanding.

## Remediation and implementation review

- New Tab search uses chrome.search.query() and Chrome's configured default search provider.
- Local and public Privacy Policy contain the Chrome Web Store Limited Use statement and disclosures for bookmarks, optional Top Sites, search text, local screenshots/cache, page previews, and relevant network requests.
- Preview reads metadata from the supplied bookmark URL after checking optional site permission.
- Screenshot generation is local; no remote screenshot service is used.
- Bulk screenshot access requests optional <all_urls> only after the user initiates the action.
- topSites is optional and requested only for the explicit import action.
- Broad tabs and scripting permissions are absent.
- The unused Omnibox declaration/handler has been removed.
- Store screenshots are present: store-assets/screenshots/1.png, 2.png, and 3.png (1280x800 each); promotional tile: store-assets/promo-440x280.png (440x280).

## Permission assessment: optional <all_urls>

Chrome's current Tabs API documentation states that captureVisibleTab() requires either <all_urls> or activeTab. The activeTab permission is temporary host access for the tab associated with a user invocation; it is not a general grant for every unrelated website origin.

The current bulk workflow creates/navigates temporary tabs to bookmark URLs that can belong to arbitrary origins, activates those tabs, and calls captureVisibleTab() on the active page. For this implementation, the optional <all_urls> grant is used to authorize captures across those arbitrary origins. It is requested at runtime only after a user-initiated bulk screenshot action; it is not a required install-time host permission.

Assessment:
- Correctly declared as optional_host_permissions, not required host_permissions.
- Runtime request is placed in user-initiated screenshot actions.
- The permission remains broad and grants site access across origins while granted; optional status reduces install-time exposure but does not make the granted permission narrow.
- The current implementation does not prove that <all_urls> is the only possible design. A narrower alternative is to collect the bookmark origins and request optional host access for those specific origins before capture. That alternative has not been implemented or tested in v1.0.8.
- Dashboard justification must explain the exact bulk-capture workflow and why arbitrary bookmark origins are involved. Do not claim that every captureVisibleTab() call inherently requires <all_urls>; Chrome also documents activeTab as an alternative for the current tab.

Suggested Developer Dashboard justification:
"Optional access to all websites is requested only when the user starts bulk screenshot creation or refresh. FastDial opens temporary tabs for the user's saved bookmark URLs and uses chrome.tabs.captureVisibleTab() to capture each active page. The permission is needed because the operation may span arbitrary website origins; it is not requested at installation and is not used for background browsing or data collection."

Official documentation:
- Tabs API / captureVisibleTab permissions: https://developer.chrome.com/docs/extensions/reference/api/tabs
- Optional permissions and host permissions: https://developer.chrome.com/docs/extensions/develop/concepts/declare-permissions

## Validation of v1.0.9

- npm test: PASS.
- JavaScript syntax checks: PASS for release package scripts and runtime JavaScript.
- npm run package: PASS.
- Release ZIP: dist/fastdial-revanced-1.0.9-cws.zip.
- ZIP SHA-256: BFF5D1AC78977F9BBF9DBE6421387DE711AD8B55F10846402B0A7B209ABD1490.
- Archive contains 46 files; ZIP integrity and the expected packaged donation page, scripts/styles, and seven QR assets were verified.
- Package builder reports a successful v1.0.9 build.
- The user previously reported a complete manual screenshot refresh in the remote-debugging Chrome profile without errors. A separate runtime smoke test of the exact v1.0.9 ZIP has not been recorded as completed in this audit.

## Privacy Policy deployment

The canonical policy is privacy.html at the repository root. GitHub Pages serves it at:
https://berkcoff.github.io/fastdial-revanced/privacy.html

The live HTTPS URL was checked for HTTP 200 and for the Limited Use statement, updated Top Sites consent wording, default-search-provider disclosure, and optional all-sites permission disclosure; all checks passed.

## Remaining before CWS submission

- Chrome Web Store Developer Dashboard is not controlled by this repository. Publisher identity/2-step verification, final data-use declarations, remote-code declaration, store listing fields, and permission justifications must be reviewed there.
- Confirm that the Dashboard's <all_urls> justification matches the actual implementation and clearly explains the user-triggered bulk screenshot feature.
- Upload the exact reviewed v1.0.9 ZIP and genuine screenshots.
- Run a smoke test with the exact v1.0.9 ZIP in the already-open test Chrome profile before submission.
- Review all Dashboard warnings. No Chrome Web Store submission has been made; a GitHub release is not CWS approval.

## Release safeguards

- v1.0.8 is the previous GitHub release baseline (v1.0.8); v1.0.9 includes navigation fixes.
- v1.0.9 is prepared from the navigation fixes on main; the release tag and GitHub asset identify the exact source/package.


## v1.0.9 changes
- Includes localized nested-folder breadcrumbs and the corrected Back-to-main navigation.
- Opens bookmark tiles in a new active tab through chrome.tabs.create() when the corresponding setting is enabled, avoiding popup blocking.
- npm test: PASS; npm run package: PASS; ZIP manifest version 1.0.9 and 46 archive entries verified.


## v1.0.10 release

- Version synchronized in manifest.json, package.json, and package-lock.json.
- Includes the v1.0.9 navigation fixes and the Node.js-only cross-platform ZIP builder.
- GitHub Actions run for the packaging fix passed all validation and packaging steps.
- Release ZIP: dist/fastdial-revanced-1.0.10-cws.zip (46 entries; ZIP integrity verified).
- ZIP SHA-256: ea8cdd64671654345c59665d1ebce1e3dd4adb07fc28a1ae5de27558d8ef4fd8.
- Chrome Web Store submission remains separate; no submission or approval is implied by this GitHub release.


## Localization audit (working tree; not yet released)

- Added interface locale support for `es`, `pt_BR`, `de`, `fr`, and `zh_CN`; preserved and repaired the Russian Chrome message catalog.
- New Tab, popup, Settings, donation page, New Tab context menu labels, manifest command descriptions, and Chrome-native locale messages use the supported locale dictionaries.
- First launch follows `chrome.i18n.getUILanguage()` when supported; unsupported languages/regions fall back to English. A saved user language takes precedence.
- Validation: `npm test` PASS; `npm run package` PASS; locale dictionaries/catalog parity, locale resolver, JavaScript syntax, and 51-entry ZIP integrity PASS.
- The local `privacy.html` remains English. Live visual checks in the existing debug Chrome profile are still pending; no additional Chrome windows were opened.


## Unified localization implementation (working tree; not released)

- Replaced the independent FD_I18N, OPTIONS_I18N, and donation message loaders with one js/i18n.js runtime API.
- _locales/*/messages.json is the sole source for UI labels, descriptions, placeholders, tooltips, notifications, dialogs, donation copy, and Chrome-native strings.
- New Tab, popup, Settings, and donation page load the selected locale through the shared loader; stored language takes precedence over Chrome UI language. Unsupported languages fall back to English.
- Repaired CP866/UTF-8 mojibake in the locale catalogs for Spanish, Brazilian Portuguese, German, French, Simplified Chinese, and Russian. Verified no replacement characters or leftover box-drawing mojibake in the catalogs.
- Removed obsolete js/options-i18n.js and js/donate.js; added validator checks for shared localization and all data-i18n keys.
- privacy.html intentionally remains English, per request.
- Runtime simulation: all seven catalogs load, locale normalization works, the options title changes with locale, and unsupported it-IT/
l-NL fall back to English.
-
pm test: PASS. Packaging and live Chrome visual verification are pending.


## v1.0.11 release

- Removed redundant screenshot-storage disclosure text from New Tab and popup; retained the bulk screenshot permission notice.
- Removed the obsolete Apps bar setting from Settings and popup; Settings branding uses the extension icon.
- Version synchronized in manifest.json, package.json, and package-lock.json.
- npm test and npm run package passed; release ZIP verification details are recorded with the GitHub release.
- GitHub release is not a Chrome Web Store submission or approval.


## v1.0.12 release

- Welcome message is limited to the first visit to an empty root dashboard and is not shown when creating or opening empty folders.
- The first-run state is stored locally; users who first open a nested folder still see the welcome on their first root visit.
- Version synchronized in manifest.json, package.json, and package-lock.json.
- npm test and npm run package are run as part of release preparation.
- GitHub release is not a Chrome Web Store submission or approval.


## v1.0.13 release

- Replaced the previous store screenshot assets with three refreshed 1280x800 screenshots.
- Retained the 440x280 promotional tile.
- Synchronized manifest.json, package.json, and package-lock.json to version 1.0.13.
- npm test and npm run package validation are recorded with this release.
- GitHub release is not a Chrome Web Store submission or approval.

- Published GitHub Release: https://github.com/berkcoff/fastdial-revanced/releases/tag/v1.0.13
- Chrome Web Store package SHA-256: C528127B87F4C8F6F5CFC4E9EDAD254129A990A63AB39C0A8A90889FC31F8A56.
- Store assets ZIP SHA-256: 4D798BD238770D5B054A1EA1B3B571D7344EDC661ECF5B848506D47DE2952C7E.
