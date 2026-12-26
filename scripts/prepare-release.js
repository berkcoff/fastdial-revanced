'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const out = path.join(dist, 'extension');
const archive = path.join(dist, 'fastdial-revanced-' + JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version + '-cws.zip');
const files = [
  'manifest.json', 'background.js', 'newtab.html', 'options.html',
  'options-simple.html', 'popup.html', 'privacy.html', 'donate.html', 'THIRD_PARTY_NOTICES.md'
];
const dirs = ['css', 'images', 'js', '_locales'];

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

for (const rel of files) {
  const src = path.join(root, rel);
  if (!fs.existsSync(src)) throw new Error('Missing release file: ' + rel);
  const dst = path.join(out, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

for (const rel of dirs) {
  const src = path.join(root, rel);
  if (!fs.existsSync(src)) throw new Error('Missing release directory: ' + rel);
  fs.cpSync(src, path.join(out, rel), {
    recursive: true,
    filter: (entry) => {
      const base = path.basename(entry).toLowerCase();
      const parts = path.relative(src, entry).split(path.sep).map(part => part.toLowerCase());
      if (entry !== src && (base.includes('.bak') || base.includes('.before_') || base.endsWith('.map'))) return false;
      if (['options.js', 'content-script.js', 'fastdial.css'].includes(base)) return false;
      return true;
    }
  });
}

const manifest = JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8').replace(/^\uFEFF/, ''));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8').replace(/^\uFEFF/, ''));
if (manifest.version !== pkg.version || manifest.version !== '1.0.8') throw new Error('Expected matching release version 1.0.8.');
if (manifest.omnibox) throw new Error('Omnibox must not be included in the CWS package.');
if (manifest.permissions.includes('tabs') || manifest.permissions.includes('scripting')) throw new Error('Unnecessary broad permissions detected.');
if (!manifest.permissions.includes('search')) throw new Error('Chrome Search API permission is missing.');
if (!fs.existsSync(path.join(out, 'donate.html'))) throw new Error('Donation page is missing from CWS package.');
for (const rel of ['css/donate.css', 'js/donate-web.js', 'images/donations/bitcoin.png', 'images/donations/dogecoin.png', 'images/donations/evm.png', 'images/donations/litecoin.png', 'images/donations/solana.png', 'images/donations/ton.png', 'images/donations/tron.png']) {
  if (!fs.existsSync(path.join(out, rel))) throw new Error('Donation asset missing from package: ' + rel);
}


const allFiles = [];
function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) walk(full);
    else allFiles.push(full);
  }
}
walk(out);
for (const file of allFiles) {
  const rel = path.relative(out, file).split(path.sep).join('/').toLowerCase();
  if (file.endsWith('.js')) {
    const check = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (check.status !== 0) throw new Error('JavaScript syntax error in ' + rel + ': ' + (check.stderr || check.stdout));
  }
}
const policy = fs.readFileSync(path.join(out, 'privacy.html'), 'utf8');
if (!policy.includes('The use of information received from Google APIs will adhere to the Chrome Web Store User Data Policy, including the Limited Use requirements.')) {
  throw new Error('Limited Use statement missing from packaged privacy policy.');
}
const htmlFiles = allFiles.filter(file => file.endsWith('.html'));
const htmlText = htmlFiles.map(file => fs.readFileSync(file, 'utf8')).join('\n');
if (/omnibox/i.test(htmlText)) throw new Error('Omnibox reference found in packaged HTML.');
if (!htmlText.includes('donate.html')) throw new Error('Local donation page link is missing from New Tab.');

const ps = '$ErrorActionPreference = "Stop"; Compress-Archive -Path "' + path.join(out, '*') + '" -DestinationPath "' + archive + '" -Force';
const zip = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8' });
if (zip.status !== 0) throw new Error('ZIP creation failed: ' + (zip.stderr || zip.stdout));
console.log('Prepared and verified Chrome Web Store package ' + manifest.version);
console.log('Directory: ' + out);
console.log('ZIP: ' + archive);
console.log('Files: ' + allFiles.length);
