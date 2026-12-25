window.App = window.App || {};

// High-res 2D Canvas renderer for the 3D CRT Monitor texture (960x720, untainted for WebGL on file://)
window.App.XPCanvas = (function () {
  var W = 960, H = 720;
  var TB_H = 44;
  var DESK_H = H - TB_H;
  var canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  var ctx = canvas.getContext('2d');
  var glTex = null;
  var lastMinute = -1;
  var lastClockCheckMs = -10000;
  var cachedTimeStr = '00:00';
  var lastAnimUploadMs = 0;
  var lastRenderedMode = '';
  var forceImmediate = false;
  var ANIM_INTERVAL_MS = 55;
  var onZoomRequest = null;

  var THEMES = {
    blue: {
      frame: '#0054e3',
      titleTop: '#2e86ff',
      titleBot: '#0042c2',
      taskTop: '#3674e0',
      taskMid: '#2259d6',
      taskBot: '#122e7a',
      trayTop: '#199ff5',
      trayBot: '#0c6ec4',
      tabActive: '#1e60d5',
      tabActiveBorder: '#0e3c96',
      accent: '#143d96',
      bodyBg: '#ece9d8'
    },
    olive: {
      frame: '#7c8e54',
      titleTop: '#b7c98a',
      titleBot: '#6e8049',
      taskTop: '#9cb06c',
      taskMid: '#7d9352',
      taskBot: '#566835',
      trayTop: '#b4c57e',
      trayBot: '#869a55',
      tabActive: '#718548',
      tabActiveBorder: '#4c5c2e',
      accent: '#4a5e28',
      bodyBg: '#f1efe2'
    },
    silver: {
      frame: '#7b8096',
      titleTop: '#d9dce8',
      titleBot: '#858aa0',
      taskTop: '#c4c7d6',
      taskMid: '#9a9eb2',
      taskBot: '#6b6f84',
      trayTop: '#b6bad0',
      trayBot: '#82879e',
      tabActive: '#606882',
      tabActiveBorder: '#42485c',
      accent: '#394158',
      bodyBg: '#f0f0f5'
    }
  };

  function getTheme(st) {
    return THEMES[st.xpTheme] || THEMES.blue;
  }

  function pick(enVal, ruVal) {
    return (window.App.I18n && window.App.I18n.pick) ? window.App.I18n.pick(enVal, ruVal) : enVal;
  }

  // Desktop shortcuts in pixel space (960x720)
  var DESKTOP_ICONS = [
    { id: 'ie', x: 22, y: 20, w: 112, h: 100, lines: ['Internet', 'Explorer'] },
    { id: 'winamp', x: 22, y: 132, w: 112, h: 96, lines: ['Winamp'] },
    { id: 'notepad', x: 22, y: 240, w: 112, h: 96, lines: ['ReadMe.txt'] },
    { id: 'minesweeper', x: 22, y: 348, w: 112, h: 96, linesEn: ['Minesweeper'], linesRu: ['Сапёр'] }
  ];

  // Dynamic cached layout rectangles (recomputed every draw & before click)
  var lastLayout = {
    ie: null,
    winamp: null,
    notepad: null,
    minesweeper: null,
    startMenu: null,
    startBtn: { x: 0, y: DESK_H, w: 122, h: TB_H },
    zoomBtn: null,
    taskButtons: [],
    trayVol: { x: W - 134, y: DESK_H + 6, w: 30, h: 32 },
    trayLang: { x: W - 104, y: DESK_H + 6, w: 38, h: 32 }
  };

  function ptInRect(px, py, r) {
    return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  function pad2(n) {
    return n < 10 ? ('0' + n) : String(n);
  }

  function pad3(n) {
    var v = Math.max(0, Math.min(999, n | 0));
    if (v < 10) return '00' + v;
    if (v < 100) return '0' + v;
    return String(v);
  }

  function formatTime() {
    if (lastMinute === -1) {
      var d = new Date();
      lastMinute = d.getMinutes();
      cachedTimeStr = pad2(d.getHours()) + ':' + pad2(lastMinute);
    }
    return cachedTimeStr;
  }

  function measureWidth(text) {
    if (ctx.measureText) {
      var m = ctx.measureText(text);
      if (m && typeof m.width === 'number') return m.width;
    }
    return String(text).length * 7.2;
  }

  function fitText(text, maxW) {
    var s = String(text || '');
    if (maxW <= 12) return '';
    if (measureWidth(s) <= maxW) return s;
    var lo = 0, hi = s.length;
    while (lo < hi) {
      var mid = (lo + hi + 1) >> 1;
      if (measureWidth(s.slice(0, mid) + '…') <= maxW) lo = mid;
      else hi = mid - 1;
    }
    return lo > 0 ? (s.slice(0, lo) + '…') : '';
  }

  function wrapLines(text, maxW, maxLines) {
    var words = String(text || '').split(' ');
    var lines = [];
    var cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? (cur + ' ' + words[i]) : words[i];
      if (measureWidth(test) <= maxW) {
        cur = test;
      } else {
        if (cur) lines.push(cur);
        cur = words[i];
        if (lines.length >= maxLines - 1) break;
      }
    }
    if (cur && lines.length < maxLines) {
      lines.push(fitText(cur, maxW));
    }
    return lines;
  }

  function initTexture(gl) {
    renderCanvas(0);
    if (gl) {
      glTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, glTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      // LINEAR + CLAMP_TO_EDGE is valid for non-POT in WebGL1 and makes 960x720 text much sharper
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.bindTexture(gl.TEXTURE_2D, null);
    } else {
      glTex = null;
    }
    return { glTex: glTex, canvas: canvas, swCanvas: canvas, swScale: 1 };
  }

  function computeMiniWinRect(pos, w, h) {
    var x = Math.max(8, Math.min(W - w - 8, Math.round((pos ? pos.x : 0.4) * W)));
    var y = Math.max(8, Math.min(DESK_H - h - 8, Math.round((pos ? pos.y : 0.12) * DESK_H)));
    return {
      rect: { x: x, y: y, w: w, h: h },
      closeBtn: { x: x + w - 26, y: y + 5, w: 20, h: 20 }
    };
  }

  function drawBlissWallpaper() {
    var sky = ctx.createLinearGradient(0, 0, 0, H * 0.66);
    sky.addColorStop(0, '#1c69df');
    sky.addColorStop(0.55, '#4da0f5');
    sky.addColorStop(1, '#a9dafd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    function cloud(cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cx + rx * 0.45, cy + 7, rx * 0.7, ry * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    cloud(210, 108, 112, 33);
    cloud(570, 144, 142, 39);
    cloud(788, 210, 98, 27);

    var hill1 = ctx.createLinearGradient(0, H * 0.52, 0, H);
    hill1.addColorStop(0, '#78cf3b');
    hill1.addColorStop(0.45, '#4aa524');
    hill1.addColorStop(1, '#266d14');
    ctx.fillStyle = hill1;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.65);
    ctx.quadraticCurveTo(W * 0.34, H * 0.47, W * 0.72, H * 0.62);
    ctx.quadraticCurveTo(W * 0.88, H * 0.67, W, H * 0.61);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    var hill2 = ctx.createLinearGradient(0, H * 0.62, 0, H);
    hill2.addColorStop(0, '#5eb92c');
    hill2.addColorStop(0.5, '#378f1b');
    hill2.addColorStop(1, '#1e5c0e');
    ctx.fillStyle = hill2;
    ctx.beginPath();
    ctx.moveTo(W * 0.14, H);
    ctx.quadraticCurveTo(W * 0.62, H * 0.56, W, H * 0.66);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawDesktopShortcuts(st) {
    for (var i = 0; i < DESKTOP_ICONS.length; i++) {
      var ic = DESKTOP_ICONS[i];
      var selected = st.selectedIcon === ic.id;
      var hovered = st.hoveredIcon === ic.id;

      if (selected || hovered) {
        ctx.fillStyle = selected ? 'rgba(11, 97, 255, 0.48)' : 'rgba(11, 97, 255, 0.28)';
        ctx.fillRect(ic.x, ic.y, ic.w, ic.h);
        ctx.strokeStyle = 'rgba(220, 238, 255, 0.85)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ic.x + 0.5, ic.y + 0.5, ic.w - 1, ic.h - 1);
      }

      var bx = ic.x + Math.round((ic.w - 54) / 2);
      var by = ic.y + 8;

      if (ic.id === 'winamp') {
        ctx.fillStyle = '#242834';
        ctx.fillRect(bx + 3, by + 3, 48, 48);
        ctx.strokeStyle = '#f2b730';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 3, by + 3, 48, 48);
        ctx.fillStyle = '#ffd54a';
        ctx.font = 'bold 26px Tahoma, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚡', bx + 27, by + 36);
      } else if (ic.id === 'notepad') {
        ctx.fillStyle = '#fdf8e6';
        ctx.fillRect(bx + 7, by + 4, 40, 46);
        ctx.fillStyle = '#3b82d6';
        ctx.fillRect(bx + 7, by + 4, 40, 10);
        ctx.strokeStyle = '#536278';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bx + 7, by + 4, 40, 46);
        ctx.fillStyle = '#73859c';
        ctx.fillRect(bx + 13, by + 20, 28, 3);
        ctx.fillRect(bx + 13, by + 28, 22, 3);
        ctx.fillRect(bx + 13, by + 36, 26, 3);
      } else if (ic.id === 'ie') {
        var ieg = ctx.createLinearGradient(bx + 4, by + 4, bx + 50, by + 50);
        ieg.addColorStop(0, '#5ac4ff');
        ieg.addColorStop(0.55, '#1976d2');
        ieg.addColorStop(1, '#0b3c8c');
        ctx.fillStyle = ieg;
        ctx.beginPath();
        ctx.arc(bx + 27, by + 27, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd54a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(bx + 27, by + 28, 25, 10, -0.45, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'italic bold 30px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('e', bx + 27, by + 37);
      } else {
        ctx.fillStyle = '#d4d0c8';
        ctx.fillRect(bx + 4, by + 4, 46, 46);
        ctx.strokeStyle = '#505050';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 4, by + 4, 46, 46);
        ctx.fillStyle = '#1d1d1d';
        ctx.beginPath();
        ctx.arc(bx + 27, by + 27, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e53935';
        ctx.fillRect(bx + 23, by + 20, 5, 5);
      }

      ctx.font = 'bold 14px Tahoma, sans-serif';
      ctx.textAlign = 'center';
      var iconLines = ic.lines || pick(ic.linesEn, ic.linesRu);
      for (var l = 0; l < iconLines.length; l++) {
        var ly = by + 72 + l * 16;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
        ctx.fillText(iconLines[l], ic.x + ic.w / 2 + 1, ly + 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(iconLines[l], ic.x + ic.w / 2, ly);
      }
      ctx.textAlign = 'left';
    }
  }

  function drawWinButton(btn, label, isClose) {
    ctx.fillStyle = isClose ? '#d93c23' : '#266de0';
    ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(btn.x + 0.5, btn.y + 0.5, btn.w - 1, btn.h - 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, btn.x + btn.w / 2, btn.y + btn.h - 6);
    ctx.textAlign = 'left';
  }

  function drawWinampPreview(st, timeSec) {
    var lay = computeMiniWinRect(st.winampPos, 320, 176);
    lastLayout.winamp = lay;
    var r = lay.rect;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(r.x + 5, r.y + 5, r.w, r.h);
    ctx.fillStyle = '#242936';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = '#707b94';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);

    // Classic Winamp title strip
    ctx.fillStyle = '#1b202c';
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, 26);
    ctx.fillStyle = '#ffd54a';
    ctx.font = 'bold 13px Tahoma, sans-serif';
    ctx.fillText('⚡ WINAMP 2.95', r.x + 10, r.y + 20);
    drawWinButton(lay.closeBtn, '×', true);

    // LED display + spectrum
    ctx.fillStyle = '#070c0a';
    ctx.fillRect(r.x + 12, r.y + 36, r.w - 24, 78);
    ctx.strokeStyle = '#3b4559';
    ctx.strokeRect(r.x + 12.5, r.y + 36.5, r.w - 25, 77);

    var trName = (window.App.Audio && window.App.Audio.getTrackName) ? window.App.Audio.getTrackName() : 'Lo-Fi Synth';
    ctx.fillStyle = '#4bf06a';
    ctx.font = 'bold 12.5px "Courier New", monospace';
    ctx.fillText(fitText((st.speakersOn ? '▶ ' : '❚❚ ') + trName, r.w - 40), r.x + 20, r.y + 56);

    var spec = (window.App.Audio && window.App.Audio.getSpectrum) ? window.App.Audio.getSpectrum() : null;
    for (var b = 0; b < 16; b++) {
      var val = 0.08;
      if (st.speakersOn) {
        if (spec && spec.length > b) {
          val = Math.max(0.1, spec[b]);
        } else {
          val = 0.25 + 0.55 * Math.abs(Math.sin(timeSec * 5.2 + b * 0.7));
        }
      }
      var bh = Math.round(val * 44);
      var bx = r.x + 22 + b * 17;
      var by = r.y + 108 - bh;
      ctx.fillStyle = val > 0.72 ? '#f5543b' : (val > 0.45 ? '#f5d442' : '#40e85c');
      ctx.fillRect(bx, by, 12, bh);
    }

    // Bottom transport & volume bar
    ctx.fillStyle = '#9aa8c2';
    ctx.font = 'bold 12px Tahoma, sans-serif';
    ctx.fillText('◄◄   ► / ❚❚   ►►   VOL ' + Math.round(st.speakerVolume * 100) + '%', r.x + 18, r.y + 148);
    ctx.restore();
  }

  function drawNotepadPreview(st) {
    var lay = computeMiniWinRect(st.notepadPos, 350, 240);
    lastLayout.notepad = lay;
    var r = lay.rect;
    var th = getTheme(st);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(r.x + 5, r.y + 5, r.w, r.h);
    ctx.fillStyle = th.frame;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = th.titleTop;
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, 28);
    ctx.fillStyle = st.xpTheme === 'silver' ? '#1c2230' : '#ffffff';
    ctx.font = 'bold 13px Tahoma, sans-serif';
    ctx.fillText(pick('ReadMe.txt — Notepad', 'ReadMe.txt — Блокнот'), r.x + 10, r.y + 21);
    drawWinButton(lay.closeBtn, '×', true);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(r.x + 4, r.y + 32, r.w - 8, r.h - 36);
    ctx.fillStyle = '#1b222c';
    ctx.font = '12px "Courier New", monospace';
    var sf = st.secretsFound || {};
    var secretItems = [
      { key: 'lamp', label: pick('Turn on desk lamp', 'Включить лампу') },
      { key: 'pc', label: pick('Power on PC tower', 'Включить системный блок') },
      { key: 'garland', label: pick('Light up fairy lights', 'Зажечь гирлянду') },
      { key: 'notepad', label: pick('Read desk notebook', 'Прочитать блокнот') },
      { key: 'window', label: pick('Look out the window', 'Выглянуть в окно') },
      { key: 'cat', label: pick('Pet Barsik the cat', 'Погладить Барсика') },
      { key: 'cd', label: pick('Find secret CD-ROM', 'Секретный CD-диск') },
      { key: 'minesWin', label: pick('Win Minesweeper', 'Победа в Сапёре') }
    ];
    var foundCount = 0;
    for (var si = 0; si < secretItems.length; si++) {
      if (sf[secretItems[si].key]) foundCount++;
    }
    var lines = [
      pick("=== GRANDMA'S APARTMENT XP ===", '=== БАБУШКИНА КВАРТИРА XP ==='),
      pick('Room secrets (' + foundCount + '/8):', 'Секреты комнаты (' + foundCount + '/8):')
    ];
    for (var sl = 0; sl < secretItems.length; sl++) {
      lines.push((sf[secretItems[sl].key] ? '[x] ' : '[ ] ') + secretItems[sl].label);
    }
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(fitText(lines[i], r.w - 24), r.x + 12, r.y + 52 + i * 18);
    }
    ctx.restore();
  }

  function drawMinesPreview(st) {
    var lay = computeMiniWinRect(st.minesPos, 260, 292);
    lastLayout.minesweeper = lay;
    var r = lay.rect;
    var th = getTheme(st);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(r.x + 5, r.y + 5, r.w, r.h);
    ctx.fillStyle = th.frame;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = th.titleTop;
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, 28);
    ctx.fillStyle = st.xpTheme === 'silver' ? '#1c2230' : '#ffffff';
    ctx.font = 'bold 13px Tahoma, sans-serif';
    ctx.fillText(pick('Minesweeper', 'Сапёр'), r.x + 10, r.y + 21);
    drawWinButton(lay.closeBtn, '×', true);

    ctx.fillStyle = '#c0c0c0';
    ctx.fillRect(r.x + 4, r.y + 32, r.w - 8, r.h - 36);
    var msInfo = st.mines || { minesLeft: 10, seconds: 0, status: 'playing' };
    ctx.fillStyle = '#111';
    ctx.fillRect(r.x + 16, r.y + 42, 48, 26);
    ctx.fillRect(r.x + r.w - 64, r.y + 42, 48, 26);
    ctx.fillStyle = '#ff2b2b';
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.fillText(pad3(msInfo.minesLeft), r.x + 24, r.y + 61);
    ctx.fillText(pad3(msInfo.seconds), r.x + r.w - 56, r.y + 61);

    // Center smiley badge reflecting game status
    ctx.fillStyle = '#d8d8d8';
    ctx.fillRect(r.x + Math.round(r.w / 2) - 14, r.y + 42, 28, 26);
    ctx.strokeStyle = '#707070';
    ctx.strokeRect(r.x + Math.round(r.w / 2) - 13.5, r.y + 42.5, 27, 25);
    ctx.fillStyle = '#1b1b1b';
    ctx.font = 'bold 13px Tahoma, sans-serif';
    ctx.textAlign = 'center';
    var faceTxt = msInfo.status === 'won' ? ':D' : (msInfo.status === 'lost' ? 'X(' : ':)');
    ctx.fillText(faceTxt, r.x + Math.round(r.w / 2), r.y + 60);
    ctx.textAlign = 'left';

    // 9x9 tile preview
    var gx = r.x + 22, gy = r.y + 78, cell = 23;
    for (var row = 0; row < 9; row++) {
      for (var col = 0; col < 9; col++) {
        ctx.fillStyle = '#d8d8d8';
        ctx.fillRect(gx + col * cell, gy + row * cell, cell - 2, cell - 2);
        ctx.strokeStyle = '#808080';
        ctx.strokeRect(gx + col * cell + 0.5, gy + row * cell + 0.5, cell - 3, cell - 3);
      }
    }
    ctx.restore();
  }

  function findIeCase(st) {
    var cfg = window.App.CONFIG;
    if (!cfg || !cfg.cases || !cfg.cases.length) return null;
    for (var i = 0; i < cfg.cases.length; i++) {
      if (cfg.cases[i].id === st.ieCaseId) return cfg.cases[i];
    }
    return cfg.cases[0];
  }

  function computeIeLayout(st) {
    var r;
    if (st.ieMaximized) {
      r = { x: 0, y: 0, w: W, h: DESK_H };
    } else {
      var w = 680, h = 510;
      var pos = st.iePos || { x: 0.08, y: 0.04 };
      var x = Math.max(8, Math.min(W - w - 8, Math.round(pos.x * W)));
      var y = Math.max(8, Math.min(DESK_H - h - 8, Math.round(pos.y * DESK_H)));
      r = { x: x, y: y, w: w, h: h };
    }
    var titleH = 32;
    var btnY = r.y + 4;
    var closeBtn = { x: r.x + r.w - 28, y: btnY, w: 22, h: 22 };
    var maxBtn = { x: r.x + r.w - 54, y: btnY, w: 22, h: 22 };
    var minBtn = { x: r.x + r.w - 80, y: btnY, w: 22, h: 22 };
    var tbY = r.y + titleH + 2;
    var backBtn = { x: r.x + 10, y: tbY + 4, w: 68, h: 24 };
    var fwdBtn = { x: r.x + 84, y: tbY + 4, w: 68, h: 24 };
    var homeBtn = { x: r.x + 158, y: tbY + 4, w: 64, h: 24 };
    var addrY = tbY + 34;
    var viewY = addrY + 32;
    var statusH = 24;
    var viewH = Math.max(80, r.h - (viewY - r.y) - statusH - 4);
    var ctaBtn = { x: r.x + Math.round(r.w / 2) - 105, y: viewY + viewH - 40, w: 210, h: 28 };
    return {
      rect: r,
      titleH: titleH,
      closeBtn: closeBtn,
      maxBtn: maxBtn,
      minBtn: minBtn,
      tbY: tbY,
      backBtn: backBtn,
      fwdBtn: fwdBtn,
      homeBtn: homeBtn,
      addrY: addrY,
      viewY: viewY,
      viewH: viewH,
      statusY: r.y + r.h - statusH,
      statusH: statusH,
      ctaBtn: ctaBtn
    };
  }

  function drawIePreview(st) {
    var th = getTheme(st);
    var lay = computeIeLayout(st);
    lastLayout.ie = lay;
    var r = lay.rect;
    var c = findIeCase(st);
    var url = (c && c.retroUrl) ? c.retroUrl : 'http://www.geocities.ws/SiliconValley/Byte/1999/';
    var title = (c && c.title) ? c.title : 'RetroWeb XP';

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, DESK_H);
    ctx.clip();

    // Drop shadow & frame
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(r.x + 6, r.y + 6, r.w, r.h);
    ctx.fillStyle = th.frame;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    // Titlebar
    var tbg = ctx.createLinearGradient(0, r.y, 0, r.y + lay.titleH);
    tbg.addColorStop(0, th.titleTop);
    tbg.addColorStop(1, th.titleBot);
    ctx.fillStyle = tbg;
    ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, lay.titleH - 2);

    ctx.fillStyle = st.xpTheme === 'silver' ? '#1c2230' : '#ffffff';
    ctx.font = 'bold 14px Tahoma, sans-serif';
    var maxTW = Math.max(40, lay.minBtn.x - (r.x + 14));
    ctx.fillText(fitText('🌐 ' + title + ' — Internet Explorer', maxTW), r.x + 10, r.y + 21);

    drawWinButton(lay.minBtn, '_', false);
    drawWinButton(lay.maxBtn, st.ieMaximized ? '▣' : '□', false);
    drawWinButton(lay.closeBtn, '×', true);

    // IE chrome background
    ctx.fillStyle = th.bodyBg;
    ctx.fillRect(r.x + 3, r.y + lay.titleH, r.w - 6, r.h - lay.titleH - 3);

    // Toolbar buttons
    var btns = [
      { rect: lay.backBtn, label: pick('◀ Back', '◀ Назад'), active: (st.ieHistoryIndex || 0) > 0 },
      { rect: lay.fwdBtn, label: pick('▶ Next', '▶ Вперёд'), active: st.ieHistory && (st.ieHistoryIndex || 0) < st.ieHistory.length - 1 },
      { rect: lay.homeBtn, label: pick('🏠 Home', '🏠 Домой'), active: true }
    ];
    for (var bi = 0; bi < btns.length; bi++) {
      var br = btns[bi].rect;
      ctx.fillStyle = '#f5f2e6';
      ctx.fillRect(br.x, br.y, br.w, br.h);
      ctx.strokeStyle = '#9aa3b2';
      ctx.strokeRect(br.x + 0.5, br.y + 0.5, br.w - 1, br.h - 1);
      ctx.fillStyle = btns[bi].active ? '#1d2738' : '#969ca8';
      ctx.font = 'bold 11.5px Tahoma, sans-serif';
      ctx.fillText(btns[bi].label, br.x + 6, br.y + 16);
    }

    // Address bar
    ctx.fillStyle = '#404854';
    ctx.font = 'bold 12px Tahoma, sans-serif';
    ctx.fillText(pick('Address:', 'Адрес:'), r.x + 10, lay.addrY + 18);
    var abX = r.x + 68, abW = r.w - 140;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(abX, lay.addrY + 2, abW, 24);
    ctx.strokeStyle = '#7f9db9';
    ctx.strokeRect(abX + 0.5, lay.addrY + 2.5, abW - 1, 23);
    ctx.fillStyle = '#112244';
    ctx.font = '12.5px Tahoma, sans-serif';
    ctx.fillText(fitText(url, abW - 12), abX + 8, lay.addrY + 18);

    ctx.fillStyle = '#e8e4d4';
    ctx.fillRect(abX + abW + 6, lay.addrY + 2, 56, 24);
    ctx.strokeStyle = '#7f9db9';
    ctx.strokeRect(abX + abW + 6.5, lay.addrY + 2.5, 55, 23);
    ctx.fillStyle = '#1d2838';
    ctx.font = 'bold 11.5px Tahoma, sans-serif';
    ctx.fillText(pick('▶ Go', 'Переход'), abX + abW + 10, lay.addrY + 18);

    // Bespoke 1996-2002 US Retro-Web page viewport
    var vx = r.x + 8, vy = lay.viewY, vw = r.w - 16, vh = lay.viewH;
    var dtype = (c && c.demoType) || 'geocities';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeStyle = '#8b99ab';
    ctx.strokeRect(vx + 0.5, vy + 0.5, vw - 1, vh - 1);

    ctx.save();
    ctx.beginPath();
    ctx.rect(vx + 1, vy + 1, vw - 2, vh - 2);
    ctx.clip();

    if (dtype === 'geocities') {
      ctx.fillStyle = '#060924';
      ctx.fillRect(vx, vy, vw, vh);
      for (var gs = 0; gs < 28; gs++) {
        ctx.fillStyle = (gs % 3 === 0) ? '#5ce1e6' : '#ffffff';
        ctx.fillRect(vx + 8 + ((gs * 73) % Math.max(16, vw - 16)), vy + 8 + ((gs * 41) % Math.max(16, vh - 16)), 2, 2);
      }
      // Yellow/black UNDER CONSTRUCTION hazard bar
      ctx.fillStyle = '#ffcc00';
      ctx.fillRect(vx + 10, vy + 8, vw - 20, 20);
      ctx.fillStyle = '#111111';
      for (var hz = 0; hz < vw - 20; hz += 24) {
        ctx.fillRect(vx + 10 + hz, vy + 8, 12, 20);
      }
      ctx.fillStyle = '#111111';
      ctx.fillRect(vx + 18, vy + 10, vw - 36, 16);
      ctx.fillStyle = '#ffee00';
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(fitText(pick('🚧 UNDER CONSTRUCTION — MAY 1999 🚧', '🚧 В РАЗРАБОТКЕ — МАЙ 1999 🚧'), vw - 44), vx + vw / 2, vy + 22);
      ctx.textAlign = 'left';

      // Neon header box
      ctx.fillStyle = '#120d48';
      ctx.fillRect(vx + 10, vy + 34, vw - 20, 48);
      ctx.strokeStyle = '#39ff14';
      ctx.lineWidth = 2;
      ctx.strokeRect(vx + 10, vy + 34, vw - 20, 48);
      ctx.lineWidth = 1;
      ctx.fillStyle = '#39ff14';
      ctx.font = 'bold 16px "Times New Roman", serif';
      ctx.fillText(fitText(title, vw - 110), vx + 18, vy + 58);
      ctx.fillStyle = '#ff00aa';
      ctx.font = 'bold 11.5px "Courier New", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('[NEW! MIDI!]', vx + vw - 18, vy + 58);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9ef8ff';
      ctx.font = '11px "Courier New", monospace';
      ctx.fillText(fitText('SiliconValley/Byte/1999 • Best viewed in 800x600', vw - 36), vx + 18, vy + 74);

      // Marquee strip
      ctx.fillStyle = '#000000';
      ctx.fillRect(vx + 10, vy + 88, vw - 20, 20);
      ctx.strokeStyle = '#00ffff';
      ctx.strokeRect(vx + 10.5, vy + 88.5, vw - 21, 19);
      ctx.fillStyle = '#39ff14';
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.fillText(fitText(pick("*** WELCOME TO CYBERBOB'S 1999 HOMEPAGE *** SIGN MY GUESTBOOK! ***", '*** СТРАНИЧКА КИБЕРБОБА 1999 *** ПОДПИШИ ГОСТЕВУЮ КНИГУ! ***'), vw - 30), vx + 16, vy + 102);

      // Beveled 2-column table
      var gTblH = Math.max(66, vh - 166);
      ctx.fillStyle = '#10163d';
      ctx.fillRect(vx + 10, vy + 114, 130, gTblH);
      ctx.strokeStyle = '#7b88ff';
      ctx.strokeRect(vx + 10.5, vy + 114.5, 129, gTblH - 1);
      ctx.fillStyle = '#ffff66';
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.fillText('• Pentium II', vx + 18, vy + 132);
      ctx.fillText('• 56K Modem', vx + 18, vy + 148);
      ctx.fillStyle = '#39ff14';
      ctx.fillText('• [MIDI: ON]', vx + 18, vy + 164);

      var gRightX = vx + 144, gRightW = vw - 154;
      ctx.fillStyle = '#161d4a';
      ctx.fillRect(gRightX, vy + 114, gRightW, gTblH);
      ctx.strokeStyle = '#7b88ff';
      ctx.strokeRect(gRightX + 0.5, vy + 114.5, gRightW - 1, gTblH - 1);
      ctx.fillStyle = '#e8f0ff';
      ctx.font = '11.5px Verdana, sans-serif';
      var gcDesc = wrapLines(c ? c.desc : '', gRightW - 16, 2);
      for (var gdi = 0; gdi < gcDesc.length; gdi++) {
        ctx.fillText(gcDesc[gdi], gRightX + 8, vy + 132 + gdi * 16);
      }
      ctx.fillStyle = '#000000';
      ctx.fillRect(gRightX + 8, vy + 166, 98, 20);
      ctx.fillStyle = '#33ff55';
      ctx.font = 'bold 11.5px "Courier New", monospace';
      ctx.fillText('042069 HITS', gRightX + 14, vy + 180);
      ctx.fillStyle = '#00ffff';
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.fillText(fitText('[SiliconValley WebRing >>]', gRightW - 118), gRightX + 114, vy + 180);
    } else if (dtype === 'craigsboard') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(vx, vy, vw, vh);
      // Left gray sidebar
      ctx.fillStyle = '#eeeeee';
      ctx.fillRect(vx + 8, vy + 8, 136, vh - 54);
      ctx.strokeStyle = '#cccccc';
      ctx.strokeRect(vx + 8.5, vy + 8.5, 135, vh - 55);
      ctx.fillStyle = '#551a8b';
      ctx.font = 'bold 18px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.fillText('craigsboard', vx + 76, vy + 30);
      ctx.fillStyle = '#555555';
      ctx.font = '11.5px "Times New Roman", serif';
      ctx.fillText('sf bay area', vx + 76, vy + 46);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0000ee';
      ctx.font = '12px "Times New Roman", serif';
      var cbLinks = ['[post listing]', 'free stuff', 'computers', 'missed conn.'];
      for (var cli = 0; cli < cbLinks.length; cli++) {
        var cly = vy + 74 + cli * 22;
        ctx.fillText(cbLinks[cli], vx + 18, cly);
        ctx.fillRect(vx + 18, cly + 2, measureWidth(cbLinks[cli]), 1);
      }
      // Right main area
      var cbMx = vx + 154, cbMw = vw - 164;
      ctx.fillStyle = '#eeeeee';
      ctx.fillRect(cbMx, vy + 10, cbMw, 24);
      ctx.fillStyle = '#222222';
      ctx.font = 'bold 12px "Times New Roman", serif';
      ctx.fillText(fitText('computers & tech > sf bay area (2002)', cbMw - 12), cbMx + 8, vy + 26);

      var cbRows = [
        pick('May 12 - FREE: 78-lb Beige CRT Monitor, slightly haunted ($0)', '12 мая - ДАРОМ: ЭЛТ-монитор 35 кг, слегка с привидениями ($0)'),
        pick('May 12 - ISO: Boiled egg yolk for missing PS/2 mouse ball ($2)', '12 мая - ИЩУ: Шарик для мыши PS/2 (или крутой желток) ($2)'),
        pick('May 11 - 47x Memorex CD-R 700MB spindle + free Sharpie ($8)', '11 мая - Шпиндель 47 болванок CD-R 700МБ + маркер ($8)'),
        pick('May 11 - Cat named Barsik yells at 56K dial-up modem (sunset)', '11 мая - Кот Барсик перекрикивает 56K dial-up модем (окно)'),
        pick('May 10 - HTML table & spacer.gif wizard wanted (soma)', '10 мая - Ищем мага HTML-таблиц и spacer.gif в стартап (soma)')
      ];
      ctx.font = '12.5px "Times New Roman", serif';
      ctx.fillStyle = '#0000ee';
      for (var cri = 0; cri < cbRows.length; cri++) {
        var cry = vy + 54 + cri * 28;
        var rowTxt = fitText(cbRows[cri], cbMw - 8);
        ctx.fillText(rowTxt, cbMx + 4, cry);
        ctx.fillRect(cbMx + 4, cry + 2, Math.min(cbMw - 8, measureWidth(rowTxt)), 1);
      }
    } else if (dtype === 'askbutler') {
      ctx.fillStyle = '#fffcf2';
      ctx.fillRect(vx, vy, vw, vh);
      // Crimson & gold portal header
      ctx.fillStyle = '#7a1818';
      ctx.fillRect(vx + 10, vy + 10, vw - 20, 50);
      ctx.strokeStyle = '#d49b27';
      ctx.lineWidth = 2;
      ctx.strokeRect(vx + 10, vy + 10, vw - 20, 50);
      ctx.lineWidth = 1;
      ctx.fillStyle = '#ffe885';
      ctx.font = 'bold 17px Georgia, "Times New Roman", serif';
      ctx.fillText(fitText('🎩 ' + title, vw - 36), vx + 18, vy + 33);
      ctx.fillStyle = '#fff3d1';
      ctx.font = '11.5px Tahoma, sans-serif';
      ctx.fillText(fitText(pick('Type a question in plain English — Year 2000 Edition', 'Задайте вежливый вопрос дворецкому — Портал 2000 года'), vw - 36), vx + 18, vy + 51);

      // Search bar box + Ask! button
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(vx + 14, vy + 68, vw - 104, 26);
      ctx.strokeStyle = '#7f9db9';
      ctx.strokeRect(vx + 14.5, vy + 68.5, vw - 105, 25);
      ctx.fillStyle = '#222222';
      ctx.font = '12px Tahoma, sans-serif';
      ctx.fillText(fitText(pick('How do I uninstall BonziBuddy?', 'Как удалить фиолетовую гориллу BonziBuddy?'), vw - 116), vx + 22, vy + 85);

      ctx.fillStyle = '#b32417';
      ctx.fillRect(vx + vw - 84, vy + 68, 70, 26);
      ctx.strokeStyle = '#d49b27';
      ctx.strokeRect(vx + vw - 83.5, vy + 68.5, 69, 25);
      ctx.fillStyle = '#fff6cc';
      ctx.font = 'bold 12px Tahoma, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pick('Ask!', 'Ответ!'), vx + vw - 49, vy + 85);
      ctx.textAlign = 'left';

      // Butler speech card
      ctx.fillStyle = '#f7efe0';
      ctx.fillRect(vx + 14, vy + 102, vw - 28, 68);
      ctx.strokeStyle = '#c7a96b';
      ctx.strokeRect(vx + 14.5, vy + 102.5, vw - 29, 67);
      ctx.fillStyle = '#5e1914';
      ctx.font = 'bold 12px Tahoma, sans-serif';
      ctx.fillText(pick('🧐 Reginaldo says:', '🧐 Ответ Реджинальдо:'), vx + 24, vy + 120);
      ctx.fillStyle = '#1f1912';
      ctx.font = '11.5px Verdana, sans-serif';
      var abLines = wrapLines(
        pick('"Good heavens, sir! Offer the purple gorilla a virtual banana and press F8 for Safe Mode."', '«Боже правый, сэр! Предложите горилле виртуальный банан и жмите F8 (Безопасный режим).»'),
        vw - 48, 2
      );
      for (var abi = 0; abi < abLines.length; abi++) {
        ctx.fillText(abLines[abi], vx + 24, vy + 140 + abi * 16);
      }

      // Y2K Directory strip
      ctx.fillStyle = '#0000cc';
      ctx.font = 'bold 11.5px Tahoma, sans-serif';
      var dirTxt = fitText('• Computers & Y2K   • MIDI & MP3   • Dial-Up Humor   • Cool WebRings', vw - 36);
      ctx.fillText(dirTxt, vx + 18, vy + 190);
      ctx.fillRect(vx + 18, vy + 192, measureWidth(dirTxt), 1);
    } else {
      // Space Hamster Jam '98
      ctx.fillStyle = '#04030c';
      ctx.fillRect(vx, vy, vw, vh);
      for (var hs = 0; hs < 32; hs++) {
        ctx.fillStyle = (hs % 3 === 0) ? '#ffe066' : ((hs % 3 === 1) ? '#7af0ff' : '#ffffff');
        ctx.fillRect(vx + 8 + ((hs * 67) % Math.max(16, vw - 16)), vy + 8 + ((hs * 37) % Math.max(16, vh - 16)), 2, 2);
      }
      var cx = vx + vw / 2, cy = vy + 94;
      var rx = Math.min(185, vw * 0.34), ry = 54;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.beginPath();
      if (ctx.ellipse) {
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      } else {
        ctx.arc(cx, cy, ry, 0, Math.PI * 2);
      }
      ctx.stroke();

      // Center arcade logo badge
      ctx.fillStyle = '#b81d13';
      ctx.fillRect(cx - 108, cy - 22, 216, 44);
      ctx.strokeStyle = '#ffe047';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 108, cy - 22, 216, 44);
      ctx.lineWidth = 1;
      ctx.fillStyle = '#ffee44';
      ctx.font = 'bold 16px Impact, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SPACE HAMSTER', cx, cy - 2);
      ctx.fillStyle = '#9ef8ff';
      ctx.font = 'bold 13px "Courier New", monospace';
      ctx.fillText("JAM '98", cx, cy + 16);

      // 5 orbiting planets
      var pCols = ['#ff4d4d', '#36d6ff', '#5eff6e', '#ffc938', '#c86bff'];
      var pLabs = ['LINEUP', 'COURT', 'TUNES', '1996', 'VAULT'];
      for (var pi = 0; pi < 5; pi++) {
        var ang = -Math.PI * 0.85 + pi * (Math.PI * 2 / 5);
        var ppx = cx + Math.cos(ang) * rx;
        var ppy = cy + Math.sin(ang) * ry;
        ctx.fillStyle = pCols[pi];
        ctx.beginPath();
        ctx.arc(ppx, ppy, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9.5px Tahoma, sans-serif';
        ctx.fillText(pLabs[pi], ppx, ppy + 21);
      }
      ctx.textAlign = 'left';

      // Bottom Hampster Dance chorus strip
      ctx.fillStyle = '#160b2e';
      ctx.fillRect(vx + 14, vy + 166, vw - 28, 36);
      ctx.strokeStyle = '#ff55cc';
      ctx.strokeRect(vx + 14.5, vy + 166.5, vw - 29, 35);
      ctx.fillStyle = '#ffe866';
      ctx.font = 'bold 11.5px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(fitText(pick('🐹 ♪ DEE-DA-DEE-DA-DO-DO! [2X TURBO] • VISITOR #001337', '🐹 ♪ ДИ-ДА-ДИ-ДА-ДО-ДО! [2X ТУРБО] • ГОСТЬ #001337'), vw - 40), vx + vw / 2, vy + 188);
      ctx.textAlign = 'left';
    }

    // Bottom Next Retro Site button
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(lay.ctaBtn.x, lay.ctaBtn.y, lay.ctaBtn.w, lay.ctaBtn.h);
    ctx.strokeStyle = '#704b00';
    ctx.strokeRect(lay.ctaBtn.x + 0.5, lay.ctaBtn.y + 0.5, lay.ctaBtn.w - 1, lay.ctaBtn.h - 1);
    ctx.fillStyle = '#1b1404';
    ctx.font = 'bold 13px Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pick('🎲 Next Retro Site →', '🎲 Следующий сайт →'), lay.ctaBtn.x + lay.ctaBtn.w / 2, lay.ctaBtn.y + 19);
    ctx.textAlign = 'left';

    ctx.restore(); // end viewport clip

    // Status bar
    ctx.fillStyle = th.bodyBg;
    ctx.fillRect(r.x + 3, lay.statusY, r.w - 6, lay.statusH - 2);
    ctx.fillStyle = '#c8c2b0';
    ctx.fillRect(r.x + 3, lay.statusY, r.w - 6, 1);
    ctx.fillStyle = '#3f3d36';
    ctx.font = '11.5px Tahoma, sans-serif';
    ctx.fillText(pick('🌐 Done', '🌐 Готово'), r.x + 10, lay.statusY + 16);
    ctx.textAlign = 'right';
    ctx.fillText(pick('Internet', 'Интернет'), r.x + r.w - 12, lay.statusY + 16);
    ctx.textAlign = 'left';

    ctx.restore(); // end window clip
    ctx.restore(); // end desktop clip
  }

  function drawStartMenu(st) {
    var th = getTheme(st);
    var cfg = window.App.CONFIG;
    var smW = 310, smH = 266;
    var sx = 0, sy = DESK_H - smH;
    var items = [
      { id: 'ie', label: pick('🌐 Internet Explorer (US Retro Web)', '🌐 Internet Explorer (Ретро-сайты США)') },
      { id: 'winamp', label: pick('⚡ Winamp (Speaker Music)', '⚡ Winamp (музыка колонок)') },
      { id: 'notepad', label: pick('📄 ReadMe.txt & Room Secrets', '📄 ReadMe.txt и секреты') },
      { id: 'minesweeper', label: pick('💣 Minesweeper Mini-Game', '💣 Мини-игра «Сапёр»') },
      { id: 'theme', label: pick('🎨 XP Theme: ', '🎨 Тема XP: ') + (st.xpTheme === 'blue' ? 'Luna Blue' : (st.xpTheme === 'olive' ? 'Olive' : 'Silver')) }
    ];
    var itemRects = [];
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(sx + 6, sy + 4, smW, smH);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx, sy, smW, smH);
    ctx.strokeStyle = th.frame;
    ctx.lineWidth = 2;
    ctx.strokeRect(sx + 1, sy + 1, smW - 2, smH - 2);

    ctx.fillStyle = th.titleTop;
    ctx.fillRect(sx + 2, sy + 2, smW - 4, 44);
    ctx.fillStyle = st.xpTheme === 'silver' ? '#1b2230' : '#ffffff';
    ctx.font = 'bold 15px Tahoma, sans-serif';
    ctx.fillText(fitText(cfg.developerName, smW - 24), sx + 14, sy + 30);

    for (var i = 0; i < items.length; i++) {
      var ir = { id: items[i].id, x: sx + 8, y: sy + 54 + i * 33, w: smW - 16, h: 30 };
      itemRects.push(ir);
      ctx.fillStyle = '#f4f7fc';
      ctx.fillRect(ir.x, ir.y, ir.w, ir.h);
      ctx.fillStyle = '#182438';
      ctx.font = 'bold 13.5px Tahoma, sans-serif';
      ctx.fillText(fitText(items[i].label, ir.w - 14), ir.x + 10, ir.y + 20);
    }

    var shutRect = { x: sx + smW - 134, y: sy + smH - 36, w: 122, h: 28 };
    ctx.fillStyle = '#d2331b';
    ctx.fillRect(shutRect.x, shutRect.y, shutRect.w, shutRect.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pick('Turn Off PC', 'Выключить ПК'), shutRect.x + shutRect.w / 2, shutRect.y + 19);
    ctx.textAlign = 'left';
    ctx.restore();

    lastLayout.startMenu = {
      rect: { x: sx, y: sy, w: smW, h: smH },
      items: itemRects,
      shutdown: shutRect
    };
  }

  function drawTaskbar(st) {
    var th = getTheme(st);
    var tbY = DESK_H;
    var grad = ctx.createLinearGradient(0, tbY, 0, H);
    grad.addColorStop(0, th.taskTop);
    grad.addColorStop(0.2, th.taskMid);
    grad.addColorStop(1, th.taskBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, tbY, W, TB_H);

    // Start ("Пуск") button
    var sg = ctx.createLinearGradient(0, tbY, 0, H);
    sg.addColorStop(0, '#62c459');
    sg.addColorStop(0.5, '#3b9f35');
    sg.addColorStop(1, '#226c1e');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(0, tbY);
    ctx.lineTo(112, tbY);
    ctx.quadraticCurveTo(128, tbY + TB_H / 2, 112, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    var fx = 14, fy = tbY + 13;
    ctx.fillStyle = '#f25022'; ctx.fillRect(fx, fy, 8, 8);
    ctx.fillStyle = '#7fba00'; ctx.fillRect(fx + 9, fy, 8, 8);
    ctx.fillStyle = '#00a4ef'; ctx.fillRect(fx, fy + 9, 8, 8);
    ctx.fillStyle = '#ffb900'; ctx.fillRect(fx + 9, fy + 9, 8, 8);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic bold 19px Tahoma, sans-serif';
    ctx.fillText(pick('start', 'Пуск'), 40, tbY + 29);

    // Open app taskbar buttons
    var openApps = [];
    if (st.ieOpen) openApps.push({ id: 'ie', label: '🌐 Internet Explorer', min: st.ieMinimized });
    if (st.winampOpen) openApps.push({ id: 'winamp', label: '⚡ Winamp', min: st.winampMinimized });
    if (st.notepadOpen) openApps.push({ id: 'notepad', label: '📄 ReadMe.txt', min: st.notepadMinimized });
    if (st.minesOpen) openApps.push({ id: 'minesweeper', label: pick('💣 Minesweeper', '💣 Сапёр'), min: st.minesMinimized });

    lastLayout.taskButtons = [];
    var trayW = 154;
    var zoomBtnW = 128;
    var zoomBtnX = W - trayW - zoomBtnW - 10;
    lastLayout.zoomBtn = { x: zoomBtnX, y: tbY + 7, w: zoomBtnW, h: 30 };

    var availTaskW = Math.max(0, zoomBtnX - 140);
    if (openApps.length > 0 && availTaskW > 60) {
      var btnW = Math.min(200, Math.floor((availTaskW - (openApps.length - 1) * 6) / openApps.length));
      for (var i = 0; i < openApps.length; i++) {
        var bx = 134 + i * (btnW + 6);
        var active = !openApps[i].min && st.activeWindow === openApps[i].id;
        ctx.fillStyle = active ? '#1b4aa6' : '#2f72e4';
        ctx.fillRect(bx, tbY + 6, btnW, 32);
        ctx.strokeStyle = active ? '#6da9ff' : '#9cc4ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx + 0.5, tbY + 6.5, btnW - 1, 31);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px Tahoma, sans-serif';
        ctx.fillText(fitText(openApps[i].label, btnW - 14), bx + 8, tbY + 27);
        lastLayout.taskButtons.push({ id: openApps[i].id, x: bx, y: tbY + 6, w: btnW, h: 32 });
      }
    }

    // Quick fullscreen zoom button right on the 3D taskbar!
    ctx.fillStyle = '#182436';
    ctx.fillRect(lastLayout.zoomBtn.x, lastLayout.zoomBtn.y, lastLayout.zoomBtn.w, lastLayout.zoomBtn.h);
    ctx.strokeStyle = '#f2c87a';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(lastLayout.zoomBtn.x + 0.5, lastLayout.zoomBtn.y + 0.5, lastLayout.zoomBtn.w - 1, lastLayout.zoomBtn.h - 1);
    ctx.fillStyle = '#ffe9b8';
    ctx.font = 'bold 12.5px Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pick('⤢ Fullscreen', '⤢ Весь экран'), lastLayout.zoomBtn.x + lastLayout.zoomBtn.w / 2, lastLayout.zoomBtn.y + 20);
    ctx.textAlign = 'left';

    // System Tray
    var trayX = W - trayW;
    var tg = ctx.createLinearGradient(0, tbY, 0, H);
    tg.addColorStop(0, th.trayTop);
    tg.addColorStop(1, th.trayBot);
    ctx.fillStyle = tg;
    ctx.fillRect(trayX, tbY, trayW, TB_H);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(trayX, tbY, 2, TB_H);

    lastLayout.trayVol = { x: trayX + 10, y: tbY + 6, w: 32, h: 32 };
    lastLayout.trayLang = { x: trayX + 46, y: tbY + 6, w: 38, h: 32 };
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px Tahoma, sans-serif';
    ctx.fillText(st.speakersOn ? '♪' : '×', trayX + 18, tbY + 28);
    ctx.font = '14px Tahoma, sans-serif';
    ctx.fillText(pick('EN', 'RU'), trayX + 54, tbY + 28);
    ctx.font = 'bold 15px Tahoma, sans-serif';
    ctx.fillText(formatTime(), trayX + 94, tbY + 28);
  }

  function drawCursor(u, v) {
    var x = Math.round(u * W);
    var y = Math.round(v * H);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(7, 19);
    ctx.lineTo(12, 28);
    ctx.lineTo(16, 25);
    ctx.lineTo(11, 16);
    ctx.lineTo(19, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function getWindowDrawOrder(st) {
    var baseOrder = (st.windowOrder && st.windowOrder.length)
      ? st.windowOrder
      : ['ie', 'notepad', 'minesweeper', 'winamp'];
    var list = [];
    for (var i = 0; i < baseOrder.length; i++) {
      var k = baseOrder[i];
      if (k === 'ie' && st.ieOpen && !st.ieMinimized) list.push(k);
      else if (k === 'notepad' && st.notepadOpen && !st.notepadMinimized) list.push(k);
      else if (k === 'minesweeper' && st.minesOpen && !st.minesMinimized) list.push(k);
      else if (k === 'winamp' && st.winampOpen && !st.winampMinimized) list.push(k);
    }
    var actIdx = list.indexOf(st.activeWindow);
    if (actIdx !== -1) {
      list.splice(actIdx, 1);
      list.push(st.activeWindow);
    }
    return list;
  }

  function renderCanvas(timeSec) {
    var st = window.App.XPState.state;
    ctx.clearRect(0, 0, W, H);
    lastLayout.ie = null;
    lastLayout.winamp = null;
    lastLayout.notepad = null;
    lastLayout.minesweeper = null;
    lastLayout.startMenu = null;

    if (st.screenMode === 'off') {
      var offGrad = ctx.createRadialGradient(W * 0.35, H * 0.3, 30, W * 0.5, H * 0.5, W * 0.65);
      offGrad.addColorStop(0, '#222827');
      offGrad.addColorStop(0.6, '#131717');
      offGrad.addColorStop(1, '#0b0e0e');
      ctx.fillStyle = offGrad;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(210, 225, 240, 0.05)';
      ctx.beginPath();
      ctx.moveTo(60, 0); ctx.lineTo(225, 0); ctx.lineTo(90, H); ctx.lineTo(0, H);
      ctx.fill();
      return;
    }

    if (st.screenMode === 'turning_on') {
      ctx.fillStyle = '#070a0a';
      ctx.fillRect(0, 0, W, H);
      var p = st.crtAnim;
      var beamH = Math.max(4, H * p * p);
      var beamW = Math.max(18, W * Math.min(1, p * 2.2));
      ctx.fillStyle = '#e8f5ff';
      ctx.fillRect((W - beamW) / 2, (H - beamH) / 2, beamW, beamH);
      return;
    }

    if (st.screenMode === 'turning_off') {
      // Classic CRT phosphor collapse: picture -> horizontal white line -> glowing dot -> fade out
      ctx.fillStyle = '#050708';
      ctx.fillRect(0, 0, W, H);
      var t = Math.max(0, Math.min(1, st.crtAnim));
      if (t < 0.48) {
        var vPhase = t / 0.48;
        var easeV = 1 - Math.pow(1 - vPhase, 2);
        var lineH = Math.max(3, H * (1 - easeV));
        var lineY = (H - lineH) / 2;
        ctx.fillStyle = 'rgba(180, 224, 255, ' + (0.28 + 0.55 * vPhase).toFixed(3) + ')';
        ctx.fillRect(0, Math.max(0, lineY - 8), W, lineH + 16);
        ctx.fillStyle = '#f5fbff';
        ctx.fillRect(0, lineY, W, lineH);
      } else if (t < 0.84) {
        var hPhase = (t - 0.48) / 0.36;
        var easeH = hPhase * hPhase;
        var lineW = Math.max(8, W * (1 - easeH));
        var lineX = (W - lineW) / 2;
        ctx.fillStyle = 'rgba(180, 224, 255, 0.38)';
        ctx.fillRect(lineX - 6, H / 2 - 7, lineW + 12, 14);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lineX, H / 2 - 2, lineW, 4);
        if (hPhase > 0.65) {
          var dr = 4 + (hPhase - 0.65) * 18;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(W / 2, H / 2, dr, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        var fPhase = (t - 0.84) / 0.16;
        var alpha = Math.max(0, 1 - fPhase);
        var g = ctx.createRadialGradient(W / 2, H / 2, 1, W / 2, H / 2, 22 * (1 - fPhase * 0.45));
        g.addColorStop(0, 'rgba(255, 255, 255, ' + alpha.toFixed(3) + ')');
        g.addColorStop(0.4, 'rgba(190, 228, 255, ' + (alpha * 0.55).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (st.screenMode === 'no_signal') {
      ctx.fillStyle = '#090d12';
      ctx.fillRect(0, 0, W, H);
      var ox = Math.round(W / 2 - 240 + Math.sin(timeSec * 0.9) * 72);
      var oy = Math.round(H / 2 - 96 + Math.cos(timeSec * 0.7) * 48);
      ctx.fillStyle = '#0d2657';
      ctx.fillRect(ox, oy, 480, 192);
      ctx.strokeStyle = '#68b2ff';
      ctx.lineWidth = 4;
      ctx.strokeRect(ox, oy, 480, 192);
      var cols = ['#e63939', '#38c94b', '#3380ff', '#f2cf3d'];
      for (var b = 0; b < 4; b++) {
        ctx.fillStyle = cols[b];
        ctx.fillRect(ox + 22 + b * 109, oy + 20, 109, 14);
      }
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 32px Tahoma, sans-serif';
      ctx.fillText(pick('NO SIGNAL', 'НЕТ СИГНАЛА'), ox + 240, oy + 96);
      ctx.fillStyle = '#bad7ff';
      ctx.font = '20px Tahoma, sans-serif';
      ctx.fillText(pick('Turn on the PC tower on the right', 'Включите системный блок ПК справа'), ox + 240, oy + 142);
      ctx.textAlign = 'left';
      return;
    }

    if (st.screenMode === 'booting') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);
      var bx = 282, by = 222;
      ctx.fillStyle = '#f25022'; ctx.fillRect(bx, by, 38, 38);
      ctx.fillStyle = '#7fba00'; ctx.fillRect(bx + 44, by, 38, 38);
      ctx.fillStyle = '#00a4ef'; ctx.fillRect(bx, by + 44, 38, 38);
      ctx.fillStyle = '#ffb900'; ctx.fillRect(bx + 44, by + 44, 38, 38);

      ctx.fillStyle = '#b9c8dc';
      ctx.font = '22px Tahoma, sans-serif';
      ctx.fillText('RetroWeb', bx + 108, by + 30);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 62px Tahoma, sans-serif';
      ctx.fillText('Windows', bx + 104, by + 84);
      ctx.fillStyle = '#ff6b2b';
      ctx.font = 'bold 32px Tahoma, sans-serif';
      ctx.fillText('XP', bx + 378, by + 54);

      var tx = 300, ty = 428, tw = 360, th = 32;
      ctx.strokeStyle = '#9aa6b5';
      ctx.lineWidth = 3;
      ctx.strokeRect(tx, ty, tw, th);
      ctx.save();
      ctx.beginPath();
      ctx.rect(tx + 4, ty + 4, tw - 8, th - 8);
      ctx.clip();
      var runX = tx - 75 + ((timeSec * 280) % (tw + 105));
      for (var k = 0; k < 3; k++) {
        ctx.fillStyle = '#2d74eb';
        ctx.fillRect(runX + k * 25, ty + 6, 19, th - 12);
      }
      ctx.restore();
      return;
    }

    // Desktop mode
    drawBlissWallpaper();
    drawDesktopShortcuts(st);

    var order = getWindowDrawOrder(st);
    for (var wi = 0; wi < order.length; wi++) {
      var id = order[wi];
      if (id === 'ie') drawIePreview(st);
      else if (id === 'winamp') drawWinampPreview(st, timeSec);
      else if (id === 'notepad') drawNotepadPreview(st);
      else if (id === 'minesweeper') drawMinesPreview(st);
    }

    if (st.startMenuOpen) {
      drawStartMenu(st);
    }
    drawTaskbar(st);

    if (st.cursorOnScreen) {
      drawCursor(st.cursorU, st.cursorV);
    }
  }

  function updateTexture(gl, timeSec, hideCanvas) {
    if (hideCanvas) return;
    var st = window.App.XPState.state;
    var nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (nowMs - lastClockCheckMs >= 1000) {
      lastClockCheckMs = nowMs;
      var d = new Date();
      var curMin = d.getMinutes();
      if (curMin !== lastMinute) {
        lastMinute = curMin;
        cachedTimeStr = pad2(d.getHours()) + ':' + pad2(curMin);
        st.dirty = true;
      }
    }
    var modeChanged = (st.screenMode !== lastRenderedMode);
    var isAnimMode = (st.screenMode === 'no_signal' || st.screenMode === 'booting' ||
      (st.screenMode === 'desktop' && st.winampOpen && !st.winampMinimized && st.speakersOn));
    if (!st.dirty && !modeChanged) return;
    if (isAnimMode && !modeChanged && !forceImmediate && (nowMs - lastAnimUploadMs < ANIM_INTERVAL_MS)) {
      return;
    }
    if (isAnimMode) {
      lastAnimUploadMs = nowMs;
    }
    lastRenderedMode = st.screenMode;
    forceImmediate = false;
    st.dirty = false;
    renderCanvas(timeSec);
    if (gl && glTex) {
      gl.bindTexture(gl.TEXTURE_2D, glTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
  }

  function handleHover(u, v) {
    var st = window.App.XPState.state;
    st.cursorU = u;
    st.cursorV = v;
    st.cursorOnScreen = true;
    var px = u * W, py = v * H;

    var hovIcon = null;
    if (st.screenMode === 'desktop') {
      // Only hover desktop icons if not covered by an open window
      var covered = false;
      var order = getWindowDrawOrder(st);
      for (var wi = 0; wi < order.length; wi++) {
        var lay = lastLayout[order[wi]];
        if (lay && ptInRect(px, py, lay.rect)) { covered = true; break; }
      }
      if (!covered && !(lastLayout.startMenu && ptInRect(px, py, lastLayout.startMenu.rect))) {
        for (var i = 0; i < DESKTOP_ICONS.length; i++) {
          if (ptInRect(px, py, DESKTOP_ICONS[i])) {
            hovIcon = DESKTOP_ICONS[i].id;
            break;
          }
        }
      }
    }
    st.hoveredIcon = hovIcon;
    st.shortcutHovered = false;
    forceImmediate = true;
    st.dirty = true;
  }

  function clearHover() {
    var st = window.App.XPState.state;
    if (st.cursorOnScreen || st.shortcutHovered || st.hoveredIcon) {
      st.cursorOnScreen = false;
      st.shortcutHovered = false;
      st.hoveredIcon = null;
      forceImmediate = true;
      st.dirty = true;
    }
  }

  function handleClick(u, v) {
    var XP = window.App.XPState;
    var st = XP.state;
    if (st.screenMode !== 'desktop') return false;

    // Ensure cached layouts match current state before hit-testing
    if (st.ieOpen && !st.ieMinimized) lastLayout.ie = computeIeLayout(st);
    if (st.winampOpen && !st.winampMinimized) lastLayout.winamp = computeMiniWinRect(st.winampPos, 320, 176);
    if (st.notepadOpen && !st.notepadMinimized) lastLayout.notepad = computeMiniWinRect(st.notepadPos, 350, 240);
    if (st.minesOpen && !st.minesMinimized) lastLayout.minesweeper = computeMiniWinRect(st.minesPos, 260, 292);

    var px = u * W;
    var py = v * H;

    // 1. Start Menu (topmost)
    if (st.startMenuOpen && lastLayout.startMenu) {
      var sm = lastLayout.startMenu;
      if (ptInRect(px, py, sm.rect)) {
        if (ptInRect(px, py, sm.shutdown)) {
          XP.toggleStartMenu(false);
          XP.togglePc(false);
          return true;
        }
        for (var si = 0; si < sm.items.length; si++) {
          if (ptInRect(px, py, sm.items[si])) {
            var itemId = sm.items[si].id;
            if (itemId === 'theme') {
              var nextTh = st.xpTheme === 'blue' ? 'olive' : (st.xpTheme === 'olive' ? 'silver' : 'blue');
              XP.setXpTheme(nextTh);
            } else {
              XP.openApp(itemId);
            }
            return true;
          }
        }
        return true;
      }
      if (!ptInRect(px, py, lastLayout.startBtn)) {
        XP.toggleStartMenu(false);
      }
    }

    // 2. Taskbar
    if (py >= DESK_H) {
      if (ptInRect(px, py, lastLayout.startBtn)) {
        XP.toggleStartMenu();
        return true;
      }
      if (ptInRect(px, py, lastLayout.zoomBtn)) {
        if (onZoomRequest) onZoomRequest();
        return true;
      }
      if (ptInRect(px, py, lastLayout.trayVol)) {
        XP.toggleSpeakers();
        return true;
      }
      if (ptInRect(px, py, lastLayout.trayLang)) {
        if (window.App.I18n && window.App.I18n.toggleLang) {
          window.App.I18n.toggleLang();
        }
        if (window.App.Audio && window.App.Audio.playXpClick) {
          window.App.Audio.playXpClick();
        }
        return true;
      }
      for (var ti = 0; ti < lastLayout.taskButtons.length; ti++) {
        if (ptInRect(px, py, lastLayout.taskButtons[ti])) {
          XP.toggleMinimizeApp(lastLayout.taskButtons[ti].id);
          return true;
        }
      }
      return true;
    }

    // 3. Open windows in reverse z-order (front window blocks clicks to icons underneath!)
    var order = getWindowDrawOrder(st);
    for (var wi = order.length - 1; wi >= 0; wi--) {
      var winId = order[wi];
      var lay = lastLayout[winId];
      if (!lay || !ptInRect(px, py, lay.rect)) continue;

      if (winId === 'ie') {
        if (ptInRect(px, py, lay.closeBtn)) { XP.closeApp('ie'); return true; }
        if (ptInRect(px, py, lay.maxBtn)) { XP.toggleMaximizeIe(); return true; }
        if (ptInRect(px, py, lay.minBtn)) { XP.toggleMinimizeApp('ie'); return true; }
        XP.focusApp('ie');
        if (ptInRect(px, py, lay.backBtn)) { XP.ieBack(); return true; }
        if (ptInRect(px, py, lay.fwdBtn)) { XP.ieForward(); return true; }
        if (ptInRect(px, py, lay.homeBtn)) { XP.ieHome(); return true; }
        if (ptInRect(px, py, lay.ctaBtn)) {
          var ieCases = (window.App.CONFIG && window.App.CONFIG.cases) ? window.App.CONFIG.cases : [];
          if (ieCases.length > 0) {
            var curIdx = 0;
            for (var ic = 0; ic < ieCases.length; ic++) {
              if (ieCases[ic].id === st.ieCaseId) { curIdx = ic; break; }
            }
            var nextCase = ieCases[(curIdx + 1) % ieCases.length];
            if (nextCase) XP.ieNavigate(nextCase.id);
          }
          return true;
        }
        return true; // Click consumed by IE window!
      } else {
        if (ptInRect(px, py, lay.closeBtn)) {
          XP.closeApp(winId);
          return true;
        }
        XP.focusApp(winId);
        if (winId === 'winamp' && py > lay.rect.y + 120) {
          if (px < lay.rect.x + 120) XP.toggleSpeakers();
          else if (window.App.Audio.nextTrack) {
            if (!st.speakersOn) XP.toggleSpeakers(true);
            window.App.Audio.nextTrack();
            XP.emit();
          }
        }
        return true; // Click consumed by mini window!
      }
    }

    // 4. Desktop icons (only when not covered by a window)
    for (var di = 0; di < DESKTOP_ICONS.length; di++) {
      if (ptInRect(px, py, DESKTOP_ICONS[di])) {
        XP.openApp(DESKTOP_ICONS[di].id);
        return true;
      }
    }
    if (st.selectedIcon || st.shortcutSelected) {
      st.selectedIcon = null;
      st.shortcutSelected = false;
      forceImmediate = true;
      XP.emit();
    }
    return false;
  }

  if (window.App.I18n && window.App.I18n.onChange) {
    window.App.I18n.onChange(function () {
      forceImmediate = true;
      if (window.App.XPState && window.App.XPState.state) {
        window.App.XPState.state.dirty = true;
      }
    });
  }

  return {
    W: W,
    H: H,
    initTexture: initTexture,
    updateTexture: updateTexture,
    handleHover: handleHover,
    clearHover: clearHover,
    handleClick: handleClick,
    setOnZoomRequest: function (fn) { onZoomRequest = fn; }
  };
})();
