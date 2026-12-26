'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'dist', 'extension');
const files = ['manifest.json','background.js','newtab.html','options.html','options-simple.html','popup.html','privacy.html','donate.html'];
const dirs = ['css','images','js','libs','libs-ext','libs-int','_locales'];
fs.rmSync(path.join(root,'dist'),{recursive:true,force:true});
fs.mkdirSync(out,{recursive:true});
for (const rel of files) {
  const src = path.join(root,rel);
  if (!fs.existsSync(src)) throw new Error('Missing release file: '+rel);
  const dst = path.join(out,rel);
  fs.mkdirSync(path.dirname(dst),{recursive:true});
  fs.copyFileSync(src,dst);
}
for (const rel of dirs) {
  const src = path.join(root,rel);
  if (!fs.existsSync(src)) throw new Error('Missing release directory: '+rel);
  fs.cpSync(src,path.join(out,rel),{recursive:true,filter:(p)=>!p.includes('.bak')&&!p.includes('.before_')&&!p.endsWith('.map')});
}
const manifest = JSON.parse(fs.readFileSync(path.join(out,'manifest.json'),'utf8'));
const pkg = JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
if (manifest.version !== pkg.version) throw new Error('Version mismatch');
console.log('Prepared Chrome extension package',manifest.version);
