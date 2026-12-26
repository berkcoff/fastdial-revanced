'use strict';
(function () {
  const SUPPORTED_LOCALES = ['en', 'ru', 'es', 'pt_BR', 'de', 'fr', 'zh_CN'];
  const catalogs = Object.create(null);
  let activeLocale = 'en';

  function resolveLocale(value) {
    const normalized = String(value || 'en').replace(/-/g, '_');
    if (SUPPORTED_LOCALES.includes(normalized)) return normalized;
    const base = normalized.split('_')[0].toLowerCase();
    if (base === 'pt') return 'pt_BR';
    if (base === 'zh') return 'zh_CN';
    return ['en', 'ru', 'es', 'de', 'fr'].includes(base) ? base : 'en';
  }

  async function loadLocale(value) {
    const locale = resolveLocale(value);
    if (!catalogs[locale]) {
      const url = chrome.runtime.getURL('_locales/' + locale + '/messages.json');
      const response = await fetch(url);
      if (!response.ok) throw new Error('Unable to load locale ' + locale + ': ' + response.status);
      const raw = await response.json();
      const messages = Object.create(null);
      for (const [key, item] of Object.entries(raw)) {
        messages[key] = typeof item === 'string' ? item : item.message;
      }
      catalogs[locale] = messages;
    }
    activeLocale = locale;
    document.documentElement.lang = locale.replace('_', '-');
    return locale;
  }

  function getMessage(key, locale) {
    const selected = resolveLocale(locale || activeLocale);
    const value = catalogs[selected] && catalogs[selected][key];
    if (value) return value;
    const fallback = catalogs.en && catalogs.en[key];
    if (fallback) return fallback;
    try {
      return chrome.i18n.getMessage(key) || key;
    } catch (_) {
      return key;
    }
  }

  function applyTranslations(root, prefix) {
    const base = root || document;
    const scope = prefix || '';
    base.querySelectorAll('[data-i18n]').forEach(element => {
      const key = scope + element.dataset.i18n;
      const value = getMessage(key);
      if (value && value !== key) element.textContent = value;
    });
    base.querySelectorAll('[data-i18n-placeholder]').forEach(element => {
      element.placeholder = getMessage(scope + element.dataset.i18nPlaceholder);
    });
    base.querySelectorAll('[data-i18n-title]').forEach(element => {
      element.title = getMessage(scope + element.dataset.i18nTitle);
    });
    base.querySelectorAll('[data-i18n-attr]').forEach(element => {
      element.dataset.i18nAttr.split(';').forEach(pair => {
        const parts = pair.split(':');
        if (parts.length === 2 && parts[0] && parts[1]) {
          element.setAttribute(parts[0], getMessage(scope + parts[1]));
        }
      });
    });
  }

  function createDictionary(prefix, locale) {
    return new Proxy({}, {
      get(_target, key) {
        if (typeof key !== 'string' || key === 'then') return undefined;
        return getMessage(prefix + key, locale);
      }
    });
  }

  window.FastDialI18n = {
    supportedLocales: SUPPORTED_LOCALES.slice(),
    resolve: resolveLocale,
    load: loadLocale,
    get: getMessage,
    apply: applyTranslations,
    get locale() { return activeLocale; }
  };
  window.resolveFastDialLocale = resolveLocale;
  window.resolveOptionsLanguage = resolveLocale;
  window.FD_I18N = new Proxy({}, {
    get(_target, locale) {
      return typeof locale === 'string' ? createDictionary('fd_', locale) : undefined;
    }
  });
  window.OPTIONS_I18N = new Proxy({}, {
    get(_target, locale) {
      return typeof locale === 'string' ? createDictionary('opt_', locale) : undefined;
    }
  });
  window.optionsLang = () => activeLocale;
  window.t = key => getMessage('opt_' + key);
  window.applyOptionsLanguage = async locale => {
    const selected = await loadLocale(locale);
    applyTranslations(document, 'opt_');
    document.title = getMessage('opt_settingsTitle');
    return selected;
  };
})();