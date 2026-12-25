# FastDial fork — audit and remediation status

Date: 2026-12-25
Working directory: C:\Users\evgeny\fastDial
Original source: fastDial_original (not modified)

## Safety baseline
- Created full working-tree backup (excluding node_modules and fastDial_original):
  C:\Users\evgeny\fastDial_backup_20261225_01
- Backup contains 105 files.
- Original source directory was not modified.

## Changes applied
1. Kept Manifest V3 and strict extension-page CSP.
2. Removed unused `management` permission from the active manifest.
3. Removed `web_accessible_resources`; the active extension pages do not need to expose files to arbitrary websites.
4. Fixed Manifest V3 service-worker startup ordering: event listeners are registered synchronously before asynchronous initialization; message handling waits for initialization.
5. Escaped bookmark titles, URLs, image URLs and folder labels before interpolating them into the new-tab markup.
6. Disabled third-party screenshot providers (WordPress mShots and ScreenshotMachine). Screenshot generation now falls back to local Chrome tab capture.
7. Replaced Yandex, Google Favicon API and Clearbit logo lookups with Chrome's internal Favicon API. The only remaining explicit external URL construction in the new-tab UI is the user's Google search action.
8. Disabled automatic screenshot generation on new-tab load and on bookmark creation. Screenshots are now initiated by user actions.
9. Replaced the outdated privacy page with a bilingual policy that describes local storage, local screenshots, Top Sites starter bookmarks, and page-supplied preview images. Added a privacy-policy link in Settings and an in-product screenshot disclosure.
10. Removed the unused html2canvas npm dependency and replaced the placeholder test script with a built-in validator at `scripts/validate-extension.js`.
11. Created a minimal release candidate containing only the active manifest entry points and their assets:
    - Directory: C:\Users\evgeny\fastDial_release_candidate
    - Archive: C:\Users\evgeny\fastDial_release_candidate.zip

## Validation completed
- `npm test`: PASS.
- JavaScript syntax validation for active runtime scripts: PASS.
- JSON parsing for project JSON files: PASS.
- Required manifest resources and local HTML script references: PASS.
- Static scan confirms third-party screenshot and favicon providers are no longer referenced by active runtime scripts.
- A separate Chrome test profile was created. Chrome's Extensions UI did not confirm the unpacked extension as active and the new-tab override did not activate. Runtime testing is therefore NOT passed.

## Remaining blockers before a Chrome Web Store submission
### High priority — broad host permission
- `host_permissions: ["<all_urls>"]` remains. It is currently used for screenshot capture/preview across arbitrary bookmark domains and is flagged by the validator.
- Decide whether to retain it with a strong, narrowly worded justification and clear disclosure, or redesign capture to request optional per-site access. This decision needs to be tested in Chrome.

### High priority — runtime verification
- Diagnose why the unpacked candidate did not appear as an active extension in the isolated Chrome test profile.
- After installation succeeds, test: new-tab override, Service Worker startup, first-run Top Sites import, bookmark CRUD, folders/back navigation, context menu, popup/settings, local screenshot creation, cache cleanup and behavior after Service Worker suspension.
- Check Chrome console and extension error pages during those tests.

### High priority — publisher privacy details
- Replace `[publisher contact email]` in `privacy.html` with an email controlled by the publisher.
- Host the policy at a stable public HTTPS URL and enter that URL in the Chrome Web Store developer dashboard. The local HTML page alone is not a public policy URL.

### Medium priority — packaging and policy
- The release candidate is a test package, not an approved submission package.
- Review whether the Top Sites permission and first-run import are necessary; the policy now discloses this behavior.
- Review the remaining `scripting`, `tabs`, `topSites`, `bookmarks` and `<all_urls>` permissions against the final feature set.
- Confirm that every screenshot/preview action is clearly user initiated and that all data handling statements remain accurate after runtime testing.

## Store readiness
Status: NOT READY FOR SUBMISSION.

The codebase has received meaningful static and privacy/security remediation, but the isolated Chrome load test did not verify successful runtime installation. Do not upload the candidate to Chrome Web Store until the runtime blocker, host permission decision, and publisher contact/public privacy URL are resolved.

## Official Google references
- Chrome Web Store policy troubleshooting: https://developer.chrome.com/docs/webstore/troubleshooting/
- Manifest V3 migration checklist: https://developer.chrome.com/docs/extensions/develop/migrate/checklist
- Privacy practices in the developer dashboard: https://developer.chrome.com/docs/webstore/cws-dashboard-privacy/
