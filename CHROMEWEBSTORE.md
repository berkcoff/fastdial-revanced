# Chrome Web Store preparation — FastDial Revanced
Updated: 2026-12-26 | Release candidate: 1.0.7
## Single purpose
FastDial Revanced replaces Chrome's New Tab page with a visual dashboard for viewing and organizing Chrome bookmarks. Related features include nested bookmark folders, layout customization, local screenshots and page previews, and backup/restore. Search uses Chrome's Search API and the default search provider configured by the user.
The CWS package deliberately excludes the separate cryptocurrency donation page and all donation QR/assets. The source/repository may retain the donation page for the project website, but it is not exposed from the extension. The unused Omnibox keyword/handler has been removed.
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
| activeTab | Required | Temporary access to the current tab after a user action for screenshot workflows. |
| search | Required | Submit search text through chrome.search.query() to Chrome's configured default provider. |
| contextMenus | Required | Provide bookmark and screenshot commands in Chrome's context menu. |
| favicon | Required | Display Chrome favicon resources for saved websites. |
| topSites | Optional | Read most-visited sites only after the user chooses import and approves access. |
| <all_urls> | Optional | Required by captureVisibleTab for temporary-tab bulk screenshots; requested only after explicit user action. Preview uses the relevant site permission. |
The extension does not request the broad tabs or scripting permission. The optional all-sites grant is powerful and must remain clearly disclosed in-product and in the Dashboard justification.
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
- [ ] Provide a justification for every required and optional permission.
- [ ] Declare remote code: No, after verifying the final package.
- [ ] Set single purpose and Productivity category.
- [ ] Upload at least one genuine 1280×800 or 640×400 screenshot.
- [ ] Optionally upload the 440×280 promotional tile.
- [ ] Upload the exact reviewed ZIP.
- [ ] Review all warnings before submission.
Dashboard account state and CWS submission status are not accessible from the local repository. A GitHub release is not a Chrome Web Store submission or approval.
## Build and verification
Run npm test and npm run package. The package builder verifies manifest version, required permissions, Limited Use statement, JavaScript syntax, and excludes donation pages/assets and Omnibox. Inspect dist/fastdial-revanced-1.0.7-cws.zip before upload.
## Version history
- 1.0.6 — previously published GitHub release; unchanged.
- 1.0.7 — Chrome Web Store remediation candidate.
