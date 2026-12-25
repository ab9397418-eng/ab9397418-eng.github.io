window.App = window.App || {};

// Fullscreen Interactive Windows XP DOM layer (synced 1:1 with XPState)
window.App.XPDom = (function () {
  var root = null;
  var onZoomOutCallback = null;
  var lastRenderedSig = '';
  var lastBalloonId = 0;
  var balloonTimer = null;
  var clockInterval = null;
  var winampRaf = null;
  var layerObserver = null;
  var keydownBound = false;

  // Local fallback window stacking order (used if XPState.windowOrder is not present)
  var localWindowOrder = ['ie', 'winamp', 'notepad', 'minesweeper'];
  var prevVisibleWins = { ie: false, winamp: false, notepad: false, minesweeper: false };

  // Queued tray balloons when zoomProgress < 0.85 (fullscreen XP layer hidden)
  var balloonQueue = [];
  var lastMinesResetSeq = 0;

  function pick(enVal, ruVal) {
    return (window.App.I18n && window.App.I18n.pick) ? window.App.I18n.pick(enVal, ruVal) : enVal;
  }

  function getIeStatusText() {
    return ieStatusKey === 'refreshing'
      ? pick('Refreshing page...', 'Обновление страницы...')
      : pick('Done', 'Готово');
  }

  // Internet Explorer 6 ephemeral UI state
  var ieFavoritesOpen = true;
  var ieStatusKey = 'done';
  var ieStatusTimer = null;
  var ieHitCount = 4829;

  // Desktop context menu, wallpaper style, playful BSOD & 8/8 secrets celebration state
  var ctxMenu = null; // { x, y } | null
  var wallpaperStyle = 'bliss'; // 'bliss' | 'sunset' | 'night'
  var bsodOpen = false;
  var bsodTimer = null;
  var allSecretsCelebrated = false;

  // Interactive US Retro-Web ephemeral UI state
  var retroUi = {
    midiOn: false,
    guestbookEntries: [
      { author: 'xX_NeoMatrix99_Xx', date: '05/14/1999', msgEn: 'kewl site dude!! join my Starcraft Brood War clan!!', msgRu: 'крутой сайт чел!! го в наш клан по Starcraft Brood War!!' },
      { author: 'Sk8erBoi_CA', date: '05/15/1999', msgEn: 'first!!1! nice tables, works great on 56K!', msgRu: 'первый!!1! зачётные таблицы, на модеме 56K летает!' }
    ],
    guestbookPoolIdx: 0,
    cbFilter: 'all', // 'all' | 'free' | 'sys' | 'missed'
    cbExpandedId: 'crt',
    cbBestOf: { crt: true },
    butlerQIdx: 0,
    jamPlanetIdx: 0,
    hamsterTurbo: false,
    hamsterDances: 1337
  };

  var GUESTBOOK_POOL = [
    { author: 'DialUpKing_TX', date: '05/16/1999', msgEn: 'page loaded in only 42 seconds!! radical background stars!', msgRu: 'страничка загрузилась всего за 42 секунды!! звёзды огонь!' },
    { author: 'Barsik_The_Cat', date: '05/16/1999', msgEn: 'mrrrrp!! asdfghjkl; (walked across warm keyboard)', msgRu: 'мрррр!! фывапролдж (прошёлся лапами по тёплой клавиатуре)' },
    { author: 'Y2K_Prepper_OH', date: '05/17/1999', msgEn: 'stock up on floppy disks before Jan 1, 2000 bro!!', msgRu: 'запасайся дискетами 3.5" до 1 января 2000 года, бро!!' },
    { author: 'WinampLlama', date: '05/18/1999', msgEn: 'this homepage really whips the llama\'sisch!', msgRu: 'эта страничка реально качает через Winamp 2.95!' }
  ];

  var CB_LISTINGS = [
    {
      id: 'crt', cat: 'free',
      titleEn: 'May 12 - FREE: 21" Beige CRT Monitor — 78 lbs, slightly haunted - $0 (mission district)',
      titleRu: '12 мая - ДАРОМ: 21" ЭЛТ-монитор — весит 35 кг, слегка с привидениями - $0 (mission)',
      bodyEn: 'Crisp 1024×768 @ 85Hz. Makes a loud metallic BOING when you hit Degauss that scares my goldfish. Must carry down 3 flights of stairs yourself.',
      bodyRu: 'Сочные 1024×768 @ 85 Гц. При нажатии кнопки размагничивания издаёт такой ДЗЫНЬ, что пугаются рыбки в аквариуме. Самовынос с 4 этажа без лифта.'
    },
    {
      id: 'mouse', cat: 'sys',
      titleEn: 'May 12 - ISO: Hard-boiled egg yolk or 22mm rubber PS/2 mouse ball - $2 (berkeley)',
      titleRu: '12 мая - ИЩУ: Резиновый шарик для мыши PS/2 (или крутой желток 22 мм) - $2 (berkeley)',
      bodyEn: 'My roommate hid my mouse ball before tonight\'s Counter-Strike 1.5 clan match. Also trading lint scraped off the little plastic rollers.',
      bodyRu: 'Сосед спрятал шарик из моей мыши перед кланваром в Counter-Strike 1.5. Подойдёт стандартный серый шарик 22 мм, выручайте!'
    },
    {
      id: 'cdr', cat: 'sys',
      titleEn: 'May 11 - 100-pack Memorex CD-R 700MB spindle (47 left, 3 are coasters) - $8 (palo alto)',
      titleRu: '11 мая - Шпиндель болванок Memorex CD-R 700 МБ (осталось 47 шт.) - $8 (palo alto)',
      bodyEn: 'Burns at 52X MAX! Includes one slightly dried-out black Sharpie for writing "Road Trip Mix \'02" on the shiny side.',
      bodyRu: 'Пишутся на скорости 52X MAX! В подарок отдам чёрный маркер, чтобы подписывать «Летний микс 2002» и «Драйверы WinXP».'
    },
    {
      id: 'barsik', cat: 'free',
      titleEn: 'May 11 - Ginger cat named Barsik yells back at 56K dial-up modem - (sunset / window)',
      titleRu: '11 мая - Рыжий кот Барсик перекрикивает модем 56K при дозвоне - (у окна)',
      bodyEn: 'Not for sale — PSA only. Every time the modem goes KSHHH-BONG-EEEE, he harmonizes at 56,000 bps from the windowsill.',
      bodyRu: 'Кот не отдаётся, просто хвастаюсь! Каждый раз, когда модем шипит и пищит на всю квартиру, Барсик отвечает ему с подоконника на частоте 56 Кбит/с.'
    },
    {
      id: 'surge', cat: 'missed',
      titleEn: 'May 10 - You bought Surge soda & Windows XP box at CompUSA aisle 4 - (santa clara)',
      titleRu: '10 мая - Ты покупала газировку Surge и коробку Windows XP в CompUSA - (santa clara)',
      bodyEn: 'I was holding a can of compressed keyboard air and a 128MB USB flash drive ($99 on sale). Ping me on AIM if you like Winamp skins!',
      bodyRu: 'Я стоял у кассы с баллончиком сжатого воздуха для клавиатуры и флешкой аж на 128 МБ. Найдись в ICQ или AIM, обсудим скины для Winamp!'
    },
    {
      id: 'html', cat: 'sys',
      titleEn: 'May 10 - Dot-com startup seeks nested-table & spacer.gif guru - (soma)',
      titleRu: '10 мая - Дотком-стартап ищет гуру вложенных таблиц и spacer.gif - (soma)',
      bodyEn: 'Compensation: unlimited beanbag chairs and stock options! Must hate CSS floats and love 1×1 transparent GIFs.',
      bodyRu: 'Оплата: кресло-мешок, пицца и опционы! Требования: виртуозное владение прозрачным spacer.gif 1×1 и таблицами без CSS.'
    }
  ];

  var BUTLER_QA = [
    {
      qEn: 'How do I uninstall BonziBuddy? The purple gorilla knows my name.',
      qRu: 'Как удалить BonziBuddy? Фиолетовая горилла называет меня по имени.',
      aEn: 'Good heavens, sir! That purple primate now legally sublets 14% of your system tray. Offer him a virtual banana, boot into Safe Mode (F8), and pray.',
      aRu: 'Боже правый, сэр! Этот фиолетовый примат уже прописался в вашем системном трее. Предложите ему виртуальный банан, жмите F8 (Безопасный режим) и надейтесь на чудо.'
    },
    {
      qEn: 'Why did my 3-hour Napster MP3 download stop at 99%?',
      qRu: 'Почему песня в Napster качалась 3 часа и оборвалась на 99%?',
      aEn: 'My telemetry indicates someone in the kitchen picked up the landline phone to call Aunt Linda. Estimated 56K redial time: 48 minutes.',
      aRu: 'Моё расследование показало: на кухне сняли телефонную трубку, и модем издал прощальный писк. Повторный дозвон за последними 120 КБ займёт 48 минут.'
    },
    {
      qEn: 'Did my toaster survive the Y2K Millennium Bug?',
      qRu: 'Пережил ли мой тостер проблему 2000 года (Y2K)?',
      aEn: 'Splendid news! Your toaster believes the year is 1900, making your breakfast technically Edwardian, yet perfectly crispy.',
      aRu: 'Блестящие вести! Ваш тостер уверен, что на дворе 1 января 1900 года, однако хлеб поджаривает по-прежнему безупречно.'
    },
    {
      qEn: 'Is linkin_park_in_the_end.mp3.exe (18 KB) safe to run?',
      qRu: 'Безопасно ли запускать linkin_park_numb.mp3.exe весом 18 КБ?',
      aEn: 'I strongly advise restraint, sir! An 18-kilobyte .exe rarely contains Nu-Metal — unless you desire 37 new Internet Explorer toolbars.',
      aRu: 'Настоятельно советую воздержаться, сэр! В 18 килобайтах редко прячется рок-хит — зато легко помещаются 37 новых тулбаров для Internet Explorer.'
    },
    {
      qEn: 'Where are the 8 hidden secrets in this 3D apartment?',
      qRu: 'Где спрятаны все 8 секретов в этой 3D-комнате?',
      aEn: 'A true connoisseur checks ReadMe.txt, switches on the lamp and garland, inspects the PC\'s CD-ROM tray, reads the desk notebook, looks out the window, pets Barsik, and clears Minesweeper!',
      aRu: 'Истинный ценитель сверяется с ReadMe.txt: зажигает лампу и гирлянду, открывает лоток CD-ROM на ПК, читает блокнот на столе, глядит в окно, гладит Барсика и побеждает в Сапёре!'
    }
  ];

  var JAM_PLANETS = [
    {
      nameEn: '🪐 Lineup Nebula', nameRu: '🪐 Туманность Состава',
      textEn: '1996 Championship Roster: 5 Dancing Hamsters, 1 Ginger Cat (Barsik), and a 56K Modem Referee.',
      textRu: 'Состав сезона 1996: 5 космических хомяков, рыжий кот Барсик на воротах и судья с модемом 56K.'
    },
    {
      nameEn: '🏀 Lunar Court', nameRu: '🏀 Лунный Корт',
      textEn: 'HTML Frameset Arena: Built in November 1996 with <TABLE>, <MAP>, and zero stylesheets!',
      textRu: 'Арена HTML-фреймов: построена в ноябре 1996 года на тегах <TABLE> и <AREA> без единого CSS-файла!'
    },
    {
      nameEn: '💿 B-Ball Jukebox', nameRu: '💿 Космо-Саундтрек',
      textEn: '9-second 8-bit WAV loop repeating forever in glorious 22kHz mono!',
      textRu: '9-секундный WAV-луп 22 кГц моно, зацикленный до скончания Вселенной!'
    },
    {
      nameEn: '👽 Holo-Press Box', nameRu: '👽 Пресс-Бокс 1996',
      textEn: 'Breaking News: Netscape 3.0 Gold declared official browser of the Intergalactic Jam!',
      textRu: 'Срочно в номер: Netscape 3.0 признан официальным браузером Межгалактического Джема!'
    },
    {
      nameEn: '🌌 Souvenir Vault', nameRu: '🌌 Лавка Сувениров',
      textEn: 'Free downloadable 640×480 tiled starfield wallpaper (BMP, 900 KB — allow 6 mins on 28.8K).',
      textRu: 'Скачать обои 640×480 .BMP (900 КБ — всего 6 минут ожидания на модеме 28.8K!).'
    },
    {
      nameEn: '🚀 Stellar Map', nameRu: '🚀 Карта Галактики',
      textEn: 'Coordinates locked: SiliconValley/1999 -> Craigsboard/2002 -> AskButler/2000!',
      textRu: 'Координаты заданы: SiliconValley/1999 -> Craigsboard/2002 -> AskButler/2000!'
    }
  ];

  // Classic 9x9 Minesweeper state (10 mines, safe first click)
  var MS_ROWS = 9, MS_COLS = 9, MS_MINES = 10;
  var ms = null;
  var msTimerInt = null;

  function syncMinesToState() {
    var XP = window.App.XPState;
    if (XP && typeof XP.setMinesState === 'function' && ms) {
      XP.setMinesState(Math.max(0, MS_MINES - ms.flags), ms.seconds, ms.status);
    }
  }

  function stopMinesTimer() {
    if (msTimerInt) {
      clearInterval(msTimerInt);
      msTimerInt = null;
    }
  }

  function startMinesTimerIfNeeded(st) {
    if (!ms || ms.status !== 'playing' || !ms.placed) {
      stopMinesTimer();
      return;
    }
    if (!st || st.screenMode !== 'desktop' || !st.minesOpen || st.minesMinimized) {
      stopMinesTimer();
      return;
    }
    if (!msTimerInt) {
      msTimerInt = setInterval(function () {
        var curSt = window.App.XPState.state;
        if (!curSt || curSt.screenMode !== 'desktop' || !curSt.minesOpen || curSt.minesMinimized) {
          stopMinesTimer();
          return;
        }
        if (ms.status === 'playing' && ms.placed) {
          ms.seconds = Math.min(999, ms.seconds + 1);
          syncMinesToState();
          var tEl = root && root.querySelector('#ms-timer');
          if (tEl) tEl.textContent = String(ms.seconds).padStart(3, '0');
        } else {
          stopMinesTimer();
        }
      }, 1000);
    }
  }

  function resetMinesweeper() {
    var cells = [];
    for (var i = 0; i < MS_ROWS * MS_COLS; i++) {
      cells.push({ mine: false, open: false, flag: false, count: 0, hit: false });
    }
    ms = {
      cells: cells,
      placed: false,
      status: 'playing', // 'playing' | 'won' | 'lost'
      flags: 0,
      opened: 0,
      seconds: 0
    };
    stopMinesTimer();
    syncMinesToState();
  }
  resetMinesweeper();

  function placeMines(safeIdx) {
    var safeR = Math.floor(safeIdx / MS_COLS), safeC = safeIdx % MS_COLS;
    var placed = 0;
    while (placed < MS_MINES) {
      var idx = Math.floor(Math.random() * MS_ROWS * MS_COLS);
      var r = Math.floor(idx / MS_COLS), c = idx % MS_COLS;
      if (ms.cells[idx].mine) continue;
      if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
      ms.cells[idx].mine = true;
      placed++;
    }
    for (var i = 0; i < ms.cells.length; i++) {
      if (ms.cells[i].mine) continue;
      var rr = Math.floor(i / MS_COLS), cc = i % MS_COLS, cnt = 0;
      for (var dr = -1; dr <= 1; dr++) {
        for (var dc = -1; dc <= 1; dc++) {
          var nr = rr + dr, nc = cc + dc;
          if (nr >= 0 && nr < MS_ROWS && nc >= 0 && nc < MS_COLS && ms.cells[nr * MS_COLS + nc].mine) cnt++;
        }
      }
      ms.cells[i].count = cnt;
    }
    ms.placed = true;
    startMinesTimerIfNeeded(window.App.XPState.state);
  }

  function revealCell(idx) {
    if (ms.status !== 'playing') return;
    var cell = ms.cells[idx];
    if (cell.open || cell.flag) return;
    if (!ms.placed) placeMines(idx);

    if (cell.mine) {
      cell.open = true;
      cell.hit = true;
      ms.status = 'lost';
      stopMinesTimer();
      for (var i = 0; i < ms.cells.length; i++) {
        if (ms.cells[i].mine) ms.cells[i].open = true;
      }
      syncMinesToState();
      if (window.App.Audio.playMineBoom) window.App.Audio.playMineBoom();
      return;
    }

    var queue = [idx];
    while (queue.length > 0) {
      var cur = queue.shift();
      var cObj = ms.cells[cur];
      if (cObj.open || cObj.flag) continue;
      cObj.open = true;
      ms.opened++;
      if (cObj.count === 0) {
        var r = Math.floor(cur / MS_COLS), c = cur % MS_COLS;
        for (var dr = -1; dr <= 1; dr++) {
          for (var dc = -1; dc <= 1; dc++) {
            var nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < MS_ROWS && nc >= 0 && nc < MS_COLS) {
              var nIdx = nr * MS_COLS + nc;
              if (!ms.cells[nIdx].open && !ms.cells[nIdx].mine) queue.push(nIdx);
            }
          }
        }
      }
    }

    if (ms.opened >= MS_ROWS * MS_COLS - MS_MINES) {
      ms.status = 'won';
      stopMinesTimer();
      syncMinesToState();
      if (window.App.Audio.playMineWin) window.App.Audio.playMineWin();
      window.App.XPState.markSecret('minesWin');
      showBalloon(pick(
        'Minesweeper cleared in ' + ms.seconds + 's! Room secret checked off in ReadMe.txt.',
        'Победа в Сапёре за ' + ms.seconds + ' сек! Секрет отмечен в ReadMe.txt.'
      ));
    } else {
      syncMinesToState();
      window.App.Audio.playXpClick();
    }
  }

  function countSecrets(sf) {
    var keys = ['lamp', 'pc', 'garland', 'notepad', 'window', 'cat', 'cd', 'minesWin'];
    var cnt = 0;
    if (!sf) return { found: 0, total: keys.length };
    for (var i = 0; i < keys.length; i++) {
      if (sf[keys[i]]) cnt++;
    }
    return { found: cnt, total: keys.length };
  }

  function pushLocalOrder(appId) {
    if (!appId) return;
    var idx = localWindowOrder.indexOf(appId);
    if (idx !== -1) localWindowOrder.splice(idx, 1);
    localWindowOrder.push(appId);
  }

  function bringWindowToFront(appId) {
    if (!appId) return;
    var XP = window.App.XPState;
    var order = (XP.state && Array.isArray(XP.state.windowOrder) && XP.state.windowOrder.length)
      ? XP.state.windowOrder
      : localWindowOrder;
    if (XP.state.activeWindow === appId && order[order.length - 1] === appId) {
      return;
    }
    pushLocalOrder(appId);
    if (typeof XP.bringToFront === 'function') {
      XP.bringToFront(appId);
    } else if (XP.state.activeWindow !== appId) {
      XP.focusApp(appId);
    }
  }

  function getWindowZIndex(appId, st) {
    var order = (st && Array.isArray(st.windowOrder) && st.windowOrder.length)
      ? st.windowOrder
      : localWindowOrder;
    var idx = order.indexOf(appId);
    var base = 30 + (idx >= 0 ? idx * 2 : 0);
    if (st && st.activeWindow === appId) base += 1;
    return base;
  }

  function triggerBsod() {
    var XP = window.App.XPState;
    if (XP.state.startMenuOpen) XP.toggleStartMenu(false);
    ctxMenu = null;
    bsodOpen = true;
    clearTimeout(bsodTimer);
    if (window.App.Audio && window.App.Audio.playXpDing) window.App.Audio.playXpDing();
    bsodTimer = setTimeout(function () {
      closeBsod();
    }, 3000);
    render();
  }

  function closeBsod() {
    if (!bsodOpen) return;
    bsodOpen = false;
    clearTimeout(bsodTimer);
    bsodTimer = null;
    render();
  }

  function isLayerHidden() {
    if (!root) return true;
    if (root.style.visibility === 'hidden') return true;
    try {
      return window.getComputedStyle(root).visibility === 'hidden';
    } catch (e) {
      return false;
    }
  }

  function getDesktopMetrics() {
    var desk = root && root.querySelector('#xp-desktop');
    var w = (desk && desk.clientWidth) ? desk.clientWidth : (window.innerWidth || 1280);
    var h = (desk && desk.clientHeight) ? desk.clientHeight : Math.max(360, (window.innerHeight || 720) - 36);
    return { w: w, h: h };
  }

  function formatClock() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getTelegramUrl(text) {
    var cfg = window.App.CONFIG;
    if (cfg && typeof cfg.getTelegramUrl === 'function') {
      return cfg.getTelegramUrl(text);
    }
    var raw = (cfg && cfg.contacts && cfg.contacts[0]) ? cfg.contacts[0].value : '@your_webdev_tg';
    var handle = raw.replace(/^@/, '').trim();
    return 'https://t.me/' + encodeURIComponent(handle) + (text ? ('?text=' + encodeURIComponent(text)) : '');
  }

  function displayBalloonNow(msg) {
    if (!root) return;
    var existing = root.querySelector('#xp-balloon');
    if (existing) existing.remove();
    var el = document.createElement('div');
    el.id = 'xp-balloon';
    el.innerHTML = '<strong>Windows XP</strong><br>' + escapeHtml(msg);
    root.appendChild(el);
    clearTimeout(balloonTimer);
    balloonTimer = setTimeout(function () {
      if (el.parentNode) el.remove();
      balloonTimer = null;
      if (balloonQueue.length > 0 && !isLayerHidden()) {
        displayBalloonNow(balloonQueue.shift());
      }
    }, 3400);
  }

  function flushBalloonQueue() {
    if (!root || isLayerHidden() || balloonQueue.length === 0) return;
    if (balloonTimer) return;
    displayBalloonNow(balloonQueue.shift());
  }

  function showBalloon(msg) {
    if (!msg) return;
    if (!root || isLayerHidden()) {
      if (balloonQueue[balloonQueue.length - 1] !== msg) {
        balloonQueue.push(msg);
      }
      return;
    }
    displayBalloonNow(msg);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        window.App.Audio.playXpDing();
        showBalloon(pick('Copied to clipboard: ', 'Скопировано в буфер обмена: ') + text.slice(0, 48));
      }).catch(function () {
        fallbackCopy(text);
      });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
    window.App.Audio.playXpDing();
    showBalloon(pick('Copied: ', 'Скопировано: ') + text.slice(0, 48));
  }

  function renderMinesGridHtml() {
    var html = '';
    for (var i = 0; i < ms.cells.length; i++) {
      var c = ms.cells[i];
      var cls = 'ms-cell';
      var txt = '';
      if (c.open) {
        cls += ' open';
        if (c.mine) {
          txt = '💣';
          if (c.hit) cls += ' mine-hit';
        } else if (c.count > 0) {
          txt = String(c.count);
          cls += ' ms-n' + c.count;
        }
      } else if (c.flag) {
        txt = '🚩';
      }
      html += '<button type="button" class="' + cls + '" data-ms-idx="' + i + '">' + txt + '</button>';
    }
    return html;
  }

  function findIeCase(st) {
    var cfg = window.App.CONFIG;
    if (!cfg || !cfg.cases || !cfg.cases.length) return null;
    for (var i = 0; i < cfg.cases.length; i++) {
      if (cfg.cases[i].id === st.ieCaseId) return cfg.cases[i];
    }
    return cfg.cases[0];
  }

  function renderRetro2004SiteHtml(caseItem, st) {
    if (!caseItem) return '<div class="retro2004-page"><p>' + pick('Page Not Found (HTTP 404)', 'Страница не найдена (HTTP 404)') + '</p></div>';
    var dtype = caseItem.demoType || 'geocities';
    var hitNum = dtype === 'geocities' ? (42069 + Math.max(0, ieHitCount - 4829)) : ieHitCount;
    var hitStr = String(hitNum).padStart(6, '0');
    var pageCls = 'retro2004-page';
    var mainContent = '';

    if (dtype === 'geocities') {
      pageCls = 'retro2004-page retro-page-geocities';
      var gcMarquee = pick(
        '*** WELCOME TO MY CYBERSPACE ZONE!! *** DO NOT RIGHT-CLICK OR STEAL MY GIFS *** MOM PLEASE DO NOT PICK UP THE PHONE I AM ON 56K *** ',
        '*** ДОБРО ПОЖАЛОВАТЬ В МОЙ КИБЕРПРОСТОР!! *** НЕ ВОРУЙТЕ МОИ ГИФКИ *** МАМ НЕ БЕРИ ТРУБКУ Я В ИНТЕРНЕТЕ ПО МОДЕМУ 56K *** '
      );
      var gbHtml = retroUi.guestbookEntries.map(function (entry) {
        return '<div class="gc-gb-entry">[' + escapeHtml(entry.date) + '] <strong>' + escapeHtml(entry.author) + ':</strong> ' + escapeHtml(pick(entry.msgEn, entry.msgRu)) + '</div>';
      }).join('');
      mainContent =
        '<div class="gc-construction"><span>' + pick('🚧 UNDER CONSTRUCTION — PARDON OUR DUST! (LAST UPDATED: 05/14/1999) 🚧', '🚧 СТРАНИЦА В РАЗРАБОТКЕ (UNDER CONSTRUCTION С 14.05.1999)! 🚧') + '</span></div>' +
        '<div class="gc-header">' +
          '<div class="retro2004-title-row" style="justify-content:center">' +
            '<h2>' + escapeHtml(pick("~*~ CyberBob's Radical Homepage '99 ~*~", "~*~ Крутая Страничка КиберБоба '99 ~*~")) + '</h2>' +
            '<span class="retro2004-blink">HTML 3.2!</span>' +
          '</div>' +
          '<div class="gc-sub">' + pick('SiliconValley/Byte/1999 • Best viewed at 800×600 in 16-bit High Color', 'SiliconValley/Byte/1999 • Лучше смотрится при 800×600 (16-бит цвет)') + '</div>' +
        '</div>' +
        '<div class="retro2004-marquee gc-marquee"><span>' + escapeHtml(gcMarquee + gcMarquee) + '</span></div>' +
        '<table class="gc-table">' +
          '<tr>' +
            '<td style="width:170px">' +
              pick('<strong>⚡ CyberBob\'s Rig:</strong><br>• Pentium II 350MHz<br>• 64MB PC100 RAM<br>• 3dfx Voodoo2 12MB<br>• USRobotics 56K<br>• Fuel: Surge Soda', '<strong>⚡ Мой Комп:</strong><br>• Pentium II 350 МГц<br>• 64 МБ ОЗУ<br>• 3dfx Voodoo2 12 МБ<br>• Модем 56K v.90<br>• Напиток: Surge') +
              '<div style="margin-top:10px"><button type="button" class="gc-btn" data-gc-midi="1">' + pick('♪ BGM.MID: ', '♪ МУЗЫКА.MID: ') + (st.speakersOn ? 'ON' : 'OFF') + '</button></div>' +
            '</td>' +
            '<td>' +
              '<p style="margin:0 0 8px">' + pick('Yo!! Welcome to my personal homepage! Between homework and Quake II LAN parties, I hand-code HTML in Notepad. Check out my favorite bookmarks or sign my Guestbook below!', 'Йоу!! Привет на моей домашней страничке! Между уроками и катками в Quake II я пишу HTML вручную в Блокноте. Зацените мои крутые ссылки и черканите в Гостевую книгу!') + '</p>' +
              '<div style="margin-bottom:8px"><strong>' + pick('Cool Links:', 'Крутые ссылки:') + '</strong> ' +
                '<button type="button" class="retro2004-link-btn" data-ie-goto="craigsboard">craigsboard.org</button> • ' +
                '<button type="button" class="retro2004-link-btn" data-ie-goto="askbutler">askbutler.com</button> • ' +
                '<button type="button" class="retro2004-link-btn" data-ie-goto="hamsterjam">hamsterjam98.com</button>' +
              '</div>' +
              '<div class="gc-guestbook">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px">' +
                  '<strong>' + pick('📖 Guestbook (CGI-BIN):', '📖 Гостевая книга (CGI-BIN):') + '</strong>' +
                  '<button type="button" class="gc-btn" data-retro-guestbook="1">' + pick('✍️ Sign My Guestbook!', '✍️ Подписать Гостевую!') + '</button>' +
                '</div>' +
                gbHtml +
              '</div>' +
            '</td>' +
          '</tr>' +
        '</table>' +
        '<div class="gc-webring">' +
          '<button type="button" class="retro2004-link-btn" data-ie-goto="hamsterjam">' + pick('[◄ Prev]', '[◄ Назад]') + '</button>' +
          '<span>SiliconValley Homestead WebRing (#42)</span>' +
          '<button type="button" class="retro2004-link-btn" data-ie-goto="craigsboard">' + pick('[Next ►]', '[Далее ►]') + '</button>' +
        '</div>';
    } else if (dtype === 'craigsboard') {
      pageCls = 'retro2004-page retro-page-craigsboard';
      var filtered = CB_LISTINGS.filter(function (item) {
        return retroUi.cbFilter === 'all' || item.cat === retroUi.cbFilter;
      });
      var rowsHtml = filtered.map(function (item) {
        var expanded = retroUi.cbExpandedId === item.id;
        var isBest = !!retroUi.cbBestOf[item.id];
        return (
          '<div class="cb-row">' +
            '<button type="button" class="cb-link ' + (expanded ? 'visited' : '') + '" data-cb-toggle="' + escapeHtml(item.id) + '">' + escapeHtml(pick(item.titleEn, item.titleRu)) + '</button>' +
            (isBest ? '<span class="cb-best-badge">[★ best-of]</span>' : '') +
            (expanded ? (
              '<div class="cb-body">' +
                '<p style="margin:0 0 6px">' + escapeHtml(pick(item.bodyEn, item.bodyRu)) + '</p>' +
                '<div style="display:flex;flex-wrap:wrap;gap:10px">' +
                  '<button type="button" class="cb-link" data-cb-reply="' + escapeHtml(item.id) + '">[✉ reply to: anon-2002@craigsboard.org]</button>' +
                  '<button type="button" class="cb-link" data-cb-best="' + escapeHtml(item.id) + '">' + (isBest ? '[★ remove best-of]' : '[★ best-of-craigsboard]') + '</button>' +
                '</div>' +
              '</div>'
            ) : '') +
          '</div>'
        );
      }).join('');
      mainContent =
        '<div class="cb-layout">' +
          '<div class="cb-sidebar">' +
            '<h2 class="cb-logo">craigsboard</h2>' +
            '<div style="color:#555;margin-bottom:6px">sf bay area<br><small>san francisco / east bay</small></div>' +
            '<button type="button" class="cb-link" data-cb-post="1">' + pick('[post to classifieds]', '[подать объявление]') + '</button>' +
            '<div class="cb-nav-list">' +
              '<button type="button" class="cb-link ' + (retroUi.cbFilter === 'all' ? 'active' : '') + '" data-cb-filter="all">' + pick('all listings (6)', 'все объявления (6)') + '</button>' +
              '<button type="button" class="cb-link ' + (retroUi.cbFilter === 'free' ? 'active' : '') + '" data-cb-filter="free">' + pick('free stuff (2)', 'отдам даром (2)') + '</button>' +
              '<button type="button" class="cb-link ' + (retroUi.cbFilter === 'sys' ? 'active' : '') + '" data-cb-filter="sys">' + pick('computers & tech (3)', 'компьютеры (3)') + '</button>' +
              '<button type="button" class="cb-link ' + (retroUi.cbFilter === 'missed' ? 'active' : '') + '" data-cb-filter="missed">' + pick('missed connections (1)', 'ищу тебя (1)') + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="cb-main">' +
            '<div class="cb-ban">sf bay area &gt; community &amp; for sale &gt; 2002 archive</div>' +
            rowsHtml +
          '</div>' +
        '</div>';
    } else if (dtype === 'askbutler') {
      pageCls = 'retro2004-page retro-page-askbutler';
      var qIdx = retroUi.butlerQIdx % BUTLER_QA.length;
      var curQ = BUTLER_QA[qIdx];
      var qOpts = BUTLER_QA.map(function (item, idx) {
        return '<option value="' + idx + '" ' + (idx === qIdx ? 'selected' : '') + '>' + escapeHtml(pick(item.qEn, item.qRu)) + '</option>';
      }).join('');
      mainContent =
        '<div class="ab-header">' +
          '<div class="ab-mascot">🎩🧐</div>' +
          '<div>' +
            '<h2>Ask Reginaldo!</h2>' +
            '<div style="font-size:11.5px;color:#fff0c4">' + pick('Have a question? Ask the Web\'s Most Polite Butler! (Est. 1999)', 'Есть вопрос? Спросите самого вежливого дворецкого Всемирной паутины!') + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="ab-ask-box">' +
          '<div class="ab-bar">' +
            '<select class="ab-select" id="ab-q-select" aria-label="' + pick('Select a Y2K question', 'Выберите вопрос 2000 года') + '">' + qOpts + '</select>' +
            '<button type="button" class="ab-ask-btn" id="ab-ask-btn">' + pick('🎩 Ask!', '🎩 Спросить!') + '</button>' +
            '<button type="button" class="retro2004-btn" data-butler-next="1">' + pick('🎲 Random Question', '🎲 Другой вопрос') + '</button>' +
          '</div>' +
          '<div class="ab-speech">' +
            '<strong>' + pick('Reginaldo replies:', 'Реджинальдо отвечает:') + '</strong><br>' +
            escapeHtml(pick(curQ.aEn, curQ.aRu)) +
          '</div>' +
        '</div>' +
        '<table class="retro2004-table ab-directory">' +
          '<tr><th colspan="3">' + pick('Yahoo!-Style Year 2000 Web Directory', 'Каталог интернета 2000 года') + '</th></tr>' +
          '<tr>' +
            '<td><strong>' + pick('Computers &amp; Y2K', 'Компьютеры и Y2K') + '</strong><br><button type="button" class="retro2004-link-btn" data-ie-goto="craigsboard">Bay Area Hardware</button></td>' +
            '<td><strong>' + pick('Homepages &amp; WebRings', 'Хоумпейджи и WebRing') + '</strong><br><button type="button" class="retro2004-link-btn" data-ie-goto="geocities">SiliconValley/1999</button></td>' +
            '<td><strong>' + pick('Cosmic Dance Pages', 'Космо-странички') + '</strong><br><button type="button" class="retro2004-link-btn" data-ie-goto="hamsterjam">Hamster Jam \'98</button></td>' +
          '</tr>' +
          '<tr>' +
            '<td><strong>' + pick('Classifieds &amp; Freebies', 'Барахолка 2002') + '</strong><br><button type="button" class="retro2004-link-btn" data-ie-goto="craigsboard">Free 78-lb CRTs</button></td>' +
            '<td><strong>' + pick('MIDI &amp; Winamp Audio', 'MIDI и Winamp') + '</strong><br><button type="button" class="retro2004-link-btn" data-open-app="winamp">Launch Winamp 2.95</button></td>' +
            '<td><strong>' + pick('Desktop Games', 'Игры Windows') + '</strong><br><button type="button" class="retro2004-link-btn" data-open-app="minesweeper">' + pick('Play Minesweeper', 'Запустить Сапёр') + '</button></td>' +
          '</tr>' +
        '</table>';
    } else {
      // Space Hamster Jam '98
      pageCls = 'retro2004-page retro-page-hamsterjam';
      var pIdx = retroUi.jamPlanetIdx % JAM_PLANETS.length;
      var curP = JAM_PLANETS[pIdx];
      function planetBtn(idx) {
        var p = JAM_PLANETS[idx];
        return '<button type="button" class="hj-planet p' + idx + (pIdx === idx ? ' active' : '') + '" data-jam-planet="' + idx + '">' + escapeHtml(pick(p.nameEn, p.nameRu)) + '</button>';
      }
      mainContent =
        '<div class="hj-orbit-grid">' +
          planetBtn(0) + planetBtn(1) + planetBtn(2) +
          planetBtn(3) +
          '<div class="hj-crest"><h2>★ SPACE HAMSTER JAM \'98 ★</h2><small>1996 ORBIT × 1998 DANCE</small></div>' +
          planetBtn(4) +
          '<div></div>' + planetBtn(5) + '<div></div>' +
        '</div>' +
        '<div class="hj-planet-readout">&gt; <strong>' + escapeHtml(pick(curP.nameEn, curP.nameRu)) + ':</strong> ' + escapeHtml(pick(curP.textEn, curP.textRu)) + '</div>' +
        '<div class="hj-dance-box ' + (retroUi.hamsterTurbo ? 'turbo' : '') + '">' +
          '<div class="hj-hamsters">🐹 🎶 🐹 🕺 🐹 🎶 🐹 💃</div>' +
          '<div class="hj-lyrics">' + pick('♪ Dee-da-dee-da-dee-da-do-do! Dee-ba-dee-da-do! ♪', '♪ Ди-да-ди-да-ди-да-до-до! Ди-ба-ди-да-до! ♪') + '</div>' +
          '<div class="hj-actions">' +
            '<button type="button" class="hj-btn" data-hamster-turbo="1">' + pick('🐹 Hamster Speed: ', '🐹 Скорость хомяков: ') + (retroUi.hamsterTurbo ? '2X TURBO!!' : '1X NORMAL') + '</button>' +
            '<button type="button" class="hj-btn" data-ie-riff="1">' + pick('🔊 Play 1998 Chiptune Riff', '🔊 Врубить чиптюн-рифф 98') + '</button>' +
            '<button type="button" class="hj-btn hj-btn-gag" data-hamster-gag="1">' + pick('🎁 Free "3D Pipes" Screensaver!', '🎁 Скачать скринсейвер «3D Трубы»!') + '</button>' +
          '</div>' +
          '<div style="margin-top:7px;font-family:\'Courier New\',monospace;font-size:11px;color:#9ef8ff">' + pick('COSMIC VISITOR #00', 'КОСМИЧЕСКИЙ ГОСТЬ #00') + retroUi.hamsterDances + '</div>' +
        '</div>';
    }

    return (
      '<div class="' + pageCls + '">' +
        mainContent +
        '<div class="retro2004-footer">' +
          '<div class="retro2004-meta">' +
            '<div class="retro2004-counter" title="' + pick('Retro hit counter', 'Ретро-счётчик посещений') + '"><span>' + hitStr + '</span><small>HITS</small></div>' +
            '<div class="retro2004-badges">' +
              '<span class="retro-b88 b-ie">IE 6.0 READY</span>' +
              '<span class="retro-b88 b-res">800×600</span>' +
              '<span class="retro-b88 b-code">0 CDN • PURE JS</span>' +
            '</div>' +
          '</div>' +
          '<div class="retro2004-cta-wrap">' +
            '<button type="button" class="retro2004-cta" data-ie-next-site="1">' + pick('🎲 Surf Next Retro Site →', '🎲 Следующий ретро-сайт →') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderMiniWindowsHtml(st, m, entering) {
    var out = '';
    var cfg = window.App.CONFIG;

    if (st.ieOpen && !st.ieMinimized) {
      var ieCompact = m.w < 680;
      var ieW = Math.min(860, Math.max(460, m.w - 110));
      var ieH = Math.min(590, Math.max(360, m.h - 44));
      var ieX = Math.max(8, Math.min(Math.max(8, m.w - ieW - 8), Math.round((st.iePos ? st.iePos.x : 0.08) * m.w)));
      var ieY = Math.max(8, Math.min(Math.max(8, m.h - ieH - 8), Math.round((st.iePos ? st.iePos.y : 0.04) * m.h)));
      var ieZ = getWindowZIndex('ie', st);
      var ieCase = findIeCase(st);
      var ieUrl = (ieCase && ieCase.retroUrl) ? ieCase.retroUrl : 'http://www.geocities.ws/SiliconValley/Byte/1999/';
      var ieTitle = (ieCase && ieCase.title) ? ieCase.title : 'RetroWeb XP';
      var canBack = (st.ieHistoryIndex || 0) > 0;
      var canFwd = st.ieHistory && (st.ieHistoryIndex || 0) < st.ieHistory.length - 1;
      var showFavs = ieFavoritesOpen && m.w >= 620;
      var ieClasses = 'xp-mini-win xp-ie-win ' +
        (st.ieMaximized || ieCompact ? 'maximized ' : '') +
        (st.activeWindow === 'ie' ? 'is-active ' : '') +
        (entering.ie ? 'xp-win-anim ' : '');
      var urlOptions = (cfg.cases || []).map(function (c) {
        var sel = (ieCase && c.id === ieCase.id) ? 'selected' : '';
        return '<option value="' + escapeHtml(c.id) + '" ' + sel + '>' + escapeHtml(c.retroUrl || c.title) + '</option>';
      }).join('');
      var favItems = (cfg.cases || []).map(function (c) {
        var act = (ieCase && c.id === ieCase.id) ? 'active' : '';
        return (
          '<button type="button" class="ie-fav-item ' + act + '" data-ie-fav="' + escapeHtml(c.id) + '" title="' + escapeHtml(c.retroUrl || '') + '">' +
            '<span class="ie-fav-star">★</span>' +
            '<span>' + escapeHtml(c.title) + '</span>' +
          '</button>'
        );
      }).join('');

      out +=
        '<div id="xp-win-ie" class="' + ieClasses.trim() + '" data-mini-app="ie" style="left:' + ieX + 'px;top:' + ieY + 'px;width:' + ieW + 'px;height:' + ieH + 'px;z-index:' + ieZ + '">' +
          '<div class="xp-titlebar" id="ie-titlebar" data-drag-app="ie">' +
            '<div class="xp-titlebar-left"><span class="ie-title-e">e</span><span>' + escapeHtml(ieTitle) + ' — Microsoft Internet Explorer</span></div>' +
            '<div class="xp-win-controls">' +
              '<button type="button" class="xp-win-btn" data-min-app="ie" title="' + pick('Minimize', 'Свернуть') + '">_</button>' +
              '<button type="button" class="xp-win-btn" id="ie-btn-max" title="' + (st.ieMaximized ? pick('Restore', 'Восстановить') : pick('Maximize', 'Развернуть')) + '">' + (st.ieMaximized ? '▣' : '□') + '</button>' +
              '<button type="button" class="xp-win-btn close" data-close-app="ie" title="' + pick('Close', 'Закрыть') + '">&times;</button>' +
            '</div>' +
          '</div>' +
          '<div class="ie-menubar">' +
            pick('<span>File</span><span>Edit</span><span>View</span><span>Favorites</span><span>Tools</span><span>Help</span>', '<span>Файл</span><span>Правка</span><span>Вид</span><span>Избранное</span><span>Сервис</span><span>Справка</span>') +
          '</div>' +
          '<div class="ie-toolbar">' +
            '<div class="ie-toolbar-btns">' +
              '<button type="button" class="ie-tbtn" id="ie-back" ' + (canBack ? '' : 'disabled') + '>' + pick('◀ Back', '◀ Назад') + '</button>' +
              '<button type="button" class="ie-tbtn" id="ie-forward" ' + (canFwd ? '' : 'disabled') + '>' + pick('▶ Forward', '▶ Вперёд') + '</button>' +
              '<button type="button" class="ie-tbtn" id="ie-refresh" title="' + pick('Refresh page', 'Обновить страницу') + '">' + pick('↻ Refresh', '↻ Обновить') + '</button>' +
              '<button type="button" class="ie-tbtn" id="ie-home" title="' + pick('Home page', 'Домашняя страница') + '">' + pick('🏠 Home', '🏠 Домой') + '</button>' +
              '<button type="button" class="ie-tbtn ' + (showFavs ? 'active' : '') + '" id="ie-fav-toggle">' + pick('★ Favorites', '★ Избранное') + '</button>' +
            '</div>' +
            '<div class="ie-throbber" title="Microsoft Internet Explorer 6">e</div>' +
          '</div>' +
          '<div class="ie-addressbar">' +
            '<label for="ie-url-select">' + pick('Address:', 'Адрес:') + '</label>' +
            '<select id="ie-url-select" class="ie-url-select" aria-label="' + pick('Website address in Internet Explorer', 'Адрес сайта в Internet Explorer') + '">' + urlOptions + '</select>' +
            '<button type="button" class="ie-go-btn" id="ie-go">' + pick('▶ Go', '▶ Переход') + '</button>' +
          '</div>' +
          '<div class="ie-main">' +
            (showFavs ? (
              '<aside class="ie-favorites">' +
                '<div class="ie-fav-head"><span>' + pick('★ Bookmarks (1999)', '★ Закладки (1999)') + '</span><button type="button" class="ie-fav-close" id="ie-fav-close" title="' + pick('Close', 'Скрыть') + '">&times;</button></div>' +
                '<div class="ie-fav-list">' + favItems + '</div>' +
              '</aside>'
            ) : '') +
            '<div class="ie-viewport" id="ie-viewport">' + renderRetro2004SiteHtml(ieCase, st) + '</div>' +
          '</div>' +
          '<div class="ie-statusbar">' +
            '<span id="ie-status-label">🌐 ' + escapeHtml(getIeStatusText()) + ' • ' + escapeHtml(ieUrl) + '</span>' +
            '<span class="ie-zone">' + pick('🌐 Internet', '🌐 Интернет') + '</span>' +
          '</div>' +
        '</div>';
    }

    if (st.winampOpen && !st.winampMinimized) {
      var wx = Math.max(8, Math.min(Math.max(8, m.w - 344), Math.round(st.winampPos.x * m.w)));
      var wy = Math.max(8, Math.min(Math.max(8, m.h - 190), Math.round(st.winampPos.y * m.h)));
      var waZ = getWindowZIndex('winamp', st);
      var trName = (window.App.Audio && window.App.Audio.getTrackName) ? window.App.Audio.getTrackName() : 'Lo-Fi Synth';
      var bars = '';
      for (var b = 0; b < 16; b++) bars += '<div class="wa-eq-bar" data-eq-bar="' + b + '"></div>';
      out +=
        '<div id="xp-win-winamp" class="xp-mini-win ' + (st.activeWindow === 'winamp' ? 'is-active' : '') + (entering.winamp ? ' xp-win-anim' : '') + '" data-mini-app="winamp" style="left:' + wx + 'px;top:' + wy + 'px;z-index:' + waZ + '">' +
          '<div class="xp-titlebar" data-drag-app="winamp">' +
            '<div class="xp-titlebar-left"><span>⚡ WINAMP 2.95</span></div>' +
            '<div class="xp-win-controls">' +
              '<button type="button" class="xp-win-btn" data-min-app="winamp">_</button>' +
              '<button type="button" class="xp-win-btn close" data-close-app="winamp">&times;</button>' +
            '</div>' +
          '</div>' +
          '<div class="wa-body">' +
            '<div class="wa-screen">' +
              '<div class="wa-track" id="wa-track-label">' + escapeHtml((st.speakersOn ? '▶ ' : '❚❚ ') + trName) + '</div>' +
              '<div class="wa-eq" id="wa-eq">' + bars + '</div>' +
            '</div>' +
            '<div class="wa-controls">' +
              '<div class="wa-btns">' +
                '<button type="button" class="wa-btn" id="wa-prev" title="' + pick('Previous track', 'Предыдущий трек') + '">◄◄</button>' +
                '<button type="button" class="wa-btn ' + (st.speakersOn ? 'active' : '') + '" id="wa-play" title="' + pick('Play / Pause', 'Играть / Пауза') + '">' + (st.speakersOn ? '❚❚' : '▶') + '</button>' +
                '<button type="button" class="wa-btn" id="wa-stop" title="' + pick('Stop', 'Стоп') + '">■</button>' +
                '<button type="button" class="wa-btn" id="wa-next" title="' + pick('Next track', 'Следующий трек') + '">►►</button>' +
              '</div>' +
              '<div class="wa-vol-wrap">' +
                '<span>VOL</span>' +
                '<input type="range" id="wa-vol" min="0" max="100" value="' + Math.round(st.speakerVolume * 100) + '">' +
              '</div>' +
            '</div>' +
            (st.secretCdUnlocked ? '<div><span class="wa-bonus-pill">' + pick('★ Secret CD "Demo Disc 2004" unlocked!', '★ Секретный CD «Demo Disc 2004» разблокирован!') + '</span></div>' : '<div style="font-size:10.5px;color:#8e9bb5">' + pick('Synced with the 3D speakers on the desk', 'Синхронизирован с 3D-колонками на столе') + '</div>') +
          '</div>' +
        '</div>';
    }

    if (st.notepadOpen && !st.notepadMinimized) {
      var nx = Math.max(8, Math.min(Math.max(8, m.w - 408), Math.round(st.notepadPos.x * m.w)));
      var ny = Math.max(8, Math.min(Math.max(8, m.h - 368), Math.round(st.notepadPos.y * m.h)));
      var npZ = getWindowZIndex('notepad', st);
      var sf = st.secretsFound || {};
      var secretDefs = [
        ['lamp', pick('Turn on desk lamp', 'Включить лампу')],
        ['pc', pick('Boot up the PC', 'Запустить ПК')],
        ['garland', pick('Light up fairy lights', 'Зажечь гирлянду')],
        ['notepad', pick('Read desk notebook', 'Прочитать блокнот')],
        ['window', pick('Look out the window', 'Подойти к окну')],
        ['cat', pick('Pet Barsik the cat', 'Погладить Барсика')],
        ['cd', pick('Find secret CD-ROM', 'Секретный CD-диск')],
        ['minesWin', pick('Win Minesweeper', 'Победа в Сапёре')]
      ];
      var foundCount = 0;
      var secHtml = secretDefs.map(function (item) {
        var ok = !!sf[item[0]];
        if (ok) foundCount++;
        return '<span class="' + (ok ? 'done' : '') + '">' + (ok ? '[✓] ' : '[ ] ') + item[1] + '</span>';
      }).join('');
      var fallbackTxt = pick(
        'Welcome to "Grandma\'s Apartment XP"!\n\n' +
        'This entire 3D website was built from scratch in pure WebGL + Vanilla JS + Web Audio API with zero third-party libraries.\n\n' +
        'Try finding all 8 room secrets above — don\'t forget to check the PC tower\'s CD-ROM drive and pet Barsik by the window!\n\n' +
        'Feel free to type your own notes below:',
        'Добро пожаловать в «Бабушкину квартиру XP»!\n\n' +
        'Весь этот 3D-сайт написан с нуля на чистом WebGL + Vanilla JS + Web Audio API без сторонних библиотек.\n\n' +
        'Попробуй найти все 8 секретов комнаты выше — особенно загляни в CD-ROM системного блока и погладь Барсика у окна!\n\n' +
        'Здесь можно написать свои заметки:'
      );
      var defaultTxt = (st.notepadText !== null && st.notepadText !== undefined) ? st.notepadText : fallbackTxt;
      var rewardHtml = foundCount >= secretDefs.length
        ? '<div class="np-secrets-reward"><span>' + pick('🏆 All 8/8 secrets found! Retro Explorer Badge: <strong>IDDQD-1999</strong>', '🏆 Все 8/8 секретов найдены! Значок исследователя: <strong>IDDQD-1999</strong>') + '</span><button type="button" class="copy-btn" data-copy="IDDQD-1999">' + pick('Copy Badge', 'Скопировать') + '</button></div>'
        : '';
      out +=
        '<div id="xp-win-notepad" class="xp-mini-win ' + (st.activeWindow === 'notepad' ? 'is-active' : '') + (entering.notepad ? ' xp-win-anim' : '') + '" data-mini-app="notepad" style="left:' + nx + 'px;top:' + ny + 'px;z-index:' + npZ + '">' +
          '<div class="xp-titlebar" data-drag-app="notepad">' +
            '<div class="xp-titlebar-left"><span>' + pick('📄 ReadMe.txt — Notepad', '📄 ReadMe.txt — Блокнот') + '</span></div>' +
            '<div class="xp-win-controls">' +
              '<button type="button" class="xp-win-btn" data-min-app="notepad">_</button>' +
              '<button type="button" class="xp-win-btn close" data-close-app="notepad">&times;</button>' +
            '</div>' +
          '</div>' +
          '<div class="np-secrets">' +
            '<strong>' + pick('Room Secrets (', 'Секреты комнаты (') + foundCount + ' / ' + secretDefs.length + '):</strong>' +
            '<div class="np-secrets-grid">' + secHtml + '</div>' +
            rewardHtml +
          '</div>' +
          '<textarea class="np-textarea" id="np-editor">' + escapeHtml(defaultTxt) + '</textarea>' +
        '</div>';
    }

    if (st.minesOpen && !st.minesMinimized) {
      var mx = Math.max(8, Math.min(Math.max(8, m.w - 272), Math.round(st.minesPos.x * m.w)));
      var my = Math.max(8, Math.min(Math.max(8, m.h - 330), Math.round(st.minesPos.y * m.h)));
      var msZ = getWindowZIndex('minesweeper', st);
      var remMines = Math.max(0, MS_MINES - ms.flags);
      var face = ms.status === 'won' ? '😎' : (ms.status === 'lost' ? '😵' : '🙂');
      out +=
        '<div id="xp-win-mines" class="xp-mini-win ' + (st.activeWindow === 'minesweeper' ? 'is-active' : '') + (entering.minesweeper ? ' xp-win-anim' : '') + '" data-mini-app="minesweeper" style="left:' + mx + 'px;top:' + my + 'px;z-index:' + msZ + '">' +
          '<div class="xp-titlebar" data-drag-app="minesweeper">' +
            '<div class="xp-titlebar-left"><span>' + pick('💣 Minesweeper', '💣 Сапёр') + '</span></div>' +
            '<div class="xp-win-controls">' +
              '<button type="button" class="xp-win-btn" data-min-app="minesweeper">_</button>' +
              '<button type="button" class="xp-win-btn close" data-close-app="minesweeper">&times;</button>' +
            '</div>' +
          '</div>' +
          '<div class="ms-body">' +
            '<div class="ms-hud">' +
              '<div class="ms-led" id="ms-mines">' + String(remMines).padStart(3, '0') + '</div>' +
              '<button type="button" class="ms-face" id="ms-reset" title="' + pick('New Game', 'Новая игра') + '">' + face + '</button>' +
              '<div class="ms-led" id="ms-timer">' + String(ms.seconds).padStart(3, '0') + '</div>' +
            '</div>' +
            '<div class="ms-grid" id="ms-grid">' + renderMinesGridHtml() + '</div>' +
          '</div>' +
        '</div>';
    }

    return out;
  }

  function startWinampLoop() {
    cancelAnimationFrame(winampRaf);
    winampRaf = null;
    if (isLayerHidden()) return;
    function tick() {
      var st = window.App.XPState.state;
      if (!root || isLayerHidden() || !st.winampOpen || st.winampMinimized || st.screenMode !== 'desktop') {
        winampRaf = null;
        return;
      }
      var eq = root.querySelector('#wa-eq');
      if (eq) {
        var spec = (window.App.Audio && window.App.Audio.getSpectrum) ? window.App.Audio.getSpectrum() : null;
        var bars = eq.children;
        for (var i = 0; i < bars.length; i++) {
          var v = (spec && spec[i] !== undefined) ? spec[i] : 0.06;
          bars[i].style.height = Math.max(8, Math.round(v * 100)) + '%';
        }
      }
      winampRaf = requestAnimationFrame(tick);
    }
    winampRaf = requestAnimationFrame(tick);
  }

  function computeSig(st) {
    var trIdx = (window.App.Audio && window.App.Audio.getTrackIndex) ? window.App.Audio.getTrackIndex() : 0;
    var winOrd = (st && Array.isArray(st.windowOrder)) ? st.windowOrder : localWindowOrder;
    var lang = (window.App.I18n && window.App.I18n.getLang) ? window.App.I18n.getLang() : 'en';
    return JSON.stringify([
      lang,
      st.screenMode, st.xpTheme, st.activeWindow, winOrd,
      st.ieOpen, st.ieMinimized, st.ieMaximized, st.ieCaseId, st.ieHistoryIndex, ieFavoritesOpen, ieStatusKey, ieHitCount,
      st.winampOpen, st.winampMinimized,
      st.notepadOpen, st.notepadMinimized,
      st.minesOpen, st.minesMinimized,
      st.startMenuOpen, st.selectedIcon, st.speakersOn,
      trIdx, st.secretCdUnlocked, st.lampOn, st.garlandMode, st.secretsFound,
      retroUi,
      ctxMenu, wallpaperStyle, bsodOpen
    ]);
  }

  function render() {
    if (!root) return;
    var XP = window.App.XPState;
    var st = XP.state;
    var cfg = window.App.CONFIG;

    // Reset local Minesweeper board when PC was powered off
    if (st.mines && st.mines.resetSeq !== lastMinesResetSeq) {
      lastMinesResetSeq = st.mines.resetSeq;
      resetMinesweeper();
    }

    // Sync active window into local z-index stack
    if (st.activeWindow) pushLocalOrder(st.activeWindow);

    // Pause/resume Minesweeper timer cleanly based on visibility & desktop mode
    startMinesTimerIfNeeded(st);

    // Check 8/8 secrets celebration
    var secStats = countSecrets(st.secretsFound);
    if (secStats.found >= secStats.total && !allSecretsCelebrated) {
      allSecretsCelebrated = true;
      setTimeout(function () {
        showBalloon(pick('🏆 Achievement Unlocked! All 8/8 room secrets discovered! Rank: IDDQD-1999', '🏆 Достижение открыто! Найдены все 8/8 секретов комнаты! Ранг: IDDQD-1999'));
      }, 120);
    }

    if (st.pendingBalloon && st.pendingBalloon.id !== lastBalloonId) {
      lastBalloonId = st.pendingBalloon.id;
      var msg = st.pendingBalloon.text;
      if (isLayerHidden()) {
        showBalloon(msg);
      } else {
        setTimeout(function () { showBalloon(msg); }, 40);
      }
    }

    // In-place volume sync (prevents #wa-vol range drag from aborting!)
    var volPct = Math.round(st.speakerVolume * 100);
    var existingTrayVol = root.querySelector('#xp-tray-vol');
    if (existingTrayVol) existingTrayVol.title = pick('Speakers: ', 'Колонки: ') + volPct + '%';
    var existingWaVol = root.querySelector('#wa-vol');
    if (existingWaVol && document.activeElement !== existingWaVol) {
      existingWaVol.value = String(volPct);
    }

    var sig = computeSig(st);
    if (sig === lastRenderedSig) return;
    lastRenderedSig = sig;

    var zoomOutFloatingBtn = '<button type="button" id="xp-zoomout-btn" class="floating">' + pick('← Step Back to Room', '← Отодвинуться в комнату') + '<span class="xp-key-hint"> [Esc]</span></button>';

    if (st.screenMode === 'off' || st.screenMode === 'turning_off') {
      prevVisibleWins = { ie: false, winamp: false, notepad: false, minesweeper: false };
      root.innerHTML =
        zoomOutFloatingBtn +
        '<div class="xp-state-screen xp-off-glass">' +
          '<div class="xp-osd-box" style="border-color:#697a77;background:rgba(16,22,22,0.9)">' +
            '<div class="xp-osd-title">' + pick('Monitor is Turned Off', 'Монитор выключен') + '</div>' +
            '<div class="xp-osd-sub">' + pick('Scroll back out to the desk and press the power buttons on the monitor and PC tower.', 'Отодвиньтесь назад колесом мыши и нажмите кнопку питания на мониторе и системном блоке ПК.') + '</div>' +
            '<button type="button" class="xp-quick-btn" id="xp-power-helper">' + pick('Turn On Monitor & PC Now', 'Включить монитор и ПК сейчас') + '</button>' +
          '</div>' +
        '</div>';
      bindEvents();
      return;
    }

    if (st.screenMode === 'no_signal') {
      prevVisibleWins = { ie: false, winamp: false, notepad: false, minesweeper: false };
      root.innerHTML =
        zoomOutFloatingBtn +
        '<div class="xp-state-screen">' +
          '<div class="xp-osd-box">' +
            '<div class="xp-osd-bars"><span></span><span></span><span></span><span></span></div>' +
            '<div class="xp-osd-title">' + pick('NO SIGNAL', 'НЕТ СИГНАЛА') + '</div>' +
            '<div class="xp-osd-sub">' + pick('The CRT monitor is on, but the PC tower is powered off. Press the power button on the PC tower on the right.', 'ЭЛТ-монитор включён, но системный блок ПК выключен. Нажмите кнопку питания на ПК справа на столе.') + '</div>' +
            '<button type="button" class="xp-quick-btn" id="xp-turn-pc-on">' + pick('Power On PC Tower', 'Включить системный блок ПК') + '</button>' +
          '</div>' +
        '</div>';
      bindEvents();
      return;
    }

    if (st.screenMode === 'booting' || st.screenMode === 'turning_on') {
      prevVisibleWins = { ie: false, winamp: false, notepad: false, minesweeper: false };
      root.innerHTML =
        zoomOutFloatingBtn +
        '<div class="xp-state-screen xp-boot-screen">' +
          '<div class="xp-boot-logo">' +
            '<div class="xp-flag-grid"><i></i><i></i><i></i><i></i></div>' +
            '<div class="xp-boot-title"><small>RetroWeb</small><strong>Windows<sup>XP</sup></strong></div>' +
          '</div>' +
          '<div class="xp-boot-track"><div class="xp-boot-runner"><span></span><span></span><span></span></div></div>' +
        '</div>';
      bindEvents();
      return;
    }

    var m = getDesktopMetrics();

    // Track which windows are newly appearing so pop-in animation only plays on open/restore
    var curVisibleWins = {
      ie: !!(st.ieOpen && !st.ieMinimized),
      winamp: !!(st.winampOpen && !st.winampMinimized),
      notepad: !!(st.notepadOpen && !st.notepadMinimized),
      minesweeper: !!(st.minesOpen && !st.minesMinimized)
    };
    var entering = {
      ie: curVisibleWins.ie && !prevVisibleWins.ie,
      winamp: curVisibleWins.winamp && !prevVisibleWins.winamp,
      notepad: curVisibleWins.notepad && !prevVisibleWins.notepad,
      minesweeper: curVisibleWins.minesweeper && !prevVisibleWins.minesweeper
    };
    prevVisibleWins = curVisibleWins;

    var startMenuHtml = st.startMenuOpen ? (
      '<div id="xp-start-menu">' +
        '<div class="xp-sm-header"><div class="xp-sm-avatar">&lt;/&gt;</div><span>' + escapeHtml(cfg.developerName) + '</span></div>' +
        '<div class="xp-sm-body">' +
          '<button type="button" class="xp-sm-item" id="sm-open-ie">' + pick('🌐 Internet Explorer (US Retro Web)', '🌐 Internet Explorer (Ретро-сайты США)') + '</button>' +
          '<button type="button" class="xp-sm-item" id="sm-open-winamp">' + pick('⚡ Winamp (3D Speaker Music)', '⚡ Winamp (музыка 3D-колонок)') + '</button>' +
          '<button type="button" class="xp-sm-item" id="sm-open-notepad">' + pick('📄 ReadMe.txt & Room Secrets', '📄 ReadMe.txt и секреты комнаты') + '</button>' +
          '<button type="button" class="xp-sm-item" id="sm-open-mines">' + pick('💣 Minesweeper Mini-Game', '💣 Мини-игра «Сапёр»') + '</button>' +
          '<button type="button" class="xp-sm-item" id="sm-cycle-theme">' + pick('🎨 Switch XP Theme (Blue / Olive / Silver)', '🎨 Сменить тему XP (Blue / Olive / Silver)') + '</button>' +
          '<button type="button" class="xp-sm-item" id="sm-bsod">' + pick('💙 Blue Screen (Y2K Easter Egg)', '💙 Синий экран (пасхалка Y2K)') + '</button>' +
          '<button type="button" class="xp-sm-item" id="sm-zoom-out">' + pick('← Step Back from Monitor', '← Отодвинуться от монитора') + '</button>' +
        '</div>' +
        '<div class="xp-sm-footer">' +
          '<button type="button" class="xp-sm-shutdown" id="sm-shutdown">' + pick('Turn Off Computer', 'Выключение ПК') + '</button>' +
        '</div>' +
      '</div>'
    ) : '';

    var wpNames = pick(
      { bliss: 'Bliss (Classic)', sunset: 'Warm Sunset', night: 'Night CRT' },
      { bliss: 'Bliss (классика)', sunset: 'Тёплый закат', night: 'Ночной CRT' }
    );
    var ctxMenuHtml = ctxMenu ? (
      '<div id="xp-ctx-menu" class="xp-ctx-menu" style="left:' + Math.round(ctxMenu.x) + 'px;top:' + Math.round(ctxMenu.y) + 'px">' +
        '<button type="button" class="xp-ctx-item" id="ctx-refresh">' + pick('↻ Refresh Desktop', '↻ Обновить рабочий стол') + '</button>' +
        '<div class="xp-ctx-sep"></div>' +
        '<div class="xp-ctx-label">' + pick('XP Visual Theme:', 'Тема оформления XP:') + '</div>' +
        '<div class="xp-ctx-themes">' +
          '<button type="button" class="xp-ctx-pill ' + (st.xpTheme === 'blue' ? 'active' : '') + '" data-ctx-theme="blue">Blue</button>' +
          '<button type="button" class="xp-ctx-pill ' + (st.xpTheme === 'olive' ? 'active' : '') + '" data-ctx-theme="olive">Olive</button>' +
          '<button type="button" class="xp-ctx-pill ' + (st.xpTheme === 'silver' ? 'active' : '') + '" data-ctx-theme="silver">Silver</button>' +
        '</div>' +
        '<button type="button" class="xp-ctx-item" id="ctx-wallpaper">' + pick('🌄 Wallpaper: ', '🌄 Обои: ') + wpNames[wallpaperStyle] + '</button>' +
        '<div class="xp-ctx-sep"></div>' +
        '<button type="button" class="xp-ctx-item" id="ctx-secrets">' + pick('★ Room Secrets (', '★ Секреты комнаты (') + secStats.found + ' / ' + secStats.total + ')</button>' +
      '</div>'
    ) : '';

    var bsodHtml = bsodOpen ? (
      '<div id="xp-bsod" role="alertdialog" aria-label="' + pick('Playful Blue Screen Easter Egg', 'Шуточный синий экран') + '">' +
        '<div class="bsod-inner">' +
          '<div class="bsod-badge">WINDOWS XP • RETRO MUSEUM EDITION</div>' +
          '<p class="bsod-code">STOP: 0x00001999_Y2K_SURVIVOR</p>' +
          '<p class="bsod-title">' + pick('Relax — it\'s just a nostalgic BSOD!', 'Спокойно — это просто ностальгический BSOD!') + '</p>' +
          '<p class="bsod-sub">' + pick('No drivers crashed and BonziBuddy was not installed. This entire 3D apartment, Web Audio synthesizer, and Windows XP desktop runs on pure Vanilla JS with 0 dependencies.', 'Ни один драйвер не пострадал, а BonziBuddy не установлен. Вся эта 3D-квартира, синтезатор звука и Windows XP работают на чистом Vanilla JS без единой зависимости.') + '</p>' +
          '<button type="button" class="bsod-promo-btn" id="bsod-copy-promo">' + pick('💾 Resume Windows XP Session [OK]', '💾 Вернуться на рабочий стол XP [ОК]') + '</button>' +
          '<p class="bsod-hint">' + pick('Click anywhere or press Esc to return (auto-return in 3s)...', 'Нажмите в любом месте экрана или Esc для возврата (автовозврат через 3 сек)...') + '</p>' +
        '</div>' +
      '</div>'
    ) : '';

    var taskTabsHtml = '';
    if (st.ieOpen) taskTabsHtml += '<button type="button" class="xp-task-tab ' + (!st.ieMinimized && st.activeWindow === 'ie' ? 'active' : '') + '" data-task-app="ie">🌐 Internet Explorer</button>';
    if (st.winampOpen) taskTabsHtml += '<button type="button" class="xp-task-tab ' + (!st.winampMinimized && st.activeWindow === 'winamp' ? 'active' : '') + '" data-task-app="winamp">⚡ Winamp</button>';
    if (st.notepadOpen) taskTabsHtml += '<button type="button" class="xp-task-tab ' + (!st.notepadMinimized && st.activeWindow === 'notepad' ? 'active' : '') + '" data-task-app="notepad">📄 ReadMe.txt</button>';
    if (st.minesOpen) taskTabsHtml += '<button type="button" class="xp-task-tab ' + (!st.minesMinimized && st.activeWindow === 'minesweeper' ? 'active' : '') + '" data-task-app="minesweeper">' + pick('💣 Minesweeper', '💣 Сапёр') + '</button>';

    var trayTrophyHtml = secStats.found >= secStats.total
      ? '<button type="button" class="xp-tray-trophy" id="xp-tray-trophy" title="' + pick('🏆 Achievement Unlocked! All 8/8 room secrets discovered! Rank: IDDQD-1999', '🏆 Достижение открыто! Найдены все 8/8 секретов комнаты! Ранг: IDDQD-1999') + '">🏆</button>'
      : '';

    root.innerHTML =
      '<div id="xp-shell" class="theme-' + escapeHtml(st.xpTheme || 'blue') + '">' +
        '<div id="xp-desktop" class="wp-' + escapeHtml(wallpaperStyle) + '">' +
          '<div class="xp-bliss-cloud c1"></div>' +
          '<div class="xp-bliss-cloud c2"></div>' +
          '<div class="xp-bliss-cloud c3"></div>' +
          '<div class="xp-bliss-hill-back"></div>' +
          '<div class="xp-bliss-hill-front"></div>' +
          '<div class="xp-desktop-icons">' +
            '<div class="xp-shortcut ' + (st.selectedIcon === 'ie' ? 'selected' : '') + '" data-open-app="ie" title="' + pick('Internet Explorer 6 — classic 1996–2002 US retro web parodies', 'Internet Explorer 6 — пародии на старые сайты США 1996–2002') + '">' +
              '<div class="xp-shortcut-icon icon-ie ' + (!st.ieOpen ? 'xp-shortcut-pulse' : '') + '"><span>e</span></div>' +
              '<div class="xp-shortcut-label">Internet Explorer</div>' +
            '</div>' +
            '<div class="xp-shortcut ' + (st.selectedIcon === 'winamp' ? 'selected' : '') + '" data-open-app="winamp" title="' + pick('Winamp 2.95 — control 3D desk speaker music', 'Winamp 2.95 — управление музыкой 3D-колонок') + '">' +
              '<div class="xp-shortcut-icon icon-winamp"><span>⚡</span></div>' +
              '<div class="xp-shortcut-label">Winamp</div>' +
            '</div>' +
            '<div class="xp-shortcut ' + (st.selectedIcon === 'notepad' ? 'selected' : '') + '" data-open-app="notepad" title="' + pick('ReadMe.txt & room secrets checklist', 'ReadMe.txt и список секретов комнаты') + '">' +
              '<div class="xp-shortcut-icon icon-notepad"><span>TXT</span></div>' +
              '<div class="xp-shortcut-label">ReadMe.txt</div>' +
            '</div>' +
            '<div class="xp-shortcut ' + (st.selectedIcon === 'minesweeper' ? 'selected' : '') + '" data-open-app="minesweeper" title="' + pick('Classic Minesweeper 9×9', 'Классический Сапёр 9×9') + '">' +
              '<div class="xp-shortcut-icon icon-mines"><span>💣</span></div>' +
              '<div class="xp-shortcut-label">' + pick('Minesweeper', 'Сапёр') + '</div>' +
            '</div>' +
          '</div>' +
          renderMiniWindowsHtml(st, m, entering) +
          startMenuHtml +
          ctxMenuHtml +
          bsodHtml +
        '</div>' +
        '<div id="xp-taskbar">' +
          '<div class="xp-taskbar-left">' +
            '<button type="button" id="xp-start-btn"><span class="xp-start-flag"><i></i><i></i><i></i><i></i></span>' + pick('start', 'Пуск') + '</button>' +
            taskTabsHtml +
          '</div>' +
          '<div class="xp-taskbar-right">' +
            '<button type="button" id="xp-zoomout-btn" class="in-taskbar" title="' + pick('Step back from monitor (or scroll down on desktop / Esc)', 'Отодвинуться от монитора (или колесо на рабочем столе / Esc)') + '">' + pick('← To Room', '← В комнату') + '<span class="xp-key-hint"> [Esc]</span></button>' +
            '<div class="xp-tray">' +
              trayTrophyHtml +
              '<button type="button" class="xp-tray-btn" id="xp-tray-vol" title="' + pick('Speakers: ', 'Колонки: ') + volPct + '%">' + (st.speakersOn ? '♪' : '×♪') + '</button>' +
              '<button type="button" class="xp-tray-btn xp-tray-lang" id="xp-tray-lang" title="' + pick('Switch language (EN / RU)', 'Переключить язык (EN / RU)') + '">' + pick('EN', 'RU') + '</button>' +
              '<span id="xp-clock">' + formatClock() + '</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    bindEvents();
    if (st.winampOpen && !st.winampMinimized) startWinampLoop();
  }

  function bindEvents() {
    var XP = window.App.XPState;
    var st = XP.state;

    var zoomOutBtn = root.querySelector('#xp-zoomout-btn');
    if (zoomOutBtn) zoomOutBtn.onclick = function () { if (onZoomOutCallback) onZoomOutCallback(); };

    var powerHelper = root.querySelector('#xp-power-helper');
    if (powerHelper) powerHelper.onclick = function () { XP.togglePc(true); XP.toggleMonitor(true); };

    var turnPcOn = root.querySelector('#xp-turn-pc-on');
    if (turnPcOn) turnPcOn.onclick = function () { XP.togglePc(true); };

    // Desktop shortcuts & quick-launch buttons
    var appShortcuts = root.querySelectorAll('[data-open-app]');
    for (var ai = 0; ai < appShortcuts.length; ai++) {
      appShortcuts[ai].onclick = function (e) {
        e.stopPropagation();
        var appId = this.getAttribute('data-open-app');
        XP.openApp(appId);
      };
    }

    var desktop = root.querySelector('#xp-desktop');
    if (desktop) {
      desktop.onclick = function (e) {
        if (ctxMenu && (!e.target.closest || !e.target.closest('#xp-ctx-menu'))) {
          ctxMenu = null;
          render();
        }
        if (e.target === desktop && st.startMenuOpen) XP.toggleStartMenu(false);
      };
      desktop.oncontextmenu = function (e) {
        if (!e.target || !desktop.contains(e.target)) return;
        var inInteractive = e.target.closest && e.target.closest('.xp-mini-win, #xp-win-mines, #xp-start-menu, #xp-dialog-backdrop, #xp-bsod, #xp-ctx-menu');
        if (inInteractive) return;
        e.preventDefault();
        if (st.startMenuOpen) XP.toggleStartMenu(false);
        var rect = desktop.getBoundingClientRect();
        var menuW = 224, menuH = 196;
        var mx = Math.max(6, Math.min(rect.width - menuW - 6, e.clientX - rect.left));
        var my = Math.max(6, Math.min(rect.height - menuH - 6, e.clientY - rect.top));
        ctxMenu = { x: mx, y: my };
        window.App.Audio.playXpClick();
        render();
      };
    }

    // Desktop PKM context menu actions
    var ctxRefresh = root.querySelector('#ctx-refresh');
    if (ctxRefresh) ctxRefresh.onclick = function (e) {
      e.stopPropagation();
      ctxMenu = null;
      window.App.Audio.playXpClick();
      render();
      var iconsEl = root.querySelector('.xp-desktop-icons');
      if (iconsEl) {
        iconsEl.style.opacity = '0.35';
        setTimeout(function () { if (iconsEl) iconsEl.style.opacity = ''; }, 110);
      }
      showBalloon(pick('Desktop refreshed.', 'Рабочий стол обновлён.'));
    };
    var ctxThemes = root.querySelectorAll('[data-ctx-theme]');
    for (var cti = 0; cti < ctxThemes.length; cti++) {
      ctxThemes[cti].onclick = function (e) {
        e.stopPropagation();
        var th = this.getAttribute('data-ctx-theme');
        ctxMenu = null;
        XP.setXpTheme(th);
        render();
      };
    }
    var ctxWp = root.querySelector('#ctx-wallpaper');
    if (ctxWp) ctxWp.onclick = function (e) {
      e.stopPropagation();
      wallpaperStyle = wallpaperStyle === 'bliss' ? 'sunset' : (wallpaperStyle === 'sunset' ? 'night' : 'bliss');
      ctxMenu = null;
      window.App.Audio.playXpClick();
      render();
    };
    var ctxSecrets = root.querySelector('#ctx-secrets');
    if (ctxSecrets) ctxSecrets.onclick = function (e) {
      e.stopPropagation();
      ctxMenu = null;
      XP.openApp('notepad');
      var ss = countSecrets(st.secretsFound);
      showBalloon(pick('Room secrets found: ' + ss.found + ' of ' + ss.total, 'Найдено секретов комнаты: ' + ss.found + ' из ' + ss.total) + (ss.found >= ss.total ? ' 🏆 (IDDQD-1999)' : ''));
    };

    var startBtn = root.querySelector('#xp-start-btn');
    if (startBtn) startBtn.onclick = function (e) {
      e.stopPropagation();
      if (ctxMenu) ctxMenu = null;
      XP.toggleStartMenu();
    };

    var smIe = root.querySelector('#sm-open-ie');
    if (smIe) smIe.onclick = function () { XP.openApp('ie'); };
    var smWa = root.querySelector('#sm-open-winamp');
    if (smWa) smWa.onclick = function () { XP.openApp('winamp'); };
    var smNp = root.querySelector('#sm-open-notepad');
    if (smNp) smNp.onclick = function () { XP.openApp('notepad'); };
    var smMs = root.querySelector('#sm-open-mines');
    if (smMs) smMs.onclick = function () { XP.openApp('minesweeper'); };
    var smTh = root.querySelector('#sm-cycle-theme');
    if (smTh) smTh.onclick = function () {
      var nextTh = st.xpTheme === 'blue' ? 'olive' : (st.xpTheme === 'olive' ? 'silver' : 'blue');
      XP.setXpTheme(nextTh);
    };
    var smBsod = root.querySelector('#sm-bsod');
    if (smBsod) smBsod.onclick = function () { triggerBsod(); };
    var smZoom = root.querySelector('#sm-zoom-out');
    if (smZoom) smZoom.onclick = function () { XP.toggleStartMenu(false); if (onZoomOutCallback) onZoomOutCallback(); };
    var smShut = root.querySelector('#sm-shutdown');
    if (smShut) smShut.onclick = function () {
      XP.toggleStartMenu(false);
      XP.togglePc(false);
      if (onZoomOutCallback) onZoomOutCallback();
    };

    // Playful BSOD interactions
    var bsodEl = root.querySelector('#xp-bsod');
    if (bsodEl) {
      bsodEl.onclick = function () { closeBsod(); };
    }
    var bsodPromoBtn = root.querySelector('#bsod-copy-promo');
    if (bsodPromoBtn) {
      bsodPromoBtn.onclick = function (e) {
        e.stopPropagation();
        if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
        closeBsod();
      };
    }

    // Tray 8/8 Trophy button
    var trayTrophy = root.querySelector('#xp-tray-trophy');
    if (trayTrophy) {
      trayTrophy.onclick = function () {
        XP.openApp('notepad');
        showBalloon(pick('🏆 Achievement Unlocked! All 8/8 room secrets discovered! Rank: IDDQD-1999', '🏆 Достижение открыто! Найдены все 8/8 секретов комнаты! Ранг: IDDQD-1999'));
      };
    }

    // Theme dots
    var themeDots = root.querySelectorAll('[data-xp-theme]');
    for (var td = 0; td < themeDots.length; td++) {
      themeDots[td].onclick = function () {
        XP.setXpTheme(this.getAttribute('data-xp-theme'));
      };
    }

    // Taskbar app tabs
    var taskTabs = root.querySelectorAll('[data-task-app]');
    for (var tt = 0; tt < taskTabs.length; tt++) {
      taskTabs[tt].onclick = function () {
        XP.toggleMinimizeApp(this.getAttribute('data-task-app'));
      };
    }

    var trayVol = root.querySelector('#xp-tray-vol');
    if (trayVol) {
      trayVol.onclick = function () {
        XP.toggleSpeakers();
        showBalloon(st.speakersOn
          ? (pick('Speakers on (', 'Колонки включены (') + Math.round(st.speakerVolume * 100) + '%)')
          : pick('Speakers off', 'Колонки выключены'));
      };
    }

    var trayLang = root.querySelector('#xp-tray-lang');
    if (trayLang) {
      trayLang.onclick = function () {
        if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
        if (window.App.I18n && window.App.I18n.toggleLang) window.App.I18n.toggleLang();
      };
    }

    // Mini window controls & dragging (IE 6, Winamp, Notepad, Minesweeper)
    var closeBtns = root.querySelectorAll('[data-close-app]');
    for (var cb = 0; cb < closeBtns.length; cb++) {
      closeBtns[cb].onclick = function (e) { e.stopPropagation(); XP.closeApp(this.getAttribute('data-close-app')); };
    }
    var minBtns = root.querySelectorAll('[data-min-app]');
    for (var mb = 0; mb < minBtns.length; mb++) {
      minBtns[mb].onclick = function (e) { e.stopPropagation(); XP.toggleMinimizeApp(this.getAttribute('data-min-app')); };
    }
    var miniWins = root.querySelectorAll('.xp-mini-win');
    for (var mw = 0; mw < miniWins.length; mw++) {
      miniWins[mw].onpointerdown = function (e) {
        if (ctxMenu) {
          ctxMenu = null;
          var existingCtx = root.querySelector('#xp-ctx-menu');
          if (existingCtx && existingCtx.parentNode) existingCtx.parentNode.removeChild(existingCtx);
        }
        var id = this.getAttribute('data-mini-app');
        if (e.target && (e.target.id === 'wa-vol' || e.target.id === 'ie-url-select')) {
          pushLocalOrder(id);
          this.style.zIndex = String(getWindowZIndex(id, st));
          return;
        }
        bringWindowToFront(id);
      };
    }
    var dragBars = root.querySelectorAll('[data-drag-app]');
    for (var db = 0; db < dragBars.length; db++) {
      dragBars[db].onpointerdown = function (e) {
        if (e.button !== 0 || (e.target.closest && e.target.closest('.xp-win-controls'))) return;
        var appId = this.getAttribute('data-drag-app');
        var boxEl = this.closest('.xp-mini-win');
        if (!boxEl || boxEl.classList.contains('maximized')) return;
        e.preventDefault();
        var sx = e.clientX, sy = e.clientY;
        var ox = parseFloat(boxEl.style.left) || 0;
        var oy = parseFloat(boxEl.style.top) || 0;
        var m = getDesktopMetrics();
        var bar = this;
        try { bar.setPointerCapture(e.pointerId); } catch (err) {}
        function mv(ev) {
          var nx = Math.max(0, Math.min(m.w - 80, ox + (ev.clientX - sx)));
          var ny = Math.max(0, Math.min(m.h - 40, oy + (ev.clientY - sy)));
          boxEl.style.left = Math.round(nx) + 'px';
          boxEl.style.top = Math.round(ny) + 'px';
        }
        function up(ev) {
          bar.removeEventListener('pointermove', mv);
          bar.removeEventListener('pointerup', up);
          bar.removeEventListener('pointercancel', up);
          try { bar.releasePointerCapture(ev.pointerId); } catch (err) {}
          var mEnd = getDesktopMetrics();
          XP.setAppPos(appId, (parseFloat(boxEl.style.left) || 0) / mEnd.w, (parseFloat(boxEl.style.top) || 0) / mEnd.h);
        }
        bar.addEventListener('pointermove', mv);
        bar.addEventListener('pointerup', up);
        bar.addEventListener('pointercancel', up);
      };
    }

    // Winamp buttons & volume slider
    var waPlay = root.querySelector('#wa-play');
    if (waPlay) waPlay.onclick = function () { XP.toggleSpeakers(); };
    var waStop = root.querySelector('#wa-stop');
    if (waStop) waStop.onclick = function () { XP.toggleSpeakers(false); };
    var waPrev = root.querySelector('#wa-prev');
    if (waPrev) waPrev.onclick = function () {
      if (!st.speakersOn) XP.toggleSpeakers(true);
      if (window.App.Audio.prevTrack) window.App.Audio.prevTrack();
      window.App.Audio.playXpClick();
      XP.emit();
    };
    var waNext = root.querySelector('#wa-next');
    if (waNext) waNext.onclick = function () {
      if (!st.speakersOn) XP.toggleSpeakers(true);
      window.App.Audio.nextTrack();
      window.App.Audio.playXpClick();
      XP.emit();
    };
    var waVol = root.querySelector('#wa-vol');
    if (waVol) waVol.oninput = function () {
      XP.setSpeakerVolume(parseInt(this.value, 10) / 100);
    };

    // Notepad editor
    var npEd = root.querySelector('#np-editor');
    if (npEd) npEd.oninput = function () {
      if (typeof XP.setNotepadText === 'function') XP.setNotepadText(this.value);
      else st.notepadText = this.value;
    };

    // Internet Explorer 6 controls & 2004 site interactions
    function flashIeStatus(statusKey) {
      ieStatusKey = statusKey;
      var stEl = root && root.querySelector('#ie-status-label');
      if (stEl) {
        var curC = findIeCase(st);
        stEl.textContent = '🌐 ' + getIeStatusText() + ' • ' + ((curC && curC.retroUrl) ? curC.retroUrl : '');
      }
      clearTimeout(ieStatusTimer);
      ieStatusTimer = setTimeout(function () {
        ieStatusKey = 'done';
        var stEl2 = root && root.querySelector('#ie-status-label');
        if (stEl2) {
          var curC2 = findIeCase(st);
          stEl2.textContent = '🌐 ' + getIeStatusText() + ' • ' + ((curC2 && curC2.retroUrl) ? curC2.retroUrl : '');
        }
      }, 320);
    }

    var ieTitlebar = root.querySelector('#ie-titlebar');
    if (ieTitlebar) {
      ieTitlebar.ondblclick = function (e) {
        if (e.target && e.target.closest && e.target.closest('.xp-win-controls')) return;
        XP.toggleMaximizeIe();
      };
    }
    var ieBtnMax = root.querySelector('#ie-btn-max');
    if (ieBtnMax) ieBtnMax.onclick = function (e) { e.stopPropagation(); XP.toggleMaximizeIe(); };
    var ieBack = root.querySelector('#ie-back');
    if (ieBack) ieBack.onclick = function () { ieHitCount++; XP.ieBack(); };
    var ieFwd = root.querySelector('#ie-forward');
    if (ieFwd) ieFwd.onclick = function () { ieHitCount++; XP.ieForward(); };
    var ieHome = root.querySelector('#ie-home');
    if (ieHome) ieHome.onclick = function () { ieHitCount++; XP.ieHome(); };
    var ieRefresh = root.querySelector('#ie-refresh');
    if (ieRefresh) ieRefresh.onclick = function () {
      ieHitCount++;
      if (window.App.Audio && window.App.Audio.playIeClick) window.App.Audio.playIeClick();
      else if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
      flashIeStatus('refreshing');
      var vp = root.querySelector('#ie-viewport');
      if (vp) {
        vp.style.opacity = '0.45';
        setTimeout(function () { if (vp) vp.style.opacity = ''; }, 130);
      }
      render();
    };
    var ieFavToggle = root.querySelector('#ie-fav-toggle');
    if (ieFavToggle) ieFavToggle.onclick = function () {
      ieFavoritesOpen = !ieFavoritesOpen;
      if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
      render();
    };
    var ieFavClose = root.querySelector('#ie-fav-close');
    if (ieFavClose) ieFavClose.onclick = function () {
      ieFavoritesOpen = false;
      if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
      render();
    };
    var ieUrlSelect = root.querySelector('#ie-url-select');
    if (ieUrlSelect) {
      ieUrlSelect.onchange = function () {
        ieHitCount++;
        XP.ieNavigate(this.value);
      };
    }
    var ieGoBtn = root.querySelector('#ie-go');
    if (ieGoBtn) {
      ieGoBtn.onclick = function () {
        ieHitCount++;
        if (ieUrlSelect) XP.ieNavigate(ieUrlSelect.value);
      };
    }
    var ieFavBtns = root.querySelectorAll('[data-ie-fav], [data-ie-goto]');
    for (var fi = 0; fi < ieFavBtns.length; fi++) {
      ieFavBtns[fi].onclick = function () {
        var cid = this.getAttribute('data-ie-fav') || this.getAttribute('data-ie-goto');
        ieHitCount++;
        XP.ieNavigate(cid);
      };
    }
    var ieRiffBtns = root.querySelectorAll('[data-ie-riff]');
    for (var irb = 0; irb < ieRiffBtns.length; irb++) {
      ieRiffBtns[irb].onclick = function () {
        if (window.App.Audio && window.App.Audio.playXpBootChime) window.App.Audio.playXpBootChime();
      };
    }
    var ieNextBtns = root.querySelectorAll('[data-ie-next-site]');
    for (var inb = 0; inb < ieNextBtns.length; inb++) {
      ieNextBtns[inb].onclick = function () {
        var cfgCases = (window.App.CONFIG && window.App.CONFIG.cases) || [];
        if (!cfgCases.length) return;
        var curIdx = 0;
        for (var ci = 0; ci < cfgCases.length; ci++) {
          if (cfgCases[ci].id === st.ieCaseId) { curIdx = ci; break; }
        }
        var nextCase = cfgCases[(curIdx + 1) % cfgCases.length];
        if (nextCase) {
          ieHitCount++;
          XP.ieNavigate(nextCase.id);
        }
      };
    }
    // GeoCities 1999 interactions
    var gcMidiBtns = root.querySelectorAll('[data-gc-midi]');
    for (var gmi = 0; gmi < gcMidiBtns.length; gmi++) {
      gcMidiBtns[gmi].onclick = function () {
        XP.toggleSpeakers();
        retroUi.midiOn = !!XP.state.speakersOn;
        showBalloon(XP.state.speakersOn
          ? pick('canyon_remix_99.mid playing through SoundBlaster 16!', 'canyon_remix_99.mid запущен через SoundBlaster 16!')
          : pick('MIDI background music paused.', 'Фоновая MIDI-музыка остановлена.'));
      };
    }
    var gbBtns = root.querySelectorAll('[data-retro-guestbook]');
    for (var gbi = 0; gbi < gbBtns.length; gbi++) {
      gbBtns[gbi].onclick = function () {
        var nextEntry = GUESTBOOK_POOL[retroUi.guestbookPoolIdx % GUESTBOOK_POOL.length];
        retroUi.guestbookPoolIdx++;
        retroUi.guestbookEntries = retroUi.guestbookEntries.concat([nextEntry]).slice(-5);
        if (window.App.Audio && window.App.Audio.playXpDing) window.App.Audio.playXpDing();
        showBalloon(pick('Guestbook entry posted via CGI-BIN Perl script! (1999)', 'Запись добавлена в Гостевую через CGI-BIN скрипт! (1999)'));
        render();
      };
    }
    // Craigsboard 2002 interactions
    var cbPostBtns = root.querySelectorAll('[data-cb-post]');
    for (var cbp = 0; cbp < cbPostBtns.length; cbp++) {
      cbPostBtns[cbp].onclick = function () {
        if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
        showBalloon(pick('craigsboard (2002): Posting requires a verified @hotmail.com or @aol.com address!', 'craigsboard (2002): Для подачи объявления нужен ящик на @hotmail.com или @aol.com!'));
      };
    }
    var cbFilterBtns = root.querySelectorAll('[data-cb-filter]');
    for (var cbf = 0; cbf < cbFilterBtns.length; cbf++) {
      cbFilterBtns[cbf].onclick = function () {
        retroUi.cbFilter = this.getAttribute('data-cb-filter') || 'all';
        if (window.App.Audio && window.App.Audio.playIeClick) window.App.Audio.playIeClick();
        render();
      };
    }
    var cbToggleBtns = root.querySelectorAll('[data-cb-toggle]');
    for (var cbt = 0; cbt < cbToggleBtns.length; cbt++) {
      cbToggleBtns[cbt].onclick = function () {
        var tid = this.getAttribute('data-cb-toggle');
        retroUi.cbExpandedId = (retroUi.cbExpandedId === tid) ? null : tid;
        if (window.App.Audio && window.App.Audio.playIeClick) window.App.Audio.playIeClick();
        render();
      };
    }
    var cbReplyBtns = root.querySelectorAll('[data-cb-reply]');
    for (var cbr = 0; cbr < cbReplyBtns.length; cbr++) {
      cbReplyBtns[cbr].onclick = function () {
        if (window.App.Audio && window.App.Audio.playXpDing) window.App.Audio.playXpDing();
        showBalloon(pick('Outlook Express 6: Draft opened! Remember 2002 safety tip #1: bring a friend to test heavy CRTs.', 'Outlook Express 6: Черновик открыт! Совет 2002 года: берите друга, чтобы тащить ЭЛТ-монитор.'));
      };
    }
    var cbBestBtns = root.querySelectorAll('[data-cb-best]');
    for (var cbb = 0; cbb < cbBestBtns.length; cbb++) {
      cbBestBtns[cbb].onclick = function () {
        var bid = this.getAttribute('data-cb-best');
        retroUi.cbBestOf[bid] = !retroUi.cbBestOf[bid];
        if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
        render();
      };
    }
    // Ask Reginaldo! 2000 interactions
    var abSelect = root.querySelector('#ab-q-select');
    if (abSelect) {
      abSelect.onchange = function () {
        retroUi.butlerQIdx = parseInt(this.value, 10) || 0;
        if (window.App.Audio && window.App.Audio.playIeClick) window.App.Audio.playIeClick();
        render();
      };
    }
    var abAskBtn = root.querySelector('#ab-ask-btn');
    if (abAskBtn) {
      abAskBtn.onclick = function () {
        if (abSelect) retroUi.butlerQIdx = parseInt(abSelect.value, 10) || 0;
        if (window.App.Audio && window.App.Audio.playXpDing) window.App.Audio.playXpDing();
        render();
      };
    }
    var butlerNextBtns = root.querySelectorAll('[data-butler-next]');
    for (var bni = 0; bni < butlerNextBtns.length; bni++) {
      butlerNextBtns[bni].onclick = function () {
        retroUi.butlerQIdx = (retroUi.butlerQIdx + 1) % BUTLER_QA.length;
        if (window.App.Audio && window.App.Audio.playIeClick) window.App.Audio.playIeClick();
        render();
      };
    }
    // Space Hamster Jam '98 interactions
    var jamPlanetBtns = root.querySelectorAll('[data-jam-planet]');
    for (var jpi = 0; jpi < jamPlanetBtns.length; jpi++) {
      jamPlanetBtns[jpi].onclick = function () {
        retroUi.jamPlanetIdx = parseInt(this.getAttribute('data-jam-planet'), 10) || 0;
        if (window.App.Audio && window.App.Audio.playIeClick) window.App.Audio.playIeClick();
        render();
      };
    }
    var hamsterTurboBtns = root.querySelectorAll('[data-hamster-turbo]');
    for (var hti = 0; hti < hamsterTurboBtns.length; hti++) {
      hamsterTurboBtns[hti].onclick = function () {
        retroUi.hamsterTurbo = !retroUi.hamsterTurbo;
        retroUi.hamsterDances += 42;
        if (window.App.Audio && window.App.Audio.playMineWin) window.App.Audio.playMineWin();
        render();
      };
    }
    var hamsterGagBtns = root.querySelectorAll('[data-hamster-gag]');
    for (var hgi = 0; hgi < hamsterGagBtns.length; hgi++) {
      hamsterGagBtns[hgi].onclick = function () {
        if (window.App.Audio && window.App.Audio.playXpDing) window.App.Audio.playXpDing();
        showBalloon(pick('IE 6 Pop-up Blocker: Nice try! "3D_Pipes_Screensaver.scr" is just a nostalgic joke — your 64MB RAM is 100% safe :)', 'Блокировщик IE 6: Ха-ха, никаких .scr-файлов — только добрая ностальгия по 3D-трубам из Windows! Ваши 64 МБ ОЗУ в безопасности :)'));
      };
    }
    var openIeFromCases = root.querySelectorAll('[data-open-ie-case]');
    for (var oic = 0; oic < openIeFromCases.length; oic++) {
      openIeFromCases[oic].onclick = function () {
        var cid = this.getAttribute('data-open-ie-case');
        ieHitCount++;
        XP.openApp('ie', cid);
      };
    }

    // Minesweeper interactions (in-place update, zero desktop flicker!)
    function refreshMinesInPlace() {
      var gridEl = root.querySelector('#ms-grid');
      if (gridEl) gridEl.innerHTML = renderMinesGridHtml();
      var remEl = root.querySelector('#ms-mines');
      if (remEl) remEl.textContent = String(Math.max(0, MS_MINES - ms.flags)).padStart(3, '0');
      var faceEl = root.querySelector('#ms-reset');
      if (faceEl) faceEl.textContent = ms.status === 'won' ? '😎' : (ms.status === 'lost' ? '😵' : '🙂');
      var timEl = root.querySelector('#ms-timer');
      if (timEl) timEl.textContent = String(ms.seconds).padStart(3, '0');
    }
    var msReset = root.querySelector('#ms-reset');
    if (msReset) msReset.onclick = function () {
      resetMinesweeper();
      window.App.Audio.playXpClick();
      refreshMinesInPlace();
    };
    var msWin = root.querySelector('#xp-win-mines');
    if (msWin) {
      msWin.oncontextmenu = function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (ctxMenu) {
          ctxMenu = null;
          var existingCtx = root.querySelector('#xp-ctx-menu');
          if (existingCtx && existingCtx.parentNode) existingCtx.parentNode.removeChild(existingCtx);
        }
      };
    }
    var msGrid = root.querySelector('#ms-grid');
    if (msGrid) {
      msGrid.onclick = function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('[data-ms-idx]') : null;
        if (!btn) return;
        revealCell(parseInt(btn.getAttribute('data-ms-idx'), 10));
        refreshMinesInPlace();
      };
      msGrid.oncontextmenu = function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (ctxMenu) {
          ctxMenu = null;
          var existingCtx = root.querySelector('#xp-ctx-menu');
          if (existingCtx && existingCtx.parentNode) existingCtx.parentNode.removeChild(existingCtx);
        }
        var btn = e.target && e.target.closest ? e.target.closest('[data-ms-idx]') : null;
        if (!btn || ms.status !== 'playing') return;
        var cell = ms.cells[parseInt(btn.getAttribute('data-ms-idx'), 10)];
        if (!cell || cell.open) return;
        if (!cell.flag && ms.flags >= MS_MINES) return;
        cell.flag = !cell.flag;
        ms.flags = Math.max(0, Math.min(MS_MINES, ms.flags + (cell.flag ? 1 : -1)));
        syncMinesToState();
        if (window.App.Audio.playMineFlag) window.App.Audio.playMineFlag();
        refreshMinesInPlace();
      };
    }

    // Copy buttons
    var copyBtns = root.querySelectorAll('[data-copy]');
    for (var c = 0; c < copyBtns.length; c++) {
      copyBtns[c].onclick = function () {
        copyText(this.getAttribute('data-copy'));
      };
    }
  }

  function init(containerEl, onZoomOut) {
    root = containerEl;
    onZoomOutCallback = onZoomOut;
    window.App.XPState.subscribe(render);
    if (window.App.I18n && window.App.I18n.onChange) {
      window.App.I18n.onChange(function () {
        lastRenderedSig = '';
        render();
      });
    }
    render();
    if (!keydownBound) {
      keydownBound = true;
      window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') {
          if (bsodOpen) {
            e.stopImmediatePropagation();
            closeBsod();
          } else if (ctxMenu) {
            e.stopImmediatePropagation();
            ctxMenu = null;
            render();
          }
        }
      }, true);
    }
    if (!layerObserver && typeof MutationObserver === 'function' && root) {
      layerObserver = new MutationObserver(function () {
        var hidden = isLayerHidden();
        if (hidden) {
          if (winampRaf) {
            cancelAnimationFrame(winampRaf);
            winampRaf = null;
          }
        } else {
          var st = window.App.XPState.state;
          if (st.winampOpen && !st.winampMinimized && st.screenMode === 'desktop' && !winampRaf) {
            startWinampLoop();
          }
          flushBalloonQueue();
        }
      });
      layerObserver.observe(root, { attributes: true, attributeFilter: ['style'] });
    }
    if (!clockInterval) {
      clockInterval = setInterval(function () {
        var clk = root && root.querySelector('#xp-clock');
        if (clk) clk.textContent = formatClock();
      }, 15000);
    }
  }

  return {
    init: init,
    render: render
  };
})();
