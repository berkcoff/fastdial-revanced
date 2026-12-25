'use strict';

class FastDialOptions {
  constructor() {
    this.settings = {
      // Основные настройки
      quantityX: 6,
      maxPageWidth: 90,
      st_thumbIndent: 15,
      screenshotQuality: 4,
      
      // Настройки отображения
      showAppsBar: true,
      hideAppsBarScroll: false,
      showBackLink: true,
      showPlusButton: true,
      openLinksInNewTab: false,
      showVisits: false,
      showSiteIcon: true,
      
      // Настройки скриншотов
      delayCreatingScreenshot: 500,
      showFolderScreenshot: true,
      refreshFolderScreenshot: false
    };
    
    this.init();
  }

  async init() {
    console.log('FastDial Revanced Options initializing...');
    
    // Загружаем настройки
    await this.loadSettings();
    
    // Инициализируем UI
    this.initUI();
    
    // Настраиваем обработчики событий
    this.setupEventListeners();
    
    console.log('FastDial Revanced Options initialized');
  }

  async loadSettings() {
    try {
      // Получаем настройки из storage
      const result = await chrome.storage.local.get(null);
      
      // Применяем настройки к UI
      for (const [key, value] of Object.entries(result)) {
        if (this.settings.hasOwnProperty(key)) {
          this.settings[key] = value;
        }
      }
      
      this.updateUI();
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  }

  updateUI() {
    // Основные настройки
    document.getElementById('columns').value = this.settings.quantityX;
    document.getElementById('pageWidth').value = this.settings.maxPageWidth;
    document.getElementById('thumbnailIndent').value = this.settings.st_thumbIndent;
    document.getElementById('screenshotQuality').value = this.settings.screenshotQuality;
    
    // Настройки отображения
    document.getElementById('showAppsBar').checked = this.settings.showAppsBar;
    document.getElementById('hideAppsBarScroll').checked = this.settings.hideAppsBarScroll;
    document.getElementById('showBackLink').checked = this.settings.showBackLink;
    document.getElementById('showPlusButton').checked = this.settings.showPlusButton;
    document.getElementById('openLinksInNewTab').checked = this.settings.openLinksInNewTab;
    document.getElementById('showVisits').checked = this.settings.showVisits;
    document.getElementById('showSiteIcon').checked = this.settings.showSiteIcon;
    
    // Настройки скриншотов
    document.getElementById('delayCreatingScreenshot').value = this.settings.delayCreatingScreenshot;
    document.getElementById('showFolderScreenshot').value = this.settings.showFolderScreenshot;
    document.getElementById('refreshFolderScreenshot').checked = this.settings.refreshFolderScreenshot;
  }

  initUI() {
    // Инициализация UI элементов
    console.log('UI initialized');
  }

  setupEventListeners() {
    // Сохранение настроек
    document.getElementById('saveSettings').addEventListener('click', () => {
      this.saveSettings();
    });

    // Сброс настроек
    document.getElementById('resetSettings').addEventListener('click', () => {
      this.resetSettings();
    });

    // Очистка кэша
    document.getElementById('clearCache').addEventListener('click', () => {
      this.clearCache();
    });

    // Обработка Enter в полях ввода
    document.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.saveSettings();
      }
    });
  }

  async saveSettings() {
    try {
      // Собираем настройки из UI
      const newSettings = {
        // Основные настройки
        quantityX: parseInt(document.getElementById('columns').value),
        maxPageWidth: parseInt(document.getElementById('pageWidth').value),
        st_thumbIndent: parseInt(document.getElementById('thumbnailIndent').value),
        screenshotQuality: parseInt(document.getElementById('screenshotQuality').value),
        
        // Настройки отображения
        showAppsBar: document.getElementById('showAppsBar').checked,
        hideAppsBarScroll: document.getElementById('hideAppsBarScroll').checked,
        showBackLink: document.getElementById('showBackLink').checked,
        showPlusButton: document.getElementById('showPlusButton').checked,
        openLinksInNewTab: document.getElementById('openLinksInNewTab').checked,
        showVisits: document.getElementById('showVisits').checked,
        showSiteIcon: document.getElementById('showSiteIcon').checked,
        
        // Настройки скриншотов
        delayCreatingScreenshot: parseInt(document.getElementById('delayCreatingScreenshot').value),
        showFolderScreenshot: document.getElementById('showFolderScreenshot').value === 'true',
        refreshFolderScreenshot: document.getElementById('refreshFolderScreenshot').checked
      };

      // Валидация
      if (newSettings.quantityX < 3 || newSettings.quantityX > 10) {
        this.showStatus('Количество столбцов должно быть от 3 до 10', 'error');
        return;
      }

      if (newSettings.maxPageWidth < 50 || newSettings.maxPageWidth > 100) {
        this.showStatus('Ширина страницы должна быть от 50% до 100%', 'error');
        return;
      }

      // Сохраняем настройки
      await chrome.storage.local.set(newSettings);
      
      // Обновляем локальные настройки
      Object.assign(this.settings, newSettings);
      
      // Отправляем настройки в Service Worker
      try {
        await chrome.runtime.sendMessage({
          action: 'updateSettings',
          settings: newSettings
        });
      } catch (error) {
        console.log('Service Worker not available, settings saved locally');
      }
      
      this.showStatus('Настройки успешно сохранены!', 'success');
      
    } catch (error) {
      console.error('Failed to save settings:', error);
      this.showStatus('Ошибка при сохранении настроек', 'error');
    }
  }

  async resetSettings() {
    if (confirm('Вы уверены, что хотите сбросить все настройки к значениям по умолчанию?')) {
      try {
        // Сбрасываем настройки к значениям по умолчанию
        const defaultSettings = {
          quantityX: 6,
          maxPageWidth: 90,
          st_thumbIndent: 15,
          screenshotQuality: 4,
          showAppsBar: true,
          hideAppsBarScroll: false,
          showBackLink: true,
          showPlusButton: true,
          openLinksInNewTab: false,
          showVisits: false,
          showSiteIcon: true,
          delayCreatingScreenshot: 500,
          showFolderScreenshot: true,
          refreshFolderScreenshot: false
        };

        // Сохраняем настройки по умолчанию
        await chrome.storage.local.set(defaultSettings);
        
        // Обновляем локальные настройки
        Object.assign(this.settings, defaultSettings);
        
        // Обновляем UI
        this.updateUI();
        
        // Отправляем настройки в Service Worker
        try {
          await chrome.runtime.sendMessage({
            action: 'updateSettings',
            settings: defaultSettings
          });
        } catch (error) {
          console.log('Service Worker not available, settings saved locally');
        }
        
        this.showStatus('Настройки сброшены к значениям по умолчанию', 'success');
        
      } catch (error) {
        console.error('Failed to reset settings:', error);
        this.showStatus('Ошибка при сбросе настроек', 'error');
      }
    }
  }

  async clearCache() {
    if (confirm('Вы уверены, что хотите очистить весь кэш скриншотов? Это действие нельзя отменить.')) {
      try {
        // Очищаем кэш скриншотов
        await chrome.runtime.sendMessage({
          action: 'clearScreenshotCache'
        });
        
        this.showStatus('Кэш скриншотов успешно очищен', 'success');
        
      } catch (error) {
        console.error('Failed to clear cache:', error);
        this.showStatus('Ошибка при очистке кэша', 'error');
      }
    }
  }

  showStatus(message, type) {
    const statusElement = document.getElementById('status');
    statusElement.textContent = message;
    statusElement.className = `status ${type}`;
    statusElement.style.display = 'block';
    
    // Скрываем статус через 3 секунды
    setTimeout(() => {
      statusElement.style.display = 'none';
    }, 3000);
  }
}

// Инициализируем страницу настроек
document.addEventListener('DOMContentLoaded', () => {
  new FastDialOptions();
});