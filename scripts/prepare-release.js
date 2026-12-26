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
if (manifest.version !== pkg.version) throw new Error('Manifest and package.json versions must match.');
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

const zlib = require('node:zlib');

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZip(sourceFiles, destination) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

  for (const file of sourceFiles) {
    const name = path.relative(out, file).split(path.sep).join('/');
    const nameBytes = Buffer.from(name, 'utf8');
    const data = fs.readFileSync(file);
    const compressed = zlib.deflateRawSync(data);
    const checksum = crc32(data);

    const local = Buffer.alloc(30 + nameBytes.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    nameBytes.copy(local, 30);
    localParts.push(local, compressed);

    const central = Buffer.alloc(46 + nameBytes.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(0x0314, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBytes.copy(central, 46);
    centralParts.push(central);
    offset += local.length + compressed.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(sourceFiles.length, 8);
  end.writeUInt16LE(sourceFiles.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, Buffer.concat([...localParts, centralDirectory, end]));
}

createZip(allFiles, archive);
console.log('Prepared and verified Chrome Web Store package ' + manifest.version);
console.log('Directory: ' + out);
console.log('ZIP: ' + archive);
console.log('Files: ' + allFiles.length);
