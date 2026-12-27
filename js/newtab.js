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


class FastDialNewTab {
  constructor() {
    this.bookmarks = [];
    this.currentContextBookmark = null;
    this.currentFolderId = this.getCurrentFolderId();
    this.showWelcomeForSession = false;
    this.folderStack = [];
    this.init();
  }
  
  async init() {
    console.log('FastDial Revanced New Tab initializing...');
    
    // РџРѕР»СѓС‡Р°РµРј РєРѕСЂРЅРµРІСѓСЋ РїР°РїРєСѓ РµСЃР»Рё РЅРµ СѓРєР°Р·Р°РЅР°
    const rootResponse = await this.sendMessageWithRetry({ action: 'getRootFolderId' });
    if (rootResponse && rootResponse.success) {
      this.rootFolderId = String(rootResponse.rootFolderId || '');
      if (!this.currentFolderId) this.currentFolderId = this.rootFolderId;
    }
    
    // Р—Р°РіСЂСѓР¶Р°РµРј Р·Р°РєР»Р°РґРєРё
    await this.loadBookmarks();
    
    // РРЅРёС†РёР°Р»РёР·РёСЂСѓРµРј UI
    await this.initUI();
    
    // РќР°СЃС‚СЂР°РёРІР°РµРј РѕР±СЂР°Р±РѕС‚С‡РёРєРё СЃРѕР±С‹С‚РёР№
    this.setupEventListeners();
    this.bindBackgroundUpdates();
    
    // Р—Р°РіСЂСѓР¶Р°РµРј РїРµСЂРµРІРѕРґС‹
    await this.loadI18n();
    await this.renderBookmarks();
    
    console.log('FastDial Revanced New Tab initialized');
  }
  
  async loadBookmarks() {
    try {
      // РџСЂРѕРІРµСЂСЏРµРј, С‡С‚Рѕ Service Worker Р°РєС‚РёРІРµРЅ
      if (!this.isServiceWorkerActive()) {
        console.log('Service Worker not active, retrying...');
        await this.waitForServiceWorker();
      }
      
      const response = await this.sendMessageWithRetry({ 
        action: 'getBookmarks',
        folderId: this.currentFolderId 
      });
      if (response && response.success) {
        this.bookmarks = response.data || [];
        await this.renderBookmarks();
      } else {
        console.error('Failed to get bookmarks response:', response);
        this.bookmarks = [];
        await this.renderBookmarks();
      }
    } catch (error) {
      console.error('Failed to load bookmarks:', error);
      this.bookmarks = [];
      await this.renderBookmarks();
    }
  }
  
  async initUI() {
    const welcomeMessage = document.getElementById('welcomeMessage');
    const bookmarksGrid = document.getElementById('bookmarksGrid');
    const isRootFolder = !this.currentFolderId ||
      String(this.currentFolderId) === String(this.rootFolderId || '');
    let showWelcome = isRootFolder && this.showWelcomeForSession && this.bookmarks.length === 0;

    if (isRootFolder && !this.showWelcomeForSession) {
      try {
        const state = await chrome.storage.local.get('fdWelcomeMessageShown');
        if (!state.fdWelcomeMessageShown) {
          this.showWelcomeForSession = this.bookmarks.length === 0;
          showWelcome = this.showWelcomeForSession;
          // Persist the first root-dashboard visit, but keep the message visible in this tab.
          await chrome.storage.local.set({ fdWelcomeMessageShown: true });
        }
      } catch (error) {
        console.warn('Unable to read first-run welcome state:', error);
        this.showWelcomeForSession = this.bookmarks.length === 0;
        showWelcome = this.showWelcomeForSession;
      }
    }

    welcomeMessage.style.display = showWelcome ? 'block' : 'none';
    bookmarksGrid.style.display = showWelcome ? 'none' : 'grid';
  }

  /**
   * РЎРѕР·РґР°РµС‚ СЃРєСЂРёРЅС€РѕС‚С‹ РґР»СЏ РІСЃРµС… Р·Р°РєР»Р°РґРѕРє, Сѓ РєРѕС‚РѕСЂС‹С… РёС… РЅРµС‚
   * РСЃРїРѕР»СЊР·СѓРµС‚ batch processing СЃ РѕРіСЂР°РЅРёС‡РµРЅРёРµРј РЅР° РєРѕР»РёС‡РµСЃС‚РІРѕ РѕРґРЅРѕРІСЂРµРјРµРЅРЅС‹С… Р·Р°РїСЂРѕСЃРѕРІ
   */
  async createMissingScreenshots() {
    try {
      const bookmarksWithoutScreenshots = [];
      
      // РџСЂРѕРІРµСЂСЏРµРј РІСЃРµ Р·Р°РєР»Р°РґРєРё
      for (const bookmark of this.bookmarks) {
        if (bookmark.url && !bookmark.url.includes('newtab.html?id=')) {
          const screenshotUrl = await this.getScreenshotUrl(bookmark.url);
          if (!screenshotUrl) {
            bookmarksWithoutScreenshots.push(bookmark.url);
          }
        }
      }
      
      // РЎРѕР·РґР°РµРј СЃРєСЂРёРЅС€РѕС‚С‹ РґР»СЏ Р·Р°РєР»Р°РґРѕРє Р±РµР· РЅРёС… (batch processing)
      if (bookmarksWithoutScreenshots.length > 0) {
        console.log(`Creating screenshots for ${bookmarksWithoutScreenshots.length} bookmarks without screenshots...`);
        
        // РћР±СЂР°Р±Р°С‚С‹РІР°РµРј РїРѕ 3 Р·Р°РєР»Р°РґРєРё РѕРґРЅРѕРІСЂРµРјРµРЅРЅРѕ, С‡С‚РѕР±С‹ РЅРµ РїРµСЂРµРіСЂСѓР¶Р°С‚СЊ API
        const batchSize = 3;
        const delayBetweenBatches = 2000; // 2 СЃРµРєСѓРЅРґС‹ РјРµР¶РґСѓ Р±Р°С‚С‡Р°РјРё
        const delayBetweenRequests = 1000; // 1 СЃРµРєСѓРЅРґР° РјРµР¶РґСѓ Р·Р°РїСЂРѕСЃР°РјРё РІ Р±Р°С‚С‡Рµ
        
        for (let i = 0; i < bookmarksWithoutScreenshots.length; i += batchSize) {
          const batch = bookmarksWithoutScreenshots.slice(i, i + batchSize);
          
          // РћР±СЂР°Р±Р°С‚С‹РІР°РµРј Р±Р°С‚С‡ РїР°СЂР°Р»Р»РµР»СЊРЅРѕ
          const batchPromises = batch.map(async (url, index) => {
            // Р—Р°РґРµСЂР¶РєР° РІРЅСѓС‚СЂРё Р±Р°С‚С‡Р°
            if (index > 0) {
              await new Promise(resolve => setTimeout(resolve, delayBetweenRequests));
            }
            
            try {
              await this.sendMessageWithRetry({ 
                action: 'createScreenshot', 
                url: url 
              }, 1); // РћРґРЅР° РїРѕРїС‹С‚РєР° РґР»СЏ С„РѕРЅРѕРІРѕРіРѕ СЃРѕР·РґР°РЅРёСЏ
              
              console.log(`вњ… Screenshot created for: ${url}`);
            } catch (error) {
              console.log(`вќЊ Failed to create screenshot for ${url}:`, error.message);
              // РџСЂРѕРґРѕР»Р¶Р°РµРј РґР»СЏ РѕСЃС‚Р°Р»СЊРЅС‹С… Р·Р°РєР»Р°РґРѕРє
            }
          });
          
          await Promise.all(batchPromises);
          
          // Р—Р°РґРµСЂР¶РєР° РјРµР¶РґСѓ Р±Р°С‚С‡Р°РјРё (РєСЂРѕРјРµ РїРѕСЃР»РµРґРЅРµРіРѕ)
          if (i + batchSize < bookmarksWithoutScreenshots.length) {
            await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
          }
          
          // РћР±РЅРѕРІР»СЏРµРј РѕС‚РѕР±СЂР°Р¶РµРЅРёРµ РїРѕСЃР»Рµ РєР°Р¶РґРѕРіРѕ Р±Р°С‚С‡Р°
          setTimeout(() => {
            this.renderBookmarks();
          }, 500);
        }
        
        console.log(`Finished creating screenshots for ${bookmarksWithoutScreenshots.length} bookmarks`);
      }
    } catch (error) {
      console.error('Failed to create missing screenshots:', error);
    }
  }

  async renderBookmarks() {
    const grid = document.getElementById('bookmarksGrid');
    const mainContent = document.querySelector('.main-content');
    grid.innerHTML = '';
    const layoutResponse = await this.sendMessageWithRetry({ action: 'getSettings' });
    const layoutSettings = layoutResponse?.data || {};
    const quantityX = Math.min(10, Math.max(3, Number(layoutSettings.quantityX) || 6));
    const columnWidth = Math.min(420, Math.max(120, Number(layoutSettings.columnWidth) || 220));
    const maxPageWidth = Math.min(100, Math.max(50, Number(layoutSettings.maxPageWidth) || 90));
    grid.style.setProperty('--quantity-x', String(quantityX));
    grid.style.setProperty('--column-width', `${columnWidth}px`);
    if (mainContent) {
      mainContent.style.width = `${maxPageWidth}%`;
      mainContent.style.maxWidth = 'none';
      mainContent.style.boxSizing = 'border-box';
    }
    
    // Р”РѕР±Р°РІР»СЏРµРј РєРЅРѕРїРєСѓ "РќР°Р·Р°Рґ" РµСЃР»Рё РјС‹ РІ РїРѕРґРїР°РїРєРµ (РїСЂРѕРІРµСЂСЏРµРј URL РїР°СЂР°РјРµС‚СЂ)
    const urlParams = new URLSearchParams(window.location.search);
    const currentId = urlParams.get('id');
    const folderBreadcrumb = await this.getFolderBreadcrumb(currentId);
    
    // Keep the navigation control idempotent when bookmarks are re-rendered.
    document.querySelectorAll('.back-button, .folder-breadcrumb').forEach(element => element.remove());
    if (folderBreadcrumb && mainContent) {
      const breadcrumb = document.createElement('div');
      breadcrumb.className = 'folder-breadcrumb';
      breadcrumb.setAttribute('aria-label', this.t('folderLocation'));
      breadcrumb.textContent = folderBreadcrumb;
      mainContent.insertBefore(breadcrumb, grid);
    }
    if (currentId) {
      const backButton = this.createBackButton();
      mainContent.insertBefore(backButton, grid);
    }
    // РЎРЅР°С‡Р°Р»Р° СЂРµРЅРґРµСЂРёРј РІСЃРµ Р·Р°РєР»Р°РґРєРё (СЃ РёРєРѕРЅРєР°РјРё, РµСЃР»Рё СЃРєСЂРёРЅС€РѕС‚РѕРІ РЅРµС‚)
    for (const bookmark of this.bookmarks) {
      const bookmarkElement = await this.createBookmarkElement(bookmark);
      grid.appendChild(bookmarkElement);
    }
    
    await this.initUI();
    
    // Screenshots are created only after an explicit user action.
    if (!this.storageChangeListenerAdded) {
      this.storageChangeListenerAdded = true;
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'local') return;
        const hasScreenshot = Object.keys(changes).some(key => key.startsWith('screenshot_'));
        const hasLayout = ['quantityX', 'maxPageWidth', 'columnWidth', 'thumbnailMode', 'thumbnailSize'].some(key => Object.prototype.hasOwnProperty.call(changes, key));
        if (hasScreenshot || hasLayout) {
          this.renderBookmarks().catch(error => console.error('Failed to refresh tiles after storage change:', error));
        }
      });
    }
  }
  
  escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char]);
  }

  async createBookmarkElement(bookmark) {
    const div = document.createElement('div');
    div.className = 'bookmark-item';
    div.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.showContextMenu(event, div);
    });
    div.dataset.bookmarkId = bookmark.id;
    div.dataset.index = bookmark.index || 0;
    
    // Р’РєР»СЋС‡Р°РµРј drag-and-drop РґР»СЏ Р·Р°РєР»Р°РґРѕРє Рё РїР°РїРѕРє
    div.draggable = true;
    
    // РћРїСЂРµРґРµР»СЏРµРј С‚РёРї СЌР»РµРјРµРЅС‚Р° (Р·Р°РєР»Р°РґРєР° РёР»Рё РїР°РїРєР°)
    // РЎРѕРІРјРµСЃС‚РёРјРѕСЃС‚СЊ: РІ РѕСЂРёРіРёРЅР°Р»Рµ РїР°РїРєРё РјРѕРіР»Рё Р±С‹С‚СЊ СЃСЃС‹Р»РєР°РјРё РІРёРґР° chrome-extension://.../newtab.html?id=123
    const isFolder = !bookmark.url || (bookmark.url && bookmark.url.includes('newtab.html?id='));
    if (isFolder) {
      div.classList.add('folder');
      div.dataset.isFolder = 'true';
    } else {
      div.dataset.isFolder = 'false';
    }
    
    // Р”Р»СЏ РїР°РїРѕРє С„РѕСЂРјРёСЂСѓРµРј URL РЅР°РІРёРіР°С†РёРё РІРёРґР° newtab.html?id=<id>
    const effectiveUrl = isFolder
      ? (bookmark.url && bookmark.url.includes('newtab.html?id=') ? bookmark.url : `newtab.html?id=${bookmark.id}`)
      : bookmark.url;
    div.dataset.url = effectiveUrl;

    const settingsResp = await this.sendMessageWithRetry({ action: 'getSettings' });
    const settings = settingsResp?.data || {};
    const mode = settings.thumbnailMode || 'auto';
    const thumbnailSize = settings.thumbnailSize || 256;
    
    // РСЃРїРѕР»СЊР·СѓРµРј Р±РѕР»СЊС€СѓСЋ РёРєРѕРЅРєСѓ РґР»СЏ fallback (128px РґР»СЏ Р»СѓС‡С€РµРіРѕ РєР°С‡РµСЃС‚РІР°)
    const favicon = isFolder ? 'images/folder.png' : this.getFaviconUrl(effectiveUrl, 128);
    let imageUrl = null;

    if (!isFolder) {
      // Р’СЃРµРіРґР° СЃРЅР°С‡Р°Р»Р° РїС‹С‚Р°РµРјСЃСЏ РїРѕР»СѓС‡РёС‚СЊ СЃРєСЂРёРЅС€РѕС‚
      imageUrl = await this.getScreenshotUrl(effectiveUrl);
      
      // РўРѕР»СЊРєРѕ РµСЃР»Рё СЃРєСЂРёРЅС€РѕС‚ РЅРµРґРѕСЃС‚СѓРїРµРЅ, РёСЃРїРѕР»СЊР·СѓРµРј РёРєРѕРЅРєРё РєР°Рє fallback
      // РЎРєСЂРёРЅС€РѕС‚С‹ Р±СѓРґСѓС‚ СЃРѕР·РґР°РЅС‹ Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё РІ С„РѕРЅРµ С‡РµСЂРµР· createMissingScreenshots()
      if (!imageUrl) {
        // Р’ СЂРµР¶РёРјРµ screenshot Рё auto: РёСЃРїРѕР»СЊР·СѓРµРј РёРєРѕРЅРєСѓ С‚РѕР»СЊРєРѕ РєР°Рє РІСЂРµРјРµРЅРЅС‹Р№ fallback
        // Р’ РґСЂСѓРіРёС… СЂРµР¶РёРјР°С… РёСЃРїРѕР»СЊР·СѓРµРј СЃРѕРѕС‚РІРµС‚СЃС‚РІСѓСЋС‰РёРµ РёСЃС‚РѕС‡РЅРёРєРё
        if (mode === 'preview') {
          imageUrl = await this.fetchPreviewImage(effectiveUrl);
        } else if (mode === 'logo') {
          imageUrl = this.getBestLogoUrl(effectiveUrl, settings.thumbnailSize || 256);
        } else if (mode === 'favicon') {
          // РСЃРїРѕР»СЊР·СѓРµРј Р±РѕР»СЊС€СѓСЋ РёРєРѕРЅРєСѓ РІС‹СЃРѕРєРѕРіРѕ РєР°С‡РµСЃС‚РІР° РґР»СЏ СЂРµР¶РёРјР° favicon
          imageUrl = await this.getSiteIconUrl(effectiveUrl, Math.max(thumbnailSize, 128));
        } else if (mode === 'initials') {
          imageUrl = null; // РќР°СЂРёСЃСѓРµРј РїРѕР·Р¶Рµ CSS/Canvas
        } else {
          // Р’ СЂРµР¶РёРјРµ screenshot Рё auto: РµСЃР»Рё СЃРєСЂРёРЅС€РѕС‚ РЅРµРґРѕСЃС‚СѓРїРµРЅ, РёСЃРїРѕР»СЊР·СѓРµРј РёРєРѕРЅРєСѓ РєР°Рє РІСЂРµРјРµРЅРЅС‹Р№ fallback
          // РџРѕСЃР»Рµ СЃРѕР·РґР°РЅРёСЏ СЃРєСЂРёРЅС€РѕС‚Р° С‡РµСЂРµР· РІРЅРµС€РЅРёР№ API РѕРЅ Р·Р°РјРµРЅРёС‚ РёРєРѕРЅРєСѓ
          imageUrl = await this.getSiteIconUrl(effectiveUrl, Math.max(thumbnailSize, 128));
        }
      }
    }
    
    div.innerHTML = `
      <div class="bookmark-screenshot">
        ${isFolder ? '' : imageUrl ? 
          `<img class="screenshot-img" src="${this.escapeHtml(imageUrl)}" alt="${this.escapeHtml(bookmark.title)}" data-fallback="${this.escapeHtml(favicon)}">
           <img class="bookmark-favicon fallback-img" src="${this.escapeHtml(favicon)}" alt="${this.escapeHtml(bookmark.title)}" style="display: none;">` :
          `<img class="bookmark-favicon" src="${this.escapeHtml(favicon)}" alt="${this.escapeHtml(bookmark.title)}">`
        }
        <div class="bookmark-loading" style="display: none;"></div>
      </div>
      <div class="bookmark-info">
        <div class="bookmark-title" title="${this.escapeHtml(bookmark.title)}">${this.escapeHtml(bookmark.title)}</div>
        <div class="bookmark-url" title="${this.escapeHtml(effectiveUrl)}">${this.escapeHtml(isFolder ? '' : this.formatUrl(effectiveUrl))}</div>
      </div>
    `;
    
    // Р”РѕР±Р°РІР»СЏРµРј РѕР±СЂР°Р±РѕС‚С‡РёРє РѕС€РёР±РѕРє РґР»СЏ СЃРєСЂРёРЅС€РѕС‚РѕРІ
    const screenshotImg = div.querySelector('.screenshot-img');
    if (screenshotImg) {
      screenshotImg.addEventListener('error', () => {
        screenshotImg.style.display = 'none';
        const fallbackImg = div.querySelector('.fallback-img');
        if (fallbackImg) {
          fallbackImg.style.display = 'flex';
        }
      });
    }
    
    return div;
  }

  async fetchPreviewImage(url) {
    try {
      const prev = await chrome.runtime.sendMessage({ action: 'getPreviewImage', url });
      return (prev && prev.success) ? prev.preview : null;
    } catch (_) { return null; }
  }

  getBestLogoUrl() {
    // Third-party logo providers are disabled to avoid disclosing bookmark domains.
    return null;
  }

  async getFolderBreadcrumb(folderId) {
    const rootId = String(this.rootFolderId || '');
    if (!folderId || !rootId || String(folderId) === rootId) return '';
    try {
      const folderNames = [];
      let currentId = String(folderId);
      const visited = new Set();
      while (currentId && currentId !== rootId && !visited.has(currentId) && folderNames.length < 32) {
        visited.add(currentId);
        const [folder] = await chrome.bookmarks.get(currentId);
        if (!folder || folder.url) return '';
        folderNames.push(folder.title || this.t('folder'));
        currentId = String(folder.parentId || '');
      }
      if (currentId !== rootId || folderNames.length === 0) return '';
      return [this.t('folderHome'), ...folderNames.reverse()].join(' ' + String.fromCharCode(8594) + ' ');
    } catch (error) {
      console.warn('Unable to build current folder breadcrumb:', error);
      return '';
    }
  }

  createBackButton() {
    const backButton = document.createElement('div');
    backButton.className = 'back-button';
    const lastTitle = (this.folderStack && this.folderStack.length > 0)
      ? this.folderStack[this.folderStack.length - 1].title
      : 'Main';
    backButton.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24">
        <path d="M20,11V13H8L13.5,18.5L12.08,19.92L4.16,12L12.08,4.08L13.5,5.5L8,11H20Z"/>
      </svg>
      <span>Back to ${this.escapeHtml(lastTitle)}</span>
    `;
    
    backButton.addEventListener('click', () => {
      this.goBack();
    });
    
    return backButton;
  }

  async enterFolder(folderId, folderTitle) {
    // РЎРѕС…СЂР°РЅСЏРµРј С‚РµРєСѓС‰СѓСЋ РїР°РїРєСѓ РІ СЃС‚РµРє
    this.folderStack.push({
      id: this.currentFolderId,
      title: folderTitle || 'Main'
    });
    
    // Р—Р°РіСЂСѓР¶Р°РµРј СЃРѕРґРµСЂР¶РёРјРѕРµ РїР°РїРєРё
    await this.loadBookmarks(folderId);
  }

  getCurrentFolderId() {
    // РџРѕР»СѓС‡Р°РµРј ID РїР°РїРєРё РёР· URL РїР°СЂР°РјРµС‚СЂР°, РєР°Рє РІ РѕСЂРёРіРёРЅР°Р»СЊРЅРѕРј СЂР°СЃС€РёСЂРµРЅРёРё
    const urlParams = new URLSearchParams(window.location.search);
    const folderId = urlParams.get('id');
    
    if (folderId) {
      return folderId;
    }
    
    // Р•СЃР»Рё РЅРµС‚ РїР°СЂР°РјРµС‚СЂР°, РїРѕР»СѓС‡Р°РµРј РєРѕСЂРЅРµРІСѓСЋ РїР°РїРєСѓ РёР· Service Worker
    return null; // Р‘СѓРґРµС‚ СѓСЃС‚Р°РЅРѕРІР»РµРЅР° РІ init()
  }

  async goBack() {
    const urlParams = new URLSearchParams(window.location.search);
    const currentId = urlParams.get('id');
    const rootId = String(this.rootFolderId || '');

    // Stop at the FastDial root instead of traversing Chrome bookmark ancestors.
    if (!currentId || !rootId || currentId === rootId) {
      window.location.replace('newtab.html');
      return;
    }

    try {
      const response = await this.sendMessageWithRetry({
        action: 'getParentFolder',
        folderId: currentId
      });
      if (!response || !response.success || !response.parentId || String(response.parentId) === rootId) {
        window.location.replace('newtab.html');
        return;
      }
      window.location.replace(`newtab.html?id=${encodeURIComponent(response.parentId)}`);
    } catch (error) {
      console.error('Failed to navigate to parent FastDial folder:', error);
      window.location.replace('newtab.html');
    }
  }

  /**
   * РџРѕР»СѓС‡Р°РµС‚ URL РёРєРѕРЅРєРё СЃР°Р№С‚Р° СЃ РёСЃРїРѕР»СЊР·РѕРІР°РЅРёРµРј Chrome Favicon API (РµСЃР»Рё РґРѕСЃС‚СѓРїРµРЅ)
   * РёР»Рё Google Favicon API РєР°Рє fallback
   * @param {string} url - URL СЃР°Р№С‚Р°
   * @param {number} size - Р Р°Р·РјРµСЂ РёРєРѕРЅРєРё (16, 32, 64, 128, 256)
   * @returns {string} URL РёРєРѕРЅРєРё
   */
  getFaviconUrl(url, size = 32) {
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) return 'images/icon16.png';
      const faviconUrl = new URL(chrome.runtime.getURL('/_favicon/'));
      faviconUrl.searchParams.set('pageUrl', parsed.href);
      faviconUrl.searchParams.set('size', String(size));
      return faviconUrl.toString();
    } catch (error) {
      return 'images/icon16.png';
    }
  }

  async getFaviconUrlWithFallback(url, size = 32) {
    return this.getFaviconUrl(url, size);
  }

  async checkFaviconUrl(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = url;
      
      // РўР°Р№РјР°СѓС‚ РЅР° РїСЂРѕРІРµСЂРєСѓ (500ms)
      setTimeout(() => resolve(false), 500);
    });
  }

  /**
   * РџРѕР»СѓС‡Р°РµС‚ Р±РѕР»СЊС€СѓСЋ РёРєРѕРЅРєСѓ СЃР°Р№С‚Р° РІС‹СЃРѕРєРѕРіРѕ РєР°С‡РµСЃС‚РІР° РґР»СЏ РёСЃРїРѕР»СЊР·РѕРІР°РЅРёСЏ РІ РєР°С‡РµСЃС‚РІРµ РјРёРЅРёР°С‚СЋСЂС‹
   * РСЃРїРѕР»СЊР·СѓРµС‚ РєСЌС€ РґР»СЏ РѕРїС‚РёРјРёР·Р°С†РёРё Рё РїСЂРёРѕСЂРёС‚РµС‚РЅРѕ РІС‹Р±РёСЂР°РµС‚ Р»СѓС‡С€РёРµ РёСЃС‚РѕС‡РЅРёРєРё
   * @param {string} url - URL СЃР°Р№С‚Р°
   * @param {number} size - Р Р°Р·РјРµСЂ РёРєРѕРЅРєРё (РїРѕ СѓРјРѕР»С‡Р°РЅРёСЋ 256, РјРёРЅРёРјСѓРј 128 РґР»СЏ РєР°С‡РµСЃС‚РІР°)
   * @returns {Promise<string>} URL РёРєРѕРЅРєРё
   */
  async getSiteIconUrl(url, size = 256) {
    const cacheKey = `icon_${encodeURIComponent(url)}_${Math.max(size, 128)}`;
    try {
      const cached = await chrome.storage.local.get(cacheKey);
      if (cached && cached[cacheKey]) return cached[cacheKey];
      const iconUrl = this.getFaviconUrl(url, Math.max(size, 128));
      await chrome.storage.local.set({ [cacheKey]: iconUrl });
      return iconUrl;
    } catch (error) {
      return 'images/icon16.png';
    }
  }

  async getScreenshotUrl(url) {
    try {
      const exactKey = screenshotStorageKey(url);
      const normalizedKey = screenshotStorageKey(normalizeScreenshotUrl(url));
      const keys = exactKey === normalizedKey ? [exactKey] : [exactKey, normalizedKey];
      const result = await chrome.storage.local.get(keys);
      return result[exactKey] || result[normalizedKey] || null;
    } catch (error) {
      console.error('Failed to get screenshot URL:', error);
      return null;
    }
  }
  
  formatUrl(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname.replace('www.', '');
    } catch (error) {
      return url;
    }
  }
  
  setupEventListeners() {
    // РџРѕРёСЃРє
    const searchBox = document.getElementById('searchBox');
    const searchBtn = document.getElementById('searchBtn');
    
    searchBox.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.handleSearch(searchBox.value);
      }
    });
    
    searchBtn.addEventListener('click', () => {
      this.handleSearch(searchBox.value);
    });
    
    // РљРЅРѕРїРєРё СѓРїСЂР°РІР»РµРЅРёСЏ
    document.getElementById('settingsBtn').addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });
    
    document.getElementById('addBookmarkBtn').addEventListener('click', () => {
      this.showBookmarkModal();
    });
    
    // РЎРѕР·РґР°РЅРёРµ Р·Р°РєР»Р°РґРѕРє РїРѕ СѓРјРѕР»С‡Р°РЅРёСЋ
    const createDefaultBtn = document.getElementById('createDefaultBookmarksBtn');
    if (createDefaultBtn) {
      createDefaultBtn.addEventListener('click', async () => {
        await this.createDefaultBookmarks();
      });
    }
    
    // РљР»РёРєРё РїРѕ Р·Р°РєР»Р°РґРєР°Рј (С‚РѕР»СЊРєРѕ РµСЃР»Рё РЅРµ Р±С‹Р»Рѕ РїРµСЂРµС‚Р°СЃРєРёРІР°РЅРёСЏ)
    this.wasDragging = false;
    document.getElementById('bookmarksGrid').addEventListener('click', (e) => {
      // РРіРЅРѕСЂРёСЂСѓРµРј РєР»РёРє РµСЃР»Рё Р±С‹Р»Рѕ РїРµСЂРµС‚Р°СЃРєРёРІР°РЅРёРµ
      if (this.wasDragging) {
        this.wasDragging = false;
        return;
      }
      
      const bookmarkItem = e.target.closest('.bookmark-item');
      if (bookmarkItem) {
        const url = bookmarkItem.dataset.url;
        
        // РџСЂРѕРІРµСЂСЏРµРј, СЏРІР»СЏРµС‚СЃСЏ Р»Рё СЌР»РµРјРµРЅС‚ РїР°РїРєРѕР№
        if (bookmarkItem.classList.contains('folder')) {
          // Р”Р»СЏ РїР°РїРѕРє РёСЃРїРѕР»СЊР·СѓРµРј URL-РЅР°РІРёРіР°С†РёСЋ РєР°Рє РІ РѕСЂРёРіРёРЅР°Р»Рµ
          if (url.startsWith('chrome-extension://')) {
            // Р•СЃР»Рё Р·Р°РєР»Р°РґРєР° СЃС‚Р°СЂР°СЏ Рё СЃРѕРґРµСЂР¶РёС‚ Р°Р±СЃРѕР»СЋС‚РЅС‹Р№ chrome-extension:// URL, РїРµСЂРµС…РѕРґРёРј РЅР° РЅРµРіРѕ
            window.location.href = url;
          } else {
            window.location.href = url; // РѕС‚РЅРѕСЃРёС‚РµР»СЊРЅС‹Р№ newtab.html?id=...
          }
        } else {
          this.openBookmark(url);
        }
      }
    });
    
    // РРЅРёС†РёР°Р»РёР·РёСЂСѓРµРј drag-and-drop
    this.initDragAndDrop();
    
    // Right-clicking empty space opens the page-level menu; bookmark tiles handle their own menu.
    document.addEventListener('contextmenu', (e) => {
      if (!e.target.closest('.bookmark-item')) {
        e.preventDefault();
        this.showPageContextMenu(e);
      }
    });

    // Close the context menu after an outside click.
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#contextMenu')) this.hideContextMenu();
    });

    // РћР±СЂР°Р±РѕС‚С‡РёРєРё РєРѕРЅС‚РµРєСЃС‚РЅРѕРіРѕ РјРµРЅСЋ
    document.getElementById('contextMenu').addEventListener('click', (e) => {
      const action = e.target.closest('.context-menu-item')?.dataset.action;
      if (action) {
        if (this.currentContextBookmark) this.handleContextAction(action, this.currentContextBookmark);
        else this.handlePageContextAction(action);
      }
      this.hideContextMenu();
    });
    
    // РњРѕРґР°Р»СЊРЅРѕРµ РѕРєРЅРѕ
    this.setupModalEventListeners();
  }
  
  setupModalEventListeners() {
    const modal = document.getElementById('bookmarkModal');
    const closeBtn = document.getElementById('closeModal');
    const cancelBtn = document.getElementById('cancelBtn');
    const saveBtn = document.getElementById('saveBookmarkBtn');
    
    closeBtn.addEventListener('click', () => {
      this.hideBookmarkModal();
    });
    
    cancelBtn.addEventListener('click', () => {
      this.hideBookmarkModal();
    });
    
    saveBtn.addEventListener('click', () => {
      this.saveBookmark();
    });

    // РћР±СЂР°Р±РѕС‚РєР° РёР·РјРµРЅРµРЅРёСЏ С‚РёРїР° Р·Р°РєР»Р°РґРєРё
    const bookmarkType = document.getElementById('bookmarkType');
    const urlGroup = document.getElementById('urlGroup');
    
    bookmarkType.addEventListener('change', (e) => {
      if (e.target.value === 'folder') {
        urlGroup.style.display = 'none';
      } else {
        urlGroup.style.display = 'block';
      }
    });
    
    // Р—Р°РєСЂС‹С‚РёРµ РїРѕ РєР»РёРєСѓ РІРЅРµ РјРѕРґР°Р»СЊРЅРѕРіРѕ РѕРєРЅР°
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        this.hideBookmarkModal();
      }
    });
    
    // РћР±СЂР°Р±РѕС‚РєР° Enter РІ С„РѕСЂРјРµ
    modal.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.saveBookmark();
      }
    });
  }
  
  async handleSearch(query) {
    const text = String(query || "").trim();
    if (!text) return;
    if (this.isValidUrl(text)) { this.openUrl(text); return; }
    try {
      const response = await chrome.runtime.sendMessage({ action: "getSettings" });
      const openInNewTab = !!(response && response.success && response.data && response.data.openLinksInNewTab);
      await chrome.search.query({ text, disposition: openInNewTab ? "NEW_TAB" : "CURRENT_TAB" });
    } catch (error) { console.error("Default-provider search failed:", error); }
  }
  
  isValidUrl(string) {
    try {
      new URL(string);
      return true;
    } catch (_) {
      // РџСЂРѕРІРµСЂСЏРµРј, РµСЃР»Рё СЌС‚Рѕ РґРѕРјРµРЅ Р±РµР· РїСЂРѕС‚РѕРєРѕР»Р°
      if (string.includes('.') && !string.includes(' ')) {
        try {
          new URL('http://' + string);
          return true;
        } catch (_) {
          return false;
        }
      }
      return false;
    }
  }
  
  async openBookmark(url) {
    // РџСЂРѕРІРµСЂСЏРµРј РЅР°СЃС‚СЂРѕР№РєСѓ РѕС‚РєСЂС‹С‚РёСЏ РІ РЅРѕРІРѕР№ РІРєР»Р°РґРєРµ
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
      const openInNewTab = response.success && response.data.openLinksInNewTab;
      
      if (openInNewTab) {
        await chrome.tabs.create({ url, active: true });
      } else {
        this.openUrl(url);
      }
    } catch (error) {
      this.openUrl(url);
    }
  }
  
  openUrl(url) {
    // Р”РѕР±Р°РІР»СЏРµРј РїСЂРѕС‚РѕРєРѕР», РµСЃР»Рё РµРіРѕ РЅРµС‚
    if (
      !url.startsWith('http://') &&
      !url.startsWith('https://') &&
      !url.startsWith('chrome-extension://')
    ) {
      url = 'https://' + url;
    }
    window.location.href = url;
  }
  
  showContextMenu(e, bookmarkItem) {
    const contextMenu = document.getElementById('contextMenu');
    if (!contextMenu) return;
    this.currentContextBookmark = bookmarkItem;
    const isFolder = bookmarkItem.dataset.isFolder === 'true';
    const refreshLabel = this.t('refresh');
    const folderRefreshLabel = this.t('refreshFolder');

    contextMenu.innerHTML = `
      <div class="context-menu-item" data-action="refresh" style="display: ${isFolder ? 'none' : 'flex'};">
        <svg width="16" height="16" viewBox="0 0 24 24"><path d="M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z"/></svg>
        ${this.escapeHtml(refreshLabel)}
      </div>
      <div class="context-menu-item" data-action="refresh-folder" style="display: ${isFolder ? 'flex' : 'none'};">
        <svg width="16" height="16" viewBox="0 0 24 24"><path d="M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z"/></svg>
        ${this.escapeHtml(folderRefreshLabel)}
      </div>
      <div class="context-menu-item" data-action="edit">
        <svg width="16" height="16" viewBox="0 0 24 24"><path d="M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z"/></svg>
        ${this.escapeHtml(this.t('edit'))}
      </div>
      <div class="context-menu-item" data-action="delete">
        <svg width="16" height="16" viewBox="0 0 24 24"><path d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/></svg>
        ${this.escapeHtml(this.t('del'))}
      </div>
    `;

    contextMenu.style.left = e.clientX + 'px';
    contextMenu.style.top = e.clientY + 'px';
    contextMenu.style.display = 'block';
    const rect = contextMenu.getBoundingClientRect();
    if (rect.right > window.innerWidth) contextMenu.style.left = (e.clientX - rect.width) + 'px';
    if (rect.bottom > window.innerHeight) contextMenu.style.top = (e.clientY - rect.height) + 'px';
  }

  hideContextMenu() {
    document.getElementById('contextMenu').style.display = 'none';
    this.currentContextBookmark = null;
  }

  showPageContextMenu(e) {
    const contextMenu = document.getElementById('contextMenu');
    if (!contextMenu) return;
    this.currentContextBookmark = null;
    const refreshOneItem = contextMenu.querySelector('[data-action="refresh"]');
    const refreshFolderItem = contextMenu.querySelector('[data-action="refresh-folder"]');
    if (refreshOneItem) refreshOneItem.style.display = 'none';
    if (refreshFolderItem) refreshFolderItem.style.display = 'none';

    // РЎРѕР·РґР°РµРј РјРµРЅСЋ СЃС‚СЂР°РЅРёС†С‹ РєР°Рє РІ РѕСЂРёРіРёРЅР°Р»Рµ
    contextMenu.innerHTML = `
      <div class="context-menu-item" data-action="add-new">
        <svg width="16" height="16" viewBox="0 0 24 24">
          <path d="M19,13H13V19H11V13H5V11H11V5H13V11H19V13Z"/>
        </svg>
        ${this.t('add')}
      </div>
      <div class="context-menu-item" data-action="refresh-all">
        <svg width="16" height="16" viewBox="0 0 24 24">
          <path d="M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z"/>
        </svg>
        ${this.t('refreshAll')}
      </div>
      <div class="context-menu-item" data-action="options">
        <svg width="16" height="16" viewBox="0 0 24 24">
          <path d="M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.22,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.22,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.68 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z"/>
        </svg>
        ${this.t('options')}
      </div>
    `;

    // РџРѕР·РёС†РёРѕРЅРёСЂСѓРµРј РјРµРЅСЋ
    contextMenu.style.left = e.clientX + 'px';
    contextMenu.style.top = e.clientY + 'px';
    contextMenu.style.display = 'block';

    // РћР±СЂР°Р±РѕС‚С‡РёРєРё РґР»СЏ РјРµРЅСЋ СЃС‚СЂР°РЅРёС†С‹
  }

  async handlePageContextAction(action) {
    switch (action) {
      case 'add-new':
        this.showBookmarkModal();
        break;
      case 'refresh-all':
        this.refreshAllBookmarks();
        break;
      case 'options':
        try {
          await chrome.runtime.sendMessage({ action: 'openOptions' });
        } catch (error) {
          // Fallback - РїСЂСЏРјРѕР№ РїРµСЂРµС…РѕРґ
          chrome.tabs.create({ url: 'options.html', active: true });
        }
        break;
    }
  }

  async getBookmarkUrlsRecursive(folderId) {
    if (!folderId) return [];
    const urls = [];
    const children = await chrome.bookmarks.getChildren(folderId);
    for (const child of children) {
      if (child.url) {
        if (this.isValidUrl(child.url) && /^https?:/i.test(child.url)) urls.push(child.url);
      } else if (child.id) {
        urls.push(...await this.getBookmarkUrlsRecursive(child.id));
      }
    }
    return urls;
  }

  async refreshScreenshotUrls(urls) {
    const uniqueUrls = [...new Set(urls)];
    if (!uniqueUrls.length) {
      this.showDragFeedback(this.t('noBookmarks'), 'error');
      return { count: 0, total: 0, errors: 0 };
    }

    let count = 0;
    const failures = [];
    for (let index = 0; index < uniqueUrls.length; index++) {
      const url = uniqueUrls[index];
      this.showDragFeedback((this.t('refreshing') || 'Refreshing') + ' ' + (index + 1) + '/' + uniqueUrls.length, 'info');
      try {
        const result = await chrome.runtime.sendMessage({ action: 'createScreenshot', url });
        if (!result || !result.success) throw new Error(result?.error || 'Screenshot request failed');
        count++;
      } catch (error) {
        failures.push({ url, error: error.message });
        console.error('Screenshot refresh failed:', url, error);
      }
    }

    const summary = (this.t('refreshProgress') || 'Screenshots created') + ': ' + count + '/' + uniqueUrls.length +
      (failures.length ? ' (' + failures.length + ' ' + (this.t('failed') || 'failed') + ')' : '');
    this.showDragFeedback(summary, failures.length ? 'error' : 'success');
    setTimeout(() => this.renderBookmarks(), 300);
    return { count, total: uniqueUrls.length, errors: failures.length, failures: failures.slice(0, 20) };
  }

  async refreshAllBookmarks() {
    try {
      const granted = await this.requestScreenshotPermission();
      if (!granted) return;
      const rootResponse = await chrome.runtime.sendMessage({ action: 'getRootFolderId' });
      if (!rootResponse?.success || !rootResponse.rootFolderId) throw new Error('FastDial bookmark folder was not found.');
      const urls = await this.getBookmarkUrlsRecursive(rootResponse.rootFolderId);
      await this.refreshScreenshotUrls(urls);
    } catch (error) {
      console.error('Failed to refresh bookmark screenshots:', error);
      this.showDragFeedback((this.t('refreshError') || 'Refresh failed') + ': ' + error.message, 'error');
    }
  }

  async handleContextAction(action, bookmarkItem) {
    const bookmarkId = bookmarkItem.dataset.bookmarkId;
    const url = bookmarkItem.dataset.url;
    
    switch (action) {
      case 'refresh':
        await this.refreshScreenshot(url, bookmarkItem);
        break;
      case 'refresh-folder':
        await this.refreshFolderScreenshots(bookmarkId);
        break;
      case 'edit':
        this.editBookmark(bookmarkId);
        break;
      case 'delete':
        await this.deleteBookmark(bookmarkId);
        break;
    }
  }
  
  async requestScreenshotPermission() {
    // captureVisibleTab requires activeTab or the optional <all_urls> permission.
    const granted = await chrome.permissions.request({ origins: ['<all_urls>'] });
    if (!granted) {
      this.showDragFeedback(this.t('permissionDenied'), 'error');
      return false;
    }
    return true;
  }

  async refreshScreenshot(url) {
    try {
      if (!url) return;
      if (!await this.requestScreenshotPermission()) return;
      this.showDragFeedback(this.t('refreshing') || this.t('refresh'), 'info');
      const result = await chrome.runtime.sendMessage({ action: 'createScreenshot', url });
      if (!result || !result.success) throw new Error(result?.error || 'Screenshot refresh failed');
      this.showDragFeedback(this.t('refreshDone') || this.t('refresh'), 'success');
    } catch (error) {
      console.error('Failed to refresh screenshot:', error);
      this.showDragFeedback((this.t('refreshError') || 'Refresh failed') + ': ' + error.message, 'error');
    }
  }

  async refreshFolderScreenshots(folderId) {
    try {
      if (!folderId || !await this.requestScreenshotPermission()) return;
      const urls = await this.getBookmarkUrlsRecursive(folderId);
      await this.refreshScreenshotUrls(urls);
    } catch (error) {
      console.error('Failed to refresh folder screenshots:', error);
      this.showDragFeedback((this.t('refreshError') || 'Refresh failed') + ': ' + error.message, 'error');
    }
  }

  editBookmark(bookmarkId) {
    // РќР°Р№РґРµРј Р·Р°РєР»Р°РґРєСѓ РїРѕ ID
    const bookmark = this.bookmarks.find(b => b.id === bookmarkId);
    if (bookmark) {
      this.showBookmarkModal(bookmark);
    }
  }
  
  async deleteBookmark(bookmarkId) {
    if (confirm(this.t('deleteConfirm'))) {
      try {
        const [bookmark] = await chrome.bookmarks.get(bookmarkId);
        if (!bookmark) throw new Error('Bookmark or folder was not found.');
        if (bookmark.url) {
          await chrome.bookmarks.remove(bookmarkId);
        } else {
          await chrome.bookmarks.removeTree(bookmarkId);
        }
        await this.loadBookmarks();
      } catch (error) {
        console.error('Failed to delete bookmark:', error);
        alert(this.t('deleteError'));
      }
    }
  }
  
  showBookmarkModal(bookmark = null) {
    const modal = document.getElementById('bookmarkModal');
    const title = document.getElementById('modalTitle');
    const titleInput = document.getElementById('bookmarkTitle');
    const urlInput = document.getElementById('bookmarkUrl');
    const typeSelect = document.getElementById('bookmarkType');
    const urlGroup = document.getElementById('urlGroup');

    if (bookmark) {
      const isFolder = !bookmark.url;
      title.textContent = this.t('modalEdit');
      titleInput.value = bookmark.title || '';
      urlInput.value = bookmark.url || '';
      typeSelect.value = isFolder ? 'folder' : 'bookmark';
      typeSelect.disabled = true;
      urlGroup.style.display = isFolder ? 'none' : 'block';
      modal.dataset.bookmarkId = bookmark.id;
    } else {
      title.textContent = this.t('modalAdd');
      titleInput.value = '';
      urlInput.value = '';
      typeSelect.value = 'bookmark';
      typeSelect.disabled = false;
      urlGroup.style.display = 'block';
      delete modal.dataset.bookmarkId;
    }

    modal.style.display = 'flex';
    titleInput.focus();
  }
  
  hideBookmarkModal() {
    document.getElementById('bookmarkModal').style.display = 'none';
  }
  
  async saveBookmark() {
    const modal = document.getElementById('bookmarkModal');
    const titleInput = document.getElementById('bookmarkTitle');
    const urlInput = document.getElementById('bookmarkUrl');
    const typeSelect = document.getElementById('bookmarkType');
    
    const title = titleInput.value.trim();
    const url = urlInput.value.trim();
    const type = typeSelect.value;
    
    if (!title) {
      alert(this.t('fillTitle'));
      return;
    }
    
    if (type === 'bookmark' && !url) {
      alert(this.t('fillUrl'));
      return;
    }
    
    try {
      const bookmarkId = modal.dataset.bookmarkId;
      
      if (bookmarkId) {
        // РћР±РЅРѕРІР»СЏРµРј СЃСѓС‰РµСЃС‚РІСѓСЋС‰СѓСЋ Р·Р°РєР»Р°РґРєСѓ
        const updateData = { title };
        if (type === 'bookmark') {
          updateData.url = url;
        }
        await chrome.bookmarks.update(bookmarkId, updateData);
      } else {
        // РЎРѕР·РґР°РµРј РЅРѕРІСѓСЋ Р·Р°РєР»Р°РґРєСѓ РёР»Рё РїР°РїРєСѓ
        const response = type === 'folder'
          ? await chrome.runtime.sendMessage({ action: 'createFolder', title, parentId: this.currentFolderId })
          : await chrome.runtime.sendMessage({ action: 'saveBookmark', title, url, parentId: this.currentFolderId });
        if (!response?.success) throw new Error(response?.error || 'The item could not be saved.');
      }
      
      this.hideBookmarkModal();
      if (bookmarkId) await this.loadBookmarks(this.currentFolderId);
      
    } catch (error) {
      console.error('Failed to save bookmark:', error);
      alert(this.t('saveError'));
    }
  }
  
  async createDefaultBookmarks() {
    const btn = document.getElementById('createDefaultBookmarksBtn');
    const originalText = btn.innerHTML;
    
    btn.innerHTML = '<div class="bookmark-loading"></div> ' + this.t('creating');
    btn.disabled = true;
    
    try {
      // РџРѕР»СѓС‡Р°РµРј С‚РѕРї-СЃР°Р№С‚С‹ Рё СЃРѕР·РґР°РµРј Р·Р°РєР»Р°РґРєРё
      const granted = await chrome.permissions.request({ permissions: ["topSites"] });
      if (!granted) throw new Error("Top Sites permission was not granted.");
      const topSites = await chrome.topSites.get();
      
      for (const site of topSites.slice(0, 12)) {
        await chrome.runtime.sendMessage({
          action: 'saveBookmark',
          title: site.title,
          url: site.url
        });
      }
      
      await this.loadBookmarks();
      
    } catch (error) {
      console.error('Failed to create default bookmarks:', error);
      alert(error && /permission/i.test(error.message || '') ? this.t('permissionDenied') : this.t('createError'));
    } finally {
      btn.innerHTML = originalText;
      btn.disabled = false;
    }
  }
  
  bindBackgroundUpdates() {
    chrome.runtime.onMessage.addListener((message) => {
      if (message && message.action === 'reloadFastDialData') this.loadBookmarks();
    });
    chrome.storage.onChanged.addListener((changes, areaName) => { if (areaName === 'local' && changes.uiLanguage) this.loadI18n(); });
  }

  async loadI18n() {
    const stored = await chrome.storage.local.get('uiLanguage');
    const lang = await FastDialI18n.load(stored.uiLanguage || chrome.i18n.getUILanguage());
    this.i18n = FD_I18N[lang];
    FastDialI18n.apply(document, 'fd_');
    const search=document.getElementById('searchBox'); if(search) search.placeholder=this.i18n.search || 'Search or enter URL...';
    const settings=document.getElementById('settingsBtn'); if(settings) settings.title=this.i18n.settings;
    const add=document.getElementById('addBookmarkBtn'); if(add) add.title=this.i18n.add;
    const ap=await chrome.storage.local.get(['backgroundMode','backgroundColor','gradientColor','backgroundImageUrl','backgroundImageDataUrl','folderFontFamily','folderFontSize','folderFontWeight','folderFontColor','folderFontItalic','titleFieldHeight','titleFieldColor','titleTextAlign']);
    let backgroundMode=ap.backgroundMode;
    let remoteBackgroundUrl='';
    try{const imageUrl=new URL((ap.backgroundImageUrl||'').trim());if(imageUrl.protocol==='https:')remoteBackgroundUrl=imageUrl.href;}catch(_){}
    if(backgroundMode==='default'&&remoteBackgroundUrl)backgroundMode='image';
    if(backgroundMode==='solid')document.body.style.background=ap.backgroundColor||'#667eea';
    else if(backgroundMode==='gradient')document.body.style.background='linear-gradient(135deg,'+(ap.backgroundColor||'#667eea')+','+(ap.gradientColor||'#764ba2')+')';
    else if(backgroundMode==='image'&&remoteBackgroundUrl){document.body.style.background='none';document.body.style.backgroundImage='url('+JSON.stringify(remoteBackgroundUrl)+')';document.body.style.backgroundSize='cover';document.body.style.backgroundPosition='center center';document.body.style.backgroundRepeat='no-repeat';document.body.style.backgroundAttachment='fixed';}
    else if(backgroundMode==='localImage'&&typeof ap.backgroundImageDataUrl==='string'&&ap.backgroundImageDataUrl.startsWith('data:image/')){document.body.style.background='none';document.body.style.backgroundImage='url('+ap.backgroundImageDataUrl+')';document.body.style.backgroundSize='cover';document.body.style.backgroundPosition='center';document.body.style.backgroundRepeat='no-repeat';document.body.style.backgroundAttachment='fixed';}
    const rs=document.documentElement.style;rs.setProperty('--fd-folder-font',ap.folderFontFamily||'Segoe UI');rs.setProperty('--fd-folder-size',(Number(ap.folderFontSize)||15)+'px');rs.setProperty('--fd-folder-weight',ap.folderFontWeight||'500');rs.setProperty('--fd-folder-color',ap.folderFontColor||'#333333');rs.setProperty('--fd-folder-style',ap.folderFontItalic?'italic':'normal');rs.setProperty('--fd-title-height',(Math.min(120,Math.max(24,Number(ap.titleFieldHeight)||48)))+'px');rs.setProperty('--fd-title-bg',ap.titleFieldColor||'#ffffff');rs.setProperty('--fd-title-align',['left','center','right'].includes(ap.titleTextAlign)?ap.titleTextAlign:'left');
    const menu=document.getElementById('contextMenu'); if(menu){const labels={refresh:this.i18n.refresh,'refresh-folder':this.i18n.refreshFolder,edit:this.i18n.edit,delete:this.i18n.del};menu.querySelectorAll('.context-menu-item').forEach(el=>{const key=el.dataset.action;if(labels[key])el.lastChild.textContent=' '+labels[key];});}
    const disclosure=document.querySelector('.screenshot-disclosure'); if(disclosure) disclosure.textContent=this.i18n.screenshotDisclosure || '';
    const create=document.getElementById('createDefaultBookmarksBtn'); if(create) create.lastChild.textContent=' '+(this.i18n.create || 'Create Default Bookmarks');
    const titleInput=document.getElementById('bookmarkTitle'); if(titleInput)titleInput.placeholder=this.i18n.bookmarkTitlePlaceholder||'Enter bookmark title';
    const donationLink=document.querySelector('.donation-link'); if(donationLink){donationLink.title=this.i18n.donateLinkLabel||'Support FastDial Revanced';donationLink.setAttribute('aria-label',donationLink.title);}
    const modal=document.getElementById('bookmarkModal'); if(modal){modal.querySelector('label[for=bookmarkTitle]').textContent=this.i18n.title+':';modal.querySelector('label[for=bookmarkType]').textContent=this.i18n.type+':';modal.querySelector('label[for=bookmarkUrl]').textContent=this.i18n.url+':';const type=document.getElementById('bookmarkType');type.options[0].text=this.i18n.bookmark;type.options[1].text=this.i18n.folder;document.getElementById('cancelBtn').textContent=this.i18n.cancel;document.getElementById('saveBookmarkBtn').textContent=this.i18n.save;}
  }
  t(key) { return (this.i18n && this.i18n[key]) || key; }

  isServiceWorkerActive() {
    try {
      // РџСЂРѕСЃС‚Р°СЏ РїСЂРѕРІРµСЂРєР° - РїС‹С‚Р°РµРјСЃСЏ РѕС‚РїСЂР°РІРёС‚СЊ ping
      return chrome.runtime && chrome.runtime.id;
    } catch (error) {
      return false;
    }
  }
  
  async waitForServiceWorker(maxAttempts = 5) {
    for (let i = 0; i < maxAttempts; i++) {
      try {
        await chrome.runtime.sendMessage({ action: 'ping' });
        console.log('Service Worker is active');
        return true;
      } catch (error) {
        console.log(`Waiting for Service Worker... (${i + 1}/${maxAttempts})`);
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    throw new Error('Service Worker not responding after maximum attempts');
  }
  
  async sendMessageWithRetry(message, maxRetries = 3) {
    for (let i = 0; i < maxRetries; i++) {
      try {
        const response = await chrome.runtime.sendMessage(message);
        return response;
      } catch (error) {
        console.log(`Message send attempt ${i + 1} failed:`, error.message);
        if (i === maxRetries - 1) {
          throw error;
        }
        await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
      }
    }
  }

  /**
   * РРЅРёС†РёР°Р»РёР·Р°С†РёСЏ drag-and-drop С„СѓРЅРєС†РёРѕРЅР°Р»СЊРЅРѕСЃС‚Рё
   */
  initDragAndDrop() {
    const grid = document.getElementById('bookmarksGrid');
    if (!grid) return;

    let draggedElement = null;
    let draggedIndex = null;
    let isDragging = false;

    // РћР±СЂР°Р±РѕС‚С‡РёРє РЅР°С‡Р°Р»Р° РїРµСЂРµС‚Р°СЃРєРёРІР°РЅРёСЏ
    grid.addEventListener('dragstart', (e) => {
      const bookmarkItem = e.target.closest('.bookmark-item');
      if (!bookmarkItem || !bookmarkItem.draggable) {
        e.preventDefault();
        return;
      }

      draggedElement = bookmarkItem;
      draggedIndex = parseInt(bookmarkItem.dataset.index, 10);
      isDragging = true;

      // Р”РѕР±Р°РІР»СЏРµРј РІРёР·СѓР°Р»СЊРЅС‹Рµ СЌС„С„РµРєС‚С‹
      bookmarkItem.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', bookmarkItem.dataset.bookmarkId);

      // РЎРѕР·РґР°РµРј РїРѕР»СѓРїСЂРѕР·СЂР°С‡РЅС‹Р№ СЌР»РµРјРµРЅС‚ РґР»СЏ РїРµСЂРµС‚Р°СЃРєРёРІР°РЅРёСЏ
      const dragImage = bookmarkItem.cloneNode(true);
      dragImage.style.opacity = '0.5';
      dragImage.style.transform = 'rotate(5deg)';
      document.body.appendChild(dragImage);
      dragImage.style.position = 'absolute';
      dragImage.style.top = '-1000px';
      e.dataTransfer.setDragImage(dragImage, e.offsetX, e.offsetY);
      
      setTimeout(() => {
        document.body.removeChild(dragImage);
      }, 0);
    });

    // РћР±СЂР°Р±РѕС‚С‡РёРє РїРµСЂРµС‚Р°СЃРєРёРІР°РЅРёСЏ РЅР°Рґ СЌР»РµРјРµРЅС‚РѕРј
    grid.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';

      const bookmarkItem = e.target.closest('.bookmark-item');
      if (!bookmarkItem || bookmarkItem === draggedElement) {
        return;
      }

      // РЈР±РёСЂР°РµРј highlight СЃ РґСЂСѓРіРёС… СЌР»РµРјРµРЅС‚РѕРІ
      grid.querySelectorAll('.bookmark-item.drag-over').forEach(item => {
        item.classList.remove('drag-over');
      });

      // Р”РѕР±Р°РІР»СЏРµРј highlight Рє С‚РµРєСѓС‰РµРјСѓ СЌР»РµРјРµРЅС‚Сѓ
      bookmarkItem.classList.add('drag-over');
    });

    // РћР±СЂР°Р±РѕС‚С‡РёРє РІС‹С…РѕРґР° РёР· СЌР»РµРјРµРЅС‚Р°
    grid.addEventListener('dragleave', (e) => {
      const bookmarkItem = e.target.closest('.bookmark-item');
      if (bookmarkItem) {
        bookmarkItem.classList.remove('drag-over');
      }
    });

    // РћР±СЂР°Р±РѕС‚С‡РёРє Р·Р°РІРµСЂС€РµРЅРёСЏ РїРµСЂРµС‚Р°СЃРєРёРІР°РЅРёСЏ
    grid.addEventListener('drop', async (e) => {
      e.preventDefault();
      e.stopPropagation();

      const targetItem = e.target.closest('.bookmark-item');
      if (!targetItem || !draggedElement || targetItem === draggedElement) {
        this.cleanupDragState();
        return;
      }

      // РЈР±РёСЂР°РµРј РІРёР·СѓР°Р»СЊРЅС‹Рµ СЌС„С„РµРєС‚С‹
      grid.querySelectorAll('.bookmark-item.drag-over, .bookmark-item.dragging').forEach(item => {
        item.classList.remove('drag-over', 'dragging');
      });

      const targetIndex = parseInt(targetItem.dataset.index, 10);
      const draggedBookmarkId = draggedElement.dataset.bookmarkId;
      const targetBookmarkId = targetItem.dataset.bookmarkId;

      // РџСЂРѕРІРµСЂСЏРµРј, РЅР°Р¶Р°С‚Р° Р»Рё Ctrl (РґР»СЏ РїРµСЂРµРјРµС‰РµРЅРёСЏ РІ РїР°РїРєСѓ)
      if (e.ctrlKey || e.metaKey) {
        const isTargetFolder = targetItem.dataset.isFolder === 'true';
        if (isTargetFolder) {
          // РџРµСЂРµРјРµС‰Р°РµРј Р·Р°РєР»Р°РґРєСѓ РІ РїР°РїРєСѓ
          try {
            await chrome.bookmarks.move(draggedBookmarkId, {
              parentId: targetBookmarkId
            });
            await this.loadBookmarks();
            this.showDragFeedback(this.i18n.moveToFolderSuccess || 'Bookmark moved into folder');
          } catch (error) {
            console.error('Failed to move bookmark to folder:', error);
            this.showDragFeedback(this.i18n.moveError || 'Could not move bookmark', 'error');
          }
        }
      } else {
        // РџРµСЂРµРјРµС‰Р°РµРј Р·Р°РєР»Р°РґРєСѓ РЅР° РЅРѕРІСѓСЋ РїРѕР·РёС†РёСЋ (РѕР±РјРµРЅ РјРµСЃС‚Р°РјРё)
        try {
          await this.swapBookmarks(draggedBookmarkId, targetBookmarkId, draggedIndex, targetIndex);
          await this.loadBookmarks();
          this.showDragFeedback(this.i18n.reorderSuccess || 'Bookmark order updated');
        } catch (error) {
          console.error('Failed to swap bookmarks:', error);
          this.showDragFeedback(this.i18n.moveError || 'Could not move bookmark', 'error');
        }
      }

      this.cleanupDragState();
    });

    // РћР±СЂР°Р±РѕС‚С‡РёРє Р·Р°РІРµСЂС€РµРЅРёСЏ РїРµСЂРµС‚Р°СЃРєРёРІР°РЅРёСЏ (РІРЅРµ СЌР»РµРјРµРЅС‚Р°)
    grid.addEventListener('dragend', (e) => {
      this.cleanupDragState();
      // РЈСЃС‚Р°РЅР°РІР»РёРІР°РµРј С„Р»Р°Рі, С‡С‚Рѕ Р±С‹Р»Рѕ РїРµСЂРµС‚Р°СЃРєРёРІР°РЅРёРµ
      this.wasDragging = true;
      setTimeout(() => {
        this.wasDragging = false;
      }, 100);
    });
  }

  /**
   * РћР±РјРµРЅ РјРµСЃС‚Р°РјРё РґРІСѓС… Р·Р°РєР»Р°РґРѕРє
   * РџСЂРѕСЃС‚Рѕ РїРµСЂРµРјРµС‰Р°РµРј РїРµСЂРµС‚Р°СЃРєРёРІР°РµРјСѓСЋ Р·Р°РєР»Р°РґРєСѓ РЅР° РїРѕР·РёС†РёСЋ С†РµР»РµРІРѕР№
   * Chrome Bookmarks API Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё РїРµСЂРµСЃС‡РёС‚Р°РµС‚ РёРЅРґРµРєСЃС‹ РѕСЃС‚Р°Р»СЊРЅС‹С… СЌР»РµРјРµРЅС‚РѕРІ
   */
  async swapBookmarks(draggedId, targetId, draggedIndex, targetIndex) {
    try {
      // РџСЂРѕСЃС‚Рѕ РїРµСЂРµРјРµС‰Р°РµРј РїРµСЂРµС‚Р°СЃРєРёРІР°РµРјСѓСЋ Р·Р°РєР»Р°РґРєСѓ РЅР° РїРѕР·РёС†РёСЋ С†РµР»РµРІРѕР№
      // Chrome Bookmarks API Р°РІС‚РѕРјР°С‚РёС‡РµСЃРєРё СЃРґРІРёРЅРµС‚ РѕСЃС‚Р°Р»СЊРЅС‹Рµ СЌР»РµРјРµРЅС‚С‹
      await chrome.bookmarks.move(draggedId, { index: targetIndex });
    } catch (error) {
      console.error('Error moving bookmark:', error);
      throw error;
    }
  }

  /**
   * РћС‡РёСЃС‚РєР° СЃРѕСЃС‚РѕСЏРЅРёСЏ РїРѕСЃР»Рµ РїРµСЂРµС‚Р°СЃРєРёРІР°РЅРёСЏ
   */
  cleanupDragState() {
    const grid = document.getElementById('bookmarksGrid');
    if (grid) {
      grid.querySelectorAll('.bookmark-item.drag-over, .bookmark-item.dragging').forEach(item => {
        item.classList.remove('drag-over', 'dragging');
      });
    }
  }

  /**
   * РџРѕРєР°Р· СѓРІРµРґРѕРјР»РµРЅРёСЏ Рѕ СЂРµР·СѓР»СЊС‚Р°С‚Рµ РїРµСЂРµС‚Р°СЃРєРёРІР°РЅРёСЏ
   */
  showDragFeedback(message, type = 'success') {
    // РЎРѕР·РґР°РµРј РІСЂРµРјРµРЅРЅРѕРµ СѓРІРµРґРѕРјР»РµРЅРёРµ
    const feedback = document.createElement('div');
    feedback.className = `drag-feedback drag-feedback-${type}`;
    feedback.textContent = message;
    feedback.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: ${type === 'error' ? '#f44336' : '#4caf50'};
      color: white;
      padding: 12px 24px;
      border-radius: 8px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.2);
      z-index: 10000;
      font-size: 14px;
      animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(feedback);
    
    setTimeout(() => {
      feedback.style.animation = 'slideOut 0.3s ease';
      setTimeout(() => {
        document.body.removeChild(feedback);
      }, 300);
    }, 2000);
  }
}

// РРЅРёС†РёР°Р»РёР·Р°С†РёСЏ РїСЂРё Р·Р°РіСЂСѓР·РєРµ СЃС‚СЂР°РЅРёС†С‹
document.addEventListener('DOMContentLoaded', () => {
  new FastDialNewTab();
});

