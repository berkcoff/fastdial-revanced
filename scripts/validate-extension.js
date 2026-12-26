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
    fail(`${relative}: ${error.message}`);
    return {};
  }
}

const manifest = readJson('manifest.json');
if (manifest.manifest_version !== 3) fail('manifest_version must be 3');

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
  'options-simple.html',
  'donate.html'
].filter(Boolean);

for (const relative of required) {
  if (!exists(relative)) fail(`Missing manifest/resource file: ${relative}`);
}

if (manifest.permissions?.includes('management')) {
  fail('Unused management permission must not be requested.');
}
if (manifest.web_accessible_resources?.some((entry) => entry.matches?.includes('<all_urls>'))) {
  fail('Avoid exposing extension resources to every website.');
}

const runtimeJs = [
  manifest.background?.service_worker,
  'js/newtab.js',
  'js/popup.js',
  'js/options-simple.js',
  'js/donate.js'
].filter(Boolean);

for (const relative of runtimeJs) {
  const full = path.join(root, relative);
  if (!fs.existsSync(full)) continue;
  const check = spawnSync(process.execPath, ['--check', full], { encoding: 'utf8' });
  if (check.status !== 0) fail(`JavaScript syntax error in ${relative}: ${check.stderr || check.stdout}`);
  const source = fs.readFileSync(full, 'utf8');
  if (/<script[^>]+src=["']https?:\/\//i.test(source)) fail(`Remote script reference in ${relative}`);
  if (/\beval\s*\(|\bnew\s+Function\s*\(/.test(source)) fail(`Dynamic code execution pattern in ${relative}`);
  if (/s\.wordpress\.com\/mshots|screenshotmachine\.com|favicon\.yandex\.net|logo\.clearbit\.com|google\.com\/s2\/favicons/i.test(source)) {
    fail(`Third-party thumbnail provider reference remains in ${relative}`);
  }
}

for (const html of ['newtab.html', 'popup.html', 'options.html', 'options-simple.html', 'donate.html']) {
  if (!exists(html)) continue;
  const source = fs.readFileSync(path.join(root, html), 'utf8');
  if (/<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.test(source)) {
    fail(`Inline script found in ${html}`);
  }
  for (const match of source.matchAll(/<(?:script|link)[^>]+(?:src|href)=["']([^"']+)["']/gi)) {
    const reference = match[1];
    if (/^(?:https?:|data:|chrome:)/i.test(reference)) continue;
    if (!exists(reference)) fail(`Missing local reference ${reference} in ${html}`);
  }
}

if (manifest.host_permissions?.length) fail('Required host permissions must remain empty; use optional per-site access.');
if (!['http://*/*', 'https://*/*'].every((origin) => manifest.optional_host_permissions?.includes(origin))) {
  fail('Optional site access must be limited to HTTP and HTTPS origins.');
}
if (manifest.options_page !== manifest.options_ui?.page) fail('Options entry points must resolve to one canonical page.');
const legacyOptions = fs.readFileSync(path.join(root, 'options-simple.html'), 'utf8');
if (!/http-equiv=["']refresh["'][^>]*url=options\.html/i.test(legacyOptions)) {
  fail('Legacy options-simple.html must redirect to canonical options.html.');
}

if (process.exitCode) process.exit(process.exitCode);
console.log('PASS: Manifest V3, required files, active JS syntax, local HTML references and basic MV3 safety checks.');
