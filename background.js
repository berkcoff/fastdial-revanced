'use strict';

function normalizeScreenshotUrl(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = '';
    // Yandex Weather redirects between /pogoda/ and /pogoda/ru.
    // Normalize the language segment so the existing tile finds the screenshot.
    const yandexWeatherPath = parsed.pathname.toLowerCase();
    if (parsed.hostname === 'yandex.ru' && (yandexWeatherPath === '/pogoda/ru' || yandexWeatherPath === '/pogoda/ru/')) {
      parsed.pathname = '/pogoda/';
    }
    const tracking = new Set(['yclid','_openstat','gclid','dclid','fbclid','msclkid','_ga','_gl','mc_cid','mc_eid']);
    const entries = Array.from(parsed.searchParams.entries()).filter(([name]) => !/^utm_/i.test(name) && !tracking.has(name.toLowerCase()));
    entries.sort(([a,av],[b,bv]) => a.localeCompare(b) || av.localeCompare(bv));
    parsed.search = '';
    for (const [name,value] of entries) parsed.searchParams.append(name,value);
    return parsed.toString();
  } catch (e) { return url; }
}
function screenshotStorageKey(url) { return 'screenshot_' + encodeURIComponent(url); }


class FastDialService {
  constructor() {
    this.rootFolderId = null;
    this.settings = new Map();
    this.originalActiveTabId = null;
    this.setupEventListeners();
    this.ready = this.init();
  }
  
  async init() {
    console.log('FastDial Revanced service worker starting...');
    await this.initSettings();
    await this.initRootFolder();
    await this.setupContextMenu();
    console.log('FastDial Revanced service worker initialized');
  }
  
  async initSettings() {
    const defaultSettings = {
      quantityX: 6,
      maxPageWidth: 90,
      delayCreatingScreenshot: 5000, // Р В Р в‚¬Р В Р вЂ Р В Р’ВµР В Р’В»Р В РЎвЂР РЋРІР‚РЋР В РЎвЂР В Р вЂ Р В Р’В°Р В Р’ВµР В РЎВ Р В РўвЂР В РЎвЂў 5 Р РЋР С“Р В Р’ВµР В РЎвЂќР РЋРЎвЂњР В Р вЂ¦Р В РўвЂ
      screenshotTimeout: 60000, // 60 Р РЋР С“Р В Р’ВµР В РЎвЂќР РЋРЎвЂњР В Р вЂ¦Р В РўвЂ Р В Р вЂ Р В РЎВР В Р’ВµР РЋР С“Р РЋРІР‚С™Р В РЎвЂў 30
      maxRetries: 3, // Р В РЎС™Р В Р’В°Р В РЎвЂќР РЋР С“Р В РЎвЂР В РЎВР РЋРЎвЂњР В РЎВ Р В РЎвЂ”Р В РЎвЂўР В РЎвЂ”Р РЋРІР‚в„–Р РЋРІР‚С™Р В РЎвЂўР В РЎвЂќ
      screenshotZoomFactor: 2, // Р В РЎС™Р В Р’В°Р РЋР С“Р РЋРІвЂљВ¬Р РЋРІР‚С™Р В Р’В°Р В Р’В± Р В Р’В·Р РЋРЎвЂњР В РЎВР В Р’В° Р В РЎвЂ”Р РЋР вЂљР В РЎвЂ Р РЋР С“Р В Р вЂ¦Р РЋР РЏР РЋРІР‚С™Р В РЎвЂР В РЎвЂ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В° Р В РўвЂР В Р’В»Р РЋР РЏ Р РЋРЎвЂњР В Р’В»Р РЋРЎвЂњР РЋРІР‚РЋР РЋРІвЂљВ¬Р В Р’ВµР В Р вЂ¦Р В РЎвЂР РЋР РЏ Р РЋРІР‚РЋР РЋРІР‚ВР РЋРІР‚С™Р В РЎвЂќР В РЎвЂўР РЋР С“Р РЋРІР‚С™Р В РЎвЂ
      thumbnailMode: 'screenshot', // screenshot | preview | logo | favicon | initials | auto
      thumbnailSize: 256, // Р В РІР‚вЂњР В Р’ВµР В Р’В»Р В Р’В°Р В Р’ВµР В РЎВР РЋРІР‚в„–Р В РІвЂћвЂ“ Р РЋР вЂљР В Р’В°Р В Р’В·Р В РЎВР В Р’ВµР РЋР вЂљ Р В РЎвЂ”Р РЋР вЂљР В Р’ВµР В Р вЂ Р РЋР Р‰Р РЋР вЂ№
      screenshotWidth: 320, // Р В Р РѓР В РЎвЂР РЋР вЂљР В РЎвЂР В Р вЂ¦Р В Р’В° Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В° Р В РЎвЂўР РЋРІР‚С™ Р В Р вЂ Р В Р вЂ¦Р В Р’ВµР РЋРІвЂљВ¬Р В Р вЂ¦Р В РЎвЂР РЋРІР‚В¦ API
      screenshotHeight: 240, // Р В РІР‚в„ўР РЋРІР‚в„–Р РЋР С“Р В РЎвЂўР РЋРІР‚С™Р В Р’В° Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В° Р В РЎвЂўР РЋРІР‚С™ Р В Р вЂ Р В Р вЂ¦Р В Р’ВµР РЋРІвЂљВ¬Р В Р вЂ¦Р В РЎвЂР РЋРІР‚В¦ API
      showAppsBar: true,
      showBackLink: true,
      showPlusButton: true,
      openLinksInNewTab: false,
      thumbIndent: 15,
      pageColor: '#ffffff'
    };
    
    const result = await chrome.storage.local.get(Object.keys(defaultSettings));
    const settingsToSave = {};
    
    for (const [key, defaultValue] of Object.entries(defaultSettings)) {
      if (result[key] === undefined) {
        settingsToSave[key] = defaultValue;
        this.settings.set(key, defaultValue);
      } else {
        this.settings.set(key, result[key]);
      }
    }
    
    if (Object.keys(settingsToSave).length > 0) {
      await chrome.storage.local.set(settingsToSave);
    }
  }
  
  async initRootFolder() {
    const result = await chrome.storage.local.get('rootFolderId');

    // 1) Р В РЎСџР РЋРІР‚в„–Р РЋРІР‚С™Р В Р’В°Р В Р’ВµР В РЎВР РЋР С“Р РЋР РЏ Р В РЎвЂР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р В РЎвЂўР В Р вЂ Р В Р’В°Р РЋРІР‚С™Р РЋР Р‰ Р РЋР С“Р В РЎвЂўР РЋРІР‚В¦Р РЋР вЂљР В Р’В°Р В Р вЂ¦Р РЋРІР‚ВР В Р вЂ¦Р В Р вЂ¦Р РЋРІР‚в„–Р В РІвЂћвЂ“ id, Р В Р’ВµР РЋР С“Р В Р’В»Р В РЎвЂ Р РЋРЎвЂњР В Р’В·Р В Р’ВµР В Р’В» Р РЋР С“Р РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР РЋР С“Р РЋРІР‚С™Р В Р вЂ Р РЋРЎвЂњР В Р’ВµР РЋРІР‚С™
    if (result.rootFolderId) {
      try {
        const nodes = await chrome.bookmarks.get(result.rootFolderId);
        if (nodes && nodes.length > 0 && !nodes[0].url) {
          this.rootFolderId = result.rootFolderId;
          return;
        }
      } catch (_) {
        // Р В РЎвЂР В РЎвЂ“Р В Р вЂ¦Р В РЎвЂўР РЋР вЂљР В РЎвЂР РЋР вЂљР РЋРЎвЂњР В Р’ВµР В РЎВ, Р В Р’В±Р РЋРЎвЂњР В РўвЂР В Р’ВµР В РЎВ Р В РЎвЂР РЋР С“Р В РЎвЂќР В Р’В°Р РЋРІР‚С™Р РЋР Р‰ Р В РЎвЂ”Р В РЎвЂў Р В Р вЂ¦Р В Р’В°Р В Р’В·Р В Р вЂ Р В Р’В°Р В Р вЂ¦Р В РЎвЂР РЋР вЂ№ Р В Р вЂ¦Р В РЎвЂР В Р’В¶Р В Р’Вµ
      }
    }

    // 2) Р В Р’ВР РЋРІР‚В°Р В Р’ВµР В РЎВ Р РЋР С“Р РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР РЋР С“Р РЋРІР‚С™Р В Р вЂ Р РЋРЎвЂњР РЋР вЂ№Р РЋРІР‚В°Р РЋРЎвЂњР РЋР вЂ№ Р В РЎвЂ”Р В Р’В°Р В РЎвЂ”Р В РЎвЂќР РЋРЎвЂњ Р РЋР С“ Р В РЎвЂР В РЎВР В Р’ВµР В Р вЂ¦Р В Р’ВµР В РЎВ fastdial/Fast Dial (Р В Р’В±Р В Р’ВµР В Р’В· Р РЋРЎвЂњР РЋРІР‚РЋР РЋРІР‚ВР РЋРІР‚С™Р В Р’В° Р РЋР вЂљР В Р’ВµР В РЎвЂ“Р В РЎвЂР РЋР С“Р РЋРІР‚С™Р РЋР вЂљР В Р’В°)
    const existingId = await this.findExistingFastDialFolderId();
    if (existingId) {
      this.rootFolderId = existingId;
      try { await chrome.bookmarks.update(existingId, { title: 'FastDial Revanced' }); } catch (_) {}
      await chrome.storage.local.set({ rootFolderId: this.rootFolderId });
      return;
    }

    // 3) Р В РЎСџР В Р’В°Р В РЎвЂ”Р В РЎвЂќР В Р’В° Р В Р вЂ¦Р В Р’Вµ Р В Р вЂ¦Р В Р’В°Р В РІвЂћвЂ“Р В РўвЂР В Р’ВµР В Р вЂ¦Р В Р’В° Р Р†Р вЂљРІР‚Сњ Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р РЋРІР‚ВР В РЎВ Р В Р вЂ¦Р В РЎвЂўР В Р вЂ Р РЋРЎвЂњР РЋР вЂ№ Р В Р вЂ  Р В РЎвЂ”Р В Р’В°Р В Р вЂ¦Р В Р’ВµР В Р’В»Р В РЎвЂ Р В Р’В·Р В Р’В°Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂўР В РЎвЂќ
    try {
      const folder = await chrome.bookmarks.create({
        title: 'FastDial Revanced',
        parentId: '1'
      });

      this.rootFolderId = folder.id;
      await chrome.storage.local.set({ rootFolderId: this.rootFolderId });
      await this.createDefaultBookmarks();
    } catch (error) {
      console.error('Failed to create FastDial Revanced folder:', error);
    }
  }

  async findExistingFastDialFolderId() {
    // Р В РІР‚ВР РЋРІР‚в„–Р РЋР С“Р РЋРІР‚С™Р РЋР вЂљР РЋРІР‚в„–Р В РІвЂћвЂ“ Р В РЎвЂ”Р В РЎвЂўР В РЎвЂР РЋР С“Р В РЎвЂќ Р В РЎвЂ”Р В РЎвЂў Р В Р’В·Р В Р’В°Р В РЎвЂ“Р В РЎвЂўР В Р’В»Р В РЎвЂўР В Р вЂ Р В РЎвЂќР РЋРЎвЂњ
    try {
      const results = await chrome.bookmarks.search('fastdial');
      for (const node of results) {
        if (!node.url && node.title && ['fastdial','fast dial','fastdial revanced'].includes(node.title.toLowerCase())) {
          return node.id;
        }
      }
    } catch (_) {}

    // Р В Р’ВР РЋРІР‚В°Р В Р’ВµР В РЎВ Р РЋРІР‚С™Р В Р’В°Р В РЎвЂќР В Р’В¶Р В Р’Вµ Р В Р вЂ Р В Р’В°Р РЋР вЂљР В РЎвЂР В Р’В°Р В Р вЂ¦Р РЋРІР‚С™ Р РЋР С“ Р В РЎвЂ”Р РЋР вЂљР В РЎвЂўР В Р’В±Р В Р’ВµР В Р’В»Р В РЎвЂўР В РЎВ Р В РЎвЂ Р РЋР вЂљР В Р’ВµР В РЎвЂ“Р В РЎвЂР РЋР С“Р РЋРІР‚С™Р РЋР вЂљР В РЎвЂўР В РЎВ: "Fast Dial"
    try {
      const results = await chrome.bookmarks.search('Fast Dial');
      for (const node of results) {
        if (!node.url && node.title && node.title.toLowerCase() === 'fast dial') {
          return node.id;
        }
      }
    } catch (_) {}

    // Fallback: Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р В Р вЂ¦Р РЋРІР‚в„–Р В РІвЂћвЂ“ Р В РЎвЂўР В Р’В±Р РЋРІР‚В¦Р В РЎвЂўР В РўвЂ Р В РўвЂР В Р’ВµР РЋР вЂљР В Р’ВµР В Р вЂ Р В Р’В°
    try {
      const tree = await chrome.bookmarks.getTree();
      const stack = [...tree];
      while (stack.length > 0) {
        const node = stack.pop();
        if (node) {
          if (!node.url && node.title && ['fastdial', 'fast dial', 'fastdial revanced'].includes(node.title.toLowerCase())) {
            return node.id;
          }
          if (node.children && node.children.length) {
            stack.push(...node.children);
          }
        }
      }
    } catch (_) {}

    return null;
  }
  
  async createDefaultBookmarks() {
    try {
      const topSites = await chrome.topSites.get();
      for (const site of topSites.slice(0, 12)) {
        try {
          await chrome.bookmarks.create({
            parentId: this.rootFolderId,
            title: site.title,
            url: site.url
          });
        } catch (error) {
          console.error('Failed to create bookmark:', error);
        }
      }
      this.reloadFastDialTabs();
      
      // Р В Р в‚¬Р В Р вЂ Р В Р’ВµР В РўвЂР В РЎвЂўР В РЎВР В Р’В»Р РЋР РЏР В Р’ВµР В РЎВ Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р В РЎвЂўР В Р вЂ Р В Р’В°Р РЋРІР‚С™Р В Р’ВµР В Р’В»Р РЋР РЏ Р В РЎвЂў Р В Р вЂ¦Р В Р’ВµР В РЎвЂўР В Р’В±Р РЋРІР‚В¦Р В РЎвЂўР В РўвЂР В РЎвЂР В РЎВР В РЎвЂўР РЋР С“Р РЋРІР‚С™Р В РЎвЂ Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р РЋРІР‚С™Р РЋР Р‰ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р РЋРІР‚в„–
      console.log('Default bookmarks created. Click the extension icon to create screenshots.');
    } catch (error) {
      console.error('Failed to get top sites:', error);
    }
}

  async setupContextMenu() {
    // Р В РІР‚в„ўР В РЎвЂ™Р В РІР‚вЂњР В РЎСљР В РЎвЂє: Р В Р в‚¬Р В РўвЂР В Р’В°Р В Р’В»Р РЋР РЏР В Р’ВµР В РЎВ Р В Р вЂ Р РЋР С“Р В Р’Вµ Р РЋР С“Р РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР РЋР С“Р РЋРІР‚С™Р В Р вЂ Р РЋРЎвЂњР РЋР вЂ№Р РЋРІР‚В°Р В РЎвЂР В Р’Вµ Р РЋР РЉР В Р’В»Р В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р РЋРІР‚С™Р РЋРІР‚в„– Р В РЎВР В Р’ВµР В Р вЂ¦Р РЋР вЂ№ Р В РЎвЂ”Р В Р’ВµР РЋР вЂљР В Р’ВµР В РўвЂ Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р вЂ¦Р В РЎвЂР В Р’ВµР В РЎВ Р В Р вЂ¦Р В РЎвЂўР В Р вЂ Р РЋРІР‚в„–Р РЋРІР‚В¦
    chrome.contextMenus.removeAll();
    
    if (this.rootFolderId) {
      try {
        // Р В РЎСџР В РЎвЂўР В Р’В»Р РЋРЎвЂњР РЋРІР‚РЋР В Р’В°Р В Р’ВµР В РЎВ Р РЋР С“Р РЋРІР‚С™Р РЋР вЂљР РЋРЎвЂњР В РЎвЂќР РЋРІР‚С™Р РЋРЎвЂњР РЋР вЂљР РЋРЎвЂњ Р В РЎвЂ”Р В Р’В°Р В РЎвЂ”Р В РЎвЂўР В РЎвЂќ
        const folders = await this.getBookmarkFolders();
        
        // Р В Р Р‹Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р’ВµР В РЎВ Р В РЎвЂ“Р В Р’В»Р В Р’В°Р В Р вЂ Р В Р вЂ¦Р В РЎвЂўР В Р’Вµ Р В РЎВР В Р’ВµР В Р вЂ¦Р РЋР вЂ№ "Fast Dial"
        chrome.contextMenus.create({
          id: 'fastdial-main',
          title: 'FastDial Revanced',
          contexts: ['all']
        });
        
        // Р В Р Р‹Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р’ВµР В РЎВ Р В РЎвЂ”Р РЋРЎвЂњР В Р вЂ¦Р В РЎвЂќР РЋРІР‚С™ "Save" Р В Р вЂ  Р В РЎвЂќР В РЎвЂўР РЋР вЂљР В Р вЂ¦Р В Р’ВµР В Р вЂ Р В РЎвЂўР В РІвЂћвЂ“ Р В РЎвЂ”Р В Р’В°Р В РЎвЂ”Р В РЎвЂќР В Р’Вµ
          chrome.contextMenus.create({
          id: `save-to-${this.rootFolderId}`,
          title: chrome.i18n.getMessage('saveTitle'),
          contexts: ['all'],
          parentId: 'fastdial-main'
        });
        
        // Р В Р Р‹Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р’ВµР В РЎВ Р В РЎвЂ”Р В РЎвЂўР В РўвЂР В РЎВР В Р’ВµР В Р вЂ¦Р РЋР вЂ№ Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂќР В Р’В°Р В Р’В¶Р В РўвЂР В РЎвЂўР В РІвЂћвЂ“ Р В РЎвЂ”Р В Р’В°Р В РЎвЂ”Р В РЎвЂќР В РЎвЂ
        if (folders.length > 0) {
          chrome.contextMenus.create({
            id: 'fastdial-separator',
            type: 'separator',
            contexts: ['all'],
            parentId: 'fastdial-main'
          });
          
          for (const folder of folders) {
                chrome.contextMenus.create({
              id: `folder-${folder.id}`,
              title: folder.title,
              contexts: ['all'],
              parentId: 'fastdial-main'
            });
            
            chrome.contextMenus.create({
              id: `save-to-${folder.id}`,
              title: chrome.i18n.getMessage('saveTitle'),
              contexts: ['all'],
              parentId: `folder-${folder.id}`
            });
          }
        }
        
        console.log('Context menu created successfully');

        // Р В РЎСџР РЋРЎвЂњР В Р вЂ¦Р В РЎвЂќР РЋРІР‚С™ Р В РЎвЂќР В РЎвЂўР В Р вЂ¦Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋР С“Р РЋРІР‚С™Р В Р вЂ¦Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р В РЎВР В Р’ВµР В Р вЂ¦Р РЋР вЂ№ Р В РўвЂР В Р’В»Р РЋР РЏ Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р вЂ¦Р В РЎвЂР РЋР РЏ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В° Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР В РІвЂћвЂ“ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ
        chrome.contextMenus.create({
          id: 'fastdial-capture-current',
          title: chrome.i18n.getMessage('captureScreenshotTitle'),
          contexts: ['page']
        });
    } catch (error) {
        console.error('Failed to create context menu:', error);
        
        // Fallback - Р В РЎвЂ”Р РЋР вЂљР В РЎвЂўР РЋР С“Р РЋРІР‚С™Р В РЎвЂўР В Р’Вµ Р В РЎВР В Р’ВµР В Р вЂ¦Р РЋР вЂ№
        chrome.contextMenus.create({
          id: 'save-to-fastdial-simple',
          title: chrome.i18n.getMessage('saveTitle'),
          contexts: ['all']
        });
        chrome.contextMenus.create({
          id: 'fastdial-capture-current',
          title: chrome.i18n.getMessage('captureScreenshotTitle'),
          contexts: ['page']
        });
      }
    }
  }

  async getBookmarkFolders() {
    return new Promise((resolve, reject) => {
      chrome.bookmarks.getSubTree(this.rootFolderId, (result) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        
        const folders = [];
        if (result && result[0] && result[0].children) {
          for (const child of result[0].children) {
            if (child.children) { // Р В Р’В­Р РЋРІР‚С™Р В РЎвЂў Р В РЎвЂ”Р В Р’В°Р В РЎвЂ”Р В РЎвЂќР В Р’В°
              folders.push({
                id: child.id,
                title: child.title
              });
            }
          }
        }
        
        resolve(folders);
      });
    });
  }
  
  setupEventListeners() {
    chrome.action.onClicked.addListener((tab) => {
      this.handleExtensionClick();
    });

    // Р В РІР‚СњР В РЎвЂўР В Р’В±Р В Р’В°Р В Р вЂ Р В Р’В»Р РЋР РЏР В Р’ВµР В РЎВ Р В РЎвЂќР В РЎвЂўР В Р вЂ¦Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋР С“Р РЋРІР‚С™Р В Р вЂ¦Р В РЎвЂўР В Р’Вµ Р В РЎВР В Р’ВµР В Р вЂ¦Р РЋР вЂ№ Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂР В РЎвЂќР В РЎвЂўР В Р вЂ¦Р В РЎвЂќР В РЎвЂ Р РЋР вЂљР В Р’В°Р РЋР С“Р РЋРІвЂљВ¬Р В РЎвЂР РЋР вЂљР В Р’ВµР В Р вЂ¦Р В РЎвЂР РЋР РЏ
    chrome.runtime.onInstalled.addListener(() => {
      chrome.contextMenus.create({
        id: 'fastdial-options',
        title: chrome.i18n.getMessage('openSettingsTitle'),
        contexts: ['action']
      });
    });

    // Р В РЎвЂєР В Р’В±Р РЋР вЂљР В Р’В°Р В Р’В±Р В РЎвЂўР РЋРІР‚С™Р РЋРІР‚РЋР В РЎвЂР В РЎвЂќ Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂўР РЋРІР‚С™Р В РЎвЂќР РЋР вЂљР РЋРІР‚в„–Р РЋРІР‚С™Р В РЎвЂР РЋР РЏ Р В Р вЂ¦Р В Р’В°Р РЋР С“Р РЋРІР‚С™Р РЋР вЂљР В РЎвЂўР В Р’ВµР В РЎвЂќ
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'openOptions') {
        chrome.tabs.create({ url: 'options-simple.html' });
        sendResponse({ success: true });
      }
    });
    
    chrome.contextMenus.onClicked.addListener((info, tab) => {
      console.log('Context menu clicked:', info.menuItemId, 'tab:', tab && tab.id, 'url:', tab && tab.url);
      
      // Р В РЎвЂєР В Р’В±Р РЋР вЂљР В Р’В°Р В Р’В±Р В Р’В°Р РЋРІР‚С™Р РЋРІР‚в„–Р В Р вЂ Р В Р’В°Р В Р’ВµР В РЎВ Р РЋР вЂљР В Р’В°Р В Р’В·Р В Р’В»Р В РЎвЂР РЋРІР‚РЋР В Р вЂ¦Р РЋРІР‚в„–Р В Р’Вµ Р РЋРІР‚С™Р В РЎвЂР В РЎвЂ”Р РЋРІР‚в„– Р В РЎВР В Р’ВµР В Р вЂ¦Р РЋР вЂ№
      if (info.menuItemId.startsWith('save-to-')) {
        const folderId = info.menuItemId.replace('save-to-', '');
        // Р В РЎСџР В Р’ВµР РЋР вЂљР В Р’ВµР В РўвЂР В Р’В°Р В Р’ВµР В РЎВ windowId Р В РЎвЂ tabId Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂўР В РЎвЂ”Р РЋРІР‚С™Р В РЎвЂР В РЎВР В РЎвЂР В Р’В·Р В РЎвЂР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’В°Р В Р вЂ¦Р В Р вЂ¦Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р В Р’В·Р В Р’В°Р РЋРІР‚В¦Р В Р вЂ Р В Р’В°Р РЋРІР‚С™Р В Р’В° Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР В РІвЂћвЂ“ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ
        this.saveBookmarkToFolder(tab.url, tab.title, folderId, tab.windowId, tab.id);
      } else if (info.menuItemId === 'save-to-fastdial-simple') {
        // Р В РЎСџР В Р’ВµР РЋР вЂљР В Р’ВµР В РўвЂР В Р’В°Р В Р’ВµР В РЎВ windowId Р В РЎвЂ tabId Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂўР В РЎвЂ”Р РЋРІР‚С™Р В РЎвЂР В РЎВР В РЎвЂР В Р’В·Р В РЎвЂР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’В°Р В Р вЂ¦Р В Р вЂ¦Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р В Р’В·Р В Р’В°Р РЋРІР‚В¦Р В Р вЂ Р В Р’В°Р РЋРІР‚С™Р В Р’В° Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР В РІвЂћвЂ“ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ
        this.saveBookmark(tab.url, tab.title, null, tab.windowId, tab.id);
      } else if (info.menuItemId === 'fastdial-capture-current') {
        if (!tab || !tab.url || !this.isValidUrl(tab.url)) {
          console.error('Screenshot menu clicked without a valid page tab:', tab);
          chrome.action.setBadgeBackgroundColor({ color: '#b42318' });
          chrome.action.setBadgeText({ text: 'ERR' });
          return;
        }
        
        const screenshotUrl = tab.url;
        const screenshotOriginPattern = new URL(screenshotUrl).origin + '/*';
        const reportScreenshotResult = (stage, message) => {
          chrome.storage.local.set({
            fastDialLastScreenshotStatus: {
              url: screenshotUrl,
              stage,
              message: message || '',
              timestamp: new Date().toISOString()
            }
          }).catch(error => console.error('Could not store screenshot diagnostic:', error));
        };
        const failScreenshot = (stage, error) => {
          const message = error && error.message ? error.message : String(error || 'Unknown error');
          chrome.action.setBadgeBackgroundColor({ color: '#b42318' });
          chrome.action.setBadgeText({ text: 'ERR' });
          reportScreenshotResult(stage, message);
          console.error('FastDial screenshot failed [' + stage + ']:', message);
        };
        chrome.action.setBadgeBackgroundColor({ color: '#2563eb' });
        chrome.action.setBadgeText({ text: '...' });
        console.log('FastDial screenshot request:', screenshotUrl, screenshotOriginPattern);
        chrome.permissions.request({ origins: [screenshotOriginPattern] }, granted => {
          if (chrome.runtime.lastError) {
            failScreenshot('permission-request', chrome.runtime.lastError.message);
            return;
          }
          if (!granted) {
            failScreenshot('permission-denied', 'Site access was not granted for ' + screenshotOriginPattern);
            return;
          }
          // Wait for Yandex Weather's client-rendered forecast widgets before capture.
          const parsedScreenshotUrl = new URL(screenshotUrl);
          const captureDelay = parsedScreenshotUrl.hostname === 'yandex.ru' && parsedScreenshotUrl.pathname.startsWith('/pogoda') ? 2800 : 500;
          setTimeout(() => {
            chrome.tabs.get(tab.id, currentTab => {
              if (chrome.runtime.lastError || !currentTab || currentTab.status !== 'complete') {
                failScreenshot('tab-not-ready', chrome.runtime.lastError ? chrome.runtime.lastError.message : 'Page did not finish loading.');
                return;
              }
              if (currentTab.windowId !== tab.windowId || currentTab.url !== screenshotUrl) {
                failScreenshot('tab-changed', 'The active page changed before screenshot capture.');
                return;
              }
              chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 82 }, dataUrl => {
                if (chrome.runtime.lastError) { failScreenshot('capture', chrome.runtime.lastError.message); return; }
                if (!dataUrl || !dataUrl.startsWith('data:image/jpeg;base64,')) { failScreenshot('capture', 'Chrome did not return a JPEG screenshot.'); return; }
                this.saveScreenshot(screenshotUrl, dataUrl).then(async () => {
                  const exactKey = screenshotStorageKey(screenshotUrl);
                  const normalizedKey = screenshotStorageKey(normalizeScreenshotUrl(screenshotUrl));
                  const keys = exactKey === normalizedKey ? [exactKey] : [exactKey, normalizedKey];
                  const stored = await chrome.storage.local.get(keys);
                  const verified = keys.some(key => typeof stored[key] === 'string' && stored[key].startsWith('data:image/jpeg;base64,') && stored[key].length > 1000);
                  if (!verified) throw new Error('JPEG screenshot was not found under exact or normalized URL key after save.');
                  chrome.action.setBadgeBackgroundColor({ color: '#16803c' });
                  chrome.action.setBadgeText({ text: 'OK' });
                  reportScreenshotResult('saved-verified', 'JPEG screenshot saved and verified in local storage.');
                  console.log('FastDial screenshot saved and verified:', screenshotUrl, keys);
                  this.reloadFastDialTabs();
                }).catch(error => failScreenshot('save-or-verify', error));
              });
            });
          }, captureDelay);
        });
      } else if (info.menuItemId === 'fastdial-options') {
        chrome.tabs.create({ url: 'options-simple.html' });
      }
    });
    
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      this.handleMessage(request, sender, sendResponse);
      return true;
    });

    // Р В РІР‚СљР В РЎвЂўР РЋР вЂљР РЋР РЏР РЋРІР‚РЋР В РЎвЂР В Р’Вµ Р В РЎвЂќР В Р’В»Р В Р’В°Р В Р вЂ Р В РЎвЂР РЋРІвЂљВ¬Р В РЎвЂ (MV3 commands)
    chrome.commands?.onCommand?.addListener(async (command) => {
      try {
        if (command === 'fastdial-create-screenshot') {
          // Р В Р Р‹Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р РЋРІР‚С™Р РЋР Р‰ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™ Р В РўвЂР В Р’В»Р РЋР РЏ Р В Р’В°Р В РЎвЂќР РЋРІР‚С™Р В РЎвЂР В Р вЂ Р В Р вЂ¦Р В РЎвЂўР В РІвЂћвЂ“ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tab && tab.url && this.isValidUrl(tab.url)) {
            await this.createScreenshotForUrl(tab.url, 0, true);
          }
        } else if (command === 'fastdial-create-all-screenshots') {
          await this.handleExtensionClick();
        }
      } catch (error) {
        console.error('Command processing error:', error);
      }
    });
    
    chrome.bookmarks.onCreated.addListener(() => {
      // Keep context menus in sync. Screenshot generation is user-initiated only.
      this.setupContextMenu();
    });

    chrome.bookmarks.onRemoved.addListener((id) => {
      if (id === this.rootFolderId) {
        this.rootFolderId = null;
        chrome.storage.local.remove('rootFolderId');
        this.initRootFolder();
      }
      this.setupContextMenu();
    });

    // Omnibox: fd <enter> Р Р†Р вЂљРІР‚Сњ Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р РЋРІР‚ВР РЋРІР‚С™ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™ Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР В РІвЂћвЂ“ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ
    if (chrome.omnibox) {
      chrome.omnibox.onInputEntered.addListener(async (text) => {
        try {
          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          if (tab && tab.url && this.isValidUrl(tab.url)) {
            await this.createScreenshotForUrl(tab.url, 0, true);
          }
        } catch (e) {
          console.error('Omnibox action failed', e);
        }
      });
    }
  }
  
  async handleExtensionClick() {
    if (!this.rootFolderId) {
      const error = new Error('No root folder ID available');
      console.log(error.message);
      throw error;
    }
    
    try {
      // Р В РІР‚вЂќР В Р’В°Р В РЎвЂ”Р В РЎвЂўР В РЎВР В РЎвЂР В Р вЂ¦Р В Р’В°Р В Р’ВµР В РЎВ Р В РЎвЂР РЋР С“Р РЋРІР‚В¦Р В РЎвЂўР В РўвЂР В Р вЂ¦Р РЋРЎвЂњР РЋР вЂ№ Р В Р’В°Р В РЎвЂќР РЋРІР‚С™Р В РЎвЂР В Р вЂ Р В Р вЂ¦Р РЋРЎвЂњР РЋР вЂ№ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР РЋРЎвЂњ Р В РЎвЂўР В РўвЂР В РЎвЂР В Р вЂ¦ Р РЋР вЂљР В Р’В°Р В Р’В· Р В РўвЂР В Р’В»Р РЋР РЏ Р В Р вЂ Р РЋР С“Р В Р’ВµР В РІвЂћвЂ“ Р РЋР С“Р В Р’ВµР РЋР вЂљР В РЎвЂР В РЎвЂ
      try {
        const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
        this.originalActiveTabId = active?.id || null;
      } catch (_) {
        this.originalActiveTabId = null;
      }

      const allUrls = await this.getAllBookmarksRecursive(this.rootFolderId);
      
      if (allUrls.length === 0) {
        console.log('No bookmarks found to create screenshots');
        return { count: 0, total: 0 };
      }
      
      console.log('Creating screenshots for', allUrls.length, 'bookmarks (recursive, user initiated)');
      
      let successCount = 0;
      let errorCount = 0;
      
      for (const { title, url } of allUrls) {
        try {
          // Р В Р’ВР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ userInitiated = false Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂ”Р РЋР вЂљР В РЎвЂўР В РЎвЂ“Р РЋР вЂљР В Р’В°Р В РЎВР В РЎВР В Р вЂ¦Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р вЂ¦Р В РЎвЂР РЋР РЏ, 
          // Р В Р вЂ¦Р В РЎвЂў Р РЋРЎвЂњ Р В Р вЂ¦Р В Р’В°Р РЋР С“ Р В Р’ВµР РЋР С“Р РЋРІР‚С™Р РЋР Р‰ <all_urls> Р РЋР вЂљР В Р’В°Р В Р’В·Р РЋР вЂљР В Р’ВµР РЋРІвЂљВ¬Р В Р’ВµР В Р вЂ¦Р В РЎвЂР В Р’Вµ
          await this.createScreenshotForUrl(url, 0, false, this.originalActiveTabId);
          console.log('Р Р†РЎС™РІР‚В¦ Screenshot created for:', title || url);
          successCount++;
          
          // Р В РЎСљР В Р’ВµР В Р’В±Р В РЎвЂўР В Р’В»Р РЋР Р‰Р РЋРІвЂљВ¬Р В Р’В°Р РЋР РЏ Р В Р’В·Р В Р’В°Р В РўвЂР В Р’ВµР РЋР вЂљР В Р’В¶Р В РЎвЂќР В Р’В° Р В РЎВР В Р’ВµР В Р’В¶Р В РўвЂР РЋРЎвЂњ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В°Р В РЎВР В РЎвЂ Р В РўвЂР В Р’В»Р РЋР РЏ Р РЋР С“Р В Р вЂ¦Р В РЎвЂР В Р’В¶Р В Р’ВµР В Р вЂ¦Р В РЎвЂР РЋР РЏ Р В Р вЂ¦Р В Р’В°Р В РЎвЂ“Р РЋР вЂљР РЋРЎвЂњР В Р’В·Р В РЎвЂќР В РЎвЂ
          await new Promise(resolve => setTimeout(resolve, 200));
        } catch (error) {
          console.error('Р Р†РЎСљР Р‰ Failed to create screenshot for', title || url, ':', error.message);
          errorCount++;
        }
      }
      
      // Р В РЎСџР В РЎвЂў Р В Р’В·Р В Р’В°Р В Р вЂ Р В Р’ВµР РЋР вЂљР РЋРІвЂљВ¬Р В Р’ВµР В Р вЂ¦Р В РЎвЂР В РЎвЂ Р РЋР С“Р В Р’ВµР РЋР вЂљР В РЎвЂР В РЎвЂ Р В РЎвЂ”Р РЋР вЂљР В РЎвЂўР В Р’В±Р РЋРЎвЂњР В Р’ВµР В РЎВ Р В Р вЂ Р В Р’ВµР РЋР вЂљР В Р вЂ¦Р РЋРЎвЂњР РЋРІР‚С™Р РЋР Р‰ Р РЋРІР‚С›Р В РЎвЂўР В РЎвЂќР РЋРЎвЂњР РЋР С“ Р В Р вЂ¦Р В Р’В° Р В РЎвЂР РЋР С“Р РЋРІР‚В¦Р В РЎвЂўР В РўвЂР В Р вЂ¦Р РЋРЎвЂњР РЋР вЂ№ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР РЋРЎвЂњ
      if (this.originalActiveTabId) {
        try {
          await chrome.tabs.update(this.originalActiveTabId, { active: true });
        } catch (_) { /* ignore */ }
      }
      
      return { 
        count: successCount, 
        total: allUrls.length,
        errors: errorCount 
      };
    } catch (error) {
      console.error('Failed to get bookmarks:', error);
      throw error;
    }
  }

  async getAllBookmarksRecursive(folderId) {
    const result = [];
    try {
      const children = await chrome.bookmarks.getChildren(folderId);
      for (const child of children) {
        if (child.url) {
          if (this.isValidUrl(child.url)) {
            result.push({ title: child.title, url: child.url });
          }
        } else if (child.id) {
          const nested = await this.getAllBookmarksRecursive(child.id);
          if (nested && nested.length) result.push(...nested);
        }
      }
    } catch (_) {}
    return result;
  }
  
  async saveBookmark(url, title, parentId = null, windowId = null, tabId = null) {
    const targetParentId = parentId || this.rootFolderId;
    if (!targetParentId) return;
    
    try {
      await chrome.bookmarks.create({
        parentId: targetParentId,
        title: title || chrome.i18n.getMessage('untitled'),
        url: url
      });
    
      if (this.isValidUrl(url)) {
        // Р В РІР‚СћР РЋР С“Р В Р’В»Р В РЎвЂ Р В Р’ВµР РЋР С“Р РЋРІР‚С™Р РЋР Р‰ windowId Р В РЎвЂ tabId (Р В РЎвЂР В Р’В· Р В РЎвЂќР В РЎвЂўР В Р вЂ¦Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋР С“Р РЋРІР‚С™Р В Р вЂ¦Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р В РЎВР В Р’ВµР В Р вЂ¦Р РЋР вЂ№), Р В РЎвЂР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ Р В РЎвЂ”Р РЋР вЂљР РЋР РЏР В РЎВР В РЎвЂўР В РІвЂћвЂ“ Р В Р’В·Р В Р’В°Р РЋРІР‚В¦Р В Р вЂ Р В Р’В°Р РЋРІР‚С™
        if (windowId && tabId) {
          await this.captureCurrentTabScreenshot(windowId, url, tabId);
        } else {
          // Р В Р’ВР В Р вЂ¦Р В Р’В°Р РЋРІР‚РЋР В Р’Вµ Р В РЎвЂР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ Р РЋР С“Р РЋРІР‚С™Р В Р’В°Р В Р вЂ¦Р В РўвЂР В Р’В°Р РЋР вЂљР РЋРІР‚С™Р В Р вЂ¦Р РЋРІР‚в„–Р В РІвЂћвЂ“ Р В РЎВР В Р’ВµР РЋРІР‚С™Р В РЎвЂўР В РўвЂ (Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р вЂ¦Р В РЎвЂР В Р’Вµ Р В Р вЂ Р РЋР вЂљР В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р В Р вЂ¦Р В РЎвЂўР В РІвЂћвЂ“ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ)
          this.createScreenshotForUrl(url, 0, true); // userInitiated = true
        }
      }
    } catch (error) {
      console.error('Failed to save bookmark:', error);
    }
  }

  async createFolder(title, parentId = null) {
    const targetParentId = parentId || this.rootFolderId;
    if (!targetParentId) return;
    
    try {
      const folder = await chrome.bookmarks.create({
        parentId: targetParentId,
        title: title || chrome.i18n.getMessage('newFolder')
      });
      // Р В РЎСџР В Р’В°Р В РЎвЂ”Р В РЎвЂќР В РЎвЂ Р В Р вЂ  API Р В Р’В·Р В Р’В°Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂўР В РЎвЂќ Р В Р вЂ¦Р В Р’Вµ Р В РЎвЂР В РЎВР В Р’ВµР РЋР вЂ№Р РЋРІР‚С™ URL. Р В РЎСљР В Р’В°Р В Р вЂ Р В РЎвЂР В РЎвЂ“Р В Р’В°Р РЋРІР‚В Р В РЎвЂР РЋР РЏ Р В РЎвЂ”Р В РЎвЂў Р В Р вЂ¦Р В РЎвЂР В РЎВ Р РЋР вЂљР В Р’ВµР В Р’В°Р В Р’В»Р В РЎвЂР В Р’В·Р РЋРЎвЂњР В Р’ВµР РЋРІР‚С™Р РЋР С“Р РЋР РЏ Р В Р вЂ¦Р В Р’В° Р РЋРІР‚С›Р РЋР вЂљР В РЎвЂўР В Р вЂ¦Р РЋРІР‚С™Р В Р’ВµР В Р вЂ¦Р В РўвЂР В Р’Вµ Р РЋРІР‚РЋР В Р’ВµР РЋР вЂљР В Р’ВµР В Р’В· newtab.html?id=<id>
      console.log('Folder created:', title, 'id:', folder.id);
    } catch (error) {
      console.error('Failed to create folder:', error);
    }
  }

  async saveBookmarkToFolder(url, title, folderId, windowId = null, tabId = null) {
    if (!folderId) return;
    
    try {
      await chrome.bookmarks.create({
        parentId: folderId,
        title: title || chrome.i18n.getMessage('untitled'),
        url: url
      });
    
      if (this.isValidUrl(url)) {
        // Р В РІР‚СћР РЋР С“Р В Р’В»Р В РЎвЂ Р В Р’ВµР РЋР С“Р РЋРІР‚С™Р РЋР Р‰ windowId Р В РЎвЂ tabId (Р В РЎвЂР В Р’В· Р В РЎвЂќР В РЎвЂўР В Р вЂ¦Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋР С“Р РЋРІР‚С™Р В Р вЂ¦Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р В РЎВР В Р’ВµР В Р вЂ¦Р РЋР вЂ№), Р В РЎвЂР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ Р В РЎвЂ”Р РЋР вЂљР РЋР РЏР В РЎВР В РЎвЂўР В РІвЂћвЂ“ Р В Р’В·Р В Р’В°Р РЋРІР‚В¦Р В Р вЂ Р В Р’В°Р РЋРІР‚С™
        if (windowId && tabId) {
          await this.captureCurrentTabScreenshot(windowId, url, tabId);
        } else {
          // Р В Р’ВР В Р вЂ¦Р В Р’В°Р РЋРІР‚РЋР В Р’Вµ Р В РЎвЂР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ Р РЋР С“Р РЋРІР‚С™Р В Р’В°Р В Р вЂ¦Р В РўвЂР В Р’В°Р РЋР вЂљР РЋРІР‚С™Р В Р вЂ¦Р РЋРІР‚в„–Р В РІвЂћвЂ“ Р В РЎВР В Р’ВµР РЋРІР‚С™Р В РЎвЂўР В РўвЂ (Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р вЂ¦Р В РЎвЂР В Р’Вµ Р В Р вЂ Р РЋР вЂљР В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р В Р вЂ¦Р В РЎвЂўР В РІвЂћвЂ“ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ)
          this.createScreenshotForUrl(url, 0, true); // userInitiated = true
        }
      }
    } catch (error) {
      console.error('Failed to save bookmark to folder:', error);
    }
  }
  
  async createScreenshotForUrl(url, retryCount = 0, userInitiated = false, previousTabId = null, windowId = null, tabId = null) {
    return new Promise(async (resolve, reject) => {
      console.log(`Creating screenshot for ${url} (attempt ${retryCount + 1}, userInitiated: ${userInitiated})`);
      
      // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ, Р В РЎВР В РЎвЂўР В Р’В¶Р В Р вЂ¦Р В РЎвЂў Р В Р’В»Р В РЎвЂ Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р РЋРІР‚С™Р РЋР Р‰ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™ Р В РўвЂР В Р’В»Р РЋР РЏ Р РЋР РЉР РЋРІР‚С™Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў URL
      if (!this.isValidUrl(url)) {
        reject(new Error('Cannot create screenshot for this URL type'));
        return;
      }

      // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ Р В РЎвЂќР РЋР РЉР РЋРІвЂљВ¬ Р В РЎвЂ”Р В Р’ВµР РЋР вЂљР В Р’ВµР В РўвЂ Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р вЂ¦Р В РЎвЂР В Р’ВµР В РЎВ Р В Р вЂ¦Р В РЎвЂўР В Р вЂ Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В°
      const exactCacheKey = screenshotStorageKey(url);
      const normalizedCacheKey = screenshotStorageKey(normalizeScreenshotUrl(url));
      const cacheKeys = exactCacheKey === normalizedCacheKey ? [exactCacheKey] : [exactCacheKey, normalizedCacheKey];
      const cached = await chrome.storage.local.get(cacheKeys);
      if (cached && (cached[exactCacheKey] || cached[normalizedCacheKey]) && !userInitiated) {
        console.log(`Screenshot already exists in cache for: ${url}`);
        resolve();
        return;
      }

      // Р В Р’ВР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ Р В Р вЂ Р В Р вЂ¦Р В Р’ВµР РЋРІвЂљВ¬Р В Р вЂ¦Р В РЎвЂР В Р’Вµ API Р В РўвЂР В Р’В»Р РЋР РЏ Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р вЂ¦Р В РЎвЂР РЋР РЏ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В РЎвЂўР В Р вЂ  (Р В Р’В±Р В РЎвЂўР В Р’В»Р В Р’ВµР В Р’Вµ "Р РЋРІР‚РЋР В РЎвЂР РЋР С“Р РЋРІР‚С™Р РЋРІР‚в„–Р В РІвЂћвЂ“" Р РЋР С“Р В РЎвЂ”Р В РЎвЂўР РЋР С“Р В РЎвЂўР В Р’В±)
      // Р В Р’В Р В Р’В°Р В Р’В·Р В РЎВР В Р’ВµР РЋР вЂљР РЋРІР‚в„– Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В° Р В РЎвЂР В Р’В· Р В Р вЂ¦Р В Р’В°Р РЋР С“Р РЋРІР‚С™Р РЋР вЂљР В РЎвЂўР В Р’ВµР В РЎвЂќ Р В РЎвЂР В Р’В»Р В РЎвЂ Р В РЎвЂ”Р В РЎвЂў Р РЋРЎвЂњР В РЎВР В РЎвЂўР В Р’В»Р РЋРІР‚РЋР В Р’В°Р В Р вЂ¦Р В РЎвЂР РЋР вЂ№
      // Р В Р’ВР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ thumbnailSize Р В РўвЂР В Р’В»Р РЋР РЏ Р РЋР С“Р В РЎвЂўР В РЎвЂ“Р В Р’В»Р В Р’В°Р РЋР С“Р В РЎвЂўР В Р вЂ Р В Р’В°Р В Р вЂ¦Р В Р вЂ¦Р В РЎвЂўР РЋР С“Р РЋРІР‚С™Р В РЎвЂ, Р В Р’ВµР РЋР С“Р В Р’В»Р В РЎвЂ Р В Р вЂ¦Р В Р’Вµ Р В Р’В·Р В Р’В°Р В РўвЂР В Р’В°Р В Р вЂ¦Р РЋРІР‚в„– Р В РЎвЂўР РЋРІР‚С™Р В РўвЂР В Р’ВµР В Р’В»Р РЋР Р‰Р В Р вЂ¦Р РЋРІР‚в„–Р В Р’Вµ Р РЋР вЂљР В Р’В°Р В Р’В·Р В РЎВР В Р’ВµР РЋР вЂљР РЋРІР‚в„–
      const thumbnailSize = this.settings.get('thumbnailSize') || 256;
      const screenshotWidth = this.settings.get('screenshotWidth') || thumbnailSize;
      const screenshotHeight = this.settings.get('screenshotHeight') || Math.round(thumbnailSize * 0.75); // Р В Р Р‹Р В РЎвЂўР В РЎвЂўР РЋРІР‚С™Р В Р вЂ¦Р В РЎвЂўР РЋРІвЂљВ¬Р В Р’ВµР В Р вЂ¦Р В РЎвЂР В Р’Вµ 4:3

      try {
        console.log(`Fetching screenshot from external API for: ${url}`);
        const dataUrl = await this.fetchScreenshotFromAPI(url, screenshotWidth, screenshotHeight);
        
        // Р В РІР‚СњР В РЎвЂўР В РЎвЂ”Р В РЎвЂўР В Р’В»Р В Р вЂ¦Р В РЎвЂР РЋРІР‚С™Р В Р’ВµР В Р’В»Р РЋР Р‰Р В Р вЂ¦Р В Р’В°Р РЋР РЏ Р В РЎвЂ”Р РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР В РЎвЂќР В Р’В° Р В РЎвЂ”Р В Р’ВµР РЋР вЂљР В Р’ВµР В РўвЂ Р РЋР С“Р В РЎвЂўР РЋРІР‚В¦Р РЋР вЂљР В Р’В°Р В Р вЂ¦Р В Р’ВµР В Р вЂ¦Р В РЎвЂР В Р’ВµР В РЎВ
        if (!this.isValidScreenshot(dataUrl)) {
          throw new Error('Invalid screenshot received from API');
        }
        
        // Р В Р Р‹Р В РЎвЂўР РЋРІР‚В¦Р РЋР вЂљР В Р’В°Р В Р вЂ¦Р РЋР РЏР В Р’ВµР В РЎВ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™ Р В Р’В»Р В РЎвЂўР В РЎвЂќР В Р’В°Р В Р’В»Р РЋР Р‰Р В Р вЂ¦Р В РЎвЂў
        await this.saveScreenshot(url, dataUrl);
        console.log(`Screenshot saved successfully for: ${url} (from external API)`);
        resolve();
      } catch (apiError) {
        console.warn(`External API failed for ${url}, falling back to local capture:`, apiError.message);
        
        // Р В РІР‚СћР РЋР С“Р В Р’В»Р В РЎвЂ Р РЋР РЉР РЋРІР‚С™Р В РЎвЂў rate limiting, Р В Р вЂ¦Р В Р’Вµ Р В РЎвЂР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ fallback Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂ”Р РЋР вЂљР В РЎвЂўР В РЎвЂ“Р РЋР вЂљР В Р’В°Р В РЎВР В РЎВР В Р вЂ¦Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р вЂ¦Р В РЎвЂР РЋР РЏ
        if (apiError.message.includes('rate limit') && !userInitiated) {
          console.log(`Rate limit hit, skipping screenshot creation for: ${url}`);
          reject(new Error('Rate limit exceeded, will retry later'));
          return;
        }
        
        // Fallback: Р В Р’ВµР РЋР С“Р В Р’В»Р В РЎвЂ Р В Р вЂ Р В Р вЂ¦Р В Р’ВµР РЋРІвЂљВ¬Р В Р вЂ¦Р В РЎвЂР В Р’Вµ API Р В Р вЂ¦Р В Р’Вµ Р РЋР вЂљР В Р’В°Р В Р’В±Р В РЎвЂўР РЋРІР‚С™Р В Р’В°Р РЋР вЂ№Р РЋРІР‚С™, Р В РЎвЂР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ Р В Р’В»Р В РЎвЂўР В РЎвЂќР В Р’В°Р В Р’В»Р РЋР Р‰Р В Р вЂ¦Р РЋРІР‚в„–Р В РІвЂћвЂ“ Р В Р’В·Р В Р’В°Р РЋРІР‚В¦Р В Р вЂ Р В Р’В°Р РЋРІР‚С™
        // Р В РІР‚СћР РЋР С“Р В Р’В»Р В РЎвЂ Р В Р’ВµР РЋР С“Р РЋРІР‚С™Р РЋР Р‰ windowId Р В РЎвЂ tabId, Р В РЎвЂР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ Р В РЎвЂ”Р РЋР вЂљР РЋР РЏР В РЎВР В РЎвЂўР В РІвЂћвЂ“ Р В Р’В·Р В Р’В°Р РЋРІР‚В¦Р В Р вЂ Р В Р’В°Р РЋРІР‚С™ Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР В РІвЂћвЂ“ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ (Р В РЎвЂўР В РЎвЂ”Р РЋРІР‚С™Р В РЎвЂР В РЎВР В РЎвЂР В Р’В·Р В Р’В°Р РЋРІР‚В Р В РЎвЂР РЋР РЏ)
        if (windowId && tabId && userInitiated) {
          this.captureCurrentTabScreenshot(windowId, url, tabId)
            .then(() => {
              console.log(`Screenshot saved successfully for: ${url} (direct capture)`);
              resolve();
            })
            .catch(error => {
              console.error('Failed to capture screenshot directly, falling back to temporary tab:', error);
              // Fallback: Р В РЎвЂР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ Р В Р вЂ Р РЋР вЂљР В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р В Р вЂ¦Р РЋРЎвЂњР РЋР вЂ№ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР РЋРЎвЂњ
              this.captureInTemporaryTab(url, previousTabId)
                .then(dataUrl => {
                  this.saveScreenshot(url, dataUrl)
                    .then(() => {
                      console.log(`Screenshot saved successfully for: ${url}`);
                      resolve();
                    })
                    .catch(err => reject(err));
                })
                .catch(err => reject(err));
            });
          return;
        }

        // Р В РІР‚в„ў Manifest V3 activeTab Р РЋР вЂљР В Р’В°Р В Р’В±Р В РЎвЂўР РЋРІР‚С™Р В Р’В°Р В Р’ВµР РЋРІР‚С™ Р РЋРІР‚С™Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В РЎвЂќР В РЎвЂў Р В РЎвЂ”Р В РЎвЂўР РЋР С“Р В Р’В»Р В Р’Вµ Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р В РЎвЂўР В Р вЂ Р В Р’В°Р РЋРІР‚С™Р В Р’ВµР В Р’В»Р РЋР Р‰Р РЋР С“Р В РЎвЂќР В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р В Р вЂ Р В Р’В·Р В Р’В°Р В РЎвЂР В РЎВР В РЎвЂўР В РўвЂР В Р’ВµР В РІвЂћвЂ“Р РЋР С“Р РЋРІР‚С™Р В Р вЂ Р В РЎвЂР РЋР РЏ
        // Р В РЎСљР В РЎвЂў Р РЋРЎвЂњ Р В Р вЂ¦Р В Р’В°Р РЋР С“ Р В Р’ВµР РЋР С“Р РЋРІР‚С™Р РЋР Р‰ <all_urls> Р РЋР вЂљР В Р’В°Р В Р’В·Р РЋР вЂљР В Р’ВµР РЋРІвЂљВ¬Р В Р’ВµР В Р вЂ¦Р В РЎвЂР В Р’Вµ, Р В РЎвЂ”Р В РЎвЂўР РЋР РЉР РЋРІР‚С™Р В РЎвЂўР В РЎВР РЋРЎвЂњ Р В РЎВР В РЎвЂўР В Р’В¶Р В Р’ВµР В РЎВ Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р вЂ Р В Р’В°Р РЋРІР‚С™Р РЋР Р‰ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р РЋРІР‚в„– Р В РЎвЂ”Р РЋР вЂљР В РЎвЂўР В РЎвЂ“Р РЋР вЂљР В Р’В°Р В РЎВР В РЎВР В Р вЂ¦Р В РЎвЂў
        if (!userInitiated) {
          console.log('Creating screenshot programmatically (using temporary tab)');
        }

        // Р В Р Р‹Р В Р вЂ¦Р В РЎвЂР В РЎВР В Р’В°Р В Р’ВµР В РЎВ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™ Р В Р вЂ Р В РЎвЂў Р В Р вЂ Р РЋР вЂљР В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р В Р вЂ¦Р В РЎвЂўР В РІвЂћвЂ“ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В Р’Вµ, Р В Р вЂ¦Р В Р’Вµ Р В Р’В»Р В РЎвЂўР В РЎВР В Р’В°Р РЋР РЏ Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р В РЎвЂўР В Р вЂ Р В Р’В°Р РЋРІР‚С™Р В Р’ВµР В Р’В»Р РЋР Р‰Р РЋР С“Р В РЎвЂќР РЋРЎвЂњР РЋР вЂ№ Р В Р вЂ¦Р В Р’В°Р В Р вЂ Р В РЎвЂР В РЎвЂ“Р В Р’В°Р РЋРІР‚В Р В РЎвЂР РЋР вЂ№
        this.captureInTemporaryTab(url, previousTabId)
          .then(dataUrl => {
            this.saveScreenshot(url, dataUrl)
              .then(() => {
                console.log(`Screenshot saved successfully for: ${url}`);
                resolve();
              })
              .catch(error => {
                console.error('Failed to save screenshot:', error);
                reject(error);
              });
          })
          .catch(error => {
            console.error('Failed to capture screenshot:', error);
            reject(error);
          });
      }
    });
  }

  async captureByNavigatingActiveTab(url) {
    return new Promise((resolve, reject) => {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (chrome.runtime.lastError) {
          reject(new Error('Failed to get current tab: ' + chrome.runtime.lastError.message));
          return;
        }

        if (!tabs || tabs.length === 0) {
          reject(new Error('No active tab found'));
          return;
        }

        const activeTab = tabs[0];
        const navigateAndCapture = () => {
          // Р В РІР‚вЂњР В РўвЂР В Р’ВµР В РЎВ Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р В Р вЂ¦Р В РЎвЂўР В РІвЂћвЂ“ Р В Р’В·Р В Р’В°Р В РЎвЂ“Р РЋР вЂљР РЋРЎвЂњР В Р’В·Р В РЎвЂќР В РЎвЂ
          const timeoutMs = this.settings.get('screenshotTimeout') || 60000;
          this.waitForTabComplete(activeTab.id, timeoutMs)
            .then(() => {
              const delay = this.settings.get('delayCreatingScreenshot') || 3000;
              setTimeout(() => {
                this.captureCurrentTabScreenshot(url)
                  .then(resolve)
                  .catch(reject);
              }, delay);
            })
            .catch(reject);
        };

        try {
          if (activeTab.url !== url) {
            chrome.tabs.update(activeTab.id, { url }, () => {
              if (chrome.runtime.lastError) {
                reject(new Error('Failed to navigate to URL: ' + chrome.runtime.lastError.message));
                return;
              }
              navigateAndCapture();
            });
          } else {
            navigateAndCapture();
          }
        } catch (error) {
          reject(error);
        }
      });
    });
}

  async waitForTabComplete(tabId, timeoutMs) {
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const check = () => {
        chrome.tabs.get(tabId, (tab) => {
          if (chrome.runtime.lastError) {
            reject(new Error('Failed to get tab: ' + chrome.runtime.lastError.message));
            return;
          }
          if (tab && tab.status === 'complete') {
            resolve(true);
            return;
          }
          if (Date.now() - start > timeoutMs) {
            reject(new Error('Screenshot timeout while waiting for page load'));
            return;
          }
          setTimeout(check, 300);
        });
      };
      check();
    });
  }

  async captureInTemporaryTab(url, fixedPreviousTabId = null) {
    return new Promise((resolve, reject) => {
      // Р В Р’ВР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР В РЎВ Р РЋРІР‚С›Р В РЎвЂР В РЎвЂќР РЋР С“Р В РЎвЂР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’В°Р В Р вЂ¦Р В Р вЂ¦Р РЋРЎвЂњР РЋР вЂ№ Р В РЎвЂР РЋР С“Р РЋРІР‚В¦Р В РЎвЂўР В РўвЂР В Р вЂ¦Р РЋРЎвЂњР РЋР вЂ№ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР РЋРЎвЂњ, Р В Р’ВµР РЋР С“Р В Р’В»Р В РЎвЂ Р В РЎвЂ”Р В Р’ВµР РЋР вЂљР В Р’ВµР В РўвЂР В Р’В°Р В Р вЂ¦Р В Р’В°; Р В РЎвЂР В Р вЂ¦Р В Р’В°Р РЋРІР‚РЋР В Р’Вµ Р РЋРІР‚РЋР В РЎвЂР РЋРІР‚С™Р В Р’В°Р В Р’ВµР В РЎВ Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋРЎвЂњР РЋРІР‚В°Р РЋРЎвЂњР РЋР вЂ№
      const getPreviousTabId = () => new Promise((res) => {
        if (fixedPreviousTabId) return res(fixedPreviousTabId);
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          res(tabs && tabs[0] ? tabs[0].id : null);
        });
      });

      getPreviousTabId().then((previousTabId) => {

        chrome.tabs.create({ url, active: true }, (newTab) => {
          if (chrome.runtime.lastError || !newTab) {
            reject(new Error('Failed to create temp tab: ' + (chrome.runtime.lastError?.message || 'unknown error')));
            return;
          }

          const tempTabId = newTab.id;
          const timeoutMs = this.settings.get('screenshotTimeout') || 60000;
          this.waitForTabComplete(tempTabId, timeoutMs)
            .then(() => {
              const delay = this.settings.get('delayCreatingScreenshot') || 3000;
              setTimeout(() => {
                // Р В РІР‚вЂќР В Р’В°Р РЋРІР‚В¦Р В Р вЂ Р В Р’В°Р РЋРІР‚С™Р РЋРІР‚в„–Р В Р вЂ Р В Р’В°Р В Р’ВµР В РЎВ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™ Р В РЎвЂќР В РЎвЂўР В Р вЂ¦Р В РЎвЂќР РЋР вЂљР В Р’ВµР РЋРІР‚С™Р В Р вЂ¦Р В РЎвЂўР В РІвЂћвЂ“ Р В Р вЂ Р РЋР вЂљР В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р В Р вЂ¦Р В РЎвЂўР В РІвЂћвЂ“ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ
                this.captureTabScreenshot(tempTabId)
                  .then((dataUrl) => {
                    // Р В РІР‚в„ўР В РЎвЂўР В Р’В·Р В Р вЂ Р РЋР вЂљР В Р’В°Р РЋРІР‚В°Р В Р’В°Р В Р’ВµР В РЎВ Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р В РЎвЂўР В Р вЂ Р В Р’В°Р РЋРІР‚С™Р В Р’ВµР В Р’В»Р РЋР РЏ Р В Р вЂ¦Р В Р’В°Р В Р’В·Р В Р’В°Р В РўвЂ Р В РЎвЂ Р В Р’В·Р В Р’В°Р В РЎвЂќР РЋР вЂљР РЋРІР‚в„–Р В Р вЂ Р В Р’В°Р В Р’ВµР В РЎВ Р В Р вЂ Р РЋР вЂљР В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р В Р вЂ¦Р РЋРЎвЂњР РЋР вЂ№ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР РЋРЎвЂњ
                    const restoreFocus = () => {
                      if (previousTabId) {
                        // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ, Р РЋРІР‚РЋР РЋРІР‚С™Р В РЎвЂў Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В Р’В° Р РЋР С“Р РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР РЋР С“Р РЋРІР‚С™Р В Р вЂ Р РЋРЎвЂњР В Р’ВµР РЋРІР‚С™, Р В РЎвЂ”Р РЋР вЂљР В Р’ВµР В Р’В¶Р В РўвЂР В Р’Вµ Р РЋРІР‚РЋР В Р’ВµР В РЎВ Р В Р’В°Р В РЎвЂќР РЋРІР‚С™Р В РЎвЂР В Р вЂ Р В РЎвЂР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’В°Р РЋРІР‚С™Р РЋР Р‰
                        chrome.tabs.get(previousTabId, () => {
                          if (chrome.runtime.lastError) {
                            // Р В РІР‚в„ўР В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В Р’В° Р В Р вЂ¦Р В Р’Вµ Р В Р вЂ¦Р В Р’В°Р В РІвЂћвЂ“Р В РўвЂР В Р’ВµР В Р вЂ¦Р В Р’В° Р Р†Р вЂљРІР‚Сњ Р В РЎвЂ”Р РЋР вЂљР В РЎвЂўР РЋР С“Р РЋРІР‚С™Р В РЎвЂў Р В Р’В·Р В Р’В°Р В РЎвЂќР РЋР вЂљР РЋРІР‚в„–Р В Р вЂ Р В Р’В°Р В Р’ВµР В РЎВ Р В Р вЂ Р РЋР вЂљР В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р В Р вЂ¦Р РЋРЎвЂњР РЋР вЂ№
                            chrome.tabs.remove(tempTabId, () => resolve(dataUrl));
                          } else {
                            chrome.tabs.update(previousTabId, { active: true }, () => {
                              chrome.tabs.remove(tempTabId, () => resolve(dataUrl));
                            });
                          }
                        });
                      } else {
                        chrome.tabs.remove(tempTabId, () => resolve(dataUrl));
                      }
                    };
                    restoreFocus();
                  })
                  .catch((err) => {
                    // Р В РЎСџР РЋР вЂљР В РЎвЂ Р В РЎвЂўР РЋРІвЂљВ¬Р В РЎвЂР В Р’В±Р В РЎвЂќР В Р’Вµ Р РЋРІР‚С™Р В Р’В°Р В РЎвЂќР В Р’В¶Р В Р’Вµ Р В РЎвЂ”Р РЋРІР‚в„–Р РЋРІР‚С™Р В Р’В°Р В Р’ВµР В РЎВР РЋР С“Р РЋР РЏ Р В Р’В·Р В Р’В°Р В РЎвЂќР РЋР вЂљР РЋРІР‚в„–Р РЋРІР‚С™Р РЋР Р‰ Р В Р вЂ Р РЋР вЂљР В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р В Р вЂ¦Р РЋРЎвЂњР РЋР вЂ№ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР РЋРЎвЂњ Р В РЎвЂ Р В Р вЂ Р В РЎвЂўР РЋР С“Р РЋР С“Р РЋРІР‚С™Р В Р’В°Р В Р вЂ¦Р В РЎвЂўР В Р вЂ Р В РЎвЂР РЋРІР‚С™Р РЋР Р‰ Р РЋРІР‚С›Р В РЎвЂўР В РЎвЂќР РЋРЎвЂњР РЋР С“
                    const restoreFocus = () => {
                      if (previousTabId) {
                        chrome.tabs.get(previousTabId, () => {
                          if (chrome.runtime.lastError) {
                            chrome.tabs.remove(tempTabId, () => reject(err));
                          } else {
                            chrome.tabs.update(previousTabId, { active: true }, () => {
                              chrome.tabs.remove(tempTabId, () => reject(err));
                            });
                          }
                        });
                      } else {
                        chrome.tabs.remove(tempTabId, () => reject(err));
                      }
                    };
                    restoreFocus();
                  });
              }, delay);
            })
            .catch((err) => {
              // Р В РІР‚в„ў Р РЋР С“Р В Р’В»Р РЋРЎвЂњР РЋРІР‚РЋР В Р’В°Р В Р’Вµ Р РЋРІР‚С™Р В Р’В°Р В РІвЂћвЂ“Р В РЎВР В Р’В°Р РЋРЎвЂњР РЋРІР‚С™Р В Р’В° Р В РЎвЂР В Р’В»Р В РЎвЂ Р В РЎвЂўР РЋРІвЂљВ¬Р В РЎвЂР В Р’В±Р В РЎвЂќР В РЎвЂ Р В Р’В·Р В Р’В°Р В РЎвЂ“Р РЋР вЂљР РЋРЎвЂњР В Р’В·Р В РЎвЂќР В РЎвЂ Р В Р’В·Р В Р’В°Р В РЎвЂќР РЋР вЂљР РЋРІР‚в„–Р В Р вЂ Р В Р’В°Р В Р’ВµР В РЎВ Р В Р вЂ Р РЋР вЂљР В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р В Р вЂ¦Р РЋРЎвЂњР РЋР вЂ№ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР РЋРЎвЂњ
              chrome.tabs.remove(tempTabId, () => reject(err));
            });
        });
      });
    });
  }

  /**
   * Р В РЎвЂєР В РЎвЂ”Р РЋРІР‚С™Р В РЎвЂР В РЎВР В РЎвЂР В Р’В·Р В РЎвЂР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’В°Р В Р вЂ¦Р В Р вЂ¦Р РЋРІР‚в„–Р В РІвЂћвЂ“ Р В РЎВР В Р’ВµР РЋРІР‚С™Р В РЎвЂўР В РўвЂ Р В РўвЂР В Р’В»Р РЋР РЏ Р В Р’В·Р В Р’В°Р РЋРІР‚В¦Р В Р вЂ Р В Р’В°Р РЋРІР‚С™Р В Р’В° Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР В РІвЂћвЂ“ Р В Р’В°Р В РЎвЂќР РЋРІР‚С™Р В РЎвЂР В Р вЂ Р В Р вЂ¦Р В РЎвЂўР В РІвЂћвЂ“ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ Р В РЎвЂ”Р В РЎвЂў windowId
   * Р В Р’ВР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР РЋРІР‚С™Р РЋР С“Р РЋР РЏ Р В РЎвЂ”Р РЋР вЂљР В РЎвЂ Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р вЂ¦Р В РЎвЂР В РЎвЂ Р В Р’В·Р В Р’В°Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ Р РЋРІР‚РЋР В Р’ВµР РЋР вЂљР В Р’ВµР В Р’В· Р В РЎвЂќР В РЎвЂўР В Р вЂ¦Р РЋРІР‚С™Р В Р’ВµР В РЎвЂќР РЋР С“Р РЋРІР‚С™Р В Р вЂ¦Р В РЎвЂўР В Р’Вµ Р В РЎВР В Р’ВµР В Р вЂ¦Р РЋР вЂ№
   */
  async captureCurrentTabScreenshot(windowId, url, tabId) {
    return new Promise((resolve, reject) => {
      console.log(`Capturing current tab screenshot (windowId: ${windowId}, tabId: ${tabId}, url: ${url})`);
      
      // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ, Р РЋРІР‚РЋР РЋРІР‚С™Р В РЎвЂў Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В Р’В° Р РЋР С“Р РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР РЋР С“Р РЋРІР‚С™Р В Р вЂ Р РЋРЎвЂњР В Р’ВµР РЋРІР‚С™ Р В РЎвЂ Р В Р’В°Р В РЎвЂќР РЋРІР‚С™Р В РЎвЂР В Р вЂ Р В Р вЂ¦Р В Р’В°
      chrome.tabs.get(tabId, (tab) => {
        if (chrome.runtime.lastError || !tab) {
          reject(new Error('Failed to get tab for capture: ' + (chrome.runtime.lastError?.message || 'tab not found')));
          return;
        }

        // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ, Р РЋРІР‚РЋР РЋРІР‚С™Р В РЎвЂў URL Р РЋР С“Р В РЎвЂўР В Р вЂ Р В РЎвЂ”Р В Р’В°Р В РўвЂР В Р’В°Р В Р’ВµР РЋРІР‚С™
        if (tab.url !== url) {
          console.warn(`URL mismatch: tab.url=${tab.url}, expected=${url}. Using tab.url.`);
        }

        // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ Р РЋР С“Р РЋРІР‚С™Р В Р’В°Р РЋРІР‚С™Р РЋРЎвЂњР РЋР С“ Р В Р’В·Р В Р’В°Р В РЎвЂ“Р РЋР вЂљР РЋРЎвЂњР В Р’В·Р В РЎвЂќР В РЎвЂ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ
        if (tab.status !== 'complete') {
          // Р В РІР‚вЂњР В РўвЂР В Р’ВµР В РЎВ Р В Р’В·Р В Р’В°Р В РЎвЂ“Р РЋР вЂљР РЋРЎвЂњР В Р’В·Р В РЎвЂќР В РЎвЂ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ
          const checkComplete = () => {
            chrome.tabs.get(tabId, (updatedTab) => {
              if (chrome.runtime.lastError) {
                reject(new Error('Failed to check tab status'));
                return;
              }
              if (updatedTab.status === 'complete') {
                this.performCapture(windowId, tabId, url, resolve, reject);
              } else {
                setTimeout(checkComplete, 300);
              }
            });
          };
          checkComplete();
          return;
        }

        // Р В РІР‚в„ўР РЋРІР‚в„–Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р В Р вЂ¦Р РЋР РЏР В Р’ВµР В РЎВ Р В Р’В·Р В Р’В°Р РЋРІР‚В¦Р В Р вЂ Р В Р’В°Р РЋРІР‚С™
        this.performCapture(windowId, tabId, url, resolve, reject);
      });
    });
  }

  /**
   * Р В РІР‚в„ўР РЋРІР‚в„–Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р В Р вЂ¦Р РЋР РЏР В Р’ВµР РЋРІР‚С™ Р РЋРІР‚С›Р В Р’В°Р В РЎвЂќР РЋРІР‚С™Р В РЎвЂР РЋРІР‚РЋР В Р’ВµР РЋР С“Р В РЎвЂќР В РЎвЂР В РІвЂћвЂ“ Р В Р’В·Р В Р’В°Р РЋРІР‚В¦Р В Р вЂ Р В Р’В°Р РЋРІР‚С™ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В° Р РЋР С“ Р РЋРЎвЂњР РЋРІР‚РЋР В Р’ВµР РЋРІР‚С™Р В РЎвЂўР В РЎВ Р В Р’В·Р В Р’В°Р В РўвЂР В Р’ВµР РЋР вЂљР В Р’В¶Р В РЎвЂќР В РЎвЂ Р В РЎвЂ Р В Р’В·Р РЋРЎвЂњР В РЎВР В Р’В°
   */
  performCapture(windowId, tabId, url, resolve, reject) {
    // Р В Р’В¤Р В РЎвЂўР В РЎвЂќР РЋРЎвЂњР РЋР С“Р В РЎвЂР РЋР вЂљР РЋРЎвЂњР В Р’ВµР В РЎВ Р В РЎвЂўР В РЎвЂќР В Р вЂ¦Р В РЎвЂў Р В РЎвЂ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР РЋРЎвЂњ Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂ“Р В Р’В°Р РЋР вЂљР В Р’В°Р В Р вЂ¦Р РЋРІР‚С™Р В РЎвЂР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’В°Р В Р вЂ¦Р В Р вЂ¦Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў captureVisibleTab
    chrome.windows.update(windowId, { focused: true }, () => {
      chrome.tabs.update(tabId, { active: true }, () => {
        // Р В РЎСџР РЋР вЂљР В РЎвЂР В РЎВР В Р’ВµР В Р вЂ¦Р РЋР РЏР В Р’ВµР В РЎВ Р В Р’В·Р В Р’В°Р В РўвЂР В Р’ВµР РЋР вЂљР В Р’В¶Р В РЎвЂќР РЋРЎвЂњ Р В РЎвЂ”Р В Р’ВµР РЋР вЂљР В Р’ВµР В РўвЂ Р В Р’В·Р В Р’В°Р РЋРІР‚В¦Р В Р вЂ Р В Р’В°Р РЋРІР‚С™Р В РЎвЂўР В РЎВ (Р В Р’ВµР РЋР С“Р В Р’В»Р В РЎвЂ Р В Р вЂ¦Р В Р’В°Р РЋР С“Р РЋРІР‚С™Р РЋР вЂљР В РЎвЂўР В Р’ВµР В Р вЂ¦Р В Р’В°)
        const delay = this.settings.get('delayCreatingScreenshot') || 500;
        const zoomFactor = this.settings.get('screenshotZoomFactor') || 1;
        
        const applyCapture = () => {
          chrome.tabs.captureVisibleTab(windowId, { format: 'jpeg', quality: 72 }, (dataUrl) => {
            const restore = () => {
              if (zoomFactor !== 1) {
                chrome.tabs.setZoom(tabId, 1, () => {});
              }
            };
            
            if (chrome.runtime.lastError) {
              const errorMsg = chrome.runtime.lastError.message;
              restore();
              reject(new Error('Failed to capture screenshot: ' + errorMsg));
              return;
            }
            
            if (!dataUrl) {
              restore();
              reject(new Error('No screenshot data received'));
              return;
            }
            
            // Р В Р Р‹Р В РЎвЂўР РЋРІР‚В¦Р РЋР вЂљР В Р’В°Р В Р вЂ¦Р РЋР РЏР В Р’ВµР В РЎВ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™
            this.saveScreenshot(url, dataUrl)
              .then(() => {
                restore();
                resolve(dataUrl);
              })
              .catch(error => {
                restore();
                reject(error);
              });
          });
        };

        if (zoomFactor && zoomFactor !== 1) {
          chrome.tabs.setZoom(tabId, zoomFactor, () => {
            setTimeout(applyCapture, Math.max(delay, 150));
          });
        } else {
          setTimeout(applyCapture, delay);
        }
      });
    });
  }

  async captureTabScreenshot(tabId) {
    return new Promise((resolve, reject) => {
      chrome.tabs.get(tabId, (tab) => {
        if (chrome.runtime.lastError || !tab) {
          reject(new Error('Failed to get tab for capture'));
          return;
        }
        // Р В Р’В¤Р В РЎвЂўР В РЎвЂќР РЋРЎвЂњР РЋР С“Р В РЎвЂР РЋР вЂљР РЋРЎвЂњР В Р’ВµР В РЎВ Р В РЎвЂўР В РЎвЂќР В Р вЂ¦Р В РЎвЂў Р В РЎвЂ Р В Р вЂ Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР РЋРЎвЂњ Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂ“Р В Р’В°Р РЋР вЂљР В Р’В°Р В Р вЂ¦Р РЋРІР‚С™Р В РЎвЂР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’В°Р В Р вЂ¦Р В Р вЂ¦Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў captureVisibleTab
        chrome.windows.update(tab.windowId, { focused: true }, () => {
          chrome.tabs.update(tab.id, { active: true }, () => {
            const zoomFactor = this.settings.get('screenshotZoomFactor') || 1;
            const applyCapture = () => {
              chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 72 }, (dataUrl) => {
                const restore = () => chrome.tabs.setZoom(tab.id, 1, () => {});
                if (chrome.runtime.lastError) {
                  const errorMsg = chrome.runtime.lastError.message;
                  restore();
                  reject(new Error('Failed to capture screenshot: ' + errorMsg));
                  return;
                }
                if (!dataUrl) {
                  restore();
                  reject(new Error('No screenshot data received'));
                  return;
                }
                restore();
                resolve(dataUrl);
              });
            };
            if (zoomFactor && zoomFactor !== 1) {
              chrome.tabs.setZoom(tab.id, zoomFactor, () => setTimeout(applyCapture, 150));
            } else {
              applyCapture();
            }
          });
        });
      });
    });
  }


  async saveScreenshot(url, dataUrl) {
    if (!this.isValidScreenshot(dataUrl)) throw new Error('Invalid screenshot data');
    let optimizedDataUrl = dataUrl;
    try {
      if (typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function') {
        const sourceBlob = await (await fetch(dataUrl)).blob();
        const bitmap = await createImageBitmap(sourceBlob);
        const scale = Math.min(1, 1280 / bitmap.width, 800 / bitmap.height);
        const width = Math.max(1, Math.round(bitmap.width * scale));
        const height = Math.max(1, Math.round(bitmap.height * scale));
        const canvas = new OffscreenCanvas(width, height);
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('OffscreenCanvas 2D context unavailable');
        context.drawImage(bitmap, 0, 0, width, height);
        bitmap.close();
        const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.72 });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binary = '';
        for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + 32768, bytes.length)));
        optimizedDataUrl = `data:image/jpeg;base64,${btoa(binary)}`;
      }
    } catch (error) {
      console.warn('Screenshot compression failed; saving original:', error);
    }
    const exactKey = screenshotStorageKey(url);
    const normalizedKey = screenshotStorageKey(normalizeScreenshotUrl(url));
    const values = { [exactKey]: optimizedDataUrl };
    if (normalizedKey !== exactKey) values[normalizedKey] = optimizedDataUrl;
    await chrome.storage.local.set(values);
  }

  /**
   * Р В РЎСџР В РЎвЂўР В Р’В»Р РЋРЎвЂњР РЋРІР‚РЋР В Р’В°Р В Р’ВµР РЋРІР‚С™ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™ Р РЋРІР‚РЋР В Р’ВµР РЋР вЂљР В Р’ВµР В Р’В· Р В Р вЂ Р В Р вЂ¦Р В Р’ВµР РЋРІвЂљВ¬Р В Р вЂ¦Р В РЎвЂР В Р’Вµ API Р РЋР С“Р В Р’ВµР РЋР вЂљР В Р вЂ Р В РЎвЂР РЋР С“Р РЋРІР‚в„–
   * Р В Р’ВР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР РЋРІР‚С™ WordPress mshots (Р В Р’В±Р В Р’ВµР РЋР С“Р В РЎвЂ”Р В Р’В»Р В Р’В°Р РЋРІР‚С™Р В Р вЂ¦Р В РЎвЂў) Р В РЎвЂ screenshotmachine (Р РЋРІР‚С™Р РЋР вЂљР В Р’ВµР В Р’В±Р РЋРЎвЂњР В Р’ВµР РЋРІР‚С™ Р В РЎвЂќР В Р’В»Р РЋР вЂ№Р РЋРІР‚РЋ) Р В РЎвЂќР В Р’В°Р В РЎвЂќ fallback
   * @param {string} url - URL Р РЋР С“Р В Р’В°Р В РІвЂћвЂ“Р РЋРІР‚С™Р В Р’В° Р В РўвЂР В Р’В»Р РЋР РЏ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В°
   * @param {number} width - Р В Р РѓР В РЎвЂР РЋР вЂљР В РЎвЂР В Р вЂ¦Р В Р’В° Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В° (Р В РЎвЂ”Р В РЎвЂў Р РЋРЎвЂњР В РЎВР В РЎвЂўР В Р’В»Р РЋРІР‚РЋР В Р’В°Р В Р вЂ¦Р В РЎвЂР РЋР вЂ№ 320)
   * @param {number} height - Р В РІР‚в„ўР РЋРІР‚в„–Р РЋР С“Р В РЎвЂўР РЋРІР‚С™Р В Р’В° Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В° (Р В РЎвЂ”Р В РЎвЂў Р РЋРЎвЂњР В РЎВР В РЎвЂўР В Р’В»Р РЋРІР‚РЋР В Р’В°Р В Р вЂ¦Р В РЎвЂР РЋР вЂ№ 240)
   * @returns {Promise<string>} Data URL Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В Р’В°
   */
  async fetchScreenshotFromAPI() {
    // External screenshot services are disabled: sending complete bookmark URLs to third parties is not necessary.
    throw new Error('Remote screenshot providers are disabled for privacy. Using local capture instead.');
  }

  /**
   * Р В РЎв„ўР В РЎвЂўР В Р вЂ¦Р В Р вЂ Р В Р’ВµР РЋР вЂљР РЋРІР‚С™Р В РЎвЂР РЋР вЂљР РЋРЎвЂњР В Р’ВµР РЋРІР‚С™ Blob Р В Р вЂ  Data URL
   * @param {Blob} blob - Blob Р В РЎвЂўР В Р’В±Р РЋР вЂ°Р В Р’ВµР В РЎвЂќР РЋРІР‚С™
   * @returns {Promise<string>} Data URL
   */
  blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР РЋРІР‚С™, Р РЋРІР‚РЋР РЋРІР‚С™Р В РЎвЂў Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™ Р В Р вЂ Р В Р’В°Р В Р’В»Р В РЎвЂР В РўвЂР В Р’ВµР В Р вЂ¦ Р В РЎвЂ Р В Р вЂ¦Р В Р’Вµ Р РЋР РЏР В Р вЂ Р В Р’В»Р РЋР РЏР В Р’ВµР РЋРІР‚С™Р РЋР С“Р РЋР РЏ Р РЋРІР‚РЋР В Р’ВµР РЋР вЂљР В Р вЂ¦Р РЋРІР‚в„–Р В РЎВ Р В РЎвЂќР В Р вЂ Р В Р’В°Р В РўвЂР РЋР вЂљР В Р’В°Р РЋРІР‚С™Р В РЎвЂўР В РЎВ Р В РЎвЂР В Р’В»Р В РЎвЂ Р В РЎвЂўР РЋРІвЂљВ¬Р В РЎвЂР В Р’В±Р В РЎвЂќР В РЎвЂўР В РІвЂћвЂ“
   * @param {string} dataUrl - Data URL Р В РЎвЂР В Р’В·Р В РЎвЂўР В Р’В±Р РЋР вЂљР В Р’В°Р В Р’В¶Р В Р’ВµР В Р вЂ¦Р В РЎвЂР РЋР РЏ
   * @returns {boolean} true Р В Р’ВµР РЋР С“Р В Р’В»Р В РЎвЂ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™ Р В Р вЂ Р В Р’В°Р В Р’В»Р В РЎвЂР В РўвЂР В Р’ВµР В Р вЂ¦
   */
  isValidScreenshot(dataUrl) {
    try {
      // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ Р В Р’В±Р В Р’В°Р В Р’В·Р В РЎвЂўР В Р вЂ Р РЋРІР‚в„–Р В Р’Вµ Р В РЎвЂ”Р РЋР вЂљР В РЎвЂР В Р’В·Р В Р вЂ¦Р В Р’В°Р В РЎвЂќР В РЎвЂ Р В Р вЂ Р В Р’В°Р В Р’В»Р В РЎвЂР В РўвЂР В Р вЂ¦Р В РЎвЂўР РЋР С“Р РЋРІР‚С™Р В РЎвЂ
      if (!dataUrl || !dataUrl.startsWith('data:image/')) {
        return false;
      }
      
      // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ Р В РЎВР В РЎвЂР В Р вЂ¦Р В РЎвЂР В РЎВР В Р’В°Р В Р’В»Р РЋР Р‰Р В Р вЂ¦Р РЋРІР‚в„–Р В РІвЂћвЂ“ Р РЋР вЂљР В Р’В°Р В Р’В·Р В РЎВР В Р’ВµР РЋР вЂљ (data URL Р В РўвЂР В РЎвЂўР В Р’В»Р В Р’В¶Р В Р’ВµР В Р вЂ¦ Р В Р’В±Р РЋРІР‚в„–Р РЋРІР‚С™Р РЋР Р‰ Р В РўвЂР В РЎвЂўР РЋР С“Р РЋРІР‚С™Р В Р’В°Р РЋРІР‚С™Р В РЎвЂўР РЋРІР‚РЋР В Р вЂ¦Р В РЎвЂў Р В Р’В±Р В РЎвЂўР В Р’В»Р РЋР Р‰Р РЋРІвЂљВ¬Р В РЎвЂР В РЎВ)
      // Р В Р’В§Р В Р’ВµР РЋР вЂљР В Р вЂ¦Р РЋРІР‚в„–Р В Р’Вµ Р В РЎвЂќР В Р вЂ Р В Р’В°Р В РўвЂР РЋР вЂљР В Р’В°Р РЋРІР‚С™Р РЋРІР‚в„– Р В РЎвЂР В Р’В»Р В РЎвЂ Р В РЎвЂўР РЋРІвЂљВ¬Р В РЎвЂР В Р’В±Р В РЎвЂќР В РЎвЂ Р В РЎвЂўР В Р’В±Р РЋРІР‚в„–Р РЋРІР‚РЋР В Р вЂ¦Р В РЎвЂў Р В РЎвЂўР РЋРІР‚РЋР В Р’ВµР В Р вЂ¦Р РЋР Р‰ Р В РЎВР В Р’В°Р В Р’В»Р В Р’ВµР В Р вЂ¦Р РЋР Р‰Р В РЎвЂќР В РЎвЂР В Р’Вµ
      if (dataUrl.length < 1000) {
        console.log('Screenshot too small, likely invalid');
        return false;
      }
      
      // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ Р В Р вЂ¦Р В Р’В° Р РЋРІР‚С™Р В РЎвЂР В РЎвЂ”Р В РЎвЂР РЋРІР‚РЋР В Р вЂ¦Р РЋРІР‚в„–Р В Р’Вµ Р В РЎвЂ”Р РЋР вЂљР В РЎвЂР В Р’В·Р В Р вЂ¦Р В Р’В°Р В РЎвЂќР В РЎвЂ Р В РЎвЂўР РЋРІвЂљВ¬Р В РЎвЂР В Р’В±Р В РЎвЂўР В РЎвЂќ API
      // Р В РЎСљР В Р’ВµР В РЎвЂќР В РЎвЂўР РЋРІР‚С™Р В РЎвЂўР РЋР вЂљР РЋРІР‚в„–Р В Р’Вµ API Р В Р вЂ Р В РЎвЂўР В Р’В·Р В Р вЂ Р РЋР вЂљР В Р’В°Р РЋРІР‚В°Р В Р’В°Р РЋР вЂ№Р РЋРІР‚С™ HTML Р РЋР С“Р РЋРІР‚С™Р РЋР вЂљР В Р’В°Р В Р вЂ¦Р В РЎвЂР РЋРІР‚В Р РЋРІР‚в„– Р РЋР С“ Р В РЎвЂўР РЋРІвЂљВ¬Р В РЎвЂР В Р’В±Р В РЎвЂќР В Р’В°Р В РЎВР В РЎвЂ Р В Р вЂ Р В РЎВР В Р’ВµР РЋР С“Р РЋРІР‚С™Р В РЎвЂў Р В РЎвЂР В Р’В·Р В РЎвЂўР В Р’В±Р РЋР вЂљР В Р’В°Р В Р’В¶Р В Р’ВµР В Р вЂ¦Р В РЎвЂР В РІвЂћвЂ“
      if (dataUrl.includes('<html') || dataUrl.includes('<!DOCTYPE') || dataUrl.includes('error')) {
        console.log('Screenshot contains HTML/error, likely invalid');
        return false;
      }
      
      return true;
    } catch (error) {
      console.error('Error validating screenshot:', error);
      return false;
    }
  }

  /**
   * Р В РЎСџР В РЎвЂўР В Р’В»Р РЋРЎвЂњР РЋРІР‚РЋР В Р’В°Р В Р’ВµР РЋРІР‚С™ URL favicon Р В Р вЂ Р РЋРІР‚в„–Р РЋР С“Р В РЎвЂўР В РЎвЂќР В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р В РЎвЂќР В Р’В°Р РЋРІР‚РЋР В Р’ВµР РЋР С“Р РЋРІР‚С™Р В Р вЂ Р В Р’В° Р В РўвЂР В Р’В»Р РЋР РЏ Р РЋР С“Р В Р’В°Р В РІвЂћвЂ“Р РЋРІР‚С™Р В Р’В° Р РЋР С“ Р В РЎвЂР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р В РЎвЂўР В Р вЂ Р В Р’В°Р В Р вЂ¦Р В РЎвЂР В Р’ВµР В РЎВ Р РЋР вЂљР В Р’В°Р В Р’В·Р В Р’В»Р В РЎвЂР РЋРІР‚РЋР В Р вЂ¦Р РЋРІР‚в„–Р РЋРІР‚В¦ Р РЋР С“Р В Р’ВµР РЋР вЂљР В Р вЂ Р В РЎвЂР РЋР С“Р В РЎвЂўР В Р вЂ 
   * @param {string} url - URL Р РЋР С“Р В Р’В°Р В РІвЂћвЂ“Р РЋРІР‚С™Р В Р’В°
   * @param {number} size - Р В Р’В Р В Р’В°Р В Р’В·Р В РЎВР В Р’ВµР РЋР вЂљ Р В РЎвЂР В РЎвЂќР В РЎвЂўР В Р вЂ¦Р В РЎвЂќР В РЎвЂ (Р В РЎВР В РЎвЂР В Р вЂ¦Р В РЎвЂР В РЎВР РЋРЎвЂњР В РЎВ 128 Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂќР В Р’В°Р РЋРІР‚РЋР В Р’ВµР РЋР С“Р РЋРІР‚С™Р В Р вЂ Р В Р’В°, Р В РЎВР В Р’В°Р В РЎвЂќР РЋР С“Р В РЎвЂР В РЎВР РЋРЎвЂњР В РЎВ 256)
   * @returns {Promise<string>} URL Р В РЎвЂР В РЎвЂќР В РЎвЂўР В Р вЂ¦Р В РЎвЂќР В РЎвЂ
   */
  async getFaviconUrl(url, size = 128) {
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) return 'images/icon16.png';
      const cacheKey = `favicon_${encodeURIComponent(parsed.href)}_${size}`;
      const cached = await chrome.storage.local.get(cacheKey);
      if (cached && cached[cacheKey]) return cached[cacheKey];
      const faviconUrl = new URL(chrome.runtime.getURL('/_favicon/'));
      faviconUrl.searchParams.set('pageUrl', parsed.href);
      faviconUrl.searchParams.set('size', String(size));
      const result = faviconUrl.toString();
      await chrome.storage.local.set({ [cacheKey]: result });
      return result;
    } catch (error) {
      return 'images/icon16.png';
    }
  }

  async getPreviewImage(url) {
    try {
      // Р В РЎв„ўР РЋР РЉР РЋРІвЂљВ¬-Р В РЎвЂќР В Р’В»Р РЋР вЂ№Р РЋРІР‚РЋ Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂ”Р РЋР вЂљР В Р’ВµР В Р вЂ Р РЋР Р‰Р РЋР вЂ№
      const cacheKey = `preview_${encodeURIComponent(url)}`;
      const cached = await chrome.storage.local.get(cacheKey);
      if (cached && cached[cacheKey]) {
        return cached[cacheKey];
      }

      const ogCandidates = [
        'meta[property="og:image"]',
        'meta[name="og:image"]',
        'meta[property="twitter:image"]',
        'meta[name="twitter:image"]',
        'link[rel="image_src"]'
      ];

      // Р В Р’ВР В Р вЂ¦Р В Р’В¶Р В Р’ВµР В РЎвЂќР РЋРІР‚С™Р В РЎвЂР РЋР вЂљР РЋРЎвЂњР В Р’ВµР В РЎВ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В РЎвЂ”Р РЋРІР‚С™ Р В РўвЂР В Р’В»Р РЋР РЏ Р В РЎвЂР В Р’В·Р В Р вЂ Р В Р’В»Р В Р’ВµР РЋРІР‚РЋР В Р’ВµР В Р вЂ¦Р В РЎвЂР РЋР РЏ Р В РЎвЂ”Р РЋР вЂљР В Р’ВµР В Р вЂ Р РЋР Р‰Р РЋР вЂ№ (Р РЋРІР‚С™Р РЋР вЂљР В Р’ВµР В Р’В±Р РЋРЎвЂњР В Р’ВµР РЋРІР‚С™ activeTab Р В Р вЂ Р В РЎвЂў Р В Р вЂ Р РЋР вЂљР В Р’ВµР В РЎВР РЋР РЏ Р В РЎвЂќР В Р’В»Р В РЎвЂР В РЎвЂќР В Р’В°)
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) return null;

      const [{ result: metaImage } = {}] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (selectors) => {
          try {
            for (const sel of selectors) {
              const el = document.querySelector(sel);
              if (el) {
                const content = el.getAttribute('content') || el.getAttribute('href');
                if (content) return new URL(content, location.href).toString();
              }
            }
            // Fallback: Р В РЎвЂ”Р В Р’ВµР РЋР вЂљР В Р вЂ Р РЋРІР‚в„–Р В РІвЂћвЂ“ Р В РЎвЂќР РЋР вЂљР РЋРЎвЂњР В РЎвЂ”Р В Р вЂ¦Р РЋРІР‚в„–Р В РІвЂћвЂ“ <img>
            const bigImg = Array.from(document.images).sort((a, b) => (b.naturalWidth * b.naturalHeight) - (a.naturalWidth * a.naturalHeight))[0];
            return bigImg ? new URL(bigImg.src, location.href).toString() : null;
          } catch (_) { return null; }
        },
        args: [ogCandidates]
      }).catch(() => [{}]);

      const finalPreview = metaImage || null;
      if (finalPreview) {
        await chrome.storage.local.set({ [cacheKey]: finalPreview });
      }
      return finalPreview;
    } catch (error) {
      return null;
    }
  }
  
  /**
   * Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР РЋРІР‚С™, Р В РЎвЂ”Р РЋР вЂљР В РЎвЂР В Р вЂ¦Р В Р’В°Р В РўвЂР В Р’В»Р В Р’ВµР В Р’В¶Р В РЎвЂР РЋРІР‚С™ Р В Р’В»Р В РЎвЂ Р В Р’В·Р В Р’В°Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В Р’В° Р В РЎвЂ”Р В Р’В°Р В РЎвЂ”Р В РЎвЂќР В Р’Вµ Fast Dial Р В РЎвЂР В Р’В»Р В РЎвЂ Р В Р’ВµР РЋРІР‚В Р В РЎвЂ”Р В РЎвЂўР В РўвЂР В РЎвЂ”Р В Р’В°Р В РЎвЂ”Р В РЎвЂќР В Р’В°Р В РЎВ
   */
  async isBookmarkInFastDialFolder(parentId) {
    if (!this.rootFolderId || !parentId) return false;
    
    // Р В РІР‚СћР РЋР С“Р В Р’В»Р В РЎвЂ Р РЋР РЉР РЋРІР‚С™Р В РЎвЂў Р В РЎвЂќР В РЎвЂўР РЋР вЂљР В Р вЂ¦Р В Р’ВµР В Р вЂ Р В Р’В°Р РЋР РЏ Р В РЎвЂ”Р В Р’В°Р В РЎвЂ”Р В РЎвЂќР В Р’В° Fast Dial
    if (parentId === this.rootFolderId) return true;
    
    // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ Р РЋР вЂљР В Р’ВµР В РЎвЂќР РЋРЎвЂњР РЋР вЂљР РЋР С“Р В РЎвЂР В Р вЂ Р В Р вЂ¦Р В РЎвЂў Р В Р вЂ Р РЋР С“Р В Р’Вµ Р РЋР вЂљР В РЎвЂўР В РўвЂР В РЎвЂР РЋРІР‚С™Р В Р’ВµР В Р’В»Р РЋР Р‰Р РЋР С“Р В РЎвЂќР В РЎвЂР В Р’Вµ Р В РЎвЂ”Р В Р’В°Р В РЎвЂ”Р В РЎвЂќР В РЎвЂ
    try {
      let currentId = parentId;
      const maxDepth = 20; // Р В РІР‚вЂќР В Р’В°Р РЋРІР‚В°Р В РЎвЂР РЋРІР‚С™Р В Р’В° Р В РЎвЂўР РЋРІР‚С™ Р В Р’В±Р В Р’ВµР РЋР С“Р В РЎвЂќР В РЎвЂўР В Р вЂ¦Р В Р’ВµР РЋРІР‚РЋР В Р вЂ¦Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р РЋРІР‚В Р В РЎвЂР В РЎвЂќР В Р’В»Р В Р’В°
      let depth = 0;
      
      while (currentId && depth < maxDepth) {
        const nodes = await chrome.bookmarks.get(currentId);
        if (!nodes || nodes.length === 0) break;
        
        const node = nodes[0];
        if (node.parentId === this.rootFolderId || node.id === this.rootFolderId) {
          return true;
        }
        
        currentId = node.parentId;
        depth++;
      }
    } catch (error) {
      console.error('Error checking bookmark parent:', error);
    }
    
    return false;
  }

  isValidUrl(url) {
    if (!url) return false;
    
    try {
      const urlObj = new URL(url);
      
      // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ Р В РЎвЂ”Р РЋР вЂљР В РЎвЂўР РЋРІР‚С™Р В РЎвЂўР В РЎвЂќР В РЎвЂўР В Р’В»Р РЋРІР‚в„–
      const invalidProtocols = [
        'chrome://',
        'chrome-extension://',
        'moz-extension://',
        'about:',
        'file://',
        'data:',
        'javascript:',
        'blob:'
      ];
      
      if (invalidProtocols.some(protocol => url.startsWith(protocol))) {
        return false;
      }
      
      // Р В РЎСџР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’ВµР РЋР вЂљР РЋР РЏР В Р’ВµР В РЎВ Р В Р’В·Р В Р’В°Р РЋРІР‚В°Р В РЎвЂР РЋРІР‚В°Р В Р’ВµР В Р вЂ¦Р В Р вЂ¦Р РЋРІР‚в„–Р В Р’Вµ Р В РўвЂР В РЎвЂўР В РЎВР В Р’ВµР В Р вЂ¦Р РЋРІР‚в„–
      const protectedDomains = [
        // 'chrome.google.com', // Р В РІР‚в„ўР РЋР вЂљР В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р В Р вЂ¦Р В РЎвЂў Р В РЎвЂўР РЋРІР‚С™Р В РЎвЂќР В Р’В»Р РЋР вЂ№Р РЋРІР‚РЋР В Р’ВµР В Р вЂ¦Р В РЎвЂў Р В РўвЂР В Р’В»Р РЋР РЏ Р РЋРІР‚С™Р В Р’ВµР РЋР С“Р РЋРІР‚С™Р В РЎвЂР РЋР вЂљР В РЎвЂўР В Р вЂ Р В Р’В°Р В Р вЂ¦Р В РЎвЂР РЋР РЏ
        'chrome-extension://',
        'moz-extension://',
        'edge://'
      ];
      
      for (const domain of protectedDomains) {
        if (url.includes(domain)) {
          return false;
        }
      }
      
      return true;
    } catch (error) {
      return false;
    }
  }
  
  async handleMessage(request, sender, sendResponse) {
    try {
      if (this.ready) await this.ready;
      switch (request.action) {
        case 'ping':
          sendResponse({ success: true, message: 'Service Worker is active' });
          break;
          
        case 'getBookmarks':
          const bookmarks = await this.getBookmarks(request.folderId);
          sendResponse({ success: true, data: bookmarks });
          break;

        case 'getRootFolderId':
          sendResponse({ success: true, rootFolderId: this.rootFolderId });
          break;

        case 'getParentFolder':
          try {
            const parentFolder = await this.getParentFolder(request.folderId);
            sendResponse({ success: true, parentId: parentFolder });
          } catch (error) {
            console.error('Failed to get parent folder:', error);
            sendResponse({ success: false, error: error.message });
          }
          break;
          
        case 'saveBookmark':
          try {
            await this.saveBookmark(request.url, request.title, request.parentId);
            sendResponse({ success: true });
          } catch (error) {
            console.error('Failed to save bookmark:', error);
            sendResponse({ success: false, error: error.message });
          }
          break;

        case 'createFolder':
          try {
            await this.createFolder(request.title, request.parentId);
            sendResponse({ success: true });
          } catch (error) {
            console.error('Failed to create folder:', error);
            sendResponse({ success: false, error: error.message });
          }
          break;
          
        case 'createScreenshot':
          try {
            await this.createScreenshotForUrl(request.url, 0, true); // userInitiated = true
            sendResponse({ success: true });
          } catch (error) {
            console.error('Failed to create screenshot:', error);
            sendResponse({ success: false, error: error.message });
          }
          break;

        case 'updateSettings':
          try {
            await this.updateSettings(request.settings);
            sendResponse({ success: true });
          } catch (error) {
            console.error('Failed to update settings:', error);
            sendResponse({ success: false, error: error.message });
          }
          break;

        case 'clearScreenshotCache':
          try {
            await this.clearScreenshotCache();
            sendResponse({ success: true });
          } catch (error) {
            console.error('Failed to clear screenshot cache:', error);
            sendResponse({ success: false, error: error.message });
          }
          break;
          
        case 'createAllScreenshots':
          try {
            // Р В РІР‚вЂќР В Р’В°Р В РЎвЂ”Р РЋРЎвЂњР РЋР С“Р В РЎвЂќР В Р’В°Р В Р’ВµР В РЎВ Р РЋР С“Р В РЎвЂўР В Р’В·Р В РўвЂР В Р’В°Р В Р вЂ¦Р В РЎвЂР В Р’Вµ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В РЎвЂўР В Р вЂ  Р В Р’В°Р РЋР С“Р В РЎвЂР В Р вЂ¦Р РЋРІР‚В¦Р РЋР вЂљР В РЎвЂўР В Р вЂ¦Р В Р вЂ¦Р В РЎвЂў
            this.handleExtensionClick()
              .then(result => {
                console.log('Screenshot creation completed:', result);
                // Р В РЎвЂєР РЋРІР‚С™Р В РЎвЂ”Р РЋР вЂљР В Р’В°Р В Р вЂ Р В Р’В»Р РЋР РЏР В Р’ВµР В РЎВ Р В РЎвЂўР РЋРІР‚С™Р В Р вЂ Р В Р’ВµР РЋРІР‚С™, Р В Р’ВµР РЋР С“Р В Р’В»Р В РЎвЂ Р РЋР С“Р В РЎвЂўР В Р’ВµР В РўвЂР В РЎвЂР В Р вЂ¦Р В Р’ВµР В Р вЂ¦Р В РЎвЂР В Р’Вµ Р В Р’ВµР РЋРІР‚В°Р В Р’Вµ Р В Р’В°Р В РЎвЂќР РЋРІР‚С™Р В РЎвЂР В Р вЂ Р В Р вЂ¦Р В РЎвЂў
                try {
                  sendResponse({ 
                    success: true, 
                    count: result?.count || 0,
                    total: result?.total || 0,
                    errors: result?.errors || 0
                  });
                } catch (e) {
                  // Р В Р Р‹Р В РЎвЂўР В Р’ВµР В РўвЂР В РЎвЂР В Р вЂ¦Р В Р’ВµР В Р вЂ¦Р В РЎвЂР В Р’Вµ Р РЋРЎвЂњР В Р’В¶Р В Р’Вµ Р В Р’В·Р В Р’В°Р В РЎвЂќР РЋР вЂљР РЋРІР‚в„–Р РЋРІР‚С™Р В РЎвЂў, Р РЋР РЉР РЋРІР‚С™Р В РЎвЂў Р В Р вЂ¦Р В РЎвЂўР РЋР вЂљР В РЎВР В Р’В°Р В Р’В»Р РЋР Р‰Р В Р вЂ¦Р В РЎвЂў Р В РўвЂР В Р’В»Р РЋР РЏ Р В РўвЂР В Р’В»Р В РЎвЂР РЋРІР‚С™Р В Р’ВµР В Р’В»Р РЋР Р‰Р В Р вЂ¦Р РЋРІР‚в„–Р РЋРІР‚В¦ Р В РЎвЂўР В РЎвЂ”Р В Р’ВµР РЋР вЂљР В Р’В°Р РЋРІР‚В Р В РЎвЂР В РІвЂћвЂ“
                  console.log('Response already sent or connection closed');
                }
              })
              .catch(error => {
                console.error('Failed to create all screenshots:', error);
                try {
                  sendResponse({ success: false, error: error.message });
                } catch (e) {
                  console.log('Response already sent or connection closed');
                }
              });
            
            // Р В РІР‚в„ўР В РЎвЂўР В Р’В·Р В Р вЂ Р РЋР вЂљР В Р’В°Р РЋРІР‚В°Р В Р’В°Р В Р’ВµР В РЎВ true Р В РўвЂР В Р’В»Р РЋР РЏ Р В Р’В°Р РЋР С“Р В РЎвЂР В Р вЂ¦Р РЋРІР‚В¦Р РЋР вЂљР В РЎвЂўР В Р вЂ¦Р В Р вЂ¦Р В РЎвЂўР В РЎвЂ“Р В РЎвЂў Р В РЎвЂўР РЋРІР‚С™Р В Р вЂ Р В Р’ВµР РЋРІР‚С™Р В Р’В°
            return true;
          } catch (error) {
            console.error('Failed to start screenshot creation:', error);
            sendResponse({ success: false, error: error.message });
          }
          break;
          
        case 'getSettings':
          const settings = Object.fromEntries(this.settings);
          sendResponse({ success: true, data: settings });
          break;

        case 'getPreviewImage':
          try {
            const previewUrl = await this.getPreviewImage(request.url);
            sendResponse({ success: true, preview: previewUrl || null });
          } catch (error) {
            console.error('Failed to get preview image:', error);
            sendResponse({ success: false, error: error.message });
          }
          break;

        case 'getFaviconUrl':
          try {
            const faviconUrl = await this.getFaviconUrl(request.url, request.size || 32);
            sendResponse({ success: true, faviconUrl: faviconUrl });
          } catch (error) {
            console.error('Failed to get favicon URL:', error);
            sendResponse({ success: false, error: error.message });
          }
          break;
        
        case 'diagnostics':
          try {
            const rootId = this.rootFolderId;
            const targetId = request.folderId || rootId;
            let rootCount = 0;
            let targetCount = 0;
            if (rootId) {
              const rootChildren = await chrome.bookmarks.getChildren(rootId);
              rootCount = rootChildren.length;
            }
            if (targetId) {
              const targetChildren = await chrome.bookmarks.getChildren(targetId);
              targetCount = targetChildren.length;
            }
            sendResponse({ success: true, rootFolderId: rootId, rootChildren: rootCount, targetFolderId: targetId, targetChildren: targetCount });
          } catch (error) {
            sendResponse({ success: false, error: error.message });
          }
          break;
          
        case 'setSettings':
          await this.updateSettings(request.settings);
          sendResponse({ success: true });
          break;
          
        case 'reloadTabs':
          this.reloadFastDialTabs();
          sendResponse({ success: true });
          break;
          
        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      sendResponse({ success: false, error: error.message });
    }
  }
  
  async getBookmarks(folderId = null) {
    const targetFolderId = folderId || this.rootFolderId;
    if (!targetFolderId) return [];
    
    try {
      const bookmarks = await chrome.bookmarks.getChildren(targetFolderId);
      return bookmarks; // Р В РІР‚в„ўР В РЎвЂўР В Р’В·Р В Р вЂ Р РЋР вЂљР В Р’В°Р РЋРІР‚В°Р В Р’В°Р В Р’ВµР В РЎВ Р В Р вЂ Р РЋР С“Р В Р’Вµ Р РЋР РЉР В Р’В»Р В Р’ВµР В РЎВР В Р’ВµР В Р вЂ¦Р РЋРІР‚С™Р РЋРІР‚в„– (Р В Р’В·Р В Р’В°Р В РЎвЂќР В Р’В»Р В Р’В°Р В РўвЂР В РЎвЂќР В РЎвЂ Р В РЎвЂ Р В РЎвЂ”Р В Р’В°Р В РЎвЂ”Р В РЎвЂќР В РЎвЂ)
    } catch (error) {
      console.error('Failed to get bookmarks:', error);
      return [];
    }
  }

  async getParentFolder(folderId) {
    return new Promise((resolve, reject) => {
      chrome.bookmarks.get(folderId, (result) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        
        if (result && result[0] && result[0].parentId) {
          resolve(result[0].parentId);
    } else {
          resolve(null);
        }
      });
    });
  }
  
  async updateSettings(newSettings) {
    const settingsToSave = {};
    
    for (const [key, value] of Object.entries(newSettings)) {
      this.settings.set(key, value);
      settingsToSave[key] = value;
    }
    
    await chrome.storage.local.set(settingsToSave);
    console.log('Settings updated:', settingsToSave);
  }

  async clearScreenshotCache() {
    try {
      // Р В РЎвЂєР РЋРІР‚РЋР В РЎвЂР РЋРІР‚В°Р В Р’В°Р В Р’ВµР В РЎВ Р В Р вЂ Р РЋР С“Р В Р’Вµ Р В РўвЂР В Р’В°Р В Р вЂ¦Р В Р вЂ¦Р РЋРІР‚в„–Р В Р’Вµ Р РЋР С“Р В РЎвЂќР РЋР вЂљР В РЎвЂР В Р вЂ¦Р РЋРІвЂљВ¬Р В РЎвЂўР РЋРІР‚С™Р В РЎвЂўР В Р вЂ  Р В РЎвЂР В Р’В· storage
      const keys = await chrome.storage.local.get(null);
      const screenshotKeys = Object.keys(keys).filter(key => 
        key.startsWith('screenshot_') || key.includes('thumbnail')
      );
      
      if (screenshotKeys.length > 0) {
        await chrome.storage.local.remove(screenshotKeys);
        console.log('Cleared screenshot cache:', screenshotKeys.length, 'items');
      }
      
      // Р В РЎС›Р В Р’В°Р В РЎвЂќР В Р’В¶Р В Р’Вµ Р В РЎвЂўР РЋРІР‚РЋР В РЎвЂР РЋРІР‚В°Р В Р’В°Р В Р’ВµР В РЎВ IndexedDB Р В Р’ВµР РЋР С“Р В Р’В»Р В РЎвЂ Р В РЎвЂР РЋР С“Р В РЎвЂ”Р В РЎвЂўР В Р’В»Р РЋР Р‰Р В Р’В·Р РЋРЎвЂњР В Р’ВµР РЋРІР‚С™Р РЋР С“Р РЋР РЏ
      // (Р В Р вЂ  Р В Р’В±Р РЋРЎвЂњР В РўвЂР РЋРЎвЂњР РЋРІР‚В°Р В Р’ВµР В РЎВ Р В РЎВР В РЎвЂўР В Р’В¶Р В Р вЂ¦Р В РЎвЂў Р В РўвЂР В РЎвЂўР В Р’В±Р В Р’В°Р В Р вЂ Р В РЎвЂР РЋРІР‚С™Р РЋР Р‰ Р В РЎвЂ”Р В РЎвЂўР В РўвЂР В РўвЂР В Р’ВµР РЋР вЂљР В Р’В¶Р В РЎвЂќР РЋРЎвЂњ IndexedDB)
      
    } catch (error) {
      console.error('Failed to clear screenshot cache:', error);
      throw error;
    }
  }
  
  reloadFastDialTabs() {
    chrome.tabs.query({
      url: ['chrome://newtab/*', 'chrome-extension://*/newtab.html*']
    }, (tabs) => {
      tabs.forEach(tab => {
        chrome.tabs.reload(tab.id);
      });
    });
  }
}

const fastDialService = new FastDialService();

chrome.runtime.onInstalled.addListener((details) => {
  console.log('FastDial Revanced extension installed/updated:', details.reason);
});

chrome.runtime.onStartup.addListener(() => {
  console.log('FastDial Revanced extension started');
});

