window.App = window.App || {};

// Lightweight ES5 i18n module (EN default / RU toggle, ?lang= query + localStorage)
window.App.I18n = (function () {
  var STORAGE_KEY = 'webdev_xp_state_v1';
  var qs = (typeof window !== 'undefined' && window.location && window.location.search) ? window.location.search : '';
  var isDemoQuery = qs.indexOf('demo=') !== -1;
  var listeners = [];
  var currentLang = 'en';

  var META = {
    en: {
      title: 'RetroWeb XP — Interactive 3D Room & Retro-Web Showcase',
      description: 'Interactive 3D developer showcase & retro-web museum: cozy Soviet apartment, CRT monitor running Windows XP, classic late-90s US web parodies in IE6, chiptune synth, and mini-games.',
      ogTitle: 'RetroWeb XP — Interactive 3D Room & Retro-Web Showcase',
      ogDescription: 'Interactive 3D apartment with a working Windows XP PC, custom WebGL1 engine, procedural Web Audio synth, and nostalgic late-90s US websites. Pure Vanilla JS, 0 dependencies.'
    },
    ru: {
      title: 'RetroWeb XP — Интерактивная 3D-комната и музей ретро-веба',
      description: 'Интерактивный 3D-арт-проект и музей старого веба: уютная комната, ЭЛТ-монитор с Windows XP, пародии на культовые сайты США 90-х и 2000-х в IE6, синтезатор и Сапёр.',
      ogTitle: 'RetroWeb XP — Интерактивная 3D-комната и музей ретро-веба',
      ogDescription: 'Интерактивная 3D-квартира с работающим ПК на Windows XP, собственным WebGL1-движком, процедурным синтезом звука и ретро-сайтами США. Чистый код, 0 зависимостей.'
    }
  };

  function normalizeLang(raw) {
    if (!raw) return null;
    var s = String(raw).toLowerCase().trim();
    if (s === 'en' || s === 'ru') return s;
    return null;
  }

  function detectInitialLang() {
    var m = qs.match(/[?&]lang=([a-zA-Z]+)/);
    var qLang = m ? normalizeLang(m[1]) : null;
    if (qLang) return qLang;

    if (!isDemoQuery) {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          var raw = window.localStorage.getItem(STORAGE_KEY);
          if (raw) {
            var data = JSON.parse(raw);
            var saved = data && normalizeLang(data.lang);
            if (saved) return saved;
          }
        }
      } catch (e) {}
    }
    return 'en';
  }

  function persistLang(lang) {
    if (isDemoQuery) return;
    if (window.App.XPState && typeof window.App.XPState.saveState === 'function') {
      window.App.XPState.saveState();
      return;
    }
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      var raw = window.localStorage.getItem(STORAGE_KEY);
      var data = raw ? JSON.parse(raw) : {};
      if (!data || typeof data !== 'object') data = {};
      data.lang = lang;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function applyDocumentMeta() {
    if (typeof document === 'undefined') return;
    var m = META[currentLang] || META.en;
    if (document.documentElement) {
      document.documentElement.lang = currentLang;
    }
    document.title = m.title;
    var descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', m.description);
    var ogTitleEl = document.querySelector('meta[property="og:title"]');
    if (ogTitleEl) ogTitleEl.setAttribute('content', m.ogTitle);
    var ogDescEl = document.querySelector('meta[property="og:description"]');
    if (ogDescEl) ogDescEl.setAttribute('content', m.ogDescription);
  }

  function getLang() {
    return currentLang;
  }

  function isRu() {
    return currentLang === 'ru';
  }

  function pick(enVal, ruVal) {
    return currentLang === 'ru' ? ruVal : enVal;
  }

  function onChange(fn) {
    if (typeof fn === 'function') {
      listeners.push(fn);
    }
  }

  function setLang(nextLang, opts) {
    var norm = normalizeLang(nextLang);
    if (!norm) return currentLang;
    var force = opts && opts.force;
    if (norm === currentLang && !force) return currentLang;
    currentLang = norm;
    applyDocumentMeta();
    if (!(opts && opts.skipSave)) {
      persistLang(currentLang);
    }
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](currentLang);
      } catch (e) {}
    }
    return currentLang;
  }

  function toggleLang() {
    return setLang(currentLang === 'en' ? 'ru' : 'en');
  }

  currentLang = detectInitialLang();
  applyDocumentMeta();

  return {
    getLang: getLang,
    isRu: isRu,
    pick: pick,
    setLang: setLang,
    toggleLang: toggleLang,
    onChange: onChange,
    applyDocumentMeta: applyDocumentMeta
  };
})();
