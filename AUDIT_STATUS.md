# FastDial Revanced — Chrome Web Store audit

Date: 2026-12-26
Repository: C:\Users\evgeny\fastDial
Release candidate: 1.0.7
Published baseline: v1.0.6 remains unchanged

## Remediation completed

- New Tab search uses chrome.search.query() and Chrome's configured default search provider.
- Local and public Privacy Policy source is updated with the exact Chrome Web Store Limited Use statement and disclosures for bookmarks, optional Top Sites, search text, local screenshots/cache, page previews, and network requests to the relevant sites.
- Preview reads metadata from the supplied bookmark URL after checking optional site permission.
- Screenshot generation is local; no remote screenshot service is used.
- Bulk screenshot access requests optional <all_urls> only after the user initiates the action. The user manually ran a complete refresh in the remote-debugging test Chrome and reported that all screenshots completed without errors.
- topSites is optional and requested only for the explicit import action.
- Broad tabs and scripting permissions are absent.
- Removed the Omnibox declaration and its unused/incorrect handler.
- Removed the donation link from New Tab. The donation page, donation scripts/styles, and donation QR assets are excluded from the CWS package while remaining in the source repository.
- Added package-builder checks to reject donation assets, Omnibox, broad permissions, and a missing Limited Use statement.
- Updated the Chrome Web Store preparation guide and listing/permission justifications.
- Captured genuine screenshots from the running remote-debugging Chrome profile: store-assets/screenshots/01-dashboard.png and 02-settings.png (1280×800 each).

## Validation

- npm test: PASS.
- JavaScript syntax checks: PASS for release package scripts and runtime JavaScript.
- npm run package: PASS.
- Package builder reports 35 files.
- ZIP: dist/fastdial-revanced-1.0.7-cws.zip.
- The package is built from the same local source reviewed by the validator.
- The user's full manual screenshot refresh in the remote-debugging profile completed without errors (user-reported runtime verification).

## Privacy Policy deployment

The canonical policy is privacy.html at the repository root. GitHub Pages serves it at:
https://berkcoff.github.io/fastdial-revanced/privacy.html

The public page was stale before the push. GitHub Pages workflow 51928106795 completed successfully after the push. The live HTTPS URL now returns HTTP 200 and was checked for the Limited Use statement, updated Top Sites consent wording, default-search-provider disclosure, and optional all-sites permission disclosure; all checks passed.

## Remaining outside local code

- Chrome Web Store Developer Dashboard is not controlled by this repository. Publisher identity/2-step verification, final data-use declarations, remote-code declaration, store listing fields, and permission justifications must be reviewed there.
- Google requires at least one real 1280×800 or 640×400 screenshot; two real screenshots are now prepared. Store screenshots are distinct from the optional promotional tile.
- No Chrome Web Store submission has been made. A GitHub release is not CWS approval.

## Release safeguards

- v1.0.6 source/tag/release is not modified.
- No force push, reset, rebase, or destructive Git operation is used.
- The final CWS ZIP and store screenshots are release artifacts.
