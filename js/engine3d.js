window.App = window.App || {};

window.App.Engine3D = (function () {
  // ===== Matrix4 Math (column-major Float32Array) =====
  function mat4Identity() {
    var m = new Float32Array(16);
    m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1;
    return m;
  }

  function mat4Multiply(a, b) {
    var out = new Float32Array(16);
    for (var col = 0; col < 4; col++) {
      var b0 = b[col * 4], b1 = b[col * 4 + 1], b2 = b[col * 4 + 2], b3 = b[col * 4 + 3];
      out[col * 4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function mat4Translate(tx, ty, tz) {
    var m = mat4Identity();
    m[12] = tx; m[13] = ty; m[14] = tz;
    return m;
  }

  function mat4Scale(sx, sy, sz) {
    var m = mat4Identity();
    m[0] = sx; m[5] = sy; m[10] = sz;
    return m;
  }

  function mat4RotateX(rad) {
    var m = mat4Identity(), c = Math.cos(rad), s = Math.sin(rad);
    m[5] = c; m[6] = s; m[9] = -s; m[10] = c;
    return m;
  }

  function mat4RotateY(rad) {
    var m = mat4Identity(), c = Math.cos(rad), s = Math.sin(rad);
    m[0] = c; m[2] = -s; m[8] = s; m[10] = c;
    return m;
  }

  function mat4RotateZ(rad) {
    var m = mat4Identity(), c = Math.cos(rad), s = Math.sin(rad);
    m[0] = c; m[1] = s; m[4] = -s; m[5] = c;
    return m;
  }

  function mat4TRS(pos, rot, scale) {
    var m = mat4Translate(pos[0], pos[1], pos[2]);
    if (rot) {
      if (rot[1]) m = mat4Multiply(m, mat4RotateY(rot[1]));
      if (rot[0]) m = mat4Multiply(m, mat4RotateX(rot[0]));
      if (rot[2]) m = mat4Multiply(m, mat4RotateZ(rot[2]));
    }
    if (scale) {
      m = mat4Multiply(m, mat4Scale(scale[0], scale[1], scale[2]));
    }
    return m;
  }

  function mat4Perspective(fovRad, aspect, near, far) {
    var f = 1.0 / Math.tan(fovRad / 2);
    var nf = 1 / (near - far);
    var out = new Float32Array(16);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  }

  function mat4LookAt(eye, target, up) {
    var zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    var len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;

    var xx = up[1] * zz - up[2] * zy;
    var xy = up[2] * zx - up[0] * zz;
    var xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;

    var yx = zy * xz - zz * xy;
    var yy = zz * xx - zx * xz;
    var yz = zx * xy - zy * xx;

    var out = mat4Identity();
    out[0] = xx; out[4] = xy; out[8]  = xz; out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[1] = yx; out[5] = yy; out[9]  = yz; out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[2] = zx; out[6] = zy; out[10] = zz; out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    return out;
  }

  function mat4Invert(a) {
    var out = new Float32Array(16);
    var a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    var a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    var a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    var a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];

    var b00 = a00 * a11 - a01 * a10;
    var b01 = a00 * a12 - a02 * a10;
    var b02 = a00 * a13 - a03 * a10;
    var b03 = a01 * a12 - a02 * a11;
    var b04 = a01 * a13 - a03 * a11;
    var b05 = a02 * a13 - a03 * a12;
    var b06 = a20 * a31 - a21 * a30;
    var b07 = a20 * a32 - a22 * a30;
    var b08 = a20 * a33 - a23 * a30;
    var b09 = a21 * a32 - a22 * a31;
    var b10 = a21 * a33 - a23 * a31;
    var b11 = a22 * a33 - a23 * a32;

    var det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if (!det) return mat4Identity();
    det = 1.0 / det;

    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  }

  function transformVec4(m, x, y, z, w) {
    return [
      m[0] * x + m[4] * y + m[8] * z + m[12] * w,
      m[1] * x + m[5] * y + m[9] * z + m[13] * w,
      m[2] * x + m[6] * y + m[10] * z + m[14] * w,
      m[3] * x + m[7] * y + m[11] * z + m[15] * w
    ];
  }

  function screenToWorldRay(ndcX, ndcY, invViewProj) {
    var nearPt = transformVec4(invViewProj, ndcX, ndcY, -1, 1);
    var farPt = transformVec4(invViewProj, ndcX, ndcY, 1, 1);
    var o = [nearPt[0] / nearPt[3], nearPt[1] / nearPt[3], nearPt[2] / nearPt[3]];
    var f = [farPt[0] / farPt[3], farPt[1] / farPt[3], farPt[2] / farPt[3]];
    var dx = f[0] - o[0], dy = f[1] - o[1], dz = f[2] - o[2];
    var l = Math.hypot(dx, dy, dz) || 1;
    return { origin: o, dir: [dx / l, dy / l, dz / l] };
  }

  // ===== Flat-Shaded Low-Poly Geometry Builders =====
  function pushTri(pos, norm, uv, col, a, b, c, uva, uvb, uvc, rgb) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var nx = uy * vz - uz * vy;
    var ny = uz * vx - ux * vz;
    var nz = ux * vy - uy * vx;
    var l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    var verts = [a, b, c];
    var uvs = [uva, uvb, uvc];
    for (var i = 0; i < 3; i++) {
      pos.push(verts[i][0], verts[i][1], verts[i][2]);
      norm.push(nx, ny, nz);
      uv.push(uvs[i][0], uvs[i][1]);
      col.push(rgb[0], rgb[1], rgb[2]);
    }
  }

  function pushQuad(pos, norm, uv, col, a, b, c, d, uMax, vMax, rgb) {
    var u = uMax || 1, v = vMax || 1;
    pushTri(pos, norm, uv, col, a, b, c, [0, 0], [u, 0], [u, v], rgb);
    pushTri(pos, norm, uv, col, a, c, d, [0, 0], [u, v], [0, v], rgb);
  }

  function createBox(w, h, d, rgb, uvScaleX, uvScaleY) {
    var hw = w / 2, hh = h / 2, hd = d / 2;
    var c = rgb || [1, 1, 1];
    var ux = uvScaleX || 1, uy = uvScaleY || 1;
    var pos = [], norm = [], uv = [], col = [];
    // +Z front
    pushQuad(pos, norm, uv, col, [-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd], ux, uy, c);
    // -Z back
    pushQuad(pos, norm, uv, col, [hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd], ux, uy, c);
    // +X right
    pushQuad(pos, norm, uv, col, [hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd], ux, uy, c);
    // -X left
    pushQuad(pos, norm, uv, col, [-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd], ux, uy, c);
    // +Y top
    pushQuad(pos, norm, uv, col, [-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd], ux, uy, c);
    // -Y bottom
    pushQuad(pos, norm, uv, col, [-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd], ux, uy, c);
    return { pos: pos, norm: norm, uv: uv, col: col };
  }

  function createCylinder(rTop, rBot, h, segments, rgb) {
    var seg = segments || 10;
    var hh = h / 2;
    var c = rgb || [1, 1, 1];
    var pos = [], norm = [], uv = [], col = [];
    for (var i = 0; i < seg; i++) {
      var a0 = (i / seg) * Math.PI * 2;
      var a1 = ((i + 1) / seg) * Math.PI * 2;
      var x0t = Math.cos(a0) * rTop, z0t = Math.sin(a0) * rTop;
      var x1t = Math.cos(a1) * rTop, z1t = Math.sin(a1) * rTop;
      var x0b = Math.cos(a0) * rBot, z0b = Math.sin(a0) * rBot;
      var x1b = Math.cos(a1) * rBot, z1b = Math.sin(a1) * rBot;
      // Side quad (CCW outward in right-handed X/Y/Z so WebGL backface culling never hides front faces)
      pushQuad(pos, norm, uv, col,
        [x1b, -hh, z1b], [x0b, -hh, z0b], [x0t, hh, z0t], [x1t, hh, z1t],
        1, 1, c);
      var u0 = 0.5 + 0.45 * Math.cos(a0), v0 = 0.5 + 0.45 * Math.sin(a0);
      var u1 = 0.5 + 0.45 * Math.cos(a1), v1 = 0.5 + 0.45 * Math.sin(a1);
      // Top cap (+Y outward)
      if (rTop > 0.0001) {
        pushTri(pos, norm, uv, col, [0, hh, 0], [x1t, hh, z1t], [x0t, hh, z0t], [0.5, 0.5], [u1, v1], [u0, v0], c);
      }
      // Bottom cap (-Y outward)
      if (rBot > 0.0001) {
        pushTri(pos, norm, uv, col, [0, -hh, 0], [x0b, -hh, z0b], [x1b, -hh, z1b], [0.5, 0.5], [u0, v0], [u1, v1], c);
      }
    }
    return { pos: pos, norm: norm, uv: uv, col: col };
  }

  function pushTriSmooth(pos, norm, uv, col, a, b, c, na, nb, nc, uva, uvb, uvc, rgb) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var gnx = uy * vz - uz * vy;
    var gny = uz * vx - ux * vz;
    var gnz = ux * vy - uy * vx;
    if (gnx * gnx + gny * gny + gnz * gnz < 1e-16) return;
    var anx = na[0] + nb[0] + nc[0];
    var any = na[1] + nb[1] + nc[1];
    var anz = na[2] + nb[2] + nc[2];
    if (gnx * anx + gny * any + gnz * anz < 0) {
      var tb = b; b = c; c = tb;
      var tnb = nb; nb = nc; nc = tnb;
      var tuv = uvb; uvb = uvc; uvc = tuv;
    }
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    norm.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
    uv.push(uva[0], uva[1], uvb[0], uvb[1], uvc[0], uvc[1]);
    col.push(rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2]);
  }

  function transformGeometry(geom, m) {
    var pos = new Array(geom.pos.length);
    var norm = new Array(geom.norm.length);
    for (var i = 0; i < geom.pos.length; i += 3) {
      var x = geom.pos[i], y = geom.pos[i + 1], z = geom.pos[i + 2];
      pos[i]     = m[0] * x + m[4] * y + m[8]  * z + m[12];
      pos[i + 1] = m[1] * x + m[5] * y + m[9]  * z + m[13];
      pos[i + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];

      var nx = geom.norm[i], ny = geom.norm[i + 1], nz = geom.norm[i + 2];
      var wnx = m[0] * nx + m[4] * ny + m[8]  * nz;
      var wny = m[1] * nx + m[5] * ny + m[9]  * nz;
      var wnz = m[2] * nx + m[6] * ny + m[10] * nz;
      var nl = Math.hypot(wnx, wny, wnz) || 1;
      norm[i]     = wnx / nl;
      norm[i + 1] = wny / nl;
      norm[i + 2] = wnz / nl;
    }
    return { pos: pos, norm: norm, uv: geom.uv.slice(), col: geom.col.slice() };
  }

  function mergeGeometries(list) {
    var pos = [], norm = [], uv = [], col = [];
    for (var i = 0; i < list.length; i++) {
      var g = list[i];
      if (!g) continue;
      for (var p = 0; p < g.pos.length; p++) pos.push(g.pos[p]);
      for (var n = 0; n < g.norm.length; n++) norm.push(g.norm[n]);
      for (var u = 0; u < g.uv.length; u++) uv.push(g.uv[u]);
      for (var c = 0; c < g.col.length; c++) col.push(g.col[c]);
    }
    return { pos: pos, norm: norm, uv: uv, col: col };
  }

  // Watertight smooth-beveled Rounded Box (analytical cube-to-rounded-box projection)
  function createRoundedBox(w, h, d, radius, segs, rgb, uvScaleX, uvScaleY) {
    var r = Math.min(radius || 0.015, w * 0.46, h * 0.46, d * 0.46);
    var s = Math.max(1, segs || 2);
    var hw = w / 2, hh = h / 2, hd = d / 2;
    var ix = hw - r, iy = hh - r, iz = hd - r;
    var colRgb = rgb || [1, 1, 1];
    var ux = uvScaleX || 1, uy = uvScaleY || 1;
    var pos = [], norm = [], uv = [], col = [];

    function axisStops(inner) {
      var arr = [];
      for (var j = 0; j <= s; j++) {
        arr.push(-inner - r * Math.cos((j / s) * (Math.PI / 2)));
      }
      for (var j2 = 0; j2 <= s; j2++) {
        arr.push(inner + r * Math.sin((j2 / s) * (Math.PI / 2)));
      }
      return arr;
    }

    var sx = axisStops(ix), sy = axisStops(iy), sz = axisStops(iz);

    function projectPt(x, y, z, flatN) {
      var cx = Math.max(-ix, Math.min(ix, x));
      var cy = Math.max(-iy, Math.min(iy, y));
      var cz = Math.max(-iz, Math.min(iz, z));
      var dx = x - cx, dy = y - cy, dz = z - cz;
      var len = Math.hypot(dx, dy, dz);
      if (len > 1e-6) {
        var nx = dx / len, ny = dy / len, nz = dz / len;
        return { p: [cx + nx * r, cy + ny * r, cz + nz * r], n: [nx, ny, nz] };
      }
      return { p: [x, y, z], n: flatN };
    }

    function emitFace(uArr, vArr, uHalf, vHalf, flatN, mapFn) {
      var nu = uArr.length, nv = vArr.length;
      var grid = new Array(nv);
      for (var iv = 0; iv < nv; iv++) {
        grid[iv] = new Array(nu);
        var vv = vArr[iv];
        var tv = ((vv + vHalf) / (2 * vHalf)) * uy;
        for (var iu = 0; iu < nu; iu++) {
          var uu = uArr[iu];
          var tu = ((uu + uHalf) / (2 * uHalf)) * ux;
          var raw = mapFn(uu, vv);
          var pr = projectPt(raw[0], raw[1], raw[2], flatN);
          grid[iv][iu] = { p: pr.p, n: pr.n, uv: [tu, tv] };
        }
      }
      for (var rIdx = 0; rIdx < nv - 1; rIdx++) {
        for (var cIdx = 0; cIdx < nu - 1; cIdx++) {
          var a = grid[rIdx][cIdx];
          var b = grid[rIdx][cIdx + 1];
          var c = grid[rIdx + 1][cIdx + 1];
          var dPt = grid[rIdx + 1][cIdx];
          pushTriSmooth(pos, norm, uv, col, a.p, b.p, c.p, a.n, b.n, c.n, a.uv, b.uv, c.uv, colRgb);
          pushTriSmooth(pos, norm, uv, col, a.p, c.p, dPt.p, a.n, c.n, dPt.n, a.uv, c.uv, dPt.uv, colRgb);
        }
      }
    }

    emitFace(sx, sy, hw, hh, [0, 0, 1], function (u, v) { return [u, v, hd]; });
    emitFace(sx, sy, hw, hh, [0, 0, -1], function (u, v) { return [-u, v, -hd]; });
    emitFace(sz, sy, hd, hh, [1, 0, 0], function (u, v) { return [hw, v, -u]; });
    emitFace(sz, sy, hd, hh, [-1, 0, 0], function (u, v) { return [-hw, v, u]; });
    emitFace(sx, sz, hw, hd, [0, 1, 0], function (u, v) { return [u, hh, -v]; });
    emitFace(sx, sz, hw, hd, [0, -1, 0], function (u, v) { return [u, -hh, v]; });

    return { pos: pos, norm: norm, uv: uv, col: col };
  }

  // Surface of Revolution around Y axis (profile = [[r, y], ...] bottom -> top)
  function createLathe(profile, segments, rgb, smooth) {
    var seg = segments || 20;
    var c = rgb || [1, 1, 1];
    var useSmooth = smooth !== false;
    var pos = [], norm = [], uv = [], col = [];
    var nPts = profile.length;
    if (nPts < 2) return { pos: pos, norm: norm, uv: uv, col: col };

    var segNorms = [];
    for (var p = 0; p < nPts - 1; p++) {
      var dr = profile[p + 1][0] - profile[p][0];
      var dy = profile[p + 1][1] - profile[p][1];
      var l = Math.hypot(dr, dy) || 1;
      segNorms.push([dy / l, -dr / l]);
    }

    var ringN0 = [], ringN1 = [];
    var cosCrease = Math.cos(55 * Math.PI / 180);
    for (var s = 0; s < nPts - 1; s++) {
      var sn = segNorms[s];
      var nA = sn, nB = sn;
      if (useSmooth && s > 0) {
        var prev = segNorms[s - 1];
        if (prev[0] * sn[0] + prev[1] * sn[1] > cosCrease) {
          var ax = prev[0] + sn[0], ay = prev[1] + sn[1];
          var al = Math.hypot(ax, ay) || 1;
          nA = [ax / al, ay / al];
        }
      }
      if (useSmooth && s < nPts - 2) {
        var next = segNorms[s + 1];
        if (next[0] * sn[0] + next[1] * sn[1] > cosCrease) {
          var bx = next[0] + sn[0], by = next[1] + sn[1];
          var bl = Math.hypot(bx, by) || 1;
          nB = [bx / bl, by / bl];
        }
      }
      ringN0.push(nA);
      ringN1.push(nB);
    }

    for (var sIdx = 0; sIdx < nPts - 1; sIdx++) {
      var r0 = profile[sIdx][0], y0 = profile[sIdx][1];
      var r1 = profile[sIdx + 1][0], y1 = profile[sIdx + 1][1];
      var v0 = sIdx / (nPts - 1), v1 = (sIdx + 1) / (nPts - 1);
      var nr0 = ringN0[sIdx][0], ny0 = ringN0[sIdx][1];
      var nr1 = ringN1[sIdx][0], ny1 = ringN1[sIdx][1];

      for (var i = 0; i < seg; i++) {
        var a0 = (i / seg) * Math.PI * 2;
        var a1 = ((i + 1) / seg) * Math.PI * 2;
        var ca0 = Math.cos(a0), sa0 = Math.sin(a0);
        var ca1 = Math.cos(a1), sa1 = Math.sin(a1);
        var u0 = i / seg, u1 = (i + 1) / seg;

        var p00 = [r0 * ca0, y0, r0 * sa0];
        var p10 = [r0 * ca1, y0, r0 * sa1];
        var p01 = [r1 * ca0, y1, r1 * sa0];
        var p11 = [r1 * ca1, y1, r1 * sa1];

        var n00 = [nr0 * ca0, ny0, nr0 * sa0];
        var n10 = [nr0 * ca1, ny0, nr0 * sa1];
        var n01 = [nr1 * ca0, ny1, nr1 * sa0];
        var n11 = [nr1 * ca1, ny1, nr1 * sa1];
        if (r0 < 1e-5) { n00 = [0, ny0 >= 0 ? 1 : -1, 0]; n10 = n00; }
        if (r1 < 1e-5) { n01 = [0, ny1 >= 0 ? 1 : -1, 0]; n11 = n01; }

        if (r0 < 1e-5 && r1 > 1e-5) {
          pushTriSmooth(pos, norm, uv, col, p00, p01, p11, n00, n01, n11, [0.5, v0], [u0, v1], [u1, v1], c);
        } else if (r1 < 1e-5 && r0 > 1e-5) {
          pushTriSmooth(pos, norm, uv, col, p10, p00, p01, n10, n00, n01, [u1, v0], [u0, v0], [0.5, v1], c);
        } else if (r0 > 1e-5 && r1 > 1e-5) {
          pushTriSmooth(pos, norm, uv, col, p10, p00, p01, n10, n00, n01, [u1, v0], [u0, v0], [u0, v1], c);
          pushTriSmooth(pos, norm, uv, col, p10, p01, p11, n10, n01, n11, [u1, v0], [u0, v1], [u1, v1], c);
        }
      }
    }
    return { pos: pos, norm: norm, uv: uv, col: col };
  }

  // Smooth Ellipsoid / Sphere / Hemisphere Dome
  function createSphere(rx, ry, rz, segU, segV, rgb, domeOnly) {
    var su = segU || 16, sv = segV || 10;
    var c = rgb || [1, 1, 1];
    var pos = [], norm = [], uv = [], col = [];
    var phiStart = domeOnly ? 0 : -Math.PI / 2;
    var phiSpan = Math.PI / 2 - phiStart;

    function vert(phi, theta) {
      var cp = Math.cos(phi), sp = Math.sin(phi);
      var ct = Math.cos(theta), st = Math.sin(theta);
      var p = [rx * cp * ct, ry * sp, rz * cp * st];
      var nx = (cp * ct) / rx, ny = sp / ry, nz = (cp * st) / rz;
      var nl = Math.hypot(nx, ny, nz) || 1;
      return { p: p, n: [nx / nl, ny / nl, nz / nl] };
    }

    for (var iv = 0; iv < sv; iv++) {
      var phi0 = phiStart + (iv / sv) * phiSpan;
      var phi1 = phiStart + ((iv + 1) / sv) * phiSpan;
      var v0 = iv / sv, v1 = (iv + 1) / sv;
      for (var iu = 0; iu < su; iu++) {
        var th0 = (iu / su) * Math.PI * 2;
        var th1 = ((iu + 1) / su) * Math.PI * 2;
        var u0 = iu / su, u1 = (iu + 1) / su;
        var a = vert(phi0, th1), b = vert(phi0, th0), cV = vert(phi1, th0), dV = vert(phi1, th1);
        pushTriSmooth(pos, norm, uv, col, a.p, b.p, cV.p, a.n, b.n, cV.n, [u1, v0], [u0, v0], [u0, v1], c);
        pushTriSmooth(pos, norm, uv, col, a.p, cV.p, dV.p, a.n, cV.n, dV.n, [u1, v0], [u0, v1], [u1, v1], c);
      }
    }

    if (domeOnly) {
      var dn = [0, -1, 0];
      for (var j = 0; j < su; j++) {
        var t0 = (j / su) * Math.PI * 2;
        var t1 = ((j + 1) / su) * Math.PI * 2;
        pushTriSmooth(pos, norm, uv, col,
          [0, 0, 0], [rx * Math.cos(t0), 0, rz * Math.sin(t0)], [rx * Math.cos(t1), 0, rz * Math.sin(t1)],
          dn, dn, dn, [0.5, 0.5], [1, 0], [0, 0], c);
      }
    }
    return { pos: pos, norm: norm, uv: uv, col: col };
  }

  function sampleBezier(p0, p1, p2, p3, steps) {
    var pts = [];
    var n = Math.max(2, steps || 12);
    for (var i = 0; i <= n; i++) {
      var t = i / n, u = 1 - t;
      var u2 = u * u, t2 = t * t;
      var b0 = u2 * u, b1 = 3 * u2 * t, b2 = 3 * u * t2, b3 = t2 * t;
      pts.push([
        b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
        b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
        b0 * p0[2] + b1 * p1[2] + b2 * p2[2] + b3 * p3[2]
      ]);
    }
    return pts;
  }

  // Smooth Curved 3D Tube along Polyline (Parallel-Transport Frames)
  function createTube(points, radius, radialSegs, rgb, rEnd) {
    var seg = radialSegs || 10;
    var r0 = radius || 0.01;
    var r1 = rEnd !== undefined ? rEnd : r0;
    var c = rgb || [1, 1, 1];
    var pos = [], norm = [], uv = [], col = [];
    var n = points.length;
    if (n < 2) return { pos: pos, norm: norm, uv: uv, col: col };

    function normVec(v) {
      var l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    }
    function cross(a, b) {
      return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    }

    var tangents = [];
    for (var i = 0; i < n; i++) {
      var prev = points[Math.max(0, i - 1)];
      var next = points[Math.min(n - 1, i + 1)];
      tangents.push(normVec([next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]]));
    }

    var up = Math.abs(tangents[0][1]) < 0.92 ? [0, 1, 0] : [1, 0, 0];
    var normals = [normVec(cross(tangents[0], up))];
    var binorms = [normVec(cross(tangents[0], normals[0]))];

    for (var k = 1; k < n; k++) {
      var t = tangents[k];
      var pn = normals[k - 1];
      var dDot = pn[0] * t[0] + pn[1] * t[1] + pn[2] * t[2];
      var proj = [pn[0] - dDot * t[0], pn[1] - dDot * t[1], pn[2] - dDot * t[2]];
      var nn = Math.hypot(proj[0], proj[1], proj[2]) > 1e-5 ? normVec(proj) : normVec(cross(t, binorms[k - 1]));
      normals.push(nn);
      binorms.push(normVec(cross(t, nn)));
    }

    var rings = [];
    var rNorms = [];
    for (var idx = 0; idx < n; idx++) {
      var rad = r0 + (r1 - r0) * (idx / (n - 1));
      var pt = points[idx], N = normals[idx], B = binorms[idx];
      var ring = [], rn = [];
      for (var s = 0; s < seg; s++) {
        var ang = (s / seg) * Math.PI * 2;
        var ca = Math.cos(ang), sa = Math.sin(ang);
        var nx = ca * N[0] + sa * B[0];
        var ny = ca * N[1] + sa * B[1];
        var nz = ca * N[2] + sa * B[2];
        rn.push([nx, ny, nz]);
        ring.push([pt[0] + rad * nx, pt[1] + rad * ny, pt[2] + rad * nz]);
      }
      rings.push(ring);
      rNorms.push(rn);
    }

    for (var j = 0; j < n - 1; j++) {
      var vA = j / (n - 1), vB = (j + 1) / (n - 1);
      for (var s2 = 0; s2 < seg; s2++) {
        var sNext = (s2 + 1) % seg;
        var uA = s2 / seg, uB = (s2 + 1) / seg;
        var a = rings[j][s2], b = rings[j][sNext], cPt = rings[j + 1][sNext], dPt = rings[j + 1][s2];
        var na = rNorms[j][s2], nb = rNorms[j][sNext], nc = rNorms[j + 1][sNext], nd = rNorms[j + 1][s2];
        pushTriSmooth(pos, norm, uv, col, a, b, cPt, na, nb, nc, [uA, vA], [uB, vA], [uB, vB], c);
        pushTriSmooth(pos, norm, uv, col, a, cPt, dPt, na, nc, nd, [uA, vA], [uB, vB], [uA, vB], c);
      }
    }

    var nStart = [-tangents[0][0], -tangents[0][1], -tangents[0][2]];
    var nEnd = tangents[n - 1];
    for (var ec = 0; ec < seg; ec++) {
      var ecN = (ec + 1) % seg;
      pushTriSmooth(pos, norm, uv, col, points[0], rings[0][ecN], rings[0][ec], nStart, nStart, nStart, [0.5, 0.5], [1, 0], [0, 0], c);
      pushTriSmooth(pos, norm, uv, col, points[n - 1], rings[n - 1][ec], rings[n - 1][ecN], nEnd, nEnd, nEnd, [0.5, 0.5], [0, 0], [1, 0], c);
    }
    return { pos: pos, norm: norm, uv: uv, col: col };
  }

  function createQuad(w, h, rgb, uvX, uvY, segX, segY) {
    var hw = w / 2, hh = h / 2;
    var c = rgb || [1, 1, 1];
    var ux = uvX || 1, uy = uvY || 1;
    var sx = segX || 1, sy = segY || 1;
    var pos = [], norm = [], uv = [], col = [];
    for (var iy = 0; iy < sy; iy++) {
      var ty0 = iy / sy, ty1 = (iy + 1) / sy;
      var y0 = -hh + h * ty0, y1 = -hh + h * ty1;
      var v0 = uy * ty0, v1 = uy * ty1;
      for (var ix = 0; ix < sx; ix++) {
        var tx0 = ix / sx, tx1 = (ix + 1) / sx;
        var x0 = -hw + w * tx0, x1 = -hw + w * tx1;
        var u0 = ux * tx0, u1 = ux * tx1;
        pushTri(pos, norm, uv, col, [x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [u0, v0], [u1, v0], [u1, v1], c);
        pushTri(pos, norm, uv, col, [x0, y0, 0], [x1, y1, 0], [x0, y1, 0], [u0, v0], [u1, v1], [u0, v1], c);
      }
    }
    return { pos: pos, norm: norm, uv: uv, col: col };
  }

  function createCurvedQuad(w, h, bulge, segX, segY, rgb) {
    var sx = segX || 6, sy = segY || 6;
    var b = bulge !== undefined ? bulge : 0.008;
    var c = rgb || [1, 1, 1];
    var pos = [], norm = [], uv = [], col = [];
    var grid = new Array(sy + 1);
    for (var iy = 0; iy <= sy; iy++) {
      grid[iy] = new Array(sx + 1);
      var v = iy / sy;
      var y = (v - 0.5) * h;
      var syv = Math.sin(v * Math.PI);
      var cyv = Math.cos(v * Math.PI);
      for (var ix = 0; ix <= sx; ix++) {
        var u = ix / sx;
        var x = (u - 0.5) * w;
        var sxu = Math.sin(u * Math.PI);
        var cxu = Math.cos(u * Math.PI);
        var z = b * sxu * syv;
        var dzdx = (b * Math.PI / w) * cxu * syv;
        var dzdy = (b * Math.PI / h) * sxu * cyv;
        var nx = -dzdx, ny = -dzdy, nz = 1.0;
        var nl = Math.hypot(nx, ny, nz) || 1;
        grid[iy][ix] = { p: [x, y, z], n: [nx / nl, ny / nl, nz / nl], uv: [u, v] };
      }
    }
    for (var r = 0; r < sy; r++) {
      for (var q = 0; q < sx; q++) {
        var v00 = grid[r][q];
        var v10 = grid[r][q + 1];
        var v11 = grid[r + 1][q + 1];
        var v01 = grid[r + 1][q];
        pushTriSmooth(pos, norm, uv, col, v00.p, v10.p, v11.p, v00.n, v10.n, v11.n, v00.uv, v10.uv, v11.uv, c);
        pushTriSmooth(pos, norm, uv, col, v00.p, v11.p, v01.p, v00.n, v11.n, v01.n, v00.uv, v11.uv, v01.uv, c);
      }
    }
    return { pos: pos, norm: norm, uv: uv, col: col };
  }

  function uploadMesh(gl, geom) {
    var count = geom.pos.length / 3;
    if (!gl) {
      return { geom: geom, count: count };
    }
    var posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geom.pos), gl.STATIC_DRAW);

    var normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geom.norm), gl.STATIC_DRAW);

    var uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geom.uv), gl.STATIC_DRAW);

    var colBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geom.col), gl.STATIC_DRAW);

    return {
      geom: geom,
      posBuf: posBuf,
      normBuf: normBuf,
      uvBuf: uvBuf,
      colBuf: colBuf,
      count: count
    };
  }

  // ===== Shaders (Buckshot Roulette Low-Poly Retro Lighting + Bayer 4x4 Dithering) =====
  var MAIN_VS = [
    'attribute vec3 aPos;',
    'attribute vec3 aNorm;',
    'attribute vec2 aUV;',
    'attribute vec3 aCol;',
    'uniform mat4 uModel;',
    'uniform mat4 uViewProj;',
    'varying vec3 vWorldPos;',
    'varying vec3 vNormal;',
    'varying vec2 vUV;',
    'varying vec3 vCol;',
    'void main() {',
    '  vec4 wp = uModel * vec4(aPos, 1.0);',
    '  vWorldPos = wp.xyz;',
    '  vNormal = normalize(mat3(uModel) * aNorm);',
    '  vUV = aUV;',
    '  vCol = aCol;',
    '  gl_Position = uViewProj * wp;',
    '}'
  ].join('\n');

  var MAIN_FS = [
    'precision mediump float;',
    'varying vec3 vWorldPos;',
    'varying vec3 vNormal;',
    'varying vec2 vUV;',
    'varying vec3 vCol;',
    'uniform sampler2D uTex;',
    'uniform vec3 uTint;',
    'uniform float uEmissive;',
    'uniform float uSpec;',
    'uniform float uIsScreen;',
    'uniform float uIsLightCone;',
    'uniform float uHoverBoost;',
    'uniform vec3 uCamPos;',
    'uniform vec3 uLampPos;',
    'uniform vec3 uLampDir;',
    'uniform float uLampIntensity;',
    'uniform vec3 uMonitorPos;',
    'uniform vec3 uMonitorColor;',
    'uniform vec3 uGarlandColor;',
    'uniform float uDegauss;',
    'uniform float uAlpha;',
    'uniform float uTime;',

    'float bayer4(vec2 p) {',
    '  int x = int(mod(p.x, 4.0));',
    '  int y = int(mod(p.y, 4.0));',
    '  int idx = y * 4 + x;',
    '  if (idx == 0) return 0.0 / 16.0;',
    '  if (idx == 1) return 8.0 / 16.0;',
    '  if (idx == 2) return 2.0 / 16.0;',
    '  if (idx == 3) return 10.0 / 16.0;',
    '  if (idx == 4) return 12.0 / 16.0;',
    '  if (idx == 5) return 4.0 / 16.0;',
    '  if (idx == 6) return 14.0 / 16.0;',
    '  if (idx == 7) return 6.0 / 16.0;',
    '  if (idx == 8) return 3.0 / 16.0;',
    '  if (idx == 9) return 11.0 / 16.0;',
    '  if (idx == 10) return 1.0 / 16.0;',
    '  if (idx == 11) return 9.0 / 16.0;',
    '  if (idx == 12) return 15.0 / 16.0;',
    '  if (idx == 13) return 7.0 / 16.0;',
    '  if (idx == 14) return 13.0 / 16.0;',
    '  return 5.0 / 16.0;',
    '}',

    'void main() {',
    '  vec2 uv = vUV;',
    '  vec2 sampleUv = uv;',
    '  float crtMask = 1.0;',
    '  if (uIsScreen > 0.5) {',
    '    // Delicate CRT glass barrel distortion',
    '    vec2 cc = uv - 0.5;',
    '    float r2 = dot(cc, cc);',
    '    sampleUv = 0.5 + cc * (1.0 + 0.055 * r2);',
    '    if (sampleUv.x < 0.0 || sampleUv.x > 1.0 || sampleUv.y < 0.0 || sampleUv.y > 1.0) {',
    '      crtMask = 0.0;',
    '    }',
    '    sampleUv = clamp(sampleUv, 0.001, 0.999);',
    '  }',
    '  vec3 base;',
    '  float texAlpha = 1.0;',
    '  if (uIsScreen > 0.5 && uDegauss > 0.005) {',
    '    vec2 dc = sampleUv - 0.5;',
    '    float dLen = length(dc);',
    '    float wave = sin(dLen * 22.0 - uTime * 34.0) * uDegauss * 0.022;',
    '    vec2 wUv = clamp(sampleUv + dc * wave, 0.001, 0.999);',
    '    float ca = uDegauss * 0.014;',
    '    float tr = texture2D(uTex, clamp(wUv + vec2(ca, 0.0), 0.001, 0.999)).r;',
    '    float tg = texture2D(uTex, wUv).g;',
    '    float tb = texture2D(uTex, clamp(wUv - vec2(ca, ca * 0.5), 0.001, 0.999)).b;',
    '    base = vec3(tr, tg, tb) * vCol * uTint;',
    '  } else {',
    '    vec4 tex = texture2D(uTex, sampleUv);',
    '    base = tex.rgb * vCol * uTint;',
    '    texAlpha = tex.a;',
    '  }',
    '  vec3 N = normalize(vNormal);',
    '  vec3 V = normalize(uCamPos - vWorldPos);',
    '  vec3 lit;',
    '  float finalAlpha = uAlpha * texAlpha;',
    '  if (uIsScreen > 0.5) {',
    '    // Self-lit CRT screen with scanlines, subtle RGB phosphor triad, curved glass glare & vignette',
    '    float scan = 0.95 + 0.05 * sin(sampleUv.y * 280.0 * 3.14159);',
    '    float triad = mod(gl_FragCoord.x, 3.0);',
    '    vec3 phosphor = vec3(',
    '      triad < 1.0 ? 1.04 : 0.96,',
    '      (triad >= 1.0 && triad < 2.0) ? 1.04 : 0.96,',
    '      triad >= 2.0 ? 1.04 : 0.96',
    '    );',
    '    vec2 centered = (sampleUv - 0.5) * 2.0;',
    '    float vig = 1.0 - dot(centered, centered) * 0.11;',
    '    vec3 glassN = normalize(N + vec3((sampleUv.x - 0.5) * 0.24, (sampleUv.y - 0.5) * 0.18, 0.0));',
    '    vec3 lampL = normalize(uLampPos - vWorldPos);',
    '    vec3 lampH = normalize(V + lampL);',
    '    float lampGlare = pow(max(dot(glassN, lampH), 0.0), 20.0) * uLampIntensity * 0.22;',
    '    float sheen = smoothstep(0.19, 0.0, abs((sampleUv.x * 0.85 + sampleUv.y * 0.55) - 0.58 + V.x * 0.12)) * 0.052;',
    '    lit = base * phosphor * (0.14 + 0.92 * uEmissive) * scan * vig * crtMask',
    '        + vec3(0.82, 0.90, 1.0) * sheen * crtMask',
    '        + vec3(1.0, 0.86, 0.56) * lampGlare * crtMask;',
    '  } else if (uAlpha < 0.98 || uIsLightCone > 0.5) {',
    '    // Volumetric translucent light cones, additive light pools, shadows, frost, tulle & glass',
    '    lit = base * (0.35 + uEmissive);',
    '    if (uIsLightCone > 0.5) {',
    '      float vFade = smoothstep(0.0, 0.62, vUV.y) * (1.0 - smoothstep(0.88, 1.0, vUV.y));',
    '      float eFade = pow(max(abs(dot(N, V)), 0.0001), 1.45);',
    '      finalAlpha *= vFade * eFade;',
    '    } else if (uSpec > 0.005) {',
    '      vec3 lDirT = normalize(uLampPos - vWorldPos);',
    '      vec3 hLampT = normalize(V + lDirT);',
    '      float specT = pow(max(dot(N, hLampT), 0.0001), 36.0) * uLampIntensity * uSpec;',
    '      vec3 wDirT = normalize(vec3(-2.30, 1.50, -0.45) - vWorldPos);',
    '      float rimT = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.4) * (dot(N, wDirT) * 0.5 + 0.5) * uSpec;',
    '      lit += vec3(1.0, 0.90, 0.72) * specT * 0.68 + vec3(0.45, 0.62, 0.95) * rimT * 0.36;',
    '    }',
    '  } else {',
    '    // Cozy evening ambient hemisphere (dark Soviet apartment, still readable)',
    '    float hemi = N.y * 0.5 + 0.5;',
    '    vec3 ambient = mix(vec3(0.16, 0.12, 0.10), vec3(0.24, 0.21, 0.28), hemi);',
    '    // Window evening moonlight + distant streetlamp fill from left wall',
    '    vec3 wVec = vec3(-2.30, 1.50, -0.45) - vWorldPos;',
    '    float wDist = length(wVec);',
    '    vec3 wDir = wVec / max(wDist, 0.001);',
    '    float wDiff = max(dot(N, wDir), 0.0);',
    '    float wAtt = 1.0 / (1.0 + 0.28 * wDist + 0.14 * wDist * wDist);',
    '    vec3 winLight = vec3(0.32, 0.37, 0.54) * (0.28 + 0.72 * wDiff) * wAtt;',
    '    // Warm golden Desk Lamp spotlight + bounce point light',
    '    vec3 lVec = uLampPos - vWorldPos;',
    '    float lDist = length(lVec);',
    '    vec3 lDir = lVec / max(lDist, 0.001);',
    '    float lDiff = max(dot(N, lDir), 0.0);',
    '    float spotCos = dot(-lDir, normalize(uLampDir));',
    '    float spot = smoothstep(0.08, 0.72, spotCos);',
    '    float lAtt = 1.0 / (1.0 + 0.65 * lDist + 0.55 * lDist * lDist);',
    '    vec3 lampLight = vec3(1.42, 0.94, 0.46) * uLampIntensity * lAtt * (0.36 + 0.95 * spot) * (0.25 + 0.75 * lDiff);',
    '    // CRT Monitor forward glow onto desk, keyboard & speakers',
    '    vec3 mVec = uMonitorPos - vWorldPos;',
    '    float mDist = length(mVec);',
    '    vec3 mDir = mVec / max(mDist, 0.001);',
    '    float mDiff = max(dot(N, mDir), 0.0);',
    '    float mForward = smoothstep(-0.2, 0.65, dot(-mDir, vec3(0.0, 0.0, 1.0)));',
    '    float mAtt = 1.0 / (1.0 + 1.4 * mDist + 1.6 * mDist * mDist);',
    '    vec3 monLight = uMonitorColor * mAtt * (0.25 + 0.75 * mForward) * (0.35 + 0.65 * mDiff);',
    '    // Positionally attenuated Soviet festive garland glow near back wall (z=-1.3) & window (x=-2.35)',
    '    float dBack = length(vec2(vWorldPos.z + 1.30, (vWorldPos.y - 2.22) * 0.75));',
    '    float dWinG = length(vec2(vWorldPos.x + 2.35, (vWorldPos.y - 2.22) * 0.75));',
    '    float gAttBack = (1.0 / (1.0 + 1.15 * dBack + 0.95 * dBack * dBack)) * (1.0 - smoothstep(0.85, 1.90, abs(vWorldPos.x)));',
    '    float gAttWin  = (1.0 / (1.0 + 1.15 * dWinG + 0.95 * dWinG * dWinG)) * (1.0 - smoothstep(0.45, 1.40, abs(vWorldPos.z + 0.45)));',
    '    float gPos = max(gAttBack, gAttWin);',
    '    float gInside = smoothstep(-2.85, -2.42, vWorldPos.x);',
    '    vec3 garLight = uGarlandColor * gInside * (0.03 + (0.36 + 0.16 * hemi) * gPos);',
    '    vec3 totalLight = ambient + winLight + lampLight + monLight + garLight;',
    '    lit = base * totalLight + base * uEmissive;',
    '    // Per-node Blinn-Phong specular (lamp + monitor) & cool window Fresnel-rim',
    '    if (uSpec > 0.005) {',
    '      float shininess = mix(18.0, 56.0, uSpec);',
    '      vec3 hLamp = normalize(V + lDir);',
    '      float sLamp = pow(max(dot(N, hLamp), 0.0001), shininess) * uLampIntensity * lAtt * (0.45 + 0.75 * spot);',
    '      vec3 hMon = normalize(V + mDir);',
    '      float sMon = pow(max(dot(N, hMon), 0.0001), shininess * 0.75) * mAtt * (0.30 + 0.70 * mForward);',
    '      float fresnelRim = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.8);',
    '      float winFacing = smoothstep(-0.35, 0.75, dot(N, wDir));',
    '      vec3 specCol = vec3(1.0, 0.86, 0.58) * sLamp * 0.78',
    '                   + uMonitorColor * sMon * 0.55',
    '                   + vec3(0.42, 0.58, 0.92) * fresnelRim * winFacing * wAtt * 0.52;',
    '      lit += specCol * uSpec;',
    '    }',
    '    if (uHoverBoost > 0.01) {',
    '      float fresnel = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.2);',
    '      float hoverPulse = 0.86 + 0.14 * sin(uTime * 5.2);',
    '      vec3 rimCol = vec3(1.0, 0.78, 0.36) * fresnel * 0.72;',
    '      lit += (vec3(0.12, 0.09, 0.05) + rimCol) * uHoverBoost * hoverPulse;',
    '    }',
    '    // Split depth fog: warm plum-amber inside room vs frosty indigo-blue outside window',
    '    float camDist = length(uCamPos - vWorldPos);',
    '    float outsideT = 1.0 - smoothstep(-3.2, -2.45, vWorldPos.x);',
    '    vec3 fogColor = mix(vec3(0.09, 0.065, 0.10), vec3(0.10, 0.16, 0.30), outsideT);',
    '    float fog = clamp((camDist - 2.35) / mix(3.8, 9.5, outsideT), 0.0, mix(0.40, 0.38, outsideT));',
    '    lit = mix(lit, fogColor, fog);',
    '    // Soft tone-mapping before Buckshot Roulette ordered Bayer 4x4 dithering',
    '    lit = max(lit, vec3(0.0));',
    '    lit = lit / (1.0 + lit * 0.28);',
    '    float d = (bayer4(gl_FragCoord.xy) - 0.5) / 42.0;',
    '    lit = floor(clamp(lit + d, 0.0, 1.0) * 42.0 + 0.5) / 42.0;',
    '  }',
    '  gl_FragColor = vec4(clamp(lit, 0.0, 1.0), finalAlpha);',
    '}'
  ].join('\n');

  var PICK_VS = [
    'attribute vec3 aPos;',
    'uniform mat4 uModel;',
    'uniform mat4 uViewProj;',
    'void main() {',
    '  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);',
    '}'
  ].join('\n');

  var PICK_FS = [
    'precision mediump float;',
    'uniform vec3 uPickColor;',
    'void main() {',
    '  gl_FragColor = vec4(uPickColor, 1.0);',
    '}'
  ].join('\n');

  function compileShader(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(sh));
      return null;
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    var vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    var fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  // ===== Canvas2D Low-Poly Software 3D Rasterizer Fallback (when WebGL is unavailable) =====
  function createSoftwareRenderer(canvas) {
    var ctx = canvas.getContext('2d');
    var NEAR_W = 0.06;

    function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
    function smoothstep(e0, e1, x) {
      var t = clamp01((x - e0) / (e1 - e0));
      return t * t * (3 - 2 * t);
    }

    function resize() {
      var w = window.innerWidth || 1280;
      var h = window.innerHeight || 720;
      var targetH = Math.max(440, Math.min(540, Math.round(h * 0.65)));
      var targetW = Math.max(600, Math.round(targetH * (w / h)));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.imageSmoothingEnabled = false;
      return { width: targetW, height: targetH, aspect: w / h };
    }

    function clipNear(verts) {
      var out = [];
      var len = verts.length;
      for (var i = 0; i < len; i++) {
        var cur = verts[i];
        var prev = verts[(i + len - 1) % len];
        var curIn = cur[6] >= NEAR_W;
        var prevIn = prev[6] >= NEAR_W;
        if (curIn !== prevIn) {
          var t = (NEAR_W - prev[6]) / (cur[6] - prev[6]);
          var inter = new Array(9);
          for (var k = 0; k < 9; k++) inter[k] = prev[k] + (cur[k] - prev[k]) * t;
          out.push(inter);
        }
        if (curIn) out.push(cur);
      }
      return out;
    }

    function computeLight(wpX, wpY, wpZ, nx, ny, nz, env, node) {
      if (node.isScreen) {
        var b = 0.14 + 0.90 * (node.emissive || 0);
        return { r: b, g: b, b: b, lampAdd: 0, monAdd: 0 };
      }
      var hemi = ny * 0.5 + 0.5;
      var ar = 0.16 + (0.24 - 0.16) * hemi;
      var ag = 0.12 + (0.21 - 0.12) * hemi;
      var ab = 0.10 + (0.28 - 0.10) * hemi;

      // Left window evening fill
      var wx = -2.30 - wpX, wy = 1.50 - wpY, wz = -0.45 - wpZ;
      var wd = Math.hypot(wx, wy, wz) || 0.001;
      var wDiff = Math.max(0, (nx * wx + ny * wy + nz * wz) / wd);
      var wAtt = 1.0 / (1.0 + 0.28 * wd + 0.14 * wd * wd);
      var wFac = (0.28 + 0.72 * wDiff) * wAtt;
      var lr = ar + 0.32 * wFac;
      var lg = ag + 0.37 * wFac;
      var lb = ab + 0.54 * wFac;

      // Desk lamp spotlight + bounce
      var lampAdd = 0;
      if (env.lampIntensity > 0.005) {
        var lx = env.lampPos[0] - wpX, ly = env.lampPos[1] - wpY, lz = env.lampPos[2] - wpZ;
        var ld = Math.hypot(lx, ly, lz) || 0.001;
        var ldx = lx / ld, ldy = ly / ld, ldz = lz / ld;
        var lDiff = Math.max(0, nx * ldx + ny * ldy + nz * ldz);
        var dLen = Math.hypot(env.lampDir[0], env.lampDir[1], env.lampDir[2]) || 1;
        var spotCos = -(ldx * env.lampDir[0] + ldy * env.lampDir[1] + ldz * env.lampDir[2]) / dLen;
        var spot = smoothstep(0.08, 0.72, spotCos);
        var lAtt = 1.0 / (1.0 + 0.65 * ld + 0.55 * ld * ld);
        var lf = env.lampIntensity * lAtt * (0.36 + 0.95 * spot) * (0.25 + 0.75 * lDiff);
        lr += 1.42 * lf;
        lg += 0.94 * lf;
        lb += 0.46 * lf;
        lampAdd = lf;
      }

      // CRT monitor forward glow
      var monAdd = 0;
      var mc = env.monitorColor;
      if (mc[0] + mc[1] + mc[2] > 0.01) {
        var mx = env.monitorPos[0] - wpX, my = env.monitorPos[1] - wpY, mz = env.monitorPos[2] - wpZ;
        var md = Math.hypot(mx, my, mz) || 0.001;
        var mdx = mx / md, mdy = my / md, mdz = mz / md;
        var mDiff = Math.max(0, nx * mdx + ny * mdy + nz * mdz);
        var mFwd = smoothstep(-0.2, 0.65, -mdz);
        var mAtt = 1.0 / (1.0 + 1.4 * md + 1.6 * md * md);
        var mf = mAtt * (0.25 + 0.75 * mFwd) * (0.35 + 0.65 * mDiff);
        lr += mc[0] * mf;
        lg += mc[1] * mf;
        lb += mc[2] * mf;
        monAdd = mf * (mc[0] + mc[1] + mc[2]) * 0.33;
      }

      // Positionally attenuated Soviet garland gentle ambient fill
      if (env.garlandColor) {
        var dBack = Math.hypot(wpZ + 1.30, (wpY - 2.22) * 0.75);
        var dWinG = Math.hypot(wpX + 2.35, (wpY - 2.22) * 0.75);
        var gAttBack = (1.0 / (1.0 + 1.15 * dBack + 0.95 * dBack * dBack)) * (1.0 - smoothstep(0.85, 1.90, Math.abs(wpX)));
        var gAttWin = (1.0 / (1.0 + 1.15 * dWinG + 0.95 * dWinG * dWinG)) * (1.0 - smoothstep(0.45, 1.40, Math.abs(wpZ + 0.45)));
        var gPos = Math.max(gAttBack, gAttWin);
        var gInside = smoothstep(-2.85, -2.42, wpX);
        var gFac = gInside * (0.03 + (0.36 + 0.16 * hemi) * gPos);
        lr += env.garlandColor[0] * gFac;
        lg += env.garlandColor[1] * gFac;
        lb += env.garlandColor[2] * gFac;
      }

      var em = node.emissive || 0;
      lr += em; lg += em; lb += em;
      if (env.hoveredKey && node.hoverGroup === env.hoveredKey) {
        lr += 0.22; lg += 0.18; lb += 0.10;
      }
      return { r: lr, g: lg, b: lb, lampAdd: lampAdd, monAdd: monAdd };
    }

    function bloatTri(p0, p1, p2, px) {
      var cx = (p0[0] + p1[0] + p2[0]) / 3;
      var cy = (p0[1] + p1[1] + p2[1]) / 3;
      function exp(p) {
        var dx = p[0] - cx, dy = p[1] - cy;
        var l = Math.hypot(dx, dy) || 1;
        return [p[0] + (dx / l) * px, p[1] + (dy / l) * px];
      }
      return [exp(p0), exp(p1), exp(p2)];
    }

    function drawTexturedTri(swCanvas, swScale, s0, s1, s2, uv0, uv1, uv2, light, isScreen, tint, vcol, alpha) {
      var tw = swCanvas.width, th = swCanvas.height;
      var u0 = (uv0[0] / swScale) * tw, v0 = (1 - uv0[1] / swScale) * th;
      var u1 = (uv1[0] / swScale) * tw, v1 = (1 - uv1[1] / swScale) * th;
      var u2 = (uv2[0] / swScale) * tw, v2 = (1 - uv2[1] / swScale) * th;

      var du1 = u1 - u0, dv1 = v1 - v0;
      var du2 = u2 - u0, dv2 = v2 - v0;
      var det = du1 * dv2 - du2 * dv1;
      if (Math.abs(det) < 1e-4) return;
      var inv = 1 / det;
      var dx1 = s1[0] - s0[0], dy1 = s1[1] - s0[1];
      var dx2 = s2[0] - s0[0], dy2 = s2[1] - s0[1];

      var a = (dx1 * dv2 - dx2 * dv1) * inv;
      var c = (dx2 * du1 - dx1 * du2) * inv;
      var e = s0[0] - a * u0 - c * v0;
      var b = (dy1 * dv2 - dy2 * dv1) * inv;
      var d = (dy2 * du1 - dy1 * du2) * inv;
      var f = s0[1] - b * u0 - d * v0;

      var bp = bloatTri(s0, s1, s2, 0.55);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bp[0][0], bp[0][1]);
      ctx.lineTo(bp[1][0], bp[1][1]);
      ctx.lineTo(bp[2][0], bp[2][1]);
      ctx.closePath();
      ctx.clip();

      ctx.save();
      ctx.transform(a, b, c, d, e, f);
      ctx.drawImage(swCanvas, 0, 0);
      ctx.restore();

      // Skip opaque lighting tint overlays on alpha-blended decals (contact shadows, frost)
      if (alpha === undefined || alpha >= 0.99) {
        var avgL = (light.r + light.g + light.b) / 3;
        var tMul = ((tint[0] * vcol[0]) + (tint[1] * vcol[1]) + (tint[2] * vcol[2])) / 3;
        var bright = avgL * tMul;
        var cw = canvas.width, ch = canvas.height;
        if (isScreen) {
          if (bright < 0.98) {
            ctx.fillStyle = 'rgba(8, 12, 12,' + clamp01(1 - bright).toFixed(3) + ')';
            ctx.fillRect(0, 0, cw, ch);
          }
        } else {
          if (bright < 0.99) {
            ctx.fillStyle = 'rgba(13, 10, 18,' + clamp01(1 - bright * 0.96).toFixed(3) + ')';
            ctx.fillRect(0, 0, cw, ch);
          }
          if (light.lampAdd > 0.04) {
            ctx.fillStyle = 'rgba(255, 188, 92,' + clamp01(light.lampAdd * 0.34).toFixed(3) + ')';
            ctx.fillRect(0, 0, cw, ch);
          }
          if (light.monAdd > 0.04) {
            ctx.fillStyle = 'rgba(85, 165, 255,' + clamp01(light.monAdd * 0.28).toFixed(3) + ')';
            ctx.fillRect(0, 0, cw, ch);
          }
        }
      }
      ctx.restore();
    }

    function render(nodes, viewProj, env) {
      var W = canvas.width, H = canvas.height;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#0f0b13';
      ctx.fillRect(0, 0, W, H);

      var tris = [];
      var cam = env.camPos;

      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n.visible === false || n.pickOnly || !n.mesh || !n.mesh.geom) continue;
        var g = n.mesh.geom;
        var m = n.matrix;
        var tint = n.tint || [1, 1, 1];
        var swTex = (n.texture && n.texture.swCanvas && n.texture.swCanvas.width > 4 && !n.texture.swFlat) ? n.texture : null;
        var layer = n.sortLayer !== undefined ? n.sortLayer : 2;

        for (var v = 0; v < g.pos.length; v += 9) {
          // Average the 3 vertex normals for smooth shading on curved surfaces
          var lnx = g.norm[v] + g.norm[v + 3] + g.norm[v + 6];
          var lny = g.norm[v + 1] + g.norm[v + 4] + g.norm[v + 7];
          var lnz = g.norm[v + 2] + g.norm[v + 5] + g.norm[v + 8];
          var wnx = m[0] * lnx + m[4] * lny + m[8] * lnz;
          var wny = m[1] * lnx + m[5] * lny + m[9] * lnz;
          var wnz = m[2] * lnx + m[6] * lny + m[10] * lnz;
          var nl = Math.hypot(wnx, wny, wnz) || 1;
          wnx /= nl; wny /= nl; wnz /= nl;

          var poly = [];
          var cx = 0, cy = 0, cz = 0;
          for (var k = 0; k < 3; k++) {
            var pi = v + k * 3;
            var ui = (v / 3 + k) * 2;
            var lx = g.pos[pi], ly = g.pos[pi + 1], lz = g.pos[pi + 2];
            var wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12];
            var wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
            var wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
            cx += wx; cy += wy; cz += wz;
            var cp = transformVec4(viewProj, wx, wy, wz, 1);
            poly.push([wx, wy, wz, cp[0], cp[1], cp[2], cp[3], g.uv[ui], g.uv[ui + 1]]);
          }
          cx /= 3; cy /= 3; cz /= 3;

          // Backface cull in world space
          if (!n.doubleSided) {
            if (wnx * (cam[0] - cx) + wny * (cam[1] - cy) + wnz * (cam[2] - cz) <= 0) continue;
          }

          var clipped = clipNear(poly);
          if (clipped.length < 3) continue;

          var vcol = [g.col[v], g.col[v + 1], g.col[v + 2]];
          var light = computeLight(cx, cy, cz, wnx, wny, wnz, env, n);

          for (var cIdx = 1; cIdx < clipped.length - 1; cIdx++) {
            var a = clipped[0], b = clipped[cIdx], c = clipped[cIdx + 1];
            var s0 = [(a[3] / a[6] * 0.5 + 0.5) * W, (0.5 - a[4] / a[6] * 0.5) * H];
            var s1 = [(b[3] / b[6] * 0.5 + 0.5) * W, (0.5 - b[4] / b[6] * 0.5) * H];
            var s2 = [(c[3] / c[6] * 0.5 + 0.5) * W, (0.5 - c[4] / c[6] * 0.5) * H];
            // Skip completely off-screen triangles
            if ((s0[0] < -40 && s1[0] < -40 && s2[0] < -40) ||
                (s0[0] > W + 40 && s1[0] > W + 40 && s2[0] > W + 40) ||
                (s0[1] < -40 && s1[1] < -40 && s2[1] < -40) ||
                (s0[1] > H + 40 && s1[1] > H + 40 && s2[1] > H + 40)) continue;

            var depth = (a[6] + b[6] + c[6]) / 3;
            tris.push({
              layer: layer,
              depth: depth,
              s0: s0, s1: s1, s2: s2,
              uv0: [a[7], a[8]], uv1: [b[7], b[8]], uv2: [c[7], c[8]],
              swTex: swTex,
              light: light,
              isScreen: n.isScreen,
              additive: !!n.additive,
              isLightCone: !!n.isLightCone,
              alpha: n.alpha !== undefined ? n.alpha : 1.0,
              tint: tint,
              vcol: vcol
            });
          }
        }
      }

      // Layered Painter's depth sort (layer ascending, then depth far -> near)
      tris.sort(function (a, b) {
        if (a.layer !== b.layer) return a.layer - b.layer;
        return b.depth - a.depth;
      });

      for (var t = 0; t < tris.length; t++) {
        var tr = tris[t];
        var prevAlpha = ctx.globalAlpha;
        var prevComp = ctx.globalCompositeOperation;
        var drawAlpha = tr.alpha;
        if (tr.isLightCone) drawAlpha *= 0.48;
        if (tr.additive) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = clamp01(drawAlpha * 0.65);
        } else if (drawAlpha < 0.99) {
          ctx.globalAlpha = drawAlpha;
        }
        if (tr.swTex) {
          drawTexturedTri(tr.swTex.swCanvas, tr.swTex.swScale, tr.s0, tr.s1, tr.s2, tr.uv0, tr.uv1, tr.uv2, tr.light, tr.isScreen, tr.tint, tr.vcol, drawAlpha);
        } else {
          var cr = Math.round(clamp01(tr.vcol[0] * tr.tint[0] * tr.light.r) * 255);
          var cg = Math.round(clamp01(tr.vcol[1] * tr.tint[1] * tr.light.g) * 255);
          var cb = Math.round(clamp01(tr.vcol[2] * tr.tint[2] * tr.light.b) * 255);
          var fillCol = 'rgb(' + cr + ',' + cg + ',' + cb + ')';
          ctx.fillStyle = fillCol;
          ctx.strokeStyle = fillCol;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(tr.s0[0], tr.s0[1]);
          ctx.lineTo(tr.s1[0], tr.s1[1]);
          ctx.lineTo(tr.s2[0], tr.s2[1]);
          ctx.closePath();
          ctx.fill();
          if (drawAlpha >= 0.99 && !tr.additive) ctx.stroke();
        }
        if (tr.additive) ctx.globalCompositeOperation = prevComp;
        if (drawAlpha < 0.99 || tr.additive) ctx.globalAlpha = prevAlpha;
      }
    }

    function pointInTri(px, py, a, b, c) {
      var v0x = c[0] - a[0], v0y = c[1] - a[1];
      var v1x = b[0] - a[0], v1y = b[1] - a[1];
      var v2x = px - a[0], v2y = py - a[1];
      var dot00 = v0x * v0x + v0y * v0y;
      var dot01 = v0x * v1x + v0y * v1y;
      var dot02 = v0x * v2x + v0y * v2y;
      var dot11 = v1x * v1x + v1y * v1y;
      var dot12 = v1x * v2x + v1y * v2y;
      var denom = dot00 * dot11 - dot01 * dot01;
      if (Math.abs(denom) < 1e-6) return false;
      var inv = 1 / denom;
      var u = (dot11 * dot02 - dot01 * dot12) * inv;
      var v = (dot00 * dot12 - dot01 * dot02) * inv;
      return u >= 0 && v >= 0 && u + v <= 1;
    }

    function pickAt(nodes, idToKey, viewProj, clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      var W = canvas.width, H = canvas.height;
      var px = ((clientX - rect.left) / rect.width) * W;
      var py = ((clientY - rect.top) / rect.height) * H;
      if (px < 0 || px > W || py < 0 || py > H) return null;

      var bestDepth = Infinity;
      var bestId = 0;

      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n.visible === false || n.noPick || !n.mesh || !n.mesh.geom) continue;
        if (!n.pickId && ((n.alpha !== undefined && n.alpha < 0.99) || n.sortLayer < 0)) continue;
        var g = n.mesh.geom;
        var m = n.matrix;
        var id = n.pickId || 0;

        for (var v = 0; v < g.pos.length; v += 9) {
          var poly = [];
          for (var k = 0; k < 3; k++) {
            var pi = v + k * 3;
            var lx = g.pos[pi], ly = g.pos[pi + 1], lz = g.pos[pi + 2];
            var wx = m[0] * lx + m[4] * ly + m[8] * lz + m[12];
            var wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
            var wz = m[2] * lx + m[6] * ly + m[10] * lz + m[14];
            var cp = transformVec4(viewProj, wx, wy, wz, 1);
            poly.push([wx, wy, wz, cp[0], cp[1], cp[2], cp[3], 0, 0]);
          }
          var clipped = clipNear(poly);
          if (clipped.length < 3) continue;
          for (var cIdx = 1; cIdx < clipped.length - 1; cIdx++) {
            var a = clipped[0], b = clipped[cIdx], c = clipped[cIdx + 1];
            var s0 = [(a[3] / a[6] * 0.5 + 0.5) * W, (0.5 - a[4] / a[6] * 0.5) * H];
            var s1 = [(b[3] / b[6] * 0.5 + 0.5) * W, (0.5 - b[4] / b[6] * 0.5) * H];
            var s2 = [(c[3] / c[6] * 0.5 + 0.5) * W, (0.5 - c[4] / c[6] * 0.5) * H];
            // Fast 2D AABB rejection before barycentric check
            if (px < Math.min(s0[0], s1[0], s2[0]) || px > Math.max(s0[0], s1[0], s2[0]) ||
                py < Math.min(s0[1], s1[1], s2[1]) || py > Math.max(s0[1], s1[1], s2[1])) continue;
            if (pointInTri(px, py, s0, s1, s2)) {
              var depth = (a[6] + b[6] + c[6]) / 3;
              if (depth < bestDepth) {
                bestDepth = depth;
                bestId = id;
              }
            }
          }
        }
      }
      return bestId > 0 ? (idToKey[bestId] || null) : null;
    }

    return {
      gl: null,
      resize: resize,
      render: render,
      pickAt: pickAt
    };
  }

  function createRenderer(canvas) {
    var glOpts = {
      alpha: false,
      antialias: false,
      depth: true,
      preserveDrawingBuffer: false
    };
    var gl = null;
    try {
      gl = canvas.getContext('webgl', glOpts) || canvas.getContext('experimental-webgl', glOpts);
    } catch (e) {
      gl = null;
    }
    if (!gl) {
      return createSoftwareRenderer(canvas);
    }

    var mainProg = createProgram(gl, MAIN_VS, MAIN_FS);
    var pickProg = createProgram(gl, PICK_VS, PICK_FS);
    if (!mainProg || !pickProg) {
      return createSoftwareRenderer(canvas);
    }

    var mainLoc = {
      aPos: gl.getAttribLocation(mainProg, 'aPos'),
      aNorm: gl.getAttribLocation(mainProg, 'aNorm'),
      aUV: gl.getAttribLocation(mainProg, 'aUV'),
      aCol: gl.getAttribLocation(mainProg, 'aCol'),
      uModel: gl.getUniformLocation(mainProg, 'uModel'),
      uViewProj: gl.getUniformLocation(mainProg, 'uViewProj'),
      uTex: gl.getUniformLocation(mainProg, 'uTex'),
      uTint: gl.getUniformLocation(mainProg, 'uTint'),
      uEmissive: gl.getUniformLocation(mainProg, 'uEmissive'),
      uSpec: gl.getUniformLocation(mainProg, 'uSpec'),
      uIsScreen: gl.getUniformLocation(mainProg, 'uIsScreen'),
      uIsLightCone: gl.getUniformLocation(mainProg, 'uIsLightCone'),
      uHoverBoost: gl.getUniformLocation(mainProg, 'uHoverBoost'),
      uCamPos: gl.getUniformLocation(mainProg, 'uCamPos'),
      uLampPos: gl.getUniformLocation(mainProg, 'uLampPos'),
      uLampDir: gl.getUniformLocation(mainProg, 'uLampDir'),
      uLampIntensity: gl.getUniformLocation(mainProg, 'uLampIntensity'),
      uMonitorPos: gl.getUniformLocation(mainProg, 'uMonitorPos'),
      uMonitorColor: gl.getUniformLocation(mainProg, 'uMonitorColor'),
      uGarlandColor: gl.getUniformLocation(mainProg, 'uGarlandColor'),
      uDegauss: gl.getUniformLocation(mainProg, 'uDegauss'),
      uAlpha: gl.getUniformLocation(mainProg, 'uAlpha'),
      uTime: gl.getUniformLocation(mainProg, 'uTime')
    };

    var pickLoc = {
      aPos: gl.getAttribLocation(pickProg, 'aPos'),
      uModel: gl.getUniformLocation(pickProg, 'uModel'),
      uViewProj: gl.getUniformLocation(pickProg, 'uViewProj'),
      uPickColor: gl.getUniformLocation(pickProg, 'uPickColor')
    };

    // Offscreen GPU Color-ID picking framebuffer
    var pickW = 320, pickH = 180;
    var pickFBO = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, pickFBO);

    var pickTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, pickTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pickW, pickH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pickTex, 0);

    var pickDepth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, pickDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, pickW, pickH);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, pickDepth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    var pickPixel = new Uint8Array(4);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    function resize() {
      var w = window.innerWidth || 1280;
      var h = window.innerHeight || 720;
      // Crisp Buckshot Roulette retro pixel internal height (~580px)
      var targetH = Math.max(460, Math.min(640, Math.round(h * 0.72)));
      var targetW = Math.max(640, Math.round(targetH * (w / h)));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      return { width: targetW, height: targetH, aspect: w / h };
    }

    function render(nodes, viewProj, env) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0.06, 0.045, 0.075, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(mainProg);
      gl.uniformMatrix4fv(mainLoc.uViewProj, false, viewProj);
      gl.uniform3fv(mainLoc.uCamPos, env.camPos);
      gl.uniform3fv(mainLoc.uLampPos, env.lampPos);
      gl.uniform3fv(mainLoc.uLampDir, env.lampDir);
      gl.uniform1f(mainLoc.uLampIntensity, env.lampIntensity);
      gl.uniform3fv(mainLoc.uMonitorPos, env.monitorPos);
      gl.uniform3fv(mainLoc.uMonitorColor, env.monitorColor);
      gl.uniform3fv(mainLoc.uGarlandColor, env.garlandColor || [0, 0, 0]);
      gl.uniform1f(mainLoc.uDegauss, env.degauss || 0);
      gl.uniform1f(mainLoc.uTime, env.time);
      gl.uniform1i(mainLoc.uTex, 0);

      function drawSingleNode(n) {
        if (n.doubleSided) gl.disable(gl.CULL_FACE);
        else gl.enable(gl.CULL_FACE);

        gl.uniformMatrix4fv(mainLoc.uModel, false, n.matrix);
        gl.uniform3fv(mainLoc.uTint, n.tint || [1, 1, 1]);
        gl.uniform1f(mainLoc.uEmissive, n.emissive || 0);
        gl.uniform1f(mainLoc.uSpec, n.spec || 0);
        gl.uniform1f(mainLoc.uIsScreen, n.isScreen ? 1.0 : 0.0);
        gl.uniform1f(mainLoc.uIsLightCone, n.isLightCone ? 1.0 : 0.0);
        var nodeAlpha = n.alpha !== undefined ? n.alpha : 1.0;
        if (n.additive && nodeAlpha > 0.97) nodeAlpha = 0.97;
        gl.uniform1f(mainLoc.uAlpha, nodeAlpha);
        gl.uniform1f(mainLoc.uHoverBoost, (env.hoveredKey && n.hoverGroup === env.hoveredKey) ? 1.0 : 0.0);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, (n.texture && n.texture.glTex) ? n.texture.glTex : n.texture);

        gl.bindBuffer(gl.ARRAY_BUFFER, n.mesh.posBuf);
        gl.enableVertexAttribArray(mainLoc.aPos);
        gl.vertexAttribPointer(mainLoc.aPos, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, n.mesh.normBuf);
        gl.enableVertexAttribArray(mainLoc.aNorm);
        gl.vertexAttribPointer(mainLoc.aNorm, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, n.mesh.uvBuf);
        gl.enableVertexAttribArray(mainLoc.aUV);
        gl.vertexAttribPointer(mainLoc.aUV, 2, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, n.mesh.colBuf);
        gl.enableVertexAttribArray(mainLoc.aCol);
        gl.vertexAttribPointer(mainLoc.aCol, 3, gl.FLOAT, false, 0, 0);

        gl.drawArrays(gl.TRIANGLES, 0, n.mesh.count);
      }

      // Pass 1: Opaque geometry
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      var transparentNodes = [];
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n.visible === false || n.pickOnly) continue;
        if ((n.alpha !== undefined && n.alpha < 0.99) || n.additive || n.isLightCone) {
          transparentNodes.push({ node: n, order: i });
          continue;
        }
        drawSingleNode(n);
      }

      // Pass 2: Translucent / volumetric additive cones & glow sprites (sorted by sortLayer)
      if (transparentNodes.length > 0) {
        transparentNodes.sort(function (a, b) {
          var la = a.node.sortLayer !== undefined ? a.node.sortLayer : 2;
          var lb = b.node.sortLayer !== undefined ? b.node.sortLayer : 2;
          if (la !== lb) return la - lb;
          return a.order - b.order;
        });
        gl.enable(gl.BLEND);
        for (var ti = 0; ti < transparentNodes.length; ti++) {
          var tn = transparentNodes[ti].node;
          gl.depthMask(tn.depthMask === true);
          if (tn.additive) gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          drawSingleNode(tn);
        }
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      gl.enable(gl.CULL_FACE);
    }

    function pickAt(nodes, idToKey, viewProj, clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      var nx = (clientX - rect.left) / rect.width;
      var ny = (clientY - rect.top) / rect.height;
      if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return null;

      gl.bindFramebuffer(gl.FRAMEBUFFER, pickFBO);
      gl.viewport(0, 0, pickW, pickH);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      gl.useProgram(pickProg);
      gl.uniformMatrix4fv(pickLoc.uViewProj, false, viewProj);

      // Disable unused attribs cleanly
      if (mainLoc.aNorm >= 0) gl.disableVertexAttribArray(mainLoc.aNorm);
      if (mainLoc.aUV >= 0) gl.disableVertexAttribArray(mainLoc.aUV);
      if (mainLoc.aCol >= 0) gl.disableVertexAttribArray(mainLoc.aCol);

      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n.visible === false || n.noPick || !n.mesh || !n.mesh.posBuf) continue;
        if (!n.pickId && ((n.alpha !== undefined && n.alpha < 0.99) || n.sortLayer < 0)) continue;
        // Render BOTH pickable and opaque occluding nodes (occluders write ID 0 so hidden buttons can't be clicked through desk/monitor!)
        var id = n.pickId || 0;
        if (n.doubleSided) gl.disable(gl.CULL_FACE);
        else gl.enable(gl.CULL_FACE);

        gl.uniformMatrix4fv(pickLoc.uModel, false, n.matrix);
        gl.uniform3f(pickLoc.uPickColor, id / 255.0, 0.0, 0.0);

        gl.bindBuffer(gl.ARRAY_BUFFER, n.mesh.posBuf);
        gl.enableVertexAttribArray(pickLoc.aPos);
        gl.vertexAttribPointer(pickLoc.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, n.mesh.count);
      }
      gl.enable(gl.CULL_FACE);

      var px = Math.max(0, Math.min(pickW - 1, Math.floor(nx * pickW)));
      // CRITICAL: WebGL readPixels origin is bottom-left -> invert Y!
      var py = Math.max(0, Math.min(pickH - 1, pickH - 1 - Math.floor(ny * pickH)));
      gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pickPixel);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);

      var pickedId = pickPixel[0];
      return pickedId > 0 ? (idToKey[pickedId] || null) : null;
    }

    return {
      gl: gl,
      resize: resize,
      render: render,
      pickAt: pickAt
    };
  }

  return {
    mat4Identity: mat4Identity,
    mat4Multiply: mat4Multiply,
    mat4Translate: mat4Translate,
    mat4Scale: mat4Scale,
    mat4RotateX: mat4RotateX,
    mat4RotateY: mat4RotateY,
    mat4RotateZ: mat4RotateZ,
    mat4TRS: mat4TRS,
    mat4Perspective: mat4Perspective,
    mat4LookAt: mat4LookAt,
    mat4Invert: mat4Invert,
    screenToWorldRay: screenToWorldRay,
    createBox: createBox,
    createRoundedBox: createRoundedBox,
    createCylinder: createCylinder,
    createLathe: createLathe,
    createSphere: createSphere,
    sampleBezier: sampleBezier,
    createTube: createTube,
    transformGeometry: transformGeometry,
    mergeGeometries: mergeGeometries,
    createQuad: createQuad,
    createCurvedQuad: createCurvedQuad,
    uploadMesh: uploadMesh,
    createRenderer: createRenderer
  };
})();
