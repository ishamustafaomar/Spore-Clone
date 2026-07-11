/* Sporelike — main.js
 * Shared game state, stage progression + consequence traits, main menu, intros, boot. */
'use strict';
window.S = window.S || {};

S.game = (function () {
  var E; // engine alias, set on boot

  var STAGE_ORDER = ['cell', 'creature', 'tribal', 'civ', 'space'];
  var STAGE_INFO = {
    cell:     { title: 'CELL STAGE',        blurb: 'A meteor seeds the ocean with life.\nEat. Grow. Survive the tide pool.' },
    creature: { title: 'CREATURE STAGE',    blurb: 'Your species crawls onto land.\nBefriend or dominate the other species.' },
    tribal:   { title: 'TRIBAL STAGE',      blurb: 'Your brain grows. Tools! Fire! Music!\nUnite or conquer the other tribes.' },
    civ:      { title: 'CIVILIZATION STAGE',blurb: 'Cities rise. Take every city on the\nplanet — by force, faith, or fortune.' },
    space:    { title: 'SPACE STAGE',       blurb: 'The galaxy awaits. Explore, terraform,\ntrade — and seek the Galactic Core.' },
  };

  function freshState() {
    return {
      version: 1,
      speciesName: '',
      planetName: S.nameGen(new S.RNG((Math.random() * 1e9) | 0), 'planet'),
      seed: (Math.random() * 1e9) | 0,
      dna: null,                 // creature dna (after cell stage)
      cell: null,                // cell build {diet, parts:[ids]}
      dnaPoints: 150,
      history: {},               // stage -> trait string
      unlocked: { cell: true },  // stages reachable from menu
      done: {},                  // stages completed
      current: 'menu',
    };
  }

  var state = freshState();

  function saveNow(explicitCurrent) {
    if (explicitCurrent) state.current = explicitCurrent;
    else if (E.stageName !== 'intro' && E.stageName !== 'menu') state.current = E.stageName;
    E.save(state);
  }

  function tryLoad() {
    var s = E.load();
    if (s && s.version === 1) { state = s; return true; }
    return false;
  }

  /* Consequence traits: how you played previous stages tweaks the next. */
  function traits() {
    var h = state.history;
    return {
      diet: h.cell || 'herb',                       // herb | carn | omni
      // creature stage bonuses
      atkBonus: h.cell === 'carn' ? 1 : 0,
      socBonus: h.cell === 'herb' ? 1 : 0,
      // tribal bonuses
      tribalFoodBonus: h.creature === 'social' ? 15 : 0,
      tribalRaidBonus: h.creature === 'aggressive' ? 1 : 0,
      // civ bonuses
      civMoneyBonus: h.tribal === 'friendly' ? 400 : 0,
      civAttackBonus: h.tribal === 'warlike' ? 1 : 0,
      // space
      spaceDiscount: h.civ === 'economic' ? 0.85 : 1,
      spaceWeaponBonus: h.civ === 'military' ? 1 : 0,
      spaceCharmBonus: h.civ === 'religious' ? 1 : 0,
    };
  }

  /* Archetype from the four trait cards, using classic card-color math:
   * red = aggressive path, blue = adaptable path, green = social path. */
  function cardColors() {
    var h = state.history;
    var map = {
      cell: { herb: 'g', omni: 'b', carn: 'r' },
      creature: { social: 'g', mixed: 'b', aggressive: 'r' },
      tribal: { friendly: 'g', mixed: 'b', warlike: 'r' },
      civ: { religious: 'g', economic: 'b', military: 'r' },
    };
    var out = { r: 0, g: 0, b: 0, total: 0 };
    Object.keys(map).forEach(function (stg) {
      var col = map[stg][h[stg]];
      if (col) { out[col]++; out.total++; }
    });
    return out;
  }
  function archetype() {
    var c = cardColors();
    if (c.total === 0) return 'Wanderer';
    if (c.r >= 3) return 'Warrior';
    if (c.b >= 3) return 'Trader';
    if (c.g >= 3) return 'Shaman';
    if (c.r === 2 && c.b === 2) return 'Scientist';
    if (c.g === 2 && c.r === 2) return 'Zealot';
    if (c.b === 2 && c.g === 2) return 'Diplomat';
    if (c.b === 2) return 'Bard';       // 2 blue + 1 red + 1 green
    if (c.g === 2) return 'Ecologist';  // 2 green + 1 blue + 1 red
    if (c.r === 2) return 'Knight';     // 2 red + 1 green + 1 blue
    if (c.r > c.g && c.r > c.b) return 'Warrior';
    if (c.g > c.r && c.g > c.b) return 'Shaman';
    if (c.b > c.r && c.b > c.g) return 'Trader';
    return 'Wanderer';
  }

  function nextStage(after) {
    var i = STAGE_ORDER.indexOf(after);
    return STAGE_ORDER[i + 1] || null;
  }

  /* Called by a stage when its goal is met.
   * results: { trait: 'carn'|'social'|..., dna, dnaPoints, ... } */
  function completeStage(name, results) {
    results = results || {};
    state.done[name] = true;
    if (results.trait) state.history[name] = results.trait;
    if (results.dna) state.dna = results.dna;
    if (results.dnaPoints !== undefined) state.dnaPoints = results.dnaPoints;
    var nxt = nextStage(name);
    if (name === 'cell') {
      // Birth of the creature: hand a starter body to the editor
      state.dna = state.dna || S.starterCreature(state.history.cell || 'herb');
      state.dna.name = state.speciesName || state.dna.name;
      state.unlocked.creature = true;
      saveNow('creature');
      E.goto('intro', {
        title: 'YOUR BRAIN GREW!', blurb: 'Time to grow legs and crawl onto land.\nDesign your creature!',
        next: 'editor', params: { mode: 'creature', budget: state.dnaPoints, onDone: enterAfterEditor('creature') },
      });
      return;
    }
    if (nxt) {
      state.unlocked[nxt] = true;
      gotoStage(nxt);
    } else {
      saveNow('menu');
      E.goto('victory', {});
    }
  }

  function enterAfterEditor(stageName) {
    return function (dna, spent) {
      state.dna = dna;
      state.speciesName = dna.name;
      state.dnaPoints = Math.max(0, state.dnaPoints - (spent || 0));
      saveNow();
      gotoStage(stageName);
    };
  }

  function gotoStage(name, skipIntro) {
    saveNow(name);
    if (skipIntro || !STAGE_INFO[name]) { E.goto(name, {}); return; }
    E.goto('intro', { title: STAGE_INFO[name].title, blurb: STAGE_INFO[name].blurb, next: name, params: {} });
  }

  function newGame() {
    state = freshState();
    E.clearSave();
    gotoStage('cell');
  }

  /* ---------- Intro interstitial stage ---------- */
  var intro = {
    p: null, t: 0, fired: false,
    enter: function (p) { this.p = p; this.t = 0; this.fired = false; S.audio.music('menu'); },
    update: function (dt) {
      this.t += dt;
      var E2 = S.engine;
      if (!this.fired && ((this.t > 1 && (E2.input.mclicked || E2.keyPressed('Space') || E2.keyPressed('Enter'))) || this.t > 6)) {
        this.fired = true;
        E2.input.mclicked = false;
        if (this.p.next === 'editor') E2.goto('editor', this.p.params);
        else E2.goto(this.p.next, this.p.params || {});
      }
    },
    draw: function (c) {
      var E2 = S.engine, W = E2.W, H = E2.H;
      var g = c.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, Math.max(W, H) * 0.7);
      g.addColorStop(0, '#0d2036'); g.addColorStop(1, '#04070d');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      drawStars(c, W, H, 0.4);
      var a = S.clamp(this.t * 1.4, 0, 1);
      c.save();
      c.globalAlpha = a;
      E2.ui.text(c, this.p.title || '', W / 2, H * 0.42, { size: Math.min(52, W * 0.06), bold: true, align: 'center', color: '#aee4ff' });
      var lines = (this.p.blurb || '').split('\n');
      for (var i = 0; i < lines.length; i++) {
        E2.ui.text(c, lines[i], W / 2, H * 0.52 + i * 28, { size: 19, align: 'center', color: '#e8f4ff' });
      }
      if (this.t > 1.2) {
        c.globalAlpha = a * (0.6 + Math.sin(this.t * 4) * 0.4);
        E2.ui.text(c, 'click to continue', W / 2, H * 0.75, { size: 15, align: 'center', color: '#7fb2d9' });
      }
      c.restore();
    },
  };

  /* ---------- Victory stage ---------- */
  var victory = {
    t: 0,
    enter: function () { this.t = 0; S.audio.music('space'); },
    update: function (dt) { this.t += dt; },
    draw: function (c) {
      var E2 = S.engine, W = E2.W, H = E2.H;
      c.fillStyle = '#04070d'; c.fillRect(0, 0, W, H);
      drawStars(c, W, H, 1);
      // swirling galaxy core
      c.save();
      c.translate(W / 2, H * 0.32);
      var gsc = Math.min(W, H) / 850;
      // glowing core
      var cg = c.createRadialGradient(0, 0, 2, 0, 0, 70 * gsc);
      cg.addColorStop(0, 'rgba(255,245,200,0.95)');
      cg.addColorStop(0.4, 'rgba(180,200,255,0.5)');
      cg.addColorStop(1, 'rgba(180,200,255,0)');
      c.fillStyle = cg;
      c.beginPath(); c.arc(0, 0, 70 * gsc, 0, S.TAU); c.fill();
      for (var i = 0; i < 160; i++) {
        var a = i / 160 * S.TAU * 4 + this.t * 0.15;
        var r = (12 + i * 1.7) * gsc;
        var tw = 0.6 + Math.sin(this.t * 2 + i) * 0.4;
        c.fillStyle = S.hsl(190 + (i % 5) * 14, 85, 55 + tw * 20, (0.65 - i * 0.0034) * tw + 0.08);
        c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r * 0.42, (2.6 - i * 0.008) * gsc, 0, S.TAU); c.fill();
      }
      c.restore();
      E2.ui.text(c, 'YOU REACHED THE GALACTIC CORE', W / 2, H * 0.58, { size: 34, bold: true, align: 'center', color: '#ffe98a' });
      E2.ui.text(c, 'The species ' + (state.speciesName || 'Unknown') + ' of planet ' + state.planetName, W / 2, H * 0.65, { size: 19, align: 'center' });
      E2.ui.text(c, 'rose from a single cell to master the galaxy.', W / 2, H * 0.69, { size: 19, align: 'center' });
      E2.ui.text(c, 'Path: ' + archetype(), W / 2, H * 0.75, { size: 22, bold: true, align: 'center', color: '#aee4ff' });
      if (E2.ui.button(c, W / 2 - 110, H * 0.82, 220, 46, 'Back to the Menu')) E2.goto('menu', {});
    },
  };

  /* Seamless cylindrical planet texture, baked once. */
  function bakePlanetTexture() {
    var w = 720, h = 360;
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var c = cv.getContext('2d');
    c.fillStyle = '#1f5e8e';
    c.fillRect(0, 0, w, h);
    var step = 5;
    for (var y = 0; y < h; y += step) {
      for (var x = 0; x < w; x += step) {
        var u = x / w * S.TAU, v = y / h;
        var n = S.fbm2(Math.cos(u) * 1.6 + 3, Math.sin(u) * 1.6 + v * 3.2, 4);
        if (n > 0.5) {
          var deep = S.smoothstep((n - 0.5) * 8);
          c.fillStyle = S.mixHex('#82c462', '#4f8f3d', deep);
          c.beginPath(); c.arc(x, y, step * 0.85, 0, S.TAU); c.fill();
        } else if (n > 0.47) {
          c.fillStyle = 'rgba(140, 200, 220, 0.5)'; // shallows
          c.beginPath(); c.arc(x, y, step * 0.8, 0, S.TAU); c.fill();
        }
      }
    }
    return cv;
  }

  /* ---------- Starfield helper (shared by menu/intro/space) ---------- */
  function drawStars(c, W, H, alpha) {
    c.save();
    c.globalAlpha = alpha;
    for (var i = 0; i < 120; i++) {
      var x = S.hash2(i, 7) * W, y = S.hash2(i, 13) * H;
      var tw = 0.5 + Math.sin(S.engine.time * (1 + S.hash2(i, 3)) + i) * 0.5;
      var sz = S.hash2(i, 21) * 1.8 + 0.4;
      c.fillStyle = 'rgba(220,235,255,' + (0.25 + tw * 0.6) + ')';
      c.fillRect(x, y, sz, sz);
    }
    c.restore();
  }

  /* ---------- Main menu ---------- */
  var menu = {
    t: 0, demoDna: null, planetTex: null,
    enter: function () {
      this.t = 0;
      S.audio.music('menu');
      this.hasSave = !!E.load();
      if (this.hasSave) tryLoad(); // reflect unlocked stages on the menu
      this.demoDna = state.dna || S.randomCreature(new S.RNG(42), {});
      if (!this.planetTex) this.planetTex = bakePlanetTexture();
    },
    update: function (dt) { this.t += dt; },
    draw: function (c) {
      var W = E.W, H = E.H;
      var g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#050b16'); g.addColorStop(1, '#0a1a2e');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      drawStars(c, W, H, 1);

      // planet
      c.save();
      c.translate(W * 0.82, H * 0.78);
      var pr = Math.min(W, H) * 0.34;
      var pg = c.createRadialGradient(-pr * 0.3, -pr * 0.3, pr * 0.1, 0, 0, pr);
      pg.addColorStop(0, '#3f9ad1'); pg.addColorStop(0.7, '#1f5e8e'); pg.addColorStop(1, '#123a5c');
      c.fillStyle = pg;
      c.beginPath(); c.arc(0, 0, pr, 0, S.TAU); c.fill();
      c.save();
      c.beginPath(); c.arc(0, 0, pr, 0, S.TAU); c.clip();
      // baked continents scroll slowly across the disc (planet rotation)
      if (this.planetTex) {
        var tw = pr * 4, th = pr * 2;
        var off = (this.t * pr * 0.02) % tw;
        c.globalAlpha = 0.9;
        c.drawImage(this.planetTex, -off - pr, -pr, tw, th);
        c.drawImage(this.planetTex, -off - pr + tw, -pr, tw, th);
        c.globalAlpha = 1;
      }
      // drifting cloud wisps
      c.fillStyle = 'rgba(255,255,255,0.22)';
      for (var cl = 0; cl < 7; cl++) {
        var ca = cl * 0.9 + this.t * 0.03;
        c.beginPath();
        c.ellipse(Math.cos(ca) * pr * 0.55, Math.sin(ca * 1.3) * pr * 0.55, pr * 0.3, pr * 0.07, ca, 0, S.TAU);
        c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,0.14)';
      c.beginPath(); c.ellipse(-pr * 0.15, -pr * 0.3, pr * 0.75, pr * 0.4, 0.4, 0, S.TAU); c.fill();
      // terminator shadow
      var sg = c.createRadialGradient(pr * 0.5, pr * 0.4, pr * 0.2, pr * 0.3, pr * 0.3, pr * 1.4);
      sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(2,8,18,0.75)');
      c.fillStyle = sg;
      c.beginPath(); c.arc(0, 0, pr, 0, S.TAU); c.fill();
      c.restore();
      c.restore();

      // mascot creature bobbing near title
      c.save();
      c.translate(W * 0.24, H * 0.62 + Math.sin(this.t * 1.5) * 6);
      S.drawCreature(c, this.demoDna, { x: 0, y: 0, scale: 1.5, t: this.t, mood: 'idle' });
      c.restore();

      // title
      var ts = Math.min(84, W * 0.09);
      c.save();
      c.font = 'bold ' + ts + 'px Trebuchet MS';
      c.textAlign = 'center';
      c.shadowColor = '#2fa3ff'; c.shadowBlur = 30;
      var tg = c.createLinearGradient(0, H * 0.18 - ts, 0, H * 0.18 + ts * 0.3);
      tg.addColorStop(0, '#d9f2ff'); tg.addColorStop(1, '#57b8ff');
      c.fillStyle = tg;
      c.fillText('SPORELIKE', W / 2, H * 0.2);
      c.restore();
      E.ui.text(c, 'from cell to stars', W / 2, H * 0.2 + 34, { size: 20, align: 'center', color: '#9fd8ff' });

      var bx = W / 2 - 130, bw = 260, by = H * 0.34, bh = 52;
      if (E.ui.button(c, bx, by, bw, bh, this.hasSave ? 'New Game' : 'Begin Evolution', { color: '#3fa14f', size: 20 })) {
        newGame();
      }
      by += bh + 14;
      if (this.hasSave && E.ui.button(c, bx, by, bw, bh, 'Continue', { color: '#2b6ea5', size: 20 })) {
        tryLoad();
        var cur = state.current && state.current !== 'menu' ? state.current : 'cell';
        if (cur === 'editor') cur = 'creature';
        gotoStage(cur, true);
      }
      if (this.hasSave) by += bh + 14;
      if (E.ui.button(c, bx, by, bw, bh, 'Creature Creator', { color: '#8a5fc2', size: 20 })) {
        E.goto('editor', {
          mode: 'sandbox', budget: 5000,
          dna: state.dna || S.starterCreature('omni'),
          onDone: function () { E.goto('menu', {}); },
        });
      }
      by += bh + 14;

      // stage select for unlocked stages
      var unlockedList = STAGE_ORDER.filter(function (s2) { return state.unlocked[s2] && s2 !== 'cell'; });
      if (unlockedList.length) {
        E.ui.text(c, 'CONTINUE FROM:', bx + bw / 2, by + 14, { size: 12, align: 'center', color: '#7fb2d9' });
        var sw = (bw - (unlockedList.length - 1) * 8) / unlockedList.length;
        for (var j = 0; j < unlockedList.length; j++) {
          var nm = unlockedList[j];
          if (E.ui.button(c, bx + j * (sw + 8), by + 24, sw, 34, nm.charAt(0).toUpperCase() + nm.slice(1), { size: 13 })) {
            tryLoad();
            gotoStage(nm, true);
          }
        }
        by += 70;
      }

      // sound toggles
      if (E.ui.iconButton(c, W - 40, 40, 18, function (cc, r) {
        cc.strokeStyle = '#fff'; cc.lineWidth = 2;
        cc.beginPath(); cc.arc(-2, 0, r * 0.35, -1, 1, false); cc.stroke();
        cc.fillStyle = '#fff';
        cc.beginPath(); cc.moveTo(-r * 0.5, -r * 0.25); cc.lineTo(-r * 0.1, -r * 0.25); cc.lineTo(-r * 0.1, r * 0.25); cc.lineTo(-r * 0.5, r * 0.25); cc.closePath(); cc.fill();
        if (!S.audio.musicOn) { cc.strokeStyle = '#ff6666'; cc.beginPath(); cc.moveTo(-r * 0.6, -r * 0.6); cc.lineTo(r * 0.6, r * 0.6); cc.stroke(); }
      }, { color: S.audio.musicOn ? '#2b6ea5' : '#444' })) {
        S.audio.toggleMusic();
      }

      E.ui.text(c, 'An open-source fan homage inspired by Spore (Maxis, 2008). All code, art & audio are original.', W / 2, H - 16, { size: 12, align: 'center', color: 'rgba(160,200,230,0.55)' });
    },
  };

  /* ---------- boot ---------- */
  function boot() {
    E = S.engine;
    E.boot();
    E.register('menu', menu);
    E.register('intro', intro);
    E.register('victory', victory);
    if (S.editorStage) E.register('editor', S.editorStage);
    if (S.cellStage) E.register('cell', S.cellStage);
    if (S.creatureStage) E.register('creature', S.creatureStage);
    if (S.tribalStage) E.register('tribal', S.tribalStage);
    if (S.civStage) E.register('civ', S.civStage);
    if (S.spaceStage) E.register('space', S.spaceStage);
    E.gotoNow('menu', {});

    // Debug/test API
    window.game = {
      goto: function (name, params) {
        if (!state.dna) state.dna = S.starterCreature('omni');
        STAGE_ORDER.forEach(function (s2) { state.unlocked[s2] = true; });
        E.gotoNow(name, params || {});
      },
      get state() { return state; },
      set state(v) { state = v; },
      engine: E,
      S: S,
    };
  }

  window.addEventListener('DOMContentLoaded', boot);

  return {
    get state() { return state; },
    traits: traits,
    archetype: archetype,
    completeStage: completeStage,
    gotoStage: gotoStage,
    enterAfterEditor: enterAfterEditor,
    save: saveNow,
    newGame: newGame,
  };
})();
