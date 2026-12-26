'use strict';

class FastDialPopup {
  constructor() {
    this.settings = {
      quantityX: 6,
      maxPageWidth: 90,
      showAppsBar: true,
      openLinksInNewTab: false
    };
    this.i18n = FD_I18N.en;
    this.init();
  }

  async init() {
    try {
      const data = await chrome.storage.local.get(['uiLanguage']);
      const language = data.uiLanguage ||
        (chrome.i18n.getUILanguage().toLowerCase().startsWith('ru') ? 'ru' : 'en');
      this.i18n = FD_I18N[language] || FD_I18N.en;
      document.documentElement.lang = language;
      document.querySelectorAll('[data-i18n]').forEach((element) => {
        const key = element.dataset.i18n;
        if (this.i18n[key]) element.textContent = this.i18n[key];
      });
      await this.loadSettings();
      this.bind();
    } catch (error) {
      console.error('Failed to initialize FastDial popup:', error);
      this.showStatus(this.t('saveError'), 'error');
    }
  }

  t(key) {
    return this.i18n[key] || key;
  }

  async loadSettings() {
    const data = await chrome.storage.local.get([
      'quantityX', 'maxPageWidth', 'showAppsBar', 'openLinksInNewTab'
    ]);
    this.settings = {
      quantityX: Number(data.quantityX) || 6,
      maxPageWidth: Number(data.maxPageWidth) || 90,
      showAppsBar: data.showAppsBar !== false,
      openLinksInNewTab: !!data.openLinksInNewTab
    };
    document.getElementById('columns').value = this.settings.quantityX;
    document.getElementById('pageWidth').value = this.settings.maxPageWidth;
    document.getElementById('showAppsBar').checked = this.settings.showAppsBar;
    document.getElementById('openLinksInNewTab').checked = this.settings.openLinksInNewTab;
    this.updateRangeLabels();
  }

  bind() {
    const columns = document.getElementById('columns');
    const pageWidth = document.getElementById('pageWidth');
    columns.addEventListener('input', () => {
      this.settings.quantityX = Number(columns.value);
      this.updateRangeLabels();
    });
    columns.addEventListener('change', () => this.saveSettings());
    pageWidth.addEventListener('input', () => {
      this.settings.maxPageWidth = Number(pageWidth.value);
      this.updateRangeLabels();
    });
    pageWidth.addEventListener('change', () => this.saveSettings());
    document.getElementById('showAppsBar').addEventListener('change', (event) => {
      this.settings.showAppsBar = event.target.checked;
      this.saveSettings();
    });
    document.getElementById('openLinksInNewTab').addEventListener('change', (event) => {
      this.settings.openLinksInNewTab = event.target.checked;
      this.saveSettings();
    });
    document.getElementById('openNewTab').addEventListener('click', () => {
      chrome.tabs.create({ url: 'chrome://newtab/' });
    });
    document.getElementById('openOptions').addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });
    document.getElementById('refreshAll').addEventListener('click', () => {
      this.refreshAllScreenshots();
    });
  }

  updateRangeLabels() {
    document.getElementById('columnsValue').textContent = String(this.settings.quantityX);
    document.getElementById('pageWidthValue').textContent = String(this.settings.maxPageWidth);
  }

  async saveSettings() {
    try {
      await chrome.storage.local.set(this.settings);
      await chrome.runtime.sendMessage({ action: 'updateSettings', settings: this.settings });
    } catch (error) {
      console.error('Could not save popup settings:', error);
      this.showStatus(this.t('saveError'), 'error');
    }
  }

  async getBookmarkUrlsRecursive(folderId) {
    if (!folderId) return [];
    const urls = [];
    const children = await chrome.bookmarks.getChildren(folderId);
    for (const child of children) {
      if (child.url) {
        if (/^https?:/i.test(child.url)) urls.push(child.url);
      } else if (child.id) {
        urls.push(...await this.getBookmarkUrlsRecursive(child.id));
      }
    }
    return urls;
  }

  async refreshAllScreenshots() {
    this.showStatus(this.t('refreshing'), 'success');
    try {
      const granted = await chrome.permissions.request({ origins: ['<all_urls>'] });
      if (!granted) {
        this.showStatus(this.t('permissionDenied'), 'error');
        return;
      }

      const rootResponse = await chrome.runtime.sendMessage({ action: 'getRootFolderId' });
      if (!rootResponse?.success || !rootResponse.rootFolderId) throw new Error('FastDial bookmark folder was not found.');
      const urls = await this.getBookmarkUrlsRecursive(rootResponse.rootFolderId);
      if (!urls.length) {
        this.showStatus(this.t('noBookmarks'), 'error');
        return;
      }

      let count = 0;
      let errors = 0;
      for (let index = 0; index < urls.length; index++) {
        this.showStatus(this.t('refreshing') + ' ' + (index + 1) + '/' + urls.length, 'success');
        try {
          const result = await chrome.runtime.sendMessage({ action: 'createScreenshot', url: urls[index] });
          if (!result?.success) throw new Error(result?.error || 'Screenshot request failed');
          count++;
        } catch (error) {
          errors++;
          console.error('Screenshot refresh failed:', urls[index], error);
        }
      }

      const summary = this.t('refreshProgress') + ': ' + count + '/' + urls.length +
        (errors ? ' (' + errors + ' ' + this.t('failed') + ')' : '');
      this.showStatus(summary, errors ? 'error' : 'success');
    } catch (error) {
      console.error('Bulk screenshot operation failed:', error);
      this.showStatus(this.t('refreshError') + ': ' + error.message, 'error');
    }
  }

  showStatus(message, type) {
    const element = document.getElementById('status');
    if (!element) return;
    element.textContent = message;
    element.className = 'status ' + type;
    element.style.display = 'block';
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(() => {
      element.style.display = 'none';
    }, 5000);
  }
}

document.addEventListener('DOMContentLoaded', () => new FastDialPopup());
