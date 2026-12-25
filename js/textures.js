window.App = window.App || {};

window.App.Textures = (function () {
  function pickText(enStr, ruStr) {
    return (window.App.I18n && window.App.I18n.pick) ? window.App.I18n.pick(enStr, ruStr) : enStr;
  }

  function updateExistingTexture(gl, texObj, canvas, linear, mipmap) {
    if (!texObj) return;
    texObj.canvas = canvas;
    texObj.swCanvas = canvas;
    if (gl && texObj.glTex) {
      gl.bindTexture(gl.TEXTURE_2D, texObj.glTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      if (mipmap && linear) {
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
  }

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function uploadTexture(gl, canvas, repeat, linear, mipmap) {
    var tex = null;
    if (gl) {
      tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
      var magFlt = linear ? gl.LINEAR : gl.NEAREST;
      var minFlt = magFlt;
      if (mipmap && linear) {
        minFlt = gl.LINEAR_MIPMAP_LINEAR;
        gl.generateMipmap(gl.TEXTURE_2D);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minFlt);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, magFlt);
      var wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      gl.bindTexture(gl.TEXTURE_2D, null);
    }
    var swCanvas = canvas;
    var swScale = 1;
    if (repeat) {
      swScale = 8;
      swCanvas = makeCanvas(512, 512);
      var sctx = swCanvas.getContext('2d');
      sctx.imageSmoothingEnabled = false;
      for (var ty = 0; ty < 8; ty++) {
        for (var tx = 0; tx < 8; tx++) {
          sctx.drawImage(canvas, tx * 64, ty * 64, 64, 64);
        }
      }
    }
    return { glTex: tex, canvas: canvas, swCanvas: swCanvas, swScale: swScale };
  }

  function hash(x, y) {
    var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  // Authentic Soviet Wall Carpet (upscaled 512x512 with richer ornament & fringe shadow)
  function drawSovietCarpet(w, h) {
    var c = makeCanvas(w, h);
    var ctx = c.getContext('2d');
    var sc = w / 256;

    // Deep burgundy base
    ctx.fillStyle = '#6b141a';
    ctx.fillRect(0, 0, w, h);

    // Subtle wool weave grain & horizontal loom weft
    for (var y = 0; y < h; y += 2) {
      if (y % 4 === 0) {
        ctx.fillStyle = 'rgba(28, 6, 8, 0.08)';
        ctx.fillRect(0, y, w, 1);
      }
      for (var x = 0; x < w; x += 2) {
        var r = hash(x, y);
        if (r > 0.68) {
          ctx.fillStyle = 'rgba(255, 210, 140, 0.055)';
          ctx.fillRect(x, y, 2, 2);
        } else if (r < 0.24) {
          ctx.fillStyle = 'rgba(20, 4, 6, 0.095)';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }

    // Outer decorative frame borders
    function rectFrame(inset, thick, color) {
      var ins = Math.round(inset * sc);
      var th = Math.max(1, Math.round(thick * sc));
      ctx.fillStyle = color;
      ctx.fillRect(ins, ins, w - ins * 2, th);
      ctx.fillRect(ins, h - ins - th, w - ins * 2, th);
      ctx.fillRect(ins, ins, th, h - ins * 2);
      ctx.fillRect(w - ins - th, ins, th, h - ins * 2);
    }

    rectFrame(4, 4, '#211014');
    rectFrame(8, 12, '#c88c32');
    rectFrame(11, 6, '#1f442b');
    rectFrame(20, 4, '#edd8b4');
    rectFrame(24, 14, '#1b2640');
    rectFrame(38, 4, '#d99e3b');
    rectFrame(42, 4, '#6b141a');
    rectFrame(46, 3, '#edd8b4');
    rectFrame(50, 1.5, '#2b1316');

    // Fine zigzag gold tooth trim along green outer border
    ctx.fillStyle = '#f0cc78';
    var stepZ = Math.round(6 * sc);
    for (var zi = Math.round(12 * sc); zi < w - Math.round(14 * sc); zi += stepZ) {
      ctx.fillRect(zi, Math.round(13 * sc), Math.round(3 * sc), Math.round(2 * sc));
      ctx.fillRect(zi, h - Math.round(15 * sc), Math.round(3 * sc), Math.round(2 * sc));
    }
    for (var zj = Math.round(12 * sc); zj < h - Math.round(14 * sc); zj += stepZ) {
      ctx.fillRect(Math.round(13 * sc), zj, Math.round(2 * sc), Math.round(3 * sc));
      ctx.fillRect(w - Math.round(15 * sc), zj, Math.round(2 * sc), Math.round(3 * sc));
    }

    // Stepped geometric border medallions inside navy frame
    var bStep = Math.round(14 * sc);
    var bStart = Math.round(26 * sc);
    for (var i = bStart; i < w - bStart; i += bStep) {
      var bx = i;
      ctx.fillStyle = '#e8c474';
      ctx.fillRect(bx, Math.round(27 * sc), Math.round(8 * sc), Math.round(8 * sc));
      ctx.fillRect(bx, h - Math.round(35 * sc), Math.round(8 * sc), Math.round(8 * sc));
      ctx.fillStyle = '#8c1d23';
      ctx.fillRect(bx + Math.round(2 * sc), Math.round(29 * sc), Math.round(4 * sc), Math.round(4 * sc));
      ctx.fillRect(bx + Math.round(2 * sc), h - Math.round(33 * sc), Math.round(4 * sc), Math.round(4 * sc));
      ctx.fillStyle = '#edd8b4';
      ctx.fillRect(bx + Math.round(3 * sc), Math.round(30 * sc), Math.round(2 * sc), Math.round(2 * sc));
      ctx.fillRect(bx + Math.round(3 * sc), h - Math.round(32 * sc), Math.round(2 * sc), Math.round(2 * sc));
    }
    for (var j = bStart; j < h - bStart; j += bStep) {
      var by = j;
      ctx.fillStyle = '#e8c474';
      ctx.fillRect(Math.round(27 * sc), by, Math.round(8 * sc), Math.round(8 * sc));
      ctx.fillRect(w - Math.round(35 * sc), by, Math.round(8 * sc), Math.round(8 * sc));
      ctx.fillStyle = '#8c1d23';
      ctx.fillRect(Math.round(29 * sc), by + Math.round(2 * sc), Math.round(4 * sc), Math.round(4 * sc));
      ctx.fillRect(w - Math.round(33 * sc), by + Math.round(2 * sc), Math.round(4 * sc), Math.round(4 * sc));
      ctx.fillStyle = '#edd8b4';
      ctx.fillRect(Math.round(30 * sc), by + Math.round(3 * sc), Math.round(2 * sc), Math.round(2 * sc));
      ctx.fillRect(w - Math.round(32 * sc), by + Math.round(3 * sc), Math.round(2 * sc), Math.round(2 * sc));
    }

    // Center diamond medallion (classic Soviet Turkmen/Moldavian carpet)
    var cx = w / 2;
    var cy = h / 2;
    function drawDiamond(rx, ry, col) {
      var rxs = Math.round(rx * sc), rys = Math.round(ry * sc);
      ctx.fillStyle = col;
      for (var dy = -rys; dy <= rys; dy += 2) {
        var span = Math.floor(rxs * (1 - Math.abs(dy) / rys));
        if (span > 0) ctx.fillRect(cx - span, cy + dy, span * 2, 2);
      }
    }

    drawDiamond(76, 60, '#131b2e');
    drawDiamond(74, 58, '#1b2640');
    drawDiamond(68, 52, '#e2b254');
    drawDiamond(62, 46, '#7a191f');
    drawDiamond(48, 36, '#d9a446');
    drawDiamond(45, 33, '#edd8b4');
    drawDiamond(38, 28, '#1f442b');
    drawDiamond(24, 18, '#c9432d');
    drawDiamond(13, 10, '#f2cf7c');
    drawDiamond(6, 5, '#7a191f');

    // Stepped rosette cross petals inside center medallion
    ctx.fillStyle = '#f5dea2';
    var pLen = Math.round(18 * sc), pW = Math.round(4 * sc);
    ctx.fillRect(cx - pLen, cy - Math.round(pW / 2), pLen * 2, pW);
    ctx.fillRect(cx - Math.round(pW / 2), cy - Math.round(14 * sc), pW, Math.round(28 * sc));
    ctx.fillStyle = '#1b2640';
    ctx.fillRect(cx - Math.round(3 * sc), cy - Math.round(3 * sc), Math.round(6 * sc), Math.round(6 * sc));

    // Four corner medallions inside inner crimson field
    var corners = [
      [74 * sc, 72 * sc],
      [w - 74 * sc, 72 * sc],
      [74 * sc, h - 72 * sc],
      [w - 74 * sc, h - 72 * sc]
    ];
    for (var k = 0; k < corners.length; k++) {
      var kx = Math.round(corners[k][0]), ky = Math.round(corners[k][1]);
      ctx.fillStyle = '#1b2640';
      ctx.fillRect(kx - Math.round(16 * sc), ky - Math.round(12 * sc), Math.round(32 * sc), Math.round(24 * sc));
      ctx.fillStyle = '#e5b75a';
      ctx.fillRect(kx - Math.round(14 * sc), ky - Math.round(10 * sc), Math.round(28 * sc), Math.round(20 * sc));
      ctx.fillStyle = '#1e422a';
      ctx.fillRect(kx - Math.round(10 * sc), ky - Math.round(7 * sc), Math.round(20 * sc), Math.round(14 * sc));
      ctx.fillStyle = '#eed9b6';
      ctx.fillRect(kx - Math.round(5 * sc), ky - Math.round(4 * sc), Math.round(10 * sc), Math.round(8 * sc));
      ctx.fillStyle = '#871a20';
      ctx.fillRect(kx - Math.round(2 * sc), ky - Math.round(2 * sc), Math.round(4 * sc), Math.round(4 * sc));
    }

    // Floral pixel twigs & ornate rosettes around center medallion
    var dots = [
      [cx, 56 * sc], [cx, h - 56 * sc], [56 * sc, cy], [w - 56 * sc, cy],
      [cx - 32 * sc, 62 * sc], [cx + 32 * sc, 62 * sc], [cx - 32 * sc, h - 62 * sc], [cx + 32 * sc, h - 62 * sc],
      [62 * sc, cy - 26 * sc], [62 * sc, cy + 26 * sc], [w - 62 * sc, cy - 26 * sc], [w - 62 * sc, cy + 26 * sc]
    ];
    for (var d = 0; d < dots.length; d++) {
      var dx = Math.round(dots[d][0]), dy = Math.round(dots[d][1]);
      ctx.fillStyle = '#e9c87a';
      ctx.fillRect(dx - Math.round(4 * sc), dy - Math.round(4 * sc), Math.round(8 * sc), Math.round(8 * sc));
      ctx.fillStyle = '#255233';
      ctx.fillRect(dx - Math.round(2 * sc), dy - Math.round(2 * sc), Math.round(4 * sc), Math.round(4 * sc));
      ctx.fillStyle = '#f5dfb0';
      ctx.fillRect(dx - Math.round(1 * sc), dy - Math.round(1 * sc), Math.round(2 * sc), Math.round(2 * sc));
    }

    // Soft cast shadow under carpet hem & tassel fringe along bottom edge
    var fringeH = Math.round(5 * sc);
    var shGrad = ctx.createLinearGradient(0, h - fringeH - Math.round(6 * sc), 0, h - fringeH);
    shGrad.addColorStop(0, 'rgba(18, 4, 6, 0.0)');
    shGrad.addColorStop(1, 'rgba(16, 4, 6, 0.55)');
    ctx.fillStyle = shGrad;
    ctx.fillRect(0, h - fringeH - Math.round(6 * sc), w, Math.round(6 * sc));
    ctx.fillStyle = '#1b0b0e';
    ctx.fillRect(0, h - fringeH, w, fringeH);
    for (var fx = 2; fx < w - 2; fx += Math.round(4 * sc)) {
      var fLen = fringeH - (hash(fx, 19) > 0.6 ? 1 : 0);
      ctx.fillStyle = hash(fx, 7) > 0.5 ? '#ead9b8' : '#d6c19b';
      ctx.fillRect(fx, h - fringeH, Math.max(2, Math.round(2 * sc)), fLen);
      ctx.fillStyle = 'rgba(24, 10, 8, 0.35)';
      ctx.fillRect(fx + Math.max(2, Math.round(2 * sc)), h - fringeH, 1, fLen);
    }
    return c;
  }

  function drawSideCarpet() {
    var c = makeCanvas(128, 128);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#5e1a1f';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#d9a143';
    ctx.lineWidth = 6;
    ctx.strokeRect(7, 7, 114, 114);
    ctx.strokeStyle = '#1d442c';
    ctx.lineWidth = 4;
    ctx.strokeRect(15, 15, 98, 98);
    // Repeated diamond tiles
    for (var y = 32; y <= 96; y += 32) {
      for (var x = 32; x <= 96; x += 32) {
        ctx.fillStyle = '#e7cf9e';
        ctx.fillRect(x - 10, y - 10, 20, 20);
        ctx.fillStyle = '#1e2c48';
        ctx.fillRect(x - 6, y - 6, 12, 12);
        ctx.fillStyle = '#c94c2e';
        ctx.fillRect(x - 3, y - 3, 6, 6);
      }
    }
    return c;
  }

  // Vintage Soviet ochre/warm-olive striped damask wallpaper (upscaled 256x256 REPEAT with subtle sheet seams)
  function drawWallpaper() {
    var c = makeCanvas(256, 256);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#8b775b';
    ctx.fillRect(0, 0, 256, 256);

    // Vertical faded retro satin stripes
    for (var x = 0; x < 256; x += 32) {
      ctx.fillStyle = '#7e6a4f';
      ctx.fillRect(x, 0, 14, 256);
      ctx.fillStyle = '#978366';
      ctx.fillRect(x + 14, 0, 4, 256);
      ctx.fillStyle = 'rgba(230, 210, 172, 0.08)';
      ctx.fillRect(x + 18, 0, 2, 256);
    }

    // Ornate Soviet damask medallions & delicate scroll stems
    for (var y = 0; y < 256; y += 64) {
      for (var x2 = 0; x2 < 256; x2 += 64) {
        var ox = (x2 + ((y / 64) % 2 ? 32 : 0)) % 256;
        var mx = ox + 16;
        var my = y + 32;

        // Outer floral damask diamond
        ctx.fillStyle = 'rgba(226, 204, 158, 0.20)';
        ctx.fillRect((mx - 5) % 256, my - 16, 10, 32);
        ctx.fillRect((mx - 12) % 256, my - 7, 24, 14);
        ctx.fillRect((mx - 8) % 256, my - 11, 16, 22);

        // Corner fleur-de-lis accent curls
        ctx.fillStyle = 'rgba(218, 194, 146, 0.16)';
        ctx.fillRect((mx - 15) % 256, my - 14, 4, 4);
        ctx.fillRect((mx + 11) % 256, my - 14, 4, 4);
        ctx.fillRect((mx - 15) % 256, my + 10, 4, 4);
        ctx.fillRect((mx + 11) % 256, my + 10, 4, 4);

        // Inner warm-ochre shadow core
        ctx.fillStyle = 'rgba(92, 65, 42, 0.24)';
        ctx.fillRect((mx - 4) % 256, my - 6, 8, 12);
        ctx.fillRect((mx - 6) % 256, my - 3, 12, 6);
        ctx.fillStyle = 'rgba(240, 222, 180, 0.22)';
        ctx.fillRect((mx - 2) % 256, my - 2, 4, 4);
      }
    }

    // Subtle paper grain
    for (var ny = 0; ny < 256; ny += 2) {
      for (var nx = 0; nx < 256; nx += 2) {
        var r = hash(nx, ny);
        if (r > 0.74) {
          ctx.fillStyle = 'rgba(255, 240, 210, 0.045)';
          ctx.fillRect(nx, ny, 2, 2);
        } else if (r < 0.18) {
          ctx.fillStyle = 'rgba(54, 38, 22, 0.045)';
          ctx.fillRect(nx, ny, 2, 2);
        }
      }
    }

    // Barely perceptible vertical wallpaper roll seam
    ctx.fillStyle = 'rgba(42, 30, 18, 0.18)';
    ctx.fillRect(0, 0, 1, 256);
    ctx.fillStyle = 'rgba(240, 224, 190, 0.10)';
    ctx.fillRect(1, 0, 1, 256);
    ctx.fillStyle = 'rgba(42, 30, 18, 0.11)';
    ctx.fillRect(128, 0, 1, 256);
    ctx.fillStyle = 'rgba(240, 224, 190, 0.07)';
    ctx.fillRect(129, 0, 1, 256);
    return c;
  }

  // Herringbone Soviet oak parquet (128x128 REPEAT)
  function drawParquet() {
    var c = makeCanvas(128, 128);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#5e3c22';
    ctx.fillRect(0, 0, 128, 128);
    var tones = ['#6a4326', '#59361d', '#744b2b', '#623d21'];
    for (var y = 0; y < 128; y += 16) {
      for (var x = 0; x < 128; x += 32) {
        var idx = ((x / 32) + (y / 16)) % tones.length;
        ctx.fillStyle = tones[idx];
        ctx.fillRect(x + 1, y + 1, 30, 14);
        ctx.fillStyle = 'rgba(30, 15, 6, 0.45)';
        ctx.fillRect(x, y, 32, 1);
        ctx.fillRect(x, y, 1, 16);
      }
    }
    return c;
  }

  function drawCeiling() {
    var c = makeCanvas(64, 64);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#aba193';
    ctx.fillRect(0, 0, 64, 64);
    for (var y = 0; y < 64; y += 2) {
      for (var x = 0; x < 64; x += 2) {
        if (hash(x, y) > 0.7) {
          ctx.fillStyle = 'rgba(0,0,0,0.06)';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    return c;
  }

  // Lacquered dark-amber Soviet furniture wood (upscaled 256x256 with living veneer grain & lacquer contrast)
  function drawWoodDark() {
    var c = makeCanvas(256, 256);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#572f19';
    ctx.fillRect(0, 0, 256, 256);

    // Organic horizontal/wavy walnut veneer grain bands
    for (var y = 0; y < 256; y += 2) {
      for (var x = 0; x < 256; x += 4) {
        var warp = Math.sin(x * 0.049 + Math.sin(y * 0.07) * 1.4) * 5.0;
        var g = Math.sin((y + warp) * 0.21) * 0.5 + 0.5;
        var g2 = Math.sin((y * 0.55 - warp * 0.7)) * 0.5 + 0.5;
        var mix = g * 0.65 + g2 * 0.35;
        if (mix > 0.62) {
          ctx.fillStyle = 'rgba(146, 84, 38, 0.36)';
          ctx.fillRect(x, y, 4, 2);
        } else if (mix < 0.34) {
          ctx.fillStyle = 'rgba(30, 12, 5, 0.38)';
          ctx.fillRect(x, y, 4, 2);
        }
      }
    }

    // Fine dark wood pores & glossy amber lacquer highlights
    for (var i = 0; i < 120; i++) {
      var rx = Math.floor(hash(i, 3) * 236);
      var ry = Math.floor(hash(i, 9) * 252);
      var rw = 16 + Math.floor(hash(i, 17) * 34);
      ctx.fillStyle = (i % 3 === 0) ? 'rgba(204, 128, 62, 0.18)' : 'rgba(24, 10, 4, 0.22)';
      ctx.fillRect(rx, ry, rw, 2);
      if (rx + rw > 256) ctx.fillRect(0, ry, rx + rw - 256, 2);
    }

    // Subtle vertical lacquer polish sheen bands
    var sheen = ctx.createLinearGradient(0, 0, 0, 256);
    sheen.addColorStop(0.0, 'rgba(255, 198, 120, 0.05)');
    sheen.addColorStop(0.35, 'rgba(255, 198, 120, 0.12)');
    sheen.addColorStop(0.65, 'rgba(18, 6, 2, 0.08)');
    sheen.addColorStop(1.0, 'rgba(255, 198, 120, 0.05)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 256, 256);
    return c;
  }

  // Warm 2000s computer beige plastic (128x128)
  function drawBeigePlastic() {
    var c = makeCanvas(128, 128);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#cfc3a7';
    ctx.fillRect(0, 0, 128, 128);
    for (var y = 0; y < 128; y += 2) {
      for (var x = 0; x < 128; x += 2) {
        var n = hash(x, y);
        if (n > 0.76) {
          ctx.fillStyle = 'rgba(255, 250, 232, 0.12)';
          ctx.fillRect(x, y, 2, 2);
        } else if (n < 0.22) {
          ctx.fillStyle = 'rgba(92, 80, 58, 0.10)';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    ctx.strokeStyle = 'rgba(95, 84, 62, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, 124, 124);
    return c;
  }

  // PC Tower Front Bezel (128x256)
  function drawPcFront() {
    var c = makeCanvas(128, 256);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#cfc2a4';
    ctx.fillRect(0, 0, 128, 256);

    // Outer frame bevel
    ctx.strokeStyle = '#9b8d72';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 120, 248);

    // Upper 5.25" CD-ROM drive bay
    ctx.fillStyle = '#bfb192';
    ctx.fillRect(14, 18, 100, 34);
    ctx.strokeStyle = '#7c6f58';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 18, 100, 34);
    ctx.fillStyle = '#474239';
    ctx.fillRect(22, 27, 84, 8); // Tray seam
    ctx.fillStyle = '#e7ddc2';
    ctx.fillRect(24, 38, 28, 4); // "52X MAX" stripe

    // Second 5.25" blank bay
    ctx.fillStyle = '#c5b799';
    ctx.fillRect(14, 58, 100, 30);
    ctx.strokeRect(14, 58, 100, 30);

    // 3.5" Floppy drive bay
    ctx.fillStyle = '#bab094';
    ctx.fillRect(26, 98, 76, 24);
    ctx.strokeRect(26, 98, 76, 24);
    ctx.fillStyle = '#332f28';
    ctx.fillRect(34, 108, 60, 5); // Floppy slot
    ctx.fillRect(78, 115, 12, 4); // Eject nib

    // Center curved accent panel around power button area
    ctx.fillStyle = '#b4a88f';
    ctx.fillRect(24, 134, 80, 44);
    ctx.strokeStyle = '#82765f';
    ctx.strokeRect(24, 134, 80, 44);

    // Tiny retro "XP Ready" blue/orange sticker
    ctx.fillStyle = '#205bc7';
    ctx.fillRect(18, 188, 22, 16);
    ctx.fillStyle = '#f2b830';
    ctx.fillRect(20, 190, 8, 6);

    // Lower cooling intake vents
    for (var y = 212; y < 244; y += 6) {
      ctx.fillStyle = '#5c5243';
      ctx.fillRect(18, y, 92, 3);
    }
    return c;
  }

  // Retro Beige PS/2 Keyboard Top (upscaled 512x256 with key bevels, legends & crisp LEDs)
  function drawKeyboardTop() {
    var c = makeCanvas(512, 256);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#cfc2a6';
    ctx.fillRect(0, 0, 512, 256);

    // Subtle chassis plastic shading
    ctx.strokeStyle = '#9e9176';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 252);

    // Keybed recessed dark wells
    ctx.fillStyle = '#6c624f';
    ctx.fillRect(20, 32, 336, 196);
    ctx.fillRect(368, 32, 124, 196);

    function drawKey(x, y, kw, kh, isMod, label) {
      // Base bevel shadow
      ctx.fillStyle = isMod ? '#978b72' : '#afa388';
      ctx.fillRect(x, y, kw, kh);
      // Raised sculpted keycap top face
      ctx.fillStyle = isMod ? '#c5b89a' : '#e8dec6';
      ctx.fillRect(x + 2, y + 1, kw - 4, kh - 4);
      // Crisp top/left highlight
      ctx.fillStyle = isMod ? '#dbd0b6' : '#f5eedc';
      ctx.fillRect(x + 2, y + 1, kw - 4, 2);
      ctx.fillRect(x + 2, y + 1, 2, kh - 4);
      // Keycap legend
      if (label) {
        ctx.fillStyle = '#4a4336';
        ctx.font = 'bold 9px monospace';
        ctx.fillText(label, x + 4, y + 12);
      }
    }

    // Function keys row (Esc + F1..F11)
    var fLabels = ['ESC', 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11'];
    for (var i = 0; i < 12; i++) {
      drawKey(Math.round(25 + i * 27), 38, 23, 22, i === 0, fLabels[i]);
    }

    // Main alphanumeric rows with legends
    var rowChars = [
      ['~', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', 'BK'],
      ['TB', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']'],
      ['CP', 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', "'", 'EN'],
      ['SH', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', 'SH']
    ];
    for (var row = 0; row < 4; row++) {
      var chars = rowChars[row];
      var cols = chars.length;
      var stepX = row === 3 ? 29.8 : 25.2;
      var keyW = row === 3 ? 26 : 21;
      for (var col = 0; col < cols; col++) {
        var isM = (col === 0 || col === cols - 1);
        drawKey(Math.round(25 + col * stepX), 72 + row * 30, keyW, 25, isM, chars[col]);
      }
    }

    // Spacebar row
    drawKey(25, 194, 56, 25, true, 'CTRL');
    drawKey(88, 194, 174, 25, false, '');
    drawKey(268, 194, 80, 25, true, 'ALT');

    // Arrow & Numpad keys
    var numChars = [
      ['NL', '/', '*', '-'],
      ['7', '8', '9', '+'],
      ['4', '5', '6', 'E'],
      ['1', '2', '3', '0']
    ];
    for (var r2 = 0; r2 < 4; r2++) {
      for (var c2 = 0; c2 < 4; c2++) {
        drawKey(376 + c2 * 28, 72 + r2 * 30, 23, 25, r2 === 0 || c2 === 3, numChars[r2][c2]);
      }
    }
    // Bottom arrow cluster strip in numpad well
    drawKey(376, 194, 48, 25, true, '0');
    drawKey(430, 194, 54, 25, true, 'ENT');

    // Indicator LEDs panel top-right (Num / Caps / Scroll)
    ctx.fillStyle = '#534c3e';
    ctx.fillRect(392, 38, 86, 22);
    // Num Lock lit green with glow dot
    ctx.fillStyle = '#55f068';
    ctx.fillRect(402, 44, 11, 8);
    ctx.fillStyle = '#b4ffb8';
    ctx.fillRect(405, 46, 5, 4);
    // Caps & Scroll unlit dark
    ctx.fillStyle = '#312e27';
    ctx.fillRect(426, 44, 11, 8);
    ctx.fillRect(450, 44, 11, 8);

    return c;
  }

  // Vintage Soviet Clock Face "МАЯК" (64x64)
  function drawClockFace() {
    var c = makeCanvas(64, 64);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#5c3318';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#f2e6ca';
    ctx.beginPath();
    ctx.arc(32, 32, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c4983a';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Hour tick marks
    ctx.fillStyle = '#241810';
    for (var i = 0; i < 12; i++) {
      var a = (i / 12) * Math.PI * 2;
      var x = 32 + Math.cos(a) * 20;
      var y = 32 + Math.sin(a) * 20;
      ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
    }
    return c;
  }

  // Grandma's White Lace Doily (64x64)
  function drawDoily() {
    var c = makeCanvas(64, 64);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#ede6d5';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#c2b69f';
    for (var y = 0; y < 64; y += 6) {
      for (var x = 0; x < 64; x += 6) {
        if ((x + y) % 12 === 0) ctx.fillRect(x + 1, y + 1, 3, 3);
      }
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, 58, 58);
    return c;
  }

  // Soviet 9-story Panelka Apartment Facade (upscaled 256x512 with lit window gradients, curtain silhouettes & snow ledges)
  function drawPanelkaFacade() {
    var c = makeCanvas(256, 512);
    var ctx = c.getContext('2d');
    // Cold winter concrete slab gray-blue
    ctx.fillStyle = '#535b6b';
    ctx.fillRect(0, 0, 256, 512);

    // Concrete panel block grid seams & weather texture
    for (var row = 0; row < 8; row++) {
      var y = row * 64;
      for (var col = 0; col < 4; col++) {
        var x = col * 64;
        var v = hash(col * 17, row * 31);
        ctx.fillStyle = v > 0.5 ? '#596274' : '#4c5464';
        ctx.fillRect(x + 2, y + 2, 60, 60);

        // Subtle concrete weathering speckles & rain streaks
        ctx.fillStyle = 'rgba(34, 40, 52, 0.22)';
        ctx.fillRect(x + 6, y + 48, 52, 6);
        // Dark mortar joint seams
        ctx.fillStyle = '#343b48';
        ctx.fillRect(x, y, 64, 3);
        ctx.fillRect(x, y, 3, 64);

        // Apartment window inside panel
        var wx = x + 12, wy = y + 14, ww = 40, wh = 32;
        var litRoll = hash(col * 53 + 7, row * 29 + 11);
        if (litRoll > 0.56) {
          // Warm cozy amber/yellow vertical room light gradient
          var wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          if (litRoll > 0.80) {
            wg.addColorStop(0, '#ffe494');
            wg.addColorStop(0.55, '#ffc458');
            wg.addColorStop(1, '#cf7d2b');
          } else {
            wg.addColorStop(0, '#f5ba64');
            wg.addColorStop(0.6, '#db8c3a');
            wg.addColorStop(1, '#9c541f');
          }
          ctx.fillStyle = wg;
          ctx.fillRect(wx, wy, ww, wh);
          // Warm interior curtain silhouettes draped at left & right edges
          ctx.fillStyle = 'rgba(104, 44, 16, 0.44)';
          ctx.beginPath();
          ctx.moveTo(wx, wy); ctx.lineTo(wx + 11, wy);
          ctx.lineTo(wx + 6, wy + wh); ctx.lineTo(wx, wy + wh);
          ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(wx + ww, wy); ctx.lineTo(wx + ww - 11, wy);
          ctx.lineTo(wx + ww - 6, wy + wh); ctx.lineTo(wx + ww, wy + wh);
          ctx.closePath(); ctx.fill();
          // Tiny cozy silhouette (houseplant or table lamp on sill)
          if (litRoll > 0.72) {
            ctx.fillStyle = 'rgba(72, 32, 14, 0.48)';
            ctx.fillRect(wx + 17, wy + wh - 8, 6, 8);
            ctx.fillRect(wx + 15, wy + wh - 11, 10, 4);
          }
        } else if (litRoll > 0.44) {
          // Cool CRT / TV cyan-blue lit room gradient
          var tg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          tg.addColorStop(0, '#9bd2f8');
          tg.addColorStop(1, '#4b7eb0');
          ctx.fillStyle = tg;
          ctx.fillRect(wx, wy, ww, wh);
          ctx.fillStyle = 'rgba(22, 42, 70, 0.38)';
          ctx.fillRect(wx, wy, 7, wh);
          ctx.fillRect(wx + ww - 7, wy, 7, wh);
        } else {
          // Unlit dark evening window reflecting winter twilight
          var dg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          dg.addColorStop(0, '#2a354a');
          dg.addColorStop(1, '#1a2130');
          ctx.fillStyle = dg;
          ctx.fillRect(wx, wy, ww, wh);
          ctx.fillStyle = 'rgba(130, 162, 204, 0.16)';
          ctx.fillRect(wx + 3, wy + 3, 14, 10);
        }

        // Soviet window frame, center mullion & форточка bar
        ctx.strokeStyle = '#313845';
        ctx.lineWidth = 3;
        ctx.strokeRect(wx, wy, ww, wh);
        ctx.fillStyle = '#3b4352';
        ctx.fillRect(wx + 19, wy, 3, wh);
        ctx.fillRect(wx, wy + 12, ww, 3);
        // Fluffy snow accumulation on window sill cornice
        ctx.fillStyle = '#c8daee';
        ctx.fillRect(wx - 2, wy + wh, ww + 4, 4);
        ctx.fillStyle = '#edf5ff';
        ctx.fillRect(wx - 1, wy + wh - 1, ww + 2, 3);

        // Occasional balcony concrete guard rail on columns 1 & 2
        if ((col === 1 || col === 2) && row < 7) {
          ctx.fillStyle = '#687285';
          ctx.fillRect(x + 6, y + 36, 52, 24);
          ctx.fillStyle = '#404857';
          ctx.fillRect(x + 6, y + 36, 52, 4);
          ctx.fillStyle = '#535c6d';
          ctx.fillRect(x + 10, y + 43, 44, 13);
          // Snow cap on balcony railing
          ctx.fillStyle = '#e8f2fc';
          ctx.fillRect(x + 5, y + 32, 54, 4);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + 7, y + 31, 50, 2);
        }
      }
    }
    return c;
  }

  // Winter Courtyard Snow Ground (128x128 REPEAT)
  function drawSnowGround() {
    var c = makeCanvas(128, 128);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#b9cbe0';
    ctx.fillRect(0, 0, 128, 128);
    for (var y = 0; y < 128; y += 4) {
      for (var x = 0; x < 128; x += 4) {
        var r = hash(x, y);
        if (r > 0.68) {
          ctx.fillStyle = '#d3e2f2';
          ctx.fillRect(x, y, 4, 4);
        } else if (r < 0.25) {
          ctx.fillStyle = '#9db1c9';
          ctx.fillRect(x, y, 4, 4);
        }
      }
    }
    // Subtle trodden winter path stripe
    ctx.fillStyle = 'rgba(92, 108, 130, 0.22)';
    ctx.fillRect(46, 0, 26, 128);
    return c;
  }

  // Frosty Winter Twilight Sky Backdrop (128x256)
  function drawWinterSky() {
    var c = makeCanvas(128, 256);
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#0c1329');
    g.addColorStop(0.45, '#19274a');
    g.addColorStop(0.80, '#2d3f68');
    g.addColorStop(1.0, '#445375');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 256);

    // Stars
    ctx.fillStyle = '#eef4ff';
    for (var i = 0; i < 36; i++) {
      var sx = Math.floor(hash(i, 5) * 124);
      var sy = Math.floor(hash(i, 19) * 140);
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    // Pale winter moon with soft halo
    ctx.fillStyle = 'rgba(210, 228, 255, 0.14)';
    ctx.beginPath(); ctx.arc(92, 54, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f6efd6';
    ctx.beginPath(); ctx.arc(92, 54, 10, 0, Math.PI * 2); ctx.fill();

    // Distant frosty city skyline silhouette near horizon
    ctx.fillStyle = '#202b47';
    var hts = [34, 48, 28, 56, 40, 32, 50, 38];
    for (var b = 0; b < 8; b++) {
      ctx.fillRect(b * 16, 224 - hts[b], 15, hts[b] + 32);
    }
    return c;
  }

  // Birch Bark (128x128 REPEAT) — crisp white/cream bark with dark horizontal lenticels
  function drawBirchBark() {
    var c = makeCanvas(128, 128);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#dde2e8';
    ctx.fillRect(0, 0, 128, 128);
    // Subtle vertical shading bands
    for (var x = 0; x < 128; x += 4) {
      var v = hash(x, 3);
      ctx.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(130,142,158,0.14)';
      ctx.fillRect(x, 0, 4, 128);
    }
    // Horizontal dark birch lenticels & diamond knots
    for (var i = 0; i < 64; i++) {
      var lx = Math.floor(hash(i, 11) * 114);
      var ly = Math.floor(hash(i, 23) * 124);
      var lw = 8 + Math.floor(hash(i, 37) * 24);
      var lh = 1 + (hash(i, 41) > 0.65 ? 1 : 0);
      ctx.fillStyle = hash(i, 53) > 0.3 ? '#2c3138' : '#4a525e';
      ctx.fillRect(lx, ly, lw, lh);
      if (lx + lw > 128) ctx.fillRect(0, ly, lx + lw - 128, lh);
    }
    // Larger dark bark patches
    for (var k = 0; k < 10; k++) {
      var kx = Math.floor(hash(k, 71) * 110);
      var ky = Math.floor(hash(k, 83) * 118);
      ctx.fillStyle = '#252930';
      ctx.fillRect(kx, ky, 10 + Math.floor(hash(k, 97) * 12), 4);
    }
    return c;
  }

  // Rough Deciduous / Winter Tree Bark (128x128 REPEAT)
  function drawTreeBark() {
    var c = makeCanvas(128, 128);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#4a3d35';
    ctx.fillRect(0, 0, 128, 128);
    for (var x = 0; x < 128; x += 4) {
      for (var y = 0; y < 128; y += 8) {
        var r = hash(x, y);
        if (r > 0.62) {
          ctx.fillStyle = '#625247';
          ctx.fillRect(x, y, 3, 8);
        } else if (r < 0.28) {
          ctx.fillStyle = '#332923';
          ctx.fillRect(x, y, 3, 8);
        }
      }
    }
    // Vertical bark fissures
    for (var f = 0; f < 22; f++) {
      var fx = Math.floor(hash(f, 13) * 124);
      var fy = Math.floor(hash(f, 29) * 100);
      var fh = 16 + Math.floor(hash(f, 43) * 28);
      ctx.fillStyle = '#241c18';
      ctx.fillRect(fx, fy, 2, fh);
    }
    // Light frost dusting on ridges
    ctx.fillStyle = 'rgba(210, 224, 240, 0.20)';
    for (var s = 0; s < 26; s++) {
      ctx.fillRect(Math.floor(hash(s, 61) * 122), Math.floor(hash(s, 79) * 122), 3, 4);
    }
    return c;
  }

  // Snowy Winter Tree Canopy / Frosted Boughs (128x128 REPEAT)
  function drawWinterCanopy() {
    var c = makeCanvas(128, 128);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#cad9ea';
    ctx.fillRect(0, 0, 128, 128);
    for (var y = 0; y < 128; y += 4) {
      for (var x = 0; x < 128; x += 4) {
        var r = hash(x + 17, y + 31);
        if (r > 0.68) {
          ctx.fillStyle = '#eef5ff';
          ctx.fillRect(x, y, 4, 4);
        } else if (r < 0.26) {
          ctx.fillStyle = '#92a7c0';
          ctx.fillRect(x, y, 4, 4);
        } else if (r < 0.34) {
          ctx.fillStyle = '#6f849c';
          ctx.fillRect(x, y, 4, 4);
        }
      }
    }
    return c;
  }

  function drawNotepadPage() {
    var c = makeCanvas(256, 320);
    var ctx = c.getContext('2d');
    var cfg = window.App.CONFIG || {};
    var tg = cfg.getTelegramHandle ? cfg.getTelegramHandle() : ((cfg.contacts && cfg.contacts[0]) ? cfg.contacts[0].value : '@your_webdev_tg');

    // Warm vintage notebook cream paper
    ctx.fillStyle = '#f5ecd2';
    ctx.fillRect(0, 0, 256, 320);

    // Subtle paper grain
    for (var py = 0; py < 320; py += 4) {
      for (var px = 0; px < 256; px += 4) {
        if (hash(px, py) > 0.78) {
          ctx.fillStyle = 'rgba(130, 108, 72, 0.06)';
          ctx.fillRect(px, py, 4, 4);
        }
      }
    }

    // Blue squared notebook grid (тетрадь в клетку)
    ctx.strokeStyle = 'rgba(85, 130, 195, 0.24)';
    ctx.lineWidth = 1;
    for (var gx = 16; gx < 256; gx += 16) {
      ctx.beginPath(); ctx.moveTo(gx + 0.5, 16); ctx.lineTo(gx + 0.5, 312); ctx.stroke();
    }
    for (var gy = 24; gy < 320; gy += 16) {
      ctx.beginPath(); ctx.moveTo(8, gy + 0.5); ctx.lineTo(248, gy + 0.5); ctx.stroke();
    }
    // Red vertical margin line
    ctx.strokeStyle = 'rgba(210, 68, 68, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(28.5, 16); ctx.lineTo(28.5, 312); ctx.stroke();

    // Spiral perforation holes at top
    ctx.fillStyle = '#6c5a44';
    for (var hx = 18; hx < 246; hx += 20) {
      ctx.beginPath(); ctx.arc(hx, 11, 3.5, 0, Math.PI * 2); ctx.fill();
    }

    // Blue ballpoint handwritten-style note
    ctx.fillStyle = '#18367a';
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.fillText(pickText('ROOM QUICK GUIDE', 'ПАМЯТКА ПО КОМНАТЕ'), 34, 46);
    ctx.fillStyle = '#b5312c';
    ctx.fillRect(34, 52, 186, 2);

    var lines = pickText([
      '1. Power on the PC tower',
      '   and CRT monitor.',
      '',
      '2. Scroll or 2x-click',
      '   the screen -> XP!',
      '',
      '3. Open PC CD-ROM tray:',
      '   click the secret CD!',
      '',
      '4. Switch on the wall',
      '   lights & pet Barsik',
      '   by the window :)',
      '',
      'Say hi to the author:'
    ], [
      '1. Включи системник ПК',
      '   и кнопку монитора.',
      '',
      '2. Колёсико или 2x клик',
      '   по экрану -> XP!',
      '',
      '3. Открой CD-ROM на ПК:',
      '   кликни диск внутри!',
      '',
      '4. Включи гирлянду на',
      '   стене и погладь кота',
      '   Барсика у окна :)',
      '',
      'Написать автору:'
    ]);
    ctx.fillStyle = '#1e3c78';
    ctx.font = 'bold 12.5px "Courier New", monospace';
    for (var li = 0; li < lines.length; li++) {
      ctx.fillText(lines[li], 34, 74 + li * 15);
    }

    // Highlighted Telegram contact box
    ctx.fillStyle = 'rgba(255, 224, 96, 0.55)';
    ctx.fillRect(34, 282, 198, 22);
    ctx.fillStyle = '#12285a';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.fillText('TG: ' + tg, 40, 298);

    // Cute coffee cup ring stain corner
    ctx.strokeStyle = 'rgba(148, 86, 42, 0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(222, 260, 22, 0, Math.PI * 2); ctx.stroke();

    return c;
  }

  function drawContactShadow() {
    var c = makeCanvas(64, 64);
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(32, 32, 3, 32, 32, 31);
    g.addColorStop(0.0, 'rgba(10, 6, 4, 0.92)');
    g.addColorStop(0.42, 'rgba(10, 6, 4, 0.62)');
    g.addColorStop(0.75, 'rgba(10, 6, 4, 0.22)');
    g.addColorStop(1.0, 'rgba(10, 6, 4, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return c;
  }

  function drawWindowFrost() {
    var c = makeCanvas(256, 256);
    var ctx = c.getContext('2d');

    // Soft frosty glow tucked strictly in the four glass corners
    var corners = [
      [0, 0], [256, 0], [0, 256], [256, 256]
    ];
    for (var i = 0; i < corners.length; i++) {
      var cx = corners[i][0], cy = corners[i][1];
      var g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 94);
      g.addColorStop(0.0, 'rgba(225, 242, 255, 0.72)');
      g.addColorStop(0.45, 'rgba(205, 232, 255, 0.34)');
      g.addColorStop(0.80, 'rgba(190, 224, 255, 0.08)');
      g.addColorStop(1.0, 'rgba(190, 224, 255, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    }

    // Delicate icy fern/crystal branches radiating from each corner
    ctx.strokeStyle = 'rgba(242, 250, 255, 0.55)';
    ctx.lineCap = 'round';
    for (var k = 0; k < corners.length; k++) {
      var ox = corners[k][0], oy = corners[k][1];
      var sx = ox === 0 ? 1 : -1;
      var sy = oy === 0 ? 1 : -1;
      for (var b = 0; b < 7; b++) {
        var ang = (0.14 + b * 0.21);
        var len = 34 + (b % 3) * 18;
        var ex = ox + Math.cos(ang) * len * sx;
        var ey = oy + Math.sin(ang) * len * sy;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Tiny side frost needles
        ctx.lineWidth = 0.9;
        for (var s = 0.35; s <= 0.85; s += 0.25) {
          var mx = ox + (ex - ox) * s;
          var my = oy + (ey - oy) * s;
          var nl = 8 + (1 - s) * 8;
          ctx.beginPath();
          ctx.moveTo(mx, my);
          ctx.lineTo(mx + Math.cos(ang + 0.55) * nl * sx, my + Math.sin(ang + 0.55) * nl * sy);
          ctx.moveTo(mx, my);
          ctx.lineTo(mx + Math.cos(ang - 0.55) * nl * sx, my + Math.sin(ang - 0.55) * nl * sy);
          ctx.stroke();
        }
      }
    }

    // Fine frost rime sparkles along the outer rim
    for (var y = 0; y < 256; y += 3) {
      for (var x = 0; x < 256; x += 3) {
        var edge = Math.min(x, 255 - x, y, 255 - y);
        if (edge < 24 && hash(x, y) > 0.62) {
          var a = ((24 - edge) / 24) * 0.48;
          ctx.fillStyle = 'rgba(236, 247, 255,' + a.toFixed(3) + ')';
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
    return c;
  }

  function drawMonitorSticker() {
    var s = 512;
    var c = makeCanvas(s, s);
    var ctx = c.getContext('2d');

    // Warm yellow post-it paper gradient with subtle curl shadow at bottom
    var g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#fff58a');
    g.addColorStop(0.18, '#ffec68');
    g.addColorStop(0.82, '#ffe04e');
    g.addColorStop(1, '#e2bc2e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Subtle paper fiber texture
    for (var y = 0; y < s; y += 4) {
      for (var x = 0; x < s; x += 4) {
        var r = hash(x * 0.7, y * 1.1);
        if (r > 0.78) {
          ctx.fillStyle = 'rgba(255, 255, 240, 0.08)';
          ctx.fillRect(x, y, 4, 4);
        } else if (r < 0.16) {
          ctx.fillStyle = 'rgba(180, 140, 28, 0.06)';
          ctx.fillRect(x, y, 4, 4);
        }
      }
    }

    // Warm top adhesive band with faint crease line
    ctx.fillStyle = 'rgba(196, 154, 28, 0.28)';
    ctx.fillRect(0, 0, s, 72);
    ctx.fillStyle = 'rgba(148, 110, 18, 0.16)';
    ctx.fillRect(0, 72, s, 4);

    // Subtle crisp border for legibility against beige CRT bezel
    ctx.strokeStyle = 'rgba(148, 112, 20, 0.55)';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, s - 8, s - 8);

    // High-contrast dark marker ink: 3 bold lines with generous margins
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    var maxTextW = 428;

    var stLine1 = pickText('2× CLICK', '2× КЛИК');
    var stLine2 = pickText('FULL', 'ВО ВЕСЬ');
    var stLine3 = pickText('SCREEN', 'ЭКРАН');

    ctx.font = 'bold 92px "Tahoma", "Verdana", sans-serif';
    ctx.strokeStyle = '#1a1410';
    ctx.fillStyle = '#1a1410';
    ctx.lineWidth = 4;
    ctx.strokeText(stLine1, 256, 184, maxTextW);
    ctx.fillText(stLine1, 256, 184, maxTextW);

    // Bold red marker underline
    ctx.fillStyle = '#b5241c';
    ctx.fillRect(68, 210, 376, 14);

    ctx.font = 'bold 80px "Tahoma", "Verdana", sans-serif';
    ctx.strokeStyle = '#1a1410';
    ctx.fillStyle = '#1a1410';
    ctx.lineWidth = 3;
    ctx.strokeText(stLine2, 256, 316, maxTextW);
    ctx.fillText(stLine2, 256, 316, maxTextW);

    ctx.font = 'bold 88px "Tahoma", "Verdana", sans-serif';
    ctx.strokeStyle = '#1f1610';
    ctx.fillStyle = '#1f1610';
    ctx.lineWidth = 3;
    ctx.strokeText(stLine3, 256, 422, maxTextW);
    ctx.fillText(stLine3, 256, 422, maxTextW);

    return c;
  }

  // Soft Radial Glow sprite (64x64, exponential alpha falloff for halos, light pools, steam & snowflakes)
  function drawRadialGlow() {
    var c = makeCanvas(64, 64);
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(64, 64);
    var data = img.data;
    for (var y = 0; y < 64; y++) {
      for (var x = 0; x < 64; x++) {
        var dx = (x - 31.5) / 31.0;
        var dy = (y - 31.5) / 31.0;
        var r2 = dx * dx + dy * dy;
        var a = r2 >= 1.0 ? 0.0 : Math.exp(-r2 * 4.4) * (1.0 - r2);
        var idx = (y * 64 + x) * 4;
        data[idx] = 255;
        data[idx + 1] = 255;
        data[idx + 2] = 255;
        data[idx + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Ginger Tabby Cat Fur (128x128: soft ginger stripes on back/sides + warm cream belly/paws)
  function drawCatFur() {
    var c = makeCanvas(128, 128);
    var ctx = c.getContext('2d');

    // Warm ginger base coat -> cream underside (canvas bottom = sphere v=0 belly)
    var g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0.0, '#d97224');
    g.addColorStop(0.45, '#e88b36');
    g.addColorStop(0.72, '#f0a652');
    g.addColorStop(0.86, '#fae1ba');
    g.addColorStop(1.0, '#fff0d6');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);

    // Soft russet mackerel tabby stripes along upper/side coat
    for (var sy = 4; sy < 86; sy += 13) {
      var stripeAlpha = sy < 66 ? 0.42 : 0.20;
      ctx.fillStyle = 'rgba(148, 58, 14,' + stripeAlpha.toFixed(2) + ')';
      for (var sx = 0; sx < 128; sx += 2) {
        var wave = Math.sin(sx * 0.098 + sy * 0.25) * 3.5;
        var thick = 4 + Math.sin(sx * 0.049) * 1.6;
        ctx.fillRect(sx, Math.round(sy + wave), 2, Math.max(2, Math.round(thick)));
      }
    }

    // Subtle cream highlights & fine directional fur hair strokes
    for (var fy = 0; fy < 128; fy += 2) {
      for (var fx = 0; fx < 128; fx += 2) {
        var r = hash(fx, fy);
        if (r > 0.72) {
          ctx.fillStyle = 'rgba(255, 236, 198, 0.14)';
          ctx.fillRect(fx, fy, 3, 1);
        } else if (r < 0.22 && fy < 92) {
          ctx.fillStyle = 'rgba(128, 48, 12, 0.14)';
          ctx.fillRect(fx, fy, 3, 1);
        }
      }
    }
    return c;
  }

  // Semi-transparent Soviet Lace Tulle Curtain (128x128 REPEAT)
  function drawTulle() {
    var c = makeCanvas(128, 128);
    var ctx = c.getContext('2d');

    // Sheer off-white curtain gossamer veil
    ctx.fillStyle = 'rgba(244, 240, 230, 0.14)';
    ctx.fillRect(0, 0, 128, 128);

    // Fine vertical & diagonal tulle net threads
    ctx.strokeStyle = 'rgba(250, 246, 236, 0.24)';
    ctx.lineWidth = 1;
    for (var i = 0; i < 128; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i + 0.5, 0); ctx.lineTo(i + 0.5, 128);
      ctx.moveTo(0, i + 0.5); ctx.lineTo(128, i + 0.5);
      ctx.stroke();
    }

    // Repeating Soviet floral lace rosettes
    for (var ry = 16; ry < 128; ry += 32) {
      for (var rx = 16; rx < 128; rx += 32) {
        var ox = (rx + ((ry / 32) % 2 ? 16 : 0)) % 128;
        ctx.strokeStyle = 'rgba(255, 252, 244, 0.52)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ox, ry, 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 252, 244, 0.58)';
        ctx.fillRect(ox - 2, ry - 2, 4, 4);
        // 4 lace petals
        ctx.fillStyle = 'rgba(252, 248, 238, 0.44)';
        ctx.fillRect(ox - 1, ry - 7, 2, 4);
        ctx.fillRect(ox - 1, ry + 3, 2, 4);
        ctx.fillRect(ox - 7, ry - 1, 4, 2);
        ctx.fillRect(ox + 3, ry - 1, 4, 2);
      }
    }

    // Subtle scalloped vertical lace border strips
    ctx.fillStyle = 'rgba(255, 252, 245, 0.36)';
    for (var sy = 0; sy < 128; sy += 6) {
      ctx.fillRect(0, sy, 3, 3);
      ctx.fillRect(63, sy + 2, 2, 3);
    }
    return c;
  }

  // Soviet TV "Рубин-714" front speaker grille & chrome badge (128x192)
  function drawTvFrontPanel() {
    var c = makeCanvas(128, 192);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#2d231c';
    ctx.fillRect(0, 0, 128, 192);

    // Subtle dark brushed metallic inset border
    ctx.strokeStyle = '#6e5c48';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 120, 184);

    // Acoustic cloth backing behind slats
    ctx.fillStyle = '#181411';
    ctx.fillRect(14, 16, 100, 122);

    // Horizontal aluminum-accented Soviet speaker slats
    for (var y = 20; y < 134; y += 8) {
      ctx.fillStyle = '#8b7960';
      ctx.fillRect(14, y, 100, 3);
      ctx.fillStyle = '#3c3127';
      ctx.fillRect(14, y + 3, 100, 2);
    }

    // Iconic red/chrome "РУБИН-714" badge plate at bottom
    ctx.fillStyle = '#8c1d1d';
    ctx.fillRect(14, 148, 100, 28);
    ctx.strokeStyle = '#d8ccb2';
    ctx.lineWidth = 2;
    ctx.strokeRect(15, 149, 98, 26);

    ctx.fillStyle = '#f4ebd4';
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pickText('RUBIN-714', 'РУБИН-714'), 64, 162);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    return c;
  }

  // Dynamic procedural 256x192 screen for Soviet TV "Рубин-714" (5 channels + CRT collapse)
  var TV_GLOW_COLORS = [
    [0.72, 0.80, 0.90], // 1: Soviet test card
    [0.78, 0.84, 0.92], // 2: Analog snow
    [0.38, 0.56, 0.95], // 3: Evening broadcast
    [0.95, 0.72, 0.36], // 4: New Year channel
    [0.32, 0.82, 0.98]  // 5: Developer ad channel
  ];

  function createTvScreen(gl) {
    var TW = 256, TH = 192;
    var canvas = makeCanvas(TW, TH);
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#060708';
    ctx.fillRect(0, 0, TW, TH);

    // Reusable low-res snow buffer (zero GC per frame)
    var SW = 96, SH = 72;
    var snowCanvas = makeCanvas(SW, SH);
    var snowCtx = snowCanvas.getContext('2d');
    var snowImg = snowCtx.createImageData(SW, SH);
    var snowData = snowImg.data;
    var seed = 1337;

    var texture = uploadTexture(gl, canvas, false, true);
    var lastUploadMs = -10000;
    var lastDrawnOff = false;
    var lastChannel = -1;
    var lastLang = (window.App.I18n && window.App.I18n.getLang) ? window.App.I18n.getLang() : 'en';
    var INTERVAL_MS = 62; // ~16 FPS

    function nextRand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function drawTestCard(t) {
      var bars = ['#d8d8d8', '#e8d838', '#46d8d8', '#42c848', '#d24ad2', '#dc3a32', '#345ae2'];
      var bw = TW / bars.length;
      for (var i = 0; i < bars.length; i++) {
        ctx.fillStyle = bars[i];
        ctx.fillRect(i * bw, 0, bw + 1, TH - 42);
      }
      // Sub-bars
      var sub = ['#243ca8', '#141414', '#b832b8', '#141414', '#32b8b8', '#141414', '#d8d8d8'];
      for (var j = 0; j < sub.length; j++) {
        ctx.fillStyle = sub[j];
        ctx.fillRect(j * bw, TH - 42, bw + 1, 14);
      }
      // Grayscale ramp footer
      for (var g = 0; g < 8; g++) {
        var v = Math.round((g / 7) * 235);
        ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
        ctx.fillRect(g * (TW / 8), TH - 28, TW / 8 + 1, 28);
      }
      // Crisp white Soviet UEIT grid overlay
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (var gx = 32; gx < TW; gx += 32) {
        ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, TH); ctx.stroke();
      }
      for (var gy = 24; gy < TH; gy += 24) {
        ctx.beginPath(); ctx.moveTo(0, gy + 0.5); ctx.lineTo(TW, gy + 0.5); ctx.stroke();
      }
      // Center reticle circle
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(TW / 2, TH / 2 - 4, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(18, 22, 28, 0.88)';
      ctx.fillRect(TW / 2 - 66, TH / 2 - 26, 132, 20);
      ctx.fillRect(TW / 2 - 58, TH / 2 + 2, 116, 18);
      ctx.fillStyle = '#f8f4e6';
      ctx.font = 'bold 13px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pickText('OFF AIR', 'ПРОФИЛАКТИКА'), TW / 2, TH / 2 - 11);
      ctx.fillStyle = '#ffd24a';
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.fillText(pickText('RUBIN-714', 'РУБИН-714'), TW / 2, TH / 2 + 15);
      // Subtle moving horizontal sync band
      var sy = ((t * 28) % TH);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(0, sy, TW, 6);
      ctx.textAlign = 'left';
    }

    function drawSnow(t) {
      var tearY = Math.floor(((t * 64) % SH));
      for (var y = 0; y < SH; y++) {
        var tearBoost = (y === tearY || y === tearY + 1) ? 95 : 0;
        for (var x = 0; x < SW; x++) {
          var idx = (y * SW + x) * 4;
          var r = nextRand();
          var v = Math.min(255, Math.floor((r * r * 0.55 + r * 0.45) * 245) + tearBoost);
          snowData[idx] = v;
          snowData[idx + 1] = v;
          snowData[idx + 2] = Math.min(255, v + 8);
          snowData[idx + 3] = 255;
        }
      }
      snowCtx.putImageData(snowImg, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(snowCanvas, 0, 0, TW, TH);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(62, 16, 132, 22);
      ctx.fillStyle = '#d8e4ef';
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pickText('NO SIGNAL', 'НЕТ СИГНАЛА'), TW / 2, 31);
      ctx.textAlign = 'left';
    }

    function drawEveningShow(t) {
      var sky = ctx.createLinearGradient(0, 0, 0, TH);
      sky.addColorStop(0, '#0c1438');
      sky.addColorStop(0.62, '#1f3670');
      sky.addColorStop(1, '#394f8a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, TW, TH);

      // Twinkling stars
      for (var s = 0; s < 28; s++) {
        var sx = hash(s, 3) * TW;
        var sy = hash(s, 11) * (TH * 0.62);
        var tw = 0.45 + 0.55 * Math.sin(t * 2.4 + s * 1.7);
        ctx.fillStyle = 'rgba(255, 246, 200,' + tw.toFixed(2) + ')';
        ctx.fillRect(sx, sy, (s % 5 === 0) ? 3 : 2, (s % 5 === 0) ? 3 : 2);
      }

      // Soft glowing moon halo + crescent moon
      var mg = ctx.createRadialGradient(64, 52, 8, 64, 52, 46);
      mg.addColorStop(0, 'rgba(255, 244, 194, 0.55)');
      mg.addColorStop(1, 'rgba(255, 244, 194, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(64, 52, 46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff2be';
      ctx.beginPath(); ctx.arc(64, 52, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#152554';
      ctx.beginPath(); ctx.arc(73, 47, 19, 0, Math.PI * 2); ctx.fill();

      // Slowly drifting cloud silhouettes
      var cOff = (t * 8) % (TW + 90);
      ctx.fillStyle = 'rgba(84, 112, 178, 0.42)';
      ctx.beginPath();
      ctx.ellipse((cOff - 40), 76, 36, 10, 0, 0, Math.PI * 2);
      ctx.ellipse((cOff - 22), 70, 22, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flying crane silhouettes ("В мире животных" vibe)
      ctx.strokeStyle = '#0c1226';
      ctx.lineWidth = 2;
      for (var b = 0; b < 3; b++) {
        var bx = ((t * 18 + b * 48) % (TW + 60)) - 30;
        var by = 48 + b * 14 + Math.sin(t * 2 + b) * 4;
        var flap = Math.sin(t * 5.2 + b * 1.1) * 5;
        ctx.beginPath();
        ctx.moveTo(bx - 10, by + flap);
        ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
        ctx.quadraticCurveTo(bx + 4, by - 4, bx + 10, by + flap);
        ctx.stroke();
      }

      // Rolling night hills & pine silhouettes
      ctx.fillStyle = '#111a34';
      ctx.beginPath();
      ctx.moveTo(0, TH);
      ctx.lineTo(0, 128);
      ctx.quadraticCurveTo(70, 106, 145, 134);
      ctx.quadraticCurveTo(210, 152, TW, 118);
      ctx.lineTo(TW, TH);
      ctx.closePath();
      ctx.fill();

      for (var p = 0; p < 7; p++) {
        var px = 18 + p * 36;
        var py = 128 + Math.sin(p * 1.3) * 10;
        ctx.fillStyle = '#090e20';
        ctx.beginPath();
        ctx.moveTo(px, py - 24);
        ctx.lineTo(px - 10, py + 4);
        ctx.lineTo(px + 10, py + 4);
        ctx.closePath();
        ctx.fill();
      }

      // Warm cozy banner
      ctx.fillStyle = 'rgba(10, 16, 40, 0.72)';
      ctx.fillRect(0, TH - 34, TW, 34);
      ctx.fillStyle = '#ffe596';
      ctx.font = 'bold 14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(pickText('GOOD NIGHT', 'СПОКОЙНОЙ НОЧИ'), TW / 2, TH - 12);
      ctx.textAlign = 'left';
    }

    function drawNewYear(t) {
      var bg = ctx.createLinearGradient(0, 0, 0, TH);
      bg.addColorStop(0, '#12183a');
      bg.addColorStop(0.6, '#261844');
      bg.addColorStop(1, '#3c1e34');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, TW, TH);

      // Gentle snowfall
      ctx.fillStyle = 'rgba(240, 248, 255, 0.75)';
      for (var sf = 0; sf < 22; sf++) {
        var fx = (hash(sf, 2) * TW + Math.sin(t * 1.4 + sf) * 10 + TW) % TW;
        var fy = (t * (18 + (sf % 4) * 5) + sf * 19) % (TH - 24);
        ctx.fillRect(fx, fy, 2, 2);
      }

      // Layered glowing pine tree
      var tx = TW / 2;
      ctx.fillStyle = '#5c3a22';
      ctx.fillRect(tx - 9, 134, 18, 24);
      var tiers = [
        { y: 138, w: 58, h: 42, col: '#165232' },
        { y: 108, w: 46, h: 38, col: '#1b663c' },
        { y: 82, w: 34, h: 34, col: '#227c47' },
        { y: 58, w: 22, h: 28, col: '#2a9452' }
      ];
      for (var ti = 0; ti < tiers.length; ti++) {
        var tr = tiers[ti];
        ctx.fillStyle = tr.col;
        ctx.beginPath();
        ctx.moveTo(tx, tr.y - tr.h);
        ctx.lineTo(tx - tr.w, tr.y);
        ctx.lineTo(tx + tr.w, tr.y);
        ctx.closePath();
        ctx.fill();
      }

      // Blinking colorful garlands on tree
      var bCols = ['#ff5252', '#ffd740', '#40c4ff', '#ff80ab', '#69f0ae'];
      var bulbs = [
        [tx, 62], [tx - 10, 76], [tx + 12, 78],
        [tx - 20, 98], [tx, 96], [tx + 20, 100],
        [tx - 32, 122], [tx - 10, 118], [tx + 14, 120], [tx + 34, 126],
        [tx - 40, 134], [tx + 42, 134]
      ];
      for (var bi = 0; bi < bulbs.length; bi++) {
        var lit = 0.4 + 0.6 * Math.abs(Math.sin(t * 4.5 + bi * 1.3));
        ctx.fillStyle = bCols[bi % bCols.length];
        ctx.globalAlpha = lit;
        ctx.beginPath(); ctx.arc(bulbs[bi][0], bulbs[bi][1], 4.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Golden Kremlin star on top
      var sg = ctx.createRadialGradient(tx, 30, 2, tx, 30, 18);
      sg.addColorStop(0, 'rgba(255, 224, 96, 0.95)');
      sg.addColorStop(1, 'rgba(255, 160, 40, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(tx, 30, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffdf4d';
      ctx.beginPath(); ctx.arc(tx, 30, 6, 0, Math.PI * 2); ctx.fill();

      // Symmetrical golden sparklers on left & right
      var spCenters = [[42, 126], [214, 126]];
      for (var sc = 0; sc < spCenters.length; sc++) {
        var cx = spCenters[sc][0], cy = spCenters[sc][1];
        for (var r = 0; r < 10; r++) {
          var ang = (r / 10) * Math.PI * 2 + t * 2.2 * (sc === 0 ? 1 : -1);
          var len = 10 + 12 * ((hash(r, Math.floor(t * 10) + sc) * 0.8) + 0.2);
          ctx.strokeStyle = r % 2 === 0 ? '#ffe57f' : '#ffab40';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * len, cy + Math.sin(ang) * len);
          ctx.stroke();
        }
      }

      // Banner
      ctx.fillStyle = 'rgba(130, 22, 34, 0.86)';
      ctx.fillRect(0, TH - 32, TW, 32);
      ctx.fillStyle = '#ffdf7e';
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pickText('★ HAPPY NEW YEAR! ★', '★ С НОВЫМ ГОДОМ! ★'), TW / 2, TH - 11);
      ctx.textAlign = 'left';
    }

    function drawRetroNetTv(t) {
      // Vibrant retro 1990s cyber-tech broadcast studio gradient
      var bg = ctx.createLinearGradient(0, 0, TW, TH);
      bg.addColorStop(0, '#072a6c');
      bg.addColorStop(0.5, '#0b5aa8');
      bg.addColorStop(1, '#083b7a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, TW, TH);

      // Animated diagonal broadcast stripes
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      var sShift = (t * 28) % 36;
      for (var sx = -36; sx < TW + 36; sx += 36) {
        ctx.beginPath();
        ctx.moveTo(sx + sShift, 0);
        ctx.lineTo(sx + sShift + 14, 0);
        ctx.lineTo(sx + sShift - 26, TH);
        ctx.lineTo(sx + sShift - 40, TH);
        ctx.closePath();
        ctx.fill();
      }

      // Framed hero card
      ctx.strokeStyle = '#ffdf4d';
      ctx.lineWidth = 3;
      ctx.strokeRect(14, 14, TW - 28, TH - 54);
      ctx.fillStyle = 'rgba(4, 22, 58, 0.72)';
      ctx.fillRect(16, 16, TW - 32, TH - 58);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#5cf2ff';
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.fillText(pickText('★ TECH-TV • RETRO NET ★', '★ ТЕХНО-ТВ • РЕТРО-СЕТЬ ★'), TW / 2, 36);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText(pickText("CYBERNET '99", "КИБЕРНЕТ '99"), TW / 2, 66);

      ctx.fillStyle = '#ffd85e';
      ctx.font = 'bold 12.5px Arial, sans-serif';
      ctx.fillText(pickText('IE 6.0 • WINAMP • 3D CRT', 'IE 6.0 • WINAMP • ЭЛТ 3D'), TW / 2, 92);

      // Retro emerald/indigo CRT terminal pill
      var pulse = Math.sin(t * 4.0) > 0 ? '#126b5c' : '#0e5248';
      ctx.fillStyle = pulse;
      ctx.fillRect(34, 108, TW - 68, 30);
      ctx.strokeStyle = '#7efce8';
      ctx.lineWidth = 2;
      ctx.strokeRect(34, 108, TW - 68, 30);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12.5px "Courier New", monospace';
      ctx.fillText(pickText('[ OPEN IE 6 ON PC ]', '[ ОТКРОЙ IE 6 НА ПК ]'), TW / 2, 128);

      // Scrolling bottom marquee ticker
      ctx.fillStyle = '#081833';
      ctx.fillRect(0, TH - 30, TW, 30);
      ctx.fillStyle = '#ffe55c';
      ctx.fillRect(0, TH - 30, TW, 2);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, TH - 28, TW, 28);
      ctx.clip();
      ctx.textAlign = 'left';
      ctx.font = 'bold 13px "Courier New", monospace';
      ctx.fillStyle = '#9ef6ff';
      var msg = pickText(
        'US RETRO WEB MUSEUM ON THE PC MONITOR • GEOCITIES 1999 • CRAIGSBOARD • ASK REGINALDO • SPACE HAMSTER JAM ◄   ',
        'МУЗЕЙ СТАРОГО ВЕБА США НА МОНИТОРЕ ПК • GEOCITIES 1999 • CRAIGSBOARD • ASK REGINALDO • SPACE HAMSTER JAM ◄   '
      );
      var mw = ctx.measureText(msg).width;
      var mx = -((t * 58) % mw);
      ctx.fillText(msg, mx, TH - 10);
      ctx.fillText(msg, mx + mw, TH - 10);
      ctx.restore();
    }

    function renderFrame(t, channel, powerAnim, osdTimer) {
      ctx.fillStyle = '#07080a';
      ctx.fillRect(0, 0, TW, TH);
      if (powerAnim <= 0.005) return;

      ctx.save();
      var openY, openX;
      if (powerAnim < 0.45) {
        // Horizontal line collapsing/expanding to glowing center dot
        var p = powerAnim / 0.45;
        openX = Math.max(4, TW * p);
        openY = 3;
        ctx.fillStyle = '#eef7ff';
        ctx.fillRect((TW - openX) / 2, (TH - openY) / 2, openX, openY);
        var dotR = 4 + (1 - p) * 14;
        var dg = ctx.createRadialGradient(TW / 2, TH / 2, 1, TW / 2, TH / 2, dotR);
        dg.addColorStop(0, 'rgba(255,255,255,' + Math.min(1, p * 2.5).toFixed(2) + ')');
        dg.addColorStop(1, 'rgba(180,220,255,0)');
        ctx.fillStyle = dg;
        ctx.beginPath(); ctx.arc(TW / 2, TH / 2, dotR, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }

      var vp = (powerAnim - 0.45) / 0.55;
      var easeV = vp * vp * (3 - 2 * vp);
      openY = Math.max(4, TH * easeV);
      ctx.beginPath();
      ctx.rect(0, (TH - openY) / 2, TW, openY);
      ctx.clip();

      if (channel === 0) drawTestCard(t);
      else if (channel === 1) drawSnow(t);
      else if (channel === 2) drawEveningShow(t);
      else if (channel === 3) drawNewYear(t);
      else drawRetroNetTv(t);

      // Retro green OSD channel badge after switch / power-on
      if (osdTimer > 0) {
        ctx.globalAlpha = Math.min(1, osdTimer / 0.6);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
        ctx.fillRect(TW - 42, 10, 32, 26);
        ctx.fillStyle = '#62ff70';
        ctx.font = 'bold 18px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(channel + 1), TW - 26, 29);
        ctx.textAlign = 'left';
        ctx.globalAlpha = 1;
      }

      // Subtle warm flash during vertical expand transition
      if (vp < 0.92) {
        ctx.fillStyle = 'rgba(255, 252, 240,' + ((1 - vp) * 0.65).toFixed(2) + ')';
        ctx.fillRect(0, 0, TW, TH);
      }
      ctx.restore();
    }

    function update(glCtx, timeSec, opts) {
      if (!opts || opts.hideCanvas) return;
      var on = !!opts.on;
      var ch = (opts.channel || 0) % 5;
      var pAnim = typeof opts.powerAnim === 'number' ? opts.powerAnim : (on ? 1 : 0);
      var osd = opts.osdTimer || 0;

      // Skip all redraws & uploads once completely off & collapsed
      if (!on && pAnim <= 0.005) {
        if (!lastDrawnOff) {
          lastDrawnOff = true;
          lastChannel = ch;
          renderFrame(timeSec, ch, 0, 0);
          if (glCtx && texture.glTex) {
            glCtx.bindTexture(glCtx.TEXTURE_2D, texture.glTex);
            glCtx.pixelStorei(glCtx.UNPACK_FLIP_Y_WEBGL, 1);
            glCtx.texSubImage2D(glCtx.TEXTURE_2D, 0, 0, 0, glCtx.RGBA, glCtx.UNSIGNED_BYTE, canvas);
            glCtx.bindTexture(glCtx.TEXTURE_2D, null);
          }
        }
        return;
      }

      var curLang = (window.App.I18n && window.App.I18n.getLang) ? window.App.I18n.getLang() : 'en';
      if (curLang !== lastLang) {
        lastLang = curLang;
        lastChannel = -1;
        lastUploadMs = -10000;
      }

      var nowMs = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      var animatingPower = (on && pAnim < 0.999) || (!on && pAnim > 0.005);
      if (!animatingPower && !lastDrawnOff && ch === lastChannel && (nowMs - lastUploadMs < INTERVAL_MS)) {
        return;
      }
      lastUploadMs = nowMs;
      lastDrawnOff = false;
      lastChannel = ch;

      renderFrame(timeSec, ch, pAnim, osd);
      if (glCtx && texture.glTex) {
        glCtx.bindTexture(glCtx.TEXTURE_2D, texture.glTex);
        glCtx.pixelStorei(glCtx.UNPACK_FLIP_Y_WEBGL, 1);
        glCtx.texSubImage2D(glCtx.TEXTURE_2D, 0, 0, 0, glCtx.RGBA, glCtx.UNSIGNED_BYTE, canvas);
        glCtx.bindTexture(glCtx.TEXTURE_2D, null);
      }
    }

    function getChannelGlowColor(channel) {
      return TV_GLOW_COLORS[(channel || 0) % TV_GLOW_COLORS.length];
    }

    return {
      texture: texture,
      update: update,
      getChannelGlowColor: getChannelGlowColor
    };
  }

  function drawWhite() {
    var c = makeCanvas(4, 4);
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 4, 4);
    return c;
  }

  function createAll(gl) {
    return {
      carpetMain: uploadTexture(gl, drawSovietCarpet(512, 512), false),
      carpetSide: uploadTexture(gl, drawSideCarpet(), false),
      wallpaper: uploadTexture(gl, drawWallpaper(), true),
      parquet: uploadTexture(gl, drawParquet(), true),
      ceiling: uploadTexture(gl, drawCeiling(), true),
      woodDark: uploadTexture(gl, drawWoodDark(), true),
      beigePlastic: (function () {
        var t = uploadTexture(gl, drawBeigePlastic(), true);
        t.swFlat = true; // Use RGB-tinted flat shading in Canvas2D so colored plastic (e.g. green lamp shade) keeps rich hue with zero seams
        return t;
      })(),
      pcFront: uploadTexture(gl, drawPcFront(), false),
      keyboardTop: uploadTexture(gl, drawKeyboardTop(), false),
      panelkaFacade: uploadTexture(gl, drawPanelkaFacade(), false),
      snowGround: uploadTexture(gl, drawSnowGround(), true),
      winterSky: uploadTexture(gl, drawWinterSky(), false),
      birchBark: uploadTexture(gl, drawBirchBark(), true),
      treeBark: uploadTexture(gl, drawTreeBark(), true),
      winterCanopy: uploadTexture(gl, drawWinterCanopy(), true),
      clockFace: uploadTexture(gl, drawClockFace(), false),
      doily: uploadTexture(gl, drawDoily(), false),
      notepadPage: uploadTexture(gl, drawNotepadPage(), false, true),
      contactShadow: uploadTexture(gl, drawContactShadow(), false, true),
      windowFrost: uploadTexture(gl, drawWindowFrost(), false, true),
      monitorSticker: uploadTexture(gl, drawMonitorSticker(), false, true, true),
      radialGlow: uploadTexture(gl, drawRadialGlow(), false, true),
      catFur: uploadTexture(gl, drawCatFur(), false, true),
      tulle: uploadTexture(gl, drawTulle(), true, true),
      tvFrontPanel: uploadTexture(gl, drawTvFrontPanel(), false, true),
      white: uploadTexture(gl, drawWhite(), false)
    };
  }

  function refreshLocaleTextures(gl, texMap) {
    if (!texMap) return;
    if (texMap.notepadPage) {
      updateExistingTexture(gl, texMap.notepadPage, drawNotepadPage(), true, false);
    }
    if (texMap.monitorSticker) {
      updateExistingTexture(gl, texMap.monitorSticker, drawMonitorSticker(), true, true);
    }
    if (texMap.tvFrontPanel) {
      updateExistingTexture(gl, texMap.tvFrontPanel, drawTvFrontPanel(), true, false);
    }
  }

  return {
    createAll: createAll,
    createTvScreen: createTvScreen,
    refreshLocaleTextures: refreshLocaleTextures
  };
})();
