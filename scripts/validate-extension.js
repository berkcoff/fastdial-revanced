#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const fail = (message) => {
  console.error('FAIL:', message);
  process.exitCode = 1;
};
const exists = (relative) => fs.existsSync(path.join(root, relative));

function readJson(relative) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
  } catch (error) {
    fail(relative + ': ' + error.message);
    return {};
  }
}

function walkFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name);
    return entry.isDirectory() ? walkFiles(full) : [full];
  });
}

const manifest = readJson('manifest.json');
const packageJson = readJson('package.json');
const packageLock = readJson('package-lock.json');

if (manifest.manifest_version !== 3) fail('manifest_version must be 3.');
if (manifest.version !== packageJson.version) fail('manifest and package versions must match.');
if (packageLock.version && packageLock.version !== packageJson.version) fail('package-lock version must match package.json.');
if (!manifest.permissions?.includes('search')) fail('New Tab search must use the Chrome Search API permission.');
if (manifest.permissions?.includes('tabs') || manifest.optional_permissions?.includes('tabs')) {
  fail('The broad tabs permission is not needed and must not be requested.');
}
if (manifest.permissions?.includes('scripting')) fail('The scripting permission is not needed.');
if (manifest.permissions?.includes('topSites')) fail('topSites must be optional.');
if (!manifest.optional_permissions?.includes('topSites')) fail('topSites must be declared optional.');
if (!manifest.optional_host_permissions?.includes('<all_urls>')) {
  fail('Bulk captureVisibleTab requires optional <all_urls> permission; HTTP(S) host patterns alone are insufficient.');
}
if (manifest.host_permissions?.length) fail('Required host permissions must remain empty.');
if (manifest.options_page !== manifest.options_ui?.page) fail('Options entry points must resolve to one canonical page.');

const newtabSource = fs.readFileSync(path.join(root, 'js/newtab.js'), 'utf8');
const newtabHtml = fs.readFileSync(path.join(root, 'newtab.html'), 'utf8');
if (!newtabSource.includes("chrome.storage.local.get('fdWelcomeMessageShown')") ||
    !newtabSource.includes("String(this.currentFolderId) === String(this.rootFolderId || '')") ||
    !newtabSource.includes('await this.initUI();')) {
  fail('The welcome message must be shown only once on the empty root dashboard, never in newly created folders.');
}

const newtabCss = fs.readFileSync(path.join(root, 'css/newtab.css'), 'utf8');
if (!newtabCss.includes('.modal-footer > .primary-btn,') || !newtabCss.includes('.modal-footer > .secondary-btn {') || !newtabCss.includes('width: 112px;') || !newtabCss.includes('height: 42px;') || !newtabCss.includes('margin: 0;')) fail('Add/Edit modal Save and Cancel buttons must have matching dimensions and no inherited top margin.');
const donationSource = fs.readFileSync(path.join(root, 'js/donate-web.js'), 'utf8');
const i18nSource = fs.readFileSync(path.join(root, 'js/i18n.js'), 'utf8');
if (!donationSource.includes('chrome.storage.local.get') || !donationSource.includes('FastDialI18n.load') || !i18nSource.includes('chrome.runtime.getURL')) fail('Extension pages must use the shared locale loader and packaged locale files.');
if (!donationSource.includes('chrome.storage.onChanged') || !donationSource.includes('changes.uiLanguage')) fail('Donation page must update immediately when the interface language changes.');
if (!donationSource.includes('navigator.language')) fail('Standalone donation page must retain its browser-language fallback.');

if (!donationSource.includes("stored.uiLanguage||chrome.i18n.getUILanguage()||'en'") || !donationSource.includes('FastDialI18n.load(preferred)')) fail('Donation page must honor the saved locale through the shared loader.');
for (const [file, source] of [['New Tab', newtabSource], ['Popup', fs.readFileSync(path.join(root, 'js/popup.js'), 'utf8')], ['Donate', donationSource], ['Options', fs.readFileSync(path.join(root, 'js/options-simple.js'), 'utf8')]]) {
  if (source.includes("getUILanguage().toLowerCase().startsWith('ru')")) fail(file + ' must not use the browser locale as the first-install language.');
}
const donationHtml = fs.readFileSync(path.join(root, 'donate.html'), 'utf8');
const donationCss = fs.readFileSync(path.join(root, 'css/donate.css'), 'utf8');
if (!donationHtml.includes('id="backToFastDial"') || !donationSource.includes('window.location.href')) fail('Donation page must provide a Back to FastDial button that returns to the extension New Tab page.');
if (donationHtml.includes('github.com/berkcoff/fastdial-revanced') || donationHtml.includes('class="brand" href=')) fail('Donation page branding must not link to GitHub.');
if (!donationCss.includes('.back-button{')) fail('Donation page back button must use the page button styling.');
if (!newtabHtml.includes('donate.html')) fail('Local donation page link must remain available from New Tab.');
if (!/chrome\.search\.query\s*\(/.test(newtabSource)) fail('New Tab search must call chrome.search.query().');
if (/google\.com\/search\?q=/i.test(newtabSource)) fail('Do not hardcode a search provider in the New Tab page.');
if (!/async refreshAllBookmarks\(\)[\s\S]*?chrome\.permissions\.request/.test(newtabSource)) {
  fail('The New Tab bulk screenshot action must request optional site access from the user gesture.');
}
if (!/async refreshAllBookmarks\(\)[\s\S]*?refreshScreenshotUrls\(urls\)/.test(newtabSource)) {
  fail('New Tab bulk refresh must process individual screenshot messages to avoid a long-lived message channel.');
}
if (!newtabSource.includes("data-action=\"refresh-folder\"") || !newtabSource.includes("async refreshFolderScreenshots(folderId)")) {
  fail('Bookmark folder context menu must expose refresh-all screenshots for that folder.');
}
if (!newtabSource.includes("async getBookmarkUrlsRecursive(folderId)")) {
  fail('Folder screenshot refresh must recursively include nested bookmarks.');
}

const backgroundSource = fs.readFileSync(path.join(root, 'background.js'), 'utf8');
if (!/async saveBookmark\(url, title, parentId = null\)/.test(backgroundSource) ||
    !/async saveBookmarkToFolder\(url, title, folderId\)/.test(backgroundSource) ||
    !/async createFolder\(title, parentId = null\)/.test(backgroundSource)) {
  fail('Background bookmark and folder creation handlers must be implemented.');
}
if (!/const response = type === 'folder'[\s\S]*?if \(!response\?\.success\)/.test(newtabSource)) {
  fail('The Add dialog must surface failed bookmark and folder creation responses.');
}

if (/chrome\\.omnibox|onInputEntered|Omnibox action/i.test(backgroundSource)) fail('Omnibox handler must be removed from the CWS build.');
if (!backgroundSource.includes('async waitForTabComplete(tabId, timeoutMs = 60000)')) {
  fail('Temporary-tab screenshot capture requires a defined waitForTabComplete helper.');
}
if (!/chrome\.tabs\.onUpdated\.addListener\(onUpdated\)/.test(backgroundSource) ||
    !/chrome\.tabs\.onRemoved\.addListener\(onRemoved\)/.test(backgroundSource)) {
  fail('Screenshot tab waiting must observe completion and tab removal events.');
}
if (!/Screenshot page did not finish loading before timeout; capturing the current page/.test(backgroundSource)) {
  fail('Screenshot timeout must fall back to capturing the currently rendered page.');
}
const previewMethod = backgroundSource.match(/async getPreviewImage\(url\)\s*\{([\s\S]*?)\n  \}/);
if (!previewMethod || !/new URL\(url\)/.test(previewMethod[1]) ||
    !/chrome\.permissions\.contains/.test(previewMethod[1]) ||
    !/fetch\(target\.href/.test(previewMethod[1])) {
  fail('Page Preview must fetch metadata from the supplied bookmark URL after checking its origin permission.');
}
if (/chrome\.scripting\.executeScript/.test(backgroundSource)) fail('Preview must not inspect the currently active tab.');
if (/fetchScreenshotFromAPI/.test(backgroundSource)) fail('Disabled third-party screenshot API code must be removed.');
const bulkCommandIndex = backgroundSource.indexOf("else if (command === 'fastdial-create-all-screenshots')");
const bulkPermissionIndex = backgroundSource.indexOf("chrome.permissions.request", bulkCommandIndex);
const bulkStartIndex = backgroundSource.indexOf('this.handleExtensionClick()', bulkCommandIndex);
if (bulkCommandIndex < 0 || bulkPermissionIndex < bulkCommandIndex || bulkStartIndex < bulkPermissionIndex) {
  fail('The bulk keyboard shortcut must request optional site access before starting capture.');
}
const singleMessageIndex = backgroundSource.indexOf("case 'createScreenshot':");
const singlePermissionIndex = backgroundSource.indexOf('chrome.permissions.contains', singleMessageIndex);
const singleCaptureIndex = backgroundSource.indexOf('this.createScreenshotForUrl', singleMessageIndex);
if (singleMessageIndex < 0 || singlePermissionIndex < singleMessageIndex || singleCaptureIndex < singlePermissionIndex) {
  fail('Individual background screenshot requests must verify optional origin access.');
}

const requiredScreenshotMethods = [
  'async createScreenshotForUrl(',
  'async handleExtensionClick(',
  'async waitForTabComplete(',
  'performCapture(',
  'async saveScreenshot('
];
for (const declaration of requiredScreenshotMethods) {
  if (!backgroundSource.includes(declaration)) fail('Background screenshot flow is missing method declaration: ' + declaration);
}
if (!backgroundSource.includes('this.waitForTabComplete(') ||
    !backgroundSource.includes('this.performCapture(') ||
    !backgroundSource.includes('chrome.storage.local.get(')) {
  fail('createScreenshotForUrl must wait for rendering, capture through the shared helper and verify the stored JPEG.');
}
if (!backgroundSource.includes('async handleExtensionClick()') ||
    !backgroundSource.includes('chrome.bookmarks.getSubTree(') ||
    !backgroundSource.includes('this.createScreenshotForUrl(')) {
  fail('Bulk screenshot refresh must process FastDial bookmarks through createScreenshotForUrl().');
}

if (!backgroundSource.includes('screenshotZoomFactor: 1.2,') ||
    !backgroundSource.includes("key === 'screenshotZoomFactor' && result[key] === 2")) {
  fail('Screenshot zoom must default to 120% and migrate the previous stored 200% value.');
}
if (!backgroundSource.includes('const captureDelay = Math.max(delay, 600);') ||
    !backgroundSource.includes('setTimeout(applyCapture, captureDelay);')) {
  fail('captureVisibleTab calls must respect Chrome capture throttling limits.');
}
if (!backgroundSource.includes('if (!temporary && ready.url !== target.href)')) {
  fail('Temporary screenshot tabs must allow legitimate HTTP redirects while preserving the original bookmark cache key.');
}

const goBackStart = newtabSource.indexOf('async goBack() {');
const goBackEnd = newtabSource.indexOf('  /**', goBackStart);
const goBackMethod = newtabSource.slice(goBackStart, goBackEnd);
if (!newtabSource.includes("action: 'getRootFolderId'") || !newtabSource.includes('this.rootFolderId = String(rootResponse.rootFolderId')) {
  fail('New-tab pages must load the FastDial root folder ID even when opened with a folder query parameter.');
}
if (goBackStart < 0 || !goBackMethod.includes('String(response.parentId) === rootId') ||
    !goBackMethod.includes("window.location.replace('newtab.html')")) {
  fail('Folder back navigation must stop at the FastDial root and return directly to the main page.');
}
const deleteBookmarkStart = newtabSource.indexOf('async deleteBookmark(');
const deleteBookmarkEnd = newtabSource.indexOf('showBookmarkModal(', deleteBookmarkStart);
const deleteBookmarkMethod = newtabSource.slice(deleteBookmarkStart, deleteBookmarkEnd);
if (deleteBookmarkStart < 0 || !deleteBookmarkMethod.includes('chrome.bookmarks.get(bookmarkId)') || !deleteBookmarkMethod.includes('chrome.bookmarks.removeTree(bookmarkId)')) {
  fail('Deleting a folder must use chrome.bookmarks.removeTree().');
}

const popupSource = fs.readFileSync(path.join(root, 'js/popup.js'), 'utf8');
for (const method of ['loadSettings()', 'bind()', 'refreshAllScreenshots()']) {
  if (!popupSource.includes(method)) fail('Popup is missing required method: ' + method);
}
if (!/chrome\.permissions\.request/.test(popupSource) || !/action:\s*'createScreenshot'/.test(popupSource) ||
    !popupSource.includes('getBookmarkUrlsRecursive')) {
  fail('Popup bulk screenshot action must request optional site access and process individual screenshot messages.');
}

const privacySource = fs.readFileSync(path.join(root, 'privacy.html'), 'utf8');
const limitedUse = 'The use of information received from Google APIs will adhere to the Chrome Web Store User Data Policy, including the Limited Use requirements.';
if (!privacySource.includes(limitedUse)) fail('Privacy policy is missing the exact Limited Use statement.');
if (!exists('THIRD_PARTY_NOTICES.md')) fail('THIRD_PARTY_NOTICES.md is required for release documentation.');

const required = [
  manifest.background?.service_worker,
  manifest.action?.default_popup,
  manifest.chrome_url_overrides?.newtab,
  manifest.options_page,
  manifest.options_ui?.page,
  manifest.icons?.['16'],
  manifest.icons?.['48'],
  manifest.icons?.['128'],
  'privacy.html',
  'options-simple.html'
].filter(Boolean);

for (const relative of required) {
  if (!exists(relative)) fail('Missing manifest/resource file: ' + relative);
}

if (manifest.permissions?.includes('management')) fail('Unused management permission must not be requested.');
if (manifest.web_accessible_resources?.some((entry) => entry.matches?.includes('<all_urls>'))) {
  fail('Avoid exposing extension resources to every website.');
}

const excludedJs = new Set(['options.js', 'content-script.js']);
const runtimeJs = [
  manifest.background?.service_worker,
  ...walkFiles(path.join(root, 'js'))
    .filter((file) => file.endsWith('.js') && !excludedJs.has(path.basename(file)))
    .map((file) => path.relative(root, file))
].filter(Boolean);

for (const relative of runtimeJs) {
  const full = path.join(root, relative);
  if (!fs.existsSync(full)) {
    fail('Missing JavaScript file: ' + relative);
    continue;
  }
  const check = spawnSync(process.execPath, ['--check', full], { encoding: 'utf8' });
  if (check.status !== 0) fail('JavaScript syntax error in ' + relative + ': ' + (check.stderr || check.stdout));
  const source = fs.readFileSync(full, 'utf8');
  if (/<script[^>]+src=["']https?:\/\//i.test(source)) fail('Remote script reference in ' + relative);
  if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(source)) fail('Dynamic code execution pattern in ' + relative);
  if (/s\.wordpress\.com\/mshots|screenshotmachine\.com|favicon\.yandex\.net|logo\.clearbit\.com|google\.com\/s2\/favicons/i.test(source)) {
    fail('Third-party thumbnail provider reference remains in ' + relative);
  }
}

const supportedLocales=["en","ru","es","pt_BR","de","fr","zh_CN"]; const englishMessages=readJson("_locales/en/messages.json"); const expectedMessageKeys=Object.keys(englishMessages).sort().join("|"); for(const locale of supportedLocales){const messages=readJson("_locales/"+locale+"/messages.json");if(Object.keys(messages).sort().join("|")!==expectedMessageKeys)fail("Locale "+locale+" message keys differ from English.");for(const [key,value] of Object.entries(messages)){if(typeof value.message!=="string"||!value.message.trim())fail("Empty locale message: "+locale+"/"+key);if(value.message.includes(String.fromCharCode(65533)))fail("Corrupt Unicode locale message: "+locale+"/"+key);}}
if (exists('js/options-i18n.js') || exists('js/donate.js')) fail('Obsolete independent localization scripts must not be packaged.');
for (const [html, prefix] of [['newtab.html', 'fd_'], ['popup.html', 'fd_'], ['options.html', 'opt_'], ['donate.html', '']]) {
  const source = fs.readFileSync(path.join(root, html), 'utf8');
  if (!source.includes('js/i18n.js')) fail(html + ' must load the shared localization module.');
  for (const match of source.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g)) {
    const key = prefix + match[1].split(':').pop();
    if (!englishMessages[key] && !englishMessages[match[1]]) fail('Missing localized message ' + key + ' in ' + html + '.');
  }
}

for (const html of ['newtab.html', 'popup.html', 'options.html', 'options-simple.html']) {
  if (!exists(html)) continue;
  const source = fs.readFileSync(path.join(root, html), 'utf8');
  if (/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.test(source)) {
    fail('Inline script found in ' + html);
  }
  for (const match of source.matchAll(/<(?:script|link)[^>]+(?:src|href)=["']([^"']+)["']/gi)) {
    const reference = match[1];
    if (/^(?:https?:|data:|chrome:|mailto:)/i.test(reference)) continue;
    if (!exists(reference)) fail('Missing local reference ' + reference + ' in ' + html);
  }
}

const legacyOptions = fs.readFileSync(path.join(root, 'options-simple.html'), 'utf8');
if (!/http-equiv=["']refresh["'][^>]*url=options\.html/i.test(legacyOptions)) {
  fail('Legacy options-simple.html must redirect to canonical options.html.');
}

if (process.exitCode) process.exit(process.exitCode);
console.log('PASS: Manifest V3, Chrome Search API, Limited Use, optional permissions, Preview URL handling, screenshot flows, popup bindings, all packaged JS syntax, locales and local HTML references.');
