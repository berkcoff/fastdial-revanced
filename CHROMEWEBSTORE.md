# Chrome Web Store"пїЅпїЅyпїЅпїЅyпїЅ FastDial Revanced

Updated: 2026-12-25 | Release candidate: 1.0.1

## Store listing

**Name:** FastDial Revanced

**Short description:** A customizable new-tab dashboard for organizing bookmarks into visual tiles and folders.

**Detailed description:**

FastDial Revanced turns your Chrome new tab into a visual bookmark dashboard. Organize your favorite websites into tiles and folders, and customize the layout to match the way you browse.

Create, rename, move, and organize bookmark tiles and nested folders. Choose the number and width of columns, adjust the page width, and customize tile and folder appearance. Use local screenshots and page previews to recognize saved websites at a glance. Export and import your settings and bookmark layout. Switch the interface between English and Russian.

To get started, install the extension and open a new tab. Add or organize bookmarks, create folders, and open Settings to customize the dashboard. Use screenshot and preview actions when you want to refresh a tile image.

Your bookmarks, settings, and locally generated screenshots are handled in your browser. The extension does not send this information to the developer and does not include analytics or advertising trackers. Some features request access to a website only when you invoke the corresponding action.

Support: berckof@gmail.com
Project: https://github.com/berkcoff/fastdial-revanced

**Category:** Productivity
**Single purpose:** Provide a customizable visual new-tab dashboard for viewing and organizing Chrome bookmarks.
**Primary language:** English (Russian interface also available)

## Graphics and assets

| Asset | Required size | Status |
|---|---:|---|
| Extension icon | 128пїЅ128 PNG | Ready: images/icon128.png |
| Store screenshot 1 | 1280пїЅ800 or 640пїЅ400 | Not prepared |
| Store screenshot 2 | 1280пїЅ800 or 640пїЅ400 | Not prepared |
| Small promotional tile | 440пїЅ280 | Optional; not prepared |
| Marquee promotional tile | 1400пїЅ560 | Optional; not prepared |

Capture screenshots from the actual running extension, showing the dashboard, folders and settings. Do not use mockups that misrepresent the product.

## Permission justifications

| Permission | Reason |
|---|---|
| `tabs` | Create/manage tabs for opening bookmarks and user-requested screenshot capture; query the active tab for tab-related commands. |
| `activeTab` | Temporarily access the active tab after a user gesture for screenshot/preview actions. |
| `bookmarks` | Read, create, update, move and remove bookmark tiles and folders; import/export the bookmark tree. |
| `storage` | Persist dashboard preferences, language, bookmark metadata and locally generated image cache. |
| `topSites` | Offer an initial set of tiles from Chrome's most-visited sites during first-run setup. |
| `contextMenus` | Add FastDial commands to the browser context menu. |
| `scripting` | Read page title and preview-image metadata after a user-requested preview action. |
| `favicon` | Display Chrome's internal favicon for saved website tiles. |
| `unlimitedStorage` | Store local screenshots and cache data that may exceed the default extension storage quota. |
| Optional `http://*/*`, `https://*/*` | Request only the specific HTTP/HTTPS origin when the user invokes screenshot capture for a bookmark on that site. No required host permission is declared. |

Re-check every justification against the implementation before submission. Update this table and the manifest together if features change.

## Privacy and data use

Policy file: `privacy.html`
Suggested public URL after push: https://github.com/berkcoff/fastdial-revanced/blob/main/privacy.html

Open this URL in a logged-out browser and confirm public access before entering it in the Developer Dashboard. A stable GitHub Pages URL is preferable if Pages is enabled.

Data handled locally: bookmark titles, URLs and folder structure; Chrome Top Sites data during first-run setup; extension settings; locally generated screenshots and thumbnail cache; page title/preview metadata when the user requests a preview.

The extension is not intended to send these data to the developer, does not use analytics, and does not sell or share them. Normal navigation and image requests are made by Chrome to websites selected by the user. Disclose local access to bookmarks/browsing-related information accurately in the Dashboard; do not claim the extension never accesses such data.

## Developer information

- Publisher name: kot-begem0t
- Contact: berckof@gmail.com
- Support: https://github.com/berkcoff/fastdial-revanced/issues
- Homepage: https://github.com/berkcoff/fastdial-revanced

## Distribution

- Intended visibility: Public
- Intended regions: All regions (confirm in Developer Dashboard)

## Version history

| Version | Date | Changes | Status |
|---|---|---|---|
| 1.0.1 | 2026-12-25 | CI, store preparation, privacy policy and packaging updates | GitHub release candidate; not submitted to Chrome Web Store |
| 1.0.0 | пїЅw^~)пїЅt | Previous project version | Store publication not confirmed |

## Pre-submission checklist

- [ ] Verify the public privacy policy URL from a logged-out browser.
- [ ] Capture at least one real 1280x800 or 640x400 screenshot.
- [ ] Review permission and data-use disclosures in the Developer Dashboard.
- [ ] Confirm publisher account and verify contact email.
- [ ] Upload the ZIP and inspect package contents.
- [ ] Test installation and core workflows in a clean Chrome profile.
- [ ] Submit for review in the Chrome Web Store Developer Dashboard.

## Known limitations

- Runtime testing of the previous build in an isolated Chrome profile was not fully completed. Static validation is not a substitute for Chrome testing.
- Chrome Web Store submission has not been made. No approval or publication is implied by the GitHub release.
- Store screenshots remain to be captured from the running extension.
