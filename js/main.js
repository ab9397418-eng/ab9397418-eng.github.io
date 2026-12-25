window.App = window.App || {};

(function () {
  var E = window.App.Engine3D;
  var XP = window.App.XPState;
  var XPCanvas = window.App.XPCanvas;
  var XPDom = window.App.XPDom;
  var Audio = window.App.Audio;
  var I18n = window.App.I18n;

  function pick(enVal, ruVal) {
    return (I18n && I18n.pick) ? I18n.pick(enVal, ruVal) : enVal;
  }

  var canvas = document.getElementById('gl-canvas');
  var hudPrompt = document.getElementById('hud-prompt');
  var hudVolume = document.getElementById('hud-volume');
  var hudVolFill = document.getElementById('hud-vol-fill');
  var hudVolPct = document.getElementById('hud-vol-pct');
  var hudDock = document.getElementById('hud-dock');
  var xpLayer = document.getElementById('xp-fullscreen-layer');

  var renderer = E.createRenderer(canvas);
  var gl = renderer.gl;
  var textures = window.App.Textures.createAll(gl);
  var screenTex = XPCanvas.initTexture(gl);
  var scene = window.App.Scene.build(gl, textures, screenTex);

  // Camera poses
  var CAM_POS_INTRO = [0.68, 1.58, 2.08];
  var CAM_TARGET_INTRO = [-0.12, 1.18, -0.58];
  var CAM_POS_0 = [0.0, 1.32, 1.24];
  var CAM_TARGET_0 = [0.0, 1.05, -0.52];
  var CAM_POS_WIN = [-1.42, 1.56, -0.35];
  var CAM_TARGET_WIN = [-7.2, 1.48, -0.55];
  var CAM_POS_NOTE = [-0.67, 1.06, -0.04];
  var CAM_TARGET_NOTE = [-0.72, 0.77, -0.19];
  var CAM_POS_TV = [1.02, 1.06, -0.44];
  var CAM_TARGET_TV = [2.04, 1.00, -0.64];

  var FOV_0 = 54 * Math.PI / 180;
  var FOV_1 = 32 * Math.PI / 180;
  var FOV_WIN = 56 * Math.PI / 180;
  var FOV_NOTE = 40 * Math.PI / 180;
  var FOV_TV = 42 * Math.PI / 180;

  // Cinematic 2.4s intro state (camera glides to desk + lamp clicks on)
  var introProgress = 0.0;
  var introLampTriggered = false;
  var introDone = false;

  var zoomProgress = 0.0;
  var targetZoom = 0.0;
  var viewMode = 'desk'; // 'desk' | 'window' | 'notepad' | 'tv'
  var windowProgress = 0.0;
  var notepadProgress = 0.0;
  var tvProgress = 0.0;
  var pendingDemoAudioSync = false;
  var hoverWindowBias = 0.0;
  var peekActive = false;
  var demoPeekFixed = false;
  var smoothMouseX = 0.0;
  var smoothMouseY = 0.0;
  var MOUSE_DEADZONE = 0.14;
  var lookYaw = 0.0, targetLookYaw = 0.0;
  var lookPitch = 0.0, targetLookPitch = 0.0;
  var draggingLook = false;
  var lookStartX = 0, lookStartY = 0, lookOrigYaw = 0, lookOrigPitch = 0;

  // Touch swipe look state
  var touchDragging = false;
  var touchStartX = 0, touchStartY = 0, touchOrigYaw = 0, touchOrigPitch = 0;

  var mouseNDC = { x: 0, y: 0 };
  var mouseClient = { x: -1, y: -1 };
  var pendingPick = false;
  var pendingPickX = 0;
  var pendingPickY = 0;
  var hoveredKey = null;
  var lastViewProj = E.mat4Identity();
  var lastInvViewProj = E.mat4Identity();
  var lastCamPos = CAM_POS_0.slice();

  var isPageHidden = (typeof document !== 'undefined' && !!document.hidden);
  var contextLost = false;
  var contextBannerEl = null;
  var quickStartTimers = [];
  var pendingOpenIeAfterBoot = false;

  var reducedMotionMQ = (typeof window !== 'undefined' && window.matchMedia)
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  var prefersReducedMotion = !!(reducedMotionMQ && reducedMotionMQ.matches);
  if (reducedMotionMQ) {
    if (typeof reducedMotionMQ.addEventListener === 'function') {
      reducedMotionMQ.addEventListener('change', function (ev) {
        prefersReducedMotion = !!ev.matches;
      });
    } else if (typeof reducedMotionMQ.addListener === 'function') {
      reducedMotionMQ.addListener(function (ev) {
        prefersReducedMotion = !!ev.matches;
      });
    }
  }

  // Drag state for Speaker Volume Knob (rotary circular drag)
  var draggingVolume = false;
  var volCenterX = 0, volCenterY = 0;
  var volLastAngle = 0, volHasAngle = false, volCurrent = 0.68;
  var VOL_DEADZONE_PX = 8;
  var VOL_RAD_SENSITIVITY = 1 / (1.5 * Math.PI); // 270 deg physical knob sweep = 0..100%
  var volHudTimer = null;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function damp(cur, tgt, lambda, dt, eps) {
    var next = cur + (tgt - cur) * (1 - Math.exp(-lambda * dt));
    return Math.abs(tgt - next) < (eps || 0.0008) ? tgt : next;
  }

  function applyDeadzone(v, dz) {
    if (Math.abs(v) <= dz) return 0;
    return (v - (v > 0 ? dz : -dz)) / (1 - dz);
  }

  function finishIntroEarly() {
    if (introDone) return;
    introProgress = 1.0;
    introDone = true;
    if (!introLampTriggered) {
      introLampTriggered = true;
      XP.toggleLamp(true, false);
    }
  }

  function showVolumeHud() {
    var pct = Math.round(XP.state.speakerVolume * 100);
    hudVolFill.style.width = pct + '%';
    hudVolPct.textContent = pct + '%';
    hudVolume.classList.remove('hidden');
    clearTimeout(volHudTimer);
    volHudTimer = setTimeout(function () {
      hudVolume.classList.add('hidden');
    }, 1500);
  }

  // Wire 3D monitor taskbar zoom button & Fullscreen XP zoom-out
  XPCanvas.setOnZoomRequest(function () {
    finishIntroEarly();
    viewMode = 'desk';
    targetZoom = 1.0;
  });

  XPDom.init(xpLayer, function () {
    targetZoom = 0.0;
  });

  // Quick Dock buttons (mobile / touchpad friendly)
  var dockQuick = document.getElementById('dock-quickstart');
  var dockLeft = document.getElementById('dock-look-left');
  var dockCenter = document.getElementById('dock-look-center');
  var dockRight = document.getElementById('dock-look-right');
  var dockZoom = document.getElementById('dock-zoom-mon');
  var dockGarland = document.getElementById('dock-garland');
  var dockMute = document.getElementById('dock-mute');
  var dockLang = document.getElementById('dock-lang');
  var hudVolLabel = hudVolume ? hudVolume.querySelector('.hud-vol-label') : null;

  function cancelQuickStart() {
    for (var i = 0; i < quickStartTimers.length; i++) {
      clearTimeout(quickStartTimers[i]);
    }
    quickStartTimers = [];
    pendingOpenIeAfterBoot = false;
  }

  function updateMuteButton() {
    if (!dockMute) return;
    var muted = (Audio.isMuted && Audio.isMuted()) ? true : false;
    dockMute.textContent = muted ? '🔇' : '🔊';
    dockMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
    var muteLabel = muted ? pick('Unmute audio', 'Включить звук') : pick('Mute audio', 'Выключить звук');
    dockMute.title = muteLabel;
    dockMute.setAttribute('aria-label', muteLabel);
    if (muted) dockMute.classList.add('is-muted');
    else dockMute.classList.remove('is-muted');
  }

  function syncHudLocale() {
    if (hudVolLabel) hudVolLabel.textContent = pick('SPEAKER VOLUME', 'ГРОМКОСТЬ КОЛОНОК');
    if (hudDock) hudDock.setAttribute('aria-label', pick('Quick controls', 'Панель быстрого управления'));
    if (dockQuick) {
      dockQuick.textContent = pick('⚡ Retro Web', '⚡ Браузер');
      dockQuick.title = pick('Power on PC and open Retro Web (IE 6)', 'Включить ПК и открыть ретро-сайты в IE 6');
      dockQuick.setAttribute('aria-label', pick('Quick start: power on PC and open Retro Web in IE 6', 'Быстрый старт: включить ПК и открыть ретро-сайты в IE 6'));
    }
    if (dockLeft) {
      dockLeft.title = pick('Look left (window & Barsik)', 'Повернуть взгляд налево (к окну и Барсику)');
      dockLeft.setAttribute('aria-label', pick('Look left toward the window and Barsik the cat', 'Повернуть взгляд налево к окну и коту Барсику'));
    }
    if (dockCenter) {
      dockCenter.title = pick('Center on desk', 'Центр стола');
      dockCenter.setAttribute('aria-label', pick('Return view to center of desk', 'Вернуть взгляд в центр стола'));
    }
    if (dockRight) {
      dockRight.title = pick('Look right (sideboard & TV)', 'Повернуть взгляд направо (к серванту)');
      dockRight.setAttribute('aria-label', pick('Look right toward the sideboard', 'Повернуть взгляд направо к серванту'));
    }
    if (dockZoom) {
      dockZoom.textContent = pick('⤢ Monitor', '⤢ Монитор');
      dockZoom.title = pick('Zoom monitor to fullscreen', 'Приблизить монитор во весь экран');
      dockZoom.setAttribute('aria-label', pick('Zoom in or out of monitor', 'Приблизить или отдалить монитор'));
    }
    if (dockGarland) {
      dockGarland.title = pick('Switch Soviet fairy lights', 'Переключить советскую гирлянду');
      dockGarland.setAttribute('aria-label', pick('Cycle Soviet fairy lights mode', 'Переключить режим советской гирлянды'));
    }
    if (dockLang) {
      dockLang.textContent = pick('EN', 'RU');
      dockLang.title = pick('Switch language (EN / RU)', 'Переключить язык (EN / RU)');
      dockLang.setAttribute('aria-label', pick('Switch language between English and Russian', 'Переключить язык между английским и русским'));
    }
    updateMuteButton();
    if (contextBannerEl) {
      var bBtn = contextBannerEl.querySelector('button');
      if (bBtn) bBtn.textContent = pick('Reload', 'Перезагрузить');
    }
    updatePrompt(hoveredKey);
  }

  updateMuteButton();

  if (dockQuick) dockQuick.onclick = function () {
    Audio.unlock();
    finishIntroEarly();
    cancelQuickStart();
    viewMode = 'desk';
    targetLookYaw = 0;
    targetLookPitch = 0;
    if (!XP.state.lampOn) XP.toggleLamp(true, true);
    if (XP.state.garlandMode === 0) XP.cycleGarland(2);
    if (XP.state.pcOn && XP.state.monitorOn) {
      targetZoom = 1.0;
      if (XP.state.screenMode === 'desktop') {
        XP.openApp('ie');
      } else {
        pendingOpenIeAfterBoot = true;
      }
      return;
    }
    if (!XP.state.pcOn) {
      XP.togglePc(true);
    }
    pendingOpenIeAfterBoot = true;
    quickStartTimers.push(setTimeout(function () {
      if (!XP.state.monitorOn) XP.toggleMonitor(true);
    }, 350));
    quickStartTimers.push(setTimeout(function () {
      viewMode = 'desk';
      targetZoom = 1.0;
    }, 650));
  };
  if (dockLeft) dockLeft.onclick = function () {
    cancelQuickStart();
    Audio.unlock(); finishIntroEarly(); viewMode = 'desk'; targetZoom = 0;
    targetLookYaw = clamp(targetLookYaw - 0.34, -0.72, 0.58);
  };
  if (dockCenter) dockCenter.onclick = function () {
    cancelQuickStart();
    Audio.unlock(); finishIntroEarly(); viewMode = 'desk'; targetZoom = 0;
    targetLookYaw = 0; targetLookPitch = 0;
  };
  if (dockRight) dockRight.onclick = function () {
    cancelQuickStart();
    Audio.unlock(); finishIntroEarly(); viewMode = 'desk'; targetZoom = 0;
    targetLookYaw = clamp(targetLookYaw + 0.34, -0.72, 0.58);
  };
  if (dockZoom) dockZoom.onclick = function () {
    cancelQuickStart();
    Audio.unlock(); finishIntroEarly(); viewMode = 'desk';
    targetZoom = targetZoom > 0.5 ? 0.0 : 1.0;
  };
  if (dockGarland) dockGarland.onclick = function () {
    Audio.unlock(); finishIntroEarly();
    XP.cycleGarland();
  };
  if (dockMute) dockMute.onclick = function () {
    Audio.unlock();
    if (Audio.toggleMute) Audio.toggleMute();
    updateMuteButton();
    if (XP.saveState) XP.saveState();
  };
  if (dockLang) dockLang.onclick = function () {
    Audio.unlock();
    if (I18n && I18n.toggleLang) I18n.toggleLang();
    if (Audio.playXpClick) Audio.playXpClick();
  };

  if (I18n && I18n.onChange) {
    I18n.onChange(function () {
      syncHudLocale();
      if (window.App.Textures && window.App.Textures.refreshLocaleTextures) {
        window.App.Textures.refreshLocaleTextures(gl, textures);
      }
      XP.state.dirty = true;
    });
  }

  function showContextLostBanner(message) {
    if (!contextBannerEl) {
      contextBannerEl = document.createElement('div');
      contextBannerEl.id = 'webgl-context-lost';
      contextBannerEl.className = 'webgl-context-banner';
      contextBannerEl.setAttribute('role', 'alert');
      var txt = document.createElement('span');
      txt.textContent = message || pick('WebGL context was temporarily lost. Please try reloading the scene.', 'WebGL-контекст временно потерян. Попробуйте восстановить сцену.');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = pick('Reload', 'Перезагрузить');
      btn.onclick = function () { window.location.reload(); };
      contextBannerEl.appendChild(txt);
      contextBannerEl.appendChild(btn);
      document.body.appendChild(contextBannerEl);
    } else {
      var existingTxt = contextBannerEl.querySelector('span');
      if (existingTxt && message) existingTxt.textContent = message;
      contextBannerEl.classList.remove('hidden');
    }
  }

  function hideContextLostBanner() {
    if (contextBannerEl) {
      contextBannerEl.classList.add('hidden');
    }
  }

  canvas.addEventListener('webglcontextlost', function (e) {
    e.preventDefault();
    contextLost = true;
    pendingPick = false;
    showContextLostBanner(pick('3D context (WebGL) lost. Reload the page or continue in Windows XP mode.', 'Потерян контекст 3D (WebGL). Доступна перезагрузка или режим Windows XP.'));
  });

  canvas.addEventListener('webglcontextrestored', function () {
    try {
      renderer = E.createRenderer(canvas);
      gl = renderer.gl;
      textures = window.App.Textures.createAll(gl);
      screenTex = XPCanvas.initTexture(gl);
      scene = window.App.Scene.build(gl, textures, screenTex);
      XP.state.dirty = true;
      if (Audio.setTvSnow) Audio.setTvSnow(false);
      contextLost = false;
      hideContextLostBanner();
    } catch (err) {
      showContextLostBanner(pick('Could not restore the 3D scene. Click "Reload".', 'Не удалось восстановить 3D-сцену. Нажмите «Перезагрузить».'));
    }
  });

  document.addEventListener('visibilitychange', function () {
    isPageHidden = !!document.hidden;
    pendingPick = false;
    if (!isPageHidden) {
      lastTime = performance.now();
    }
  });

  function buildAudioSyncState() {
    var st = XP.state;
    var tvSt = scene.getTvState ? scene.getTvState() : null;
    return {
      pcOn: !!st.pcOn,
      monitorOn: !!st.monitorOn,
      speakersOn: !!st.speakersOn,
      speakerVolume: st.speakerVolume,
      tvSnow: !!(tvSt && tvSt.isSnow)
    };
  }

  function removeDemoAudioListeners() {
    window.removeEventListener('pointerdown', onDemoAudioGesture, true);
    window.removeEventListener('keydown', onDemoAudioGesture, true);
    window.removeEventListener('click', onDemoAudioGesture, true);
  }

  function onDemoAudioGesture() {
    if (!pendingDemoAudioSync) {
      removeDemoAudioListeners();
      return;
    }
    if (Audio.unlock) Audio.unlock();
    var running = Audio.syncFromState ? Audio.syncFromState(buildAudioSyncState()) : true;
    if (running) {
      pendingDemoAudioSync = false;
      removeDemoAudioListeners();
    }
  }

  function syncDemoAudio() {
    if (!Audio.syncFromState) return;
    var running = Audio.syncFromState(buildAudioSyncState());
    if (!running) {
      pendingDemoAudioSync = true;
      window.addEventListener('pointerdown', onDemoAudioGesture, true);
      window.addEventListener('keydown', onDemoAudioGesture, true);
      window.addEventListener('click', onDemoAudioGesture, true);
    } else {
      pendingDemoAudioSync = false;
    }
  }

  function handleTvInteraction(hit) {
    if (!scene.toggleTvPower || !scene.nextTvChannel || !scene.getTvState) return false;
    var tvSt;
    if (hit === 'tv_power') {
      var nextOn = scene.toggleTvPower();
      if (Audio.playTvPower) Audio.playTvPower(nextOn);
      tvSt = scene.getTvState();
      if (Audio.setTvSnow) Audio.setTvSnow(tvSt.isSnow);
      return true;
    }
    if (hit === 'tv_channel') {
      tvSt = scene.getTvState();
      if (!tvSt.on) {
        scene.toggleTvPower(true);
        if (Audio.playTvPower) Audio.playTvPower(true);
      }
      scene.nextTvChannel();
      if (Audio.playTvChannelClick) Audio.playTvChannelClick();
      tvSt = scene.getTvState();
      if (Audio.setTvSnow) Audio.setTvSnow(tvSt.isSnow);
      return true;
    }
    return false;
  }

  // Check optional read-only ?demo= query param for visual verification
  (function checkDemoQuery() {
    var qs = window.location.search || '';
    var match = qs.match(/[?&]demo=([a-z_]+)/);
    if (!match) return;
    var mode = match[1];
    introProgress = 1.0;
    introDone = true;
    introLampTriggered = true;
    XP.applyDemoMode(mode);
    if (mode === 'zoom' || mode === 'zoom_max' || mode === 'zoom_min' || mode === 'winamp' || mode === 'ie') {
      zoomProgress = 1.0;
      targetZoom = 1.0;
    } else if (mode === 'window') {
      viewMode = 'window';
      windowProgress = 1.0;
    } else if (mode === 'notepad') {
      viewMode = 'notepad';
      notepadProgress = 1.0;
    } else if (mode === 'peek') {
      demoPeekFixed = true;
      peekActive = true;
      hoverWindowBias = 1.0;
    } else if (mode === 'servant') {
      lookYaw = 0.58;
      targetLookYaw = 0.58;
    } else if (mode === 'tv') {
      if (scene.toggleTvPower) scene.toggleTvPower(true);
      if (scene.nextTvChannel) scene.nextTvChannel(3); // New Year festive broadcast (4/5)
      viewMode = 'tv';
      tvProgress = 1.0;
    }
    scene.snapAnimations();
    syncDemoAudio();
  })();

  // Compute exact (u, v) on CRT screen quad via ray-plane intersection
  function computeScreenUV(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    var ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    var ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
    var ray = E.screenToWorldRay(ndcX, ndcY, lastInvViewProj);
    if (Math.abs(ray.dir[2]) < 1e-5) return null;
    var sr = scene.screenRect;
    var t = (sr.cz - ray.origin[2]) / ray.dir[2];
    if (t <= 0) return null;
    var hx = ray.origin[0] + ray.dir[0] * t;
    var hy = ray.origin[1] + ray.dir[1] * t;
    var u = (hx - (sr.cx - sr.w / 2)) / sr.w;
    var v = ((sr.cy + sr.h / 2) - hy) / sr.h;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    return { u: u, v: v };
  }

  // Project 3D world point into viewport (clientX, clientY) coordinates
  function projectWorldToClient(pos) {
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height || !pos) return null;
    var m = lastViewProj;
    var x = pos[0], y = pos[1], z = pos[2];
    var cx = m[0] * x + m[4] * y + m[8]  * z + m[12];
    var cy = m[1] * x + m[5] * y + m[9]  * z + m[13];
    var cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (cw <= 1e-5) return null;
    var ndcX = cx / cw;
    var ndcY = cy / cw;
    return {
      x: rect.left + (ndcX * 0.5 + 0.5) * rect.width,
      y: rect.top + (0.5 - ndcY * 0.5) * rect.height
    };
  }

  function updatePrompt(key) {
    if (zoomProgress >= 0.85) {
      hudPrompt.classList.add('hidden');
      canvas.className = '';
      return;
    }
    if (!introDone && introProgress < 0.92) {
      hudPrompt.innerHTML = pick(
        '<span class="key-badge">Welcome</span>Power on the PC tower and CRT monitor to explore Windows XP',
        '<span class="key-badge">Добро пожаловать</span>Включите системный блок ПК и монитор, чтобы открыть Windows XP'
      );
      hudPrompt.classList.remove('hidden');
      return;
    }
    if (viewMode === 'window') {
      if (key === 'prop_cat') {
        hudPrompt.innerHTML = pick(
          '<span class="key-badge">LMB</span>Pet Barsik the cat • <span class="key-badge">Esc</span>Back to desk',
          '<span class="key-badge">ЛКМ</span>Погладить кота Барсика • <span class="key-badge">Esc</span>Вернуться за стол'
        );
      } else {
        hudPrompt.innerHTML = pick(
          '<span class="key-badge">LMB / Esc</span>Step back from window to desk',
          '<span class="key-badge">ЛКМ / Esc</span>Отойти от окна и вернуться за стол'
        );
      }
      hudPrompt.classList.remove('hidden');
      canvas.className = 'cursor-pointer';
      return;
    }
    if (viewMode === 'notepad') {
      hudPrompt.innerHTML = pick(
        '<span class="key-badge">LMB / Esc</span>Put down notebook and return to desk',
        '<span class="key-badge">ЛКМ / Esc</span>Отложить блокнот и вернуться за стол'
      );
      hudPrompt.classList.remove('hidden');
      canvas.className = 'cursor-pointer';
      return;
    }
    if (viewMode === 'tv') {
      var tvStView = scene.getTvState ? scene.getTvState() : { on: false, channel: 0, count: 5 };
      if (key === 'tv_power') {
        hudPrompt.innerHTML = pick(
          '<span class="key-badge">LMB</span>' + (tvStView.on ? 'Turn off "Rubin" TV' : 'Turn on "Rubin" TV') + ' • <span class="key-badge">Esc</span>To desk',
          '<span class="key-badge">ЛКМ</span>' + (tvStView.on ? 'Выключить телевизор «Рубин»' : 'Включить телевизор «Рубин»') + ' • <span class="key-badge">Esc</span>К столу'
        );
      } else if (key === 'tv_channel') {
        hudPrompt.innerHTML = pick(
          '<span class="key-badge">LMB</span>Switch channel (' + (tvStView.channel + 1) + '/' + tvStView.count + ') • <span class="key-badge">Esc</span>To desk',
          '<span class="key-badge">ЛКМ</span>Переключить канал (' + (tvStView.channel + 1) + '/' + tvStView.count + ') • <span class="key-badge">Esc</span>К столу'
        );
      } else {
        hudPrompt.innerHTML = pick(
          '<span class="key-badge">LMB / Esc</span>Step back from TV to desk',
          '<span class="key-badge">ЛКМ / Esc</span>Отойти от телевизора и вернуться за стол'
        );
      }
      hudPrompt.classList.remove('hidden');
      canvas.className = 'cursor-pointer';
      return;
    }
    if (draggingLook) {
      hudPrompt.innerHTML = pick(
        '<span class="key-badge">RMB</span>Look around room (release or Esc to reset)',
        '<span class="key-badge">ПКМ</span>Обзор комнаты (отпустите или Esc для сброса)'
      );
      hudPrompt.classList.remove('hidden');
      canvas.className = 'cursor-grabbing';
      return;
    }
    if (!key) {
      hudPrompt.classList.add('hidden');
      canvas.className = '';
      return;
    }
    var st = XP.state;
    var html = '';
    var cursorCls = 'cursor-pointer';

    if (key === 'lamp_power') {
      html = pick(
        '<span class="key-badge">LMB</span>' + (st.lampOn ? 'Turn off desk lamp' : 'Turn on desk lamp'),
        '<span class="key-badge">ЛКМ</span>' + (st.lampOn ? 'Выключить настольную лампу' : 'Включить настольную лампу')
      );
    } else if (key === 'garland_switch') {
      var gNames = pick(['Off', 'Warm Glow', 'Twinkle', 'Chasing Wave'], ['Выкл', 'Тёплый свет', 'Мерцание', 'Бегущая волна']);
      html = pick('<span class="key-badge">LMB</span>Soviet fairy lights: ', '<span class="key-badge">ЛКМ</span>Советская гирлянда: ') + gNames[st.garlandMode || 0];
    } else if (key === 'pc_power') {
      html = pick(
        '<span class="key-badge">LMB</span>' + (st.pcOn ? 'Shut down PC tower' : 'Power on PC tower'),
        '<span class="key-badge">ЛКМ</span>' + (st.pcOn ? 'Выключить системный блок ПК' : 'Включить системный блок ПК')
      );
    } else if (key === 'monitor_power') {
      html = pick(
        '<span class="key-badge">LMB</span>' + (st.monitorOn ? 'Turn off CRT monitor' : 'Turn on CRT monitor'),
        '<span class="key-badge">ЛКМ</span>' + (st.monitorOn ? 'Выключить ЭЛТ-монитор' : 'Включить ЭЛТ-монитор')
      );
    } else if (key === 'speaker_power') {
      html = pick(
        '<span class="key-badge">LMB</span>' + (st.speakersOn ? 'Turn off speakers' : 'Turn on speakers (Music)'),
        '<span class="key-badge">ЛКМ</span>' + (st.speakersOn ? 'Выключить колонки' : 'Включить колонки (Музыка)')
      );
    } else if (key === 'speaker_next') {
      html = pick('<span class="key-badge">LMB</span>Next track ♪ ', '<span class="key-badge">ЛКМ</span>Следующий трек ♪ ') + Audio.getTrackName();
    } else if (key === 'speaker_volume') {
      cursorCls = draggingVolume ? 'cursor-grabbing' : 'cursor-grab';
      html = pick('<span class="key-badge">Drag / Scroll</span>Volume knob: ', '<span class="key-badge">Крутить / Колесо</span>Крутилка громкости: ') + Math.round(st.speakerVolume * 100) + '%';
    } else if (key === 'prop_window') {
      html = pick(
        '<span class="key-badge">LMB</span>Walk up to the window and look out at the snowy courtyard',
        '<span class="key-badge">ЛКМ</span>Подойти к окну и посмотреть на зимний двор'
      );
    } else if (key === 'monitor_sticker') {
      if (!scene.isStickerPeeled || !scene.isStickerPeeled()) {
        html = pick('<span class="key-badge">LMB</span>Peel off sticky note', '<span class="key-badge">ЛКМ</span>Оторвать стикер');
      } else {
        cursorCls = '';
      }
    } else if (key === 'monitor_screen' || key === 'monitor_body') {
      cursorCls = st.screenMode === 'desktop' ? 'cursor-pointer' : 'cursor-zoom-in';
      if (st.screenMode === 'desktop') {
        html = pick(
          '<span class="key-badge">Scroll / 2× LMB</span>Fullscreen • <span class="key-badge">LMB</span>Interact with Windows XP',
          '<span class="key-badge">Колесо / 2× ЛКМ</span>Во весь экран • <span class="key-badge">ЛКМ</span>Клик по Windows XP'
        );
      } else {
        html = pick(
          '<span class="key-badge">Scroll / 2× LMB</span>Zoom into monitor' + (!st.monitorOn ? ' (press the monitor power button)' : ''),
          '<span class="key-badge">Колесо / 2× ЛКМ</span>Приблизить монитор' + (!st.monitorOn ? ' (нажмите кнопку питания на мониторе)' : '')
        );
      }
    } else if (key === 'pc_cd_eject') {
      html = pick('<span class="key-badge">LMB</span>Open / close CD-ROM tray', '<span class="key-badge">ЛКМ</span>Открыть / закрыть CD-ROM лоток');
    } else if (key === 'pc_cd_disc') {
      html = pick('<span class="key-badge">LMB</span>Play secret CD "Demo Disc 2004" ★', '<span class="key-badge">ЛКМ</span>Запустить секретный CD «Demo Disc 2004» ★');
    } else if (key === 'prop_tea') {
      html = pick('<span class="key-badge">LMB</span>Stir tea in glass-holder', '<span class="key-badge">ЛКМ</span>Помешать чай в подстаканнике');
    } else if (key === 'prop_cat') {
      html = pick('<span class="key-badge">LMB</span>Pet Barsik the cat', '<span class="key-badge">ЛКМ</span>Погладить кота Барсика');
    } else if (key === 'prop_clock') {
      html = pick('<span class="key-badge">LMB</span>"Mayak" pendulum wall clock', '<span class="key-badge">ЛКМ</span>Настенные часы «Маяк»');
    } else if (key === 'prop_carpet') {
      html = pick('<span class="key-badge">LMB</span>Soviet wall rug', '<span class="key-badge">ЛКМ</span>Советский настенный ковёр');
    } else if (key === 'prop_keyboard') {
      html = pick('<span class="key-badge">LMB</span>Clack retro mechanical keyboard', '<span class="key-badge">ЛКМ</span>Пощёлкать ретро-клавиатурой');
    } else if (key === 'prop_mouse') {
      html = pick('<span class="key-badge">LMB</span>Retro ball mouse', '<span class="key-badge">ЛКМ</span>Шариковая мышь');
    } else if (key === 'prop_notepad') {
      html = pick('<span class="key-badge">LMB</span>Zoom in and read desk notebook guide', '<span class="key-badge">ЛКМ</span>Приблизить и прочитать памятку в блокноте');
    } else if (key === 'prop_servant') {
      html = pick('<span class="key-badge">LMB</span>Grandma\'s crystal sideboard', '<span class="key-badge">ЛКМ</span>Бабушкин сервант с хрусталём');
    } else if (key === 'tv_power') {
      var tvP = scene.getTvState ? scene.getTvState() : { on: false };
      html = pick(
        '<span class="key-badge">LMB</span>' + (tvP.on ? 'Turn off "Rubin" TV' : 'Turn on "Rubin" TV'),
        '<span class="key-badge">ЛКМ</span>' + (tvP.on ? 'Выключить телевизор «Рубин»' : 'Включить телевизор «Рубин»')
      );
    } else if (key === 'tv_channel') {
      var tvC = scene.getTvState ? scene.getTvState() : { channel: 0, count: 5 };
      html = pick(
        '<span class="key-badge">LMB</span>Switch channel (' + (tvC.channel + 1) + '/' + tvC.count + ')',
        '<span class="key-badge">ЛКМ</span>Переключить канал (' + (tvC.channel + 1) + '/' + tvC.count + ')'
      );
    }

    if (html) {
      hudPrompt.innerHTML = html;
      hudPrompt.classList.remove('hidden');
      canvas.className = cursorCls;
    } else {
      hudPrompt.classList.add('hidden');
      canvas.className = '';
    }
  }

  syncHudLocale();

  // ===== Pointer & Touch Events =====
  canvas.addEventListener('contextmenu', function (e) {
    e.preventDefault();
  });

  canvas.addEventListener('dblclick', function (e) {
    if (zoomProgress >= 0.85 || viewMode !== 'desk') return;
    var hit = renderer.pickAt(scene.nodes, scene.idToKey, lastViewProj, e.clientX, e.clientY);
    if (hit === 'monitor_screen' || hit === 'monitor_body') {
      Audio.unlock();
      finishIntroEarly();
      targetZoom = 1.0;
    }
  });

  canvas.addEventListener('pointermove', function (e) {
    var rect = canvas.getBoundingClientRect();
    mouseClient.x = e.clientX;
    mouseClient.y = e.clientY;
    mouseNDC.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    mouseNDC.y = 1 - ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2;

    if (draggingLook) {
      var ldx = e.clientX - lookStartX;
      var ldy = e.clientY - lookStartY;
      targetLookYaw = clamp(lookOrigYaw - ldx * 0.0024, -0.72, 0.58);
      targetLookPitch = clamp(lookOrigPitch - ldy * 0.0018, -0.20, 0.24);
      updatePrompt(null);
      return;
    }

    if (touchDragging) {
      var tdx = e.clientX - touchStartX;
      var tdy = e.clientY - touchStartY;
      targetLookYaw = clamp(touchOrigYaw - tdx * 0.0032, -0.72, 0.58);
      targetLookPitch = clamp(touchOrigPitch - tdy * 0.0022, -0.20, 0.24);
      return;
    }

    if (draggingVolume) {
      var vdx = e.clientX - volCenterX;
      var vdy = e.clientY - volCenterY;
      var vDist = Math.hypot(vdx, vdy);
      if (vDist >= VOL_DEADZONE_PX) {
        var angle = Math.atan2(vdy, vdx);
        if (!volHasAngle) {
          volLastAngle = angle;
          volHasAngle = true;
        } else {
          var dAngle = angle - volLastAngle;
          if (dAngle > Math.PI) dAngle -= Math.PI * 2;
          else if (dAngle < -Math.PI) dAngle += Math.PI * 2;
          volLastAngle = angle;
          volCurrent = clamp(volCurrent + dAngle * VOL_RAD_SENSITIVITY, 0, 1);
          XP.setSpeakerVolume(volCurrent);
        }
      }
      showVolumeHud();
      updatePrompt('speaker_volume');
      return;
    }

    if (zoomProgress >= 0.85) {
      pendingPick = false;
      hoveredKey = null;
      XPCanvas.clearHover();
      updatePrompt(null);
      return;
    }

    // Throttle GPU pickAt() to at most once per animation frame
    pendingPick = true;
    pendingPickX = e.clientX;
    pendingPickY = e.clientY;
  });

  canvas.addEventListener('pointerdown', function (e) {
    if (zoomProgress >= 0.85) return;
    Audio.unlock();
    finishIntroEarly();

    // Right mouse button drag: bounded room look-around
    if (e.button === 2 && viewMode === 'desk' && targetZoom < 0.05) {
      draggingLook = true;
      lookStartX = e.clientX;
      lookStartY = e.clientY;
      lookOrigYaw = targetLookYaw;
      lookOrigPitch = targetLookPitch;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      updatePrompt(null);
      return;
    }

    if (e.button !== 0) return;

    var hit = renderer.pickAt(scene.nodes, scene.idToKey, lastViewProj, e.clientX, e.clientY);
    hoveredKey = hit;

    // Reading desk notepad: click anywhere to step back to desk
    if (viewMode === 'notepad') {
      viewMode = 'desk';
      Audio.playPaperRustle();
      updatePrompt(null);
      return;
    }

    // Standing at the window: click cat to pet, click anywhere else to walk back to desk
    if (viewMode === 'window') {
      if (hit === 'prop_cat') {
        Audio.playCatPurr();
        XP.markSecret('cat');
        scene.triggerProp('prop_cat');
      } else {
        viewMode = 'desk';
        Audio.playXpClick();
      }
      updatePrompt(hoveredKey);
      return;
    }

    // Watching Soviet TV "Рубин": click power/channel controls directly, anywhere else steps back
    if (viewMode === 'tv') {
      if (!handleTvInteraction(hit)) {
        viewMode = 'desk';
        Audio.playXpClick();
      }
      updatePrompt(hoveredKey);
      return;
    }

    // Touch drag on empty space allows looking around on phones/tablets
    if (!hit) {
      if (e.pointerType === 'touch' && targetZoom < 0.05) {
        touchDragging = true;
        touchStartX = e.clientX;
        touchStartY = e.clientY;
        touchOrigYaw = targetLookYaw;
        touchOrigPitch = targetLookPitch;
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
      return;
    }

    if (hit === 'prop_window') {
      viewMode = 'window';
      targetZoom = 0.0;
      targetLookYaw = 0.0;
      targetLookPitch = 0.0;
      XP.markSecret('window');
      Audio.playXpClick();
      updatePrompt(null);
      return;
    }

    if (hit === 'prop_notepad') {
      viewMode = 'notepad';
      targetZoom = 0.0;
      targetLookYaw = 0.0;
      targetLookPitch = 0.0;
      XP.markSecret('notepad');
      Audio.playPaperRustle();
      scene.triggerProp('prop_notepad');
      updatePrompt(null);
      return;
    }

    if (hit === 'speaker_volume') {
      var knobScreen = projectWorldToClient(scene.volumeKnobPos);
      draggingVolume = true;
      volCenterX = knobScreen ? knobScreen.x : e.clientX;
      volCenterY = knobScreen ? knobScreen.y : e.clientY;
      volCurrent = XP.state.speakerVolume;
      var initDx = e.clientX - volCenterX;
      var initDy = e.clientY - volCenterY;
      if (Math.hypot(initDx, initDy) >= VOL_DEADZONE_PX) {
        volLastAngle = Math.atan2(initDy, initDx);
        volHasAngle = true;
      } else {
        volHasAngle = false;
      }
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      showVolumeHud();
      updatePrompt('speaker_volume');
      return;
    }

    if (hit === 'lamp_power') {
      XP.toggleLamp();
    } else if (hit === 'garland_switch') {
      XP.cycleGarland();
    } else if (hit === 'speaker_power') {
      XP.toggleSpeakers();
    } else if (hit === 'speaker_next') {
      if (!XP.state.speakersOn) XP.toggleSpeakers(true);
      Audio.nextTrack();
      Audio.playXpClick();
      scene.triggerProp('speaker_next');
      XP.emit();
    } else if (hit === 'pc_power') {
      XP.togglePc();
    } else if (hit === 'monitor_power') {
      XP.toggleMonitor();
    } else if (hit === 'pc_cd_disc') {
      XP.unlockSecretCd();
    } else if (hit === 'monitor_sticker') {
      if (typeof scene.peelSticker === 'function' && scene.peelSticker()) {
        if (Audio && typeof Audio.playStickerPeel === 'function') {
          Audio.playStickerPeel();
        }
        hoveredKey = null;
      }
    } else if (hit === 'tv_power' || hit === 'tv_channel') {
      handleTvInteraction(hit);
    } else if (hit === 'monitor_screen') {
      var uv = computeScreenUV(e.clientX, e.clientY);
      if (uv) {
        XPCanvas.handleClick(uv.u, uv.v);
      }
    } else if (hit !== 'monitor_body') {
      if (hit === 'pc_cd_eject') Audio.playCdServo();
      else if (hit === 'prop_tea') Audio.playTeaClink();
      else if (hit === 'prop_keyboard') Audio.playKeyClack();
      else if (hit === 'prop_mouse') Audio.playMouseClick();
      else if (hit === 'prop_carpet') Audio.playCarpetPat();
      else if (hit === 'prop_clock') Audio.playClockChime();
      else if (hit === 'prop_cat') { Audio.playCatPurr(); XP.markSecret('cat'); }
      else if (hit === 'prop_servant') Audio.playTeaClink();
      else Audio.playXpClick();
      scene.triggerProp(hit);
    }

    updatePrompt(hoveredKey);
  });

  function endPointerDrag(e) {
    if (draggingLook) {
      draggingLook = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      updatePrompt(hoveredKey);
    }
    if (touchDragging) {
      touchDragging = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
    }
    if (draggingVolume) {
      draggingVolume = false;
      volHasAngle = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
      updatePrompt(hoveredKey);
    }
  }

  window.addEventListener('pointerup', endPointerDrag);
  window.addEventListener('pointercancel', endPointerDrag);

  // ===== Mouse Wheel Routing (Monitor Zoom 0..1 & Volume Knob) =====
  window.addEventListener('wheel', function (e) {
    Audio.unlock();
    finishIntroEarly();

    if (zoomProgress >= 0.85) {
      var inWindowOrChrome = e.target && e.target.closest
        ? e.target.closest('.xp-mini-win, #xp-dialog-backdrop, #xp-start-menu, #xp-taskbar')
        : null;
      if (inWindowOrChrome) {
        return;
      }
      var onDesktop = e.target && e.target.closest
        ? e.target.closest('#xp-desktop, .xp-state-screen')
        : null;
      if (onDesktop) {
        if (e.deltaY > 0) {
          e.preventDefault();
          targetZoom = 0.75;
        } else if (e.deltaY < 0 && targetZoom < 1.0) {
          e.preventDefault();
          targetZoom = 1.0;
        }
      }
      return;
    }

    if (viewMode === 'window' || viewMode === 'notepad' || viewMode === 'tv') {
      if (e.deltaY > 0) {
        e.preventDefault();
        viewMode = 'desk';
        updatePrompt(null);
      }
      return;
    }

    var pickNow = hoveredKey;
    if (mouseClient.x >= 0) {
      pickNow = renderer.pickAt(scene.nodes, scene.idToKey, lastViewProj, mouseClient.x, mouseClient.y);
      hoveredKey = pickNow;
    }

    if (pickNow === 'speaker_volume') {
      e.preventDefault();
      var step = e.deltaY < 0 ? 0.05 : -0.05;
      XP.setSpeakerVolume(XP.state.speakerVolume + step);
      showVolumeHud();
      updatePrompt('speaker_volume');
      return;
    }

    var onMonitor = (pickNow === 'monitor_screen' || pickNow === 'monitor_body' || pickNow === 'monitor_power');
    if (onMonitor) {
      e.preventDefault();
      if (e.deltaY < 0) {
        targetZoom = targetZoom >= 0.74 ? 1.0 : Math.min(0.75, Math.round((targetZoom + 0.25) * 100) / 100);
      } else {
        targetZoom = Math.max(0.0, Math.round((targetZoom - 0.25) * 100) / 100);
      }
      return;
    }

    if (targetZoom > 0) {
      if (e.deltaY > 0) {
        e.preventDefault();
        targetZoom = Math.max(0.0, Math.round((targetZoom - 0.25) * 100) / 100);
      } else if (e.deltaY < 0 && targetZoom >= 0.74) {
        e.preventDefault();
        targetZoom = 1.0;
      }
    }
  }, { passive: false });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      finishIntroEarly();
      if (zoomProgress >= 0.85) {
        // Hierarchical Escape inside Fullscreen Windows XP
        var dlgBackdrop = document.getElementById('xp-dialog-backdrop');
        if (dlgBackdrop) {
          var dlgOk = document.getElementById('dlg-ok');
          if (dlgOk) dlgOk.click();
          else dlgBackdrop.click();
          return;
        }
        var bsodEl = document.querySelector('#xp-bsod, .xp-bsod, #xp-bsod-overlay, .xp-bsod-overlay');
        if (bsodEl || XP.state.bsodOpen) {
          if (typeof XP.closeBsod === 'function') XP.closeBsod();
          else if (bsodEl) bsodEl.click();
          return;
        }
        if (XP.state.startMenuOpen) {
          XP.toggleStartMenu(false);
          return;
        }
        cancelQuickStart();
        targetZoom = 0;
        return;
      }
      cancelQuickStart();
      if (targetZoom > 0) targetZoom = 0;
      if (viewMode !== 'desk') {
        viewMode = 'desk';
        updatePrompt(null);
      }
      targetLookYaw = 0;
      targetLookPitch = 0;
    }
  });

  // ===== Main Animation Loop =====
  var lastTime = performance.now();

  function frame(now) {
    if (isPageHidden) {
      lastTime = now;
      requestAnimationFrame(frame);
      return;
    }

    var dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    var timeSec = now / 1000;

    // Cinematic intro glide + automatic Soviet lamp click-on
    if (!introDone) {
      var introSpeed = prefersReducedMotion ? 1.0 : (dt / 2.35);
      introProgress = Math.min(1.0, introProgress + introSpeed);
      if (!introLampTriggered && introProgress >= 0.56) {
        introLampTriggered = true;
        XP.toggleLamp(true, true);
      }
      if (introProgress >= 1.0) {
        introDone = true;
        updatePrompt(hoveredKey);
      } else {
        updatePrompt(null);
      }
    }

    XP.update(dt);

    if (pendingOpenIeAfterBoot && XP.state.screenMode === 'desktop') {
      pendingOpenIeAfterBoot = false;
      XP.openApp('ie');
    }

    // Smooth frame-rate-independent camera interpolations
    zoomProgress = damp(zoomProgress, targetZoom, 9.5, dt, 0.0008);

    var targetWin = viewMode === 'window' ? 1.0 : 0.0;
    windowProgress = damp(windowProgress, targetWin, 5.2, dt, 0.0008);

    var targetNote = viewMode === 'notepad' ? 1.0 : 0.0;
    notepadProgress = damp(notepadProgress, targetNote, 6.5, dt, 0.0008);

    var targetTv = viewMode === 'tv' ? 1.0 : 0.0;
    tvProgress = damp(tvProgress, targetTv, 5.8, dt, 0.0008);

    if (Audio.setWindowWindLevel) {
      Audio.setWindowWindLevel(windowProgress);
    }

    var hideCanvas = (zoomProgress >= 0.995) && (targetZoom >= 0.995);
    var size = (!hideCanvas && !contextLost) ? renderer.resize() : { aspect: (window.innerWidth || 1280) / Math.max(1, window.innerHeight || 720) };

    XPCanvas.updateTexture(gl, timeSec, hideCanvas || contextLost);
    if (!hideCanvas && !contextLost) {
      scene.update(dt, timeSec, hideCanvas || contextLost);
    }

    // Schmitt trigger (hysteresis) for cozy peek toward the window
    var targetHoverWin = 0.0;
    if (demoPeekFixed && viewMode === 'desk' && targetZoom < 0.05 && !draggingLook && !touchDragging && !draggingVolume) {
      targetHoverWin = 1.0;
    } else if (introDone && viewMode === 'desk' && targetZoom < 0.05 && !draggingLook && !touchDragging && !draggingVolume && mouseClient.x >= 0) {
      var freezePeek = (hoveredKey === 'prop_window' || hoveredKey === 'prop_cat');
      if (!freezePeek) {
        if (!peekActive && mouseNDC.x < -0.82 && mouseNDC.y > -0.35) {
          peekActive = true;
        } else if (peekActive && (mouseNDC.x > -0.45 || mouseNDC.y < -0.60)) {
          peekActive = false;
        }
      }
      targetHoverWin = peekActive ? 1.0 : 0.0;
    } else {
      peekActive = false;
    }
    hoverWindowBias = damp(hoverWindowBias, targetHoverWin, 4.5, dt, 0.0008);

    // Smoothed cursor with central deadzone
    var dzX = applyDeadzone(mouseNDC.x, MOUSE_DEADZONE);
    var dzY = applyDeadzone(mouseNDC.y, MOUSE_DEADZONE);
    smoothMouseX = damp(smoothMouseX, dzX, 4.0, dt, 0.0008);
    smoothMouseY = damp(smoothMouseY, dzY, 4.0, dt, 0.0008);

    if (targetZoom > 0.05 || viewMode !== 'desk') {
      targetLookYaw = 0.0;
      targetLookPitch = 0.0;
    }
    lookYaw = damp(lookYaw, targetLookYaw, 8.5, dt, 0.0008);
    lookPitch = damp(lookPitch, targetLookPitch, 8.5, dt, 0.0008);

    if (typeof Audio.setListenerYaw === 'function') {
      Audio.setListenerYaw(lookYaw);
    }

    // Smoothstep curves
    var iEase = introProgress * introProgress * (3 - 2 * introProgress);
    var zEase = zoomProgress * zoomProgress * (3 - 2 * zoomProgress);
    var wEase = windowProgress * windowProgress * (3 - 2 * windowProgress);
    var nEase = notepadProgress * notepadProgress * (3 - 2 * notepadProgress);
    var tEase = tvProgress * tvProgress * (3 - 2 * tvProgress);
    var sr = scene.screenRect;

    var halfTan = Math.tan(FOV_1 / 2);
    var distH = (sr.h / 2) / halfTan;
    var distW = (sr.w / (2 * size.aspect)) / halfTan;
    var distFull = Math.max(0.22, Math.min(distH, distW));

    var camPos1 = [sr.cx, sr.cy, sr.cz + distFull];
    var camTarget1 = [sr.cx, sr.cy, sr.cz];

    // Blend Intro -> Desk
    var baseCamPos = [
      lerp(CAM_POS_INTRO[0], CAM_POS_0[0], iEase),
      lerp(CAM_POS_INTRO[1], CAM_POS_0[1], iEase),
      lerp(CAM_POS_INTRO[2], CAM_POS_0[2], iEase)
    ];
    var baseCamTgt = [
      lerp(CAM_TARGET_INTRO[0], CAM_TARGET_0[0], iEase),
      lerp(CAM_TARGET_INTRO[1], CAM_TARGET_0[1], iEase),
      lerp(CAM_TARGET_INTRO[2], CAM_TARGET_0[2], iEase)
    ];

    var peekScale = (1 - zEase) * (1 - wEase) * (1 - nEase) * (1 - tEase) * iEase;
    var deskPos = [
      baseCamPos[0] - 0.10 * hoverWindowBias * peekScale,
      baseCamPos[1] + 0.02 * hoverWindowBias * peekScale,
      baseCamPos[2] - 0.05 * hoverWindowBias * peekScale
    ];
    var baseDx = baseCamTgt[0] - baseCamPos[0];
    var baseDy = baseCamTgt[1] - baseCamPos[1];
    var baseDz = baseCamTgt[2] - baseCamPos[2];
    var cosY = Math.cos(lookYaw), sinY = Math.sin(lookYaw);
    var rotDx = baseDx * cosY - baseDz * sinY;
    var rotDz = baseDx * sinY + baseDz * cosY;
    var deskTarget = [
      deskPos[0] + rotDx - 0.35 * hoverWindowBias * peekScale,
      deskPos[1] + baseDy + Math.sin(lookPitch) * 1.65 + 0.07 * hoverWindowBias * peekScale,
      deskPos[2] + rotDz - 0.04 * hoverWindowBias * peekScale
    ];

    var swayScale = prefersReducedMotion ? 0 : (1 - zEase) * (1 - wEase) * (1 - nEase) * (1 - tEase) * iEase;
    var swayX = smoothMouseX * 0.012 * swayScale + Math.sin(timeSec * 0.65) * 0.002 * swayScale;
    var swayY = smoothMouseY * 0.0073 * swayScale + Math.cos(timeSec * 0.50) * 0.0017 * swayScale;

    var posDeskOrZoom = [
      lerp(deskPos[0], camPos1[0], zEase) + swayX,
      lerp(deskPos[1], camPos1[1], zEase) + swayY,
      lerp(deskPos[2], camPos1[2], zEase)
    ];
    var tgtDeskOrZoom = [
      lerp(deskTarget[0], camTarget1[0], zEase),
      lerp(deskTarget[1], camTarget1[1], zEase),
      lerp(deskTarget[2], camTarget1[2], zEase)
    ];

    var winTgt = [
      CAM_TARGET_WIN[0],
      CAM_TARGET_WIN[1] + smoothMouseY * 0.22 * wEase,
      CAM_TARGET_WIN[2] - smoothMouseX * 0.38 * wEase
    ];

    var posWithWin = [
      lerp(posDeskOrZoom[0], CAM_POS_WIN[0], wEase),
      lerp(posDeskOrZoom[1], CAM_POS_WIN[1], wEase),
      lerp(posDeskOrZoom[2], CAM_POS_WIN[2], wEase)
    ];
    var tgtWithWin = [
      lerp(tgtDeskOrZoom[0], winTgt[0], wEase),
      lerp(tgtDeskOrZoom[1], winTgt[1], wEase),
      lerp(tgtDeskOrZoom[2], winTgt[2], wEase)
    ];

    var posWithNote = [
      lerp(posWithWin[0], CAM_POS_NOTE[0], nEase),
      lerp(posWithWin[1], CAM_POS_NOTE[1], nEase),
      lerp(posWithWin[2], CAM_POS_NOTE[2], nEase)
    ];
    var tgtWithNote = [
      lerp(tgtWithWin[0], CAM_TARGET_NOTE[0], nEase),
      lerp(tgtWithWin[1], CAM_TARGET_NOTE[1], nEase),
      lerp(tgtWithWin[2], CAM_TARGET_NOTE[2], nEase)
    ];
    lastCamPos = [
      lerp(posWithNote[0], CAM_POS_TV[0], tEase),
      lerp(posWithNote[1], CAM_POS_TV[1], tEase),
      lerp(posWithNote[2], CAM_POS_TV[2], tEase)
    ];
    var camTarget = [
      lerp(tgtWithNote[0], CAM_TARGET_TV[0], tEase),
      lerp(tgtWithNote[1], CAM_TARGET_TV[1], tEase),
      lerp(tgtWithNote[2], CAM_TARGET_TV[2], tEase)
    ];
    var fov = lerp(lerp(lerp(lerp(FOV_0, FOV_1, zEase), FOV_WIN, wEase), FOV_NOTE, nEase), FOV_TV, tEase);

    var proj = E.mat4Perspective(fov, size.aspect, 0.05, 36.0);
    var view = E.mat4LookAt(lastCamPos, camTarget, [0, 1, 0]);
    lastViewProj = E.mat4Multiply(proj, view);
    lastInvViewProj = E.mat4Invert(lastViewProj);

    var isFullHideCanvas = false;
    if (zoomProgress < 0.85) {
      xpLayer.style.opacity = '0';
      xpLayer.style.visibility = 'hidden';
      xpLayer.style.pointerEvents = 'none';
      xpLayer.setAttribute('aria-hidden', 'true');
      canvas.style.opacity = '1';
      canvas.style.visibility = 'visible';
      if (hudDock) hudDock.classList.remove('hidden');
    } else {
      var alpha = clamp((zoomProgress - 0.85) / 0.15, 0, 1);
      var full = alpha >= 0.995;
      isFullHideCanvas = full;
      xpLayer.style.visibility = 'visible';
      xpLayer.style.opacity = full ? '1' : alpha.toFixed(3);
      xpLayer.style.transform = (full || prefersReducedMotion) ? 'none' : ('scale(' + (0.97 + 0.03 * alpha).toFixed(4) + ')');
      xpLayer.style.pointerEvents = zoomProgress >= 0.92 ? 'auto' : 'none';
      xpLayer.setAttribute('aria-hidden', zoomProgress >= 0.92 ? 'false' : 'true');
      canvas.style.opacity = full ? '0' : (1 - alpha).toFixed(3);
      canvas.style.visibility = full ? 'hidden' : 'visible';
      hudPrompt.classList.add('hidden');
      if (hudDock) hudDock.classList.add('hidden');
    }

    if (!isFullHideCanvas && !contextLost) {
      if (pendingPick && zoomProgress < 0.85 && !draggingLook && !touchDragging && !draggingVolume) {
        pendingPick = false;
        hoveredKey = renderer.pickAt(scene.nodes, scene.idToKey, lastViewProj, pendingPickX, pendingPickY);
        if (viewMode === 'desk' && hoveredKey === 'monitor_screen') {
          var hovUv = computeScreenUV(pendingPickX, pendingPickY);
          if (hovUv) XPCanvas.handleHover(hovUv.u, hovUv.v);
          else XPCanvas.clearHover();
        } else {
          XPCanvas.clearHover();
        }
        updatePrompt(hoveredKey);
      }

      renderer.render(scene.nodes, lastViewProj, {
        camPos: lastCamPos,
        lampPos: scene.lampPos,
        lampDir: scene.lampDir,
        lampIntensity: scene.getLampIntensity(),
        monitorPos: scene.monitorPos,
        monitorColor: scene.getMonitorGlowColor(),
        garlandColor: scene.getGarlandGlowColor(),
        degauss: prefersReducedMotion ? 0 : (XP.state.degaussAnim || 0),
        hoveredKey: zoomProgress < 0.85 ? hoveredKey : null,
        time: timeSec
      });
    }

    requestAnimationFrame(frame);
  }

  frame(performance.now());
})();
