'use strict';

// Content script для создания скриншотов с помощью html2canvas
class ScreenshotCapture {
  constructor() {
    this.setupMessageListener();
  }

  setupMessageListener() {
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'ping') {
        console.log('Content script received ping');
        sendResponse({ success: true, message: 'Content script is ready' });
        return true;
      }
      
      if (request.action === 'captureScreenshot') {
        console.log('Content script received captureScreenshot request');
        this.captureScreenshot(request.options)
          .then(dataUrl => {
            console.log('Screenshot captured successfully in content script');
            sendResponse({ success: true, dataUrl: dataUrl });
          })
          .catch(error => {
            console.error('Screenshot capture failed in content script:', error);
            sendResponse({ success: false, error: error.message });
          });
        return true; // Указываем, что ответ будет асинхронным
      }
    });
  }

  async captureScreenshot(options = {}) {
    try {
      // Загружаем html2canvas если еще не загружен
      if (typeof html2canvas === 'undefined') {
        await this.loadHtml2Canvas();
      }

      const defaultOptions = {
        allowTaint: true,
        useCORS: true,
        scale: 0.5, // Уменьшаем размер для экономии памяти
        width: window.innerWidth,
        height: window.innerHeight,
        scrollX: 0,
        scrollY: 0,
        windowWidth: window.innerWidth,
        windowHeight: window.innerHeight
      };

      const finalOptions = { ...defaultOptions, ...options };

      console.log('Capturing screenshot with html2canvas...');
      const canvas = await html2canvas(document.body, finalOptions);
      
      // Конвертируем canvas в data URL
      const dataUrl = canvas.toDataURL('image/png', 0.8);
      
      console.log('Screenshot captured successfully');
      return dataUrl;

    } catch (error) {
      console.error('Failed to capture screenshot:', error);
      throw new Error('Screenshot capture failed: ' + error.message);
    }
  }

  async loadHtml2Canvas() {
    return new Promise((resolve, reject) => {
      // Проверяем, не загружен ли уже html2canvas
      if (typeof html2canvas !== 'undefined') {
        console.log('html2canvas already loaded');
        resolve();
        return;
      }

      console.log('Loading html2canvas...');
      // Создаем script элемент для загрузки html2canvas
      const script = document.createElement('script');
      script.src = chrome.runtime.getURL('libs/html2canvas.min.js');
      script.onload = () => {
        console.log('html2canvas loaded successfully');
        // Дополнительная проверка
        if (typeof html2canvas !== 'undefined') {
          resolve();
        } else {
          reject(new Error('html2canvas loaded but not available'));
        }
      };
      script.onerror = () => {
        console.error('Failed to load html2canvas');
        reject(new Error('Failed to load html2canvas library'));
      };

      document.head.appendChild(script);
    });
  }
}

// Инициализируем content script
console.log('FastDial Revanced content script initializing...');
console.log('Current URL:', window.location.href);
console.log('Document ready state:', document.readyState);

// Проверяем, что мы на правильной странице
if (window.location.protocol === 'chrome:' || window.location.protocol === 'chrome-extension:') {
  console.log('Skipping content script on system page');
} else {
  const screenshotCapture = new ScreenshotCapture();
  console.log('FastDial Revanced content script initialized');
}
