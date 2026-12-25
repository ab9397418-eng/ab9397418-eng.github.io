window.App = window.App || {};

window.App.XPState = (function () {
  var cfg = window.App.CONFIG;
  var listeners = [];
  var STORAGE_KEY = 'webdev_xp_state_v1';
  var isDemoQuery = (typeof window !== 'undefined' && window.location && (window.location.search || '').indexOf('demo=') !== -1);
  var saveTimer = null;

  var DEFAULT_CASE_ID = (cfg && cfg.cases && cfg.cases[0] && cfg.cases[0].id) ? cfg.cases[0].id : 'geocities';
  var DEFAULT_WINDOW_ORDER = ['winamp', 'minesweeper', 'notepad', 'ie'];

  function normalizeTabId(tab) {
    if (tab === 'pitch') return 'overview';
    if (tab === 'resume') return 'skills';
    if (tab === 'overview' || tab === 'cases' || tab === 'skills' || tab === 'contact') return tab;
    return 'overview';
  }

  function findCaseById(caseId) {
    if (!cfg || !cfg.cases) return null;
    for (var i = 0; i < cfg.cases.length; i++) {
      if (cfg.cases[i].id === caseId) return cfg.cases[i];
    }
    return null;
  }

  function playIeNavSound() {
    var A = window.App.Audio;
    if (!A) return;
    if (typeof A.playIeClick === 'function') {
      A.playIeClick();
    } else if (typeof A.playXpClick === 'function') {
      A.playXpClick();
    }
  }

  var state = {
    lampOn: false,
    garlandMode: 0, // 0 = off, 1 = warm steady, 2 = festive twinkle, 3 = running wave
    speakersOn: false,
    speakerVolume: 0.68,
    pcOn: false,
    pcBooted: false,
    monitorOn: false,
    screenMode: 'off', // 'off' | 'turning_on' | 'no_signal' | 'booting' | 'desktop' | 'turning_off'
    crtAnim: 0,
    degaussAnim: 0, // 0..1 decaying CRT degauss ripple + chromatic aberration
    bootTimer: 0,
    secretCdUnlocked: false,
    xpTheme: 'blue', // 'blue' | 'olive' | 'silver'
    hoveredIcon: null, // 'ie' | 'winamp' | 'notepad' | 'minesweeper' | null
    shortcutHovered: false,
    shortcutSelected: false,
    selectedIcon: null,
    promoOpen: false,
    promoMinimized: false,
    promoMaximized: false,
    promoScrollRatio: 0,
    winNorm: { x: 0.13, y: 0.05, w: 0.74, h: 0.85 },
    activeTab: 'overview',
    activeWindow: null, // 'ie' | 'winamp' | 'notepad' | 'minesweeper' | null
    windowOrder: DEFAULT_WINDOW_ORDER.slice(),
    winampOpen: false,
    winampMinimized: false,
    winampPos: { x: 0.57, y: 0.08 },
    notepadOpen: false,
    notepadMinimized: false,
    notepadPos: { x: 0.16, y: 0.14 },
    notepadText: null,
    minesOpen: false,
    minesMinimized: false,
    minesPos: { x: 0.34, y: 0.10 },
    mines: {
      minesLeft: 10,
      seconds: 0,
      status: 'playing', // 'playing' | 'won' | 'lost'
      resetSeq: 0
    },
    ieOpen: false,
    ieMinimized: false,
    ieMaximized: false,
    iePos: { x: 0.08, y: 0.04 },
    ieCaseId: DEFAULT_CASE_ID,
    ieHistory: [DEFAULT_CASE_ID],
    ieHistoryIndex: 0,
    startMenuOpen: false,
    cursorU: 0.5,
    cursorV: 0.5,
    cursorOnScreen: false,
    secretsFound: {
      lamp: false,
      pc: false,
      garland: false,
      notepad: false,
      window: false,
      cat: false,
      cd: false,
      minesWin: false
    },
    pendingBalloon: null,
    dirty: true
  };

  function saveStateNow() {
    if (isDemoQuery) return;
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      var payload = {
        theme: state.xpTheme,
        secretsFound: state.secretsFound,
        notepadText: state.notepadText,
        muted: (window.App.Audio && window.App.Audio.isMuted) ? !!window.App.Audio.isMuted() : false,
        lang: (window.App.I18n && window.App.I18n.getLang) ? window.App.I18n.getLang() : 'en'
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {}
  }

  function scheduleSave() {
    if (isDemoQuery) return;
    if (saveTimer) return;
    saveTimer = setTimeout(function () {
      saveTimer = null;
      saveStateNow();
    }, 120);
  }

  function loadSavedState() {
    if (isDemoQuery) return;
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return;
      if (data.theme === 'blue' || data.theme === 'olive' || data.theme === 'silver') {
        state.xpTheme = data.theme;
      }
      if (data.secretsFound && typeof data.secretsFound === 'object') {
        for (var k in state.secretsFound) {
          if (Object.prototype.hasOwnProperty.call(state.secretsFound, k) && data.secretsFound[k]) {
            state.secretsFound[k] = true;
          }
        }
        if (state.secretsFound.cd) {
          state.secretCdUnlocked = true;
          if (window.App.Audio && window.App.Audio.unlockBonusTrack) {
            window.App.Audio.unlockBonusTrack();
          }
        }
      }
      if (data.notepadText === null || typeof data.notepadText === 'string') {
        state.notepadText = data.notepadText;
      }
      if (typeof data.muted === 'boolean' && window.App.Audio && window.App.Audio.setMuted) {
        window.App.Audio.setMuted(data.muted);
      }
    } catch (e) {}
  }

  loadSavedState();

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', saveStateNow);
    window.addEventListener('beforeunload', saveStateNow);
  }

  function isAppVisible(appId) {
    if (appId === 'winamp') return state.winampOpen && !state.winampMinimized;
    if (appId === 'notepad') return state.notepadOpen && !state.notepadMinimized;
    if (appId === 'minesweeper') return state.minesOpen && !state.minesMinimized;
    if (appId === 'ie') return state.ieOpen && !state.ieMinimized;
    return false;
  }

  function moveToTopOrder(winKey) {
    var idx = state.windowOrder.indexOf(winKey);
    if (idx === -1) {
      state.windowOrder.push(winKey);
    } else if (idx !== state.windowOrder.length - 1) {
      state.windowOrder.splice(idx, 1);
      state.windowOrder.push(winKey);
    }
  }

  function pickNextActiveWindow() {
    for (var i = state.windowOrder.length - 1; i >= 0; i--) {
      if (isAppVisible(state.windowOrder[i])) {
        return state.windowOrder[i];
      }
    }
    return null;
  }

  function emit() {
    state.dirty = true;
    scheduleSave();
    for (var i = 0; i < listeners.length; i++) {
      listeners[i](state);
    }
  }

  function subscribe(fn) {
    listeners.push(fn);
  }

  function markSecret(key, silent) {
    if (state.secretsFound && key in state.secretsFound && !state.secretsFound[key]) {
      state.secretsFound[key] = true;
      if (!silent) emit();
    }
  }

  function setNotepadText(text) {
    var next = (text === null || text === undefined) ? null : String(text);
    if (next === state.notepadText) return;
    state.notepadText = next;
    scheduleSave();
  }

  function setMinesState(minesLeft, seconds, status) {
    var nextLeft = Math.max(0, Math.min(999, minesLeft | 0));
    var nextSec = Math.max(0, Math.min(999, seconds | 0));
    var nextStatus = status || 'playing';
    if (state.mines.minesLeft === nextLeft && state.mines.seconds === nextSec && state.mines.status === nextStatus) {
      return;
    }
    state.mines.minesLeft = nextLeft;
    state.mines.seconds = nextSec;
    state.mines.status = nextStatus;
    state.dirty = true;
  }

  function bringToFront(winKey) {
    if (winKey !== 'winamp' && winKey !== 'notepad' && winKey !== 'minesweeper' && winKey !== 'ie') return;
    var changed = (state.activeWindow !== winKey) || (state.windowOrder[state.windowOrder.length - 1] !== winKey);
    moveToTopOrder(winKey);
    state.activeWindow = winKey;
    if (changed) emit();
  }

  function pushBalloon(msg) {
    state.pendingBalloon = { text: msg, id: Date.now() + Math.random() };
    emit();
  }

  function resetAllAppsOnPowerOff() {
    state.promoOpen = false;
    state.promoMinimized = false;
    state.promoMaximized = false;
    state.promoScrollRatio = 0;
    state.winampOpen = false;
    state.winampMinimized = false;
    state.winampPos = { x: 0.57, y: 0.08 };
    state.notepadOpen = false;
    state.notepadMinimized = false;
    state.minesOpen = false;
    state.minesMinimized = false;
    state.minesPos = { x: 0.34, y: 0.10 };
    state.mines = {
      minesLeft: 10,
      seconds: 0,
      status: 'playing',
      resetSeq: (state.mines ? state.mines.resetSeq : 0) + 1
    };
    state.ieOpen = false;
    state.ieMinimized = false;
    state.ieMaximized = false;
    state.ieCaseId = DEFAULT_CASE_ID;
    state.ieHistory = [DEFAULT_CASE_ID];
    state.ieHistoryIndex = 0;
    state.windowOrder = DEFAULT_WINDOW_ORDER.slice();
    state.activeWindow = null;
    state.startMenuOpen = false;
    state.selectedIcon = null;
    state.shortcutSelected = false;
    state.hoveredIcon = null;
    state.shortcutHovered = false;
  }

  function togglePc(forceVal) {
    var next = typeof forceVal === 'boolean' ? forceVal : !state.pcOn;
    if (next === state.pcOn) return;
    state.pcOn = next;
    if (window.App.Audio && window.App.Audio.playPcSwitch) {
      window.App.Audio.playPcSwitch(next);
    }

    if (next) {
      markSecret('pc', true);
      state.pcBooted = false;
      state.bootTimer = 0;
      if (state.monitorOn) {
        state.screenMode = 'booting';
      }
    } else {
      state.pcBooted = false;
      state.bootTimer = 0;
      resetAllAppsOnPowerOff();
      if (state.monitorOn) {
        state.screenMode = 'no_signal';
      }
    }
    emit();
  }

  function toggleMonitor(forceVal) {
    var next = typeof forceVal === 'boolean' ? forceVal : !state.monitorOn;
    if (next === state.monitorOn) return;
    state.monitorOn = next;
    if (window.App.Audio && window.App.Audio.playMonitorSwitch) {
      window.App.Audio.playMonitorSwitch(next);
    }

    if (next) {
      state.screenMode = 'turning_on';
      state.crtAnim = 0;
      state.degaussAnim = 1.0;
    } else {
      state.screenMode = 'turning_off';
      state.crtAnim = 0;
      state.degaussAnim = 0;
      state.startMenuOpen = false;
    }
    emit();
  }

  function toggleLamp(forceVal, silent) {
    var next = typeof forceVal === 'boolean' ? forceVal : !state.lampOn;
    if (next === state.lampOn) return;
    state.lampOn = next;
    if (next) state.secretsFound.lamp = true;
    if (!silent && window.App.Audio && window.App.Audio.playLampSwitch) {
      window.App.Audio.playLampSwitch(next);
    }
    emit();
  }

  function cycleGarland(forceMode) {
    var next = typeof forceMode === 'number' ? forceMode : ((state.garlandMode + 1) % 4);
    state.garlandMode = next;
    if (next > 0) state.secretsFound.garland = true;
    if (window.App.Audio && window.App.Audio.playGarlandClick) {
      window.App.Audio.playGarlandClick(next > 0);
    } else if (window.App.Audio && window.App.Audio.playLampSwitch) {
      window.App.Audio.playLampSwitch(next > 0);
    }
    emit();
    return next;
  }

  function toggleSpeakers(forceVal) {
    var next = typeof forceVal === 'boolean' ? forceVal : !state.speakersOn;
    if (next === state.speakersOn) return;
    state.speakersOn = next;
    if (window.App.Audio && window.App.Audio.playSpeakerSwitch) {
      window.App.Audio.playSpeakerSwitch(next);
    }
    if (next) {
      if (window.App.Audio && window.App.Audio.startMusic) window.App.Audio.startMusic();
    } else {
      if (window.App.Audio && window.App.Audio.stopMusic) window.App.Audio.stopMusic();
    }
    emit();
  }

  function setSpeakerVolume(vol) {
    var clamped = Math.max(0, Math.min(1, vol));
    if (Math.abs(clamped - state.speakerVolume) < 0.001) return;
    state.speakerVolume = clamped;
    if (window.App.Audio && window.App.Audio.setVolume) {
      window.App.Audio.setVolume(clamped);
    }
    emit();
  }

  function unlockSecretCd() {
    var firstTime = !state.secretCdUnlocked;
    state.secretCdUnlocked = true;
    state.secretsFound.cd = true;
    if (window.App.Audio && window.App.Audio.unlockBonusTrack) {
      window.App.Audio.unlockBonusTrack();
    }
    if (!state.speakersOn) {
      state.speakersOn = true;
      if (window.App.Audio && window.App.Audio.startMusic) window.App.Audio.startMusic();
    }
    if (window.App.Audio && window.App.Audio.selectBonusTrack) {
      window.App.Audio.selectBonusTrack();
    }
    if (window.App.Audio && window.App.Audio.playXpDing) {
      window.App.Audio.playXpDing();
    }
    var i18n = window.App.I18n;
    pushBalloon(firstTime
      ? (i18n ? i18n.pick('Secret CD "Demo Disc 2004" found! Bonus track is now playing on the speakers and in Winamp.', 'Обнаружен секретный диск «Demo Disc 2004»! Бонус-трек запущен в колонках и Winamp.') : 'Secret CD "Demo Disc 2004" found! Bonus track is now playing on the speakers and in Winamp.')
      : (i18n ? i18n.pick('Playing bonus track from "Demo Disc 2004" ♪', 'Воспроизводится бонус-трек с диска «Demo Disc 2004» ♪') : 'Playing bonus track from "Demo Disc 2004" ♪'));
    emit();
  }

  function setXpTheme(theme) {
    if (theme !== 'blue' && theme !== 'olive' && theme !== 'silver') return;
    if (state.xpTheme === theme) return;
    state.xpTheme = theme;
    if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
    emit();
  }

  function focusApp(appId) {
    bringToFront(appId);
  }

  function openApp(appId, arg) {
    if (state.screenMode !== 'desktop') return;
    state.startMenuOpen = false;
    if (appId === 'promo') {
      openApp('ie');
      return;
    }
    if (appId === 'ie') {
      state.ieOpen = true;
      state.ieMinimized = false;
      moveToTopOrder('ie');
      state.activeWindow = 'ie';
      state.selectedIcon = 'ie';
      if (arg && findCaseById(arg)) {
        if (state.ieCaseId !== arg) {
          state.ieHistory = state.ieHistory.slice(0, state.ieHistoryIndex + 1);
          state.ieHistory.push(arg);
          state.ieHistoryIndex = state.ieHistory.length - 1;
          state.ieCaseId = arg;
        }
      }
      playIeNavSound();
      emit();
      return;
    }
    if (appId === 'winamp') {
      state.winampOpen = true;
      state.winampMinimized = false;
      moveToTopOrder('winamp');
      state.activeWindow = 'winamp';
      state.selectedIcon = 'winamp';
    } else if (appId === 'notepad') {
      state.notepadOpen = true;
      state.notepadMinimized = false;
      moveToTopOrder('notepad');
      state.activeWindow = 'notepad';
      state.selectedIcon = 'notepad';
    } else if (appId === 'minesweeper') {
      state.minesOpen = true;
      state.minesMinimized = false;
      moveToTopOrder('minesweeper');
      state.activeWindow = 'minesweeper';
      state.selectedIcon = 'minesweeper';
    }
    if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
    emit();
  }

  function closeApp(appId) {
    if (appId === 'promo') {
      closePromo();
      return;
    }
    if (appId === 'winamp') {
      state.winampOpen = false;
      state.winampMinimized = false;
    } else if (appId === 'notepad') {
      state.notepadOpen = false;
      state.notepadMinimized = false;
    } else if (appId === 'minesweeper') {
      state.minesOpen = false;
      state.minesMinimized = false;
    } else if (appId === 'ie') {
      state.ieOpen = false;
      state.ieMinimized = false;
    }
    if (state.activeWindow === appId) {
      state.activeWindow = pickNextActiveWindow();
    }
    if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
    emit();
  }

  function toggleMinimizeApp(appId) {
    if (appId === 'promo') {
      toggleMinimizePromo();
      return;
    }
    if (appId === 'ie') {
      if (!state.ieOpen) { openApp('ie'); return; }
      if (state.ieMinimized) {
        state.ieMinimized = false;
        moveToTopOrder('ie');
        state.activeWindow = 'ie';
      } else if (state.activeWindow !== 'ie') {
        moveToTopOrder('ie');
        state.activeWindow = 'ie';
      } else {
        state.ieMinimized = true;
        state.activeWindow = pickNextActiveWindow();
      }
    } else if (appId === 'winamp') {
      if (!state.winampOpen) { openApp('winamp'); return; }
      if (state.winampMinimized) {
        state.winampMinimized = false;
        moveToTopOrder('winamp');
        state.activeWindow = 'winamp';
      } else if (state.activeWindow !== 'winamp') {
        moveToTopOrder('winamp');
        state.activeWindow = 'winamp';
      } else {
        state.winampMinimized = true;
        state.activeWindow = pickNextActiveWindow();
      }
    } else if (appId === 'notepad') {
      if (!state.notepadOpen) { openApp('notepad'); return; }
      if (state.notepadMinimized) {
        state.notepadMinimized = false;
        moveToTopOrder('notepad');
        state.activeWindow = 'notepad';
      } else if (state.activeWindow !== 'notepad') {
        moveToTopOrder('notepad');
        state.activeWindow = 'notepad';
      } else {
        state.notepadMinimized = true;
        state.activeWindow = pickNextActiveWindow();
      }
    } else if (appId === 'minesweeper') {
      if (!state.minesOpen) { openApp('minesweeper'); return; }
      if (state.minesMinimized) {
        state.minesMinimized = false;
        moveToTopOrder('minesweeper');
        state.activeWindow = 'minesweeper';
      } else if (state.activeWindow !== 'minesweeper') {
        moveToTopOrder('minesweeper');
        state.activeWindow = 'minesweeper';
      } else {
        state.minesMinimized = true;
        state.activeWindow = pickNextActiveWindow();
      }
    }
    state.startMenuOpen = false;
    if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
    emit();
  }

  function toggleMaximizeIe() {
    if (!state.ieOpen) return;
    state.ieMaximized = !state.ieMaximized;
    state.ieMinimized = false;
    moveToTopOrder('ie');
    state.activeWindow = 'ie';
    if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
    emit();
  }

  function ieNavigate(caseId) {
    var target = findCaseById(caseId);
    if (!target) return;
    if (!state.ieOpen && state.screenMode === 'desktop') {
      state.ieOpen = true;
      state.ieMinimized = false;
    }
    if (state.ieCaseId !== target.id) {
      state.ieHistory = state.ieHistory.slice(0, state.ieHistoryIndex + 1);
      state.ieHistory.push(target.id);
      state.ieHistoryIndex = state.ieHistory.length - 1;
      state.ieCaseId = target.id;
    }
    moveToTopOrder('ie');
    state.activeWindow = 'ie';
    state.startMenuOpen = false;
    playIeNavSound();
    emit();
  }

  function ieBack() {
    if (state.ieHistoryIndex <= 0) return;
    state.ieHistoryIndex--;
    state.ieCaseId = state.ieHistory[state.ieHistoryIndex];
    moveToTopOrder('ie');
    state.activeWindow = 'ie';
    playIeNavSound();
    emit();
  }

  function ieForward() {
    if (state.ieHistoryIndex >= state.ieHistory.length - 1) return;
    state.ieHistoryIndex++;
    state.ieCaseId = state.ieHistory[state.ieHistoryIndex];
    moveToTopOrder('ie');
    state.activeWindow = 'ie';
    playIeNavSound();
    emit();
  }

  function ieHome() {
    if (state.ieCaseId !== DEFAULT_CASE_ID) {
      ieNavigate(DEFAULT_CASE_ID);
    } else {
      moveToTopOrder('ie');
      state.activeWindow = 'ie';
      playIeNavSound();
      emit();
    }
  }

  function setAppPos(appId, nx, ny) {
    var pos = {
      x: Math.max(-0.2, Math.min(0.88, nx)),
      y: Math.max(0.0, Math.min(0.85, ny))
    };
    if (appId === 'winamp') state.winampPos = pos;
    else if (appId === 'notepad') state.notepadPos = pos;
    else if (appId === 'minesweeper') state.minesPos = pos;
    else if (appId === 'ie') state.iePos = pos;
    state.dirty = true;
  }

  function openPromo(arg) {
    openApp('ie', findCaseById(arg) ? arg : undefined);
  }

  function closePromo() {}
  function minimizePromo() {}
  function restorePromo() { openApp('ie'); }
  function toggleMinimizePromo() { toggleMinimizeApp('ie'); }
  function toggleMaximizePromo() { toggleMaximizeIe(); }

  function setWinNorm(nx, ny, nw, nh) {
    state.winNorm = {
      x: Math.max(-0.5, Math.min(0.95, nx)),
      y: Math.max(0, Math.min(0.95, ny)),
      w: Math.max(0.25, Math.min(1.0, nw)),
      h: Math.max(0.25, Math.min(1.0, nh))
    };
    state.dirty = true;
  }

  function setPromoScrollRatio(ratio) {
    var clamped = Math.max(0, Math.min(1, ratio || 0));
    if (Math.abs(clamped - state.promoScrollRatio) > 0.01) {
      state.promoScrollRatio = clamped;
      state.dirty = true;
    }
  }

  function setTab(tab) {
    var nextTab = normalizeTabId(tab);
    if (state.activeTab === nextTab) return;
    state.activeTab = nextTab;
    state.promoScrollRatio = 0;
    if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
    emit();
  }

  function toggleStartMenu(forceVal) {
    if (state.screenMode !== 'desktop') return;
    state.startMenuOpen = typeof forceVal === 'boolean' ? forceVal : !state.startMenuOpen;
    if (window.App.Audio && window.App.Audio.playXpClick) window.App.Audio.playXpClick();
    emit();
  }

  function update(dt) {
    if (state.degaussAnim > 0) {
      state.degaussAnim = Math.max(0, state.degaussAnim - dt / 0.85);
    }

    if (state.screenMode === 'turning_on') {
      state.crtAnim += dt / 0.24;
      state.dirty = true;
      if (state.crtAnim >= 1) {
        state.crtAnim = 1;
        if (state.pcOn) {
          state.screenMode = state.pcBooted ? 'desktop' : 'booting';
        } else {
          state.screenMode = 'no_signal';
        }
        emit();
      }
    } else if (state.screenMode === 'turning_off') {
      state.crtAnim += dt / 0.20;
      state.dirty = true;
      if (state.crtAnim >= 1) {
        state.crtAnim = 1;
        state.screenMode = 'off';
        emit();
      }
    } else if (state.screenMode === 'booting') {
      state.bootTimer += dt;
      state.dirty = true;
      if (state.bootTimer >= 1.55) {
        state.pcBooted = true;
        state.screenMode = 'desktop';
        if (window.App.Audio && window.App.Audio.playXpBootChime) {
          window.App.Audio.playXpBootChime();
        }
        emit();
      }
    } else if (state.pcOn && !state.pcBooted) {
      // PC boots in background even if monitor is off
      state.bootTimer += dt;
      if (state.bootTimer >= 1.55) {
        state.pcBooted = true;
      }
    } else if (state.screenMode === 'no_signal') {
      state.dirty = true; // Gentle floating OSD box
    } else if (state.screenMode === 'desktop' && state.winampOpen && !state.winampMinimized && state.speakersOn) {
      state.dirty = true; // Animate mini Winamp spectrum on 3D CRT monitor
    }
  }

  function applyDemoMode(mode) {
    if (!mode) return;
    state.lampOn = true;
    state.garlandMode = 2;
    state.speakersOn = true;
    state.pcOn = true;
    state.pcBooted = true;
    state.monitorOn = true;
    state.screenMode = 'desktop';
    state.degaussAnim = 0;

    // Sync procedural audio through standard paths (auto-resumes on first user gesture if blocked by autoplay)
    var A = window.App.Audio;
    if (A) {
      try {
        if (typeof A.syncFromState === 'function') {
          A.syncFromState(state);
        } else {
          if (typeof A.playPcSwitch === 'function') A.playPcSwitch(true);
          if (typeof A.playMonitorSwitch === 'function') A.playMonitorSwitch(true);
          if (typeof A.startMusic === 'function') A.startMusic();
        }
      } catch (e) {}
    }

    if (mode === 'ie' || mode === 'xp_open' || mode === 'zoom' || mode === 'zoom_max' || mode === 'zoom_min' || mode === 'winamp') {
      state.ieOpen = true;
      state.ieMinimized = (mode === 'zoom_min');
      state.ieMaximized = (mode === 'zoom_max');
      state.selectedIcon = 'ie';
      if (mode === 'winamp') {
        state.winampOpen = true;
        moveToTopOrder('ie');
        moveToTopOrder('winamp');
        state.activeWindow = 'winamp';
      } else if (mode === 'zoom_min') {
        state.activeWindow = null;
      } else {
        moveToTopOrder('ie');
        state.activeWindow = 'ie';
      }
    }
    emit();
  }

  return {
    state: state,
    subscribe: subscribe,
    emit: emit,
    saveState: saveStateNow,
    setNotepadText: setNotepadText,
    setMinesState: setMinesState,
    bringToFront: bringToFront,
    markSecret: markSecret,
    togglePc: togglePc,
    toggleMonitor: toggleMonitor,
    toggleLamp: toggleLamp,
    cycleGarland: cycleGarland,
    toggleSpeakers: toggleSpeakers,
    setSpeakerVolume: setSpeakerVolume,
    unlockSecretCd: unlockSecretCd,
    setXpTheme: setXpTheme,
    focusApp: focusApp,
    openApp: openApp,
    closeApp: closeApp,
    toggleMinimizeApp: toggleMinimizeApp,
    toggleMaximizeIe: toggleMaximizeIe,
    ieNavigate: ieNavigate,
    ieBack: ieBack,
    ieForward: ieForward,
    ieHome: ieHome,
    setAppPos: setAppPos,
    openPromo: openPromo,
    closePromo: closePromo,
    minimizePromo: minimizePromo,
    toggleMinimizePromo: toggleMinimizePromo,
    toggleMaximizePromo: toggleMaximizePromo,
    setWinNorm: setWinNorm,
    setPromoScrollRatio: setPromoScrollRatio,
    setTab: setTab,
    toggleStartMenu: toggleStartMenu,
    update: update,
    applyDemoMode: applyDemoMode
  };
})();
