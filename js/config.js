window.App = window.App || {};

// =========================================================================
// ===== ЗАПОЛНИТЬ =====
// Единственное место для ваших реальных данных (контакты, имя, проект, сайт).
// Остальные модули (3D-блокнот, ссылки в XP, Telegram) читают отсюда.
// =========================================================================
(function () {
  var PROFILE = {
    developerName: 'Креативный веб-разработчик',  // ЗАПОЛНИТЬ: ваше имя или роль (RU)
    developerNameEn: 'Creative Web Developer',    // ЗАПОЛНИТЬ: your name or role (EN)
    brandTitle: 'RetroWeb XP',                    // ЗАПОЛНИТЬ: название проекта / витрины
    telegram: '@your_webdev_tg',                  // ЗАПОЛНИТЬ: ваш Telegram-ник
    email: 'hello@webdev-studio.ru',              // ЗАПОЛНИТЬ: ваш Email
    github: 'github.com/your-webdev',             // ЗАПОЛНИТЬ: ваш GitHub
    phone: '+7 (999) 123-45-67',                  // ЗАПОЛНИТЬ: опционально
    siteUrl: 'https://webdev-studio.ru'           // ЗАПОЛНИТЬ: адрес вашего сайта
  };

  function normalizeTelegramHandle(raw) {
    var clean = String(raw || '').replace(/^https?:\/\/t\.me\//i, '').replace(/^@+/, '').trim();
    return clean || 'your_webdev_tg';
  }

  function getTelegramHandle() {
    return '@' + normalizeTelegramHandle(PROFILE.telegram);
  }

  function getTelegramUrl(text) {
    var base = 'https://t.me/' + encodeURIComponent(normalizeTelegramHandle(PROFILE.telegram));
    if (text) {
      return base + '?text=' + encodeURIComponent(String(text));
    }
    return base;
  }

  function normalizeUrlHref(raw, fallback) {
    var s = String(raw || '').trim();
    if (!s) return fallback || 'https://github.com/';
    return /^https?:\/\//i.test(s) ? s : ('https://' + s);
  }

  // Массив contacts строится из PROFILE: contacts[0] ВСЕГДА Telegram.
  var contacts = [
    { label: 'Telegram', value: getTelegramHandle(), href: getTelegramUrl() },
    { label: 'Email', value: PROFILE.email, href: 'mailto:' + PROFILE.email },
    { label: 'GitHub', value: PROFILE.github, href: normalizeUrlHref(PROFILE.github, 'https://github.com/') },
    { label: 'Website', value: PROFILE.siteUrl, href: normalizeUrlHref(PROFILE.siteUrl, 'https://example.com/') }
  ];

  var LOCALES = {
    en: {
      developerName: PROFILE.developerNameEn,
      contactLabels: ['Telegram', 'Email', 'GitHub', 'Website'],
      shortcutLabel: 'Project Showcase',
      windowTitle: PROFILE.brandTitle + ' — 3D Room & US Retro-Web Museum',
      availability: 'Pure Vanilla JS • 0 Dependencies • Works Offline',
      heroHeadline: 'A cozy 3D time capsule of the late-90s & early-2000s web',
      heroSubtext:
        'Everything around you — the snowy courtyard outside, the warm desk lamp, the 5-track chiptune synthesizer, and this dual-layer Windows XP desktop running classic American retro web parodies in IE 6 — is coded from scratch with zero external libraries.',
      metrics: [
        { value: '0 KB', label: 'External libraries' },
        { value: '60 FPS', label: 'Custom WebGL1 + 2D' },
        { value: '5 Tracks', label: 'Web Audio synth' },
        { value: '8 Secrets', label: 'Hidden in the room' }
      ],
      advantages: [
        {
          title: 'Custom WebGL1 Engine & Software Fallback',
          text: 'Hand-built matrix math, ordered Bayer 4×4 dithering, dynamic lighting from the lamp, garland, CRT, and Rubin TV, offscreen FBO picking, plus a Canvas2D 3D fallback.'
        },
        {
          title: 'Dual-Layer Windows XP Desktop',
          text: 'Runs simultaneously as a live 960×720 procedural Canvas texture mapped onto the curved 3D CRT glass and as an interactive fullscreen DOM desktop when zoomed in.'
        },
        {
          title: '100% Procedural Web Audio Synthesizer',
          text: 'Zero MP3/WAV files: a 5-track lookahead chiptune & synthwave sequencer with real-time FFT spectrum, PC fan hum, CRT buzz, winter wind, clock ticks, and Barsik\'s purr.'
        },
        {
          title: 'US Retro-Web Museum Inside IE 6 (1996–2002)',
          text: 'Open Internet Explorer 6 to surf four interactive, affectionate parodies of classic American web culture: GeoCities \'99, Craigsboard, Ask Reginaldo, and Space Hamster Jam.'
        }
      ],
      cases: [
        {
          id: 'geocities',
          demoType: 'geocities',
          retroUrl: 'http://www.geocities.ws/SiliconValley/Byte/1999/',
          title: "~*~ CyberBob's Radical Homepage '99 ~*~",
          category: 'GeoCities Parody • Personal Page (1999)',
          result: 'Under Construction Since May 1999',
          gradient: 'linear-gradient(135deg, #090d2e 0%, #1d1159 52%, #b8860b 100%)',
          desc: 'A loving homage to 1999 SiliconValley homesteads: starry navy wallpaper, yellow-and-black UNDER CONSTRUCTION tape, blinking MIDI toggle, interactive Guestbook, and a WebRing bar.',
          tags: ['1999', 'GeoCities', '<MARQUEE>', 'Guestbook', 'WebRing']
        },
        {
          id: 'craigsboard',
          demoType: 'craigsboard',
          retroUrl: 'http://sfbay.craigsboard.org/eby/sys/',
          title: 'craigsboard: sf bay area classifieds (2002)',
          category: 'Craigslist Parody • Plain HTML (2002)',
          result: 'Zero CSS Bloat • 100% Blue Underlined Links',
          gradient: 'linear-gradient(135deg, #3b2d54 0%, #551a8b 52%, #7a6b94 100%)',
          desc: 'Brutalist early-2000s Bay Area community board in Times New Roman: filterable plain-text listings for a 78-lb slightly haunted CRT, a missing PS/2 mouse ball, and 52x CD-R spindles.',
          tags: ['2002', 'Classifieds', 'Times New Roman', '#0000EE', 'Bay Area']
        },
        {
          id: 'askbutler',
          demoType: 'askbutler',
          retroUrl: 'http://www.askbutler.com/main/ask.asp',
          title: 'Ask Reginaldo! — The Polite Web Butler (2000)',
          category: 'Ask Jeeves & Yahoo Parody • Portal (2000)',
          result: 'Ask Burning Y2K Questions in Plain English',
          gradient: 'linear-gradient(135deg, #6e1a1a 0%, #9e3d16 52%, #d49b27 100%)',
          desc: 'Before modern search, you typed full polite questions to a tuxedoed butler! Ask Reginaldo how to remove BonziBuddy, why Mom\'s phone killed your 99% Napster download, or browse the Y2K directory.',
          tags: ['2000', 'Web Portal', 'Butler Q&A', 'Directory', 'Y2K']
        },
        {
          id: 'hamsterjam',
          demoType: 'hamsterjam',
          retroUrl: 'http://www.hamsterjam98.com/jam/index.htm',
          title: "SPACE HAMSTER JAM '98 — Cosmic Dance Arena",
          category: 'Space Jam & Hampster Dance Parody (1998)',
          result: '1996 Orbiting Planets + 1998 Turbo Hamsters',
          gradient: 'linear-gradient(135deg, #05020f 0%, #2a0a4a 48%, #d9381e 100%)',
          desc: 'Two 1990s legends collide: click colorful planets orbiting on a pitch-black 1996 starfield, crank the bouncing hamster chorus line to 2X Turbo speed, and dodge the fake 3D Pipes screensaver!',
          tags: ['1996–1998', 'Planet Orbit', 'Hamster Dance', 'Starfield', '#1337']
        }
      ],
      skills: [
        { name: 'Vanilla JavaScript (ES5/ES6+) & State Architecture', pct: 96 },
        { name: 'WebGL1, Custom GLSL Shaders & 3D Math', pct: 92 },
        { name: 'Procedural 2D Canvas & Pixel/Retro UI Rendering', pct: 95 },
        { name: 'Web Audio API Synthesis & Real-Time Sequencers', pct: 90 },
        { name: 'HTML5, CSS3 & Zero-Dependency Responsive Layouts', pct: 97 },
        { name: 'Creative Direction, Diegetic UX & Retro Nostalgia', pct: 94 }
      ],
      workflow: [
        { step: '1. 3D Room & Shaders', text: 'Low-poly room & snowy courtyard rendered in custom WebGL1 with split fog, Fresnel CRT glass, Bayer 4×4 dithering, and Contact AO.' },
        { step: '2. Procedural Textures', text: 'Every carpet ornament, wallpaper damask, birch bark, cat tabby coat, and 5-channel Rubin-714 TV screen is drawn in code via Canvas2D.' },
        { step: '3. Web Audio Synth', text: 'Lookahead step sequencer drives 4 chiptune/synthwave tracks + 1 secret CD bonus track alongside spatial stereo room ambience.' },
        { step: '4. Dual-Layer XP & IE 6', text: 'One shared XPState powers both the 960×720 3D monitor texture and the fullscreen DOM desktop with Winamp, Minesweeper, and IE 6.' }
      ]
    },
    ru: {
      developerName: PROFILE.developerName,
      contactLabels: ['Telegram', 'Почта (Email)', 'GitHub', 'Сайт'],
      shortcutLabel: 'О проекте',
      windowTitle: PROFILE.brandTitle + ' — 3D-комната и музей ретро-веба США',
      availability: 'Чистый Vanilla JS • 0 зависимостей • Работает офлайн',
      heroHeadline: 'Уютная 3D-капсула времени и веба рубежа 1998–2004 годов',
      heroSubtext:
        'Всё вокруг — зимний двор за окном, тёплый свет лампы, 5-трековый синтезатор в колонках и эта двуслойная Windows XP с пародиями на культовые американские сайты в IE 6 — написано вручную на чистом коде без единой внешней библиотеки.',
      metrics: [
        { value: '0 КБ', label: 'Внешних библиотек' },
        { value: '60 FPS', label: 'Свой WebGL1 + 2D' },
        { value: '5 треков', label: 'Синтез Web Audio' },
        { value: '8 секретов', label: 'Спрятано в комнате' }
      ],
      advantages: [
        {
          title: 'Собственный 3D-движок WebGL1 + 2D-фолбэк',
          text: 'Самописная матричная математика, Bayer 4×4 дизеринг, динамический свет от лампы, гирлянды, ЭЛТ и ТВ «Рубин», FBO color-picking и программный Canvas2D-рендер.'
        },
        {
          title: 'Двуслойная Windows XP на ЭЛТ-мониторе',
          text: 'ОС живёт одновременно как честная текстура 960×720 на выпуклом стекле 3D-монитора и как полноэкранный DOM-рабочий стол при приближении камеры.'
        },
        {
          title: '100% процедурный звук на Web Audio API',
          text: 'Ни одного аудиофайла: секвенсор на 5 треков с живым FFT-спектром в Winamp, шум кулера ПК, гул кинескопа, вьюга за окном, часы «Маяк» и мурчание Барсика.'
        },
        {
          title: 'Музей ретро-веба США в браузере IE 6 (1996–2002)',
          text: 'Откройте Internet Explorer 6, чтобы полистать 4 интерактивные пародии на легенды старого интернета: GeoCities \'99, Craigsboard, Ask Reginaldo и Space Hamster Jam.'
        }
      ],
      cases: [
        {
          id: 'geocities',
          demoType: 'geocities',
          retroUrl: 'http://www.geocities.ws/SiliconValley/Byte/1999/',
          title: "~*~ Крутая Страничка КиберБоба '99 ~*~",
          category: 'Пародия GeoCities • Хоумпейдж (1999)',
          result: 'В разработке (Under Construction) с мая 1999',
          gradient: 'linear-gradient(135deg, #090d2e 0%, #1d1159 52%, #b8860b 100%)',
          desc: 'Любовный оммаж личным страничкам GeoCities района SiliconValley: звёздное небо, чёрно-жёлтая лента UNDER CONSTRUCTION, кнопка MIDI, живая Гостевая книга и кольцо сайтов WebRing.',
          tags: ['1999', 'GeoCities', '<MARQUEE>', 'Гостевая', 'WebRing']
        },
        {
          id: 'craigsboard',
          demoType: 'craigsboard',
          retroUrl: 'http://sfbay.craigsboard.org/eby/sys/',
          title: 'craigsboard: доска объявлений sf bay area (2002)',
          category: 'Пародия Craigslist • Чистый HTML (2002)',
          result: 'Ноль лишнего CSS • Только синие ссылки #0000EE',
          gradient: 'linear-gradient(135deg, #3b2d54 0%, #551a8b 52%, #7a6b94 100%)',
          desc: 'Аскетичная калифорнийская барахолка начала 2000-х шрифтом Times New Roman: даром 35-кг ЭЛТ-монитор с привидениями, поиск шарика для мыши PS/2 и шпиндель болванок CD-R.',
          tags: ['2002', 'Объявления', 'Times New Roman', '#0000EE', 'Bay Area']
        },
        {
          id: 'askbutler',
          demoType: 'askbutler',
          retroUrl: 'http://www.askbutler.com/main/ask.asp',
          title: 'Ask Reginaldo! — Вежливый веб-дворецкий (2000)',
          category: 'Пародия Ask Jeeves и Yahoo • Портал (2000)',
          result: 'Ответы дворецкого на главные вопросы Y2K',
          gradient: 'linear-gradient(135deg, #6e1a1a 0%, #9e3d16 52%, #d49b27 100%)',
          desc: 'На заре веба поисковику писали целыми вежливыми фразами! Спросите дворецкого Реджинальдо, как удалить фиолетовую гориллу BonziBuddy и почему мама сорвала закачку в Napster на 99%.',
          tags: ['2000', 'Веб-портал', 'Дворецкий', 'Каталог', 'Y2K']
        },
        {
          id: 'hamsterjam',
          demoType: 'hamsterjam',
          retroUrl: 'http://www.hamsterjam98.com/jam/index.htm',
          title: "SPACE HAMSTER JAM '98 — Космические Хомяки",
          category: 'Пародия Space Jam и Hampster Dance (1998)',
          result: 'Орбита планет 1996 + Турбо-хомяки 1998',
          gradient: 'linear-gradient(135deg, #05020f 0%, #2a0a4a 48%, #d9381e 100%)',
          desc: 'Встреча двух хитов интернета США 90-х: кликайте по неоновым планетам на чёрном звёздном фоне в духе Space Jam 1996 и разгоняйте хор танцующих хомяков до скорости 2X Turbo!',
          tags: ['1996–1998', 'Планеты 1996', 'Hamster Dance', 'Космос', '#1337']
        }
      ],
      skills: [
        { name: 'Vanilla JavaScript (ES5/ES6+) и архитектура состояния', pct: 96 },
        { name: 'WebGL1, шейдеры GLSL и 3D-математика с нуля', pct: 92 },
        { name: 'Процедурная графика Canvas 2D и ретро-интерфейсы', pct: 95 },
        { name: 'Синтез звука и секвенсоры на Web Audio API', pct: 90 },
        { name: 'HTML5, CSS3 и отзывчивая вёрстка без библиотек', pct: 97 },
        { name: 'Интерактивный UX, внимание к деталям и ретро-эстетика', pct: 94 }
      ],
      workflow: [
        { step: '1. 3D-сцена и шейдеры', text: 'Комната и зимний двор на собственном WebGL1 с раздельным туманом, френелем ЭЛТ-стекла, дизерингом Bayer 4×4 и Contact AO.' },
        { step: '2. Процедурные текстуры', text: 'Узоры ковра, обои, кора берёз, рыжий окрас Барсика и 5 каналов ТВ «Рубин-714» генерируются кодом на Canvas 2D.' },
        { step: '3. Синтезатор Web Audio', text: 'Шаговый lookahead-секвенсор играет 4 трека + секретный бонус с CD-диска вместе с пространственным эмбиентом комнаты.' },
        { step: '4. Двуслойная XP и IE 6', text: 'Единый стор XPState синхронизирует текстуру 960×720 на 3D-мониторе и полноэкранный DOM с Winamp, Сапёром и сайтами в IE 6.' }
      ]
    }
  };

  var cfg = {
    developerName: PROFILE.developerNameEn,
    brandTitle: PROFILE.brandTitle,
    siteUrl: PROFILE.siteUrl,
    shortcutLabel: '',
    windowTitle: '',
    availability: '',
    heroHeadline: '',
    heroSubtext: '',
    metrics: [],
    advantages: [],
    cases: [],
    skills: [],
    workflow: [],
    contacts: contacts,
    getTelegramHandle: getTelegramHandle,
    getTelegramUrl: getTelegramUrl,
    applyLocale: applyLocale
  };

  function applyLocale() {
    var lang = (window.App.I18n && window.App.I18n.getLang) ? window.App.I18n.getLang() : 'en';
    var pack = LOCALES[lang] || LOCALES.en;
    cfg.developerName = pack.developerName;
    cfg.shortcutLabel = pack.shortcutLabel;
    cfg.windowTitle = pack.windowTitle;
    cfg.availability = pack.availability;
    cfg.heroHeadline = pack.heroHeadline;
    cfg.heroSubtext = pack.heroSubtext;
    cfg.metrics = pack.metrics;
    cfg.advantages = pack.advantages;
    cfg.cases = pack.cases;
    cfg.skills = pack.skills;
    cfg.workflow = pack.workflow;
    for (var i = 0; i < contacts.length; i++) {
      if (pack.contactLabels[i]) {
        contacts[i].label = pack.contactLabels[i];
      }
    }
  }

  applyLocale();
  if (window.App.I18n && window.App.I18n.onChange) {
    window.App.I18n.onChange(applyLocale);
  }

  window.App.CONFIG = cfg;
})();
