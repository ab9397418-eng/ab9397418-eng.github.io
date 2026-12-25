window.App = window.App || {};

window.App.Audio = (function () {
  var ctx = null;
  var noiseBuffer = null;
  var masterGain = null;
  var muted = false;
  var pageHidden = (typeof document !== 'undefined' && !!document.hidden);
  var listenerYaw = 0;

  // PC fan continuous nodes
  var pcFanGain = null;
  var pcFanSource = null;
  var pcFanOsc = null;
  var pcPanner = null;
  var windPanner = null;
  var lastAppliedWindPan = null;
  var lastAppliedPcPan = null;

  // Ambient wind, CRT hum & Soviet TV snow nodes
  var windGain = null;
  var windSource = null;
  var crtHumGain = null;
  var crtHumOsc = null;
  var tvPanner = null;
  var tvSnowGain = null;
  var tvSnowSource = null;
  var targetWindLevel = 0;
  var targetCrtHum = false;
  var targetTvSnow = false;
  var lastAppliedWindLevel = null;
  var lastAppliedCrtHum = null;
  var lastAppliedTvSnow = null;
  var lastAppliedTvPan = null;

  // Speaker music sequencer & real spectrum analyser
  var musicMasterGain = null;
  var analyser = null;
  var freqData = null;
  var musicPlaying = false;
  var speakerVolume = 0.68;
  var trackIndex = 0;
  var stepIndex = 0;
  var seqTimer = null;
  var nextNoteTime = 0;
  var LOOKAHEAD_SEC = 0.12;
  var SCHEDULER_MS = 28;
  var lastBeatTime = 0;
  var beatEnergy = 0;
  var bonusUnlocked = false;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  var TRACKS = [
    {
      name: 'Panelka Evening (Lo-Fi Synth)',
      nameEn: 'Panelka Evening (Lo-Fi Synth)',
      nameRu: 'Вечер в панельке (Lo-Fi Synth)',
      bpm: 108,
      bass: [110, 0, 110, 0, 130.81, 0, 146.83, 0, 98, 0, 98, 0, 130.81, 0, 123.47, 0],
      lead: [440, 0, 523.25, 493.88, 440, 0, 392, 0, 329.63, 0, 392, 440, 523.25, 0, 493.88, 392],
      chords: [
        [220, 261.63, 329.63],
        [261.63, 329.63, 392.0],
        [196.0, 246.94, 293.66],
        [174.61, 220.0, 261.63]
      ],
      leadWave: 'triangle'
    },
    {
      name: 'Demoscene 2003 (Chiptune)',
      nameEn: 'Demoscene 2003 (Chiptune)',
      nameRu: 'Демосцена 2003 (Chiptune)',
      bpm: 132,
      bass: [130.81, 130.81, 196, 130.81, 146.83, 146.83, 220, 146.83, 164.81, 164.81, 246.94, 164.81, 196, 174.61, 164.81, 146.83],
      lead: [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880, 698.46, 659.25, 783.99, 987.77, 783.99, 880, 783.99, 659.25, 587.33],
      chords: [
        [261.63, 329.63, 392],
        [293.66, 349.23, 440],
        [329.63, 392, 493.88],
        [196, 246.94, 293.66]
      ],
      leadWave: 'square'
    },
    {
      name: 'Warm Tube FM',
      nameEn: 'Warm Tube FM',
      nameRu: 'Тёплый ламповый FM',
      bpm: 96,
      bass: [87.31, 0, 0, 87.31, 98, 0, 110, 0, 130.81, 0, 0, 110, 98, 0, 82.41, 0],
      lead: [349.23, 0, 440, 523.25, 493.88, 0, 440, 392, 523.25, 0, 659.25, 587.33, 523.25, 440, 392, 0],
      chords: [
        [174.61, 220, 261.63],
        [196, 246.94, 329.63],
        [220, 261.63, 329.63],
        [196, 246.94, 293.66]
      ],
      leadWave: 'sine'
    },
    {
      name: 'Night Tram 98 (Synthwave)',
      nameEn: 'Night Tram 98 (Synthwave)',
      nameRu: 'Ночной трамвай 98 (Synthwave)',
      bpm: 118,
      bass: [73.42, 73.42, 146.83, 73.42, 87.31, 87.31, 174.61, 87.31, 98.0, 98.0, 196.0, 98.0, 82.41, 82.41, 164.81, 82.41],
      lead: [587.33, 0, 659.25, 698.46, 587.33, 0, 523.25, 440, 493.88, 0, 587.33, 659.25, 440, 0, 392, 440],
      chords: [
        [146.83, 220.0, 293.66],
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
        [164.81, 220.0, 246.94]
      ],
      leadWave: 'sawtooth'
    },
    {
      name: '★ Demo Disc 2004 (Secret CD)',
      bpm: 140,
      bonus: true,
      bass: [110, 220, 110, 220, 130.81, 261.63, 130.81, 261.63, 146.83, 293.66, 146.83, 293.66, 164.81, 146.83, 130.81, 123.47],
      lead: [659.25, 783.99, 880, 1046.5, 880, 783.99, 659.25, 587.33, 523.25, 659.25, 783.99, 880, 987.77, 880, 783.99, 659.25],
      chords: [
        [220, 261.63, 329.63, 440],
        [261.63, 329.63, 392, 523.25],
        [293.66, 349.23, 440, 587.33],
        [329.63, 392, 493.88, 659.25]
      ],
      leadWave: 'square'
    }
  ];

  function getActiveTrackCount() {
    return bonusUnlocked ? TRACKS.length : (TRACKS.length - 1);
  }

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) {}
      }
      return ctx;
    }
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      var sr = ctx.sampleRate;
      noiseBuffer = ctx.createBuffer(1, sr * 2, sr);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      masterGain = ctx.createGain();
      masterGain.gain.value = (muted || pageHidden) ? 0.0001 : 1.0;
      masterGain.connect(ctx.destination);

      musicMasterGain = ctx.createGain();
      musicMasterGain.gain.value = speakerVolume * 0.26;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      musicMasterGain.connect(analyser);
      analyser.connect(masterGain);

      // Optional StereoPannerNode for spatial ambient (window left, PC/CRT right)
      if (typeof ctx.createStereoPanner === 'function') {
        windPanner = ctx.createStereoPanner();
        windPanner.pan.value = -0.60;
        windPanner.connect(masterGain);

        pcPanner = ctx.createStereoPanner();
        pcPanner.pan.value = 0.48;
        pcPanner.connect(masterGain);

        tvPanner = ctx.createStereoPanner();
        tvPanner.pan.value = 0.78;
        tvPanner.connect(masterGain);
      } else {
        windPanner = null;
        pcPanner = null;
        tvPanner = null;
      }

      // Ambient winter wind bed (silent until near window)
      windSource = ctx.createBufferSource();
      windSource.buffer = noiseBuffer;
      windSource.loop = true;
      var windFlt = ctx.createBiquadFilter();
      windFlt.type = 'bandpass';
      windFlt.frequency.value = 420;
      windFlt.Q.value = 1.6;
      windGain = ctx.createGain();
      windGain.gain.value = 0.0001;
      windSource.connect(windFlt);
      windFlt.connect(windGain);
      windGain.connect(windPanner || masterGain);
      windSource.start();

      // Subtle warm CRT transformer hum (silent until monitor ON)
      crtHumOsc = ctx.createOscillator();
      crtHumOsc.type = 'sine';
      crtHumOsc.frequency.value = 100;
      crtHumGain = ctx.createGain();
      crtHumGain.gain.value = 0.0001;
      crtHumOsc.connect(crtHumGain);
      crtHumGain.connect(pcPanner || masterGain);
      crtHumOsc.start();

      // Analog Soviet TV static snow hiss (silent unless TV is on snow channel)
      tvSnowSource = ctx.createBufferSource();
      tvSnowSource.buffer = noiseBuffer;
      tvSnowSource.loop = true;
      var tvSnowFlt = ctx.createBiquadFilter();
      tvSnowFlt.type = 'bandpass';
      tvSnowFlt.frequency.value = 2800;
      tvSnowFlt.Q.value = 0.55;
      tvSnowGain = ctx.createGain();
      tvSnowGain.gain.value = 0.0001;
      tvSnowSource.connect(tvSnowFlt);
      tvSnowFlt.connect(tvSnowGain);
      tvSnowGain.connect(tvPanner || masterGain);
      tvSnowSource.start();

      lastAppliedWindLevel = null;
      lastAppliedCrtHum = null;
      lastAppliedTvSnow = null;
      lastAppliedWindPan = null;
      lastAppliedPcPan = null;
      lastAppliedTvPan = null;
      applyMasterGain(true);
      applyAmbientTargets(true);
      applySpatialPan(true);
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function applyMasterGain(immediate) {
    if (!ctx || !masterGain) return;
    var t = ctx.currentTime;
    var target = (muted || pageHidden) ? 0.0001 : 1.0;
    if (immediate) {
      masterGain.gain.setValueAtTime(target, t);
    } else {
      masterGain.gain.setTargetAtTime(target, t, 0.045);
    }
  }

  function applyAmbientTargets(force) {
    if (!ctx) return;
    var t = ctx.currentTime;
    var active = !pageHidden && !muted;
    var effectiveWind = active ? targetWindLevel : 0;
    var effectiveCrt = active && targetCrtHum;
    if (windGain && (force || lastAppliedWindLevel === null || Math.abs(effectiveWind - lastAppliedWindLevel) >= 0.002)) {
      lastAppliedWindLevel = effectiveWind;
      windGain.gain.setTargetAtTime(Math.max(0.0001, effectiveWind * 0.022), t, 0.25);
    }
    if (crtHumGain && (force || lastAppliedCrtHum !== effectiveCrt)) {
      lastAppliedCrtHum = effectiveCrt;
      crtHumGain.gain.setTargetAtTime(effectiveCrt ? 0.006 : 0.0001, t, 0.20);
    }
    var effectiveTvSnow = active && targetTvSnow;
    if (tvSnowGain && (force || lastAppliedTvSnow !== effectiveTvSnow)) {
      lastAppliedTvSnow = effectiveTvSnow;
      tvSnowGain.gain.setTargetAtTime(effectiveTvSnow ? 0.022 : 0.0001, t, 0.12);
    }
  }

  function applySpatialPan(force) {
    if (!ctx) return;
    var t = ctx.currentTime;
    var windPan = clamp(-0.60 - listenerYaw * 0.65, -0.95, 0.85);
    var pcPan = clamp(0.48 - listenerYaw * 0.72, -0.85, 0.95);
    var tvPan = clamp(0.78 - listenerYaw * 0.60, -0.85, 0.95);
    if (windPanner && (force || lastAppliedWindPan === null || Math.abs(windPan - lastAppliedWindPan) >= 0.005)) {
      lastAppliedWindPan = windPan;
      windPanner.pan.setTargetAtTime(windPan, t, 0.08);
    }
    if (pcPanner && (force || lastAppliedPcPan === null || Math.abs(pcPan - lastAppliedPcPan) >= 0.005)) {
      lastAppliedPcPan = pcPan;
      pcPanner.pan.setTargetAtTime(pcPan, t, 0.08);
    }
    if (tvPanner && (force || lastAppliedTvPan === null || Math.abs(tvPan - lastAppliedTvPan) >= 0.005)) {
      lastAppliedTvPan = tvPan;
      tvPanner.pan.setTargetAtTime(tvPan, t, 0.08);
    }
  }

  function setListenerYaw(yaw) {
    var next = clamp(yaw || 0, -1.2, 1.2);
    if (Math.abs(next - listenerYaw) < 0.005) return;
    listenerYaw = next;
    applySpatialPan(false);
  }

  function setMuted(val) {
    var next = !!val;
    if (next === muted) return muted;
    muted = next;
    applyMasterGain(false);
    applyAmbientTargets(false);
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function setWindowWindLevel(level) {
    var clamped = clamp(level || 0, 0, 1);
    if (lastAppliedWindLevel !== null && Math.abs(clamped - targetWindLevel) < 0.002) return;
    targetWindLevel = clamped;
    applyAmbientTargets(false);
  }

  function setCrtHum(on) {
    var next = !!on;
    if (lastAppliedCrtHum !== null && next === targetCrtHum) return;
    targetCrtHum = next;
    applyAmbientTargets(false);
  }

  function setTvSnow(on) {
    var next = !!on;
    if (lastAppliedTvSnow !== null && next === targetTvSnow) return;
    targetTvSnow = next;
    applyAmbientTargets(false);
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      pageHidden = !!document.hidden;
      if (pageHidden) {
        applyMasterGain(false);
        applyAmbientTargets(false);
      } else {
        if (ctx && musicPlaying) {
          nextNoteTime = ctx.currentTime + 0.06;
        }
        if (ctx && !muted && ctx.state === 'suspended') {
          try { ctx.resume(); } catch (e) {}
        }
        applyMasterGain(false);
        applyAmbientTargets(false);
      }
    });
  }

  function playNoiseBurst(duration, filterFreq, q, gainVal, delay) {
    var c = ensureContext();
    if (!c || !noiseBuffer) return;
    var t = c.currentTime + (delay || 0);
    var src = c.createBufferSource();
    src.buffer = noiseBuffer;
    var flt = c.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(filterFreq, t);
    flt.Q.setValueAtTime(q || 1.5, t);
    var g = c.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + duration);
    src.connect(flt);
    flt.connect(g);
    g.connect(masterGain || c.destination);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  function playTone(freq, type, duration, gainVal, delay, endFreq, dest) {
    var c = ensureContext();
    if (!c) return;
    var t = c.currentTime + (delay || 0);
    playToneAt(c, freq, type, duration, gainVal, t, endFreq, dest || masterGain || c.destination);
  }

  function playToneAt(c, freq, type, duration, gainVal, startTime, endFreq, dest) {
    var t = Math.max(c.currentTime, startTime);
    var osc = c.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + duration);
    }
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + duration);
    osc.connect(g);
    g.connect(dest || masterGain || c.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function playLampSwitch(on) {
    playNoiseBurst(0.032, on ? 1600 : 1200, 2.2, 0.24, 0);
    playTone(on ? 460 : 300, 'triangle', 0.045, 0.14, 0, on ? 220 : 160);
  }

  function playGarlandClick(on) {
    playNoiseBurst(0.022, on ? 2200 : 1500, 2.8, 0.16, 0);
    playTone(on ? 780 : 420, 'sine', 0.04, 0.07, 0, on ? 960 : 320);
  }

  function playPaperRustle() {
    playNoiseBurst(0.11, 2400, 0.9, 0.09, 0);
    playNoiseBurst(0.07, 3200, 1.2, 0.05, 0.05);
  }

  function playStickerPeel() {
    var c = ensureContext();
    if (!c || !noiseBuffer) return;
    var t = c.currentTime;
    var dest = masterGain || c.destination;

    // 1. Subtle adhesive lift pop at start of peel
    playToneAt(c, 520, 'triangle', 0.032, 0.055, t, 1280, dest);
    var popSrc = c.createBufferSource();
    popSrc.buffer = noiseBuffer;
    var popHp = c.createBiquadFilter();
    popHp.type = 'highpass';
    popHp.frequency.setValueAtTime(2600, t);
    var popG = c.createGain();
    popG.gain.setValueAtTime(0.0001, t);
    popG.gain.linearRampToValueAtTime(0.11, t + 0.006);
    popG.gain.exponentialRampToValueAtTime(0.0008, t + 0.042);
    popSrc.connect(popHp);
    popHp.connect(popG);
    popG.connect(dest);
    popSrc.start(t);
    popSrc.stop(t + 0.05);

    // 2. Band-pass filtered noise sweep upward as adhesive peels off (~0.25 s)
    var peelSrc = c.createBufferSource();
    peelSrc.buffer = noiseBuffer;
    peelSrc.playbackRate.setValueAtTime(0.92, t);
    var peelBp = c.createBiquadFilter();
    peelBp.type = 'bandpass';
    peelBp.Q.setValueAtTime(2.4, t + 0.01);
    peelBp.frequency.setValueAtTime(1150, t + 0.01);
    peelBp.frequency.exponentialRampToValueAtTime(3400, t + 0.14);
    peelBp.frequency.exponentialRampToValueAtTime(4800, t + 0.25);
    var peelG = c.createGain();
    peelG.gain.setValueAtTime(0.0001, t + 0.01);
    peelG.gain.linearRampToValueAtTime(0.14, t + 0.035);
    peelG.gain.setValueAtTime(0.125, t + 0.11);
    peelG.gain.exponentialRampToValueAtTime(0.085, t + 0.17);
    peelG.gain.exponentialRampToValueAtTime(0.0008, t + 0.26);
    peelSrc.connect(peelBp);
    peelBp.connect(peelG);
    peelG.connect(dest);
    peelSrc.start(t + 0.01);
    peelSrc.stop(t + 0.28);

    // 3. Soft decaying paper rustle tail after detaching
    var rustleSrc = c.createBufferSource();
    rustleSrc.buffer = noiseBuffer;
    var rustleHp = c.createBiquadFilter();
    rustleHp.type = 'highpass';
    rustleHp.frequency.setValueAtTime(2100, t + 0.17);
    rustleHp.frequency.exponentialRampToValueAtTime(1350, t + 0.37);
    var rustleG = c.createGain();
    rustleG.gain.setValueAtTime(0.0001, t + 0.17);
    rustleG.gain.linearRampToValueAtTime(0.055, t + 0.21);
    rustleG.gain.exponentialRampToValueAtTime(0.0008, t + 0.38);
    rustleSrc.connect(rustleHp);
    rustleHp.connect(rustleG);
    rustleG.connect(dest);
    rustleSrc.start(t + 0.17);
    rustleSrc.stop(t + 0.40);
  }

  function playSpeakerSwitch(on) {
    playNoiseBurst(0.028, 1100, 2.0, 0.18, 0);
    playTone(on ? 140 : 95, 'sine', 0.09, 0.16, 0.01, 45);
  }

  function playMonitorSwitch(on) {
    setCrtHum(on);
    playNoiseBurst(0.04, 1300, 1.8, 0.22, 0);
    playTone(on ? 380 : 250, 'square', 0.035, 0.08, 0, 140);
    if (on) {
      playTone(58, 'sawtooth', 0.45, 0.14, 0.04, 112);
      playTone(116, 'triangle', 0.42, 0.09, 0.04, 86);
      playNoiseBurst(0.32, 4200, 3.0, 0.03, 0.06);
    } else {
      playTone(3200, 'sine', 0.14, 0.025, 0.02, 420);
    }
  }

  function startPcFan() {
    var c = ensureContext();
    if (!c || !noiseBuffer) return;
    stopPcFan(true);
    var t = c.currentTime;
    pcFanGain = c.createGain();
    pcFanGain.gain.setValueAtTime(0.0001, t);
    pcFanGain.gain.linearRampToValueAtTime(0.024, t + 0.7);
    pcFanGain.connect(pcPanner || masterGain || c.destination);

    pcFanSource = c.createBufferSource();
    pcFanSource.buffer = noiseBuffer;
    pcFanSource.loop = true;
    var flt = c.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(340, t);
    pcFanSource.connect(flt);
    flt.connect(pcFanGain);
    pcFanSource.start(t);

    pcFanOsc = c.createOscillator();
    pcFanOsc.type = 'sine';
    pcFanOsc.frequency.setValueAtTime(72, t);
    pcFanOsc.frequency.linearRampToValueAtTime(108, t + 0.65);
    var oscG = c.createGain();
    oscG.gain.value = 0.25;
    pcFanOsc.connect(oscG);
    oscG.connect(pcFanGain);
    pcFanOsc.start(t);
  }

  function stopPcFan(immediate) {
    if (!ctx || !pcFanGain) return;
    var t = ctx.currentTime;
    var g = pcFanGain;
    var src = pcFanSource;
    var osc = pcFanOsc;
    pcFanGain = null;
    pcFanSource = null;
    pcFanOsc = null;
    try {
      if (immediate) {
        if (src) src.stop();
        if (osc) osc.stop();
        g.disconnect();
      } else {
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
        if (osc) osc.frequency.exponentialRampToValueAtTime(42, t + 0.55);
        setTimeout(function () {
          try { if (src) src.stop(); if (osc) osc.stop(); g.disconnect(); } catch (e) {}
        }, 620);
      }
    } catch (e) {}
  }

  function playPcSwitch(on) {
    playNoiseBurst(0.036, 950, 1.5, 0.24, 0);
    playTone(on ? 280 : 190, 'triangle', 0.05, 0.12, 0, 110);
    if (on) {
      startPcFan();
      playTone(880, 'square', 0.11, 0.055, 0.34);
    } else {
      stopPcFan(false);
    }
  }

  function playXpBootChime() {
    var c = ensureContext();
    if (!c) return;
    var notes = [
      { f: 622.25, t: 0.0, d: 0.45 },
      { f: 311.13, t: 0.0, d: 0.9 },
      { f: 466.16, t: 0.26, d: 0.55 },
      { f: 415.30, t: 0.55, d: 0.85 },
      { f: 622.25, t: 0.95, d: 0.85 },
      { f: 466.16, t: 1.25, d: 1.1 },
      { f: 233.08, t: 1.25, d: 1.1 }
    ];
    for (var i = 0; i < notes.length; i++) {
      var n = notes[i];
      playTone(n.f, 'sine', n.d, 0.075, n.t);
      playTone(n.f * 2, 'triangle', n.d * 0.6, 0.02, n.t);
    }
  }

  function playXpClick() {
    playNoiseBurst(0.018, 2800, 2.5, 0.11, 0);
    playTone(1100, 'sine', 0.025, 0.04, 0, 680);
  }

  function playIeClick() {
    playNoiseBurst(0.014, 3400, 3.2, 0.085, 0);
    playTone(1480, 'triangle', 0.018, 0.032, 0, 920);
  }

  function playTvChannelClick() {
    playNoiseBurst(0.028, 1350, 2.0, 0.24, 0);
    playTone(320, 'square', 0.024, 0.08, 0, 120);
    playNoiseBurst(0.016, 2600, 2.8, 0.14, 0.022);
  }

  function playTvPower(on) {
    playNoiseBurst(0.045, on ? 1050 : 880, 1.7, 0.26, 0);
    playTone(on ? 210 : 155, 'triangle', 0.045, 0.14, 0, 75);
    if (on) {
      playTone(54, 'sawtooth', 0.38, 0.13, 0.03, 98);
      playTone(2600, 'sine', 0.34, 0.018, 0.06, 4600);
      playNoiseBurst(0.24, 3400, 1.8, 0.045, 0.05);
    } else {
      playTone(3800, 'sine', 0.16, 0.022, 0.01, 280);
      playNoiseBurst(0.08, 1800, 1.2, 0.05, 0.02);
    }
  }

  function playXpDing() {
    playTone(880, 'sine', 0.28, 0.09, 0);
    playTone(1318.5, 'sine', 0.42, 0.08, 0.07);
  }

  function playTeaClink() {
    playTone(2480, 'sine', 0.26, 0.08, 0);
    playTone(3920, 'sine', 0.18, 0.045, 0.01);
    playTone(2530, 'sine', 0.20, 0.05, 0.12);
  }

  function playKeyClack() {
    playNoiseBurst(0.024, 1900 + Math.random() * 500, 2.0, 0.16, 0);
    playTone(340 + Math.random() * 90, 'triangle', 0.028, 0.08, 0, 160);
  }

  function playMouseClick() {
    playNoiseBurst(0.014, 3400, 3.0, 0.14, 0);
    playNoiseBurst(0.012, 2600, 2.5, 0.09, 0.07);
  }

  function playCarpetPat() {
    playNoiseBurst(0.09, 260, 1.0, 0.22, 0);
    playTone(92, 'sine', 0.09, 0.14, 0, 48);
  }

  function playClockChime() {
    playTone(659.25, 'sine', 0.75, 0.09, 0);
    playTone(523.25, 'sine', 0.85, 0.09, 0.36);
  }

  // Ultra-subtle mechanical wall clock tick-tock (only plays if AudioContext already active)
  function playClockTick(isTock) {
    if (!ctx || ctx.state !== 'running') return;
    playNoiseBurst(0.012, isTock ? 1450 : 1950, 3.8, 0.014, 0);
  }

  function playCatPurr() {
    var c = ensureContext();
    if (!c) return;
    var t = c.currentTime;
    var osc = c.createOscillator();
    var lfo = c.createOscillator();
    var lfoGain = c.createGain();
    var g = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, t);
    lfo.frequency.setValueAtTime(24, t);
    lfoGain.gain.setValueAtTime(0.05, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.06, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    var flt = c.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(g.gain);
    osc.connect(flt);
    flt.connect(g);
    g.connect(masterGain || c.destination);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.9);
    lfo.stop(t + 0.9);
    playTone(520, 'sine', 0.14, 0.04, 0.05, 690);
  }

  function playCdServo() {
    playTone(210, 'sawtooth', 0.36, 0.04, 0, 310);
    playNoiseBurst(0.32, 900, 1.5, 0.04, 0.02);
  }

  function playMineFlag() {
    playTone(640, 'triangle', 0.05, 0.07, 0, 820);
  }

  function playMineBoom() {
    playNoiseBurst(0.35, 320, 0.8, 0.25, 0);
    playTone(140, 'sawtooth', 0.32, 0.14, 0, 36);
  }

  function playMineWin() {
    playTone(523.25, 'triangle', 0.18, 0.09, 0.0);
    playTone(659.25, 'triangle', 0.18, 0.09, 0.12);
    playTone(783.99, 'triangle', 0.22, 0.09, 0.24);
    playTone(1046.5, 'triangle', 0.42, 0.10, 0.36);
  }

  function scheduleOneStep(c, stepTime) {
    var tr = TRACKS[trackIndex] || TRACKS[0];
    var stepDur = 60 / tr.bpm / 2;
    var idx = stepIndex % 16;

    var bFreq = tr.bass[idx];
    if (bFreq > 0) {
      playToneAt(c, bFreq, 'triangle', stepDur * 0.92, 0.38, stepTime, null, musicMasterGain);
    }

    var lFreq = tr.lead[idx];
    if (lFreq > 0) {
      var lGain = tr.leadWave === 'square' ? 0.12 : (tr.leadWave === 'sawtooth' ? 0.10 : 0.22);
      playToneAt(c, lFreq, tr.leadWave, stepDur * 0.82, lGain, stepTime, null, musicMasterGain);
    }

    if (idx % 4 === 0) {
      var chord = tr.chords[(idx / 4) % tr.chords.length];
      for (var k = 0; k < chord.length; k++) {
        playToneAt(c, chord[k], 'sine', stepDur * 3.8, 0.085, stepTime, null, musicMasterGain);
      }
      lastBeatTime = performance.now() + Math.max(0, (stepTime - c.currentTime) * 1000);
      beatEnergy = 1.0;
    } else if (idx % 2 === 0) {
      beatEnergy = Math.max(beatEnergy, 0.55);
    }

    if (idx % 4 === 0) {
      playToneAt(c, 115, 'sine', 0.08, 0.28, stepTime, 44, musicMasterGain);
    } else if (idx % 4 === 2 && noiseBuffer) {
      var src = c.createBufferSource();
      src.buffer = noiseBuffer;
      var flt = c.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.value = 3200;
      var g = c.createGain();
      g.gain.setValueAtTime(0.08, stepTime);
      g.gain.exponentialRampToValueAtTime(0.001, stepTime + 0.06);
      src.connect(flt);
      flt.connect(g);
      g.connect(musicMasterGain);
      src.start(stepTime);
      src.stop(stepTime + 0.07);
    }

    stepIndex++;
    nextNoteTime += stepDur;
  }

  function scheduleStep() {
    if (!musicPlaying) {
      seqTimer = null;
      return;
    }
    if (pageHidden || (typeof document !== 'undefined' && document.hidden)) {
      if (ctx) nextNoteTime = ctx.currentTime + 0.08;
      seqTimer = setTimeout(scheduleStep, 260);
      return;
    }
    var c = ensureContext();
    if (!c || !musicMasterGain) {
      // Retry cleanly instead of permanently stalling while musicPlaying is true
      seqTimer = setTimeout(scheduleStep, 260);
      return;
    }
    if (nextNoteTime < c.currentTime - 0.15) {
      nextNoteTime = c.currentTime + 0.04;
    }
    var scheduled = 0;
    while (nextNoteTime < c.currentTime + LOOKAHEAD_SEC && scheduled < 8) {
      scheduleOneStep(c, nextNoteTime);
      scheduled++;
    }
    seqTimer = setTimeout(scheduleStep, SCHEDULER_MS);
  }

  function startMusic() {
    var c = ensureContext();
    if (musicPlaying) return;
    musicPlaying = true;
    stepIndex = 0;
    nextNoteTime = c ? (c.currentTime + 0.04) : 0;
    setVolume(speakerVolume);
    scheduleStep();
  }

  function stopMusic() {
    musicPlaying = false;
    if (seqTimer) {
      clearTimeout(seqTimer);
      seqTimer = null;
    }
    beatEnergy = 0;
  }

  function setVolume(vol) {
    speakerVolume = Math.max(0, Math.min(1, vol));
    if (ctx && musicMasterGain) {
      musicMasterGain.gain.setTargetAtTime(speakerVolume * 0.26, ctx.currentTime, 0.02);
    }
  }

  function syncFromState(st) {
    var c = ensureContext();
    if (!st) return !!(c && c.state === 'running');
    if (typeof st.speakerVolume === 'number') {
      setVolume(st.speakerVolume);
    }
    setCrtHum(!!st.monitorOn);
    setTvSnow(!!st.tvSnow);
    if (st.pcOn) {
      if (!pcFanSource) startPcFan();
    } else {
      stopPcFan(false);
    }
    if (st.speakersOn) {
      startMusic();
    } else {
      stopMusic();
    }
    applyAmbientTargets(false);
    return !!(c && c.state === 'running');
  }

  function formatTrackName(tr) {
    if (!tr) return '';
    if (window.App.I18n && window.App.I18n.isRu && window.App.I18n.isRu()) {
      return tr.nameRu || tr.name;
    }
    return tr.nameEn || tr.name;
  }

  function nextTrack() {
    var count = getActiveTrackCount();
    trackIndex = (trackIndex + 1) % count;
    stepIndex = 0;
    return formatTrackName(TRACKS[trackIndex]);
  }

  function prevTrack() {
    var count = getActiveTrackCount();
    trackIndex = (trackIndex - 1 + count) % count;
    stepIndex = 0;
    return formatTrackName(TRACKS[trackIndex]);
  }

  function unlockBonusTrack() {
    bonusUnlocked = true;
  }

  function selectBonusTrack() {
    bonusUnlocked = true;
    trackIndex = TRACKS.length - 1;
    stepIndex = 0;
    return formatTrackName(TRACKS[trackIndex]);
  }

  function getTrackName() {
    return formatTrackName(TRACKS[trackIndex] || TRACKS[0]);
  }

  function getTrackIndex() {
    return trackIndex;
  }

  function getBeatLevel() {
    if (!musicPlaying || muted || pageHidden || speakerVolume <= 0.01) return 0;
    var elapsed = (performance.now() - lastBeatTime) / 1000;
    if (elapsed < 0) return 0;
    var decay = Math.max(0, 1 - elapsed * 3.8);
    return Math.min(1, decay * beatEnergy * (0.35 + 0.65 * speakerVolume));
  }

  function getSpectrum() {
    var out = new Array(16);
    if (!musicPlaying || speakerVolume <= 0.01) {
      for (var z = 0; z < 16; z++) out[z] = 0.06;
      return out;
    }
    if (analyser && freqData) {
      analyser.getByteFrequencyData(freqData);
      var any = false;
      for (var i = 0; i < 16; i++) {
        var v = (freqData[i] || 0) / 255;
        if (v > 0.02) any = true;
        out[i] = Math.min(1, v * 1.45 + 0.06);
      }
      if (any) return out;
    }
    var now = performance.now() / 1000;
    var beat = getBeatLevel();
    for (var j = 0; j < 16; j++) {
      out[j] = Math.min(1, 0.14 + (0.35 + 0.55 * beat) * Math.abs(Math.sin(now * 6.5 + j * 0.62)));
    }
    return out;
  }

  return {
    unlock: ensureContext,
    setWindowWindLevel: setWindowWindLevel,
    setTvSnow: setTvSnow,
    setListenerYaw: setListenerYaw,
    setMuted: setMuted,
    isMuted: isMuted,
    toggleMute: toggleMute,
    playLampSwitch: playLampSwitch,
    playGarlandClick: playGarlandClick,
    playPaperRustle: playPaperRustle,
    playStickerPeel: playStickerPeel,
    playSpeakerSwitch: playSpeakerSwitch,
    playMonitorSwitch: playMonitorSwitch,
    playPcSwitch: playPcSwitch,
    playXpBootChime: playXpBootChime,
    playXpClick: playXpClick,
    playIeClick: playIeClick,
    playTvChannelClick: playTvChannelClick,
    playTvPower: playTvPower,
    playXpDing: playXpDing,
    playTeaClink: playTeaClink,
    playKeyClack: playKeyClack,
    playMouseClick: playMouseClick,
    playCarpetPat: playCarpetPat,
    playClockChime: playClockChime,
    playClockTick: playClockTick,
    playCatPurr: playCatPurr,
    playCdServo: playCdServo,
    playMineFlag: playMineFlag,
    playMineBoom: playMineBoom,
    playMineWin: playMineWin,
    startMusic: startMusic,
    stopMusic: stopMusic,
    setVolume: setVolume,
    syncFromState: syncFromState,
    nextTrack: nextTrack,
    prevTrack: prevTrack,
    unlockBonusTrack: unlockBonusTrack,
    selectBonusTrack: selectBonusTrack,
    getTrackName: getTrackName,
    getTrackIndex: getTrackIndex,
    getBeatLevel: getBeatLevel,
    getSpectrum: getSpectrum
  };
})();
