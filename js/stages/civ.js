/* Sporelike — stages/civ.js
 * CIVILIZATION STAGE: planet-map strategy. Own every city on the planet —
 * by force (military), by faith (religious) or by fortune (economic).
 * Pannable/zoomable world map, spice geysers, city building, three vehicle
 * doctrines, rival AI nations, diplomacy, and a cinematic Unification finale. */
'use strict';
window.S = window.S || {};

S.civStage = (function () {
  var E = S.engine;

  /* ---------- constants ---------- */
  var MAPW = 3000, MAPH = 2000;
  var TERR = 185;               // territory radius around an owned city
  var LAND_T = 0.48;            // fbm threshold for land
  var NAT_COLORS = ['#4aa3e0', '#d05555', '#9a6fc2', '#e0913f'];
  var NEUTRAL_COL = '#8a97a2';
  var SPICE_COL = '#e8a63f';
  var BCOST = { house: 300, factory: 500, fun: 400, turret: 350 };
  var VCOST = { mil: 600, rel: 700, eco: 500 };
  var VNAMES = { mil: 'War Tank', rel: 'Anthem Van', eco: 'Trade Truck' };
  var VNAMES_SEA = { mil: 'Gunboat', rel: 'Choir Barge', eco: 'Cargo Ship' };
  var DERRICK_INCOME = 5;

  /* ---------- state ---------- */
  var seed = 1, rng = null, seedOx = 0, seedOy = 0;
  var terCanvas = null, miniCanvas = null;
  var nations = [], cities = [], geysers = [], vehicles = [], projectiles = [];
  var rel = [];                 // relations matrix [a][b] 0..100
  var sel = { vehs: [], city: -1, gey: -1 };
  var caps = { military: 0, religious: 0, economic: 0 };
  var superUsed = false;
  var cine = { on: false, t: 0, idx: 0, list: [], method: 'military', bar: 0 };
  var ended = false, completed = false, winT = 0;
  var exile = { on: false, t: 0 };
  var helpOpen = false, dipOpen = false, menuOpen = false;
  var drag = null, navalMode = false;
  var attackToastT = 0, relTickT = 0, fwT = 0;
  var clouds = [], glints = [];
  var playerDna = null, dnaBy = {};
  var milBonus = 0;
  var vuid = 1;
  var hintT = 0;

  /* ---------- terrain ---------- */
  function terrainH(x, y) {
    var ex = Math.min(x, MAPW - x) / MAPW, ey = Math.min(y, MAPH - y) / MAPH;
    var edge = S.clamp(Math.min(ex, ey) * 7, 0, 1);
    var v = S.fbm2(x * 0.00155 + seedOx, y * 0.00155 + seedOy, 4);
    return v * S.smoothstep(edge);
  }
  function isLand(x, y) { return terrainH(x, y) > LAND_T; }

  function buildTerrain() {
    var sc = 0.25, w = Math.round(MAPW * sc), h = Math.round(MAPH * sc);
    terCanvas = document.createElement('canvas');
    terCanvas.width = w; terCanvas.height = h;
    var c = terCanvas.getContext('2d');
    var px, py, hh, col;
    for (py = 0; py < h; py++) {
      for (px = 0; px < w; px++) {
        hh = terrainH(px / sc, py / sc) + (S.hash2(px, py) - 0.5) * 0.012;
        if (hh < 0.36) col = '#1d4e73';
        else if (hh < 0.44) col = '#2a6591';
        else if (hh < LAND_T) col = '#3f86ad';
        else if (hh < 0.505) col = '#ddc98a';
        else if (hh < 0.58) col = '#7fbe58';
        else if (hh < 0.655) col = '#5f9e49';
        else if (hh < 0.72) col = '#a3b26b';
        else if (hh < 0.78) col = '#9a8f78';
        else col = '#e8e8e0';
        c.fillStyle = col;
        c.fillRect(px, py, 1, 1);
      }
    }
    // trees on the forest band
    var i, tx, ty, th;
    for (i = 0; i < 900; i++) {
      tx = rng.range(0, MAPW); ty = rng.range(0, MAPH);
      th = terrainH(tx, ty);
      if (th > 0.53 && th < 0.66 && rng.chance(0.8)) {
        c.fillStyle = 'rgba(30,80,35,0.55)';
        c.beginPath(); c.arc(tx * sc, ty * sc + 0.6, 1.5, 0, S.TAU); c.fill();
        c.fillStyle = 'rgba(90,160,70,0.9)';
        c.beginPath(); c.arc(tx * sc, ty * sc, 1.2, 0, S.TAU); c.fill();
      }
    }
    // minimap copy
    miniCanvas = document.createElement('canvas');
    miniCanvas.width = 180; miniCanvas.height = 120;
    miniCanvas.getContext('2d').drawImage(terCanvas, 0, 0, 180, 120);
    // water glints for ambient sparkle
    glints = [];
    for (i = 0; i < 60; i++) {
      tx = rng.range(60, MAPW - 60); ty = rng.range(60, MAPH - 60);
      if (!isLand(tx, ty)) glints.push({ x: tx, y: ty, p: rng.range(0, S.TAU) });
    }
  }

  /* ---------- world generation ---------- */
  function slotCount(ct, type) {
    var n = 0, i;
    for (i = 0; i < ct.slots.length; i++) if (ct.slots[i] === type) n++;
    return n;
  }
  function builtCount(ct) {
    var n = 0, i;
    for (i = 0; i < ct.slots.length; i++) if (ct.slots[i]) n++;
    return n;
  }
  function cityMaxHp(ct) { return 120 + slotCount(ct, 'turret') * 45; }

  function isCoastal(x, y) {
    var i, a;
    for (i = 0; i < 16; i++) {
      a = i / 16 * S.TAU;
      if (!isLand(x + Math.cos(a) * 100, y + Math.sin(a) * 100)) return true;
    }
    return false;
  }

  function makeCity(x, y, owner) {
    var ct = {
      id: cities.length, name: S.nameGen(rng), x: x, y: y, r: 46,
      owner: owner, slots: [null, null, null, null, null, null],
      pop: 3, happy: 60, strike: false, strikeToastT: 0,
      conv: 0, convBy: -1, buy: 0, buyBy: -1, buyToastT: 0,
      hp: 120, maxHp: 120, flash: 0, turAim: 0, turCd: 0,
      coastal: isCoastal(x, y), smokeT: rng.range(0, 2), noteT: 0,
      citizens: [], underAtkT: 0,
    };
    var i;
    for (i = 0; i < 2; i++) {
      ct.citizens.push({ a: rng.range(0, S.TAU), r: rng.range(8, ct.r * 0.55), ta: rng.range(0, S.TAU), tr: rng.range(8, ct.r * 0.55), t: rng.range(1, 4), fx: 1 });
    }
    return ct;
  }

  function placeCities() {
    cities = [];
    var tries = 0, minD = 340, x, y, ok, i;
    while (cities.length < 10 && tries < 6000) {
      tries++;
      if (tries % 1500 === 0) minD -= 40; // relax if the map is stingy
      x = rng.range(230, MAPW - 230); y = rng.range(200, MAPH - 200);
      if (terrainH(x, y) < 0.51) continue;
      ok = true;
      for (i = 0; i < cities.length; i++) {
        if (S.dist(x, y, cities[i].x, cities[i].y) < minD) { ok = false; break; }
      }
      if (ok) cities.push(makeCity(x, y, -1));
    }
    // ownership: city 0 = player capital; pick 3 spread AI capitals; grow each by 1
    var cap = cities[0];
    cap.owner = 0; cap.r = 50;
    cap.slots[0] = 'house'; cap.slots[3] = 'turret';
    var rest = cities.slice(1);
    rest.sort(function (a, b) { return S.dist2(b.x, b.y, cap.x, cap.y) - S.dist2(a.x, a.y, cap.x, cap.y); });
    var aiCaps = [], j, far, best, bd, d;
    for (i = 0; i < rest.length && aiCaps.length < 3; i++) {
      far = true;
      for (j = 0; j < aiCaps.length; j++) if (S.dist(rest[i].x, rest[i].y, aiCaps[j].x, aiCaps[j].y) < 450) far = false;
      if (far) aiCaps.push(rest[i]);
    }
    while (aiCaps.length < 3) aiCaps.push(rest[aiCaps.length]);
    for (i = 0; i < 3; i++) {
      aiCaps[i].owner = i + 1;
      aiCaps[i].slots[0] = 'house'; aiCaps[i].slots[2] = 'factory'; aiCaps[i].slots[4] = 'turret';
    }
    // each AI nation claims its nearest unowned city
    for (i = 1; i <= 3; i++) {
      best = null; bd = 1e18;
      for (j = 1; j < cities.length; j++) {
        if (cities[j].owner !== -1) continue;
        d = S.dist2(cities[j].x, cities[j].y, aiCaps[i - 1].x, aiCaps[i - 1].y);
        if (d < bd) { bd = d; best = cities[j]; }
      }
      if (best) { best.owner = i; best.slots[rng.int(0, 5)] = rng.pick(['house', 'factory']); }
    }
    // neutral leftovers get a defensive turret + house
    for (j = 1; j < cities.length; j++) {
      var ct = cities[j];
      if (ct.owner === -1) { ct.slots[1] = 'turret'; ct.slots[4] = 'house'; }
      ct.maxHp = cityMaxHp(ct); ct.hp = ct.maxHp;
    }
    cap.maxHp = cityMaxHp(cap); cap.hp = cap.maxHp;
  }

  function placeGeysers() {
    geysers = [];
    var tries = 0, x, y, ok, i;
    while (geysers.length < 14 && tries < 5000) {
      tries++;
      x = rng.range(120, MAPW - 120); y = rng.range(120, MAPH - 120);
      ok = true;
      for (i = 0; i < geysers.length; i++) if (S.dist(x, y, geysers[i].x, geysers[i].y) < 200) { ok = false; break; }
      for (i = 0; i < cities.length; i++) if (S.dist(x, y, cities[i].x, cities[i].y) < 130) { ok = false; break; }
      if (terrainH(x, y) < 0.38) ok = false; // not in the deepest ocean
      if (ok) geysers.push({ id: geysers.length, x: x, y: y, sea: !isLand(x, y), owner: -1, derrickT: 0, bubbleT: rng.range(0, 1.5), autoT: 0 });
    }
    // guarantee a starter geyser near the capital
    var cap = cities[0], near = false, bi = 0, bd = 1e18, d;
    for (i = 0; i < geysers.length; i++) {
      d = S.dist(geysers[i].x, geysers[i].y, cap.x, cap.y);
      if (d < 260) near = true;
      if (d < bd) { bd = d; bi = i; }
    }
    if (!near && geysers.length) {
      var a = rng.range(0, S.TAU);
      geysers[bi].x = cap.x + Math.cos(a) * 200;
      geysers[bi].y = cap.y + Math.sin(a) * 200;
      geysers[bi].sea = !isLand(geysers[bi].x, geysers[bi].y);
    }
  }

  function makeNations() {
    var styles = ['military', 'religious', 'economic'];
    // shuffle styles
    var i, j, t;
    for (i = styles.length - 1; i > 0; i--) { j = rng.int(0, i); t = styles[i]; styles[i] = styles[j]; styles[j] = t; }
    var startMoney = 1500 + S.game.traits().civMoneyBonus;
    nations = [
      { id: 0, name: (S.game.state.speciesName || 'Homeland'), color: NAT_COLORS[0], money: startMoney, style: null, aiT: 0 },
    ];
    for (i = 1; i <= 3; i++) {
      nations.push({ id: i, name: S.nameGen(rng), color: NAT_COLORS[i], money: 900, style: styles[i - 1], aiT: rng.range(2, 6) });
    }
    rel = [];
    for (i = 0; i < 4; i++) {
      rel.push([]);
      for (j = 0; j < 4; j++) rel[i].push(i === j ? 100 : 50);
    }
    for (i = 1; i <= 3; i++) for (j = 1; j <= 3; j++) if (i !== j) rel[i][j] = rel[j][i] = rng.range(32, 62);
    // procedural citizen species per nation (+ index 9 for neutrals)
    dnaBy = {};
    dnaBy[0] = playerDna;
    for (i = 1; i <= 3; i++) dnaBy[i] = S.randomCreature(new S.RNG((seed * 7 + i * 131) >>> 0), { legs: true });
    dnaBy[9] = S.randomCreature(new S.RNG((seed * 13 + 999) >>> 0), { legs: true });
  }

  function makeClouds() {
    clouds = [];
    var i;
    for (i = 0; i < 8; i++) {
      clouds.push({
        x: rng.range(0, MAPW), y: rng.range(0, MAPH),
        w: rng.range(90, 210), h: rng.range(26, 48),
        spd: rng.range(6, 16), a: rng.range(0.1, 0.2),
      });
    }
  }

  /* ---------- helpers ---------- */
  function natColor(id) { return id === -1 ? NEUTRAL_COL : nations[id].color; }
  function natName(id) { return id === -1 ? 'Free City' : nations[id].name; }
  function atWar(a, b) {
    if (a === b || a === -1 || b === -1) return false;
    return rel[a][b] < 28;
  }
  function allied(a, b) {
    if (a === b) return true;
    if (a === -1 || b === -1) return false;
    return rel[a][b] >= 75;
  }
  function playerCityCount() {
    var n = 0, i;
    for (i = 0; i < cities.length; i++) if (cities[i].owner === 0) n++;
    return n;
  }
  function nationCities(id) {
    var arr = [], i;
    for (i = 0; i < cities.length; i++) if (cities[i].owner === id) arr.push(cities[i]);
    return arr;
  }
  function domTrait() {
    if (caps.military >= caps.religious && caps.military >= caps.economic && caps.military > 0) return 'military';
    if (caps.religious >= caps.economic && caps.religious > 0) return 'religious';
    if (caps.economic > 0) return 'economic';
    return 'economic';
  }
  function findWaterNear(x, y) {
    var i, a, r, wx, wy;
    for (r = 60; r <= 300; r += 40) {
      for (i = 0; i < 14; i++) {
        a = i / 14 * S.TAU;
        wx = x + Math.cos(a) * r; wy = y + Math.sin(a) * r;
        if (!isLand(wx, wy)) return { x: wx, y: wy };
      }
    }
    return null;
  }

  function spawnVehicle(natId, kind, naval, city) {
    var px = city.x, py = city.y + city.r + 26;
    if (naval) {
      var w = findWaterNear(city.x, city.y);
      if (w) { px = w.x; py = w.y; }
    }
    var v = {
      id: vuid++, nation: natId, kind: kind, naval: !!naval,
      x: px + S.rr(-14, 14), y: py + S.rr(-10, 10), a: S.rr(0, S.TAU), aimA: 0,
      hp: kind === 'mil' ? 90 : 70, maxHp: kind === 'mil' ? 90 : 70,
      state: 'idle', tx: 0, ty: 0, tgtCity: -1, tgtGey: -1,
      home: city.id, phase: 0, cargoT: 0, fireCd: 0, singCd: S.rr(0, 1),
      orbA: S.rr(0, S.TAU), dustT: 0, bob: S.rr(0, S.TAU),
    };
    vehicles.push(v);
    S.engine.burst(v.x, v.y, natColor(natId), 8, 80, 3);
    return v;
  }

  /* ---------- capture ---------- */
  function capture(ct, natId, method) {
    var old = ct.owner;
    if (old === natId) return;
    ct.owner = natId;
    ct.hp = Math.max(40, cityMaxHp(ct) * 0.5);
    ct.maxHp = cityMaxHp(ct);
    ct.conv = 0; ct.convBy = -1; ct.buy = 0; ct.buyBy = -1; ct.strike = false;
    E.burst(ct.x, ct.y, natColor(natId), 26, 160, 5);
    E.particle({ x: ct.x, y: ct.y, vx: 0, vy: 0, life: 0.9, size: ct.r * 1.6, color: natColor(natId), type: 'ring' });
    if (natId === 0) {
      if (method) caps[method]++;
      var how = method === 'military' ? 'conquered' : method === 'religious' ? 'converted' : method === 'economic' ? 'bought out' : 'rallied';
      E.toast(ct.name + ' ' + how + '! (' + playerCityCount() + '/' + cities.length + ' cities)', '#9ff09f');
      S.audio.sfx('levelup');
      E.shake(4);
      if (old >= 1) rel[0][old] = rel[old][0] = Math.max(5, rel[0][old] - 25);
    } else if (old === 0) {
      E.toast(ct.name + ' was lost to ' + natName(natId) + '!', '#ff9a9a');
      S.audio.sfx('hurt');
    } else {
      E.toast(natName(natId) + ' captured ' + ct.name + '.', '#cde7ff');
    }
    // stale orders against this city are dropped
    var i;
    for (i = 0; i < vehicles.length; i++) {
      var v = vehicles[i];
      if (v.tgtCity === ct.id && v.nation === natId) { v.state = 'idle'; v.tgtCity = -1; }
    }
  }

  /* ---------- economy & city simulation ---------- */
  function cityIncome(ct) {
    if (ct.strike) return 0;
    return 3 + ct.pop * 0.35 + slotCount(ct, 'house') * 2 + slotCount(ct, 'factory') * 6;
  }
  function nationIncome(id) {
    var inc = 0, i;
    for (i = 0; i < cities.length; i++) if (cities[i].owner === id) inc += cityIncome(cities[i]);
    for (i = 0; i < geysers.length; i++) if (geysers[i].owner === id && geysers[i].derrickT > 1) inc += DERRICK_INCOME;
    return inc;
  }
  function warCount(id) {
    var n = 0, i;
    for (i = 0; i < 4; i++) if (i !== id && atWar(id, i)) n++;
    return n;
  }

  function updateCity(ct, dt) {
    var houses = slotCount(ct, 'house'), fact = slotCount(ct, 'factory'), fun = slotCount(ct, 'fun');
    // population drifts toward its cap
    var cap = 4 + houses * 3;
    ct.pop = S.approach(ct.pop, cap, 0.06, dt);
    // happiness only bites for the player nation
    if (ct.owner === 0) {
      var target = 62 + fun * 16 - fact * 11 - warCount(0) * 6;
      ct.happy = S.approach(ct.happy, S.clamp(target, 0, 100), 0.25, dt);
      if (!ct.strike && ct.happy < 30) {
        ct.strike = true;
        if (E.time - ct.strikeToastT > 6) {
          ct.strikeToastT = E.time;
          E.toast(ct.name + ' is on strike! Build entertainment.', '#ffcf7a');
          S.audio.sfx('angry');
        }
      }
      if (ct.strike && ct.happy > 42) { ct.strike = false; E.toast(ct.name + ' is back to work.', '#9ff09f'); }
      if (ct.strike && Math.random() < dt * 2) {
        E.particle({ x: ct.x + S.rr(-20, 20), y: ct.y - ct.r - 8, vx: 0, vy: -18, life: 0.9, size: 7, color: '#ff7a6a', type: 'text', text: '!', grav: 0 });
      }
    } else { ct.happy = 70; ct.strike = false; }
    // hp regen when not under attack
    ct.underAtkT = Math.max(0, ct.underAtkT - dt);
    if (ct.underAtkT <= 0 && ct.hp < ct.maxHp) ct.hp = Math.min(ct.maxHp, ct.hp + 2.5 * dt);
    ct.flash = Math.max(0, ct.flash - dt * 3);
    // conversion decays when nobody is preaching
    if (!ct.convTouched && ct.conv > 0) {
      ct.conv = Math.max(0, ct.conv - 0.015 * dt);
      if (ct.conv <= 0) ct.convBy = -1;
    }
    ct.convTouched = false;
    // pending buyout retries (meter full, waiting on cash)
    if (ct.buy >= 1 && ct.buyBy >= 0 && ct.owner !== ct.buyBy) {
      var buyer = nations[ct.buyBy];
      var cost = 900 + builtCount(ct) * 150;
      if (buyer.money >= cost) {
        buyer.money -= cost;
        capture(ct, ct.buyBy, 'economic');
        S.audio.sfx('coin');
      } else if (ct.buyBy === 0 && E.time - ct.buyToastT > 8) {
        ct.buyToastT = E.time;
        E.toast('Buyout of ' + ct.name + ' ready — need $' + S.fmt(cost) + '.', '#ffe98a');
      }
    }
    // factory smoke
    ct.smokeT -= dt;
    if (ct.smokeT <= 0 && fact > 0) {
      ct.smokeT = 0.55;
      var si, sp;
      for (si = 0; si < ct.slots.length; si++) {
        if (ct.slots[si] !== 'factory') continue;
        sp = slotPos(ct, si);
        E.particle({ x: sp.x + 5, y: sp.y - 16, vx: S.rr(-4, 4), vy: -22, life: 1.6, size: 5, color: 'rgba(200,200,205,0.5)', drag: 0.6 });
      }
    }
    // entertainment notes
    if (fun > 0) {
      ct.noteT -= dt;
      if (ct.noteT <= 0) {
        ct.noteT = 1.4;
        var fi;
        for (fi = 0; fi < ct.slots.length; fi++) {
          if (ct.slots[fi] !== 'fun') continue;
          var fp = slotPos(ct, fi);
          E.particle({ x: fp.x, y: fp.y - 14, vx: S.rr(-6, 6), vy: -26, life: 1.2, size: 5, color: '#ffd3f2', type: 'text', text: '♪' });
        }
      }
    }
    // citizens wander
    var ci, cz;
    for (ci = 0; ci < ct.citizens.length; ci++) {
      cz = ct.citizens[ci];
      cz.t -= dt;
      if (cz.t <= 0) { cz.t = S.rr(2, 5); cz.ta = S.rr(0, S.TAU); cz.tr = S.rr(8, ct.r * 0.55); }
      var oxA = Math.cos(cz.a) * cz.r, oxB = Math.cos(cz.ta) * cz.tr;
      cz.fx = oxB > oxA ? 1 : -1;
      cz.a = S.angleLerp(cz.a, cz.ta, 1 - Math.exp(-0.5 * dt));
      cz.r = S.approach(cz.r, cz.tr, 0.5, dt);
    }
  }

  function slotPos(ct, i) {
    var a = -Math.PI / 2 + i * (S.TAU / 6);
    return { x: ct.x + Math.cos(a) * ct.r * 0.58, y: ct.y + Math.sin(a) * ct.r * 0.58, a: a };
  }

  /* ---------- geysers ---------- */
  function updateGeyser(g, dt) {
    if (g.owner >= 0 && g.derrickT < 1.2) g.derrickT += dt;
    // ambient bubbles / spice plume
    g.bubbleT -= dt;
    if (g.bubbleT <= 0) {
      g.bubbleT = g.owner >= 0 ? 0.8 : 0.45;
      if (g.owner >= 0) {
        E.particle({ x: g.x, y: g.y - 26, vx: S.rr(-3, 3), vy: -14, life: 1.2, size: 4, color: S.withAlpha(SPICE_COL, 0.55), drag: 0.4 });
      } else {
        E.particle({ x: g.x + S.rr(-5, 5), y: g.y, vx: S.rr(-6, 6), vy: S.rr(-46, -30), life: S.rr(0.7, 1.3), size: S.rr(2.5, 5), color: S.withAlpha(SPICE_COL, 0.8), drag: 1.2 });
        if (g.sea) E.particle({ x: g.x + S.rr(-8, 8), y: g.y + 3, vx: 0, vy: -8, life: 0.9, size: 6, color: 'rgba(220,240,255,0.5)', type: 'ring' });
      }
    }
    // territory auto-derrick: unowned geyser inside someone's territory
    if (g.owner === -1) {
      var i, ct, who = -1;
      for (i = 0; i < cities.length; i++) {
        ct = cities[i];
        if (ct.owner >= 0 && S.dist(g.x, g.y, ct.x, ct.y) < TERR) { who = ct.owner; break; }
      }
      if (who >= 0) {
        g.autoT += dt;
        if (g.autoT > 5) {
          g.owner = who; g.derrickT = 0;
          if (who === 0) { E.toast('Derrick raised on a spice geyser! +$' + DERRICK_INCOME + '/s', '#ffe98a'); S.audio.sfx('build'); }
          E.burst(g.x, g.y, SPICE_COL, 14, 110, 4);
        }
      } else g.autoT = 0;
    }
  }

  /* ---------- vehicles ---------- */
  function vehSpeed(v) {
    var base = v.kind === 'mil' ? 88 : v.kind === 'rel' ? 80 : 112;
    var land = isLand(v.x, v.y);
    var f = v.naval ? (land ? 0.35 : 1.25) : (land ? 1 : 0.4);
    return base * f;
  }
  function moveToward(v, tx, ty, dt) {
    var d = S.dist(v.x, v.y, tx, ty);
    if (d < 6) return true;
    var a = S.angleTo(v.x, v.y, tx, ty);
    v.a = S.angleLerp(v.a, a, 1 - Math.exp(-6 * dt));
    var sp = vehSpeed(v);
    // separation steering
    var i, o, dd, push = 8;
    var sx = 0, sy = 0;
    for (i = 0; i < vehicles.length; i++) {
      o = vehicles[i];
      if (o === v) continue;
      dd = S.dist(v.x, v.y, o.x, o.y);
      if (dd < 26 && dd > 0.01) { sx += (v.x - o.x) / dd * push; sy += (v.y - o.y) / dd * push; }
    }
    v.x += (Math.cos(v.a) * sp + sx) * dt;
    v.y += (Math.sin(v.a) * sp + sy) * dt;
    v.x = S.clamp(v.x, 10, MAPW - 10); v.y = S.clamp(v.y, 10, MAPH - 10);
    // dust / wake
    v.dustT -= dt;
    if (v.dustT <= 0) {
      v.dustT = 0.16;
      var water = !isLand(v.x, v.y);
      if (water) E.particle({ x: v.x - Math.cos(v.a) * 12, y: v.y - Math.sin(v.a) * 12, vx: 0, vy: 0, life: 0.8, size: 8, color: 'rgba(230,245,255,0.4)', type: 'ring' });
      else E.particle({ x: v.x - Math.cos(v.a) * 12, y: v.y + 4, vx: S.rr(-6, 6), vy: -6, life: 0.5, size: 4, color: 'rgba(180,160,120,0.35)', drag: 1 });
    }
    return d < 12;
  }

  function fireAt(v, tx, ty, cityId, vehId) {
    var a = S.angleTo(v.x, v.y, tx, ty) + S.rr(-0.06, 0.06);
    var sp = 340;
    projectiles.push({
      x: v.x + Math.cos(a) * 14, y: v.y + Math.sin(a) * 14,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.4,
      dmg: (v.nation === 0 ? 8 + milBonus : 8), from: v.nation,
      cityTgt: cityId !== undefined ? cityId : -1, vehTgt: vehId !== undefined ? vehId : -1,
      color: natColor(v.nation),
    });
    v.aimA = a;
    S.audio.sfx('laser');
  }

  function nearestOwnCity(v) {
    var best = null, bd = 1e18, i, d;
    for (i = 0; i < cities.length; i++) {
      if (cities[i].owner !== v.nation) continue;
      d = S.dist2(v.x, v.y, cities[i].x, cities[i].y);
      if (d < bd) { bd = d; best = cities[i]; }
    }
    return best;
  }

  function updateVehicle(v, dt) {
    v.fireCd = Math.max(0, v.fireCd - dt);
    v.singCd = Math.max(0, v.singCd - dt);
    v.bob += dt * (isLand(v.x, v.y) ? 4 : 2.2);
    var ct = v.tgtCity >= 0 ? cities[v.tgtCity] : null;

    if (v.state === 'move') {
      if (moveToward(v, v.tx, v.ty, dt)) v.state = 'idle';
    } else if (v.state === 'claim') {
      var g = geysers[v.tgtGey];
      if (!g || g.owner === v.nation) { v.state = 'idle'; }
      else if (moveToward(v, g.x, g.y, dt)) {
        g.owner = v.nation; g.derrickT = 0; g.autoT = 0;
        E.burst(g.x, g.y, SPICE_COL, 16, 120, 4);
        if (v.nation === 0) { E.toast('Derrick raised! +$' + DERRICK_INCOME + '/s', '#ffe98a'); S.audio.sfx('build'); }
        v.state = 'idle';
      }
    } else if (v.state === 'attack') {
      if (!ct || ct.owner === v.nation) { v.state = 'idle'; v.tgtCity = -1; }
      else {
        var d = S.dist(v.x, v.y, ct.x, ct.y);
        if (d > 170) moveToward(v, ct.x, ct.y, dt);
        else {
          v.a = S.angleLerp(v.a, S.angleTo(v.x, v.y, ct.x, ct.y), 1 - Math.exp(-4 * dt));
          if (v.fireCd <= 0) { v.fireCd = 1.15; fireAt(v, ct.x + S.rr(-16, 16), ct.y + S.rr(-16, 16), ct.id); }
        }
      }
    } else if (v.state === 'convert') {
      if (!ct || ct.owner === v.nation) { v.state = 'idle'; v.tgtCity = -1; }
      else {
        var orbR = ct.r + 42;
        var d2 = S.dist(v.x, v.y, ct.x, ct.y);
        if (d2 > orbR + 60) moveToward(v, ct.x, ct.y, dt);
        else {
          v.orbA += dt * 0.7;
          moveToward(v, ct.x + Math.cos(v.orbA) * orbR, ct.y + Math.sin(v.orbA) * orbR, dt);
          // holo-music conversion
          var fun = slotCount(ct, 'fun');
          var rate = 0.07 / (1 + 0.55 * fun);
          if (ct.convBy !== -1 && ct.convBy !== v.nation) {
            ct.conv = Math.max(0, ct.conv - rate * 1.5 * dt);
            if (ct.conv <= 0) ct.convBy = -1;
          } else {
            ct.convBy = v.nation;
            ct.conv += rate * dt;
            ct.convTouched = true;
          }
          if (v.singCd <= 0) {
            v.singCd = 1.3;
            if (v.nation === 0 || Math.random() < 0.3) S.audio.sfx('sing');
            var na = S.angleTo(v.x, v.y, ct.x, ct.y);
            E.particle({ x: v.x, y: v.y - 14, vx: Math.cos(na) * 46, vy: Math.sin(na) * 46 - 12, life: 1.1, size: 6, color: natColor(v.nation), type: 'text', text: '♫' });
          }
          if (ct.conv >= 1) capture(ct, v.nation, 'religious');
        }
      }
    } else if (v.state === 'trade') {
      if (!ct || ct.owner === v.nation) { v.state = 'idle'; v.tgtCity = -1; }
      else if (v.cargoT > 0) {
        v.cargoT -= dt;
        if (v.cargoT <= 0) v.phase = 1;
      } else if (v.phase === 0) {
        var toH = S.angleTo(ct.x, ct.y, v.x, v.y);
        if (moveToward(v, ct.x + Math.cos(toH) * (ct.r + 20), ct.y + Math.sin(toH) * (ct.r + 20), dt)) {
          v.cargoT = 1.2;
          nations[v.nation].money += 35;
          if (ct.buyBy !== -1 && ct.buyBy !== v.nation) {
            ct.buy = Math.max(0, ct.buy - 0.2);
            if (ct.buy <= 0) ct.buyBy = -1;
          } else {
            ct.buyBy = v.nation;
            ct.buy = Math.min(1, ct.buy + 0.13);
          }
          E.particle({ x: v.x, y: v.y - 16, vx: 0, vy: -26, life: 1, size: 6, color: '#ffe066', type: 'text', text: '$' });
          if (v.nation === 0) S.audio.sfx('coin');
        }
      } else {
        var home = cities[v.home] && cities[v.home].owner === v.nation ? cities[v.home] : nearestOwnCity(v);
        if (!home) { v.state = 'idle'; }
        else {
          v.home = home.id;
          var toT = S.angleTo(home.x, home.y, v.x, v.y);
          if (moveToward(v, home.x + Math.cos(toT) * (home.r + 20), home.y + Math.sin(toT) * (home.r + 20), dt)) v.phase = 0;
        }
      }
    }

    // military auto-engagement of nearby hostile vehicles
    if (v.kind === 'mil' && v.fireCd <= 0) {
      var i, o, best = null, bd = 150 * 150, dd;
      for (i = 0; i < vehicles.length; i++) {
        o = vehicles[i];
        if (o.nation === v.nation) continue;
        var hostile = atWar(v.nation, o.nation);
        if (!hostile && o.tgtCity >= 0) {
          var oc = cities[o.tgtCity];
          if (oc && oc.owner === v.nation && (o.state === 'attack' || o.state === 'convert')) hostile = true;
        }
        if (!hostile) continue;
        dd = S.dist2(v.x, v.y, o.x, o.y);
        if (dd < bd) { bd = dd; best = o; }
      }
      if (best) { v.fireCd = 1.15; fireAt(v, best.x, best.y, undefined, best.id); }
    }
  }

  /* ---------- turrets & projectiles ---------- */
  function updateTurrets(ct, dt) {
    var tn = slotCount(ct, 'turret');
    if (tn === 0) return;
    ct.turCd = Math.max(0, ct.turCd - dt);
    var i, v, best = null, bd = 240 * 240, dd, hostile;
    for (i = 0; i < vehicles.length; i++) {
      v = vehicles[i];
      if (v.nation === ct.owner) continue;
      hostile = (ct.owner >= 0 && atWar(ct.owner, v.nation)) ||
                (v.tgtCity === ct.id && (v.state === 'attack' || v.state === 'convert'));
      if (!hostile) continue;
      dd = S.dist2(v.x, v.y, ct.x, ct.y);
      if (dd < bd) { bd = dd; best = v; }
    }
    if (best) {
      ct.turAim = S.angleLerp(ct.turAim, S.angleTo(ct.x, ct.y, best.x, best.y), 1 - Math.exp(-5 * dt));
      if (ct.turCd <= 0) {
        ct.turCd = 1.0 / tn;
        var a = S.angleTo(ct.x, ct.y, best.x, best.y) + S.rr(-0.05, 0.05);
        projectiles.push({
          x: ct.x + Math.cos(a) * ct.r * 0.6, y: ct.y + Math.sin(a) * ct.r * 0.6,
          vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, life: 1.1,
          dmg: 4, from: ct.owner, cityTgt: -1, vehTgt: best.id, color: natColor(ct.owner),
        });
        if (onScreen(ct.x, ct.y)) S.audio.sfx('laser');
      }
    }
  }

  function findVeh(id) {
    var i;
    for (i = 0; i < vehicles.length; i++) if (vehicles[i].id === id) return vehicles[i];
    return null;
  }

  function updateProjectiles(dt) {
    var i, p;
    for (i = projectiles.length - 1; i >= 0; i--) {
      p = projectiles[i];
      p.life -= dt;
      // gentle homing on vehicle targets
      if (p.vehTgt >= 0) {
        var tv = findVeh(p.vehTgt);
        if (tv) {
          var a = S.angleTo(p.x, p.y, tv.x, tv.y);
          var cur = Math.atan2(p.vy, p.vx);
          var na = S.angleLerp(cur, a, 1 - Math.exp(-4 * dt));
          var sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
          p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
          if (S.dist(p.x, p.y, tv.x, tv.y) < 16) { hitVehicle(tv, p); projectiles.splice(i, 1); continue; }
        }
      }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.cityTgt >= 0) {
        var ct = cities[p.cityTgt];
        if (ct && S.dist(p.x, p.y, ct.x, ct.y) < ct.r * 0.75) { hitCity(ct, p); projectiles.splice(i, 1); continue; }
      }
      if (p.life <= 0) { projectiles.splice(i, 1); }
    }
  }

  function hitCity(ct, p) {
    ct.hp -= p.dmg;
    ct.flash = 1; ct.underAtkT = 3;
    E.burst(p.x, p.y, '#ffb35c', 7, 90, 3);
    if (onScreen(p.x, p.y)) S.audio.sfx('explosion');
    if (ct.owner === 0) {
      if (p.from >= 1) rel[0][p.from] = rel[p.from][0] = Math.max(0, rel[0][p.from] - 0.4);
      if (E.time - attackToastT > 8) {
        attackToastT = E.time;
        E.toast(ct.name + ' is under attack!', '#ff9a9a');
        S.audio.sfx('horn');
      }
    } else if (p.from === 0 && ct.owner >= 1) {
      rel[0][ct.owner] = rel[ct.owner][0] = Math.max(0, rel[0][ct.owner] - 0.4);
    }
    if (ct.hp <= 0) capture(ct, p.from, 'military');
  }

  function hitVehicle(v, p) {
    v.hp -= p.dmg + 3;
    E.burst(v.x, v.y, '#ffb35c', 6, 80, 3);
    if (v.hp <= 0) {
      E.burst(v.x, v.y, '#ff8a4a', 20, 150, 5);
      E.particle({ x: v.x, y: v.y, vx: 0, vy: 0, life: 0.6, size: 30, color: '#ffd9a0', type: 'ring' });
      if (onScreen(v.x, v.y)) { S.audio.sfx('explosion'); E.shake(3); }
      var idx = vehicles.indexOf(v);
      if (idx >= 0) vehicles.splice(idx, 1);
      var si = sel.vehs.indexOf(v.id);
      if (si >= 0) sel.vehs.splice(si, 1);
      if (v.nation === 0) E.toast('A vehicle was destroyed!', '#ffcf7a');
    }
  }

  function onScreen(x, y) {
    var s = E.cam.toScreen(x, y);
    return s.x > -60 && s.x < E.W + 60 && s.y > -60 && s.y < E.H + 60;
  }

  /* ---------- AI nations ---------- */
  function aiThink(nat, dt) {
    nat.aiT -= dt;
    if (nat.aiT > 0) return;
    nat.aiT = S.rr(4.5, 7.5);
    var owned = nationCities(nat.id);
    if (owned.length === 0) return; // eliminated (their cities can be reclaimed)
    // build economy: occasionally add a building
    if (nat.money > 1400 && Math.random() < 0.5) {
      var ct = owned[S.ri(0, owned.length - 1)];
      var si;
      for (si = 0; si < ct.slots.length; si++) {
        if (!ct.slots[si]) {
          ct.slots[si] = Math.random() < 0.4 ? 'turret' : Math.random() < 0.5 ? 'factory' : 'house';
          ct.maxHp = cityMaxHp(ct);
          nat.money -= 400;
          break;
        }
      }
    }
    // field vehicles
    var myVehs = [], i;
    for (i = 0; i < vehicles.length; i++) if (vehicles[i].nation === nat.id) myVehs.push(vehicles[i]);
    var cap = 2 + owned.length;
    if (myVehs.length < cap) {
      var kind = Math.random() < 0.6 ?
        (nat.style === 'military' ? 'mil' : nat.style === 'religious' ? 'rel' : 'eco') :
        S.rpick(['mil', 'rel', 'eco']);
      if (nat.money >= VCOST[kind]) {
        nat.money -= VCOST[kind];
        var src = owned[S.ri(0, owned.length - 1)];
        var naval = src.coastal && Math.random() < 0.3;
        myVehs.push(spawnVehicle(nat.id, kind, naval, src));
      }
    }
    // pick a target for idle vehicles
    var neutrals = nationCities(-1);
    for (i = 0; i < myVehs.length; i++) {
      var v = myVehs[i];
      if (v.state !== 'idle') continue;
      var tgt = null, bd = 1e18, j, d;
      if (neutrals.length) {
        for (j = 0; j < neutrals.length; j++) {
          d = S.dist2(v.x, v.y, neutrals[j].x, neutrals[j].y);
          if (d < bd) { bd = d; tgt = neutrals[j]; }
        }
      } else {
        // no neutrals: pick the enemy we like least (declare war if needed)
        var foe = -1, worst = 101;
        for (j = 0; j < 4; j++) {
          if (j === nat.id) continue;
          if (nationCities(j).length === 0) continue;
          if (allied(nat.id, j)) continue;
          if (rel[nat.id][j] < worst) { worst = rel[nat.id][j]; foe = j; }
        }
        if (foe >= 0 && worst < 45) {
          if (!atWar(nat.id, foe)) {
            rel[nat.id][foe] = rel[foe][nat.id] = 15;
            if (foe === 0) { E.toast(nat.name + ' declares WAR on you!', '#ff9a9a'); S.audio.sfx('horn'); }
          }
          var foeCities = nationCities(foe);
          for (j = 0; j < foeCities.length; j++) {
            d = S.dist2(v.x, v.y, foeCities[j].x, foeCities[j].y);
            if (d < bd) { bd = d; tgt = foeCities[j]; }
          }
        }
      }
      if (tgt) {
        v.tgtCity = tgt.id;
        if (v.kind === 'mil') v.state = 'attack';
        else if (v.kind === 'rel') v.state = 'convert';
        else { v.state = 'trade'; v.phase = 0; var hc = nearestOwnCity(v); if (hc) v.home = hc.id; }
      } else {
        // claim a free geyser instead
        var gg = null, gbd = 1e18;
        for (j = 0; j < geysers.length; j++) {
          if (geysers[j].owner !== -1) continue;
          d = S.dist2(v.x, v.y, geysers[j].x, geysers[j].y);
          if (d < gbd) { gbd = d; gg = geysers[j]; }
        }
        if (gg) { v.state = 'claim'; v.tgtGey = gg.id; }
      }
    }
  }

  function updateRelations(dt) {
    relTickT -= dt;
    if (relTickT > 0) return;
    relTickT = 8;
    var i, j;
    for (i = 1; i <= 3; i++) {
      for (j = i + 1; j <= 3; j++) {
        rel[i][j] = rel[j][i] = S.clamp(rel[i][j] + S.rr(-4, 4), 5, 95);
      }
      // AI eyes the player: wary of a big empire, warms to a small one
      var drift = playerCityCount() >= 6 ? -1.2 : 0.6;
      if (!atWar(0, i)) rel[0][i] = rel[i][0] = S.clamp(rel[0][i] + drift, 5, 95);
    }
  }

  /* ---------- unification superweapon & endgame ---------- */
  function startUnification() {
    superUsed = true;
    cine.on = true; cine.t = 0; cine.idx = 0; cine.method = domTrait();
    cine.list = [];
    var i;
    for (i = 0; i < cities.length; i++) if (cities[i].owner !== 0) cine.list.push(cities[i].id);
    sel.vehs = []; sel.city = -1; sel.gey = -1;
    S.audio.sfx('warp');
    var label = cine.method === 'military' ? 'THE GRAND ARMADA' : cine.method === 'religious' ? 'THE GREAT ANTHEM' : 'THE WORLD MARKET';
    E.toast(label + ' sweeps the planet!', '#ffe98a');
  }

  function updateCine(dt) {
    cine.t += dt;
    cine.bar = Math.min(1, cine.bar + dt * 2);
    if (cine.idx < cine.list.length) {
      var ct = cities[cine.list[cine.idx]];
      E.cam.follow(ct.x, ct.y);
      E.cam.tzoom = 1.1;
      if (cine.t > 1.0) {
        cine.t = 0;
        var capCity = cities[0]; // wave origin: the old capital
        var a = S.angleTo(capCity.x, capCity.y, ct.x, ct.y);
        var k;
        for (k = 0; k < 10; k++) {
          E.particle({
            x: capCity.x + Math.cos(a) * k * 40, y: capCity.y + Math.sin(a) * k * 40,
            vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: 0.7, size: 14,
            color: natColor(0), type: 'ring',
          });
        }
        capture(ct, 0, cine.method);
        E.shake(6);
        S.audio.sfx(cine.method === 'military' ? 'explosion' : cine.method === 'religious' ? 'sing' : 'coin');
        cine.idx++;
      }
    } else if (cine.t > 1.2) {
      // cities captured by AI mid-cinematic aren't in the snapshot; sweep again
      var j;
      for (j = 0; j < cities.length; j++) {
        if (cities[j].owner !== 0 && cine.list.indexOf(j) < 0) cine.list.push(j);
      }
      if (cine.idx < cine.list.length) cine.t = 0;
      else cine.on = false;
    }
  }

  function updateEndgame(dt) {
    // victory
    if (!ended && playerCityCount() === cities.length && cities.length > 0) {
      ended = true; winT = 0;
      E.toast('THE PLANET IS UNITED UNDER ' + natName(0).toUpperCase() + '!', '#9ff09f');
      S.audio.sfx('levelup');
    }
    if (ended) {
      winT += dt;
      fwT -= dt;
      if (fwT <= 0) {
        fwT = 0.18;
        var fx = E.cam.x + S.rr(-E.W / 2, E.W / 2) / E.cam.zoom;
        var fy = E.cam.y + S.rr(-E.H / 2, E.H / 2) / E.cam.zoom;
        E.burst(fx, fy, S.hsl(S.rr(0, 360), 90, 65), 18, 160, 5);
        E.particle({ x: fx, y: fy, vx: 0, vy: 0, life: 0.8, size: 26, color: '#fff', type: 'ring' });
        if (Math.random() < 0.4) S.audio.sfx('coin');
      }
      if (winT > 3 && !completed) {
        completed = true;
        S.game.completeStage('civ', { trait: domTrait() });
      }
      return;
    }
    // defeat is never final: exiled loyalists rally a new city
    if (playerCityCount() === 0) {
      if (!exile.on) {
        exile.on = true; exile.t = 0;
        nations[0].money = Math.floor(nations[0].money * 0.7);
        E.toast('Your last city fell! Loyalists regroup in exile...', '#ff9a9a');
        S.audio.sfx('death');
      }
      exile.t += dt;
      if (exile.t > 3) {
        exile.on = false;
        var pick = null, bd = 1e18, i, d;
        for (i = 0; i < cities.length; i++) {
          if (cities[i].owner === -1) {
            d = S.dist2(cities[i].x, cities[i].y, cities[0].x, cities[0].y);
            if (d < bd) { bd = d; pick = cities[i]; }
          }
        }
        if (!pick) {
          for (i = 0; i < cities.length; i++) {
            if (cities[i].owner !== 0 && (!pick || cities[i].hp < pick.hp)) pick = cities[i];
          }
        }
        if (pick) {
          capture(pick, 0, null);
          E.toast(pick.name + ' rallies to your cause! Rebuild.', '#9ff09f');
          E.cam.follow(pick.x, pick.y);
        }
      }
    } else exile.on = false;
  }

  /* ---------- camera ---------- */
  function updateCamera(dt) {
    var pan = 420 / E.cam.zoom * dt;
    if (E.key('KeyW') || E.key('ArrowUp')) E.cam.ty -= pan;
    if (E.key('KeyS') || E.key('ArrowDown')) E.cam.ty += pan;
    if (E.key('KeyA') || E.key('ArrowLeft')) E.cam.tx -= pan;
    if (E.key('KeyD') || E.key('ArrowRight')) E.cam.tx += pan;
    E.cam.tx = S.clamp(E.cam.tx, -100, MAPW + 100);
    E.cam.ty = S.clamp(E.cam.ty, -100, MAPH + 100);
    E.cam.update(dt);
  }

  /* ---------- stage: update ---------- */
  function update(dt) {
    var i;
    hintT += dt;
    // dev cheat: instant victory through the normal path
    if (E.keyPressed('KeyK') && !ended) {
      for (i = 0; i < cities.length; i++) if (cities[i].owner !== 0) capture(cities[i], 0, null);
    }
    if (E.keyPressed('Escape')) {
      sel.vehs = []; sel.city = -1; sel.gey = -1;
      helpOpen = false; dipOpen = false; menuOpen = false;
    }
    // money accrual
    for (i = 0; i < 4; i++) {
      nations[i].money += nationIncome(i) * dt;
      if (i > 0) nations[i].money += (2 + nationCities(i).length * 1.5) * dt; // AI stipend
    }
    // simulation
    for (i = 0; i < cities.length; i++) { updateCity(cities[i], dt); updateTurrets(cities[i], dt); }
    for (i = 0; i < geysers.length; i++) updateGeyser(geysers[i], dt);
    for (i = vehicles.length - 1; i >= 0; i--) updateVehicle(vehicles[i], dt);
    updateProjectiles(dt);
    for (i = 1; i <= 3; i++) aiThink(nations[i], dt);
    updateRelations(dt);
    // clouds drift
    for (i = 0; i < clouds.length; i++) {
      clouds[i].x += clouds[i].spd * dt;
      if (clouds[i].x > MAPW + 250) clouds[i].x = -250;
    }
    if (cine.on) updateCine(dt);
    else cine.bar = Math.max(0, cine.bar - dt * 2);
    updateEndgame(dt);
    updateCamera(dt);
    E.updateParticles(dt);
  }

  /* ---------- drawing: world ---------- */
  function drawTerritory(c) {
    var i, ct;
    for (i = 0; i < cities.length; i++) {
      ct = cities[i];
      if (ct.owner < 0) continue;
      c.fillStyle = S.withAlpha(natColor(ct.owner), 0.06);
      c.beginPath(); c.arc(ct.x, ct.y, TERR, 0, S.TAU); c.fill();
      c.save();
      c.strokeStyle = S.withAlpha(natColor(ct.owner), 0.28);
      c.lineWidth = 2;
      c.setLineDash([10, 8]);
      c.lineDashOffset = -E.time * 6;
      c.beginPath(); c.arc(ct.x, ct.y, TERR, 0, S.TAU); c.stroke();
      c.restore();
    }
  }

  function drawGeyser(c, g) {
    c.save();
    c.translate(g.x, g.y);
    // glow
    var gl = c.createRadialGradient(0, 0, 2, 0, 0, 34);
    gl.addColorStop(0, S.withAlpha(SPICE_COL, g.owner >= 0 ? 0.25 : 0.4));
    gl.addColorStop(1, 'rgba(232,166,63,0)');
    c.fillStyle = gl;
    c.beginPath(); c.arc(0, 0, 34, 0, S.TAU); c.fill();
    // vent
    c.fillStyle = g.sea ? '#1c4a6e' : '#5c4a30';
    c.beginPath(); c.ellipse(0, 3, 13, 7, 0, 0, S.TAU); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = S.shade(SPICE_COL, -0.15);
    c.beginPath(); c.ellipse(0, 2, 8, 4, 0, 0, S.TAU); c.fill();
    if (g.owner >= 0) {
      var t = Math.min(1, g.derrickT);
      var nc = natColor(g.owner);
      c.save();
      c.scale(1, t); // derrick rises as it is built
      // legs
      c.strokeStyle = S.shade(nc, -0.35); c.lineWidth = 3.5;
      c.beginPath(); c.moveTo(-10, 0); c.lineTo(0, -22); c.lineTo(10, 0); c.stroke();
      c.beginPath(); c.moveTo(-5, -11); c.lineTo(5, -11); c.stroke();
      // rocking beam
      c.save();
      c.translate(0, -22);
      c.rotate(Math.sin(E.time * 3.2 + g.id) * 0.3);
      c.strokeStyle = S.shade(nc, -0.1); c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-14, 0); c.lineTo(14, 0); c.stroke();
      c.fillStyle = nc;
      c.beginPath(); c.arc(-14, 0, 4.5, 0, S.TAU); c.fill();
      c.fillStyle = S.shade(nc, 0.3);
      c.beginPath(); c.arc(14, 2, 3, 0, S.TAU); c.fill();
      c.restore();
      // tank
      c.fillStyle = S.shade(nc, 0.15);
      S.engine.ui.rr(c, 12, -9, 10, 9, 3); c.fill();
      c.strokeStyle = S.shade(nc, -0.4); c.lineWidth = 1.5; c.stroke();
      c.restore();
    } else {
      // wisps of raw spice
      var k;
      for (k = 0; k < 3; k++) {
        var ph = E.time * 1.6 + k * 2.1 + g.id;
        var yy = -8 - ((ph * 14) % 26);
        c.fillStyle = S.withAlpha(SPICE_COL, 0.5 * (1 - (-yy - 8) / 26));
        c.beginPath(); c.arc(Math.sin(ph * 2) * 4, yy, 3.2 - (-yy - 8) * 0.06, 0, S.TAU); c.fill();
      }
    }
    c.restore();
  }

  function drawBuilding(c, type, nc, sel_) {
    // drawn with origin at the slot centre, ~20px tall
    c.save();
    if (type === 'house') {
      var hg = c.createLinearGradient(0, -16, 0, 2);
      hg.addColorStop(0, '#f2e6c4'); hg.addColorStop(1, '#d8c69a');
      c.fillStyle = hg;
      S.engine.ui.rr(c, -8, -12, 16, 14, 3); c.fill();
      c.strokeStyle = S.shade('#d8c69a', -0.45); c.lineWidth = 1.5; c.stroke();
      c.fillStyle = nc;
      c.beginPath(); c.moveTo(-10, -11); c.lineTo(0, -19); c.lineTo(10, -11); c.closePath(); c.fill();
      c.strokeStyle = S.shade(nc, -0.4); c.stroke();
      c.fillStyle = '#8ad4ff';
      c.fillRect(-4, -8, 4, 4); c.fillRect(2, -8, 4, 4);
    } else if (type === 'factory') {
      var fg = c.createLinearGradient(0, -14, 0, 2);
      fg.addColorStop(0, '#aab3bd'); fg.addColorStop(1, '#828b96');
      c.fillStyle = fg;
      S.engine.ui.rr(c, -10, -12, 20, 14, 2); c.fill();
      c.strokeStyle = '#4a525c'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#5a626c';
      c.fillRect(2, -20, 4, 9); c.fillRect(-7, -18, 4, 7);
      c.fillStyle = nc;
      c.fillRect(-10, -4, 20, 3);
      c.fillStyle = '#ffdf7a';
      c.fillRect(-6, -9, 3, 3); c.fillRect(0, -9, 3, 3);
    } else if (type === 'fun') {
      var dg = c.createLinearGradient(0, -18, 0, 2);
      dg.addColorStop(0, '#f0a0e0'); dg.addColorStop(1, '#c060b0');
      c.fillStyle = dg;
      c.beginPath(); c.arc(0, 0, 11, Math.PI, 0); c.closePath(); c.fill();
      c.strokeStyle = '#7c3760'; c.lineWidth = 1.5; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2;
      c.beginPath(); c.arc(0, 0, 7, Math.PI * 1.15, -Math.PI * 0.15); c.stroke();
      c.fillStyle = '#ffe98a';
      c.beginPath(); c.arc(0, -11 - Math.abs(Math.sin(E.time * 3)) * 3, 2.5, 0, S.TAU); c.fill();
    } else if (type === 'turret') {
      c.fillStyle = '#8f96a3';
      S.engine.ui.rr(c, -6, -14, 12, 16, 3); c.fill();
      c.strokeStyle = '#4a525c'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = nc;
      c.fillRect(-6, -14, 12, 3);
      c.fillStyle = '#5a626c';
      c.beginPath(); c.arc(0, -14, 5, 0, S.TAU); c.fill();
    }
    if (sel_) {
      c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1;
      c.beginPath(); c.arc(0, -6, 15, 0, S.TAU); c.stroke();
    }
    c.restore();
  }

  function drawHall(c, ct) {
    var nid = ct.owner, nc = natColor(nid);
    var dk = S.shade(nc, -0.4), lt = S.shade(nc, 0.3);
    c.save();
    c.strokeStyle = dk; c.lineWidth = 2;
    if (nid === 0) {
      // player: dome + spire
      var g0 = c.createLinearGradient(0, -26, 0, 0);
      g0.addColorStop(0, lt); g0.addColorStop(1, nc);
      c.fillStyle = g0;
      S.engine.ui.rr(c, -13, -12, 26, 14, 3); c.fill(); c.stroke();
      c.beginPath(); c.arc(0, -12, 11, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(0, -23); c.lineTo(0, -32); c.stroke();
    } else if (nid === 1) {
      // ziggurat
      var s1;
      for (s1 = 0; s1 < 3; s1++) {
        c.fillStyle = S.shade(nc, 0.1 + s1 * 0.12);
        S.engine.ui.rr(c, -14 + s1 * 4, -6 - s1 * 8, 28 - s1 * 8, 9, 2); c.fill(); c.stroke();
      }
    } else if (nid === 2) {
      // twin towers + skybridge
      c.fillStyle = nc;
      S.engine.ui.rr(c, -14, -24, 9, 26, 3); c.fill(); c.stroke();
      S.engine.ui.rr(c, 5, -24, 9, 26, 3); c.fill(); c.stroke();
      c.fillStyle = lt;
      c.fillRect(-6, -18, 12, 4); c.strokeRect(-6, -18, 12, 4);
    } else if (nid === 3) {
      // tiered pavilion
      c.fillStyle = nc;
      S.engine.ui.rr(c, -11, -10, 22, 12, 2); c.fill(); c.stroke();
      c.fillStyle = lt;
      c.beginPath(); c.moveTo(-15, -10); c.lineTo(0, -18); c.lineTo(15, -10); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-9, -18); c.lineTo(0, -26); c.lineTo(9, -18); c.closePath(); c.fill(); c.stroke();
    } else {
      // free city: plain hut
      c.fillStyle = '#b9b2a2';
      S.engine.ui.rr(c, -10, -10, 20, 12, 3); c.fill();
      c.strokeStyle = '#5c574c'; c.stroke();
      c.fillStyle = '#8a8578';
      c.beginPath(); c.moveTo(-12, -9); c.lineTo(0, -16); c.lineTo(12, -9); c.closePath(); c.fill(); c.stroke();
    }
    // lit windows
    c.fillStyle = '#ffe9a0';
    c.fillRect(-4, -8, 3, 3); c.fillRect(2, -8, 3, 3);
    // waving flag for owned cities
    if (nid >= 0) {
      var fx0 = nid === 2 ? -9.5 : 0, fy0 = nid === 0 ? -32 : -26;
      c.strokeStyle = dk; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(fx0, fy0); c.lineTo(fx0, fy0 - 9); c.stroke();
      c.fillStyle = nc;
      var wv = Math.sin(E.time * 5 + ct.id) * 1.5;
      c.beginPath();
      c.moveTo(fx0, fy0 - 9);
      c.quadraticCurveTo(fx0 + 5, fy0 - 10 + wv, fx0 + 9, fy0 - 8 + wv);
      c.lineTo(fx0, fy0 - 5);
      c.closePath(); c.fill();
    }
    c.restore();
  }

  function drawCity(c, ct) {
    var nc = natColor(ct.owner);
    var isSel = sel.city === ct.id;
    c.save();
    c.translate(ct.x, ct.y);
    // plaza
    var pg = c.createRadialGradient(0, 0, 4, 0, 0, ct.r * 1.12);
    pg.addColorStop(0, S.mixHex('#ddd2b4', nc, 0.12));
    pg.addColorStop(1, S.mixHex('#b9ad8d', nc, 0.12));
    c.fillStyle = pg;
    c.beginPath(); c.arc(0, 0, ct.r * 1.12, 0, S.TAU); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 2; c.stroke();
    // ring road
    c.strokeStyle = 'rgba(90,80,60,0.3)'; c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, ct.r * 0.82, 0, S.TAU); c.stroke();
    // wall
    c.strokeStyle = S.shade(nc, -0.3); c.lineWidth = 6;
    c.beginPath(); c.arc(0, 0, ct.r, 0, S.TAU); c.stroke();
    c.strokeStyle = S.shade(nc, 0.12); c.lineWidth = 2.5;
    c.beginPath(); c.arc(0, 0, ct.r, 0, S.TAU); c.stroke();
    // wall studs
    var i, a;
    c.fillStyle = S.shade(nc, -0.15);
    for (i = 0; i < 8; i++) {
      a = i / 8 * S.TAU + Math.PI / 8;
      c.beginPath(); c.arc(Math.cos(a) * ct.r, Math.sin(a) * ct.r, 4, 0, S.TAU); c.fill();
    }
    // gate (bottom)
    c.fillStyle = S.shade(nc, -0.45);
    S.engine.ui.rr(c, -7, ct.r - 6, 14, 10, 3); c.fill();
    c.fillStyle = '#3a3630';
    c.beginPath(); c.arc(0, ct.r + 2, 5, Math.PI, 0); c.closePath(); c.fill();
    // building slots
    for (i = 0; i < ct.slots.length; i++) {
      var sp = slotPos(ct, i);
      c.save();
      c.translate(sp.x - ct.x, sp.y - ct.y);
      if (ct.slots[i]) {
        if (ct.slots[i] === 'turret') {
          drawBuilding(c, 'turret', nc, false);
          // rotating barrel
          c.save();
          c.translate(0, -14); c.rotate(ct.turAim);
          c.strokeStyle = '#3a424c'; c.lineWidth = 3; c.lineCap = 'round';
          c.beginPath(); c.moveTo(0, 0); c.lineTo(10, 0); c.stroke();
          c.restore();
        } else drawBuilding(c, ct.slots[i], nc, false);
      } else if (isSel && ct.owner === 0) {
        c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1.5;
        c.setLineDash([4, 4]);
        c.beginPath(); c.arc(0, -4, 10, 0, S.TAU); c.stroke();
        c.setLineDash([]);
        c.fillStyle = 'rgba(255,255,255,0.6)';
        c.font = 'bold 12px Trebuchet MS'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('+', 0, -4);
      }
      c.restore();
    }
    // hall
    drawHall(c, ct);
    // citizens stroll about
    if (E.cam.zoom > 0.75) {
      var dna = ct.owner === -1 ? dnaBy[9] : dnaBy[ct.owner];
      if (dna) {
        for (i = 0; i < ct.citizens.length; i++) {
          var cz = ct.citizens[i];
          S.drawCreature(c, dna, {
            x: Math.cos(cz.a) * cz.r, y: Math.sin(cz.a) * cz.r + 6,
            scale: 0.2, facing: cz.fx, t: E.time + i * 3, walk: 0.6, phase: E.time * 5 + i,
            mood: ct.strike ? 'attack' : 'idle',
          });
        }
      }
    }
    // damage flash
    if (ct.flash > 0) {
      c.fillStyle = 'rgba(255,255,255,' + (ct.flash * 0.35) + ')';
      c.beginPath(); c.arc(0, 0, ct.r * 1.05, 0, S.TAU); c.fill();
    }
    // meters: hp / conversion / buyout
    if (ct.hp < ct.maxHp - 1 || isSel) {
      var bw = ct.r * 1.5, frac = S.clamp(ct.hp / ct.maxHp, 0, 1);
      c.fillStyle = 'rgba(0,0,0,0.5)';
      S.engine.ui.rr(c, -bw / 2, -ct.r - 20, bw, 7, 3.5); c.fill();
      c.fillStyle = frac > 0.5 ? '#6ee06e' : frac > 0.25 ? '#ffcf4d' : '#ff6a5a';
      if (frac > 0.02) { S.engine.ui.rr(c, -bw / 2 + 1, -ct.r - 19, (bw - 2) * frac, 5, 2.5); c.fill(); }
    }
    if (ct.conv > 0.02) {
      c.strokeStyle = S.withAlpha(natColor(ct.convBy), 0.9); c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.arc(0, 0, ct.r + 9, -Math.PI / 2, -Math.PI / 2 + ct.conv * S.TAU); c.stroke();
      c.lineCap = 'butt';
      c.fillStyle = natColor(ct.convBy);
      c.font = 'bold 13px Trebuchet MS'; c.textAlign = 'center';
      c.fillText('♫', 0, -ct.r - 26);
    }
    if (ct.buy > 0.02) {
      c.strokeStyle = 'rgba(255,207,77,0.95)'; c.lineWidth = 4; c.lineCap = 'round';
      c.beginPath(); c.arc(0, 0, ct.r + 15, -Math.PI / 2, -Math.PI / 2 + ct.buy * S.TAU); c.stroke();
      c.lineCap = 'butt';
      c.fillStyle = '#ffcf4d';
      c.font = 'bold 13px Trebuchet MS'; c.textAlign = 'center';
      c.fillText('$', ct.r + 15, -6);
    }
    // strike marker
    if (ct.strike) {
      c.fillStyle = '#ff6a5a';
      c.font = 'bold 18px Trebuchet MS'; c.textAlign = 'center';
      c.fillText('!', 0, -ct.r - 30 - Math.abs(Math.sin(E.time * 4)) * 5);
    }
    // selection ring
    if (isSel) {
      c.strokeStyle = 'rgba(255,255,255,' + (0.55 + Math.sin(E.time * 5) * 0.25) + ')';
      c.lineWidth = 2.5;
      c.beginPath(); c.arc(0, 0, ct.r * 1.18, 0, S.TAU); c.stroke();
    }
    // name
    c.font = 'bold 13px Trebuchet MS'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = 'rgba(0,0,0,0.45)';
    c.fillText(ct.name, 1, ct.r + 26);
    c.fillStyle = ct.owner === -1 ? '#e8e4d8' : S.shade(nc, 0.35);
    c.fillText(ct.name, 0, ct.r + 25);
    c.restore();
  }

  /* ---------- drawing: vehicles ---------- */
  function drawVehicle(c, v) {
    var nc = natColor(v.nation);
    var dk = S.shade(nc, -0.45), lt = S.shade(nc, 0.3);
    var water = !isLand(v.x, v.y);
    var isSel = sel.vehs.indexOf(v.id) >= 0;
    c.save();
    c.translate(v.x, v.y);
    // shadow
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath(); c.ellipse(0, 4, 16, 6, 0, 0, S.TAU); c.fill();
    if (isSel) {
      c.strokeStyle = 'rgba(255,255,255,' + (0.6 + Math.sin(E.time * 6) * 0.3) + ')';
      c.lineWidth = 2;
      c.beginPath(); c.arc(0, 2, 20, 0, S.TAU); c.stroke();
    }
    c.translate(0, water ? Math.sin(v.bob) * 2 : 0);
    c.rotate(v.a);
    var g = c.createLinearGradient(0, -10, 0, 10);
    g.addColorStop(0, lt); g.addColorStop(1, S.shade(nc, -0.12));
    if (v.naval) {
      // hull
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(18, 0);
      c.quadraticCurveTo(12, -8, -4, -8);
      c.quadraticCurveTo(-14, -8, -14, 0);
      c.quadraticCurveTo(-14, 8, -4, 8);
      c.quadraticCurveTo(12, 8, 18, 0);
      c.closePath(); c.fill();
      c.strokeStyle = dk; c.lineWidth = 2; c.stroke();
      // deck
      c.fillStyle = S.shade('#e8e0c8', -0.05);
      c.beginPath(); c.ellipse(-1, 0, 10, 5, 0, 0, S.TAU); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; c.stroke();
      if (v.kind === 'mil') {
        c.save(); c.rotate(v.aimA - v.a);
        c.fillStyle = dk;
        c.beginPath(); c.arc(0, 0, 4.5, 0, S.TAU); c.fill();
        c.strokeStyle = dk; c.lineWidth = 3; c.lineCap = 'round';
        c.beginPath(); c.moveTo(0, 0); c.lineTo(12, 0); c.stroke();
        c.restore();
      } else if (v.kind === 'rel') {
        c.fillStyle = '#d9f0ff';
        c.beginPath(); c.arc(0, 0, 5, 0, S.TAU); c.fill();
        c.strokeStyle = dk; c.lineWidth = 1.5; c.stroke();
        var pu = 0.5 + Math.sin(E.time * 5) * 0.5;
        c.strokeStyle = 'rgba(217,240,255,' + (0.5 * pu) + ')';
        c.beginPath(); c.arc(0, 0, 8 + pu * 4, 0, S.TAU); c.stroke();
      } else {
        c.fillStyle = '#b98d4f';
        S.engine.ui.rr(c, -9, -4, 12, 8, 2); c.fill();
        c.strokeStyle = '#6e5228'; c.lineWidth = 1.5; c.stroke();
        c.fillStyle = '#ffe066';
        c.beginPath(); c.arc(9, 0, 3.5, 0, S.TAU); c.fill();
      }
    } else if (v.kind === 'mil') {
      // treads
      c.fillStyle = '#3c4048';
      S.engine.ui.rr(c, -13, -10, 26, 6, 3); c.fill();
      S.engine.ui.rr(c, -13, 4, 26, 6, 3); c.fill();
      // hull
      c.fillStyle = g;
      S.engine.ui.rr(c, -12, -7, 24, 14, 5); c.fill();
      c.strokeStyle = dk; c.lineWidth = 2; c.stroke();
      // turret
      c.save();
      c.rotate(v.aimA - v.a);
      c.fillStyle = lt;
      c.beginPath(); c.arc(0, 0, 6, 0, S.TAU); c.fill();
      c.strokeStyle = dk; c.lineWidth = 1.6; c.stroke();
      c.strokeStyle = dk; c.lineWidth = 3.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(14, 0); c.stroke();
      c.restore();
    } else if (v.kind === 'rel') {
      // rounded van
      c.fillStyle = g;
      S.engine.ui.rr(c, -13, -8, 26, 16, 7); c.fill();
      c.strokeStyle = dk; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#bfe8ff';
      S.engine.ui.rr(c, 5, -5, 6, 10, 2); c.fill();
      // roof emitter dish
      var pu2 = 0.5 + Math.sin(E.time * 5 + v.id) * 0.5;
      c.fillStyle = '#e8f6ff';
      c.beginPath(); c.arc(-3, 0, 4.5, 0, S.TAU); c.fill();
      c.strokeStyle = dk; c.lineWidth = 1.4; c.stroke();
      if (v.state === 'convert') {
        c.strokeStyle = 'rgba(220,245,255,' + (0.6 * pu2) + ')';
        c.lineWidth = 1.5;
        c.beginPath(); c.arc(-3, 0, 8 + pu2 * 5, 0, S.TAU); c.stroke();
      }
    } else {
      // trade truck: cab + container
      c.fillStyle = g;
      S.engine.ui.rr(c, 4, -7, 10, 14, 3); c.fill();
      c.strokeStyle = dk; c.lineWidth = 2; c.stroke();
      c.fillStyle = '#c9a05c';
      S.engine.ui.rr(c, -14, -7, 16, 14, 3); c.fill();
      c.strokeStyle = '#6e5228'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-10, -7); c.lineTo(-10, 7); c.moveTo(-5, -7); c.lineTo(-5, 7); c.stroke();
      c.fillStyle = '#ffe066';
      c.beginPath(); c.arc(-6, 0, 3, 0, S.TAU); c.fill();
      c.fillStyle = '#8ad4ff';
      S.engine.ui.rr(c, 9, -4, 4, 8, 1); c.fill();
    }
    c.restore();
    // hp pip
    if (v.hp < v.maxHp - 1) {
      c.save();
      c.translate(v.x, v.y);
      var frac = S.clamp(v.hp / v.maxHp, 0, 1);
      c.fillStyle = 'rgba(0,0,0,0.5)';
      S.engine.ui.rr(c, -12, -22, 24, 4, 2); c.fill();
      c.fillStyle = frac > 0.4 ? '#6ee06e' : '#ff6a5a';
      if (frac > 0.03) { S.engine.ui.rr(c, -11, -21, 22 * frac, 2, 1); c.fill(); }
      c.restore();
    }
  }

  function drawClouds(c) {
    var i, cl;
    for (i = 0; i < clouds.length; i++) {
      cl = clouds[i];
      c.save();
      c.translate(cl.x, cl.y);
      // ground shadow
      c.fillStyle = 'rgba(10,25,40,' + (cl.a * 0.5) + ')';
      c.beginPath(); c.ellipse(24, 36, cl.w * 0.5, cl.h * 0.45, 0, 0, S.TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,' + cl.a + ')';
      c.beginPath();
      c.ellipse(0, 0, cl.w * 0.5, cl.h * 0.5, 0, 0, S.TAU);
      c.ellipse(-cl.w * 0.3, cl.h * 0.15, cl.w * 0.3, cl.h * 0.36, 0, 0, S.TAU);
      c.ellipse(cl.w * 0.32, cl.h * 0.12, cl.w * 0.32, cl.h * 0.4, 0, 0, S.TAU);
      c.fill();
      c.restore();
    }
  }

  /* ---------- input (called at the END of draw so uiHot is valid) ---------- */
  function worldClick(w, shift) {
    var i, d;
    // own vehicle?
    var pick = null, bd = 24 * 24;
    for (i = 0; i < vehicles.length; i++) {
      if (vehicles[i].nation !== 0) continue;
      d = S.dist2(w.x, w.y, vehicles[i].x, vehicles[i].y);
      if (d < bd) { bd = d; pick = vehicles[i]; }
    }
    if (pick) {
      if (!shift) sel.vehs = [];
      if (sel.vehs.indexOf(pick.id) < 0) sel.vehs.push(pick.id);
      sel.city = -1; sel.gey = -1;
      S.audio.sfx('click');
      return;
    }
    // city?
    for (i = 0; i < cities.length; i++) {
      if (S.dist(w.x, w.y, cities[i].x, cities[i].y) < cities[i].r + 12) {
        sel.city = cities[i].id; sel.vehs = []; sel.gey = -1;
        S.audio.sfx('click');
        return;
      }
    }
    // geyser?
    for (i = 0; i < geysers.length; i++) {
      if (S.dist(w.x, w.y, geysers[i].x, geysers[i].y) < 30) {
        sel.gey = geysers[i].id; sel.city = -1; sel.vehs = [];
        S.audio.sfx('click');
        return;
      }
    }
    sel.vehs = []; sel.city = -1; sel.gey = -1;
  }

  function orderAt(w) {
    if (!sel.vehs.length) return;
    var i, j, v, tgtC = null, tgtG = null;
    for (i = 0; i < cities.length; i++) {
      if (S.dist(w.x, w.y, cities[i].x, cities[i].y) < cities[i].r + 16) { tgtC = cities[i]; break; }
    }
    if (!tgtC) {
      for (i = 0; i < geysers.length; i++) {
        if (S.dist(w.x, w.y, geysers[i].x, geysers[i].y) < 30) { tgtG = geysers[i]; break; }
      }
    }
    // breaking an alliance is loud and deliberate
    if (tgtC && tgtC.owner >= 1 && allied(0, tgtC.owner)) {
      rel[0][tgtC.owner] = rel[tgtC.owner][0] = 20;
      E.toast('Alliance with ' + natName(tgtC.owner) + ' BROKEN!', '#ff9a9a');
      S.audio.sfx('horn');
    }
    var n = 0;
    for (j = 0; j < sel.vehs.length; j++) {
      v = findVeh(sel.vehs[j]);
      if (!v) continue;
      if (tgtG) {
        v.state = 'claim'; v.tgtGey = tgtG.id; v.tgtCity = -1;
      } else if (tgtC && tgtC.owner !== 0) {
        v.tgtCity = tgtC.id; v.tgtGey = -1;
        if (v.kind === 'mil') v.state = 'attack';
        else if (v.kind === 'rel') { v.state = 'convert'; v.orbA = S.angleTo(tgtC.x, tgtC.y, v.x, v.y); }
        else {
          v.state = 'trade'; v.phase = 0; v.cargoT = 0;
          var hc = nearestOwnCity(v);
          if (hc) v.home = hc.id;
        }
      } else {
        v.state = 'move'; v.tgtCity = -1; v.tgtGey = -1;
        var a = n * 2.1, r = 14 * Math.sqrt(n);
        v.tx = w.x + Math.cos(a) * r; v.ty = w.y + Math.sin(a) * r;
      }
      n++;
    }
    E.particle({ x: w.x, y: w.y, vx: 0, vy: 0, life: 0.5, size: 18, color: tgtC ? '#ffcf4d' : '#aef0ae', type: 'ring' });
    S.audio.sfx(tgtC ? 'horn' : 'click');
  }

  function doInput() {
    if (cine.on || ended) { drag = null; return; }
    // wheel zoom toward cursor
    if (E.input.wheel !== 0) {
      E.cam.tzoom = S.clamp(E.cam.tzoom * Math.pow(1.18, -E.input.wheel), E.cam.minZoom, E.cam.maxZoom);
    }
    // left drag = pan, short click = select
    if (E.input.mclicked && !E.input.uiHot) {
      drag = { sx: E.input.mx, sy: E.input.my, cx: E.cam.x, cy: E.cam.y, moved: false };
    }
    if (drag && E.input.mdown) {
      var dx = E.input.mx - drag.sx, dy = E.input.my - drag.sy;
      if (Math.abs(dx) + Math.abs(dy) > 7) drag.moved = true;
      if (drag.moved) {
        E.cam.set(
          S.clamp(drag.cx - dx / E.cam.zoom, -100, MAPW + 100),
          S.clamp(drag.cy - dy / E.cam.zoom, -100, MAPH + 100)
        );
      }
    }
    if (E.input.mreleased && drag) {
      if (!drag.moved && !E.input.uiHot) {
        worldClick(E.cam.toWorld(E.input.mx, E.input.my), E.key('ShiftLeft') || E.key('ShiftRight'));
      }
      drag = null;
    }
    if (E.input.mrightClicked && !E.input.uiHot) {
      orderAt(E.cam.toWorld(E.input.mx, E.input.my));
    }
  }

  /* ---------- HUD panels ---------- */
  function drawTopBar(c) {
    var ui = E.ui;
    ui.panel(c, 10, 10, 320, 56, {});
    // coin icon
    c.save();
    c.translate(34, 38);
    var cg = c.createRadialGradient(-2, -2, 1, 0, 0, 12);
    cg.addColorStop(0, '#fff3b0'); cg.addColorStop(1, '#e0a62f');
    c.fillStyle = cg;
    c.beginPath(); c.arc(0, 0, 12, 0, S.TAU); c.fill();
    c.strokeStyle = '#8a5f14'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#8a5f14'; c.font = 'bold 13px Trebuchet MS';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('$', 0, 1);
    c.restore();
    ui.text(c, '$' + S.fmt(nations[0].money), 54, 33, { size: 19, bold: true, color: '#ffe98a' });
    ui.text(c, '+' + Math.round(nationIncome(0)) + '/s', 54, 52, { size: 13, color: '#b9d9a0' });
    ui.text(c, 'Cities ' + playerCityCount() + '/' + cities.length, 170, 33, { size: 16, bold: true, color: '#cde7ff' });
    var vn = 0, i;
    for (i = 0; i < vehicles.length; i++) if (vehicles[i].nation === 0) vn++;
    ui.text(c, 'Vehicles ' + vn, 170, 52, { size: 13, color: '#9fc4de' });
  }

  function drawMinimap(c) {
    var ui = E.ui;
    var mw = 180, mh = 120, mx = 10, my = E.H - mh - 26;
    ui.panel(c, mx - 6, my - 6, mw + 12, mh + 12, { r: 10 });
    c.save();
    ui.rr(c, mx, my, mw, mh, 6);
    c.clip();
    c.drawImage(miniCanvas, mx, my, mw, mh);
    var i, sx, sy;
    // vehicles
    for (i = 0; i < vehicles.length; i++) {
      sx = mx + vehicles[i].x / MAPW * mw; sy = my + vehicles[i].y / MAPH * mh;
      c.fillStyle = natColor(vehicles[i].nation);
      c.fillRect(sx - 1, sy - 1, 2, 2);
    }
    // cities
    for (i = 0; i < cities.length; i++) {
      sx = mx + cities[i].x / MAPW * mw; sy = my + cities[i].y / MAPH * mh;
      c.fillStyle = '#111';
      c.beginPath(); c.arc(sx, sy, 4, 0, S.TAU); c.fill();
      c.fillStyle = natColor(cities[i].owner);
      c.beginPath(); c.arc(sx, sy, 3, 0, S.TAU); c.fill();
      if (sel.city === cities[i].id) {
        c.strokeStyle = '#fff'; c.lineWidth = 1;
        c.beginPath(); c.arc(sx, sy, 5.5 + Math.sin(E.time * 5), 0, S.TAU); c.stroke();
      }
    }
    // camera rect
    var vw = E.W / E.cam.zoom / MAPW * mw, vh = E.H / E.cam.zoom / MAPH * mh;
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1;
    c.strokeRect(mx + E.cam.x / MAPW * mw - vw / 2, my + E.cam.y / MAPH * mh - vh / 2, vw, vh);
    c.restore();
    // click to jump
    if (ui.pointIn(E.input.mx, E.input.my, mx, my, mw, mh) && E.input.mclicked) {
      E.input.mclicked = false;
      E.cam.follow((E.input.mx - mx) / mw * MAPW, (E.input.my - my) / mh * MAPH);
      S.audio.sfx('click');
    }
  }

  function drawCityPanel(c) {
    var ct = cities[sel.city];
    if (!ct) return;
    var ui = E.ui;
    var w = 258, x = E.W - w - 10, y = 66;
    if (ct.owner !== 0) {
      // intel panel for foreign/free cities
      ui.panel(c, x, y, w, 148, {});
      ui.text(c, ct.name, x + 14, y + 26, { size: 18, bold: true, color: S.shade(natColor(ct.owner), 0.35) });
      ui.text(c, natName(ct.owner) + (ct.owner >= 1 ? ' — ' + relWord(rel[0][ct.owner]) : ''), x + 14, y + 46, { size: 13, color: '#9fc4de' });
      ui.bar(c, x + 14, y + 58, w - 28, 14, ct.hp / ct.maxHp, '#6ee06e', null, 'HP ' + Math.round(ct.hp) + '/' + ct.maxHp);
      ui.bar(c, x + 14, y + 78, w - 28, 12, ct.conv, '#d980d8', null, 'conversion');
      ui.bar(c, x + 14, y + 96, w - 28, 12, ct.buy, '#ffcf4d', null, 'buyout');
      ui.text(c, 'Right-click with vehicles selected', x + 14, y + 126, { size: 12, color: '#7fb2d9' });
      ui.text(c, 'to attack / convert / trade.', x + 14, y + 141, { size: 12, color: '#7fb2d9' });
      return;
    }
    var h = 396;
    ui.panel(c, x, y, w, h, {});
    ui.text(c, ct.name, x + 14, y + 26, { size: 18, bold: true, color: '#cde7ff' });
    ui.text(c, 'pop ' + Math.round(ct.pop) + '   income $' + Math.round(cityIncome(ct)) + '/s' + (ct.strike ? '  STRIKE!' : ''), x + 14, y + 45, { size: 13, color: ct.strike ? '#ff9a9a' : '#9fc4de' });
    ui.bar(c, x + 14, y + 54, w - 28, 13, ct.hp / ct.maxHp, '#6ee06e', null, 'HP');
    ui.bar(c, x + 14, y + 72, w - 28, 13, ct.happy / 100, ct.happy < 30 ? '#ff6a5a' : '#ffcf4d', null, 'happiness');
    ui.text(c, 'BUILD  (' + (6 - builtCount(ct)) + ' slots free)', x + 14, y + 108, { size: 12, bold: true, color: '#7fb2d9' });
    var bx = x + 12, by = y + 116, bw = (w - 32) / 2, bh = 34;
    var full = builtCount(ct) >= 6;
    var money = nations[0].money;
    var defs = [
      ['house', 'House $' + BCOST.house, '#5f9e49'],
      ['factory', 'Factory $' + BCOST.factory, '#7d868f'],
      ['fun', 'Amuse $' + BCOST.fun, '#b060a8'],
      ['turret', 'Turret $' + BCOST.turret, '#7a6a52'],
    ];
    var i, d;
    for (i = 0; i < 4; i++) {
      d = defs[i];
      if (ui.button(c, bx + (i % 2) * (bw + 8), by + Math.floor(i / 2) * (bh + 8), bw, bh, d[1], { color: d[2], size: 13, disabled: full || money < BCOST[d[0]] })) {
        buyBuilding(ct, d[0]);
      }
    }
    ui.text(c, 'house +pop · factory +$$ -joy · amuse +joy · turret defends', x + 14, by + 92, { size: 10, color: '#7fb2d9' });
    ui.text(c, 'BUY VEHICLE', x + 14, by + 116, { size: 12, bold: true, color: '#7fb2d9' });
    var sea = navalMode && ct.coastal;
    var vdefs = [
      ['mil', (sea ? VNAMES_SEA.mil : VNAMES.mil) + '  $' + VCOST.mil, '#c05555'],
      ['rel', (sea ? VNAMES_SEA.rel : VNAMES.rel) + '  $' + VCOST.rel, '#9a6fc2'],
      ['eco', (sea ? VNAMES_SEA.eco : VNAMES.eco) + '  $' + VCOST.eco, '#c09a3f'],
    ];
    var vy = by + 124;
    for (i = 0; i < 3; i++) {
      d = vdefs[i];
      if (ui.button(c, bx, vy + i * 40, w - 96, 32, d[1], { color: d[2], size: 13, disabled: money < VCOST[d[0]] })) {
        nations[0].money -= VCOST[d[0]];
        var nv = spawnVehicle(0, d[0], sea, ct);
        sel.vehs = [nv.id];
        S.audio.sfx('build');
      }
    }
    if (ui.button(c, bx + w - 88, vy, 66, 32, ct.coastal ? (navalMode ? 'SEA' : 'LAND') : 'LAND', { color: navalMode && ct.coastal ? '#3f86ad' : '#4a5a68', size: 13, disabled: !ct.coastal, active: navalMode && ct.coastal })) {
      navalMode = !navalMode;
    }
    ui.text(c, ct.coastal ? 'land / sea toggle' : 'inland: land only', x + w - 14, vy + 52, { size: 10, align: 'right', color: '#7fb2d9' });
  }

  function buyBuilding(ct, type) {
    var i;
    for (i = 0; i < ct.slots.length; i++) {
      if (!ct.slots[i]) {
        ct.slots[i] = type;
        nations[0].money -= BCOST[type];
        ct.maxHp = cityMaxHp(ct);
        if (type === 'turret') ct.hp += 45;
        var sp = slotPos(ct, i);
        E.burst(sp.x, sp.y, '#fff0c0', 12, 100, 4);
        S.audio.sfx('build');
        return;
      }
    }
    S.audio.sfx('error');
  }

  function drawVehPanel(c) {
    if (!sel.vehs.length) return;
    var ui = E.ui;
    var w = 340, x = E.W / 2 - w / 2, y = E.H - 78;
    ui.panel(c, x, y, w, 64, {});
    if (sel.vehs.length === 1) {
      var v = findVeh(sel.vehs[0]);
      if (!v) return;
      var nm = v.naval ? VNAMES_SEA[v.kind] : VNAMES[v.kind];
      ui.text(c, nm, x + 14, y + 24, { size: 16, bold: true, color: '#cde7ff' });
      var stateTxt = { idle: 'awaiting orders', move: 'moving', attack: 'attacking', convert: 'preaching', trade: 'trading', claim: 'claiming geyser' };
      ui.text(c, stateTxt[v.state] || v.state, x + 14, y + 44, { size: 12, color: '#9fc4de' });
      ui.bar(c, x + 130, y + 14, 110, 13, v.hp / v.maxHp, '#6ee06e', null, 'HP');
      if (ui.button(c, x + 130, y + 34, 52, 22, 'Stop', { size: 12, color: '#4a5a68' })) { v.state = 'idle'; v.tgtCity = -1; }
      if (ui.button(c, x + 188, y + 34, 52, 22, 'Scrap', { size: 12, color: '#8a4a42' })) {
        nations[0].money += Math.round(VCOST[v.kind] * 0.4);
        E.burst(v.x, v.y, '#ffe066', 10, 90, 3);
        vehicles.splice(vehicles.indexOf(v), 1);
        sel.vehs = [];
        S.audio.sfx('coin');
      }
    } else {
      ui.text(c, sel.vehs.length + ' vehicles selected', x + 14, y + 28, { size: 16, bold: true, color: '#cde7ff' });
      if (ui.button(c, x + 14, y + 36, 70, 22, 'Stop all', { size: 12, color: '#4a5a68' })) {
        var j, v2;
        for (j = 0; j < sel.vehs.length; j++) { v2 = findVeh(sel.vehs[j]); if (v2) { v2.state = 'idle'; v2.tgtCity = -1; } }
      }
    }
    ui.text(c, 'right-click: move / attack / convert / trade / claim', x + w - 14, y + 44, { size: 11, align: 'right', color: '#7fb2d9' });
  }

  function relWord(r) {
    return r >= 75 ? 'ALLIED' : r >= 55 ? 'Friendly' : r >= 28 ? 'Neutral' : 'AT WAR';
  }

  function drawDiplomacy(c) {
    var ui = E.ui;
    var w = 300, x = E.W - w - 10, y = 66;
    ui.panel(c, x, y, w, 208, {});
    ui.text(c, 'DIPLOMACY', x + 14, y + 24, { size: 15, bold: true, color: '#cde7ff' });
    var i, nat, ry;
    for (i = 1; i <= 3; i++) {
      nat = nations[i];
      ry = y + 38 + (i - 1) * 54;
      c.fillStyle = nat.color;
      c.beginPath(); c.arc(x + 22, ry + 14, 8, 0, S.TAU); c.fill();
      c.strokeStyle = S.shade(nat.color, -0.4); c.lineWidth = 2; c.stroke();
      ui.text(c, nat.name + '  (' + nationCities(i).length + ' cities, ' + nat.style + ')', x + 38, ry + 10, { size: 13, bold: true });
      var r = rel[0][i];
      ui.bar(c, x + 38, ry + 16, 150, 11, r / 100, r >= 75 ? '#6ee06e' : r < 28 ? '#ff6a5a' : '#ffcf4d', null, relWord(r));
      if (nationCities(i).length === 0) {
        ui.text(c, 'defeated', x + 210, ry + 25, { size: 12, color: '#7fb2d9' });
      } else if (ui.button(c, x + 200, ry + 12, 86, 22, 'Gift $300', { size: 12, color: '#3fa14f', disabled: nations[0].money < 300 })) {
        nations[0].money -= 300;
        rel[0][i] = rel[i][0] = S.clamp(rel[0][i] + 12, 0, 100);
        S.audio.sfx('friend');
        if (rel[0][i] >= 75) E.toast('Alliance formed with ' + nat.name + '!', '#9ff09f');
        else E.toast(nat.name + ' appreciates your gift.', '#cde7ff');
      }
    }
    ui.text(c, 'Allies never attack you. War below ' + 28 + '.', x + 14, y + 196, { size: 11, color: '#7fb2d9' });
  }

  function drawHelp(c) {
    var ui = E.ui;
    var w = 400, h = 336, x = E.W / 2 - w / 2, y = E.H / 2 - h / 2;
    ui.panel(c, x, y, w, h, {});
    ui.text(c, 'CIVILIZATION — CONTROLS', x + 20, y + 30, { size: 17, bold: true, color: '#aee4ff' });
    var lines = [
      'Drag / WASD / arrows — pan map',
      'Mouse wheel — zoom',
      'Left-click — select city or vehicle (Shift = multi)',
      'Right-click — order vehicles: move, attack (tank),',
      '    convert (van), trade route (truck), claim geyser',
      'Click your own city — build & buy vehicles',
      'Spice geysers in your territory auto-build derricks',
      'Capture ALL ' + cities.length + ' cities to unite the planet:',
      '    destroy, convert, or buy out each city',
      'Own 6+ cities to unlock UNIFICATION',
      'Esc — deselect / close panels',
    ];
    var i;
    for (i = 0; i < lines.length; i++) ui.text(c, lines[i], x + 20, y + 58 + i * 20, { size: 13, color: '#e8f4ff' });
    if (ui.button(c, x + w / 2 - 50, y + h - 40, 100, 28, 'Close', { size: 14 })) helpOpen = false;
  }

  function drawTopRight(c) {
    var ui = E.ui;
    // menu button
    if (ui.iconButton(c, E.W - 34, 34, 17, function (cc, r) {
      cc.strokeStyle = '#fff'; cc.lineWidth = 2.5; cc.lineCap = 'round';
      cc.beginPath();
      cc.moveTo(-r * 0.45, -r * 0.3); cc.lineTo(r * 0.45, -r * 0.3);
      cc.moveTo(-r * 0.45, 0); cc.lineTo(r * 0.45, 0);
      cc.moveTo(-r * 0.45, r * 0.3); cc.lineTo(r * 0.45, r * 0.3);
      cc.stroke();
    }, { active: menuOpen })) { menuOpen = !menuOpen; helpOpen = false; dipOpen = false; }
    // help button
    if (ui.iconButton(c, E.W - 76, 34, 17, function (cc) {
      cc.fillStyle = '#fff'; cc.font = 'bold 19px Trebuchet MS';
      cc.textAlign = 'center'; cc.textBaseline = 'middle';
      cc.fillText('?', 0, 1);
    }, { active: helpOpen })) { helpOpen = !helpOpen; menuOpen = false; dipOpen = false; }
    // diplomacy button
    if (ui.button(c, E.W - 218, 20, 124, 30, 'Diplomacy', { size: 14, color: '#6a5a9e', active: dipOpen })) {
      dipOpen = !dipOpen; helpOpen = false; menuOpen = false;
      if (dipOpen) sel.city = -1;
    }
    if (menuOpen) {
      ui.panel(c, E.W - 190, 60, 180, 96, {});
      if (ui.button(c, E.W - 176, 72, 152, 30, 'Resume', { size: 14 })) menuOpen = false;
      if (ui.button(c, E.W - 176, 110, 152, 30, 'Back to Menu', { size: 14, color: '#8a4a42' })) {
        E.goto('menu', {});
      }
    }
  }

  function drawSuperweapon(c) {
    if (superUsed || playerCityCount() < 6 || ended) return;
    var ui = E.ui;
    var dom = domTrait();
    var label = dom === 'military' ? 'UNIFICATION: Grand Armada' : dom === 'religious' ? 'UNIFICATION: Great Anthem' : 'UNIFICATION: World Market';
    var cost = 3000;
    var w = 300, x = E.W / 2 - w / 2;
    var pulse = 0.5 + Math.sin(E.time * 3) * 0.5;
    c.save();
    c.shadowColor = 'rgba(255,230,120,' + (0.5 + pulse * 0.5) + ')';
    c.shadowBlur = 16;
    if (ui.button(c, x, 14, w, 38, label + '  $' + S.fmt(cost), { size: 14, color: '#b08a2a', disabled: nations[0].money < cost })) {
      nations[0].money -= cost;
      startUnification();
    }
    c.restore();
  }

  function drawGeyserPanel(c) {
    var g = geysers[sel.gey];
    if (!g) return;
    var ui = E.ui;
    var w = 240, x = E.W - w - 10, y = 66;
    ui.panel(c, x, y, w, 92, {});
    ui.text(c, 'Spice Geyser', x + 14, y + 26, { size: 16, bold: true, color: '#ffcf7a' });
    if (g.owner >= 0) {
      ui.text(c, natName(g.owner) + ' derrick: +$' + DERRICK_INCOME + '/s', x + 14, y + 48, { size: 13, color: S.shade(natColor(g.owner), 0.3) });
    } else {
      ui.text(c, 'Unclaimed! Drive any vehicle here', x + 14, y + 48, { size: 13, color: '#cde7ff' });
      ui.text(c, '(right-click) or expand territory.', x + 14, y + 66, { size: 13, color: '#cde7ff' });
    }
  }

  /* ---------- stage: draw ---------- */
  function draw(c) {
    var W = E.W, H = E.H, i;
    // deep-ocean backdrop beyond the map edge
    var bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#173f5f'); bg.addColorStop(1, '#0f2c46');
    c.fillStyle = bg;
    c.fillRect(0, 0, W, H);

    c.save();
    E.cam.apply(c);
    // terrain
    c.drawImage(terCanvas, 0, 0, MAPW, MAPH);
    // water glints
    for (i = 0; i < glints.length; i++) {
      var gl = glints[i];
      var tw = 0.5 + Math.sin(E.time * 1.4 + gl.p) * 0.5;
      c.fillStyle = 'rgba(255,255,255,' + (0.25 * tw) + ')';
      c.fillRect(gl.x - 4, gl.y, 8, 1.6);
    }
    drawTerritory(c);
    // trade route hint for selected trucks
    for (i = 0; i < sel.vehs.length; i++) {
      var sv = findVeh(sel.vehs[i]);
      if (sv && sv.state === 'trade' && sv.tgtCity >= 0 && cities[sv.home]) {
        var tc = cities[sv.tgtCity], hc2 = cities[sv.home];
        c.save();
        c.strokeStyle = 'rgba(255,224,102,0.5)'; c.lineWidth = 2;
        c.setLineDash([8, 8]); c.lineDashOffset = -E.time * 20;
        c.beginPath(); c.moveTo(hc2.x, hc2.y); c.lineTo(tc.x, tc.y); c.stroke();
        c.restore();
      }
    }
    for (i = 0; i < geysers.length; i++) drawGeyser(c, geysers[i]);
    for (i = 0; i < cities.length; i++) drawCity(c, cities[i]);
    for (i = 0; i < vehicles.length; i++) drawVehicle(c, vehicles[i]);
    // projectiles
    for (i = 0; i < projectiles.length; i++) {
      var p = projectiles[i];
      c.save();
      c.translate(p.x, p.y);
      c.rotate(Math.atan2(p.vy, p.vx));
      c.fillStyle = '#fff0b0';
      c.beginPath(); c.ellipse(0, 0, 6, 2.2, 0, 0, S.TAU); c.fill();
      c.fillStyle = p.color;
      c.beginPath(); c.ellipse(-3, 0, 4, 1.6, 0, 0, S.TAU); c.fill();
      c.restore();
    }
    E.drawParticles(c);
    drawClouds(c);
    c.restore();

    // ---- HUD (screen space) ----
    drawTopBar(c);
    drawSuperweapon(c);
    drawTopRight(c);
    if (dipOpen) drawDiplomacy(c);
    else if (sel.city >= 0) drawCityPanel(c);
    else if (sel.gey >= 0) drawGeyserPanel(c);
    drawVehPanel(c);
    drawMinimap(c);
    if (helpOpen) drawHelp(c);

    // early-game hint
    if (hintT < 12 && !ended && !cine.on) {
      var ha = S.clamp(hintT - 1, 0, 1) * S.clamp((12 - hintT) / 2, 0, 1);
      c.save();
      c.globalAlpha = ha;
      E.ui.text(c, 'Click your capital to build & buy vehicles. Right-click to give orders.', W / 2, H - 106, { size: 15, align: 'center', color: '#ffe98a' });
      c.restore();
    }

    // unification letterbox
    if (cine.bar > 0.01) {
      var bh2 = 56 * S.easeOut(cine.bar);
      c.fillStyle = 'rgba(2,5,10,0.85)';
      c.fillRect(0, 0, W, bh2);
      c.fillRect(0, H - bh2, W, bh2);
      if (cine.on) {
        E.ui.text(c, 'U N I F I C A T I O N', W / 2, bh2 - 18, { size: 22, bold: true, align: 'center', color: '#ffe98a' });
      }
    }
    // victory banner
    if (ended) {
      c.save();
      c.globalAlpha = S.clamp(winT, 0, 1);
      E.ui.text(c, 'PLANET UNITED!', W / 2, H * 0.4, { size: Math.min(56, W * 0.08), bold: true, align: 'center', color: '#ffe98a' });
      E.ui.text(c, 'The age of ' + domTrait() + ' triumph. To the stars!', W / 2, H * 0.4 + 40, { size: 18, align: 'center', color: '#e8f4ff' });
      c.restore();
    }

    // world input LAST so this frame's uiHot gates it
    doInput();
  }

  /* ---------- stage object ---------- */
  var stage = {
    enter: function (params) {
      seed = (S.game.state && S.game.state.seed) || 1234567;
      rng = new S.RNG((seed ^ 0x51ab3d) >>> 0);
      seedOx = rng.range(0, 400); seedOy = rng.range(0, 400);
      playerDna = (S.game.state && S.game.state.dna) || S.starterCreature('omni');
      milBonus = S.game.traits().civAttackBonus * 4;
      vehicles = []; projectiles = [];
      sel = { vehs: [], city: -1, gey: -1 };
      caps = { military: 0, religious: 0, economic: 0 };
      superUsed = false; ended = false; completed = false; winT = 0;
      cine = { on: false, t: 0, idx: 0, list: [], method: 'military', bar: 0 };
      exile = { on: false, t: 0 };
      helpOpen = false; dipOpen = false; menuOpen = false; navalMode = false;
      drag = null; attackToastT = -99; relTickT = 3; fwT = 0; hintT = 0; vuid = 1;
      buildTerrain();
      placeCities();
      placeGeysers();
      makeNations();
      makeClouds();
      // a starter tank so orders can be learned immediately
      spawnVehicle(0, 'mil', false, cities[0]);
      E.cam.minZoom = 0.35; E.cam.maxZoom = 2.4;
      E.cam.set(cities[0].x, cities[0].y, 0.85);
      S.audio.music('civ');
      E.toast('Unite the planet: capture all ' + cities.length + ' cities!', '#aee4ff');
    },
    exit: function () {
      vehicles = []; projectiles = []; cities = []; geysers = [];
      terCanvas = null; miniCanvas = null;
    },
    update: update,
    draw: draw,
  };

  return stage;
})();
