'use strict';

// Configuration object for option mappings
const OPTIONS_HASH = {
  "quantity-x": "quantityX",
  "quantity-y": "quantityY", 
  "max-page-width": "maxPageWidth",
  "delay-creating-screenshot": "delayCreatingScreenshot",
  "screenshot-quality": "screenshotQuality",
  "show-apps-bar": "showAppsBar",
  "hide-apps-bar-scroll": "hideAppsBarScroll",
  "show-back-link": "showBackLink",
  "show-plus-button": "showPlusButton",
  "refresh-folder-screenshot": "refreshFolderScreenshot",
  "open-links-in-new-tab": "openLinksInNewTab",
  "show-folder-screenshot": "showFolderScreenshot",
  "show-visits": "showVisits",
  "show-site-icon": "showSiteIcon",
  "thumbnail-indent": "st.thumbIndent",
  "page-color": "st.pageColor",
  "show-page-bg-image": "showPageBgImage",
  "page-bg-image-size": "st.pageBgImageSize",
  "page-bg-image-attach": "st.pageBgImageAttach",
  "page-bg-image-repeat": "st.pageBgImageRepeat",
  "page-bg-image-position": "st.pageBgImagePosition",
  "screenshot-indent": "st.thumbScreenshotIndent",
  "thumbnail-bg-color": "st.thumbColor",
  "thumbnail-bg-color-hover": "st.thumbColorHover",
  "thumbnail-border-width": "st.thumbBorderWidth",
  "thumbnail-border-width-hover": "st.thumbBorderWidthHover",
  "thumbnail-border-radius": "st.thumbBorderRadius",
  "thumbnail-border-radius-hover": "st.thumbBorderRadiusHover",
  "thumbnail-border-style": "st.thumbBorderStyle",
  "thumbnail-border-style-hover": "st.thumbBorderStyleHover",
  "thumbnail-border-color": "st.thumbBorderColor",
  "thumbnail-border-color-hover": "st.thumbBorderColorHover",
  "thumbnail-title-font-size": "st.thumbTitleSize",
  "thumbnail-title-font-size-hover": "st.thumbTitleSizeHover",
  "thumbnail-title-font-style": "st.thumbTitleFontStyle",
  "thumbnail-title-font-style-hover": "st.thumbTitleFontStyleHover",
  "thumbnail-title-font-color": "st.thumbTitleColor",
  "thumbnail-title-font-color-hover": "st.thumbTitleColorHover",
  "thumbnail-opacity": "st.thumbOpacity",
  "thumbnail-opacity-hover": "st.thumbOpacityHover"
};

// Utility function for internationalization
const getTranslate = chrome.i18n.getMessage;

// Modern slider initialization with error handling
function initSliders() {
  const sliders = document.querySelectorAll('.mdl-slider');
  
  sliders.forEach(slider => {
    try {
      const settingKey = OPTIONS_HASH[slider.id];
      if (!settingKey) {
        console.warn(`No setting mapping found for slider: ${slider.id}`);
        return;
      }
      
      const currentValue = fdSettings.get(settingKey);
      slider.value = currentValue;
      slider.setAttribute('value', currentValue);
      
      // Update corresponding value display
      const valueDisplay = slider.closest('td').querySelector('.slider-value');
      if (valueDisplay) {
        valueDisplay.value = currentValue;
      }
      
      // Add input event listener
      slider.addEventListener('input', (event) => {
        const target = event.target;
        target.setAttribute('value', target.value);
        
        const valueDisplay = target.closest('td').querySelector('.slider-value');
        if (valueDisplay) {
          valueDisplay.value = target.value;
        }
      });
    } catch (error) {
      console.error(`Error initializing slider ${slider.id}:`, error);
    }
  });
}

// Modern switch initialization with error handling
function initSwitches() {
  const switches = document.querySelectorAll('.mdl-switch');
  
  switches.forEach(switchElement => {
    try {
      const input = switchElement.querySelector('input');
      if (!input) {
        console.warn(`No input found in switch: ${switchElement.id}`);
        return;
      }
      
      const settingKey = OPTIONS_HASH[input.id];
      if (!settingKey) {
        console.warn(`No setting mapping found for switch: ${input.id}`);
        return;
      }
      
      const currentValue = fdSettings.get(settingKey);
      if (currentValue === 'true' || currentValue === 'fixed') {
        input.setAttribute('checked', 'checked');
      }
    } catch (error) {
      console.error(`Error initializing switch ${switchElement.id}:`, error);
    }
  });
}

// Modern save settings with form handling
function initSaveSettings() {
  const saveButton = document.getElementById('btn-save-settings');
  const form = document.getElementById('quick-settings-form');
  
  if (!saveButton) {
    console.error('Save settings button not found');
    return;
  }
  
  // Update button text
  const buttonText = getTranslate('optBtnSaveSettings');
  if (buttonText) {
    saveButton.textContent = buttonText;
  }
  
  // Save slider values
  function saveSliderValues() {
    const sliders = document.querySelectorAll('.mdl-slider');
    
    sliders.forEach(slider => {
      try {
        const settingKey = OPTIONS_HASH[slider.id];
        if (!settingKey) return;
        
        let value = slider.value;
        
        // Handle special cases for opacity values
        if (slider.id === 'thumbnail-opacity' || slider.id === 'thumbnail-opacity-hover') {
          value = parseInt(value, 10) / 100;
        }
        
        fdSettings.set(settingKey, value);
      } catch (error) {
        console.error(`Error saving slider value for ${slider.id}:`, error);
      }
    });
  }
  
  // Save switch values
  function saveSwitchValues() {
    const switches = document.querySelectorAll('.mdl-switch');
    
    switches.forEach(switchElement => {
      try {
        const input = switchElement.querySelector('input');
        if (!input) return;
        
        const settingKey = OPTIONS_HASH[input.id];
        if (!settingKey) return;
        
        const isChecked = switchElement.classList.contains('is-checked');
        fdSettings.set(settingKey, isChecked);
      } catch (error) {
        console.error(`Error saving switch value for ${switchElement.id}:`, error);
      }
    });
  }
  
  // Handle form submission
  function handleSave() {
    try {
      saveSliderValues();
      saveSwitchValues();
      openTabsReload();
      window.close();
    } catch (error) {
      console.error('Error saving settings:', error);
      // Show user-friendly error message
      alert('Failed to save settings. Please try again.');
    }
  }
  
  // Add event listeners
  saveButton.addEventListener('click', handleSave);
  
  if (form) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      handleSave();
    });
  }
}

// Modern bookmark manager opener
function initOpenBmManager() {
  const button = document.getElementById('btn-open-bm-manager');
  
  if (!button) {
    console.error('Bookmark manager button not found');
    return;
  }
  
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    
    try {
      chrome.tabs.create({ url: 'chrome://bookmarks' });
    } catch (error) {
      console.error('Error opening bookmark manager:', error);
    }
  });
}

// Modern settings opener
function initOpenFdSettings() {
  const button = document.getElementById('btn-open-fd-settings');
  
  if (!button) {
    console.error('Settings button not found');
    return;
  }
  
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    
    try {
      chrome.tabs.create({ url: '/options.html' });
    } catch (error) {
      console.error('Error opening settings:', error);
    }
  });
}

// Modern internationalization loader
function loadI18nMessages() {
  const translations = [
    { selector: '[data-i18n="popup-header-title"]', property: 'innerText', key: 'popupHeaderTitle' },
    { selector: '[data-i18n="opt-num-columns-title"]', property: 'innerText', key: 'optNumColumnsTitle' },
    { selector: '[data-i18n="opt-max-page-width-title"]', property: 'innerText', key: 'optMaxPageWidthTitle' },
    { selector: '[data-i18n="opt-thumbnail-indent-title"]', property: 'innerText', key: 'optThumbIndentTitle' },
    { selector: '[data-i18n="opt-show-apps-bar-title"]', property: 'innerText', key: 'optShowAppsBarTitle' },
    { selector: '[data-i18n="opt-hide-apps-bar-scroll-title"]', property: 'innerText', key: 'optHideAppsBarScrollTitle' },
    { selector: '[data-i18n="opt-show-back-link-title"]', property: 'innerText', key: 'optShowBackLinkTitle' },
    { selector: '[data-i18n="opt-show-plus-button-title"]', property: 'innerText', key: 'optShowPlusButtonTitle' },
    { selector: '[data-i18n="opt-refresh-folder-screenshot-title"]', property: 'innerText', key: 'optRefreshFolderScreenshotTitle' },
    { selector: '[data-i18n="opt-open-links-in-new-tab-title"]', property: 'innerText', key: 'optOpenLinksInNewTabTitle' }
  ];
  
  translations.forEach(({ selector, property, key }) => {
    try {
      const element = document.querySelector(selector);
      if (element) {
        const translation = getTranslate(key);
        if (translation) {
          element[property] = translation;
        }
      }
    } catch (error) {
      console.error(`Error loading translation for ${key}:`, error);
    }
  });
}

// Main initialization function
function init() {
  try {
    initSliders();
    initSwitches();
    initOpenBmManager();
    initOpenFdSettings();
    initSaveSettings();
    loadI18nMessages();
  } catch (error) {
    console.error('Error during popup initialization:', error);
  }
}

// Prevent context menu
document.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  event.stopPropagation();
  return false;
});

// Initialize when DOM is ready
window.addEventListener('DOMContentLoaded', init, true);