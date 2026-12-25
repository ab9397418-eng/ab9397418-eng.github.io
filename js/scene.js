window.App = window.App || {};

window.App.Scene = (function () {
  var E = window.App.Engine3D;

  // Exact CRT Screen World Rect (used for ray-plane UV intersection & fullscreen zoom)
  var SCREEN_RECT = {
    cx: -0.04,
    cy: 1.075,
    cz: -0.395,
    w: 0.36,
    h: 0.27
  };

  function build(gl, textures, screenTex) {
    var nodes = [];
    var keyToId = {};
    var idToKey = {};
    var nextPickId = 1;

    function getPickId(key) {
      if (!key) return 0;
      if (!keyToId[key]) {
        keyToId[key] = nextPickId;
        idToKey[nextPickId] = key;
        nextPickId++;
      }
      return keyToId[key];
    }

    function addNode(opts) {
      var node = {
        mesh: opts.mesh,
        texture: opts.texture || textures.white,
        tint: opts.tint || [1, 1, 1],
        emissive: opts.emissive || 0,
        spec: opts.spec || 0,
        alpha: opts.alpha !== undefined ? opts.alpha : 1.0,
        additive: !!opts.additive,
        depthMask: opts.depthMask,
        isScreen: !!opts.isScreen,
        isLightCone: !!opts.isLightCone,
        doubleSided: !!opts.doubleSided,
        pickId: opts.pickKey ? getPickId(opts.pickKey) : 0,
        hoverGroup: opts.hoverGroup || opts.pickKey || null,
        pickOnly: !!opts.pickOnly,
        noPick: !!opts.noPick,
        sortLayer: opts.sortLayer !== undefined ? opts.sortLayer : 2,
        visible: opts.visible !== false,
        matrix: opts.matrix || E.mat4Identity()
      };
      nodes.push(node);
      return node;
    }

    function boxMesh(w, h, d, col, ux, uy) {
      return E.uploadMesh(gl, E.createBox(w, h, d, col || [1, 1, 1], ux || 1, uy || 1));
    }
    function rboxMesh(w, h, d, r, segs, col, ux, uy) {
      return E.uploadMesh(gl, E.createRoundedBox(w, h, d, r, segs || 2, col || [1, 1, 1], ux || 1, uy || 1));
    }
    function cylMesh(rt, rb, h, seg, col) {
      return E.uploadMesh(gl, E.createCylinder(rt, rb, h, seg || 16, col || [1, 1, 1]));
    }
    function latheMesh(profile, seg, col, smooth) {
      return E.uploadMesh(gl, E.createLathe(profile, seg || 20, col || [1, 1, 1], smooth !== false));
    }
    function sphereMesh(rx, ry, rz, su, sv, col, domeOnly) {
      return E.uploadMesh(gl, E.createSphere(rx, ry, rz, su || 16, sv || 10, col || [1, 1, 1], !!domeOnly));
    }
    function tubeMesh(pts, rad, seg, col, rEnd) {
      return E.uploadMesh(gl, E.createTube(pts, rad, seg || 10, col || [1, 1, 1], rEnd));
    }
    function quadMesh(w, h, col, ux, uy, sx, sy) {
      return E.uploadMesh(gl, E.createQuad(w, h, col || [1, 1, 1], ux || 1, uy || 1, sx || 1, sy || 1));
    }
    function curvedQuadMesh(w, h, bulge, sx, sy, col) {
      return E.uploadMesh(gl, E.createCurvedQuad(w, h, bulge, sx || 6, sy || 6, col || [1, 1, 1]));
    }

    // =========================================================================
    // 1. SOVIET GRANDMA'S APARTMENT SHELL (Floor, Ceiling, Walls, Baseboards)
    // =========================================================================
    addNode({
      mesh: quadMesh(5.6, 4.4, [1, 1, 1], 7, 5, 6, 4),
      texture: textures.parquet,
      spec: 0.26,
      sortLayer: 0,
      matrix: E.mat4TRS([0, 0, 0.4], [-Math.PI / 2, 0, 0])
    });
    addNode({
      mesh: quadMesh(5.6, 4.4, [0.95, 0.92, 0.88], 4, 4, 6, 4),
      texture: textures.ceiling,
      sortLayer: 0,
      matrix: E.mat4TRS([0, 2.75, 0.4], [Math.PI / 2, 0, 0])
    });
    addNode({
      mesh: quadMesh(5.6, 2.75, [1, 1, 1], 6, 3, 6, 4),
      texture: textures.wallpaper,
      sortLayer: 0,
      matrix: E.mat4TRS([0, 1.375, -1.35])
    });
    // Left wall (x = -2.45, facing +X) — split into 4 segments around the real window opening
    // Window opening: z ∈ [-1.01, +0.11] (w=1.12, center z=-0.45), y ∈ [0.97, 2.35] (h=1.38, center y=1.66)
    // Back pier (z ∈ [-1.80, -1.01])
    addNode({
      mesh: quadMesh(0.79, 2.75, [0.96, 0.94, 0.95], 1.0, 3, 2, 4),
      texture: textures.wallpaper,
      sortLayer: 0,
      matrix: E.mat4TRS([-2.45, 1.375, -1.405], [0, Math.PI / 2, 0])
    });
    // Front pier (z ∈ [+0.11, +2.60])
    addNode({
      mesh: quadMesh(2.49, 2.75, [0.96, 0.94, 0.95], 2.8, 3, 4, 4),
      texture: textures.wallpaper,
      sortLayer: 0,
      matrix: E.mat4TRS([-2.45, 1.375, 1.355], [0, Math.PI / 2, 0])
    });
    // Bottom apron below window (y ∈ [0, 0.97])
    addNode({
      mesh: quadMesh(1.12, 0.97, [0.96, 0.94, 0.95], 1.3, 1.1, 2, 2),
      texture: textures.wallpaper,
      sortLayer: 0,
      matrix: E.mat4TRS([-2.45, 0.485, -0.45], [0, Math.PI / 2, 0])
    });
    // Top header above window (y ∈ [2.35, 2.75])
    addNode({
      mesh: quadMesh(1.12, 0.40, [0.96, 0.94, 0.95], 1.3, 0.45, 2, 1),
      texture: textures.wallpaper,
      sortLayer: 0,
      matrix: E.mat4TRS([-2.45, 2.55, -0.45], [0, Math.PI / 2, 0])
    });
    addNode({
      mesh: quadMesh(4.4, 2.75, [0.95, 0.92, 0.90], 5, 3, 6, 4),
      texture: textures.wallpaper,
      sortLayer: 0,
      matrix: E.mat4TRS([2.45, 1.375, 0.4], [0, -Math.PI / 2, 0])
    });
    // Rounded wooden Soviet skirting boards (плинтус)
    addNode({
      mesh: rboxMesh(5.2, 0.085, 0.036, 0.012, 2, [0.42, 0.23, 0.14]),
      texture: textures.woodDark,
      sortLayer: 0,
      matrix: E.mat4TRS([0, 0.042, -1.335])
    });

    // =========================================================================
    // 2. SOVIET WALL CARPETS (Ковры на стенах)
    // =========================================================================
    var mainCarpetNode = addNode({
      mesh: quadMesh(2.38, 1.48, [1, 1, 1], 1, 1, 4, 3),
      texture: textures.carpetMain,
      pickKey: 'prop_carpet',
      sortLayer: 1,
      matrix: E.mat4TRS([0.0, 1.66, -1.33])
    });
    // Turned wooden carpet hanging rod & spherical finials
    addNode({
      mesh: cylMesh(0.015, 0.015, 2.48, 14, [0.55, 0.34, 0.18]),
      texture: textures.woodDark,
      sortLayer: 1,
      matrix: E.mat4TRS([0.0, 2.42, -1.322], [0, 0, Math.PI / 2])
    });
    addNode({
      mesh: sphereMesh(0.024, 0.024, 0.024, 12, 8, [0.76, 0.56, 0.26]),
      sortLayer: 1,
      matrix: E.mat4TRS([-1.25, 2.42, -1.322])
    });
    addNode({
      mesh: sphereMesh(0.024, 0.024, 0.024, 12, 8, [0.76, 0.56, 0.26]),
      sortLayer: 1,
      matrix: E.mat4TRS([1.25, 2.42, -1.322])
    });
    // Second smaller Soviet woven tapestry on the right wall
    addNode({
      mesh: quadMesh(1.15, 0.92, [1, 1, 1], 1, 1, 2, 2),
      texture: textures.carpetSide,
      pickKey: 'prop_carpet',
      sortLayer: 1,
      matrix: E.mat4TRS([2.42, 1.88, 0.25], [0, -Math.PI / 2, 0])
    });

    // =========================================================================
    // 3. LEFT EVENING WINDOW, 3D RUSSIAN WINTER COURTYARD, CURTAINS & CAT
    // =========================================================================
    // Sculpted Soviet wooden window recess & mullions (frame + crossbar + форточка)
    var winFrameCol = [0.86, 0.83, 0.76];
    var winFrameParts = [
      // Outer recessed casing jambs & lintel
      E.transformGeometry(E.createRoundedBox(0.18, 0.06, 1.18, 0.01, 1, winFrameCol), E.mat4TRS([0, 0.69, 0])),
      E.transformGeometry(E.createRoundedBox(0.18, 0.06, 1.18, 0.01, 1, winFrameCol), E.mat4TRS([0, -0.69, 0])),
      E.transformGeometry(E.createRoundedBox(0.18, 1.42, 0.06, 0.01, 1, winFrameCol), E.mat4TRS([0, 0, -0.56])),
      E.transformGeometry(E.createRoundedBox(0.18, 1.42, 0.06, 0.01, 1, winFrameCol), E.mat4TRS([0, 0, 0.56])),
      // Inner casement mullions (vertical center bar + upper форточка horizontal bar)
      E.transformGeometry(E.createRoundedBox(0.045, 1.34, 0.045, 0.008, 1, [0.90, 0.87, 0.80]), E.mat4TRS([-0.03, 0, 0])),
      E.transformGeometry(E.createRoundedBox(0.042, 0.042, 0.54, 0.008, 1, [0.90, 0.87, 0.80]), E.mat4TRS([-0.03, 0.25, -0.28])),
      // Tiny metal Soviet window latch handle
      E.transformGeometry(E.createRoundedBox(0.024, 0.07, 0.014, 0.004, 1, [0.76, 0.72, 0.62]), E.mat4TRS([0.005, -0.05, 0.032]))
    ];
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(winFrameParts)),
      texture: textures.beigePlastic,
      spec: 0.18,
      pickKey: 'prop_window',
      hoverGroup: 'prop_window',
      sortLayer: 1,
      matrix: E.mat4TRS([-2.48, 1.66, -0.45])
    });
    // Invisible generous click surface over window opening so clicking anywhere on glass approaches window
    addNode({
      mesh: quadMesh(1.12, 1.38, [1, 1, 1]),
      pickKey: 'prop_window',
      pickOnly: true,
      matrix: E.mat4TRS([-2.44, 1.66, -0.45], [0, Math.PI / 2, 0])
    });
    // Translucent frosty rime patterns in the corners of the window glass
    addNode({
      mesh: quadMesh(1.10, 1.34, [1, 1, 1]),
      texture: textures.windowFrost,
      emissive: 0.55,
      alpha: 0.68,
      noPick: true,
      sortLayer: 1,
      matrix: E.mat4TRS([-2.46, 1.66, -0.45], [0, Math.PI / 2, 0])
    });

    // --- 3D RUSSIAN WINTER COURTYARD OUTSIDE THE WINDOW (x < -2.55) ---
    // Frosty winter twilight sky backdrop (sortLayer -2 so always behind yard & room walls)
    addNode({
      mesh: quadMesh(26.0, 14.5, [1, 1, 1]),
      texture: textures.winterSky,
      emissive: 0.92,
      sortLayer: -2,
      matrix: E.mat4TRS([-15.2, 4.4, -0.5], [0, Math.PI / 2, 0])
    });
    // Snow-covered courtyard ground plane
    addNode({
      mesh: quadMesh(13.0, 22.0, [0.92, 0.95, 1.0], 4, 6, 4, 4),
      texture: textures.snowGround,
      emissive: 0.36,
      sortLayer: -1,
      matrix: E.mat4TRS([-8.9, -1.65, -0.5], [-Math.PI / 2, 0, 0])
    });
    // Sculpted soft snowbank mounds (сугробы) in the yard
    var snowbankMesh = sphereMesh(1.4, 0.36, 1.9, 14, 8, [0.84, 0.90, 0.98], true);
    addNode({ mesh: snowbankMesh, emissive: 0.34, sortLayer: -1, matrix: E.mat4TRS([-5.2, -1.66, -1.9]) });
    addNode({ mesh: snowbankMesh, emissive: 0.34, sortLayer: -1, matrix: E.mat4TRS([-6.4, -1.66, 1.5], [0, 0.5, 0], [1.2, 1.1, 1.1]) });

    // Helper to build a 3D Soviet Panel Apartment Block ("Панелька") with glowing windows & snow roof
    function addPanelka(px, py, pz, depth, height, width, yaw) {
      var rootM = E.mat4TRS([px, py, pz], [0, yaw || 0, 0]);
      // Concrete main structure
      addNode({
        mesh: boxMesh(depth, height, width, [0.34, 0.38, 0.46]),
        emissive: 0.24,
        sortLayer: -1,
        matrix: rootM
      });
      // Front lit panelka facade facing the viewer (+X)
      addNode({
        mesh: quadMesh(width * 0.98, height * 0.98, [1, 1, 1]),
        texture: textures.panelkaFacade,
        emissive: 0.62,
        sortLayer: -1,
        matrix: E.mat4Multiply(rootM, E.mat4TRS([depth / 2 + 0.02, 0, 0], [0, Math.PI / 2, 0]))
      });
      // White snow-capped roof slab & roof vent elevator box (машинное отделение лифта)
      addNode({
        mesh: rboxMesh(depth + 0.14, 0.26, width + 0.14, 0.08, 1, [0.88, 0.93, 0.99]),
        emissive: 0.42,
        sortLayer: -1,
        matrix: E.mat4Multiply(rootM, E.mat4TRS([0, height / 2 + 0.10, 0]))
      });
      addNode({
        mesh: boxMesh(1.1, 0.72, 1.5, [0.38, 0.42, 0.50]),
        emissive: 0.22,
        sortLayer: -1,
        matrix: E.mat4Multiply(rootM, E.mat4TRS([-0.2, height / 2 + 0.50, 0.3]))
      });
      // Entrance porch canopy (подъезд) with warm lit doorway bulb
      addNode({
        mesh: boxMesh(0.75, 0.14, 1.2, [0.75, 0.82, 0.90]),
        emissive: 0.34,
        sortLayer: -1,
        matrix: E.mat4Multiply(rootM, E.mat4TRS([depth / 2 + 0.35, -height / 2 + 1.05, 0]))
      });
      addNode({
        mesh: sphereMesh(0.10, 0.10, 0.10, 8, 6, [1.0, 0.82, 0.42]),
        emissive: 0.95,
        sortLayer: -1,
        matrix: E.mat4Multiply(rootM, E.mat4TRS([depth / 2 + 0.22, -height / 2 + 0.92, 0]))
      });
    }

    // 3 Soviet panelkas framing the winter courtyard outside the window (snowy roofs + night sky visible!)
    addPanelka(-13.0, 1.55, -0.7, 2.8, 6.4, 7.6, 0.04);
    addPanelka(-11.8, 1.35, 6.0, 2.6, 6.0, 6.2, -0.28);
    addPanelka(-12.4, 1.45, -7.0, 2.6, 6.2, 6.0, 0.22);

    // Living neighbor apartment lights on the central panelka (slowly toggle on/off in update())
    var liveWinSpecs = [
      { y: 2.35, z: -2.4, col: [1.0, 0.84, 0.44], period: 11.5, phase: 0.2 },
      { y: 1.55, z: -0.9, col: [0.55, 0.80, 1.0], period: 8.3, phase: 1.7 },
      { y: 0.75, z: 0.9, col: [1.0, 0.78, 0.38], period: 14.0, phase: 3.1 },
      { y: 3.15, z: 0.4, col: [1.0, 0.86, 0.52], period: 9.8, phase: 4.5 },
      { y: -0.05, z: -1.6, col: [0.98, 0.70, 0.34], period: 12.6, phase: 2.2 }
    ];
    var liveWinMesh = quadMesh(0.62, 0.48, [1, 1, 1]);
    var livePanelkaWins = [];
    for (var lw = 0; lw < liveWinSpecs.length; lw++) {
      var lws = liveWinSpecs[lw];
      var lwNode = addNode({
        mesh: liveWinMesh,
        tint: lws.col,
        emissive: 0.95,
        sortLayer: -1,
        visible: true,
        matrix: E.mat4TRS([-11.55, lws.y, lws.z], [0, Math.PI / 2 + 0.04, 0])
      });
      livePanelkaWins.push({ node: lwNode, spec: lws });
    }

    // Soviet Festive Garland (Гирлянда) draped over the wall carpet & window rod
    var garlandWire1 = E.sampleBezier([-1.24, 2.41, -1.305], [-0.45, 2.16, -1.295], [0.45, 2.16, -1.295], [1.24, 2.41, -1.305], 16);
    var garlandWire2 = E.sampleBezier([-2.34, 2.37, -1.10], [-2.31, 2.18, -0.68], [-2.31, 2.18, -0.22], [-2.34, 2.37, 0.22], 12);
    addNode({
      mesh: tubeMesh(garlandWire1, 0.0045, 6, [0.14, 0.24, 0.16]),
      pickKey: 'garland_switch',
      hoverGroup: 'garland_switch',
      sortLayer: 2,
      matrix: E.mat4Identity()
    });
    addNode({
      mesh: tubeMesh(garlandWire2, 0.0045, 6, [0.14, 0.24, 0.16]),
      pickKey: 'garland_switch',
      hoverGroup: 'garland_switch',
      sortLayer: 2,
      matrix: E.mat4Identity()
    });
    var garlandPalette = [
      [1.0, 0.28, 0.24], // Ruby red
      [1.0, 0.82, 0.24], // Warm amber
      [0.30, 0.94, 0.44], // Emerald green
      [0.34, 0.66, 1.0]  // Soviet blue
    ];
    var bulbMesh = sphereMesh(0.022, 0.032, 0.022, 10, 8, [1, 1, 1]);
    var bulbHaloMesh = quadMesh(0.115, 0.115, [1, 1, 1]);
    var garlandBulbs = [];
    for (var g1 = 1; g1 < garlandWire1.length - 1; g1 += 1) {
      if (g1 % 2 === 0) continue;
      var gp1 = garlandWire1[g1];
      var col1 = garlandPalette[garlandBulbs.length % garlandPalette.length];
      var gbNode = addNode({
        mesh: bulbMesh,
        tint: [col1[0] * 0.35, col1[1] * 0.35, col1[2] * 0.35],
        emissive: 0.0,
        spec: 0.65,
        pickKey: 'garland_switch',
        hoverGroup: 'garland_switch',
        sortLayer: 3,
        matrix: E.mat4TRS([gp1[0], gp1[1] - 0.024, gp1[2] + 0.012])
      });
      var gbHalo1 = addNode({
        mesh: bulbHaloMesh,
        texture: textures.radialGlow,
        tint: col1,
        emissive: 0.95,
        alpha: 0.0,
        additive: true,
        depthMask: false,
        doubleSided: true,
        noPick: true,
        sortLayer: 4,
        visible: false,
        matrix: E.mat4TRS([gp1[0], gp1[1] - 0.024, gp1[2] + 0.032])
      });
      garlandBulbs.push({ node: gbNode, halo: gbHalo1, baseCol: col1, idx: garlandBulbs.length });
    }
    for (var g2 = 1; g2 < garlandWire2.length - 1; g2 += 2) {
      var gp2 = garlandWire2[g2];
      var col2 = garlandPalette[garlandBulbs.length % garlandPalette.length];
      var gbNode2 = addNode({
        mesh: bulbMesh,
        tint: [col2[0] * 0.35, col2[1] * 0.35, col2[2] * 0.35],
        emissive: 0.0,
        spec: 0.65,
        pickKey: 'garland_switch',
        hoverGroup: 'garland_switch',
        sortLayer: 3,
        matrix: E.mat4TRS([gp2[0] + 0.014, gp2[1] - 0.024, gp2[2]])
      });
      var gbHalo2 = addNode({
        mesh: bulbHaloMesh,
        texture: textures.radialGlow,
        tint: col2,
        emissive: 0.95,
        alpha: 0.0,
        additive: true,
        depthMask: false,
        doubleSided: true,
        noPick: true,
        sortLayer: 4,
        visible: false,
        matrix: E.mat4TRS([gp2[0] + 0.034, gp2[1] - 0.024, gp2[2]], [0, Math.PI / 2, 0])
      });
      garlandBulbs.push({ node: gbNode2, halo: gbHalo2, baseCol: col2, idx: garlandBulbs.length });
    }
    // Tactile Garland Controller Box on back-left desk edge (easy to spot & click!)
    var garSwitchPos = [-0.94, 0.778, -0.68];
    addNode({
      mesh: rboxMesh(0.068, 0.030, 0.044, 0.006, 2, [0.82, 0.78, 0.70]),
      spec: 0.18,
      pickKey: 'garland_switch',
      hoverGroup: 'garland_switch',
      sortLayer: 3,
      matrix: E.mat4TRS(garSwitchPos, [0, 0.32, 0])
    });
    var garSwitchLed = addNode({
      mesh: sphereMesh(0.008, 0.008, 0.008, 10, 8, [0.3, 0.25, 0.2]),
      emissive: 0.0,
      pickKey: 'garland_switch',
      hoverGroup: 'garland_switch',
      sortLayer: 4,
      matrix: E.mat4TRS([garSwitchPos[0] + 0.005, garSwitchPos[1] + 0.018, garSwitchPos[2] + 0.005])
    });
    var ledHaloMesh = quadMesh(0.044, 0.044, [1, 1, 1]);
    var garSwitchLedHalo = addNode({
      mesh: ledHaloMesh,
      texture: textures.radialGlow,
      tint: [1.0, 0.78, 0.28],
      emissive: 1.0,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      doubleSided: true,
      noPick: true,
      sortLayer: 4,
      visible: false,
      matrix: E.mat4TRS([garSwitchPos[0] + 0.005, garSwitchPos[1] + 0.024, garSwitchPos[2] + 0.008], [-0.45, 0.32, 0])
    });
    addNode({
      mesh: boxMesh(0.11, 0.075, 0.085),
      pickKey: 'garland_switch',
      pickOnly: true,
      matrix: E.mat4TRS(garSwitchPos)
    });

    // Soviet Courtyard Streetlamp (дворовый фонарь) with warm glowing amber globe
    var lampPostParts = [
      E.transformGeometry(E.createCylinder(0.055, 0.085, 3.6, 10, [0.22, 0.25, 0.30]), E.mat4TRS([0, 1.8, 0])),
      E.createTube(E.sampleBezier([0, 3.55, 0], [0.05, 3.95, 0], [0.45, 4.02, 0], [0.72, 3.85, 0], 8), 0.036, 8, [0.22, 0.25, 0.30])
    ];
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(lampPostParts)),
      emissive: 0.16,
      sortLayer: -1,
      matrix: E.mat4TRS([-6.1, -1.65, -1.65])
    });
    // Bright glowing sodium streetlamp bulb + soft additive halo + warm snow light pool below
    addNode({
      mesh: sphereMesh(0.14, 0.10, 0.14, 12, 8, [1.0, 0.85, 0.48]),
      emissive: 1.0,
      noPick: true,
      sortLayer: -1,
      matrix: E.mat4TRS([-5.38, 2.16, -1.65])
    });
    addNode({
      mesh: quadMesh(1.45, 1.45, [1, 1, 1]),
      texture: textures.radialGlow,
      tint: [1.0, 0.78, 0.36],
      emissive: 1.0,
      alpha: 0.56,
      additive: true,
      depthMask: false,
      doubleSided: true,
      noPick: true,
      sortLayer: -1,
      matrix: E.mat4TRS([-5.32, 2.16, -1.65], [0, Math.PI / 2, 0])
    });
    addNode({
      mesh: quadMesh(4.0, 4.0, [1, 1, 1]),
      texture: textures.radialGlow,
      tint: [1.0, 0.80, 0.42],
      emissive: 0.90,
      alpha: 0.44,
      additive: true,
      depthMask: false,
      doubleSided: true,
      noPick: true,
      sortLayer: -1,
      matrix: E.mat4TRS([-5.4, -1.63, -1.65], [-Math.PI / 2, 0, 0])
    });

    // High-Poly Textured Winter Courtyard Trees (birch & winter deciduous with snowy boughs)
    function addWinterTree(pos, rot, scale, isBirch) {
      var trunkCol = isBirch ? [0.95, 0.96, 0.98] : [0.85, 0.80, 0.76];
      var barkParts = [
        // Main curved trunk (high-poly)
        E.createTube(E.sampleBezier([0, 0, 0], [0.07, 1.1, 0.05], [-0.05, 2.2, -0.06], [0.03, 3.35, 0.02], 18), 0.125, 14, trunkCol, 0.042),
        // Root buttresses flaring into the snow
        E.createTube(E.sampleBezier([0, 0.28, 0], [0.08, 0.10, 0.06], [0.16, 0.02, 0.12], [0.24, -0.03, 0.18], 8), 0.052, 8, trunkCol, 0.020),
        E.createTube(E.sampleBezier([0, 0.25, 0], [-0.08, 0.09, 0.05], [-0.16, 0.02, 0.10], [-0.23, -0.03, 0.14], 8), 0.048, 8, trunkCol, 0.018),
        E.createTube(E.sampleBezier([0, 0.26, 0], [0.02, 0.09, -0.09], [0.04, 0.02, -0.18], [0.06, -0.03, -0.25], 8), 0.048, 8, trunkCol, 0.018),
        // 6 primary skeletal boughs
        E.createTube(E.sampleBezier([0.02, 1.55, 0.01], [0.34, 2.05, 0.24], [0.64, 2.48, 0.44], [0.92, 2.86, 0.60], 12), 0.052, 10, trunkCol, 0.018),
        E.createTube(E.sampleBezier([-0.02, 1.85, -0.02], [-0.32, 2.28, -0.34], [-0.58, 2.72, -0.56], [-0.84, 3.08, -0.72], 12), 0.048, 10, trunkCol, 0.016),
        E.createTube(E.sampleBezier([0.0, 2.05, 0.02], [0.12, 2.50, -0.40], [0.26, 2.95, -0.70], [0.40, 3.32, -0.88], 12), 0.045, 10, trunkCol, 0.015),
        E.createTube(E.sampleBezier([-0.01, 2.15, 0.01], [-0.35, 2.58, 0.28], [-0.62, 2.95, 0.46], [-0.82, 3.28, 0.58], 12), 0.042, 9, trunkCol, 0.014),
        E.createTube(E.sampleBezier([0.02, 2.45, -0.01], [0.32, 2.85, -0.14], [0.56, 3.18, -0.22], [0.74, 3.48, -0.28], 10), 0.036, 8, trunkCol, 0.012),
        E.createTube(E.sampleBezier([0.01, 2.75, 0.01], [-0.14, 3.15, -0.05], [-0.26, 3.45, 0.06], [-0.34, 3.72, 0.14], 10), 0.032, 8, trunkCol, 0.010),
        // Secondary twigs forking off primary boughs
        E.createTube(E.sampleBezier([0.48, 2.28, 0.34], [0.66, 2.42, 0.12], [0.82, 2.58, -0.06], [0.94, 2.72, -0.16], 8), 0.022, 7, trunkCol, 0.008),
        E.createTube(E.sampleBezier([0.62, 2.48, 0.44], [0.58, 2.74, 0.64], [0.54, 2.96, 0.80], [0.50, 3.14, 0.90], 8), 0.020, 7, trunkCol, 0.007),
        E.createTube(E.sampleBezier([-0.44, 2.50, -0.45], [-0.66, 2.66, -0.22], [-0.84, 2.82, -0.04], [-0.96, 2.96, 0.08], 8), 0.021, 7, trunkCol, 0.008),
        E.createTube(E.sampleBezier([-0.58, 2.72, -0.56], [-0.52, 2.96, -0.78], [-0.46, 3.18, -0.94], [-0.42, 3.34, -1.04], 8), 0.019, 7, trunkCol, 0.007),
        E.createTube(E.sampleBezier([0.18, 2.74, -0.56], [-0.04, 2.94, -0.74], [-0.20, 3.12, -0.88], [-0.30, 3.26, -0.96], 8), 0.020, 7, trunkCol, 0.007),
        E.createTube(E.sampleBezier([-0.48, 2.78, 0.38], [-0.36, 3.04, 0.62], [-0.24, 3.26, 0.80], [-0.14, 3.44, 0.92], 8), 0.019, 7, trunkCol, 0.007),
        E.createTube(E.sampleBezier([0.42, 3.02, -0.18], [0.54, 3.26, 0.06], [0.64, 3.46, 0.24], [0.70, 3.62, 0.36], 8), 0.017, 7, trunkCol, 0.006),
        E.createTube(E.sampleBezier([-0.14, 3.25, 0.02], [0.06, 3.48, 0.18], [0.22, 3.66, 0.30], [0.34, 3.80, 0.38], 8), 0.016, 7, trunkCol, 0.006)
      ];

      // Multi-lobe high-poly snowy canopy clusters (18x12 segments)
      var canopySpecs = [
        [0.02, 3.45, 0.04, 0.56, 0.30, 0.54, [0.92, 0.96, 1.0]],
        [-0.24, 3.68, 0.14, 0.44, 0.25, 0.42, [0.94, 0.97, 1.0]],
        [0.28, 3.64, 0.24, 0.40, 0.22, 0.38, [0.90, 0.95, 0.99]],
        [0.84, 2.86, 0.54, 0.46, 0.24, 0.44, [0.89, 0.94, 0.99]],
        [0.54, 3.10, 0.78, 0.38, 0.20, 0.38, [0.93, 0.97, 1.0]],
        [0.88, 2.74, -0.10, 0.36, 0.19, 0.36, [0.86, 0.92, 0.98]],
        [-0.78, 3.08, -0.66, 0.46, 0.24, 0.46, [0.88, 0.94, 0.99]],
        [-0.46, 3.30, -0.96, 0.38, 0.20, 0.38, [0.91, 0.96, 1.0]],
        [-0.90, 2.94, 0.06, 0.36, 0.20, 0.36, [0.87, 0.93, 0.98]],
        [0.36, 3.32, -0.82, 0.44, 0.23, 0.44, [0.90, 0.95, 1.0]],
        [-0.24, 3.24, -0.90, 0.36, 0.19, 0.36, [0.88, 0.93, 0.99]],
        [-0.76, 3.28, 0.54, 0.42, 0.22, 0.42, [0.91, 0.96, 1.0]],
        [-0.20, 3.42, 0.82, 0.36, 0.20, 0.36, [0.92, 0.96, 1.0]],
        [0.68, 3.50, -0.24, 0.40, 0.21, 0.40, [0.90, 0.95, 1.0]],
        [0.66, 3.60, 0.30, 0.34, 0.18, 0.34, [0.93, 0.97, 1.0]]
      ];
      var canopyParts = [];
      for (var ci = 0; ci < canopySpecs.length; ci++) {
        var sp = canopySpecs[ci];
        canopyParts.push(
          E.transformGeometry(
            E.createSphere(sp[3], sp[4], sp[5], 12, 8, sp[6]),
            E.mat4TRS([sp[0], sp[1], sp[2]])
          )
        );
      }

      var treeMat = E.mat4TRS(pos, rot, scale);
      addNode({
        mesh: E.uploadMesh(gl, E.mergeGeometries(barkParts)),
        texture: isBirch ? textures.birchBark : textures.treeBark,
        emissive: isBirch ? 0.30 : 0.24,
        sortLayer: -1,
        matrix: treeMat
      });
      addNode({
        mesh: E.uploadMesh(gl, E.mergeGeometries(canopyParts)),
        texture: textures.winterCanopy,
        emissive: 0.30,
        sortLayer: -1,
        matrix: treeMat
      });
    }
    addWinterTree([-5.7, -1.65, 1.05], [0, 0, 0], [1, 1, 1], true);
    addWinterTree([-7.2, -1.65, -3.1], [0, 1.2, 0], [1.15, 1.15, 1.15], false);

    // Falling translucent quad Snowflakes drifting outside the window (40 lightweight quads)
    var snowflakeMesh = quadMesh(0.068, 0.068, [1, 1, 1]);
    var snowflakes = [];
    for (var sf = 0; sf < 40; sf++) {
      var sfNode = addNode({
        mesh: snowflakeMesh,
        texture: textures.radialGlow,
        tint: [0.94, 0.97, 1.0],
        emissive: 0.95,
        alpha: 0.72,
        depthMask: false,
        doubleSided: true,
        noPick: true,
        sortLayer: -1,
        matrix: E.mat4Identity()
      });
      snowflakes.push({
        node: sfNode,
        x: -2.92 - ((sf * 1.13) % 4.5),
        z: -2.65 + ((sf * 0.79) % 4.7),
        phase: (sf * 0.29) % 1.0,
        speed: 0.10 + (sf % 6) * 0.020,
        drift: 0.16 + (sf % 4) * 0.06,
        scale: 0.72 + (sf % 5) * 0.16
      });
    }
    // Rounded painted wooden windowsill
    addNode({
      mesh: rboxMesh(0.25, 0.055, 1.38, 0.015, 2, [0.85, 0.81, 0.73]),
      texture: textures.beigePlastic,
      spec: 0.18,
      sortLayer: 1,
      matrix: E.mat4TRS([-2.33, 0.94, -0.45])
    });

    // Classic Soviet Cast-Iron Radiator (Чугунная батарея отопления) under windowsill (8 ribs merged in 1 mesh)
    var radCol = [0.84, 0.81, 0.75];
    var radParts = [
      // Top & bottom horizontal cast-iron collector manifolds
      E.transformGeometry(E.createCylinder(0.026, 0.026, 0.76, 12, radCol), E.mat4TRS([0, 0.23, 0], [Math.PI / 2, 0, 0])),
      E.transformGeometry(E.createCylinder(0.026, 0.026, 0.76, 12, radCol), E.mat4TRS([0, -0.23, 0], [Math.PI / 2, 0, 0])),
      // Vertical supply & return heating riser pipes along left wall
      E.transformGeometry(E.createCylinder(0.014, 0.014, 0.94, 10, [0.78, 0.75, 0.70]), E.mat4TRS([-0.03, 0.02, -0.45])),
      E.transformGeometry(E.createCylinder(0.013, 0.013, 0.12, 8, [0.78, 0.75, 0.70]), E.mat4TRS([-0.015, 0.23, -0.40], [Math.PI / 2, 0, 0])),
      E.transformGeometry(E.createCylinder(0.013, 0.013, 0.12, 8, [0.78, 0.75, 0.70]), E.mat4TRS([-0.015, -0.23, -0.40], [Math.PI / 2, 0, 0])),
      // Cast-iron radiator wall mounting brackets & brass regulator valve
      E.transformGeometry(E.createCylinder(0.018, 0.018, 0.012, 10, [0.68, 0.56, 0.26]), E.mat4TRS([0.02, 0.26, -0.41]))
    ];
    for (var rb = 0; rb < 8; rb++) {
      var rz = -0.332 + rb * 0.095;
      radParts.push(
        E.transformGeometry(
          E.createRoundedBox(0.115, 0.54, 0.056, 0.018, 2, radCol),
          E.mat4TRS([0, 0, rz])
        )
      );
    }
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(radParts)),
      texture: textures.beigePlastic,
      spec: 0.25,
      noPick: true,
      sortLayer: 1,
      matrix: E.mat4TRS([-2.34, 0.50, -0.45])
    });

    // Curtain rod
    addNode({
      mesh: cylMesh(0.015, 0.015, 1.58, 14, [0.46, 0.28, 0.15]),
      texture: textures.woodDark,
      spec: 0.35,
      sortLayer: 1,
      matrix: E.mat4TRS([-2.36, 2.38, -0.45], [Math.PI / 2, 0, 0])
    });
    // Sculpted softly gathered pleated drapes (Lathe folds with gentle mid-cinch & flared hem)
    function makePleatedCurtain() {
      var foldProfile = [
        [0.039, -0.78], [0.036, -0.52], [0.029, -0.20], [0.024, 0.02],
        [0.028, 0.28], [0.032, 0.56], [0.028, 0.78]
      ];
      var parts = [];
      for (var f = 0; f < 5; f++) {
        var zOff = (f - 2) * 0.044;
        var xOff = (f % 2 === 0) ? 0.015 : -0.013;
        var colShade = (f % 2 === 0) ? [0.48, 0.62, 0.50] : [0.40, 0.54, 0.43];
        parts.push(E.transformGeometry(
          E.createLathe(foldProfile, 12, colShade, true),
          E.mat4TRS([xOff, 0, zOff])
        ));
      }
      return E.uploadMesh(gl, E.mergeGeometries(parts));
    }
    var curtainMesh = makePleatedCurtain();
    addNode({ mesh: curtainMesh, noPick: true, sortLayer: 1, matrix: E.mat4TRS([-2.36, 1.61, -1.07]) });
    addNode({ mesh: curtainMesh, noPick: true, sortLayer: 1, matrix: E.mat4TRS([-2.36, 1.61, 0.18]) });

    // Semi-transparent Soviet Lace Tulle (тюль) gently draped across the window
    var tulleGeo = E.createQuad(1.18, 1.40, [0.98, 0.96, 0.92], 2.5, 3.0, 10, 6);
    for (var tv = 0; tv < tulleGeo.pos.length; tv += 3) {
      tulleGeo.pos[tv + 2] += Math.sin(tulleGeo.pos[tv] * 16.0) * 0.012;
    }
    addNode({
      mesh: E.uploadMesh(gl, tulleGeo),
      texture: textures.tulle,
      emissive: 0.18,
      alpha: 0.34,
      depthMask: false,
      doubleSided: true,
      noPick: true,
      sortLayer: 2,
      matrix: E.mat4TRS([-2.39, 1.66, -0.45], [0, Math.PI / 2, 0])
    });

    // Sculpted Lathe Terracotta Geranium Pot + Curved Stems + Rich Foliage & Flower Umbel Clusters
    var potProfile = [
      [0.0, 0.0], [0.060, 0.0], [0.066, 0.014], [0.052, 0.016],
      [0.058, 0.024], [0.078, 0.120], [0.084, 0.128], [0.082, 0.145],
      [0.072, 0.145], [0.068, 0.125], [0.0, 0.125]
    ];
    addNode({
      mesh: latheMesh(potProfile, 20, [0.78, 0.40, 0.24]),
      spec: 0.14,
      noPick: true,
      matrix: E.mat4TRS([-2.28, 0.968, -0.82])
    });
    // Geranium stems + 8 angled foliage leaves + 3 multi-floret blossom clusters (merged)
    var plantParts = [
      E.createTube(E.sampleBezier([0, 0.12, 0], [-0.02, 0.20, 0.02], [-0.01, 0.24, 0.03], [0.01, 0.28, 0.02], 8), 0.008, 8, [0.20, 0.46, 0.20]),
      E.createTube(E.sampleBezier([0, 0.12, 0], [0.03, 0.19, -0.02], [0.04, 0.23, -0.03], [0.02, 0.27, -0.04], 8), 0.008, 8, [0.22, 0.48, 0.21]),
      E.createTube(E.sampleBezier([0, 0.12, 0], [-0.025, 0.18, -0.01], [-0.04, 0.22, 0.0], [-0.04, 0.25, 0.00], 6), 0.006, 7, [0.19, 0.44, 0.19]),
      E.transformGeometry(E.createSphere(0.055, 0.016, 0.052, 10, 7, [0.20, 0.52, 0.22]), E.mat4TRS([-0.04, 0.19, 0.03], [0.2, 0.3, -0.3])),
      E.transformGeometry(E.createSphere(0.058, 0.016, 0.050, 10, 7, [0.24, 0.56, 0.24]), E.mat4TRS([0.04, 0.20, -0.02], [-0.2, 0.4, 0.3])),
      E.transformGeometry(E.createSphere(0.050, 0.015, 0.048, 10, 7, [0.18, 0.48, 0.20]), E.mat4TRS([0.01, 0.22, 0.05], [0.35, 0, 0.1])),
      E.transformGeometry(E.createSphere(0.052, 0.015, 0.046, 10, 7, [0.22, 0.54, 0.23]), E.mat4TRS([-0.02, 0.21, -0.05], [-0.3, 0.2, -0.2])),
      E.transformGeometry(E.createSphere(0.048, 0.014, 0.044, 10, 7, [0.25, 0.58, 0.25]), E.mat4TRS([0.05, 0.17, 0.035], [0.38, -0.4, 0.32])),
      E.transformGeometry(E.createSphere(0.046, 0.014, 0.042, 10, 7, [0.17, 0.46, 0.19]), E.mat4TRS([-0.05, 0.17, -0.025], [-0.35, 0.5, -0.38])),
      E.transformGeometry(E.createSphere(0.042, 0.013, 0.040, 10, 7, [0.21, 0.53, 0.22]), E.mat4TRS([0.0, 0.175, -0.058], [-0.42, 0.1, 0.12])),
      E.transformGeometry(E.createSphere(0.044, 0.013, 0.042, 10, 7, [0.23, 0.55, 0.24]), E.mat4TRS([-0.01, 0.24, 0.015], [0.15, 0.6, -0.15]))
    ];
    var umbelCenters = [
      { cx: 0.01, cy: 0.295, cz: 0.02, r: 0.016 },
      { cx: 0.02, cy: 0.275, cz: -0.04, r: 0.014 },
      { cx: -0.04, cy: 0.255, cz: 0.00, r: 0.013 }
    ];
    var floretOffsets = [
      [0, 0.010, 0, [0.96, 0.24, 0.26]],
      [0.014, 0.002, 0.008, [0.92, 0.18, 0.22]],
      [-0.014, 0.003, 0.007, [0.98, 0.30, 0.32]],
      [0.008, 0.001, -0.013, [0.88, 0.16, 0.20]],
      [-0.010, -0.001, -0.011, [0.94, 0.22, 0.25]]
    ];
    for (var uc = 0; uc < umbelCenters.length; uc++) {
      var uInfo = umbelCenters[uc];
      for (var fl = 0; fl < floretOffsets.length; fl++) {
        var fo = floretOffsets[fl];
        plantParts.push(
          E.transformGeometry(
            E.createSphere(uInfo.r, uInfo.r * 0.9, uInfo.r, 8, 6, fo[3]),
            E.mat4TRS([uInfo.cx + fo[0], uInfo.cy + fo[1], uInfo.cz + fo[2]])
          )
        );
      }
    }
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(plantParts)),
      noPick: true,
      matrix: E.mat4TRS([-2.28, 0.968, -0.82])
    });

    // Organic Sculpted Sleeping Ginger Cat on windowsill (Кот Барсик) with catFur tabby coat, pink inner ears & glossy emerald eyes
    var catBasePos = [-2.27, 1.02, -0.28];
    var catBodyParts = [
      E.createSphere(0.092, 0.062, 0.128, 16, 12, [1.0, 0.98, 0.95]),
      E.transformGeometry(E.createSphere(0.074, 0.055, 0.072, 14, 10, [0.96, 0.94, 0.90]), E.mat4TRS([0.01, -0.006, -0.068])),
      // Tucked front paws (cream fur)
      E.transformGeometry(E.createSphere(0.028, 0.018, 0.042, 10, 8, [1.0, 0.96, 0.90]), E.mat4TRS([-0.035, -0.042, 0.095])),
      E.transformGeometry(E.createSphere(0.028, 0.018, 0.042, 10, 8, [1.0, 0.96, 0.90]), E.mat4TRS([0.032, -0.042, 0.095]))
    ];
    var catBodyNode = addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(catBodyParts)),
      texture: textures.catFur,
      spec: 0.06,
      pickKey: 'prop_cat',
      matrix: E.mat4TRS(catBasePos, [0, 0.25, 0])
    });
    var catHeadFurParts = [
      E.createSphere(0.056, 0.050, 0.054, 18, 12, [1.0, 0.98, 0.95]),
      // Snout muzzle
      E.transformGeometry(E.createSphere(0.024, 0.018, 0.022, 12, 8, [1.0, 0.96, 0.92]), E.mat4TRS([0, -0.010, 0.046]))
    ];
    var catHeadNode = addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(catHeadFurParts)),
      texture: textures.catFur,
      spec: 0.06,
      pickKey: 'prop_cat',
      matrix: E.mat4TRS([-2.23, 1.07, -0.15], [0, 0.5, 0])
    });
    // Separate glossy face details node (emerald eyes with spec: 0.85, pink nose & white whiskers)
    var catFaceParts = [
      E.transformGeometry(E.createSphere(0.009, 0.007, 0.008, 8, 6, [0.96, 0.48, 0.50]), E.mat4TRS([0, -0.004, 0.064])),
      // Expressive emerald cat eyes (iris + vertical pupil + specular catchlight)
      E.transformGeometry(E.createSphere(0.0095, 0.0085, 0.006, 12, 10, [0.35, 0.72, 0.28]), E.mat4TRS([-0.021, 0.011, 0.045])),
      E.transformGeometry(E.createSphere(0.0095, 0.0085, 0.006, 12, 10, [0.35, 0.72, 0.28]), E.mat4TRS([0.021, 0.011, 0.045])),
      E.transformGeometry(E.createSphere(0.0036, 0.0064, 0.004, 10, 8, [0.05, 0.05, 0.06]), E.mat4TRS([-0.021, 0.011, 0.049])),
      E.transformGeometry(E.createSphere(0.0036, 0.0064, 0.004, 10, 8, [0.05, 0.05, 0.06]), E.mat4TRS([0.021, 0.011, 0.049])),
      E.transformGeometry(E.createSphere(0.0022, 0.0022, 0.002, 6, 4, [0.98, 0.98, 1.0]), E.mat4TRS([-0.0185, 0.0135, 0.0515])),
      E.transformGeometry(E.createSphere(0.0022, 0.0022, 0.002, 6, 4, [0.98, 0.98, 1.0]), E.mat4TRS([0.0235, 0.0135, 0.0515])),
      // Whiskers (3 curved whiskers per side)
      E.createTube(E.sampleBezier([-0.020, -0.006, 0.048], [-0.042, -0.002, 0.052], [-0.066, 0.002, 0.050], [-0.088, 0.004, 0.042], 6), 0.0014, 6, [0.97, 0.95, 0.90], 0.0005),
      E.createTube(E.sampleBezier([-0.021, -0.010, 0.049], [-0.045, -0.011, 0.052], [-0.070, -0.013, 0.048], [-0.092, -0.016, 0.040], 6), 0.0014, 6, [0.97, 0.95, 0.90], 0.0005),
      E.createTube(E.sampleBezier([-0.019, -0.014, 0.048], [-0.040, -0.019, 0.050], [-0.062, -0.025, 0.045], [-0.082, -0.032, 0.036], 6), 0.0014, 6, [0.97, 0.95, 0.90], 0.0005),
      E.createTube(E.sampleBezier([0.020, -0.006, 0.048], [0.042, -0.002, 0.052], [0.066, 0.002, 0.050], [0.088, 0.004, 0.042], 6), 0.0014, 6, [0.97, 0.95, 0.90], 0.0005),
      E.createTube(E.sampleBezier([0.021, -0.010, 0.049], [0.045, -0.011, 0.052], [0.070, -0.013, 0.048], [0.092, -0.016, 0.040], 6), 0.0014, 6, [0.97, 0.95, 0.90], 0.0005),
      E.createTube(E.sampleBezier([0.019, -0.014, 0.048], [0.040, -0.019, 0.050], [0.062, -0.025, 0.045], [0.082, -0.032, 0.036], 6), 0.0014, 6, [0.97, 0.95, 0.90], 0.0005)
    ];
    var catFaceNode = addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(catFaceParts)),
      spec: 0.85,
      pickKey: 'prop_cat',
      matrix: E.mat4TRS([-2.23, 1.07, -0.15], [0, 0.5, 0])
    });
    var catEarOuterMesh = cylMesh(0.003, 0.022, 0.046, 12, [0.98, 0.95, 0.90]);
    var catEarInnerMesh = cylMesh(0.002, 0.012, 0.032, 10, [0.96, 0.62, 0.65]);
    var catEarL = addNode({
      mesh: catEarOuterMesh,
      texture: textures.catFur,
      pickKey: 'prop_cat',
      matrix: E.mat4TRS([-2.26, 1.135, -0.14], [0, 0, 0.22])
    });
    var catEarInnerL = addNode({
      mesh: catEarInnerMesh,
      noPick: true,
      matrix: E.mat4Multiply(E.mat4TRS([-2.26, 1.135, -0.14], [0, 0, 0.22]), E.mat4TRS([0.006, -0.003, 0.008]))
    });
    var catEarR = addNode({
      mesh: catEarOuterMesh,
      texture: textures.catFur,
      pickKey: 'prop_cat',
      matrix: E.mat4TRS([-2.19, 1.135, -0.17], [0, 0, -0.22])
    });
    var catEarInnerR = addNode({
      mesh: catEarInnerMesh,
      noPick: true,
      matrix: E.mat4Multiply(E.mat4TRS([-2.19, 1.135, -0.17], [0, 0, -0.22]), E.mat4TRS([0.004, -0.003, 0.009]))
    });
    var catTailNode = addNode({
      mesh: tubeMesh(E.sampleBezier([0, 0, 0], [0.02, 0.01, -0.07], [0.06, 0.015, -0.12], [0.08, 0.02, -0.18], 10), 0.019, 10, [0.98, 0.94, 0.88], 0.013),
      texture: textures.catFur,
      pickKey: 'prop_cat',
      matrix: E.mat4TRS([-2.26, 0.995, -0.39])
    });
    // Floating 3D pink hearts rising above Barsik when petted!
    var heartParts = [
      E.transformGeometry(E.createSphere(0.012, 0.012, 0.008, 10, 8, [0.98, 0.34, 0.50]), E.mat4TRS([-0.008, 0.006, 0])),
      E.transformGeometry(E.createSphere(0.012, 0.012, 0.008, 10, 8, [0.98, 0.34, 0.50]), E.mat4TRS([0.008, 0.006, 0])),
      E.transformGeometry(E.createCylinder(0.015, 0.001, 0.022, 8, [0.98, 0.34, 0.50]), E.mat4TRS([0, -0.008, 0]))
    ];
    var heartMesh = E.uploadMesh(gl, E.mergeGeometries(heartParts));
    var catHearts = [];
    for (var ch = 0; ch < 4; ch++) {
      var hNode = addNode({
        mesh: heartMesh,
        emissive: 0.92,
        noPick: true,
        sortLayer: 4,
        visible: false,
        matrix: E.mat4Identity()
      });
      catHearts.push({ node: hNode, phase: ch * 0.28 });
    }

    // =========================================================================
    // 4. SOVIET PENDULUM WALL CLOCK ("МАЯК") & LACQUERED SIDEBOARD (СЕРВАНТ)
    // =========================================================================
    var clockCabinetParts = [
      E.createRoundedBox(0.31, 0.43, 0.092, 0.022, 2, [0.58, 0.34, 0.18]),
      // Carved arched crown molding on top
      E.transformGeometry(E.createRoundedBox(0.34, 0.042, 0.105, 0.014, 2, [0.48, 0.26, 0.14]), E.mat4TRS([0, 0.22, 0.004])),
      E.transformGeometry(E.createSphere(0.095, 0.042, 0.045, 14, 8, [0.54, 0.30, 0.16], true), E.mat4TRS([0, 0.236, 0.004]))
    ];
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(clockCabinetParts)),
      texture: textures.woodDark,
      spec: 0.45,
      pickKey: 'prop_clock',
      sortLayer: 1,
      matrix: E.mat4TRS([1.48, 1.90, -1.30])
    });
    // Turned 24-segment brass bezel ring around dial
    var bezelRingProfile = [
      [0.105, 0.0], [0.124, 0.0], [0.128, 0.012], [0.116, 0.020], [0.104, 0.014], [0.105, 0.0]
    ];
    addNode({
      mesh: latheMesh(bezelRingProfile, 24, [0.86, 0.70, 0.28]),
      spec: 0.85,
      pickKey: 'prop_clock',
      sortLayer: 2,
      matrix: E.mat4TRS([1.48, 1.94, -1.258], [Math.PI / 2, 0, 0])
    });
    addNode({
      mesh: quadMesh(0.22, 0.22, [1, 1, 1]),
      texture: textures.clockFace,
      spec: 0.35,
      pickKey: 'prop_clock',
      sortLayer: 2,
      matrix: E.mat4TRS([1.48, 1.94, -1.251])
    });
    var clockHourHand = addNode({
      mesh: rboxMesh(0.011, 0.065, 0.006, 0.002, 1, [0.12, 0.09, 0.07]),
      pickKey: 'prop_clock',
      sortLayer: 3,
      matrix: E.mat4Identity()
    });
    var clockMinHand = addNode({
      mesh: rboxMesh(0.008, 0.088, 0.006, 0.002, 1, [0.15, 0.11, 0.09]),
      pickKey: 'prop_clock',
      sortLayer: 3,
      matrix: E.mat4Identity()
    });
    // Cylindrical rod + smooth brass lentil pendulum bob
    var pendParts = [
      E.transformGeometry(E.createCylinder(0.004, 0.004, 0.16, 8, [0.82, 0.66, 0.26]), E.mat4TRS([0, -0.075, 0])),
      E.transformGeometry(E.createSphere(0.032, 0.032, 0.011, 16, 10, [0.92, 0.76, 0.30]), E.mat4TRS([0, -0.155, 0]))
    ];
    var clockPendulum = addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(pendParts)),
      spec: 0.85,
      pickKey: 'prop_clock',
      sortLayer: 3,
      matrix: E.mat4Identity()
    });

    // Soviet Lacquered Sideboard ("Сервант с хрусталём") — hollow open showcase with real shelves!
    // Turned wooden legs under sideboard (y = 0..0.10)
    var sbLegMesh = latheMesh([[0, 0], [0.018, 0], [0.022, 0.03], [0.028, 0.10], [0, 0.10]], 12, [0.48, 0.27, 0.15]);
    addNode({ mesh: sbLegMesh, spec: 0.35, sortLayer: 1, matrix: E.mat4TRS([1.88, 0, -1.22]) });
    addNode({ mesh: sbLegMesh, spec: 0.35, sortLayer: 1, matrix: E.mat4TRS([2.32, 0, -1.22]) });
    addNode({ mesh: sbLegMesh, spec: 0.35, sortLayer: 1, matrix: E.mat4TRS([1.88, 0, -0.06]) });
    addNode({ mesh: sbLegMesh, spec: 0.35, sortLayer: 1, matrix: E.mat4TRS([2.32, 0, -0.06]) });
    // Lower sideboard cabinet (y ∈ [0.10, 0.84], x ∈ [1.82, 2.38], z ∈ [-1.30, +0.02])
    addNode({
      mesh: rboxMesh(0.56, 0.74, 1.32, 0.018, 2, [0.65, 0.38, 0.22]),
      texture: textures.woodDark,
      spec: 0.45,
      pickKey: 'prop_servant',
      sortLayer: 1,
      matrix: E.mat4TRS([2.10, 0.47, -0.64])
    });
    // Two beveled lower cabinet doors & brass handles facing room (-X) — hinged to swing open on click!
    // Dark recessed cabinet interior + cozy vintage Soviet teapot tucked inside
    addNode({
      mesh: quadMesh(1.16, 0.60, [0.16, 0.09, 0.05]),
      pickKey: 'prop_servant',
      sortLayer: 2,
      matrix: E.mat4TRS([1.819, 0.47, -0.64], [0, -Math.PI / 2, 0])
    });
    var servantDoorLParts = [
      E.transformGeometry(E.createRoundedBox(0.02, 0.62, 0.58, 0.006, 1, [0.70, 0.42, 0.24]), E.mat4TRS([0, 0, 0.29])),
      E.transformGeometry(E.createRoundedBox(0.018, 0.09, 0.014, 0.004, 1, [0.88, 0.72, 0.32]), E.mat4TRS([-0.014, 0.05, 0.54]))
    ];
    var servantDoorRParts = [
      E.transformGeometry(E.createRoundedBox(0.02, 0.62, 0.58, 0.006, 1, [0.70, 0.42, 0.24]), E.mat4TRS([0, 0, -0.29])),
      E.transformGeometry(E.createRoundedBox(0.018, 0.09, 0.014, 0.004, 1, [0.88, 0.72, 0.32]), E.mat4TRS([-0.014, 0.05, -0.54]))
    ];
    var servantDoorL = addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(servantDoorLParts)),
      texture: textures.woodDark,
      spec: 0.48,
      pickKey: 'prop_servant',
      sortLayer: 3,
      matrix: E.mat4TRS([1.815, 0.47, -1.24])
    });
    var servantDoorR = addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(servantDoorRParts)),
      texture: textures.woodDark,
      spec: 0.48,
      pickKey: 'prop_servant',
      sortLayer: 3,
      matrix: E.mat4TRS([1.815, 0.47, -0.04])
    });

    // Upper Hollow Display Showcase (y ∈ [0.84, 1.82], x ∈ [1.92, 2.38], z ∈ [-1.27, -0.01])
    // Back interior panel (x = 2.35)
    addNode({
      mesh: boxMesh(0.04, 0.96, 1.22, [0.46, 0.28, 0.18]),
      texture: textures.woodDark,
      spec: 0.40,
      pickKey: 'prop_servant',
      sortLayer: 1,
      matrix: E.mat4TRS([2.35, 1.33, -0.64])
    });
    // Top roof board (y = 1.80, top at 1.82)
    addNode({
      mesh: rboxMesh(0.46, 0.045, 1.28, 0.012, 2, [0.58, 0.33, 0.19]),
      texture: textures.woodDark,
      spec: 0.45,
      pickKey: 'prop_servant',
      sortLayer: 1,
      matrix: E.mat4TRS([2.15, 1.80, -0.64])
    });
    // Left (back-z) & Right (front-z) side walls of upper showcase
    addNode({
      mesh: rboxMesh(0.45, 0.96, 0.045, 0.010, 1, [0.56, 0.32, 0.18]),
      texture: textures.woodDark,
      spec: 0.45,
      pickKey: 'prop_servant',
      sortLayer: 1,
      matrix: E.mat4TRS([2.15, 1.32, -1.25])
    });
    addNode({
      mesh: rboxMesh(0.45, 0.96, 0.045, 0.010, 1, [0.56, 0.32, 0.18]),
      texture: textures.woodDark,
      spec: 0.45,
      pickKey: 'prop_servant',
      sortLayer: 1,
      matrix: E.mat4TRS([2.15, 1.32, -0.03])
    });
    // Middle wooden display shelf inside showcase (top surface strictly at y = 1.315)
    addNode({
      mesh: rboxMesh(0.40, 0.032, 1.20, 0.006, 1, [0.64, 0.37, 0.21]),
      texture: textures.woodDark,
      spec: 0.45,
      pickKey: 'prop_servant',
      sortLayer: 1,
      matrix: E.mat4TRS([2.14, 1.299, -0.64])
    });
    // White lace doily resting cleanly on the lower sideboard shelf (y = 0.844)
    addNode({
      mesh: quadMesh(0.38, 1.04, [1, 1, 1]),
      texture: textures.doily,
      sortLayer: 2,
      matrix: E.mat4TRS([2.06, 0.844, -0.64], [-Math.PI / 2, 0, 0])
    });

    // --- Items standing cleanly on the LOWER showcase shelf (y = 0.846), flanking Soviet TV "Рубин-714" ---
    var vaseProfile = [
      [0, 0], [0.038, 0], [0.040, 0.016], [0.022, 0.050], [0.058, 0.125], [0.046, 0.185], [0.064, 0.235], [0.056, 0.235], [0.038, 0.17], [0, 0.155]
    ];
    addNode({
      mesh: latheMesh(vaseProfile, 20, [0.86, 0.94, 1.0]),
      emissive: 0.18,
      spec: 0.85,
      pickKey: 'prop_servant',
      sortLayer: 2,
      matrix: E.mat4TRS([2.14, 0.846, -1.09])
    });
    var gobletProfile = [
      [0, 0], [0.032, 0], [0.030, 0.008], [0.007, 0.018], [0.007, 0.072], [0.028, 0.090], [0.038, 0.148], [0.033, 0.148], [0.022, 0.095], [0, 0.092]
    ];
    var gobletMesh = latheMesh(gobletProfile, 20, [0.84, 0.93, 1.0]);
    addNode({
      mesh: gobletMesh,
      emissive: 0.18,
      spec: 0.85,
      pickKey: 'prop_servant',
      sortLayer: 2,
      matrix: E.mat4TRS([2.02, 0.846, -0.95])
    });
    addNode({
      mesh: gobletMesh,
      emissive: 0.18,
      spec: 0.85,
      pickKey: 'prop_servant',
      sortLayer: 2,
      matrix: E.mat4TRS([2.02, 0.846, -0.32])
    });
    var matryoshkaProfile = [
      [0, 0], [0.038, 0], [0.054, 0.034], [0.050, 0.078], [0.034, 0.108], [0.040, 0.132], [0.036, 0.160], [0.020, 0.178], [0, 0.182]
    ];
    addNode({
      mesh: latheMesh(matryoshkaProfile, 20, [0.88, 0.22, 0.20]),
      spec: 0.45,
      pickKey: 'prop_servant',
      sortLayer: 2,
      matrix: E.mat4TRS([2.11, 0.846, -0.18])
    });

    // --- Soviet Color TV "РУБИН-714" resting cleanly on the white lace doily (y = 0.846) ---
    var tvScreen = window.App.Textures.createTvScreen(gl);
    var tvBasePos = [2.09, 0.846, -0.64];
    var tvYaw = -Math.PI / 2 + 0.10;
    var tvRootMat = E.mat4TRS(tvBasePos, [0, tvYaw, 0]);
    function tvLocal(x, y, z, rot, scale) {
      return E.mat4Multiply(tvRootMat, E.mat4TRS([x, y, z], rot, scale));
    }

    // 4 bakelite feet under wooden cabinet (y_local = 0..0.012)
    var tvFootMesh = cylMesh(0.018, 0.022, 0.012, 12, [0.14, 0.11, 0.10]);
    var tvFootXs = [-0.19, 0.19];
    var tvFootZs = [-0.095, 0.095];
    for (var tfx = 0; tfx < 2; tfx++) {
      for (var tfz = 0; tfz < 2; tfz++) {
        addNode({ mesh: tvFootMesh, spec: 0.20, pickKey: 'tv_power', sortLayer: 2, matrix: tvLocal(tvFootXs[tfx], 0.006, tvFootZs[tfz]) });
      }
    }
    // Wooden veneer cabinet body (0.46w x 0.285h x 0.27d, y_local = 0.012..0.297)
    addNode({
      mesh: rboxMesh(0.46, 0.285, 0.27, 0.014, 2, [0.68, 0.37, 0.20], 1, 1),
      texture: textures.woodDark,
      spec: 0.52,
      pickKey: 'tv_power',
      sortLayer: 2,
      matrix: tvLocal(0, 0.1545, 0)
    });
    // Tapered rear CRT neck housing behind cabinet
    addNode({
      mesh: rboxMesh(0.24, 0.17, 0.075, 0.016, 2, [0.22, 0.18, 0.16]),
      spec: 0.18,
      pickKey: 'tv_power',
      sortLayer: 2,
      matrix: tvLocal(-0.05, 0.154, -0.145)
    });
    // Recessed dark bezel front face around CRT screen
    addNode({
      mesh: rboxMesh(0.292, 0.244, 0.018, 0.010, 1, [0.16, 0.14, 0.13]),
      spec: 0.30,
      pickKey: 'tv_power',
      sortLayer: 3,
      matrix: tvLocal(-0.06, 0.155, 0.130)
    });
    // Inner silver trim frame (4 beveled moldings)
    var tvTrimParts = [
      E.transformGeometry(E.createRoundedBox(0.276, 0.011, 0.012, 0.003, 1, [0.76, 0.72, 0.64]), E.mat4TRS([0, 0.104, 0])),
      E.transformGeometry(E.createRoundedBox(0.276, 0.011, 0.012, 0.003, 1, [0.76, 0.72, 0.64]), E.mat4TRS([0, -0.104, 0])),
      E.transformGeometry(E.createRoundedBox(0.011, 0.218, 0.012, 0.003, 1, [0.76, 0.72, 0.64]), E.mat4TRS([-0.134, 0, 0])),
      E.transformGeometry(E.createRoundedBox(0.011, 0.218, 0.012, 0.003, 1, [0.76, 0.72, 0.64]), E.mat4TRS([0.134, 0, 0]))
    ];
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(tvTrimParts)),
      spec: 0.65,
      pickKey: 'tv_power',
      sortLayer: 3,
      matrix: tvLocal(-0.06, 0.155, 0.136)
    });
    // Convex 4:3 CRT Screen (256x192 procedural dynamic texture)
    var tvScreenNode = addNode({
      mesh: curvedQuadMesh(0.258, 0.194, 0.008, 6, 6, [1, 1, 1]),
      texture: tvScreen.texture,
      isScreen: true,
      emissive: 0.06,
      pickKey: 'tv_power',
      sortLayer: 4,
      matrix: tvLocal(-0.06, 0.155, 0.137)
    });
    // Right control panel backdrop plate (x_local = +0.152)
    addNode({
      mesh: rboxMesh(0.114, 0.244, 0.012, 0.004, 1, [0.18, 0.15, 0.13]),
      spec: 0.26,
      pickKey: 'tv_power',
      sortLayer: 3,
      matrix: tvLocal(0.152, 0.155, 0.132)
    });
    // Speaker slats & chrome "РУБИН-714" badge on upper control panel
    addNode({
      mesh: quadMesh(0.098, 0.106, [1, 1, 1]),
      texture: textures.tvFrontPanel,
      spec: 0.25,
      pickKey: 'tv_power',
      sortLayer: 4,
      matrix: tvLocal(0.152, 0.212, 0.139)
    });
    // Chunky PTK rotary channel selector knob (rotates per channel!)
    var tvKnobParts = [
      E.transformGeometry(E.createCylinder(0.025, 0.027, 0.020, 16, [0.22, 0.20, 0.18]), E.mat4RotateX(Math.PI / 2)),
      E.transformGeometry(E.createCylinder(0.017, 0.017, 0.023, 14, [0.76, 0.72, 0.64]), E.mat4RotateX(Math.PI / 2)),
      E.transformGeometry(E.createBox(0.004, 0.019, 0.008, [0.12, 0.10, 0.09]), E.mat4TRS([0, 0.007, 0.012]))
    ];
    var tvChannelKnobNode = addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(tvKnobParts)),
      spec: 0.62,
      pickKey: 'tv_channel',
      sortLayer: 4,
      matrix: tvLocal(0.152, 0.118, 0.145)
    });
    // Lower secondary fine-tune / brightness knob (also cycles channel for easy hit area)
    addNode({
      mesh: cylMesh(0.013, 0.015, 0.016, 14, [0.24, 0.21, 0.19]),
      spec: 0.45,
      pickKey: 'tv_channel',
      sortLayer: 4,
      matrix: tvLocal(0.126, 0.058, 0.142, [Math.PI / 2, 0, 0])
    });
    // Power push-button (depresses when powered on)
    var tvPowerBtnNode = addNode({
      mesh: rboxMesh(0.028, 0.022, 0.016, 0.003, 1, [0.78, 0.20, 0.18]),
      spec: 0.40,
      pickKey: 'tv_power',
      sortLayer: 4,
      matrix: tvLocal(0.174, 0.058, 0.143)
    });
    // Power indicator LED + soft halo
    var tvLedNode = addNode({
      mesh: sphereMesh(0.005, 0.005, 0.005, 8, 6, [1, 1, 1]),
      tint: [0.24, 0.16, 0.12],
      emissive: 0.0,
      noPick: true,
      sortLayer: 4,
      matrix: tvLocal(0.152, 0.082, 0.140)
    });
    var tvLedHalo = addNode({
      mesh: quadMesh(0.032, 0.032, [1, 1, 1]),
      texture: textures.radialGlow,
      tint: [1.0, 0.35, 0.20],
      emissive: 0.9,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      noPick: true,
      sortLayer: 4,
      visible: false,
      matrix: tvLocal(0.152, 0.082, 0.143)
    });
    // Rabbit-ears V-antenna on top (reaches y_local ~ 0.412 -> world 1.258 < middle shelf 1.283!)
    var antParts = [
      E.transformGeometry(E.createCylinder(0.024, 0.034, 0.016, 12, [0.16, 0.14, 0.14]), E.mat4TRS([0, 0.008, 0])),
      E.transformGeometry(E.createCylinder(0.0022, 0.0038, 0.118, 8, [0.86, 0.88, 0.92]), E.mat4TRS([-0.044, 0.060, 0], [0, 0, 0.66])),
      E.transformGeometry(E.createCylinder(0.0022, 0.0038, 0.118, 8, [0.86, 0.88, 0.92]), E.mat4TRS([0.044, 0.060, 0], [0, 0, -0.66])),
      E.transformGeometry(E.createSphere(0.006, 0.006, 0.006, 8, 6, [0.88, 0.90, 0.94]), E.mat4TRS([-0.080, 0.106, 0])),
      E.transformGeometry(E.createSphere(0.006, 0.006, 0.006, 8, 6, [0.88, 0.90, 0.94]), E.mat4TRS([0.080, 0.106, 0]))
    ];
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(antParts)),
      spec: 0.90,
      noPick: true,
      sortLayer: 3,
      matrix: tvLocal(-0.04, 0.297, -0.02)
    });
    // Subtle additive glow sprites tinted by current TV channel
    var tvScreenGlowNode = addNode({
      mesh: quadMesh(0.42, 0.32, [1, 1, 1]),
      texture: textures.radialGlow,
      tint: [0.95, 0.72, 0.36],
      emissive: 0.88,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      noPick: true,
      sortLayer: 4,
      visible: false,
      matrix: tvLocal(-0.06, 0.155, 0.168)
    });
    var tvShelfGlowNode = addNode({
      mesh: quadMesh(0.36, 0.20, [1, 1, 1]),
      texture: textures.radialGlow,
      tint: [0.95, 0.72, 0.36],
      emissive: 0.82,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      noPick: true,
      sortLayer: 2,
      visible: false,
      matrix: tvLocal(-0.06, 0.003, 0.185, [-Math.PI / 2, 0, 0])
    });

    // --- Items standing cleanly on the MIDDLE showcase shelf (y = 1.316) ---
    var cupSetParts = [
      // Porcelain saucer
      E.createLathe([[0, 0], [0.032, 0], [0.052, 0.008], [0.048, 0.010], [0.028, 0.004], [0, 0.004]], 18, [0.95, 0.93, 0.88]),
      // Porcelain teacup
      E.transformGeometry(
        E.createLathe([[0, 0], [0.024, 0], [0.034, 0.026], [0.038, 0.058], [0.034, 0.058], [0.028, 0.022], [0, 0.018]], 18, [0.96, 0.94, 0.90]),
        E.mat4TRS([0, 0.005, 0])
      ),
      // Cup handle
      E.createTube(E.sampleBezier([0.034, 0.052, 0], [0.056, 0.050, 0], [0.056, 0.022, 0], [0.030, 0.022, 0], 8), 0.0045, 8, [0.94, 0.91, 0.85])
    ];
    var cupSetMesh = E.uploadMesh(gl, E.mergeGeometries(cupSetParts));
    addNode({ mesh: cupSetMesh, emissive: 0.12, spec: 0.55, pickKey: 'prop_servant', sortLayer: 2, matrix: E.mat4TRS([2.11, 1.316, -0.92], [0, 0.4, 0]) });
    addNode({ mesh: cupSetMesh, emissive: 0.12, spec: 0.55, pickKey: 'prop_servant', sortLayer: 2, matrix: E.mat4TRS([2.10, 1.316, -0.68], [0, -0.3, 0]) });
    // Crystal sugar bowl / decanter on middle shelf
    var crystalBowlProfile = [
      [0, 0], [0.034, 0], [0.058, 0.035], [0.062, 0.080], [0.048, 0.110], [0.054, 0.120], [0.046, 0.120], [0.040, 0.095], [0, 0.088]
    ];
    addNode({
      mesh: latheMesh(crystalBowlProfile, 20, [0.85, 0.94, 1.0]),
      emissive: 0.18,
      spec: 0.85,
      pickKey: 'prop_servant',
      sortLayer: 2,
      matrix: E.mat4TRS([2.11, 1.316, -0.34])
    });

    // Rounded Soviet encyclopedias resting cleanly on sideboard top (y = 1.822)
    addNode({
      mesh: rboxMesh(0.24, 0.05, 0.30, 0.007, 1, [0.22, 0.36, 0.56]),
      matrix: E.mat4TRS([2.12, 1.847, -0.90])
    });
    addNode({
      mesh: rboxMesh(0.22, 0.045, 0.28, 0.007, 1, [0.68, 0.22, 0.20]),
      matrix: E.mat4TRS([2.12, 1.895, -0.88], [0, 0.14, 0])
    });

    // =========================================================================
    // 5. SOVIET WOODEN DESK (Письменный стол, surface top strictly y = 0.76)
    // =========================================================================
    // Bullnose rounded desktop slab (y ∈ [0.708, 0.760])
    addNode({
      mesh: rboxMesh(2.16, 0.052, 0.93, 0.016, 2, [0.88, 0.68, 0.52], 2, 1),
      texture: textures.woodDark,
      spec: 0.45,
      sortLayer: 1,
      matrix: E.mat4TRS([0, 0.734, -0.50])
    });
    // Beveled drawer pedestals (y ∈ [0.08, 0.71])
    addNode({
      mesh: rboxMesh(0.46, 0.63, 0.80, 0.012, 2, [0.76, 0.56, 0.42]),
      texture: textures.woodDark,
      spec: 0.42,
      sortLayer: 1,
      matrix: E.mat4TRS([-0.79, 0.395, -0.52])
    });
    addNode({
      mesh: rboxMesh(0.46, 0.63, 0.80, 0.012, 2, [0.76, 0.56, 0.42]),
      texture: textures.woodDark,
      spec: 0.42,
      sortLayer: 1,
      matrix: E.mat4TRS([0.79, 0.395, -0.52])
    });
    addNode({
      mesh: rboxMesh(1.16, 0.52, 0.04, 0.008, 1, [0.62, 0.44, 0.32]),
      texture: textures.woodDark,
      spec: 0.35,
      sortLayer: 1,
      matrix: E.mat4TRS([0, 0.45, -0.88])
    });
    // Turned tapered wooden legs under both pedestals (y = 0..0.085)
    var legProfile = [[0, 0], [0.016, 0], [0.020, 0.025], [0.026, 0.085], [0, 0.085]];
    var legMesh = latheMesh(legProfile, 12, [0.55, 0.32, 0.18]);
    var legXs = [-0.96, -0.62, 0.62, 0.96];
    var legZs = [-0.18, -0.86];
    for (var lx = 0; lx < legXs.length; lx++) {
      for (var lz = 0; lz < legZs.length; lz++) {
        addNode({ mesh: legMesh, spec: 0.35, sortLayer: 1, matrix: E.mat4TRS([legXs[lx], 0, legZs[lz]]) });
      }
    }
    // 6 Individual beveled 3D drawer fronts + curved brass arch handles
    var drawerFrontMesh = rboxMesh(0.42, 0.175, 0.022, 0.007, 1, [0.78, 0.58, 0.42]);
    var handlePts = E.sampleBezier([-0.052, 0, 0], [-0.045, 0, 0.026], [0.045, 0, 0.026], [0.052, 0, 0], 8);
    var handleMesh = tubeMesh(handlePts, 0.0065, 8, [0.88, 0.72, 0.32]);
    var drawerYs = [0.58, 0.39, 0.20];
    for (var dIdx = 0; dIdx < 3; dIdx++) {
      addNode({ mesh: drawerFrontMesh, texture: textures.woodDark, spec: 0.45, sortLayer: 2, matrix: E.mat4TRS([-0.79, drawerYs[dIdx], -0.118]) });
      addNode({ mesh: drawerFrontMesh, texture: textures.woodDark, spec: 0.45, sortLayer: 2, matrix: E.mat4TRS([0.79, drawerYs[dIdx], -0.118]) });
      addNode({ mesh: handleMesh, spec: 0.85, sortLayer: 3, matrix: E.mat4TRS([-0.79, drawerYs[dIdx], -0.106]) });
      addNode({ mesh: handleMesh, spec: 0.85, sortLayer: 3, matrix: E.mat4TRS([0.79, drawerYs[dIdx], -0.106]) });
    }

    // =========================================================================
    // 6. APPLIANCE #1: SCULPTED SOVIET DESK LAMP (Настольная лампа, x = -0.74)
    // =========================================================================
    var lampX = -0.74, lampZ = -0.44;
    // 24-segment stepped molded vintage Soviet dome base (y = 0.76..0.822)
    var lampBaseProfile = [
      [0.0, 0.0], [0.106, 0.0], [0.108, 0.012], [0.100, 0.022],
      [0.090, 0.032], [0.068, 0.044], [0.032, 0.050], [0.024, 0.060], [0.0, 0.060]
    ];
    addNode({
      mesh: latheMesh(lampBaseProfile, 24, [0.18, 0.42, 0.27]),
      texture: textures.beigePlastic,
      spec: 0.42,
      matrix: E.mat4TRS([lampX, 0.76, lampZ])
    });
    // Brass base collar ring
    addNode({
      mesh: cylMesh(0.020, 0.026, 0.018, 16, [0.86, 0.70, 0.34]),
      spec: 0.85,
      matrix: E.mat4TRS([lampX, 0.825, lampZ])
    });
    // Smooth 14-step Cubic Bezier Brass Gooseneck Arm (no straight-stick kink!)
    var gooseneckPts = E.sampleBezier(
      [lampX, 0.825, lampZ],
      [lampX - 0.065, 1.03, lampZ - 0.03],
      [lampX - 0.01, 1.32, lampZ - 0.02],
      [lampX + 0.125, 1.245, lampZ + 0.005],
      14
    );
    addNode({
      mesh: tubeMesh(gooseneckPts, 0.014, 12, [0.85, 0.70, 0.34], 0.012),
      spec: 0.85,
      matrix: E.mat4Identity()
    });
    // Brass swivel knuckle joint at top of shade
    addNode({
      mesh: sphereMesh(0.021, 0.021, 0.021, 12, 8, [0.86, 0.70, 0.34]),
      spec: 0.85,
      matrix: E.mat4TRS([lampX + 0.128, 1.242, lampZ + 0.006])
    });
    // 24-segment Sculpted Bell/Dome Soviet Green Enamel Lampshade
    var shadePos = [lampX + 0.155, 1.185, lampZ + 0.012];
    var shadeProfile = [
      [0.124, -0.065], [0.128, -0.056], [0.118, -0.048], [0.102, -0.010],
      [0.080, 0.032], [0.054, 0.058], [0.038, 0.068], [0.034, 0.082], [0.0, 0.084]
    ];
    addNode({
      mesh: latheMesh(shadeProfile, 24, [0.15, 0.46, 0.27]),
      texture: textures.beigePlastic,
      spec: 0.45,
      doubleSided: true,
      matrix: E.mat4TRS(shadePos, [0.12, 0, 0.44])
    });
    // Smooth spherical glowing tungsten lightbulb inside lampshade
    var lampBulbNode = addNode({
      mesh: sphereMesh(0.030, 0.038, 0.030, 14, 10, [1.0, 0.92, 0.62]),
      emissive: 0.06,
      matrix: E.mat4TRS([shadePos[0] + 0.015, shadePos[1] - 0.035, shadePos[2] + 0.006], [0.12, 0, 0.44])
    });
    // Warm glow halo nestled inside lampshade opening
    var lampShadeHalo = addNode({
      mesh: quadMesh(0.28, 0.28, [1, 1, 1]),
      texture: textures.radialGlow,
      tint: [1.0, 0.86, 0.48],
      emissive: 1.0,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      doubleSided: true,
      noPick: true,
      sortLayer: 4,
      visible: false,
      matrix: E.mat4TRS([shadePos[0] + 0.025, shadePos[1] - 0.048, shadePos[2] + 0.018])
    });
    // Volumetric warm golden Desk Lamp light cone (open-ended smooth Lathe with Fresnel + vertical fade!)
    var lampBeamNode = addNode({
      mesh: latheMesh([[0.38, -0.27], [0.095, 0.27]], 24, [1.0, 0.88, 0.52], true),
      emissive: 0.92,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      isLightCone: true,
      doubleSided: true,
      noPick: true,
      sortLayer: 4,
      visible: false,
      matrix: E.mat4TRS([shadePos[0] + 0.115, shadePos[1] - 0.255, shadePos[2] + 0.024], [0.12, 0, 0.44])
    });
    // Rounded tactile red Lamp Power Button on front of lamp base
    var lampBtnBasePos = [lampX + 0.022, 0.808, lampZ + 0.060];
    var lampBtnNode = addNode({
      mesh: rboxMesh(0.038, 0.024, 0.032, 0.007, 2, [0.92, 0.26, 0.20]),
      spec: 0.25,
      pickKey: 'lamp_power',
      hoverGroup: 'lamp_power',
      sortLayer: 4,
      matrix: E.mat4TRS(lampBtnBasePos)
    });
    addNode({
      mesh: boxMesh(0.088, 0.068, 0.078),
      pickKey: 'lamp_power',
      pickOnly: true,
      matrix: E.mat4TRS([lampBtnBasePos[0], lampBtnBasePos[1] + 0.01, lampBtnBasePos[2]])
    });

    // Warm Floating Dust Motes shimmering inside the Desk Lamp cone of light
    var dustMesh = sphereMesh(0.0042, 0.0042, 0.0042, 6, 4, [1.0, 0.92, 0.66]);
    var lampDust = [];
    for (var dm = 0; dm < 14; dm++) {
      var dmNode = addNode({
        mesh: dustMesh,
        emissive: 0.95,
        noPick: true,
        sortLayer: 4,
        visible: false,
        matrix: E.mat4Identity()
      });
      lampDust.push({
        node: dmNode,
        bx: lampX + 0.06 + ((dm * 0.053) % 0.24),
        by: 0.81 + ((dm * 0.071) % 0.30),
        bz: lampZ - 0.08 + ((dm * 0.047) % 0.18),
        phase: dm * 0.83
      });
    }

    // =========================================================================
    // 7. APPLIANCE #2: SCULPTED CRT MONITOR (ЭЛТ-Монитор, x = -0.04)
    // =========================================================================
    var monX = -0.04, monZ = -0.52;
    // 22-segment flared swivel pedestal dish + spherical tilt ball-joint
    var monStandProfile = [
      [0.0, 0.0], [0.148, 0.0], [0.150, 0.012], [0.132, 0.028],
      [0.104, 0.040], [0.080, 0.048], [0.068, 0.072], [0.0, 0.072]
    ];
    addNode({
      mesh: latheMesh(monStandProfile, 22, [0.92, 0.89, 0.82]),
      texture: textures.beigePlastic,
      spec: 0.18,
      pickKey: 'monitor_body',
      matrix: E.mat4TRS([monX, 0.76, monZ])
    });
    addNode({
      mesh: sphereMesh(0.074, 0.056, 0.074, 16, 10, [0.88, 0.85, 0.78]),
      texture: textures.beigePlastic,
      spec: 0.18,
      pickKey: 'monitor_body',
      matrix: E.mat4TRS([monX, 0.865, monZ])
    });
    // Rounded sculptural CRT outer bezel shell (segs=3 for smooth beveled edges!)
    addNode({
      mesh: rboxMesh(0.472, 0.390, 0.155, 0.026, 3, [0.97, 0.94, 0.88]),
      texture: textures.beigePlastic,
      spec: 0.18,
      pickKey: 'monitor_body',
      matrix: E.mat4TRS([monX, 1.072, -0.476])
    });
    // 4 Beveled inner picture-frame moldings around CRT screen opening
    var bezelInnerParts = [
      E.transformGeometry(E.createRoundedBox(0.404, 0.016, 0.020, 0.005, 1, [0.30, 0.29, 0.27]), E.mat4TRS([0, 0.146, 0])),
      E.transformGeometry(E.createRoundedBox(0.404, 0.016, 0.020, 0.005, 1, [0.24, 0.23, 0.22]), E.mat4TRS([0, -0.146, 0])),
      E.transformGeometry(E.createRoundedBox(0.016, 0.300, 0.020, 0.005, 1, [0.26, 0.25, 0.24]), E.mat4TRS([-0.194, 0, 0])),
      E.transformGeometry(E.createRoundedBox(0.016, 0.300, 0.020, 0.005, 1, [0.26, 0.25, 0.24]), E.mat4TRS([0.194, 0, 0]))
    ];
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(bezelInnerParts)),
      spec: 0.22,
      pickKey: 'monitor_body',
      sortLayer: 3,
      matrix: E.mat4TRS([SCREEN_RECT.cx, SCREEN_RECT.cy, -0.402])
    });
    // Rounded tapered CRT rear housing + cylindrical tube neck bump + top ventilation grille slots
    addNode({
      mesh: rboxMesh(0.37, 0.30, 0.18, 0.036, 2, [0.91, 0.88, 0.81]),
      texture: textures.beigePlastic,
      spec: 0.16,
      pickKey: 'monitor_body',
      sortLayer: 2,
      matrix: E.mat4TRS([monX, 1.075, -0.615])
    });
    var crtVentParts = [];
    for (var vs = 0; vs < 5; vs++) {
      crtVentParts.push(
        E.transformGeometry(
          E.createBox(0.24, 0.005, 0.009, [0.36, 0.34, 0.30]),
          E.mat4TRS([0, 0.151, -0.048 + vs * 0.024])
        )
      );
    }
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(crtVentParts)),
      noPick: true,
      sortLayer: 2,
      matrix: E.mat4TRS([monX, 1.075, -0.615])
    });
    addNode({
      mesh: cylMesh(0.095, 0.125, 0.11, 16, [0.87, 0.84, 0.77]),
      texture: textures.beigePlastic,
      spec: 0.16,
      pickKey: 'monitor_body',
      sortLayer: 2,
      matrix: E.mat4TRS([monX, 1.075, -0.73], [-Math.PI / 2, 0, 0])
    });
    // Grandma's lace doily on top of CRT monitor with gently draped 2.2cm front overhanging lip
    var doilyRoot = E.mat4TRS([monX - 0.05, 1.269, -0.476], [0, 0.06, 0]);
    var doilyParts = [
      E.transformGeometry(E.createQuad(0.28, 0.148, [1, 1, 1], 1, 0.82), E.mat4TRS([0, 0, 0], [-Math.PI / 2, 0, 0])),
      E.transformGeometry(E.createQuad(0.28, 0.024, [0.94, 0.92, 0.88], 1, 0.18), E.mat4TRS([0, -0.011, 0.079], [0.22, 0, 0]))
    ];
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(doilyParts)),
      texture: textures.doily,
      doubleSided: true,
      noPick: true,
      sortLayer: 3,
      matrix: doilyRoot
    });
    // Live 4:3 CRT Screen with subtle convex visual glass curvature (exact SCREEN_RECT untouched!)
    var monitorScreenNode = addNode({
      mesh: curvedQuadMesh(SCREEN_RECT.w, SCREEN_RECT.h, 0.007, 6, 6, [1, 1, 1]),
      texture: screenTex,
      isScreen: true,
      emissive: 0.08,
      pickKey: 'monitor_screen',
      sortLayer: 4,
      matrix: E.mat4TRS([SCREEN_RECT.cx, SCREEN_RECT.cy, SCREEN_RECT.cz])
    });
    // Yellow sticky note reminder stuck on top-right CRT monitor bezel ("2x клик — во весь экран")
    var stickerBasePos = [monX + 0.210, 1.240, -0.389];
    var stickerBaseRot = [0, 0, -0.06];
    var stickerNode = addNode({
      mesh: quadMesh(0.048, 0.046, [1, 1, 1]),
      texture: textures.monitorSticker,
      emissive: 0.10,
      doubleSided: true,
      pickKey: 'monitor_sticker',
      hoverGroup: 'monitor_sticker',
      sortLayer: 4,
      matrix: E.mat4TRS(stickerBasePos, stickerBaseRot)
    });
    // Round mini OSD buttons on lower bezel
    for (var ob = 0; ob < 3; ob++) {
      addNode({
        mesh: cylMesh(0.007, 0.008, 0.010, 12, [0.68, 0.64, 0.56]),
        spec: 0.22,
        sortLayer: 4,
        matrix: E.mat4TRS([monX - 0.02 + ob * 0.026, 0.902, -0.398], [Math.PI / 2, 0, 0])
      });
    }
    // Domed spherical Monitor Power LED + mini additive glow halo
    var monLedNode = addNode({
      mesh: sphereMesh(0.007, 0.007, 0.007, 10, 8, [0.22, 0.24, 0.22]),
      emissive: 0.0,
      sortLayer: 4,
      matrix: E.mat4TRS([monX + 0.128, 0.902, -0.397])
    });
    var monLedHalo = addNode({
      mesh: ledHaloMesh,
      texture: textures.radialGlow,
      tint: [0.98, 0.50, 0.08],
      emissive: 1.0,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      doubleSided: true,
      noPick: true,
      sortLayer: 4,
      visible: false,
      matrix: E.mat4TRS([monX + 0.128, 0.902, -0.388])
    });
    // Rounded tactile Monitor Power Button
    var monBtnPos = [monX + 0.168, 0.902, -0.395];
    var monBtnNode = addNode({
      mesh: rboxMesh(0.032, 0.022, 0.016, 0.005, 2, [0.45, 0.50, 0.56]),
      spec: 0.26,
      pickKey: 'monitor_power',
      hoverGroup: 'monitor_power',
      sortLayer: 4,
      matrix: E.mat4TRS(monBtnPos)
    });
    addNode({
      mesh: boxMesh(0.068, 0.052, 0.045),
      pickKey: 'monitor_power',
      pickOnly: true,
      matrix: E.mat4TRS([monBtnPos[0], monBtnPos[1], monBtnPos[2] + 0.006])
    });

    // =========================================================================
    // 8. APPLIANCE #3: SCULPTED PC SYSTEM UNIT (Системный блок ПК, x = +0.63)
    // =========================================================================
    var pcX = 0.63, pcZ = -0.49, pcYaw = -0.22;
    var pcRootMat = E.mat4TRS([pcX, 0.76, pcZ], [0, pcYaw, 0]);
    function pcLocalMat(lx, ly, lz, rot) {
      return E.mat4Multiply(pcRootMat, E.mat4TRS([lx, ly, lz], rot));
    }

    // 4 rubber feet under PC tower
    var pcFootMesh = cylMesh(0.016, 0.018, 0.012, 12, [0.22, 0.21, 0.20]);
    var pfx = [-0.078, 0.078], pfz = [-0.17, 0.17];
    for (var fi = 0; fi < 2; fi++) {
      for (var fj = 0; fj < 2; fj++) {
        addNode({ mesh: pcFootMesh, matrix: pcLocalMat(pfx[fi], 0.006, pfz[fj]) });
      }
    }
    // Rounded ATX tower chassis (w=0.215, h=0.435, d=0.435)
    addNode({
      mesh: rboxMesh(0.215, 0.435, 0.435, 0.015, 2, [0.94, 0.90, 0.82]),
      texture: textures.beigePlastic,
      spec: 0.18,
      matrix: pcLocalMat(0, 0.226, 0)
    });
    // Detailed front bezel texture
    addNode({
      mesh: quadMesh(0.194, 0.415, [1, 1, 1]),
      texture: textures.pcFront,
      spec: 0.18,
      sortLayer: 3,
      matrix: pcLocalMat(0, 0.226, 0.219)
    });
    // Sculpted 3D front plastic fascia accents (side cheeks, 5.25" bay bevels, lower curved lip)
    var pcFasciaParts = [
      E.transformGeometry(E.createRoundedBox(0.016, 0.422, 0.018, 0.006, 1, [0.89, 0.85, 0.76]), E.mat4TRS([-0.098, 0.226, 0.215])),
      E.transformGeometry(E.createRoundedBox(0.016, 0.422, 0.018, 0.006, 1, [0.89, 0.85, 0.76]), E.mat4TRS([0.098, 0.226, 0.215])),
      // Raised 5.25" CD-ROM drive bezel frame
      E.transformGeometry(E.createRoundedBox(0.160, 0.048, 0.012, 0.004, 1, [0.87, 0.83, 0.74]), E.mat4TRS([0, 0.378, 0.218])),
      // Curved lower intake bumper
      E.transformGeometry(E.createRoundedBox(0.192, 0.072, 0.016, 0.008, 2, [0.88, 0.84, 0.75]), E.mat4TRS([0, 0.056, 0.217]))
    ];
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(pcFasciaParts)),
      spec: 0.18,
      sortLayer: 3,
      matrix: pcRootMat
    });
    // Recessed circular power button collar + 20-segment domed metallic-blue PC Power Button
    var pcCollarProfile = [[0.022, 0], [0.032, 0], [0.032, 0.008], [0.024, 0.012], [0.020, 0.004]];
    addNode({
      mesh: latheMesh(pcCollarProfile, 20, [0.76, 0.72, 0.64]),
      spec: 0.25,
      sortLayer: 4,
      matrix: pcLocalMat(0.0, 0.180, 0.218, [Math.PI / 2, 0, 0])
    });
    var pcPowerBtnNode = addNode({
      mesh: sphereMesh(0.022, 0.022, 0.013, 18, 10, [0.36, 0.54, 0.78]),
      spec: 0.45,
      pickKey: 'pc_power',
      hoverGroup: 'pc_power',
      sortLayer: 4,
      matrix: pcLocalMat(0.0, 0.180, 0.224)
    });
    addNode({
      mesh: boxMesh(0.088, 0.072, 0.05),
      pickKey: 'pc_power',
      pickOnly: true,
      matrix: pcLocalMat(0.0, 0.180, 0.232)
    });
    // Domed spherical PC Power LED & HDD LED + mini additive halos
    var pcPowerLedNode = addNode({
      mesh: sphereMesh(0.007, 0.007, 0.007, 10, 8, [0.18, 0.24, 0.18]),
      emissive: 0.0,
      sortLayer: 4,
      matrix: pcLocalMat(-0.044, 0.180, 0.223)
    });
    var pcPowerLedHalo = addNode({
      mesh: ledHaloMesh,
      texture: textures.radialGlow,
      tint: [0.26, 0.98, 0.36],
      emissive: 1.0,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      doubleSided: true,
      noPick: true,
      sortLayer: 4,
      visible: false,
      matrix: pcLocalMat(-0.044, 0.180, 0.233)
    });
    var pcHddLedNode = addNode({
      mesh: sphereMesh(0.007, 0.007, 0.007, 10, 8, [0.24, 0.16, 0.12]),
      emissive: 0.0,
      sortLayer: 4,
      matrix: pcLocalMat(0.044, 0.180, 0.223)
    });
    var pcHddLedHalo = addNode({
      mesh: ledHaloMesh,
      texture: textures.radialGlow,
      tint: [1.0, 0.48, 0.10],
      emissive: 1.0,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      doubleSided: true,
      noPick: true,
      sortLayer: 4,
      visible: false,
      matrix: pcLocalMat(0.044, 0.180, 0.233)
    });
    // Rounded CD-ROM Eject Button & Sliding CD Tray + 24-segment Shiny CD Disc
    addNode({
      mesh: rboxMesh(0.022, 0.011, 0.012, 0.003, 1, [0.72, 0.68, 0.60]),
      spec: 0.20,
      pickKey: 'pc_cd_eject',
      hoverGroup: 'pc_cd_eject',
      sortLayer: 4,
      matrix: pcLocalMat(0.062, 0.362, 0.226)
    });
    addNode({
      mesh: boxMesh(0.05, 0.036, 0.032),
      pickKey: 'pc_cd_eject',
      pickOnly: true,
      matrix: pcLocalMat(0.062, 0.362, 0.232)
    });
    var cdTrayNode = addNode({
      mesh: rboxMesh(0.145, 0.014, 0.14, 0.004, 1, [0.30, 0.29, 0.28]),
      spec: 0.20,
      sortLayer: 4,
      visible: false,
      matrix: pcLocalMat(0, 0.382, 0.15)
    });
    var cdDiscNode = addNode({
      mesh: cylMesh(0.056, 0.056, 0.004, 24, [0.72, 0.88, 0.98]),
      emissive: 0.22,
      spec: 0.90,
      pickKey: 'pc_cd_disc',
      hoverGroup: 'pc_cd_disc',
      sortLayer: 4,
      visible: false,
      matrix: pcLocalMat(0, 0.391, 0.15)
    });
    var cdDiscPickNode = addNode({
      mesh: boxMesh(0.135, 0.042, 0.135),
      pickKey: 'pc_cd_disc',
      pickOnly: true,
      visible: false,
      matrix: pcLocalMat(0, 0.394, 0.15)
    });

    // =========================================================================
    // 9. APPLIANCE #4: SCULPTED STEREO SPEAKERS (Колонки 2.0 + 3D динамики!)
    // =========================================================================
    // Concave Lathe Speaker Cone + Spherical Central Dust Cap
    var wooferConeProfile = [
      [0.012, 0.002], [0.033, 0.011], [0.039, 0.013], [0.041, 0.009], [0.041, 0.0]
    ];
    var wooferParts = [
      E.createLathe(wooferConeProfile, 20, [0.18, 0.17, 0.20]),
      E.transformGeometry(E.createSphere(0.014, 0.008, 0.014, 14, 8, [0.30, 0.29, 0.34], true), E.mat4TRS([0, 0.002, 0]))
    ];
    var wooferMesh = E.uploadMesh(gl, E.mergeGeometries(wooferParts));
    var tweeterParts = [
      E.createLathe([[0.008, 0.001], [0.020, 0.007], [0.025, 0.009], [0.027, 0.005], [0.027, 0.0]], 18, [0.22, 0.21, 0.24]),
      E.transformGeometry(E.createSphere(0.009, 0.006, 0.009, 12, 6, [0.50, 0.48, 0.54], true), E.mat4TRS([0, 0.001, 0]))
    ];
    var tweeterMesh = E.uploadMesh(gl, E.mergeGeometries(tweeterParts));

    // Left Speaker (x = -0.40, z = -0.45)
    var spkLMat = E.mat4TRS([-0.40, 0.76, -0.45], [0, 0.20, 0]);
    function spkLLocal(lx, ly, lz, rot, scl) {
      return E.mat4Multiply(spkLMat, E.mat4TRS([lx, ly, lz], rot, scl));
    }
    addNode({
      mesh: rboxMesh(0.124, 0.240, 0.142, 0.020, 3, [0.76, 0.56, 0.40]),
      texture: textures.woodDark,
      spec: 0.42,
      matrix: spkLLocal(0, 0.120, 0)
    });
    addNode({
      mesh: rboxMesh(0.098, 0.202, 0.012, 0.008, 2, [0.16, 0.15, 0.18]),
      spec: 0.14,
      sortLayer: 3,
      matrix: spkLLocal(0, 0.122, 0.068)
    });
    var spkLTweeter = addNode({
      mesh: tweeterMesh,
      spec: 0.32,
      sortLayer: 4,
      matrix: spkLLocal(0, 0.180, 0.070, [Math.PI / 2, 0, 0])
    });
    var spkLWoofer = addNode({
      mesh: wooferMesh,
      spec: 0.28,
      sortLayer: 4,
      matrix: spkLLocal(0, 0.095, 0.070, [Math.PI / 2, 0, 0])
    });

    // Right Active Speaker (x = +0.32, z = -0.44) — Power Button + Sculpted Volume Knob!
    var spkRMat = E.mat4TRS([0.32, 0.76, -0.44], [0, -0.18, 0]);
    function spkRLocal(lx, ly, lz, rot, scl) {
      return E.mat4Multiply(spkRMat, E.mat4TRS([lx, ly, lz], rot, scl));
    }
    addNode({
      mesh: rboxMesh(0.126, 0.242, 0.144, 0.020, 3, [0.76, 0.56, 0.40]),
      texture: textures.woodDark,
      spec: 0.42,
      matrix: spkRLocal(0, 0.121, 0)
    });
    addNode({
      mesh: rboxMesh(0.100, 0.148, 0.012, 0.008, 2, [0.16, 0.15, 0.18]),
      spec: 0.14,
      sortLayer: 3,
      matrix: spkRLocal(0, 0.158, 0.069)
    });
    var spkRTweeter = addNode({
      mesh: tweeterMesh,
      spec: 0.32,
      sortLayer: 4,
      matrix: spkRLocal(0, 0.198, 0.071, [Math.PI / 2, 0, 0])
    });
    var spkRWoofer = addNode({
      mesh: wooferMesh,
      spec: 0.28,
      sortLayer: 4,
      matrix: spkRLocal(0, 0.130, 0.071, [Math.PI / 2, 0, 0], [0.88, 0.88, 0.88])
    });
    // Beveled metallic-dark lower control faceplate
    addNode({
      mesh: rboxMesh(0.106, 0.068, 0.010, 0.005, 1, [0.24, 0.23, 0.26]),
      spec: 0.28,
      sortLayer: 3,
      matrix: spkRLocal(0, 0.044, 0.070)
    });
    // Rounded tactile Speaker Power Button (left)
    var spkPowerBtnNode = addNode({
      mesh: rboxMesh(0.022, 0.020, 0.016, 0.004, 2, [0.85, 0.28, 0.24]),
      spec: 0.24,
      pickKey: 'speaker_power',
      hoverGroup: 'speaker_power',
      sortLayer: 4,
      matrix: spkRLocal(-0.034, 0.036, 0.078)
    });
    addNode({
      mesh: boxMesh(0.034, 0.054, 0.048),
      pickKey: 'speaker_power',
      pickOnly: true,
      matrix: spkRLocal(-0.034, 0.038, 0.084)
    });
    // Domed Speaker Power LED + mini additive halo
    var spkLedNode = addNode({
      mesh: sphereMesh(0.006, 0.006, 0.006, 10, 8, [0.18, 0.22, 0.18]),
      emissive: 0.0,
      sortLayer: 4,
      matrix: spkRLocal(-0.034, 0.062, 0.076)
    });
    var spkLedHalo = addNode({
      mesh: ledHaloMesh,
      texture: textures.radialGlow,
      tint: [0.28, 0.98, 0.42],
      emissive: 1.0,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      doubleSided: true,
      noPick: true,
      sortLayer: 4,
      visible: false,
      matrix: spkRLocal(-0.034, 0.062, 0.085)
    });
    // Physical "Next Track" Button (center of right speaker control panel!)
    var spkTrackBtnNode = addNode({
      mesh: rboxMesh(0.018, 0.018, 0.014, 0.004, 2, [0.44, 0.68, 0.78]),
      spec: 0.25,
      pickKey: 'speaker_next',
      hoverGroup: 'speaker_next',
      sortLayer: 4,
      matrix: spkRLocal(-0.006, 0.036, 0.078)
    });
    addNode({
      mesh: boxMesh(0.026, 0.048, 0.044),
      pickKey: 'speaker_next',
      pickOnly: true,
      matrix: spkRLocal(-0.006, 0.038, 0.084)
    });
    // 22-segment Sculpted Beveled Rotary Volume Knob (right)
    var knobProfile = [
      [0.0, 0.0], [0.021, 0.0], [0.021, 0.005], [0.019, 0.007],
      [0.018, 0.020], [0.015, 0.023], [0.0, 0.023]
    ];
    var spkKnobCyl = addNode({
      mesh: latheMesh(knobProfile, 22, [0.68, 0.66, 0.62]),
      spec: 0.42,
      pickKey: 'speaker_volume',
      hoverGroup: 'speaker_volume',
      sortLayer: 4,
      matrix: spkRLocal(0.029, 0.044, 0.074, [Math.PI / 2, 0, 0])
    });
    var spkKnobNotch = addNode({
      mesh: rboxMesh(0.005, 0.015, 0.006, 0.002, 1, [1.0, 0.98, 0.88]),
      emissive: 0.28,
      pickKey: 'speaker_volume',
      hoverGroup: 'speaker_volume',
      sortLayer: 4,
      matrix: spkRLocal(0.029, 0.052, 0.097)
    });
    addNode({
      mesh: boxMesh(0.048, 0.058, 0.054),
      pickKey: 'speaker_volume',
      pickOnly: true,
      matrix: spkRLocal(0.029, 0.044, 0.090)
    });
    var spkKnobCenterMat = spkRLocal(0.029, 0.044, 0.086);
    var volumeKnobPos = [spkKnobCenterMat[12], spkKnobCenterMat[13], spkKnobCenterMat[14]];

    // Sculpted 3D Musical Notes (♪) floating above speakers!
    function makeMusicNoteMesh(col) {
      var parts = [
        E.transformGeometry(E.createSphere(0.013, 0.010, 0.008, 10, 8, col), E.mat4TRS([-0.006, -0.014, 0], [0, 0, 0.35])),
        E.transformGeometry(E.createCylinder(0.003, 0.003, 0.036, 8, col), E.mat4TRS([0.005, 0.004, 0])),
        E.transformGeometry(E.createRoundedBox(0.016, 0.007, 0.005, 0.002, 1, col), E.mat4TRS([0.012, 0.017, 0], [0, 0, -0.45]))
      ];
      return E.uploadMesh(gl, E.mergeGeometries(parts));
    }
    var noteMeshGold = makeMusicNoteMesh([0.98, 0.82, 0.36]);
    var noteMeshMint = makeMusicNoteMesh([0.52, 0.94, 0.64]);
    var musicNotes = [];
    for (var mn = 0; mn < 6; mn++) {
      var side = mn % 2 === 0 ? -0.40 : 0.32;
      var noteNode = addNode({
        mesh: mn % 2 === 0 ? noteMeshGold : noteMeshMint,
        emissive: 0.78,
        noPick: true,
        sortLayer: 4,
        visible: false,
        matrix: E.mat4Identity()
      });
      musicNotes.push({ node: noteNode, baseX: side, phase: mn * 1.05 });
    }

    // =========================================================================
    // 10. SCULPTED DESK PROPS (Keyboard, Ergonomic Mouse, Tea Set, Notepad, Cables, CD/Floppies)
    // =========================================================================
    // Retro PS/2 Keyboard with rounded wrist-lip & 4 raised 3D keycap blocks (F-row, Main, Spacebar, Numpad)
    var kbBasePos = [-0.04, 0.774, -0.22];
    var kbParts = [
      E.createRoundedBox(0.426, 0.024, 0.160, 0.009, 2, [0.94, 0.90, 0.82]),
      // Subtle raised sculpted keybank bevel rim
      E.transformGeometry(E.createRoundedBox(0.402, 0.010, 0.132, 0.004, 1, [0.85, 0.81, 0.73]), E.mat4TRS([0, 0.010, -0.004]))
    ];
    var keyboardNode = addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(kbParts)),
      texture: textures.beigePlastic,
      spec: 0.18,
      pickKey: 'prop_keyboard',
      matrix: E.mat4TRS(kbBasePos, [0.06, 0, 0])
    });
    // Build keyboard top plate + 4 low-profile 3D raised keycap clusters with matching UVs into keyboardTop (512x256)
    var kbTopGeo = E.createQuad(0.400, 0.136, [1, 1, 1], 1, 1, 1, 1);
    (function appendKeycapBlocks(g) {
      var kw = 0.400, kh = 0.136;
      var blocks = [
        [0.048, 0.676, 0.760, 0.854, 0.0055], // F-row
        [0.048, 0.690, 0.268, 0.720, 0.0068], // Main alphanumeric block
        [0.170, 0.514, 0.144, 0.244, 0.0076], // Spacebar
        [0.732, 0.948, 0.144, 0.720, 0.0068]  // Numpad & arrows block
      ];
      function emitTri(a, b, c, uva, uvb, uvc, rgb) {
        var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        var vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        var l = Math.hypot(nx, ny, nz) || 1;
        nx /= l; ny /= l; nz /= l;
        g.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        g.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
        g.uv.push(uva[0], uva[1], uvb[0], uvb[1], uvc[0], uvc[1]);
        g.col.push(rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2], rgb[0], rgb[1], rgb[2]);
      }
      function emitQ(a, b, c, d, ua, ub, uc, ud, rgb) {
        emitTri(a, b, c, ua, ub, uc, rgb);
        emitTri(a, c, d, ua, uc, ud, rgb);
      }
      var sideUV = [0.015, 0.5];
      for (var bi = 0; bi < blocks.length; bi++) {
        var bl = blocks[bi];
        var u0 = bl[0], u1 = bl[1], v0 = bl[2], v1 = bl[3], hz = bl[4];
        var x0 = (u0 - 0.5) * kw, x1 = (u1 - 0.5) * kw;
        var y0 = (v0 - 0.5) * kh, y1 = (v1 - 0.5) * kh;
        var ins = 0.0022;
        var tx0 = x0 + ins, tx1 = x1 - ins, ty0 = y0 + ins, ty1 = y1 - ins;
        var b0 = [x0, y0, 0.0005], b1 = [x1, y0, 0.0005], b2 = [x1, y1, 0.0005], b3 = [x0, y1, 0.0005];
        var t0 = [tx0, ty0, hz], t1 = [tx1, ty0, hz], t2 = [tx1, ty1, hz], t3 = [tx0, ty1, hz];
        // Top textured face
        emitQ(t0, t1, t2, t3, [u0, v0], [u1, v0], [u1, v1], [u0, v1], [1.0, 1.0, 1.0]);
        // 4 beveled side walls
        emitQ(b0, b1, t1, t0, sideUV, sideUV, sideUV, sideUV, [0.82, 0.79, 0.72]);
        emitQ(b1, b2, t2, t1, sideUV, sideUV, sideUV, sideUV, [0.76, 0.73, 0.66]);
        emitQ(b2, b3, t3, t2, sideUV, sideUV, sideUV, sideUV, [0.78, 0.75, 0.68]);
        emitQ(b3, b0, t0, t3, sideUV, sideUV, sideUV, sideUV, [0.85, 0.82, 0.75]);
      }
    })(kbTopGeo);
    var keyboardTopNode = addNode({
      mesh: E.uploadMesh(gl, kbTopGeo),
      texture: textures.keyboardTop,
      spec: 0.20,
      pickKey: 'prop_keyboard',
      sortLayer: 3,
      matrix: E.mat4TRS([kbBasePos[0], kbBasePos[1] + 0.016, kbBasePos[2] - 0.003], [-Math.PI / 2 + 0.06, 0, 0])
    });
    // Curved PS/2 keyboard cable running back behind CRT monitor
    addNode({
      mesh: tubeMesh(E.sampleBezier([-0.04, 0.778, -0.30], [-0.04, 0.772, -0.36], [0.08, 0.768, -0.40], [0.16, 0.768, -0.52], 10), 0.0045, 8, [0.76, 0.72, 0.64]),
      spec: 0.15,
      noPick: true,
      matrix: E.mat4Identity()
    });

    // All Desk & Rear Equipment Cables (lamp cord, CRT VGA + power, PC power, inter-speaker) merged in 1 mesh
    var cableDark = [0.16, 0.16, 0.18];
    var cableBeige = [0.68, 0.64, 0.56];
    var rearCableParts = [
      // Desk lamp power cord dropping over back edge of desk
      E.createTube(E.sampleBezier([lampX - 0.04, 0.768, lampZ - 0.09], [lampX - 0.10, 0.766, -0.68], [lampX - 0.15, 0.764, -0.92], [lampX - 0.16, 0.50, -0.98], 12), 0.0042, 7, cableDark),
      // CRT VGA video cable running from monitor neck to rear of PC tower
      E.createTube(E.sampleBezier([monX + 0.03, 1.03, -0.77], [monX + 0.18, 0.88, -0.82], [0.36, 0.80, -0.82], [pcX - 0.06, 0.88, -0.73], 12), 0.0052, 7, cableBeige),
      // CRT power cable drooping down behind desk
      E.createTube(E.sampleBezier([monX - 0.03, 1.02, -0.77], [monX - 0.08, 0.86, -0.86], [monX - 0.10, 0.768, -0.94], [monX - 0.10, 0.48, -0.99], 10), 0.0048, 7, cableDark),
      // PC tower AC power cable behind desk
      E.createTube(E.sampleBezier([pcX + 0.04, 0.90, -0.72], [pcX + 0.09, 0.82, -0.86], [pcX + 0.11, 0.768, -0.95], [pcX + 0.12, 0.44, -0.99], 10), 0.0052, 7, cableDark),
      // Inter-speaker audio cable looping behind CRT stand
      E.createTube(E.sampleBezier([-0.42, 0.780, -0.52], [-0.22, 0.768, -0.72], [0.08, 0.768, -0.72], [0.32, 0.780, -0.52], 12), 0.0038, 7, cableDark)
    ];
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(rearCableParts)),
      spec: 0.15,
      noPick: true,
      sortLayer: 2,
      matrix: E.mat4Identity()
    });

    // Stack of 2 CD Jewel Cases + 2 Vintage 3.5" Floppy Disks beside PC tower (1 merged mesh, noPick)
    var mediaPos = [0.87, 0.76, -0.32];
    var mediaParts = [
      // Bottom CD jewel case (classic dark spine + blue cover)
      E.transformGeometry(E.createRoundedBox(0.142, 0.011, 0.126, 0.002, 1, [0.22, 0.44, 0.78]), E.mat4TRS([0, 0.0055, 0], [0, 0.14, 0])),
      E.transformGeometry(E.createBox(0.014, 0.0112, 0.125, [0.16, 0.17, 0.20]), E.mat4TRS([-0.064, 0.0056, 0.009], [0, 0.14, 0])),
      // Top CD jewel case (staggered slightly, warm retro orange-cream cover)
      E.transformGeometry(E.createRoundedBox(0.142, 0.011, 0.126, 0.002, 1, [0.86, 0.56, 0.24]), E.mat4TRS([-0.006, 0.0165, 0.005], [0, -0.10, 0])),
      E.transformGeometry(E.createBox(0.014, 0.0112, 0.125, [0.18, 0.18, 0.20]), E.mat4TRS([-0.070, 0.0166, -0.002], [0, -0.10, 0])),
      // Lower 3.5" floppy disk (dark navy shell + silver sliding shutter + white label)
      E.transformGeometry(E.createRoundedBox(0.090, 0.0042, 0.094, 0.001, 1, [0.16, 0.24, 0.46]), E.mat4TRS([0.008, 0.0242, 0.002], [0, 0.34, 0])),
      E.transformGeometry(E.createBox(0.036, 0.0046, 0.028, [0.76, 0.79, 0.84]), E.mat4TRS([-0.005, 0.0244, -0.030], [0, 0.34, 0])),
      E.transformGeometry(E.createBox(0.064, 0.0045, 0.044, [0.94, 0.91, 0.82]), E.mat4TRS([0.015, 0.0243, 0.018], [0, 0.34, 0])),
      // Upper 3.5" floppy disk (Soviet crimson-red shell + silver shutter + cream label)
      E.transformGeometry(E.createRoundedBox(0.090, 0.0042, 0.094, 0.001, 1, [0.72, 0.18, 0.18]), E.mat4TRS([-0.002, 0.0285, -0.004], [0, -0.22, 0])),
      E.transformGeometry(E.createBox(0.036, 0.0046, 0.028, [0.78, 0.80, 0.85]), E.mat4TRS([0.005, 0.0287, -0.036], [0, -0.22, 0])),
      E.transformGeometry(E.createBox(0.064, 0.0045, 0.044, [0.95, 0.92, 0.84]), E.mat4TRS([-0.006, 0.0286, 0.012], [0, -0.22, 0]))
    ];
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(mediaParts)),
      spec: 0.34,
      noPick: true,
      sortLayer: 2,
      matrix: E.mat4TRS(mediaPos)
    });

    // Rounded Mousepad & Ergonomic Sculpted Retro Mouse + Scroll Wheel + Cord
    addNode({
      mesh: rboxMesh(0.185, 0.006, 0.165, 0.003, 2, [0.18, 0.34, 0.56]),
      sortLayer: 2,
      matrix: E.mat4TRS([0.29, 0.763, -0.22])
    });
    var mouseBasePos = [0.29, 0.767, -0.22];
    var mouseParts = [
      // Rounded ergonomic palm dome
      E.transformGeometry(E.createSphere(0.032, 0.025, 0.050, 18, 10, [0.95, 0.91, 0.83], true), E.mat4TRS([0, 0.004, 0])),
      // Base skirt
      E.transformGeometry(E.createCylinder(0.031, 0.030, 0.006, 18, [0.80, 0.76, 0.68]), E.mat4TRS([0, 0.003, 0], null, [1.0, 1.0, 1.55])),
      // Scroll wheel protruding between left & right buttons
      E.transformGeometry(E.createCylinder(0.006, 0.006, 0.007, 14, [0.36, 0.35, 0.34]), E.mat4TRS([0, 0.022, -0.025], [0, 0, Math.PI / 2]))
    ];
    var mouseNode = addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(mouseParts)),
      spec: 0.22,
      pickKey: 'prop_mouse',
      sortLayer: 3,
      matrix: E.mat4TRS(mouseBasePos, [0, -0.08, 0])
    });
    // Curved mouse cord leading toward PC tower
    addNode({
      mesh: tubeMesh(E.sampleBezier([0.295, 0.771, -0.27], [0.32, 0.768, -0.34], [0.42, 0.766, -0.39], [0.49, 0.766, -0.49], 10), 0.004, 8, [0.76, 0.72, 0.64]),
      spec: 0.15,
      noPick: true,
      matrix: E.mat4Identity()
    });

    // Sculpted Soviet Tea Glass in Metal Podstakannik + Porcelain Saucer + Amber Tea + Lemon Slice + Glass Rim + Soft Steam!
    var teaX = -0.45, teaZ = -0.22;
    // Porcelain saucer (блюдце)
    var saucerProfile = [
      [0, 0], [0.036, 0], [0.056, 0.006], [0.066, 0.013], [0.062, 0.015], [0.036, 0.006], [0, 0.005]
    ];
    addNode({
      mesh: latheMesh(saucerProfile, 22, [0.92, 0.90, 0.85]),
      spec: 0.55,
      pickKey: 'prop_tea',
      matrix: E.mat4TRS([teaX, 0.76, teaZ])
    });
    // Sculpted filigree silver podstakannik skirt
    var podProfile = [
      [0, 0], [0.037, 0], [0.039, 0.008], [0.031, 0.018], [0.036, 0.032],
      [0.037, 0.062], [0.041, 0.068], [0.036, 0.070], [0.033, 0.062], [0.033, 0.010], [0, 0.010]
    ];
    addNode({
      mesh: latheMesh(podProfile, 20, [0.78, 0.76, 0.70]),
      spec: 0.85,
      pickKey: 'prop_tea',
      matrix: E.mat4TRS([teaX, 0.765, teaZ])
    });
    // Rich dark-amber tea liquid & glossy meniscus inside glass
    addNode({
      mesh: cylMesh(0.030, 0.027, 0.072, 16, [0.42, 0.16, 0.04]),
      spec: 0.82,
      pickKey: 'prop_tea',
      matrix: E.mat4TRS([teaX, 0.806, teaZ])
    });
    // Floating yellow lemon slice inside tea
    var lemonParts = [
      E.createCylinder(0.017, 0.017, 0.0045, 14, [0.98, 0.84, 0.18]),
      E.transformGeometry(E.createCylinder(0.014, 0.014, 0.0052, 14, [1.0, 0.94, 0.52]), E.mat4TRS([0, 0.0004, 0]))
    ];
    addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(lemonParts)),
      spec: 0.38,
      noPick: true,
      sortLayer: 3,
      matrix: E.mat4TRS([teaX + 0.008, 0.843, teaZ + 0.005], [0.18, 0.4, -0.14])
    });
    // Translucent faceted Soviet glass tumbler & upper rim
    var glassRimProfile = [
      [0.028, 0.0], [0.031, 0.006], [0.0345, 0.094], [0.032, 0.095], [0.029, 0.010]
    ];
    addNode({
      mesh: latheMesh(glassRimProfile, 16, [0.88, 0.94, 0.98], false),
      alpha: 0.44,
      spec: 0.85,
      depthMask: false,
      doubleSided: true,
      noPick: true,
      sortLayer: 3,
      matrix: E.mat4TRS([teaX, 0.770, teaZ])
    });
    // Smooth curved C-shaped filigree handle (createTube)
    var teaHandlePts = E.sampleBezier([0.035, 0.062, 0], [0.066, 0.062, 0], [0.066, 0.020, 0], [0.035, 0.022, 0], 10);
    addNode({
      mesh: tubeMesh(teaHandlePts, 0.005, 8, [0.80, 0.78, 0.72]),
      spec: 0.85,
      pickKey: 'prop_tea',
      matrix: E.mat4TRS([teaX, 0.765, teaZ])
    });
    // Spoon with sculpted rounded handle tip
    var spoonParts = [
      E.createCylinder(0.003, 0.004, 0.125, 8, [0.88, 0.86, 0.82]),
      E.transformGeometry(E.createSphere(0.008, 0.014, 0.003, 10, 6, [0.90, 0.88, 0.84]), E.mat4TRS([0, 0.062, 0]))
    ];
    var teaSpoonNode = addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(spoonParts)),
      spec: 0.85,
      pickKey: 'prop_tea',
      sortLayer: 3,
      matrix: E.mat4TRS([teaX - 0.012, 0.850, teaZ], [0, 0, 0.25])
    });
    // Soft translucent radialGlow steam puffs rising from hot tea (alpha ~ 0.22)
    var steamQuadMesh = quadMesh(0.062, 0.062, [1, 1, 1]);
    var steamPuffs = [];
    for (var sp = 0; sp < 5; sp++) {
      var puffNode = addNode({
        mesh: steamQuadMesh,
        texture: textures.radialGlow,
        tint: [0.96, 0.94, 0.90],
        emissive: 0.48,
        alpha: 0.22,
        depthMask: false,
        doubleSided: true,
        noPick: true,
        sortLayer: 4,
        matrix: E.mat4Identity()
      });
      steamPuffs.push({ node: puffNode, phase: sp * 0.20 });
    }

    // Rounded Desk Notepad + Spiral Top Binding + Readable Handwritten Page + 3D Pen
    var notepadBasePos = [-0.72, 0.768, -0.19];
    var notepadParts = [
      E.createRoundedBox(0.145, 0.015, 0.175, 0.005, 2, [0.94, 0.89, 0.74]),
      E.transformGeometry(E.createCylinder(0.010, 0.010, 0.146, 12, [0.76, 0.20, 0.18]), E.mat4TRS([0, 0.004, -0.082], [0, 0, Math.PI / 2])),
      // 3D pen resting beside notepad
      E.transformGeometry(E.createCylinder(0.005, 0.005, 0.135, 10, [0.22, 0.38, 0.72]), E.mat4TRS([0.082, 0.004, 0.01], [Math.PI / 2, 0, -0.14])),
      E.transformGeometry(E.createCylinder(0.001, 0.005, 0.018, 10, [0.86, 0.76, 0.42]), E.mat4TRS([0.092, 0.004, 0.084], [Math.PI / 2, 0, -0.14]))
    ];
    var notepadNode = addNode({
      mesh: E.uploadMesh(gl, E.mergeGeometries(notepadParts)),
      pickKey: 'prop_notepad',
      hoverGroup: 'prop_notepad',
      matrix: E.mat4TRS(notepadBasePos, [0, 0.24, 0])
    });
    var notepadPageNode = addNode({
      mesh: quadMesh(0.134, 0.162, [1, 1, 1]),
      texture: textures.notepadPage,
      pickKey: 'prop_notepad',
      hoverGroup: 'prop_notepad',
      sortLayer: 3,
      matrix: E.mat4Multiply(E.mat4TRS(notepadBasePos, [0, 0.24, 0]), E.mat4TRS([0, 0.0085, 0.004], [-Math.PI / 2, 0, 0]))
    });

    // =========================================================================
    // 10b. SOFT CONTACT AO SHADOWS (Grounds desk items & Barsik visually!)
    // =========================================================================
    var shadowQuad = quadMesh(1, 1, [1, 1, 1]);
    function addContactShadow(px, py, pz, sx, sz, yaw, alpha) {
      var m = E.mat4Multiply(
        E.mat4TRS([px, py, pz], [0, yaw || 0, 0]),
        E.mat4Multiply(E.mat4RotateX(-Math.PI / 2), E.mat4Scale(sx, sz, 1))
      );
      addNode({
        mesh: shadowQuad,
        texture: textures.contactShadow,
        alpha: alpha !== undefined ? alpha : 0.42,
        noPick: true,
        sortLayer: 2,
        matrix: m
      });
    }
    var deskShadowY = 0.7615;
    addContactShadow(monX, deskShadowY, monZ, 0.40, 0.40, 0, 0.46);             // CRT Monitor stand
    addContactShadow(pcX, deskShadowY, pcZ, 0.34, 0.54, pcYaw, 0.44);           // PC System Unit
    addContactShadow(-0.40, deskShadowY, -0.45, 0.22, 0.24, 0.20, 0.42);        // Left Speaker
    addContactShadow(0.32, deskShadowY, -0.44, 0.22, 0.24, -0.18, 0.42);        // Right Speaker
    addContactShadow(lampX, deskShadowY, lampZ, 0.29, 0.29, 0, 0.44);           // Desk Lamp base
    addContactShadow(kbBasePos[0], deskShadowY, kbBasePos[2], 0.50, 0.24, 0, 0.42); // Keyboard
    addContactShadow(mouseBasePos[0], 0.7668, mouseBasePos[2], 0.11, 0.15, -0.08, 0.38); // Mouse on pad
    addContactShadow(teaX, deskShadowY, teaZ, 0.18, 0.18, 0, 0.42);             // Tea saucer
    addContactShadow(notepadBasePos[0], deskShadowY, notepadBasePos[2], 0.22, 0.26, 0.24, 0.40); // Notepad
    addContactShadow(mediaPos[0], deskShadowY, mediaPos[2], 0.21, 0.20, 0.06, 0.36);            // CD/Floppy stack
    addContactShadow(catBasePos[0], 0.969, catBasePos[2], 0.24, 0.35, 0.25, 0.42); // Cat Barsik on sill
    addContactShadow(-2.28, 0.969, -0.82, 0.19, 0.19, 0, 0.40);                 // Geranium pot on sill
    addContactShadow(tvBasePos[0], 0.8452, tvBasePos[2], 0.50, 0.31, tvYaw, 0.42); // Soviet TV "Рубин-714" on doily

    // =========================================================================
    // 10c. SOFT ADDITIVE LIGHT POOLS (Desk Lamp Pool, CRT Screen Bounce & Window Moonlight)
    // =========================================================================
    var lampPoolNode = addNode({
      mesh: shadowQuad,
      texture: textures.radialGlow,
      tint: [1.0, 0.78, 0.38],
      emissive: 0.92,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      noPick: true,
      sortLayer: 2,
      visible: false,
      matrix: E.mat4Multiply(
        E.mat4TRS([lampX + 0.20, 0.7625, lampZ + 0.04]),
        E.mat4Multiply(E.mat4RotateX(-Math.PI / 2), E.mat4Scale(0.98, 0.82, 1))
      )
    });
    var monPoolNode = addNode({
      mesh: shadowQuad,
      texture: textures.radialGlow,
      tint: [0.35, 0.62, 0.98],
      emissive: 0.88,
      alpha: 0.0,
      additive: true,
      depthMask: false,
      noPick: true,
      sortLayer: 2,
      visible: false,
      matrix: E.mat4Multiply(
        E.mat4TRS([monX, 0.7630, -0.23]),
        E.mat4Multiply(E.mat4RotateX(-Math.PI / 2), E.mat4Scale(0.88, 0.56, 1))
      )
    });
    // Soft winter moonlight rectangle spilled across parquet floor & left desk edge
    addNode({
      mesh: shadowQuad,
      texture: textures.radialGlow,
      tint: [0.46, 0.64, 0.96],
      emissive: 0.75,
      alpha: 0.15,
      additive: true,
      depthMask: false,
      noPick: true,
      sortLayer: 1,
      matrix: E.mat4Multiply(
        E.mat4TRS([-1.52, 0.004, -0.40], [0, 0.08, 0]),
        E.mat4Multiply(E.mat4RotateX(-Math.PI / 2), E.mat4Scale(1.70, 1.38, 1))
      )
    });
    addNode({
      mesh: shadowQuad,
      texture: textures.radialGlow,
      tint: [0.46, 0.64, 0.96],
      emissive: 0.70,
      alpha: 0.085,
      additive: true,
      depthMask: false,
      noPick: true,
      sortLayer: 2,
      matrix: E.mat4Multiply(
        E.mat4TRS([-0.92, 0.7622, -0.45]),
        E.mat4Multiply(E.mat4RotateX(-Math.PI / 2), E.mat4Scale(0.64, 0.72, 1))
      )
    });

    // =========================================================================
    // Dynamic Animation State
    // =========================================================================
    var anim = {
      lampIntensity: 0,
      cdOpen: false,
      cdSlide: 0,
      servantOpen: false,
      servantAngle: 0,
      kbBounce: 0,
      mouseBounce: 0,
      teaStir: 0,
      catPurrTimer: 0,
      carpetShake: 0,
      notepadFlip: 0,
      trackBtnPress: 0,
      lastPendSign: 1,
      garlandGlow: [0, 0, 0],
      stickerState: 'attached', // 'attached' | 'peeling' | 'gone'
      stickerTimer: 0,
      tvOn: false,
      tvChannel: 0,
      tvPowerAnim: 0.0,
      tvOsdTimer: 0.0
    };

    var TV_CHANNEL_COUNT = 5;

    function toggleTvPower(forceVal) {
      var next = typeof forceVal === 'boolean' ? forceVal : !anim.tvOn;
      if (next === anim.tvOn) return anim.tvOn;
      anim.tvOn = next;
      if (next) anim.tvOsdTimer = 2.4;
      return anim.tvOn;
    }

    function nextTvChannel(forceChannel) {
      if (typeof forceChannel === 'number') {
        anim.tvChannel = ((Math.floor(forceChannel) % TV_CHANNEL_COUNT) + TV_CHANNEL_COUNT) % TV_CHANNEL_COUNT;
      } else {
        anim.tvChannel = (anim.tvChannel + 1) % TV_CHANNEL_COUNT;
      }
      anim.tvOsdTimer = 2.4;
      return anim.tvChannel;
    }

    function getTvState() {
      return {
        on: anim.tvOn,
        channel: anim.tvChannel,
        count: TV_CHANNEL_COUNT,
        isSnow: anim.tvOn && anim.tvChannel === 1,
        powerAnim: anim.tvPowerAnim
      };
    }

    var STICKER_PEEL_DUR = 0.28;
    var STICKER_HOVER_DUR = 0.50;
    var STICKER_FADE_DUR = 0.28;

    function peelSticker() {
      if (anim.stickerState !== 'attached') return false;
      anim.stickerState = 'peeling';
      anim.stickerTimer = 0;
      stickerNode.noPick = true;
      return true;
    }

    function isStickerPeeled() {
      return anim.stickerState !== 'attached';
    }

    function triggerProp(key) {
      if (key === 'pc_cd_eject') anim.cdOpen = !anim.cdOpen;
      else if (key === 'prop_servant') anim.servantOpen = !anim.servantOpen;
      else if (key === 'prop_keyboard') anim.kbBounce = 1.0;
      else if (key === 'prop_mouse') anim.mouseBounce = 1.0;
      else if (key === 'prop_tea') anim.teaStir = 1.0;
      else if (key === 'prop_cat') anim.catPurrTimer = 1.2;
      else if (key === 'prop_carpet') anim.carpetShake = 1.0;
      else if (key === 'prop_notepad') anim.notepadFlip = 1.0;
      else if (key === 'speaker_next') anim.trackBtnPress = 1.0;
    }

    function update(dt, timeSec, hideCanvas) {
      var st = window.App.XPState.state;

      // 1. Lamp warm-up tungsten curve, volumetric light cone, halo, desk pool & button depression
      var targetLamp = st.lampOn ? 1.0 : 0.0;
      anim.lampIntensity += (targetLamp - anim.lampIntensity) * Math.min(1, dt * 8.5);
      lampBulbNode.emissive = 0.05 + anim.lampIntensity * 1.05;
      lampBulbNode.tint = st.lampOn ? [1.0, 0.94, 0.72] : [0.55, 0.52, 0.45];
      lampBeamNode.visible = anim.lampIntensity > 0.03;
      lampBeamNode.alpha = anim.lampIntensity * 0.22;
      lampShadeHalo.visible = anim.lampIntensity > 0.02;
      lampShadeHalo.alpha = anim.lampIntensity * 0.54;
      lampPoolNode.visible = anim.lampIntensity > 0.02;
      lampPoolNode.alpha = anim.lampIntensity * 0.30;
      var lampBtnY = lampBtnBasePos[1] - (st.lampOn ? 0.007 : 0.0);
      lampBtnNode.matrix = E.mat4TRS([lampBtnBasePos[0], lampBtnY, lampBtnBasePos[2]]);

      // 1b. Soviet Garland bulbs, additive bulb halos & gentle positional color fill
      var gMode = st.garlandMode || 0;
      var gSumR = 0, gSumG = 0, gSumB = 0;
      for (var gb = 0; gb < garlandBulbs.length; gb++) {
        var bInfo = garlandBulbs[gb];
        var litAmt = 0;
        if (gMode === 1) {
          litAmt = 0.85 + 0.15 * Math.sin(timeSec * 1.6 + bInfo.idx * 0.4);
        } else if (gMode === 2) {
          litAmt = Math.sin(timeSec * 3.8 + bInfo.idx * 1.45) > -0.15 ? 1.0 : 0.14;
        } else if (gMode === 3) {
          var wave = Math.sin(timeSec * 5.2 - bInfo.idx * 0.65) * 0.5 + 0.5;
          litAmt = 0.15 + 0.85 * wave * wave;
        }
        bInfo.node.emissive = litAmt * 1.15;
        bInfo.node.tint = [
          bInfo.baseCol[0] * (0.28 + 0.72 * litAmt),
          bInfo.baseCol[1] * (0.28 + 0.72 * litAmt),
          bInfo.baseCol[2] * (0.28 + 0.72 * litAmt)
        ];
        if (bInfo.halo) {
          bInfo.halo.visible = gMode > 0 && litAmt > 0.08;
          bInfo.halo.alpha = litAmt * 0.40;
        }
        gSumR += bInfo.baseCol[0] * litAmt;
        gSumG += bInfo.baseCol[1] * litAmt;
        gSumB += bInfo.baseCol[2] * litAmt;
      }
      var invG = garlandBulbs.length ? (1 / garlandBulbs.length) : 0;
      anim.garlandGlow = [gSumR * invG, gSumG * invG, gSumB * invG];
      garSwitchLed.emissive = gMode > 0 ? 0.95 : 0.0;
      garSwitchLed.tint = gMode > 0 ? [1.0, 0.78, 0.28] : [0.25, 0.22, 0.18];
      garSwitchLedHalo.visible = gMode > 0;
      garSwitchLedHalo.alpha = gMode > 0 ? 0.42 : 0.0;

      // 1c. Living neighbor lights in the winter panelka outside the window
      for (var lw = 0; lw < livePanelkaWins.length; lw++) {
        var lwi = livePanelkaWins[lw];
        lwi.node.visible = Math.sin((timeSec / lwi.spec.period) * Math.PI * 2 + lwi.spec.phase) > -0.15;
      }

      // 2. Monitor power LED (with warm breathing orange standby & halo!), button, screen glow & desk bounce pool
      var monBtnZ = monBtnPos[2] - (st.monitorOn ? 0.005 : 0.0);
      monBtnNode.matrix = E.mat4TRS([monBtnPos[0], monBtnPos[1], monBtnZ]);
      if (!st.monitorOn) {
        var standbyBreath = 0.22 + 0.36 * (0.5 + 0.5 * Math.sin(timeSec * 1.85));
        monLedNode.tint = [0.98, 0.50, 0.08];
        monLedNode.emissive = standbyBreath;
        monitorScreenNode.emissive = 0.06;
      } else if (st.screenMode === 'no_signal' || !st.pcOn) {
        var amberBreath = 0.48 + 0.44 * (0.5 + 0.5 * Math.sin(timeSec * 3.1));
        monLedNode.tint = [0.98, 0.68, 0.14];
        monLedNode.emissive = amberBreath;
        monitorScreenNode.emissive = 0.72;
      } else {
        monLedNode.tint = [0.26, 0.96, 0.36];
        monLedNode.emissive = 0.95;
        monitorScreenNode.emissive = 0.96;
      }
      monLedHalo.visible = monLedNode.emissive > 0.05;
      monLedHalo.tint = monLedNode.tint;
      monLedHalo.alpha = monLedNode.emissive * 0.44;
      var monGlow = getMonitorGlowColor();
      var monLum = monGlow[0] * 0.30 + monGlow[1] * 0.50 + monGlow[2] * 0.20;
      monPoolNode.visible = monLum > 0.02;
      monPoolNode.tint = monGlow;
      monPoolNode.alpha = Math.min(0.28, monLum * 0.38);

      // 3. PC Power LED, flickering HDD LED (+ mini halos) & sliding CD-ROM tray
      pcPowerBtnNode.matrix = pcLocalMat(0.0, 0.180, 0.224 - (st.pcOn ? 0.004 : 0));
      if (st.pcOn) {
        pcPowerLedNode.tint = [0.26, 0.98, 0.36];
        pcPowerLedNode.emissive = 0.95;
        var hddBlink = (Math.sin(timeSec * 19.0) * Math.sin(timeSec * 7.3)) > 0.25 ? 0.9 : 0.08;
        pcHddLedNode.tint = [1.0, 0.48, 0.10];
        pcHddLedNode.emissive = hddBlink;
      } else {
        pcPowerLedNode.tint = [0.18, 0.22, 0.18];
        pcPowerLedNode.emissive = 0.0;
        pcHddLedNode.tint = [0.22, 0.16, 0.12];
        pcHddLedNode.emissive = 0.0;
      }
      pcPowerLedHalo.visible = pcPowerLedNode.emissive > 0.05;
      pcPowerLedHalo.alpha = pcPowerLedNode.emissive * 0.44;
      pcHddLedHalo.visible = pcHddLedNode.emissive > 0.05;
      pcHddLedHalo.alpha = pcHddLedNode.emissive * 0.42;
      var targetSlide = anim.cdOpen ? 0.115 : 0.0;
      anim.cdSlide += (targetSlide - anim.cdSlide) * Math.min(1, dt * 7.0);
      var cdVisible = anim.cdSlide > 0.004;
      cdTrayNode.visible = cdVisible;
      cdDiscNode.visible = cdVisible;
      cdDiscPickNode.visible = anim.cdOpen && anim.cdSlide > 0.06;
      cdTrayNode.matrix = pcLocalMat(0, 0.382, 0.15 + anim.cdSlide);
      var cdSpin = st.secretCdUnlocked ? (timeSec * 2.8) : 0;
      cdDiscNode.matrix = pcLocalMat(0, 0.391, 0.15 + anim.cdSlide, [0, cdSpin, 0]);
      cdDiscPickNode.matrix = pcLocalMat(0, 0.394, 0.15 + anim.cdSlide);
      if (st.secretCdUnlocked) {
        cdDiscNode.tint = [0.85 + 0.15 * Math.sin(timeSec * 3), 0.92, 0.75 + 0.25 * Math.cos(timeSec * 2.3)];
        cdDiscNode.emissive = 0.38;
      }

      // 4. Speakers Power LED (+ halo), Track button, 3D Volume Knob rotation (-135° .. +135°), beat cone pulse & 3D music notes
      spkPowerBtnNode.matrix = spkRLocal(-0.034, 0.036, 0.078 - (st.speakersOn ? 0.005 : 0));
      spkLedNode.tint = st.speakersOn ? [0.28, 0.98, 0.42] : [0.18, 0.22, 0.18];
      spkLedNode.emissive = st.speakersOn ? 0.95 : 0.0;
      spkLedHalo.visible = st.speakersOn;
      spkLedHalo.alpha = st.speakersOn ? 0.42 : 0.0;

      if (anim.trackBtnPress > 0) {
        anim.trackBtnPress = Math.max(0, anim.trackBtnPress - dt * 5.0);
      }
      var trackPush = Math.sin(anim.trackBtnPress * Math.PI) * 0.006;
      spkTrackBtnNode.matrix = spkRLocal(-0.006, 0.036, 0.078 - trackPush);

      var knobAngle = (135 - st.speakerVolume * 270) * Math.PI / 180;
      var knobPivot = spkRLocal(0.029, 0.044, 0.074, [0, 0, knobAngle]);
      spkKnobCyl.matrix = E.mat4Multiply(knobPivot, E.mat4RotateX(Math.PI / 2));
      spkKnobNotch.matrix = E.mat4Multiply(knobPivot, E.mat4TRS([0, 0.010, 0.023]));

      // Warm floating dust motes in the Desk Lamp cone of light
      var showDust = anim.lampIntensity > 0.08;
      for (var dm = 0; dm < lampDust.length; dm++) {
        var dInfo = lampDust[dm];
        dInfo.node.visible = showDust;
        if (showDust) {
          var dx = dInfo.bx + Math.sin(timeSec * 0.45 + dInfo.phase) * 0.035;
          var dy = dInfo.by + Math.cos(timeSec * 0.38 + dInfo.phase * 1.3) * 0.028;
          var dz = dInfo.bz + Math.sin(timeSec * 0.52 + dInfo.phase * 0.7) * 0.025;
          var ds = anim.lampIntensity * (0.65 + 0.45 * Math.sin(timeSec * 2.1 + dInfo.phase));
          dInfo.node.matrix = E.mat4TRS([dx, dy, dz], null, [ds, ds, ds]);
        }
      }

      // Falling lightweight translucent quad snowflakes outside the window
      for (var sf = 0; sf < snowflakes.length; sf++) {
        var fInfo = snowflakes[sf];
        var fall = (timeSec * fInfo.speed + fInfo.phase) % 1.0;
        var sy = 3.55 - fall * 5.1;
        var sz = fInfo.z + Math.sin(timeSec * 0.9 + fInfo.phase * 6.28) * fInfo.drift;
        var sx = fInfo.x + Math.cos(timeSec * 0.65 + fInfo.phase * 4.0) * 0.14;
        var fSc = fInfo.scale;
        fInfo.node.matrix = E.mat4TRS([sx, sy, sz], [0, Math.PI / 2, 0], [fSc, fSc, fSc]);
      }

      var beat = (window.App.Audio && typeof window.App.Audio.getBeatLevel === 'function')
        ? window.App.Audio.getBeatLevel()
        : 0;
      var conePush = beat * 0.007;
      var coneScale = 1.0 + beat * 0.055;
      spkLWoofer.matrix = spkLLocal(0, 0.095, 0.070 + conePush, [Math.PI / 2, 0, 0], [coneScale, 1, coneScale]);
      spkLTweeter.matrix = spkLLocal(0, 0.180, 0.070 + conePush * 0.6, [Math.PI / 2, 0, 0], [coneScale, 1, coneScale]);
      spkRWoofer.matrix = spkRLocal(0, 0.130, 0.071 + conePush, [Math.PI / 2, 0, 0], [0.88 * coneScale, 0.88, 0.88 * coneScale]);
      spkRTweeter.matrix = spkRLocal(0, 0.198, 0.071 + conePush * 0.6, [Math.PI / 2, 0, 0], [coneScale, 1, coneScale]);

      var showNotes = st.speakersOn && st.speakerVolume > 0.02;
      for (var mn = 0; mn < musicNotes.length; mn++) {
        var nInfo = musicNotes[mn];
        nInfo.node.visible = showNotes;
        if (showNotes) {
          var cycle = ((timeSec * 0.55 + nInfo.phase) % 1.0);
          var nx = nInfo.baseX + Math.sin(timeSec * 2.5 + nInfo.phase) * 0.055;
          var ny = 1.03 + cycle * 0.34;
          var nz = -0.42 + Math.cos(timeSec * 2.0 + nInfo.phase) * 0.03;
          var ns = Math.sin(cycle * Math.PI) * (0.75 + 0.45 * st.speakerVolume);
          nInfo.node.matrix = E.mat4TRS([nx, ny, nz], [0, timeSec * 1.4, Math.sin(timeSec * 4) * 0.25], [ns, ns, ns]);
        }
      }

      // 5. Clock hands & swinging lentil pendulum
      var now = new Date();
      var minAng = -(now.getMinutes() / 60) * Math.PI * 2;
      var hrAng = -(((now.getHours() % 12) + now.getMinutes() / 60) / 12) * Math.PI * 2;
      var clkPivot = E.mat4TRS([1.48, 1.94, -1.246]);
      clockHourHand.matrix = E.mat4Multiply(E.mat4Multiply(clkPivot, E.mat4RotateZ(hrAng)), E.mat4TRS([0, 0.028, 0]));
      clockMinHand.matrix = E.mat4Multiply(E.mat4Multiply(clkPivot, E.mat4RotateZ(minAng)), E.mat4TRS([0, 0.04, 0.002]));
      var pendSwing = Math.sin(timeSec * 3.1) * 0.26;
      var pendSign = pendSwing >= 0 ? 1 : -1;
      if (pendSign !== anim.lastPendSign) {
        anim.lastPendSign = pendSign;
        if (window.App.Audio && window.App.Audio.playClockTick) {
          window.App.Audio.playClockTick(pendSign < 0);
        }
      }
      var pendPivot = E.mat4TRS([1.48, 1.80, -1.25]);
      clockPendulum.matrix = E.mat4Multiply(pendPivot, E.mat4RotateZ(pendSwing));

      // 6. Soft translucent tea steam quads & spoon stir animation
      for (var sp = 0; sp < steamPuffs.length; sp++) {
        var puff = steamPuffs[sp];
        var sc = (timeSec * 0.38 + puff.phase) % 1.0;
        var ps = 0.65 + sc * 1.15;
        puff.node.alpha = Math.sin(sc * Math.PI) * 0.22;
        puff.node.matrix = E.mat4TRS(
          [teaX + Math.sin(timeSec * 1.8 + sp * 1.3) * 0.014, 0.872 + sc * 0.175, teaZ + Math.cos(timeSec * 1.5 + sp) * 0.010],
          [0, 0.22 + Math.sin(timeSec * 0.6 + sp) * 0.18, 0],
          [ps, ps * 1.15, ps]
        );
      }
      if (anim.teaStir > 0) {
        anim.teaStir = Math.max(0, anim.teaStir - dt * 1.8);
        var sa = anim.teaStir * Math.PI * 4;
        teaSpoonNode.matrix = E.mat4TRS([teaX + Math.cos(sa) * 0.012, 0.852, teaZ + Math.sin(sa) * 0.012], [0, sa, 0.25]);
      }

      // 7. Sleeping cat breathing, curved tail wag, music head-bop & purr ear twitch (including glossy face & pink inner ears!)
      var breath = 1.0 + Math.sin(timeSec * 2.2) * 0.035;
      catBodyNode.matrix = E.mat4TRS(catBasePos, [0, 0.25, 0], [1, breath, 1]);
      var tailWag = Math.sin(timeSec * (anim.catPurrTimer > 0 ? 7.5 : (st.speakersOn ? 3.2 : 1.8))) * 0.26;
      catTailNode.matrix = E.mat4TRS([-2.26, 0.995, -0.39], [0, tailWag, 0]);
      var catHeadM, catEarLM, catEarRM;
      if (anim.catPurrTimer > 0) {
        anim.catPurrTimer = Math.max(0, anim.catPurrTimer - dt);
        var earTwitch = Math.sin(timeSec * 24) * 0.18;
        catEarLM = E.mat4TRS([-2.26, 1.135, -0.14], [0, 0, 0.22 + earTwitch]);
        catEarRM = E.mat4TRS([-2.19, 1.135, -0.17], [0, 0, -0.22 - earTwitch]);
        catHeadM = E.mat4TRS([-2.23, 1.07 + Math.sin(timeSec * 8) * 0.005, -0.15], [0, 0.5 + Math.sin(timeSec * 5) * 0.16, 0]);
      } else if (st.speakersOn && st.speakerVolume > 0.02) {
        // Cute subtle vibe to the speakers' beat!
        var headBobY = beat * 0.007;
        var headNodX = Math.sin(timeSec * 4.4) * 0.04 + beat * 0.12;
        var headTiltZ = Math.sin(timeSec * 2.2) * 0.07;
        var earPerk = beat * 0.16;
        catHeadM = E.mat4TRS([-2.23, 1.07 + headBobY, -0.15], [headNodX, 0.5, headTiltZ]);
        catEarLM = E.mat4TRS([-2.26, 1.135 + headBobY, -0.14], [0, 0, 0.22 + earPerk]);
        catEarRM = E.mat4TRS([-2.19, 1.135 + headBobY, -0.17], [0, 0, -0.22 - earPerk]);
      } else {
        catHeadM = E.mat4TRS([-2.23, 1.07, -0.15], [0, 0.5, 0]);
        catEarLM = E.mat4TRS([-2.26, 1.135, -0.14], [0, 0, 0.22]);
        catEarRM = E.mat4TRS([-2.19, 1.135, -0.17], [0, 0, -0.22]);
      }
      catHeadNode.matrix = catHeadM;
      catFaceNode.matrix = catHeadM;
      catEarL.matrix = catEarLM;
      catEarR.matrix = catEarRM;
      catEarInnerL.matrix = E.mat4Multiply(catEarLM, E.mat4TRS([0.006, -0.003, 0.008]));
      catEarInnerR.matrix = E.mat4Multiply(catEarRM, E.mat4TRS([0.004, -0.003, 0.009]));

      // 7b. Interactive sideboard lower cabinet doors smoothly swinging open/closed
      var targetServant = anim.servantOpen ? 0.78 : 0.0;
      anim.servantAngle += (targetServant - anim.servantAngle) * Math.min(1, dt * 6.5);
      servantDoorL.matrix = E.mat4TRS([1.815, 0.47, -1.24], [0, -anim.servantAngle, 0]);
      servantDoorR.matrix = E.mat4TRS([1.815, 0.47, -0.04], [0, anim.servantAngle, 0]);

      // 7c. Soviet TV "Рубин-714" CRT collapse/expand, knobs, LED, glow & dynamic canvas
      if (anim.tvOn) {
        anim.tvPowerAnim = Math.min(1.0, anim.tvPowerAnim + dt / 0.36);
      } else {
        anim.tvPowerAnim = Math.max(0.0, anim.tvPowerAnim - dt / 0.24);
      }
      if (anim.tvOsdTimer > 0) {
        anim.tvOsdTimer = Math.max(0.0, anim.tvOsdTimer - dt);
      }
      tvScreen.update(gl, timeSec, {
        on: anim.tvOn,
        channel: anim.tvChannel,
        powerAnim: anim.tvPowerAnim,
        osdTimer: anim.tvOsdTimer,
        hideCanvas: !!hideCanvas
      });
      var tvGlow = tvScreen.getChannelGlowColor(anim.tvChannel);
      tvScreenNode.emissive = 0.06 + anim.tvPowerAnim * 0.90;
      var showTvGlow = anim.tvPowerAnim > 0.08;
      tvScreenGlowNode.visible = showTvGlow;
      tvScreenGlowNode.tint = tvGlow;
      tvScreenGlowNode.alpha = showTvGlow ? anim.tvPowerAnim * 0.16 : 0.0;
      tvShelfGlowNode.visible = showTvGlow;
      tvShelfGlowNode.tint = tvGlow;
      tvShelfGlowNode.alpha = showTvGlow ? anim.tvPowerAnim * 0.24 : 0.0;
      tvPowerBtnNode.matrix = tvLocal(0.174, 0.058, anim.tvOn ? 0.138 : 0.143);
      tvLedNode.tint = anim.tvOn ? [1.0, 0.26, 0.16] : [0.24, 0.16, 0.12];
      tvLedNode.emissive = anim.tvOn ? 0.95 : 0.0;
      tvLedHalo.visible = anim.tvOn;
      tvLedHalo.alpha = anim.tvOn ? 0.38 : 0.0;
      var chAng = (anim.tvChannel / TV_CHANNEL_COUNT) * Math.PI * 2;
      tvChannelKnobNode.matrix = tvLocal(0.152, 0.118, 0.145, [0, 0, -chAng]);
      var showHearts = anim.catPurrTimer > 0.02;
      for (var ch = 0; ch < catHearts.length; ch++) {
        var hInfo = catHearts[ch];
        hInfo.node.visible = showHearts;
        if (showHearts) {
          var hp = ((1.2 - anim.catPurrTimer) * 0.95 + hInfo.phase) % 1.0;
          var hs = Math.sin(hp * Math.PI) * 1.1;
          var hx = -2.23 + Math.sin(timeSec * 4 + ch * 1.8) * 0.045;
          var hy = 1.16 + hp * 0.24;
          var hz = -0.18 + Math.cos(timeSec * 3 + ch) * 0.04;
          hInfo.node.matrix = E.mat4TRS([hx, hy, hz], [0, timeSec * 1.8, 0], [hs, hs, hs]);
        }
      }

      // 8. Tactile bounces for keyboard, mouse, carpet, notepad
      if (anim.kbBounce > 0) {
        anim.kbBounce = Math.max(0, anim.kbBounce - dt * 6);
        var ky = kbBasePos[1] - Math.sin(anim.kbBounce * Math.PI) * 0.008;
        keyboardNode.matrix = E.mat4TRS([kbBasePos[0], ky, kbBasePos[2]], [0.06, 0, 0]);
        keyboardTopNode.matrix = E.mat4TRS([kbBasePos[0], ky + 0.016, kbBasePos[2] - 0.003], [-Math.PI / 2 + 0.06, 0, 0]);
      }
      if (anim.mouseBounce > 0) {
        anim.mouseBounce = Math.max(0, anim.mouseBounce - dt * 6);
        var mx = mouseBasePos[0] + Math.sin(anim.mouseBounce * Math.PI * 2) * 0.012;
        mouseNode.matrix = E.mat4TRS([mx, mouseBasePos[1], mouseBasePos[2]], [0, -0.08 + anim.mouseBounce * 0.1, 0]);
      }
      if (anim.carpetShake > 0) {
        anim.carpetShake = Math.max(0, anim.carpetShake - dt * 4);
        mainCarpetNode.matrix = E.mat4TRS([0.0, 1.66, -1.33 + Math.sin(anim.carpetShake * Math.PI * 3) * 0.012]);
      }
      if (anim.notepadFlip > 0) {
        anim.notepadFlip = Math.max(0, anim.notepadFlip - dt * 4);
        var ny = notepadBasePos[1] + Math.sin(anim.notepadFlip * Math.PI) * 0.012;
        var nm = E.mat4TRS([notepadBasePos[0], ny, notepadBasePos[2]], [0, 0.24, 0]);
        notepadNode.matrix = nm;
        notepadPageNode.matrix = E.mat4Multiply(nm, E.mat4TRS([0, 0.0085, 0.004], [-Math.PI / 2, 0, 0]));
      }

      // 9. Monitor yellow sticky note peel -> hover -> fade out animation
      if (anim.stickerState === 'peeling') {
        anim.stickerTimer += dt;
        var stT = anim.stickerTimer;
        var sxOff = 0, syOff = 0, szOff = 0;
        var srx = stickerBaseRot[0], sry = stickerBaseRot[1], srz = stickerBaseRot[2];
        var sScale = 1.0;

        if (stT < STICKER_PEEL_DUR) {
          // Phase 1: peel off toward viewer (+Z), slight drift up/right & tilt (ease-out cubic)
          var p = stT / STICKER_PEEL_DUR;
          var pe = 1 - Math.pow(1 - p, 3);
          sxOff = pe * 0.036;
          syOff = pe * 0.022;
          szOff = pe * 0.095;
          srx += pe * -0.32;
          sry += pe * 0.42;
          srz += pe * -0.24;
          stickerNode.alpha = 1.0;
          stickerNode.emissive = 0.10 + pe * 0.12;
        } else if (stT < STICKER_PEEL_DUR + STICKER_HOVER_DUR) {
          // Phase 2: hover in midair for 0.50 s with gentle weightless sway
          var h = (stT - STICKER_PEEL_DUR) / STICKER_HOVER_DUR;
          sxOff = 0.036 + Math.sin(h * Math.PI * 2.0) * 0.005;
          syOff = 0.022 + Math.sin(h * Math.PI * 2.0) * 0.007;
          szOff = 0.095 + Math.sin(h * Math.PI) * 0.008;
          srx += -0.32 + Math.sin(h * Math.PI * 2.0) * 0.08;
          sry += 0.42 + Math.sin(h * Math.PI * 2.0) * 0.14;
          srz += -0.24 + Math.sin(h * Math.PI * 2.0) * 0.09;
          stickerNode.alpha = 1.0;
          stickerNode.emissive = 0.22;
        } else if (stT < STICKER_PEEL_DUR + STICKER_HOVER_DUR + STICKER_FADE_DUR) {
          // Phase 3: smooth fade out with slight upward drift & gentle shrink
          var f = (stT - STICKER_PEEL_DUR - STICKER_HOVER_DUR) / STICKER_FADE_DUR;
          var fe = f * f * (3 - 2 * f);
          sxOff = 0.036 + fe * 0.014;
          syOff = 0.022 + fe * 0.038;
          szOff = 0.095 + fe * 0.018;
          srx += -0.32 - fe * 0.14;
          sry += 0.42 + fe * 0.20;
          srz += -0.24 - fe * 0.18;
          sScale = 1.0 - fe * 0.18;
          stickerNode.alpha = Math.max(0, 1.0 - fe);
          // Compensate for WebGL translucent shader branch (uAlpha < 0.98) so fade stays bright
          stickerNode.emissive = stickerNode.alpha < 0.98 ? 0.50 : 0.22;
        } else {
          anim.stickerState = 'gone';
          stickerNode.alpha = 0;
          stickerNode.visible = false;
          stickerNode.noPick = true;
        }

        if (anim.stickerState === 'peeling') {
          stickerNode.matrix = E.mat4TRS(
            [stickerBasePos[0] + sxOff, stickerBasePos[1] + syOff, stickerBasePos[2] + szOff],
            [srx, sry, srz],
            [sScale, sScale, sScale]
          );
        }
      }
    }

    function getMonitorGlowColor() {
      var st = window.App.XPState.state;
      if (!st.monitorOn || st.screenMode === 'off') return [0.0, 0.0, 0.0];
      if (st.screenMode === 'no_signal') return [0.10, 0.22, 0.45];
      if (st.screenMode === 'booting') return [0.16, 0.24, 0.42];
      if (st.screenMode === 'turning_on' || st.screenMode === 'turning_off') return [0.70, 0.80, 0.95];
      return st.ieOpen ? [0.42, 0.62, 0.98] : [0.30, 0.60, 0.96];
    }

    return {
      nodes: nodes,
      idToKey: idToKey,
      screenRect: SCREEN_RECT,
      lampPos: [-0.57, 1.15, -0.43],
      lampDir: [0.24, -0.86, 0.14],
      monitorPos: [-0.04, 1.075, -0.34],
      volumeKnobPos: volumeKnobPos,
      update: update,
      snapAnimations: function () {
        anim.lampIntensity = window.App.XPState.state.lampOn ? 1.0 : 0.0;
        anim.tvPowerAnim = anim.tvOn ? 1.0 : 0.0;
      },
      toggleTvPower: toggleTvPower,
      nextTvChannel: nextTvChannel,
      getTvState: getTvState,
      triggerProp: triggerProp,
      peelSticker: peelSticker,
      isStickerPeeled: isStickerPeeled,
      getLampIntensity: function () { return anim.lampIntensity; },
      getMonitorGlowColor: getMonitorGlowColor,
      getGarlandGlowColor: function () { return anim.garlandGlow; }
    };
  }

  return {
    build: build
  };
})();
