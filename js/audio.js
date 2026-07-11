/* Sporelike — audio.js
 * All-procedural WebAudio: generative ambient music per stage + synthesized SFX.
 * No samples, no external files. Starts after first user gesture (browser policy). */
'use strict';
window.S = window.S || {};

S.audio = (function () {
  var ctx = null, master = null, musicBus = null, sfxBus = null;
  var enabled = true, musicOn = true;
  var curTheme = null, themeTimer = null, themeStep = 0;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.42;
      var verb = makeVerb(2.2);
      var dry = ctx.createGain(); dry.gain.value = 0.7;
      var wet = ctx.createGain(); wet.gain.value = 0.5;
      musicBus.connect(dry); dry.connect(master);
      musicBus.connect(verb); verb.connect(wet); wet.connect(master);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
    } catch (e) { enabled = false; return false; }
    return true;
  }

  function makeVerb(seconds) {
    var rate = ctx.sampleRate, len = rate * seconds;
    var buf = ctx.createBuffer(2, len, rate);
    for (var c = 0; c < 2; c++) {
      var d = buf.getChannelData(c);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
    }
    var conv = ctx.createConvolver(); conv.buffer = buf;
    return conv;
  }

  function unlock() {
    if (!enabled) return;
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  }

  /* ---------- SFX synth ---------- */
  function tone(opts) {
    if (!ctx || !enabled) return;
    var t = ctx.currentTime + (opts.delay || 0);
    var o = ctx.createOscillator();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(opts.f0 || 440, t);
    if (opts.f1) o.frequency.exponentialRampToValueAtTime(Math.max(1, opts.f1), t + (opts.dur || 0.2));
    var g = ctx.createGain();
    var v = opts.vol !== undefined ? opts.vol : 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t + (opts.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t + (opts.dur || 0.2));
    o.connect(g);
    var dest = opts.bus === 'music' ? musicBus : sfxBus;
    if (opts.filterF) {
      var f = ctx.createBiquadFilter(); f.type = opts.filterType || 'lowpass'; f.frequency.value = opts.filterF;
      g.connect(f); f.connect(dest);
    } else g.connect(dest);
    o.start(t); o.stop(t + (opts.dur || 0.2) + 0.05);
  }

  function noise(opts) {
    if (!ctx || !enabled) return;
    var t = ctx.currentTime + (opts.delay || 0);
    var dur = opts.dur || 0.2;
    var buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = opts.filterType || 'lowpass';
    f.frequency.setValueAtTime(opts.f0 || 800, t);
    if (opts.f1) f.frequency.exponentialRampToValueAtTime(Math.max(10, opts.f1), t + dur);
    var g = ctx.createGain();
    var v = opts.vol !== undefined ? opts.vol : 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t + (opts.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t); src.stop(t + dur + 0.05);
  }

  var sfxDefs = {
    click:      function () { tone({ type: 'triangle', f0: 700, f1: 900, dur: 0.06, vol: 0.15 }); },
    hover:      function () { tone({ type: 'sine', f0: 500, dur: 0.03, vol: 0.05 }); },
    eat:        function () { tone({ type: 'sine', f0: 300, f1: 700, dur: 0.12, vol: 0.22 }); noise({ f0: 1200, f1: 300, dur: 0.08, vol: 0.1 }); },
    eatBad:     function () { tone({ type: 'sawtooth', f0: 200, f1: 90, dur: 0.2, vol: 0.15 }); },
    hurt:       function () { tone({ type: 'sawtooth', f0: 220, f1: 60, dur: 0.25, vol: 0.25 }); noise({ f0: 900, f1: 150, dur: 0.2, vol: 0.2 }); },
    bite:       function () { noise({ f0: 2000, f1: 200, dur: 0.12, vol: 0.3, filterType: 'bandpass' }); tone({ type: 'square', f0: 150, f1: 70, dur: 0.1, vol: 0.15 }); },
    dna:        function () { tone({ type: 'sine', f0: 880, f1: 1320, dur: 0.18, vol: 0.18 }); tone({ type: 'sine', f0: 1320, f1: 1760, dur: 0.2, vol: 0.12, delay: 0.07 }); },
    levelup:    function () { [523, 659, 784, 1047].forEach(function (f, i) { tone({ type: 'triangle', f0: f, dur: 0.3, vol: 0.16, delay: i * 0.09 }); }); },
    partPlace:  function () { tone({ type: 'sine', f0: 350, f1: 500, dur: 0.1, vol: 0.2 }); noise({ f0: 600, f1: 2000, dur: 0.06, vol: 0.06, filterType: 'highpass' }); },
    partRemove: function () { tone({ type: 'sine', f0: 500, f1: 250, dur: 0.12, vol: 0.18 }); },
    squish:     function () { noise({ f0: 500, f1: 120, dur: 0.15, vol: 0.18 }); tone({ type: 'sine', f0: 180, f1: 90, dur: 0.14, vol: 0.12 }); },
    sing:       function () { var f = [392, 494, 587][S.ri(0, 2)]; tone({ type: 'sine', f0: f, f1: f * 1.06, dur: 0.5, vol: 0.2 }); tone({ type: 'sine', f0: f * 1.5, dur: 0.4, vol: 0.08, delay: 0.1 }); },
    friend:     function () { [523, 659, 784].forEach(function (f, i) { tone({ type: 'sine', f0: f, dur: 0.35, vol: 0.15, delay: i * 0.06 }); }); },
    angry:      function () { tone({ type: 'sawtooth', f0: 120, f1: 80, dur: 0.35, vol: 0.22 }); },
    death:      function () { tone({ type: 'sawtooth', f0: 300, f1: 40, dur: 0.9, vol: 0.25 }); noise({ f0: 800, f1: 60, dur: 0.7, vol: 0.2 }); },
    laser:      function () { tone({ type: 'sawtooth', f0: 1400, f1: 200, dur: 0.15, vol: 0.16 }); },
    explosion:  function () { noise({ f0: 400, f1: 40, dur: 0.6, vol: 0.4 }); tone({ type: 'sine', f0: 90, f1: 30, dur: 0.5, vol: 0.3 }); },
    build:      function () { noise({ f0: 300, f1: 1500, dur: 0.2, vol: 0.15 }); tone({ type: 'triangle', f0: 200, f1: 400, dur: 0.25, vol: 0.15 }); },
    coin:       function () { tone({ type: 'square', f0: 988, dur: 0.07, vol: 0.1 }); tone({ type: 'square', f0: 1319, dur: 0.18, vol: 0.1, delay: 0.07 }); },
    abduct:     function () { tone({ type: 'sine', f0: 300, f1: 900, dur: 0.6, vol: 0.14 }); tone({ type: 'sine', f0: 305, f1: 910, dur: 0.6, vol: 0.14 }); },
    warp:       function () { tone({ type: 'sawtooth', f0: 100, f1: 1600, dur: 0.8, vol: 0.15, filterF: 2000 }); noise({ f0: 200, f1: 4000, dur: 0.8, vol: 0.1 }); },
    thrust:     function () { noise({ f0: 300, f1: 500, dur: 0.15, vol: 0.05 }); },
    drum:       function () { tone({ type: 'sine', f0: 140, f1: 50, dur: 0.2, vol: 0.3 }); noise({ f0: 300, f1: 100, dur: 0.1, vol: 0.15 }); },
    horn:       function () { tone({ type: 'sawtooth', f0: 220, f1: 233, dur: 0.6, vol: 0.15, filterF: 900 }); },
    error:      function () { tone({ type: 'square', f0: 220, f1: 180, dur: 0.15, vol: 0.12 }); },
    splash:     function () { noise({ f0: 1500, f1: 300, dur: 0.3, vol: 0.2 }); },
  };

  function sfx(name) {
    if (!enabled || !ctx) return;
    var fn = sfxDefs[name];
    if (fn) fn();
  }

  /* ---------- Generative music ----------
   * Each stage theme = scale + tempo + instrument palette; a step sequencer
   * improvises within the scale so the music never loops exactly. */
  var THEMES = {
    menu:     { scale: [0, 3, 5, 7, 10], root: 220, bpm: 60, pad: true, pluck: 0.5, bass: 0.3, perc: 0 },
    cell:     { scale: [0, 2, 5, 7, 9], root: 262, bpm: 70, pad: true, pluck: 0.7, bass: 0.2, perc: 0, watery: true },
    editor:   { scale: [0, 4, 7, 9, 11], root: 262, bpm: 80, pad: true, pluck: 0.8, bass: 0.4, perc: 0.2 },
    creature: { scale: [0, 2, 4, 7, 9], root: 196, bpm: 92, pad: true, pluck: 0.6, bass: 0.5, perc: 0.5 },
    tribal:   { scale: [0, 3, 5, 7, 10], root: 175, bpm: 100, pad: false, pluck: 0.5, bass: 0.4, perc: 1.0 },
    civ:      { scale: [0, 2, 4, 5, 7, 9, 11], root: 165, bpm: 96, pad: true, pluck: 0.4, bass: 0.6, perc: 0.7, brass: true },
    space:    { scale: [0, 2, 3, 7, 8], root: 110, bpm: 52, pad: true, pluck: 0.35, bass: 0.3, perc: 0, spacey: true },
  };

  function pluckNote(f, t, vol, type) {
    var o = ctx.createOscillator(); o.type = type || 'triangle';
    o.frequency.value = f;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    var fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 2200;
    o.connect(g); g.connect(fl); fl.connect(musicBus);
    o.start(t); o.stop(t + 1.3);
  }
  function padChord(freqs, t, dur, vol) {
    freqs.forEach(function (f) {
      var o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.value = f;
      var o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 1.005;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + dur * 0.4);
      g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); o2.connect(g); g.connect(musicBus);
      o.start(t); o.stop(t + dur + 0.1); o2.start(t); o2.stop(t + dur + 0.1);
    });
  }
  function percHit(t, kind, vol) {
    var dur = kind === 'kick' ? 0.25 : 0.08;
    if (kind === 'kick') {
      var o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(45, t + dur);
      var g = ctx.createGain();
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + 0.05);
    } else {
      var buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      var src = ctx.createBufferSource(); src.buffer = buf;
      var f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = kind === 'shaker' ? 5000 : 2000;
      var g2 = ctx.createGain(); g2.gain.setValueAtTime(vol, t); g2.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f); f.connect(g2); g2.connect(musicBus);
      src.start(t); src.stop(t + dur + 0.02);
    }
  }

  function scheduleBar(theme) {
    // Schedule one bar (8 steps) ahead of time.
    var beat = 60 / theme.bpm;
    var stepDur = beat / 2;
    var t0 = ctx.currentTime + 0.08;
    var rng = S.rand;
    var chordDegrees = [0, 3, 4, 1];
    var chordRootDeg = chordDegrees[(themeStep >> 3) % 4];
    function degFreq(deg, oct) {
      var sc = theme.scale;
      var o = Math.floor(deg / sc.length) + (oct || 0);
      var semis = sc[((deg % sc.length) + sc.length) % sc.length] + 12 * o;
      return theme.root * Math.pow(2, semis / 12);
    }
    if (theme.pad && (themeStep % 8) === 0) {
      padChord([degFreq(chordRootDeg, -1), degFreq(chordRootDeg + 2, -1), degFreq(chordRootDeg + 4, -1)], t0, stepDur * 8.5, theme.spacey ? 0.05 : 0.04);
    }
    for (var i = 0; i < 8; i++) {
      var t = t0 + i * stepDur;
      var globalStep = themeStep + i;
      if (theme.bass && (globalStep % 4) === 0 && rng.chance(0.8)) {
        pluckNote(degFreq(chordRootDeg, -2), t, 0.12 * theme.bass * 2, 'sine');
      }
      if (rng.chance(theme.pluck * 0.5)) {
        var deg = chordRootDeg + rng.pick([0, 1, 2, 3, 4, 5]);
        pluckNote(degFreq(deg, theme.watery ? 1 : 0), t, 0.06, theme.brass ? 'sawtooth' : 'triangle');
      }
      if (theme.perc) {
        if ((globalStep % 8) === 0) percHit(t, 'kick', 0.25 * theme.perc);
        if ((globalStep % 8) === 4) percHit(t, 'kick', 0.15 * theme.perc);
        if ((globalStep % 2) === 1 && rng.chance(0.7)) percHit(t, 'shaker', 0.05 * theme.perc);
        if (theme.perc >= 1 && (globalStep % 8) === 6 && rng.chance(0.5)) percHit(t, 'kick', 0.2);
      }
    }
    themeStep += 8;
    return stepDur * 8;
  }

  function playTheme(name) {
    if (!enabled) { curTheme = name; return; }
    if (!ctx) { curTheme = name; return; } // will start on unlock
    if (curTheme === name && themeTimer) return;
    curTheme = name;
    if (themeTimer) { clearTimeout(themeTimer); themeTimer = null; }
    themeStep = 0;
    function loop() {
      if (curTheme !== name || !musicOn) { themeTimer = null; return; }
      var theme = THEMES[name];
      if (!theme) { themeTimer = null; return; }
      var barDur = scheduleBar(theme);
      themeTimer = setTimeout(loop, barDur * 1000 - 60);
    }
    if (musicOn) loop();
  }

  // Resume current theme after unlock
  function onUnlocked() {
    if (curTheme && !themeTimer && musicOn) { var n = curTheme; curTheme = null; playTheme(n); }
  }

  return {
    unlock: function () { unlock(); onUnlocked(); },
    sfx: sfx,
    music: playTheme,
    stopMusic: function () { curTheme = null; if (themeTimer) { clearTimeout(themeTimer); themeTimer = null; } },
    toggleMusic: function () { musicOn = !musicOn; if (!musicOn && themeTimer) { clearTimeout(themeTimer); themeTimer = null; } else onUnlocked(); return musicOn; },
    toggleSound: function () { enabled = !enabled; if (enabled) { ensure(); onUnlocked(); } else this.stopMusic(); return enabled; },
    get musicOn() { return musicOn; },
    get soundOn() { return enabled; },
  };
})();
