'use strict';
const simpleSettings={quantityX:6,maxPageWidth:90,showAppsBar:true,openLinksInNewTab:false,thumbnailMode:'auto',thumbnailSize:256,columnWidth:220};
const appearanceDefaults={backgroundMode:'default',backgroundColor:'#667eea',gradientColor:'#764ba2',backgroundImageUrl:'',folderFontFamily:'Segoe UI',folderFontSize:'15',folderFontWeight:'500',folderFontColor:'#333333',folderFontBold:false,folderFontItalic:false,titleFieldHeight:48,titleFieldColor:'#ffffff',titleTextAlign:'left'};
const appearanceSettingIds=Object.keys(appearanceDefaults);
function updateSimpleUI(){document.getElementById('columns').value=simpleSettings.quantityX;document.getElementById('pageWidth').value=simpleSettings.maxPageWidth;document.getElementById('showAppsBar').checked=simpleSettings.showAppsBar;document.getElementById('openLinksInNewTab').checked=simpleSettings.openLinksInNewTab;document.getElementById('thumbnailMode').value=simpleSettings.thumbnailMode;document.getElementById('thumbnailSize').value=simpleSettings.thumbnailSize;document.getElementById('columnWidth').value=simpleSettings.columnWidth;}
function showSimpleStatus(message,type){const el=document.getElementById('status');if(!el)return;el.textContent=message;el.className='status '+type;el.style.display='block';setTimeout(()=>{el.style.display='none';},3000);}
async function collectFastDialPreviewOrigins(){
  try{
    const stored=await chrome.storage.local.get('rootFolderId');
    if(!stored.rootFolderId)return [];
    const roots=await chrome.bookmarks.getSubTree(stored.rootFolderId);
    const origins=new Set();
    const visit=(nodes)=>{for(const node of nodes||[]){if(node.url){try{const u=new URL(node.url);if(u.protocol==='http:'||u.protocol==='https:')origins.add(u.origin+'/*');}catch(_){}}if(node.children)visit(node.children);}};
    visit(roots);
    return Array.from(origins);
  }catch(error){console.warn('Could not enumerate bookmark origins for Preview access:',error);return [];}
}
async function loadSimpleSettings(){try{const data=await chrome.storage.local.get(null);['quantityX','maxPageWidth','showAppsBar','openLinksInNewTab','thumbnailMode','thumbnailSize','columnWidth'].forEach(k=>{if(data[k]!==undefined)simpleSettings[k]=data[k];});updateSimpleUI();window.fastDialPreviewOrigins=await collectFastDialPreviewOrigins();appearanceSettingIds.forEach(id=>{const el=document.getElementById(id);if(el&&data[id]!==undefined){if(el.type==='checkbox')el.checked=!!data[id];else el.value=data[id];}});const lang=document.getElementById('uiLanguage');if(lang){lang.value=data.uiLanguage||resolveOptionsLanguage(chrome.i18n.getUILanguage());await applyOptionsLanguage(lang.value);}}catch(error){console.error('Failed to load settings:',error);showSimpleStatus(t('saveError'),'error');}}
async function saveSimpleSettings(){try{const values={quantityX:parseInt(document.getElementById('columns').value,10),maxPageWidth:parseInt(document.getElementById('pageWidth').value,10),showAppsBar:document.getElementById('showAppsBar').checked,openLinksInNewTab:document.getElementById('openLinksInNewTab').checked,thumbnailMode:document.getElementById('thumbnailMode').value,thumbnailSize:parseInt(document.getElementById('thumbnailSize').value,10),columnWidth:parseInt(document.getElementById('columnWidth').value,10)};appearanceSettingIds.forEach(id=>{const el=document.getElementById(id);if(el)values[id]=el.type==='checkbox'?el.checked:(id==='titleFieldHeight'?parseInt(el.value,10):el.value);});if(values.backgroundMode==='default'&&typeof values.backgroundImageUrl==='string'&&values.backgroundImageUrl.trim()){try{const imageUrl=new URL(values.backgroundImageUrl.trim());if(imageUrl.protocol==='https:')values.backgroundMode='image';}catch(_){}}values.uiLanguage=document.getElementById('uiLanguage').value;if(values.thumbnailMode==='preview'&&(window.fastDialPreviewOrigins||[]).length){const granted=await chrome.permissions.request({origins:window.fastDialPreviewOrigins});if(!granted){showSimpleStatus(t('previewAccessDenied'),'error');return;}}await chrome.storage.local.set(values);Object.assign(simpleSettings,values);await applyOptionsLanguage(values.uiLanguage);showSimpleStatus(t('saveSuccess'),'success');}catch(error){console.error('Failed to save settings:',error);showSimpleStatus(t('saveError'),'error');}}
async function resetSimpleSettings(){if(!confirm(t('resetConfirm')))return;const lang=document.getElementById('uiLanguage')?.value||'en';const defaults={quantityX:6,maxPageWidth:90,showAppsBar:true,openLinksInNewTab:false,thumbnailMode:'auto',thumbnailSize:256,columnWidth:220,...appearanceDefaults,uiLanguage:lang};await chrome.storage.local.set(defaults);await chrome.storage.local.remove('backgroundImageDataUrl');Object.assign(simpleSettings,defaults);updateSimpleUI();Object.entries(appearanceDefaults).forEach(([id,value])=>{const el=document.getElementById(id);if(el){if(el.type==='checkbox')el.checked=!!value;else el.value=value;}});await applyOptionsLanguage(lang);showSimpleStatus(t('resetSuccess'),'success');}
function openSimpleNewTab(){chrome.tabs.create({url:'chrome://newtab/'});}
document.addEventListener('DOMContentLoaded',()=>{loadSimpleSettings();document.getElementById('saveSettingsBtn')?.addEventListener('click',saveSimpleSettings);document.getElementById('resetSettingsBtn')?.addEventListener('click',resetSimpleSettings);document.getElementById('openNewTabBtn')?.addEventListener('click',openSimpleNewTab);document.getElementById('uiLanguage')?.addEventListener('change',async event=>{const lang=event.target.value;await applyOptionsLanguage(lang);try{await chrome.storage.local.set({uiLanguage:lang});}catch(error){console.error('Failed to save interface language:',error);showSimpleStatus(t('saveError'),'error');}});});

// FastDial backup format: complete snapshot of extension storage and bookmark tree.
const FASTDIAL_BACKUP_FORMAT = 'fastdial-backup';
const FASTDIAL_BACKUP_VERSION = 2;
const FASTDIAL_MAX_BOOKMARKS = 20000;
const FASTDIAL_MAX_DEPTH = 32;

function downloadFastDialJson(data, filename) {
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
}
function fastDialTimestamp() { return new Date().toISOString().replace(/[:.]/g, '-'); }
function splitFastDialStorage(data) {
  const settings = {}; const screenshots = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === 'rootFolderId') continue;
    if (key.startsWith('screenshot_')) screenshots[key] = value;
    else settings[key] = value;
  }
  return { settings, screenshots };
}
async function calculateFastDialChecksum(data) {
  const payload = { ...data };
  delete payload.checksum;
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
async function createFastDialBackup() {
  const localData = await chrome.storage.local.get(null);
  const rootFolderId = localData.rootFolderId;
  if (!rootFolderId) throw new Error(t('rootMissing'));
  const treeResult = await chrome.bookmarks.getSubTree(rootFolderId);
  if (!treeResult || !treeResult[0] || !Array.isArray(treeResult[0].children)) throw new Error(t('folderReadError'));
  const { settings, screenshots } = splitFastDialStorage(localData);
  const backup = {
    format: FASTDIAL_BACKUP_FORMAT,
    version: FASTDIAL_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    bookmarks: treeResult[0],
    screenshots,
    includesScreenshots: true
  };
  backup.checksum = await calculateFastDialChecksum(backup);
  return backup;
}
function countFastDialNodes(node) {
  const result = { bookmarks: 0, folders: 0 };
  for (const child of node.children || []) {
    if (typeof child.url === 'string') result.bookmarks += 1;
    else { result.folders += 1; const nested = countFastDialNodes(child); result.bookmarks += nested.bookmarks; result.folders += nested.folders; }
  }
  return result;
}
async function validateFastDialBackup(data) {
  if (!data || data.format !== FASTDIAL_BACKUP_FORMAT || ![1, FASTDIAL_BACKUP_VERSION].includes(data.version) || data.includesScreenshots !== true) throw new Error(t('invalidBackup'));
  if (!data.settings || typeof data.settings !== 'object' || Array.isArray(data.settings)) throw new Error(t('invalidSettings'));
  if (Object.prototype.hasOwnProperty.call(data.settings, 'rootFolderId') || Object.keys(data.settings).some(key => key.startsWith('screenshot_'))) throw new Error(t('invalidSettings'));
  if (!data.bookmarks || typeof data.bookmarks !== 'object' || !Array.isArray(data.bookmarks.children)) throw new Error(t('invalidTiles'));
  if (!data.screenshots || typeof data.screenshots !== 'object' || Array.isArray(data.screenshots)) throw new Error(t('invalidScreenshots'));
  let total = 0;
  function checkNode(node, depth) {
    total += 1;
    if (total > FASTDIAL_MAX_BOOKMARKS || depth > FASTDIAL_MAX_DEPTH || !node || typeof node !== 'object' || typeof node.title !== 'string') throw new Error(t('invalidTiles'));
    if (typeof node.url === 'string') {
      let parsed;
      try { parsed = new URL(node.url); } catch (_) { throw new Error(t('invalidTiles')); }
      if (!['http:', 'https:', 'ftp:', 'file:'].includes(parsed.protocol)) throw new Error(t('invalidTiles'));
      if (node.children !== undefined) throw new Error(t('invalidTiles'));
    } else {
      if (!Array.isArray(node.children)) throw new Error(t('invalidTiles'));
      for (const child of node.children) checkNode(child, depth + 1);
    }
  }
  for (const child of data.bookmarks.children) checkNode(child, 1);
  for (const [key, value] of Object.entries(data.screenshots)) {
    if (!key.startsWith('screenshot_') || typeof value !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/i.test(value)) throw new Error(t('invalidScreenshots'));
  }
  if (data.version === FASTDIAL_BACKUP_VERSION) {
    if (typeof data.checksum !== 'string' || !/^[a-f0-9]{64}$/i.test(data.checksum) || await calculateFastDialChecksum(data) !== data.checksum.toLowerCase()) throw new Error(t('backupIntegrityError'));
  }
  return total;
}
async function createFastDialBookmarkNode(node, parentId, stats) {
  if (typeof node.url === 'string') {
    await chrome.bookmarks.create({ parentId, title: node.title, url: node.url });
    stats.bookmarks += 1;
    return;
  }
  const folder = await chrome.bookmarks.create({ parentId, title: node.title });
  stats.folders += 1;
  for (const child of node.children) await createFastDialBookmarkNode(child, folder.id, stats);
}
async function replaceFastDialBookmarkChildren(rootId, tree, stats) {
  const existing = await chrome.bookmarks.getChildren(rootId);
  for (const child of existing) {
    if (child.url) await chrome.bookmarks.remove(child.id);
    else await chrome.bookmarks.removeTree(child.id);
  }
  for (const child of tree.children) await createFastDialBookmarkNode(child, rootId, stats);
}
async function writeFastDialStorageSnapshot(snapshot, rootFolderId) {
  const current = await chrome.storage.local.get(null);
  const removeKeys = Object.keys(current).filter(key => key !== 'rootFolderId');
  for (let i = 0; i < removeKeys.length; i += 100) await chrome.storage.local.remove(removeKeys.slice(i, i + 100));
  const allEntries = { ...snapshot.settings, ...snapshot.screenshots, rootFolderId };
  const entries = Object.entries(allEntries);
  for (let i = 0; i < entries.length; i += 25) await chrome.storage.local.set(Object.fromEntries(entries.slice(i, i + 25)));
}
async function exportFastDialData() {
  try {
    const backup = await createFastDialBackup();
    const counts = countFastDialNodes(backup.bookmarks);
    downloadFastDialJson(backup, 'fastdial-backup-' + fastDialTimestamp() + '.json');
    showSimpleStatus(t('exportReady') + ': ' + counts.bookmarks + ', ' + counts.folders + ', ' + Object.keys(backup.settings).length + ', ' + Object.keys(backup.screenshots).length + '.', 'success');
  } catch (error) {
    console.error('FastDial export failed:', error);
    showSimpleStatus(t('exportError') + ': ' + error.message, 'error');
  }
}
async function importFastDialData(file) {
  let safetySnapshot = null;
  let rootFolderId = null;
  let mutationStarted = false;
  try {
    if (!file || file.size > 100 * 1024 * 1024) throw new Error(t('invalidBackup'));
    const backup = JSON.parse(await file.text());
    await validateFastDialBackup(backup);
    const current = await chrome.storage.local.get('rootFolderId');
    rootFolderId = current.rootFolderId;
    if (!rootFolderId) throw new Error(t('rootMissing'));
    const rootTree = await chrome.bookmarks.getSubTree(rootFolderId);
    if (!rootTree || !rootTree[0] || !Array.isArray(rootTree[0].children)) throw new Error(t('folderReadError'));
    if (!confirm(t('importConfirm'))) return;

    safetySnapshot = await createFastDialBackup();
    downloadFastDialJson(safetySnapshot, 'fastdial-before-restore-' + fastDialTimestamp() + '.json');

    mutationStarted = true;
    const bookmarkStats = { bookmarks: 0, folders: 0 };
    await replaceFastDialBookmarkChildren(rootFolderId, backup.bookmarks, bookmarkStats);
    await writeFastDialStorageSnapshot(backup, rootFolderId);

    const counts = countFastDialNodes(backup.bookmarks);
    showSimpleStatus(t('importComplete') + ': ' + counts.bookmarks + ', ' + counts.folders + ', ' + Object.keys(backup.settings).length + ', ' + Object.keys(backup.screenshots).length + '.', 'success');
    setTimeout(() => location.reload(), 1200);
  } catch (error) {
    console.error('FastDial import failed:', error);
    if (mutationStarted && safetySnapshot && rootFolderId) {
      try {
        const rollbackStats = { bookmarks: 0, folders: 0 };
        await replaceFastDialBookmarkChildren(rootFolderId, safetySnapshot.bookmarks, rollbackStats);
        await writeFastDialStorageSnapshot(safetySnapshot, rootFolderId);
        showSimpleStatus(t('importRolledBack') + ' ' + error.message, 'error');
        setTimeout(() => location.reload(), 1800);
        return;
      } catch (rollbackError) {
        console.error('FastDial rollback failed:', rollbackError);
        showSimpleStatus(t('importRollbackFailed') + ' ' + error.message, 'error');
        return;
      }
    }
    showSimpleStatus(t('importError') + ': ' + error.message, 'error');
  }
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
