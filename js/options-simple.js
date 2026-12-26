'use strict';
const simpleSettings={quantityX:6,maxPageWidth:90,showAppsBar:true,openLinksInNewTab:false,thumbnailMode:'auto',thumbnailSize:256,columnWidth:220};
const appearanceDefaults={backgroundMode:'default',backgroundColor:'#667eea',gradientColor:'#764ba2',backgroundImageUrl:'',folderFontFamily:'Segoe UI',folderFontSize:'15',folderFontWeight:'500',folderFontColor:'#333333',folderFontItalic:false,titleFieldHeight:48,titleFieldColor:'#ffffff',titleTextAlign:'left'};
const appearanceSettingIds=Object.keys(appearanceDefaults);
function updateSimpleUI(){document.getElementById('columns').value=simpleSettings.quantityX;document.getElementById('pageWidth').value=simpleSettings.maxPageWidth;document.getElementById('showAppsBar').checked=simpleSettings.showAppsBar;document.getElementById('openLinksInNewTab').checked=simpleSettings.openLinksInNewTab;document.getElementById('thumbnailMode').value=simpleSettings.thumbnailMode;document.getElementById('thumbnailSize').value=simpleSettings.thumbnailSize;document.getElementById('columnWidth').value=simpleSettings.columnWidth;}
function showSimpleStatus(message,type){const el=document.getElementById('status');if(!el)return;el.textContent=message;el.className='status '+type;el.style.display='block';setTimeout(()=>{el.style.display='none';},3000);}
async function loadSimpleSettings(){try{const data=await chrome.storage.local.get(null);['quantityX','maxPageWidth','showAppsBar','openLinksInNewTab','thumbnailMode','thumbnailSize','columnWidth'].forEach(k=>{if(data[k]!==undefined)simpleSettings[k]=data[k];});updateSimpleUI();appearanceSettingIds.forEach(id=>{const el=document.getElementById(id);if(el&&data[id]!==undefined){if(el.type==='checkbox')el.checked=!!data[id];else el.value=data[id];}});const lang=document.getElementById('uiLanguage');if(lang){lang.value=data.uiLanguage||(chrome.i18n.getUILanguage().toLowerCase().startsWith('ru')?'ru':'en');applyOptionsLanguage(lang.value);}}catch(error){console.error('Failed to load settings:',error);showSimpleStatus(t('saveError'),'error');}}
async function saveSimpleSettings(){try{const values={quantityX:parseInt(document.getElementById('columns').value,10),maxPageWidth:parseInt(document.getElementById('pageWidth').value,10),showAppsBar:document.getElementById('showAppsBar').checked,openLinksInNewTab:document.getElementById('openLinksInNewTab').checked,thumbnailMode:document.getElementById('thumbnailMode').value,thumbnailSize:parseInt(document.getElementById('thumbnailSize').value,10),columnWidth:parseInt(document.getElementById('columnWidth').value,10)};appearanceSettingIds.forEach(id=>{const el=document.getElementById(id);if(el)values[id]=el.type==='checkbox'?el.checked:(id==='titleFieldHeight'?parseInt(el.value,10):el.value);});values.uiLanguage=document.getElementById('uiLanguage').value;await chrome.storage.local.set(values);Object.assign(simpleSettings,values);applyOptionsLanguage(values.uiLanguage);showSimpleStatus(t('saveSuccess'),'success');}catch(error){console.error('Failed to save settings:',error);showSimpleStatus(t('saveError'),'error');}}
async function resetSimpleSettings(){if(!confirm(t('resetConfirm')))return;const lang=document.getElementById('uiLanguage')?.value||'en';const defaults={quantityX:6,maxPageWidth:90,showAppsBar:true,openLinksInNewTab:false,thumbnailMode:'auto',thumbnailSize:256,columnWidth:220,...appearanceDefaults,uiLanguage:lang};await chrome.storage.local.set(defaults);await chrome.storage.local.remove('backgroundImageDataUrl');Object.assign(simpleSettings,defaults);updateSimpleUI();Object.entries(appearanceDefaults).forEach(([id,value])=>{const el=document.getElementById(id);if(el){if(el.type==='checkbox')el.checked=!!value;else el.value=value;}});applyOptionsLanguage(lang);showSimpleStatus(t('resetSuccess'),'success');}
function openSimpleNewTab(){chrome.tabs.create({url:'chrome://newtab/'});}
document.addEventListener('DOMContentLoaded',()=>{loadSimpleSettings();document.getElementById('saveSettingsBtn')?.addEventListener('click',saveSimpleSettings);document.getElementById('resetSettingsBtn')?.addEventListener('click',resetSimpleSettings);document.getElementById('openNewTabBtn')?.addEventListener('click',openSimpleNewTab);document.getElementById('uiLanguage')?.addEventListener('change',async event=>{const lang=event.target.value;applyOptionsLanguage(lang);try{await chrome.storage.local.set({uiLanguage:lang});}catch(error){console.error('Failed to save interface language:',error);showSimpleStatus(t('saveError'),'error');}});});

// FastDial backup format: settings + bookmark tree + optional screenshot cache.
const FASTDIAL_BACKUP_FORMAT = 'fastdial-backup';
const FASTDIAL_BACKUP_VERSION = 1;
function downloadFastDialJson(data, filename) {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
}
async function createFastDialBackup(includeScreenshots) {
  const localData = await chrome.storage.local.get(null);
  const rootFolderId = localData.rootFolderId;
  if (!rootFolderId) throw new Error(t('rootMissing'));
  const treeResult = await chrome.bookmarks.getSubTree(rootFolderId);
  if (!treeResult || !treeResult[0]) throw new Error(t('folderReadError'));
  const settings = {}; const screenshots = {};
  for (const [key, value] of Object.entries(localData)) {
    if (key === 'rootFolderId') continue;
    if (key.startsWith('screenshot_')) { if (includeScreenshots) screenshots[key] = value; }
    else settings[key] = value;
  }
  return { format: FASTDIAL_BACKUP_FORMAT, version: FASTDIAL_BACKUP_VERSION, exportedAt: new Date().toISOString(), settings, bookmarks: treeResult[0], screenshots, includesScreenshots: Boolean(includeScreenshots) };
}
function countFastDialNodes(node) {
  const result = { bookmarks: 0, folders: 0 };
  for (const child of node.children || []) {
    if (child.url) result.bookmarks += 1;
    else { result.folders += 1; const nested = countFastDialNodes(child); result.bookmarks += nested.bookmarks; result.folders += nested.folders; }
  }
  return result;
}
async function exportFastDialData() {
  try {
    const backup = await createFastDialBackup(document.getElementById('includeScreenshots').checked);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    downloadFastDialJson(backup, 'fastdial-backup-' + stamp + '.json');
    const counts = countFastDialNodes(backup.bookmarks);
    showSimpleStatus(t('exportReady') + ': ' + counts.bookmarks + ', ' + Object.keys(backup.screenshots).length + '.', 'success');
  } catch (error) { console.error('FastDial export failed:', error); showSimpleStatus(t('exportError') + ': ' + error.message, 'error'); }
}
function validateFastDialBackup(data) {
  if (!data || data.format !== FASTDIAL_BACKUP_FORMAT || data.version !== FASTDIAL_BACKUP_VERSION) throw new Error(t('invalidBackup'));
  if (!data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)) throw new Error(t('invalidSettings'));
  if (!data.bookmarks || typeof data.bookmarks !== 'object' || !Array.isArray(data.bookmarks.children)) throw new Error(t('invalidTiles'));
  if (data.screenshots !== undefined && (!data.screenshots || typeof data.screenshots !== 'object' || Array.isArray(data.screenshots))) throw new Error(t('invalidScreenshots'));
}
async function mergeFastDialBookmarkNode(node, parentId, stats) {
  if (!node || typeof node.title !== 'string') return;
  const children = await chrome.bookmarks.getChildren(parentId);
  if (typeof node.url === 'string') {
    let parsed; try { parsed = new URL(node.url); } catch (_) { stats.skipped += 1; return; }
    if (!['http:', 'https:', 'ftp:', 'file:'].includes(parsed.protocol)) { stats.skipped += 1; return; }
    if (children.some(child => child.url === node.url)) { stats.skipped += 1; return; }
    await chrome.bookmarks.create({ parentId, title: node.title, url: node.url }); stats.bookmarks += 1; return;
  }
  let folder = children.find(child => !child.url && child.title === node.title);
  if (!folder) { folder = await chrome.bookmarks.create({ parentId, title: node.title }); stats.folders += 1; }
  for (const child of node.children || []) await mergeFastDialBookmarkNode(child, folder.id, stats);
}
async function importFastDialData(file) {
  try {
    const backup = JSON.parse(await file.text()); validateFastDialBackup(backup);
    if (!confirm(t('importConfirm'))) return;
    const before = await createFastDialBackup(true);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    downloadFastDialJson(before, 'fastdial-before-import-' + stamp + '.json');
    const current = await chrome.storage.local.get('rootFolderId');
    if (!current.rootFolderId) throw new Error(t('rootMissing'));
    const settingsToRestore = { ...backup.settings }; delete settingsToRestore.rootFolderId;
    for (const key of Object.keys(settingsToRestore)) if (key.startsWith('screenshot_')) delete settingsToRestore[key];
    await chrome.storage.local.set(settingsToRestore);
    const stats = { bookmarks: 0, folders: 0, skipped: 0 };
    for (const child of backup.bookmarks.children || []) await mergeFastDialBookmarkNode(child, current.rootFolderId, stats);
    const screenshotEntries = Object.entries(backup.screenshots || {}).filter(([key, value]) => key.startsWith('screenshot_') && typeof value === 'string' && value.startsWith('data:image/'));
    for (let i = 0; i < screenshotEntries.length; i += 5) await chrome.storage.local.set(Object.fromEntries(screenshotEntries.slice(i, i + 5)));
    showSimpleStatus(t('importComplete') + ': ' + stats.bookmarks + ', ' + stats.folders + ', ' + stats.skipped + ', ' + screenshotEntries.length + '.', 'success');
  } catch (error) { console.error('FastDial import failed:', error); showSimpleStatus(t('importError') + ': ' + error.message, 'error'); }
}
document.addEventListener('DOMContentLoaded', () => {
  const exportButton = document.getElementById('exportFastDialBtn');
  const importButton = document.getElementById('importFastDialBtn');
  const importFile = document.getElementById('importFastDialFile');
  if (exportButton) exportButton.addEventListener('click', exportFastDialData);
  if (importButton && importFile) {
    importButton.addEventListener('click', () => importFile.click());
    importFile.addEventListener('change', async () => { const file = importFile.files && importFile.files[0]; if (file) await importFastDialData(file); importFile.value = ''; });
  }
});
