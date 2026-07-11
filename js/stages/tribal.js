/* Sporelike — stages/tribal.js
 * TRIBAL STAGE — top-down-ish 2.5D RTS-lite on a single village map.
 * Command your tribe: gather food, craft tools, then befriend (gifts, music)
 * or destroy the 5 rival tribes around the valley. All art procedural vector. */
'use strict';
window.S = window.S || {};

S.tribalStage = (function () {
  var E = null; // engine alias, set in enter()

  /* ---------- constants ---------- */
  var WORLD_W = 2400, WORLD_H = 1600;
  var HUT = { x: 1180, y: 820 };            // player village center
  var LAKE = { x: 2120, y: 400, r: 270 };
  var POND = { x: 620, y: 1240, r: 130 };
  var DAY_LEN = 140;                        // seconds per full day/night cycle
  var CARRY_CAP = 10;
  var MEMBER_COST_BASE = 25;
  var MAX_MEMBERS = 10;
  var ALLY_REL = 60;

  var TOOLS = {
    spear:  { name: 'Spear',  cost: 10, kind: 'weapon', dmg: 7,  hutDmg: 4,  color: '#c9a06a', desc: 'Hunting & combat. +Damage' },
    axe:    { name: 'Axe',    cost: 10, kind: 'weapon', dmg: 9,  hutDmg: 8,  color: '#b8b8c0', desc: 'Strong melee. Good vs huts' },
    torch:  { name: 'Torch',  cost: 15, kind: 'weapon', dmg: 4,  hutDmg: 5,  burn: true, color: '#ff9d45', desc: 'Sets huts on fire!' },
    drum:   { name: 'Drum',   cost: 12, kind: 'music',  color: '#c96a4a', desc: 'Music bonus when performing' },
    shaker: { name: 'Shaker', cost: 12, kind: 'music',  color: '#d9c26a', desc: 'Music bonus when performing' },
    horn:   { name: 'Horn',   cost: 15, kind: 'music',  color: '#e8e0c8', desc: 'Music bonus when performing' },
    staff:  { name: 'Staff',  cost: 20, kind: 'heal',   color: '#7ad4a0', desc: 'Heals nearby tribe members' },
  };
  var TOOL_ORDER = ['spear', 'axe', 'torch', 'drum', 'shaker', 'horn', 'staff'];

  /* camp spots for the 5 rival tribes */
  var CAMP_SPOTS = [
    { x: 380, y: 330 }, { x: 1720, y: 280 }, { x: 300, y: 950 },
    { x: 1020, y: 1400 }, { x: 2050, y: 1150 },
  ];
  var TRIBE_HUES = ['#c95d63', '#5f8ddb', '#9a6fc2', '#d9a441', '#4fb7a4'];

  /* ---------- state ---------- */
  var rng;
  var dna;                 // player species dna
  var food = 0;
  var members = [];        // player tribe members
  var tribes = [];         // rival tribes
  var bushes = [], fishSpots = [], animals = [], carcasses = [];
  var trees = [], clouds = [], critterFlies = [];
  var terrainCv = null;    // baked ground canvas
  var stageT = 0;
  var dragSel = { active: false, x0: 0, y0: 0 };
  var showHelp = false, showMenu = false;
  var minigame = null;     // rhythm performance overlay
  var winState = null;     // {t, trait}
  var stats = { allied: 0, destroyed: 0 };
  var nextId = 1;
  var animalTimer = 20;
  var nightWaveDone = false;
  var equipFlash = 0;      // HUD juice timer

  function traits() { return S.game && S.game.traits ? S.game.traits() : { tribalFoodBonus: 0, tribalRaidBonus: 0 }; }

  /* ---------- entity factories ---------- */
  function makeMember(x, y, opts) {
    opts = opts || {};
    var st = S.creatureStats(dna);
    var hpMax = 26 + st.health * 3 + (opts.chief ? 12 : 0);
    return {
      id: nextId++, x: x, y: y, tx: x, ty: y,
      vx: 0, vy: 0, kx: 0, ky: 0,
      hp: hpMax, hpMax: hpMax,
      chief: !!opts.chief,
      baby: !!opts.baby, growT: opts.baby ? 0 : 1,
      tool: null, carry: 0,
      state: 'idle', target: null, order: null,
      atkCd: 0, gatherCd: 0, healCd: 0,
      sel: false, facing: 1, phase: S.rr(0, 6), walk: 0,
      mood: 'idle', moodT: 0,
      wanderT: S.rr(1, 4),
    };
  }

  function memberScale(m) {
    var base = m.chief ? 0.62 : 0.5;
    if (m.baby) return S.lerp(0.26, base, S.easeOut(m.growT));
    return base;
  }
  function memberSpeed(m) {
    var st = S.creatureStats(dna);
    var sp = 95 + st.speed * 9;
    if (m.baby) sp *= 0.7;
    return sp;
  }
  function memberDmg(m) {
    var st = S.creatureStats(dna);
    var d = 3 + st.attack * 0.8 + traits().tribalRaidBonus * 2;
    if (m.tool && TOOLS[m.tool].dmg) d += TOOLS[m.tool].dmg;
    if (m.chief) d += 2;
    if (m.baby) d *= 0.4;
    return d;
  }

  function makeTribe(i) {
    var spot = CAMP_SPOTS[i];
    var tdna = S.randomCreature(rng, { legs: true });
    tdna.colors.base = TRIBE_HUES[i];
    tdna.colors.detail = S.shade(TRIBE_HUES[i], -0.35);
    var tribe = {
      id: i, x: spot.x, y: spot.y,
      name: S.nameGen(rng) + ' tribe',
      dna: tdna, color: TRIBE_HUES[i],
      rel: rng.int(-15, 15),
      hutHp: 100, hutMax: 100, burning: 0,
      allied: false, dead: false,
      members: [],
      raidT: rng.range(50, 110), giftT: rng.range(35, 80),
      perfCd: 0, hitFlash: 0, totemT: 0,
      angry: 0, // temporary aggro from being attacked
    };
    var n = rng.int(3, 4);
    for (var k = 0; k < n; k++) {
      var a = rng.range(0, S.TAU), r = rng.range(40, 90);
      tribe.members.push({
        id: nextId++, x: spot.x + Math.cos(a) * r, y: spot.y + 40 + Math.sin(a) * r * 0.6,
        hp: 30, hpMax: 30, atkCd: 0, kx: 0, ky: 0,
        state: 'idle', target: null, homeX: spot.x, homeY: spot.y + 40,
        facing: 1, phase: rng.range(0, 6), walk: 0, wanderT: rng.range(1, 4),
        raider: false, retreatT: 0, dance: 0,
      });
    }
    return tribe;
  }

  function makeAnimal(x, y) {
    var adna = S.randomCreature(rng, { legs: true });
    return {
      id: nextId++, x: x, y: y, tx: x, ty: y,
      dna: adna, scale: S.rr(0.3, 0.42),
      hp: 20, hpMax: 20, kx: 0, ky: 0,
      state: 'wander', target: null, atkCd: 0,
      facing: 1, phase: S.rr(0, 6), walk: 0, wanderT: S.rr(1, 3),
      aggro: false, foodVal: S.ri(8, 14),
    };
  }

  function inWater(x, y) {
    return S.dist(x, y, LAKE.x, LAKE.y) < LAKE.r + 14 || S.dist(x, y, POND.x, POND.y) < POND.r + 12;
  }
  function nearAnyCamp(x, y, d) {
    if (S.dist(x, y, HUT.x, HUT.y) < d) return true;
    for (var i = 0; i < CAMP_SPOTS.length; i++) {
      if (S.dist(x, y, CAMP_SPOTS[i].x, CAMP_SPOTS[i].y) < d) return true;
    }
    return false;
  }

  /* ---------- terrain baking ---------- */
  function bakeTerrain() {
    terrainCv = document.createElement('canvas');
    terrainCv.width = WORLD_W; terrainCv.height = WORLD_H;
    var c = terrainCv.getContext('2d');
    // base grass gradient
    var g = c.createLinearGradient(0, 0, 0, WORLD_H);
    g.addColorStop(0, '#79b356');
    g.addColorStop(0.55, '#6ba84e');
    g.addColorStop(1, '#5d9a46');
    c.fillStyle = g;
    c.fillRect(0, 0, WORLD_W, WORLD_H);
    // noise meadow patches
    var i, x, y;
    for (i = 0; i < 900; i++) {
      x = S.rr(0, WORLD_W); y = S.rr(0, WORLD_H);
      var n = S.fbm2(x * 0.004, y * 0.004, 3);
      c.fillStyle = n > 0.55 ? 'rgba(150,200,90,0.20)' : 'rgba(60,110,50,0.16)';
      c.beginPath(); c.ellipse(x, y, S.rr(24, 90), S.rr(14, 44), S.rr(0, 3), 0, S.TAU); c.fill();
    }
    // dirt clearings at village + camps
    var spots = [HUT].concat(CAMP_SPOTS);
    spots.forEach(function (s) {
      var rg = c.createRadialGradient(s.x, s.y + 20, 10, s.x, s.y + 20, 170);
      rg.addColorStop(0, 'rgba(178,142,94,0.85)');
      rg.addColorStop(0.7, 'rgba(168,134,88,0.5)');
      rg.addColorStop(1, 'rgba(168,134,88,0)');
      c.fillStyle = rg;
      c.beginPath(); c.ellipse(s.x, s.y + 20, 170, 110, 0, 0, S.TAU); c.fill();
    });
    // water bodies
    function water(w) {
      var wg = c.createRadialGradient(w.x, w.y, w.r * 0.15, w.x, w.y, w.r);
      wg.addColorStop(0, '#3f8fc9');
      wg.addColorStop(0.75, '#3579ad');
      wg.addColorStop(1, '#2c6795');
      // sandy shore
      c.fillStyle = 'rgba(216,193,138,0.9)';
      c.beginPath();
      for (var a = 0; a <= 40; a++) {
        var an = a / 40 * S.TAU;
        var rr = (w.r + 22) * (1 + S.noise2(Math.cos(an) * 2 + w.x, Math.sin(an) * 2) * 0.12);
        var px = w.x + Math.cos(an) * rr, py = w.y + Math.sin(an) * rr * 0.82;
        if (a === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath(); c.fill();
      c.fillStyle = wg;
      c.beginPath();
      for (var b = 0; b <= 40; b++) {
        var bn = b / 40 * S.TAU;
        var r2 = w.r * (1 + S.noise2(Math.cos(bn) * 2 + w.x, Math.sin(bn) * 2) * 0.12);
        var qx = w.x + Math.cos(bn) * r2, qy = w.y + Math.sin(bn) * r2 * 0.82;
        if (b === 0) c.moveTo(qx, qy); else c.lineTo(qx, qy);
      }
      c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 3; c.stroke();
    }
    water(LAKE); water(POND);
    // scattered rocks & flowers baked in
    for (i = 0; i < 60; i++) {
      x = S.rr(40, WORLD_W - 40); y = S.rr(40, WORLD_H - 40);
      if (inWater(x, y) || nearAnyCamp(x, y, 150)) continue;
      if (S.rand.chance(0.4)) { // rock
        c.fillStyle = 'rgba(130,130,140,0.9)';
        c.beginPath(); c.ellipse(x, y, S.rr(7, 15), S.rr(5, 9), S.rr(0, 3), 0, S.TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.25)';
        c.beginPath(); c.ellipse(x - 3, y - 3, 4, 2.5, 0.4, 0, S.TAU); c.fill();
      } else { // flowers cluster
        for (var f = 0; f < 4; f++) {
          c.fillStyle = S.rand.pick(['#e8d16a', '#e88ab0', '#f0f0f0', '#c98ae8']);
          c.beginPath(); c.arc(x + S.rr(-14, 14), y + S.rr(-9, 9), 2.4, 0, S.TAU); c.fill();
        }
      }
    }
    // grass tufts
    c.strokeStyle = 'rgba(50,100,45,0.5)'; c.lineWidth = 1.6;
    for (i = 0; i < 350; i++) {
      x = S.rr(0, WORLD_W); y = S.rr(0, WORLD_H);
      if (inWater(x, y)) continue;
      c.beginPath();
      c.moveTo(x, y); c.quadraticCurveTo(x + 2, y - 6, x + S.rr(-3, 4), y - S.rr(6, 11));
      c.stroke();
    }
    // world edge vignette
    var eg = c.createRadialGradient(WORLD_W / 2, WORLD_H / 2, Math.min(WORLD_W, WORLD_H) * 0.42, WORLD_W / 2, WORLD_H / 2, Math.max(WORLD_W, WORLD_H) * 0.72);
    eg.addColorStop(0, 'rgba(20,40,20,0)');
    eg.addColorStop(1, 'rgba(15,30,18,0.5)');
    c.fillStyle = eg; c.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  /* ---------- enter / exit ---------- */
  function enter(params) {
    E = S.engine;
    rng = new S.RNG((S.game && S.game.state.seed ? S.game.state.seed : 12345) + 777);
    dna = (S.game && S.game.state.dna) || S.starterCreature('omni');
    stageT = 0;
    food = 30 + (traits().tribalFoodBonus || 0);
    members = []; tribes = []; bushes = []; fishSpots = []; animals = [];
    carcasses = []; trees = []; clouds = []; critterFlies = [];
    minigame = null; winState = null; showHelp = false; showMenu = false;
    stats = { allied: 0, destroyed: 0 };
    nextId = 1; animalTimer = 20; nightWaveDone = false; equipFlash = 0;
    dragSel.active = false;

    bakeTerrain();

    // player tribe: chieftain + 3 members
    members.push(makeMember(HUT.x - 50, HUT.y + 60, { chief: true }));
    members.push(makeMember(HUT.x + 55, HUT.y + 45, {}));
    members.push(makeMember(HUT.x - 10, HUT.y + 85, {}));
    members.push(makeMember(HUT.x + 20, HUT.y + 30, {}));

    // rivals
    for (var i = 0; i < 5; i++) tribes.push(makeTribe(i));

    // fruit bushes
    var tries = 0;
    while (bushes.length < 15 && tries++ < 300) {
      var bx = rng.range(120, WORLD_W - 120), by = rng.range(120, WORLD_H - 120);
      if (inWater(bx, by) || nearAnyCamp(bx, by, 190)) continue;
      bushes.push({ id: nextId++, x: bx, y: by, amount: rng.int(4, 6), max: 6, regrow: 0, wob: rng.range(0, 6) });
    }
    // guaranteed starter bushes near village
    bushes.push({ id: nextId++, x: HUT.x - 230, y: HUT.y + 140, amount: 6, max: 6, regrow: 0, wob: 1 });
    bushes.push({ id: nextId++, x: HUT.x + 260, y: HUT.y - 120, amount: 6, max: 6, regrow: 0, wob: 2 });

    // fishing spots on shores
    function shoreSpot(w, ang) {
      return { id: nextId++, x: w.x + Math.cos(ang) * (w.r - 26), y: w.y + Math.sin(ang) * (w.r - 26) * 0.82, wob: S.rr(0, 6) };
    }
    fishSpots.push(shoreSpot(LAKE, Math.PI * 0.75));
    fishSpots.push(shoreSpot(LAKE, Math.PI * 1.05));
    fishSpots.push(shoreSpot(LAKE, Math.PI * 0.45));
    fishSpots.push(shoreSpot(POND, -Math.PI * 0.35));
    fishSpots.push(shoreSpot(POND, Math.PI * 0.2));

    // wild animals
    for (var a = 0; a < 6; a++) {
      var ax = rng.range(200, WORLD_W - 200), ay = rng.range(200, WORLD_H - 200);
      if (inWater(ax, ay) || nearAnyCamp(ax, ay, 260)) { a--; continue; }
      animals.push(makeAnimal(ax, ay));
    }

    // trees (drawn live for sway)
    tries = 0;
    while (trees.length < 46 && tries++ < 500) {
      var txx = rng.range(60, WORLD_W - 60), tyy = rng.range(60, WORLD_H - 60);
      if (inWater(txx, tyy) || nearAnyCamp(txx, tyy, 210)) continue;
      trees.push({ x: txx, y: tyy, s: rng.range(0.7, 1.35), hue: rng.pick(['#4e8f3d', '#5da048', '#468238']), ph: rng.range(0, 6) });
    }
    // clouds (parallax)
    for (var cl = 0; cl < 6; cl++) {
      clouds.push({ x: rng.range(0, WORLD_W), y: rng.range(0, WORLD_H), s: rng.range(0.8, 1.7), v: rng.range(6, 14) });
    }
    // butterflies / fireflies
    for (var bf = 0; bf < 8; bf++) {
      critterFlies.push({ x: rng.range(0, WORLD_W), y: rng.range(0, WORLD_H), ph: rng.range(0, 20), hue: rng.pick(['#f0d060', '#e88ab0', '#9ad4f0']) });
    }

    E.cam.set(HUT.x, HUT.y, 0.85);
    E.cam.minZoom = 0.42; E.cam.maxZoom = 1.7;
    E.cam.tzoom = 0.85;
    S.audio.music('tribal');
    E.toast('Unite or conquer the 5 rival tribes!', '#ffe98a');
  }

  function exit() {
    terrainCv = null;
  }
  /* ---------- selection helpers ---------- */
  function selected() {
    var out = [];
    for (var i = 0; i < members.length; i++) if (members[i].sel) out.push(members[i]);
    return out;
  }
  function clearSel() { for (var i = 0; i < members.length; i++) members[i].sel = false; }

  function memberAt(wx, wy) {
    var best = null, bd = 34;
    for (var i = 0; i < members.length; i++) {
      var m = members[i];
      var d = S.dist(wx, wy, m.x, m.y - 16);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }
  function bushAt(wx, wy) {
    for (var i = 0; i < bushes.length; i++) if (S.dist(wx, wy, bushes[i].x, bushes[i].y) < 34) return bushes[i];
    return null;
  }
  function fishAt(wx, wy) {
    for (var i = 0; i < fishSpots.length; i++) if (S.dist(wx, wy, fishSpots[i].x, fishSpots[i].y) < 36) return fishSpots[i];
    return null;
  }
  function animalAt(wx, wy) {
    for (var i = 0; i < animals.length; i++) if (S.dist(wx, wy, animals[i].x, animals[i].y - 10) < 32) return animals[i];
    return null;
  }
  function carcassAt(wx, wy) {
    for (var i = 0; i < carcasses.length; i++) if (S.dist(wx, wy, carcasses[i].x, carcasses[i].y) < 30) return carcasses[i];
    return null;
  }
  function rivalAt(wx, wy) {
    for (var i = 0; i < tribes.length; i++) {
      var t = tribes[i];
      if (t.dead) continue;
      for (var k = 0; k < t.members.length; k++) {
        var r = t.members[k];
        if (S.dist(wx, wy, r.x, r.y - 14) < 30) return { tribe: t, member: r };
      }
      if (S.dist(wx, wy, t.x, t.y) < 56) return { tribe: t, member: null }; // hut
    }
    return null;
  }
  function tribeNear(x, y, d) {
    for (var i = 0; i < tribes.length; i++) {
      var t = tribes[i];
      if (!t.dead && S.dist(x, y, t.x, t.y) < d) return t;
    }
    return null;
  }

  /* ---------- orders ---------- */
  function orderMove(list, wx, wy) {
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      var a = i / Math.max(1, list.length) * S.TAU;
      m.state = 'move';
      m.tx = wx + (list.length > 1 ? Math.cos(a) * 26 : 0);
      m.ty = wy + (list.length > 1  ? Math.sin(a) * 18 : 0);
      m.target = null; m.order = null;
    }
  }
  function issueOrder(wx, wy) {
    var sel = selected();
    if (!sel.length) return;
    var i, m;
    var riv = rivalAt(wx, wy);
    var ani = animalAt(wx, wy);
    var bsh = bushAt(wx, wy);
    var fsp = fishAt(wx, wy);
    var crc = carcassAt(wx, wy);
    if (riv) {
      if (riv.tribe.allied) { E.toast(riv.tribe.name + ' are your allies!', '#8af0a0'); orderMove(sel, wx, wy); return; }
      for (i = 0; i < sel.length; i++) {
        m = sel[i];
        m.state = 'attack';
        m.target = riv.member ? { kind: 'rival', tribe: riv.tribe, ref: riv.member } : { kind: 'hut', tribe: riv.tribe };
      }
      S.audio.sfx('angry');
      markerFx(wx, wy, '#ff7a6a');
      return;
    }
    if (ani) {
      for (i = 0; i < sel.length; i++) { m = sel[i]; m.state = 'attack'; m.target = { kind: 'animal', ref: ani }; }
      markerFx(wx, wy, '#ffb45a'); return;
    }
    if (crc) {
      for (i = 0; i < sel.length; i++) { m = sel[i]; m.state = 'gather'; m.target = { kind: 'carcass', ref: crc }; }
      markerFx(wx, wy, '#ffd45a'); return;
    }
    if (bsh) {
      for (i = 0; i < sel.length; i++) { m = sel[i]; m.state = 'gather'; m.target = { kind: 'bush', ref: bsh }; }
      markerFx(wx, wy, '#a0e878'); return;
    }
    if (fsp) {
      for (i = 0; i < sel.length; i++) { m = sel[i]; m.state = 'gather'; m.target = { kind: 'fish', ref: fsp }; }
      markerFx(wx, wy, '#7ac8f0'); return;
    }
    if (S.dist(wx, wy, HUT.x, HUT.y) < 90) {
      for (i = 0; i < sel.length; i++) { m = sel[i]; m.state = 'return'; m.target = null; }
      markerFx(wx, wy, '#ffe98a'); return;
    }
    orderMove(sel, wx, wy);
    markerFx(wx, wy, '#e8f4ff');
  }
  function markerFx(x, y, color) {
    E.particle({ x: x, y: y, vx: 0, vy: 0, life: 0.5, size: 22, color: color, type: 'ring' });
    S.audio.sfx('click');
  }

  /* ---------- combat & damage ---------- */
  function hitFx(x, y, color, dmg) {
    E.burst(x, y - 14, color, 8, 130, 3.5);
    E.particle({ x: x, y: y - 34, vx: S.rr(-15, 15), vy: -55, life: 0.7, size: 5, color: '#fff', type: 'text', text: Math.round(dmg) + '' });
  }
  function damageMember(m, dmg, fromX, fromY) {
    m.hp -= dmg;
    var a = S.angleTo(fromX, fromY, m.x, m.y);
    m.kx += Math.cos(a) * 130; m.ky += Math.sin(a) * 130;
    hitFx(m.x, m.y, '#ff8a7a', dmg);
    S.audio.sfx('hurt');
    if (m.hp <= 0) {
      S.audio.sfx('death');
      E.burst(m.x, m.y - 10, '#c0e8ff', 16, 160, 5);
      var idx = members.indexOf(m);
      if (idx >= 0) members.splice(idx, 1);
      E.toast(m.chief ? 'Your chieftain has fallen!' : 'A tribe member has fallen!', '#ff9a8a');
      E.shake(5);
    }
  }
  function damageRival(t, r, dmg, m) {
    r.hp -= dmg;
    var a = S.angleTo(m.x, m.y, r.x, r.y);
    r.kx += Math.cos(a) * 150; r.ky += Math.sin(a) * 150;
    hitFx(r.x, r.y, '#ffd0a0', dmg);
    S.audio.sfx('bite');
    t.angry = 12;
    if (!t.allied) t.rel = S.clamp(t.rel - dmg * 0.25, -100, 100);
    if (r.hp <= 0) {
      S.audio.sfx('death');
      E.burst(r.x, r.y - 10, t.color, 16, 170, 5);
      var idx = t.members.indexOf(r);
      if (idx >= 0) t.members.splice(idx, 1);
      t.rel = S.clamp(t.rel - 10, -100, 100);
    }
  }
  function damageHut(t, dmg, m) {
    t.hutHp -= dmg;
    t.hitFlash = 0.2;
    t.angry = 15;
    t.rel = S.clamp(t.rel - dmg * 0.15, -100, 100);
    E.burst(t.x + S.rr(-24, 24), t.y - 30 + S.rr(-15, 15), '#c9a06a', 5, 110, 4);
    if (m && m.tool === 'torch' && t.burning <= 0) {
      t.burning = 10;
      E.toast(t.name + '\'s hut is burning!', '#ffb45a');
    }
    S.audio.sfx('bite');
    if (t.hutHp <= 0) destroyTribe(t);
  }
  function destroyTribe(t) {
    if (t.dead) return;
    t.dead = true;
    t.burning = 0;
    stats.destroyed++;
    E.burst(t.x, t.y - 20, '#ff9d45', 34, 240, 7);
    E.burst(t.x, t.y - 20, '#5a5a66', 20, 140, 9);
    E.shake(9);
    S.audio.sfx('explosion');
    E.toast(t.name + ' has been destroyed!', '#ff9a8a');
    // survivors flee and vanish
    t.members.length = 0;
    checkWin();
  }
  function allyTribe(t) {
    if (t.allied || t.dead) return;
    t.allied = true;
    t.rel = 100;
    t.totemT = 0;
    stats.allied++;
    S.audio.sfx('friend');
    S.audio.sfx('levelup');
    E.burst(t.x, t.y - 40, '#8af0a0', 26, 180, 5);
    for (var i = 0; i < 8; i++) {
      E.particle({ x: t.x + S.rr(-40, 40), y: t.y - S.rr(10, 60), vx: 0, vy: -35, life: 1.4, size: 6, color: '#8af0a0', type: 'star' });
    }
    E.toast(t.name + ' is now your ally!', '#8af0a0');
    for (var k = 0; k < t.members.length; k++) t.members[k].dance = 4;
    checkWin();
  }

  function checkWin() {
    if (winState) return;
    var resolved = 0;
    for (var i = 0; i < tribes.length; i++) if (tribes[i].allied || tribes[i].dead) resolved++;
    if (resolved >= tribes.length) {
      var trait = stats.allied >= 3 ? 'friendly' : (stats.destroyed >= 3 ? 'warlike' : 'mixed');
      winState = { t: 0, trait: trait };
      S.audio.sfx('levelup');
      E.toast('The valley is united under your tribe!', '#ffe98a');
      for (var k = 0; k < members.length; k++) members[k].mood = 'dance';
    }
  }

  /* ---------- member update ---------- */
  function moveToward(m, tx, ty, dt, speed) {
    var d = S.dist(m.x, m.y, tx, ty);
    if (d < 4) { m.walk = S.approach(m.walk, 0, 8, dt); return true; }
    var a = S.angleTo(m.x, m.y, tx, ty);
    m.x += Math.cos(a) * speed * dt;
    m.y += Math.sin(a) * speed * dt;
    if (Math.abs(Math.cos(a)) > 0.15) m.facing = Math.cos(a) > 0 ? 1 : -1;
    m.walk = S.approach(m.walk, 1, 8, dt);
    m.phase += dt * 6;
    return d < 8;
  }

  function updateMember(m, dt) {
    // knockback decay
    m.x += m.kx * dt; m.y += m.ky * dt;
    m.kx = S.approach(m.kx, 0, 7, dt); m.ky = S.approach(m.ky, 0, 7, dt);
    m.x = S.clamp(m.x, 30, WORLD_W - 30); m.y = S.clamp(m.y, 30, WORLD_H - 30);
    if (inWater(m.x, m.y)) { // shove out of water
      var wb = S.dist(m.x, m.y, LAKE.x, LAKE.y) < LAKE.r + 14 ? LAKE : POND;
      var wa = S.angleTo(wb.x, wb.y, m.x, m.y);
      m.x += Math.cos(wa) * 60 * dt; m.y += Math.sin(wa) * 60 * dt;
    }
    if (m.baby) {
      m.growT += dt / 25;
      if (m.growT >= 1) { m.baby = false; m.growT = 1; E.toast('A tribe member has come of age!', '#aee4ff'); S.audio.sfx('levelup'); }
    }
    if (m.atkCd > 0) m.atkCd -= dt;
    if (m.gatherCd > 0) m.gatherCd -= dt;
    if (m.moodT > 0) { m.moodT -= dt; } else m.mood = 'idle';
    var speed = memberSpeed(m);

    // healer aura
    if (m.tool === 'staff') {
      m.healCd -= dt;
      if (m.healCd <= 0) {
        m.healCd = 1;
        for (var h = 0; h < members.length; h++) {
          var o = members[h];
          if (o !== m && o.hp < o.hpMax && S.dist(m.x, m.y, o.x, o.y) < 110) {
            o.hp = Math.min(o.hpMax, o.hp + 3);
            E.particle({ x: o.x + S.rr(-8, 8), y: o.y - 24, vx: 0, vy: -28, life: 0.8, size: 4, color: '#8af0a0', type: 'circle' });
          }
        }
      }
    }

    if (m.state === 'move') {
      if (moveToward(m, m.tx, m.ty, dt, speed)) { m.state = 'idle'; m.walk = 0; }
    } else if (m.state === 'gather') {
      var tg = m.target;
      if (!tg) { m.state = 'idle'; return; }
      if (m.carry >= (m.baby ? 5 : CARRY_CAP)) { m.state = 'return'; return; }
      var gx, gy, ok = true;
      if (tg.kind === 'bush') {
        if (tg.ref.amount <= 0) ok = false;
        gx = tg.ref.x; gy = tg.ref.y + 14;
      } else if (tg.kind === 'fish') {
        gx = tg.ref.x; gy = tg.ref.y + 20;
      } else if (tg.kind === 'carcass') {
        if (carcasses.indexOf(tg.ref) < 0 || tg.ref.food <= 0) ok = false;
        gx = tg.ref.x; gy = tg.ref.y + 8;
      }
      if (!ok) { m.state = m.carry > 0 ? 'return' : 'idle'; m.target = null; return; }
      if (S.dist(m.x, m.y, gx, gy) > 26) { moveToward(m, gx, gy, dt, speed); return; }
      m.walk = S.approach(m.walk, 0, 8, dt);
      if (m.gatherCd <= 0) {
        m.gatherCd = tg.kind === 'fish' ? 2.0 : 1.2;
        m.mood = 'attack'; m.moodT = 0.25; // munch anim
        if (tg.kind === 'bush') {
          tg.ref.amount--;
          m.carry++;
          E.particle({ x: tg.ref.x + S.rr(-10, 10), y: tg.ref.y - 12, vx: S.rr(-20, 20), vy: -60, life: 0.6, size: 4, color: '#e05a7a', type: 'circle', grav: 140 });
          S.audio.sfx('eat');
        } else if (tg.kind === 'fish') {
          m.carry++;
          E.particle({ x: gx, y: gy - 6, vx: S.rr(-15, 15), vy: -70, life: 0.6, size: 5, color: '#9ad4f0', type: 'circle', grav: 160 });
          S.audio.sfx('splash');
        } else if (tg.kind === 'carcass') {
          var take = Math.min(2, tg.ref.food);
          tg.ref.food -= take; m.carry += take;
          S.audio.sfx('eat');
          if (tg.ref.food <= 0) {
            var ci = carcasses.indexOf(tg.ref);
            if (ci >= 0) carcasses.splice(ci, 1);
          }
        }
      }
    } else if (m.state === 'return') {
      if (S.dist(m.x, m.y, HUT.x, HUT.y + 55) > 60) { moveToward(m, HUT.x, HUT.y + 55, dt, speed); return; }
      if (m.carry > 0) {
        food += m.carry;
        E.particle({ x: m.x, y: m.y - 40, vx: 0, vy: -50, life: 0.8, size: 5, color: '#ffe98a', type: 'text', text: '+' + m.carry });
        S.audio.sfx('coin');
        m.carry = 0;
      }
      // resume previous gather if source persists
      if (m.target && m.target.kind) { m.state = 'gather'; } else { m.state = 'idle'; }
    } else if (m.state === 'attack') {
      var t = m.target;
      if (!t) { m.state = 'idle'; return; }
      var ax, ay, range = 34;
      if (t.kind === 'animal') {
        if (animals.indexOf(t.ref) < 0) { m.state = 'idle'; m.target = null; return; }
        ax = t.ref.x; ay = t.ref.y;
      } else if (t.kind === 'rival') {
        if (t.tribe.dead || t.tribe.members.indexOf(t.ref) < 0) {
          // retarget hut or next member
          if (!t.tribe.dead && t.tribe.members.length) { m.target = { kind: 'rival', tribe: t.tribe, ref: t.tribe.members[0] }; }
          else if (!t.tribe.dead) { m.target = { kind: 'hut', tribe: t.tribe }; }
          else { m.state = 'idle'; m.target = null; }
          return;
        }
        ax = t.ref.x; ay = t.ref.y;
      } else { // hut
        if (t.tribe.dead) { m.state = 'idle'; m.target = null; return; }
        ax = t.tribe.x; ay = t.tribe.y + 20; range = 62;
      }
      if (S.dist(m.x, m.y, ax, ay) > range) { moveToward(m, ax, ay, dt, speed); return; }
      m.walk = S.approach(m.walk, 0, 10, dt);
      m.facing = ax > m.x ? 1 : -1;
      if (m.atkCd <= 0) {
        m.atkCd = 0.8;
        m.mood = 'attack'; m.moodT = 0.3;
        var dmg = memberDmg(m);
        if (t.kind === 'animal') {
          t.ref.hp -= dmg;
          t.ref.aggro = true;
          var ka = S.angleTo(m.x, m.y, t.ref.x, t.ref.y);
          t.ref.kx += Math.cos(ka) * 140; t.ref.ky += Math.sin(ka) * 140;
          hitFx(t.ref.x, t.ref.y, '#ffb45a', dmg);
          S.audio.sfx('bite');
          if (t.ref.hp <= 0) killAnimal(t.ref);
        } else if (t.kind === 'rival') {
          damageRival(t.tribe, t.ref, dmg, m);
        } else {
          damageHut(t.tribe, m.tool ? TOOLS[m.tool].hutDmg || 3 : 3, m);
        }
      }
    } else if (m.state === 'equip') {
      if (S.dist(m.x, m.y, HUT.x + 95, HUT.y + 35) > 40) { moveToward(m, HUT.x + 95, HUT.y + 35, dt, speed); return; }
      if (m.order) {
        m.tool = m.order;
        m.order = null;
        m.state = 'idle';
        S.audio.sfx('partPlace');
        E.burst(m.x, m.y - 24, TOOLS[m.tool].color, 10, 110, 4);
        E.particle({ x: m.x, y: m.y - 44, vx: 0, vy: -40, life: 0.9, size: 5, color: '#fff', type: 'text', text: TOOLS[m.tool].name + '!' });
      } else m.state = 'idle';
    } else {
      // idle: tiny wander near current pos
      m.wanderT -= dt;
      m.walk = S.approach(m.walk, 0, 6, dt);
      if (m.wanderT <= 0) {
        m.wanderT = S.rr(2, 5);
        m.tx = m.x + S.rr(-40, 40); m.ty = m.y + S.rr(-30, 30);
        m.state = 'move';
      }
    }
    // gentle separation
    for (var s = 0; s < members.length; s++) {
      var o2 = members[s];
      if (o2 === m) continue;
      var dd = S.dist(m.x, m.y, o2.x, o2.y);
      if (dd < 22 && dd > 0.01) {
        var sa = S.angleTo(o2.x, o2.y, m.x, m.y);
        m.x += Math.cos(sa) * 26 * dt; m.y += Math.sin(sa) * 26 * dt;
      }
    }
  }

  function killAnimal(a) {
    var idx = animals.indexOf(a);
    if (idx >= 0) animals.splice(idx, 1);
    carcasses.push({ id: nextId++, x: a.x, y: a.y, food: a.foodVal, dna: a.dna, scale: a.scale, t: 0 });
    E.burst(a.x, a.y - 8, '#d98a6a', 14, 150, 5);
    S.audio.sfx('death');
    E.toast('Wild beast hunted! Gather the meat.', '#ffd45a');
  }
  /* ---------- rival tribe AI ---------- */
  function updateTribe(t, dt) {
    if (t.dead) return;
    if (t.hitFlash > 0) t.hitFlash -= dt;
    if (t.perfCd > 0) t.perfCd -= dt;
    if (t.angry > 0) t.angry -= dt;
    if (t.allied) t.totemT = Math.min(1, t.totemT + dt * 0.8);
    // burning hut
    if (t.burning > 0) {
      t.burning -= dt;
      t.hutHp -= 3.2 * dt;
      if (Math.random() < dt * 14) {
        E.particle({ x: t.x + S.rr(-26, 26), y: t.y - S.rr(20, 55), vx: S.rr(-10, 10), vy: -S.rr(40, 80), life: S.rr(0.4, 0.9), size: S.rr(4, 8), color: S.rand.pick(['#ff9d45', '#ffce6a', '#ff6a3c']), type: 'circle' });
      }
      if (t.hutHp <= 0) { destroyTribe(t); return; }
    }
    // members
    for (var i = 0; i < t.members.length; i++) {
      var r = t.members[i];
      r.x += r.kx * dt; r.y += r.ky * dt;
      r.kx = S.approach(r.kx, 0, 7, dt); r.ky = S.approach(r.ky, 0, 7, dt);
      if (r.atkCd > 0) r.atkCd -= dt;
      if (r.dance > 0) { r.dance -= dt; r.walk = 0; continue; }
      var hostile = (t.rel < -20 || t.angry > 0) && !t.allied;
      // find target: nearest player member in aggro range
      var tgt = null, td = r.raider ? 900 : 150;
      for (var p = 0; p < members.length; p++) {
        var pm = members[p];
        var d = S.dist(r.x, r.y, pm.x, pm.y);
        if (d < td) { td = d; tgt = pm; }
      }
      if (r.raider) {
        r.retreatT -= dt;
        if (r.retreatT <= 0 || r.hp < r.hpMax * 0.35) {
          // retreat home
          if (rMove(r, r.homeX, r.homeY, dt)) { r.raider = false; }
          continue;
        }
        var gx = tgt ? tgt.x : HUT.x, gy = tgt ? tgt.y : HUT.y + 40;
        if (S.dist(r.x, r.y, gx, gy) > 30) { rMove(r, gx, gy, dt); }
        else if (tgt && r.atkCd <= 0) {
          r.atkCd = 1.0;
          damageMember(tgt, 4.5, r.x, r.y);
        } else if (!tgt && r.atkCd <= 0 && S.dist(r.x, r.y, HUT.x, HUT.y) < 110) {
          r.atkCd = 1.2;
          if (food > 0) { food = Math.max(0, food - 2); E.particle({ x: HUT.x, y: HUT.y - 50, vx: 0, vy: -40, life: 0.8, size: 5, color: '#ff9a8a', type: 'text', text: '-2' }); }
        }
        continue;
      }
      if (hostile && tgt && td < 150) {
        if (td > 30) { rMove(r, tgt.x, tgt.y, dt); }
        else if (r.atkCd <= 0) {
          r.atkCd = 1.0;
          damageMember(tgt, 4.5, r.x, r.y);
        }
        continue;
      }
      // idle wander near camp
      r.wanderT -= dt;
      r.walk = S.approach(r.walk, 0, 6, dt);
      if (r.wanderT <= 0) {
        r.wanderT = S.rr(2, 6);
        r.tx = r.homeX + S.rr(-80, 80); r.ty = r.homeY + S.rr(-50, 60);
      }
      if (r.tx !== undefined && S.dist(r.x, r.y, r.tx, r.ty) > 8) rMove(r, r.tx, r.ty, dt);
    }
    // scheduled raids & gifts
    if (!t.allied) {
      if (t.rel < -25) {
        t.raidT -= dt;
        if (t.raidT <= 0 && t.members.length >= 2) {
          t.raidT = S.rr(70, 120);
          var n = Math.min(2, t.members.length);
          for (var k = 0; k < n; k++) { t.members[k].raider = true; t.members[k].retreatT = 22; }
          E.toast(t.name + ' is raiding your village!', '#ff9a8a');
          S.audio.sfx('horn');
          E.shake(4);
        }
      } else if (t.rel > 30) {
        t.giftT -= dt;
        if (t.giftT <= 0) {
          t.giftT = S.rr(55, 100);
          var amt = S.ri(5, 10);
          food += amt;
          E.toast(t.name + ' sent a gift of ' + amt + ' food!', '#8af0a0');
          S.audio.sfx('coin');
        }
      }
    } else {
      t.giftT -= dt;
      if (t.giftT <= 0) { t.giftT = S.rr(60, 110); var am2 = S.ri(6, 12); food += am2; E.toast('Your allies of ' + t.name + ' shared ' + am2 + ' food.', '#8af0a0'); S.audio.sfx('coin'); }
    }
    // slow member respawn (keeps rivals from being trivially wiped by attrition)
    if (t.members.length < 3 && !t.dead && Math.random() < dt * 0.02) {
      t.members.push({
        id: nextId++, x: t.x + S.rr(-30, 30), y: t.y + 45, hp: 30, hpMax: 30, atkCd: 0, kx: 0, ky: 0,
        state: 'idle', target: null, homeX: t.x, homeY: t.y + 40,
        facing: 1, phase: S.rr(0, 6), walk: 0, wanderT: S.rr(1, 4), raider: false, retreatT: 0, dance: 0,
      });
    }
  }
  function rMove(r, tx, ty, dt) {
    var d = S.dist(r.x, r.y, tx, ty);
    if (d < 6) { r.walk = S.approach(r.walk, 0, 8, dt); return true; }
    var a = S.angleTo(r.x, r.y, tx, ty);
    r.x += Math.cos(a) * 85 * dt; r.y += Math.sin(a) * 85 * dt;
    if (Math.abs(Math.cos(a)) > 0.15) r.facing = Math.cos(a) > 0 ? 1 : -1;
    r.walk = S.approach(r.walk, 1, 8, dt);
    r.phase += dt * 6;
    return false;
  }

  /* ---------- wild animals ---------- */
  function updateAnimal(a, dt, night) {
    a.x += a.kx * dt; a.y += a.ky * dt;
    a.kx = S.approach(a.kx, 0, 7, dt); a.ky = S.approach(a.ky, 0, 7, dt);
    a.x = S.clamp(a.x, 40, WORLD_W - 40); a.y = S.clamp(a.y, 40, WORLD_H - 40);
    if (a.atkCd > 0) a.atkCd -= dt;
    if (a.aggro) {
      var tgt = null, td = 1e9;
      for (var p = 0; p < members.length; p++) {
        var d = S.dist(a.x, a.y, members[p].x, members[p].y);
        if (d < td) { td = d; tgt = members[p]; }
      }
      if (!tgt || td > 420) { a.aggro = false; return; }
      if (td > 28) {
        var an = S.angleTo(a.x, a.y, tgt.x, tgt.y);
        a.x += Math.cos(an) * 105 * dt; a.y += Math.sin(an) * 105 * dt;
        a.facing = Math.cos(an) > 0 ? 1 : -1;
        a.walk = S.approach(a.walk, 1, 8, dt); a.phase += dt * 7;
      } else if (a.atkCd <= 0) {
        a.atkCd = 1.1;
        damageMember(tgt, 4, a.x, a.y);
      }
      return;
    }
    a.wanderT -= dt;
    a.walk = S.approach(a.walk, 0, 6, dt);
    if (a.wanderT <= 0) {
      a.wanderT = S.rr(2, 5);
      a.tx = S.clamp(a.x + S.rr(-140, 140), 60, WORLD_W - 60);
      a.ty = S.clamp(a.y + S.rr(-100, 100), 60, WORLD_H - 60);
    }
    if (S.dist(a.x, a.y, a.tx, a.ty) > 10 && !inWater(a.tx, a.ty)) {
      var wa = S.angleTo(a.x, a.y, a.tx, a.ty);
      a.x += Math.cos(wa) * 45 * dt; a.y += Math.sin(wa) * 45 * dt;
      a.facing = Math.cos(wa) > 0 ? 1 : -1;
      a.walk = S.approach(a.walk, 0.6, 6, dt); a.phase += dt * 5;
    }
  }

  /* ---------- day / night ---------- */
  function dayFrac() { return (stageT / DAY_LEN) % 1; }
  function nightAmount() {
    var f = dayFrac();
    // day 0..0.55, dusk 0.55..0.65, night 0.65..0.9, dawn 0.9..1
    if (f < 0.55) return 0;
    if (f < 0.65) return S.smoothstep((f - 0.55) / 0.1);
    if (f < 0.9) return 1;
    return 1 - S.smoothstep((f - 0.9) / 0.1);
  }

  /* ---------- music performance minigame ---------- */
  function startPerformance(tribe) {
    var bonus = 0, seen = {};
    for (var i = 0; i < members.length; i++) {
      var m = members[i];
      if (m.tool && TOOLS[m.tool].kind === 'music' && S.dist(m.x, m.y, tribe.x, tribe.y) < 260 && !seen[m.tool]) {
        seen[m.tool] = true; bonus += 2;
        m.mood = 'sing'; m.moodT = 8;
      }
    }
    minigame = {
      tribe: tribe, beat: 0, total: 6, t: 0, beatDur: 1.05,
      hits: [], clicked: false, feedback: '', feedT: 0, bonus: bonus, done: false, endT: 0,
    };
    S.audio.sfx('drum');
    for (var k = 0; k < tribe.members.length; k++) tribe.members[k].dance = 7;
  }
  function updateMinigame(dt) {
    var mg = minigame;
    mg.t += dt;
    if (mg.feedT > 0) mg.feedT -= dt;
    if (mg.done) {
      mg.endT += dt;
      if (mg.endT > 1.4) minigame = null;
      return;
    }
    var frac = mg.t / mg.beatDur;
    // click evaluation: ring shrinks 90 -> 22, target ring at 30
    if (E.input.mclicked && !mg.clicked) {
      E.input.mclicked = false;
      mg.clicked = true;
      var ringR = S.lerp(95, 20, S.clamp(frac, 0, 1));
      var err = Math.abs(ringR - 30);
      var q = err < 8 ? 1 : (err < 20 ? 0.6 : 0.15);
      mg.hits.push(q);
      mg.feedback = q === 1 ? 'PERFECT!' : (q === 0.6 ? 'Good' : 'Off-beat');
      mg.feedT = 0.6;
      S.audio.sfx(q === 1 ? 'sing' : (q === 0.6 ? 'drum' : 'error'));
      if (q === 1) E.burst(mg.tribe.x, mg.tribe.y - 60, '#ffe98a', 10, 130, 4);
    }
    if (frac >= 1.15) {
      if (!mg.clicked) { mg.hits.push(0); mg.feedback = 'Miss'; mg.feedT = 0.5; }
      mg.beat++;
      mg.t = 0; mg.clicked = false;
      if (mg.beat >= mg.total) {
        // score it
        var sum = 0;
        for (var i = 0; i < mg.hits.length; i++) sum += mg.hits[i];
        var quality = sum / mg.total;
        var gain = Math.round(5 + quality * 17) + mg.bonus;
        var t = mg.tribe;
        t.rel = S.clamp(t.rel + gain, -100, 100);
        t.perfCd = 9;
        mg.done = true; mg.gain = gain; mg.quality = quality;
        S.audio.sfx(quality > 0.7 ? 'friend' : 'sing');
        E.particle({ x: t.x, y: t.y - 80, vx: 0, vy: -35, life: 1.3, size: 7, color: '#8af0a0', type: 'text', text: '+' + gain + ' relationship' });
        musicNotesBurst(t.x, t.y - 50);
        if (t.rel >= ALLY_REL) allyTribe(t);
      } else {
        S.audio.sfx('drum');
      }
    }
  }
  function musicNotesBurst(x, y) {
    for (var i = 0; i < 7; i++) {
      E.particle({ x: x + S.rr(-30, 30), y: y + S.rr(-10, 10), vx: S.rr(-20, 20), vy: -S.rr(30, 70), life: S.rr(0.8, 1.5), size: 5, color: S.rand.pick(['#ffe98a', '#8af0a0', '#9ad4f0']), type: 'text', text: S.rand.chance(0.5) ? '♪' : '♫' });
    }
  }

  /* ---------- gifts ---------- */
  function giftTribe(t) {
    if (food < 15) { E.toast('Need 15 food to gift.', '#ff9a8a'); S.audio.sfx('error'); return; }
    food -= 15;
    var gain = 12;
    t.rel = S.clamp(t.rel + gain, -100, 100);
    S.audio.sfx('coin');
    S.audio.sfx('friend');
    E.burst(t.x, t.y - 44, '#ffe98a', 14, 140, 4);
    E.particle({ x: t.x, y: t.y - 78, vx: 0, vy: -35, life: 1.2, size: 7, color: '#8af0a0', type: 'text', text: '+' + gain + ' relationship' });
    if (t.rel >= ALLY_REL) allyTribe(t);
  }

  /* ---------- main update ---------- */
  function update(dt) {
    stageT += dt;
    if (equipFlash > 0) equipFlash -= dt;
    E.updateParticles(dt);

    // win sequence
    if (winState) {
      winState.t += dt;
      if (Math.random() < dt * 6) {
        E.burst(HUT.x + S.rr(-140, 140), HUT.y + S.rr(-100, 60), S.rand.pick(['#ffe98a', '#8af0a0', '#9ad4f0', '#e88ab0']), 8, 150, 5);
      }
      if (winState.t > 2.8) {
        S.game.completeStage('tribal', { trait: winState.trait });
        winState.t = -999; // fire once
      }
      E.cam.follow(HUT.x, HUT.y);
      for (var wm = 0; wm < members.length; wm++) { members[wm].mood = 'dance'; members[wm].moodT = 1; }
      return;
    }

    // dev cheat: instant victory path
    if (E.keyPressed('KeyK')) {
      for (var ct = 0; ct < tribes.length; ct++) {
        var tt = tribes[ct];
        if (!tt.allied && !tt.dead) { if (tt.rel >= 0) allyTribe(tt); else destroyTribe(tt); }
      }
      checkWin();
    }

    // minigame swallows input
    if (minigame) { updateMinigame(dt); }

    /* --- camera: WASD/arrows + edge pan + wheel zoom --- */
    var camSpd = 420 / E.cam.zoom * dt;
    var mvx = 0, mvy = 0;
    if (E.key('KeyW') || E.key('ArrowUp')) mvy -= 1;
    if (E.key('KeyS') || E.key('ArrowDown')) mvy += 1;
    if (E.key('KeyA') || E.key('ArrowLeft')) mvx -= 1;
    if (E.key('KeyD') || E.key('ArrowRight')) mvx += 1;
    if (!minigame && !E.input.uiHot) {
      var edge = 24;
      if (E.input.mx < edge) mvx -= 1;
      if (E.input.mx > E.W - edge) mvx += 1;
      if (E.input.my < edge) mvy -= 1;
      if (E.input.my > E.H - edge) mvy += 1;
    }
    E.cam.tx = S.clamp(E.cam.tx + mvx * camSpd, 200, WORLD_W - 200);
    E.cam.ty = S.clamp(E.cam.ty + mvy * camSpd, 140, WORLD_H - 140);
    if (E.input.wheel !== 0 && !minigame) {
      E.cam.tzoom = S.clamp(E.cam.tzoom * (E.input.wheel > 0 ? 0.88 : 1.14), E.cam.minZoom, E.cam.maxZoom);
    }
    E.cam.update(dt);

    /* --- selection (left click / drag box) --- */
    if (!minigame && !showHelp) {
      if (E.input.mclicked && !E.input.uiHot) {
        dragSel.active = true;
        dragSel.x0 = E.input.mx; dragSel.y0 = E.input.my;
      }
      if (dragSel.active && E.input.mreleased) {
        dragSel.active = false;
        var dw = Math.abs(E.input.mx - dragSel.x0), dh = Math.abs(E.input.my - dragSel.y0);
        var additive = E.key('ShiftLeft') || E.key('ShiftRight');
        if (dw < 8 && dh < 8) {
          var w0 = E.cam.toWorld(E.input.mx, E.input.my);
          var hit = memberAt(w0.x, w0.y);
          if (!additive) clearSel();
          if (hit) { hit.sel = true; S.audio.sfx('click'); }
        } else {
          var a0 = E.cam.toWorld(Math.min(dragSel.x0, E.input.mx), Math.min(dragSel.y0, E.input.my));
          var a1 = E.cam.toWorld(Math.max(dragSel.x0, E.input.mx), Math.max(dragSel.y0, E.input.my));
          if (!additive) clearSel();
          var got = 0;
          for (var si = 0; si < members.length; si++) {
            var sm = members[si];
            if (sm.x >= a0.x && sm.x <= a1.x && sm.y >= a0.y && sm.y <= a1.y) { sm.sel = true; got++; }
          }
          if (got) S.audio.sfx('click');
        }
      }
      /* --- right-click orders --- */
      if (E.input.mrightClicked && !E.input.uiHot) {
        var wo = E.mouseWorld();
        issueOrder(wo.x, wo.y);
      }
    }

    /* --- entities --- */
    var i;
    for (i = members.length - 1; i >= 0; i--) updateMember(members[i], dt);
    for (i = 0; i < tribes.length; i++) updateTribe(tribes[i], dt);
    var night = nightAmount();
    for (i = animals.length - 1; i >= 0; i--) updateAnimal(animals[i], dt, night);

    // bush regrow
    for (i = 0; i < bushes.length; i++) {
      var b = bushes[i];
      if (b.amount < b.max) {
        b.regrow += dt;
        if (b.regrow > 9) { b.regrow = 0; b.amount++; }
      }
    }
    // animal respawn
    animalTimer -= dt;
    if (animalTimer <= 0 && animals.length < 7) {
      animalTimer = S.rr(16, 30);
      var sx = S.rr(150, WORLD_W - 150), sy = S.rr(150, WORLD_H - 150);
      if (!inWater(sx, sy) && !nearAnyCamp(sx, sy, 300)) animals.push(makeAnimal(sx, sy));
    }
    // night predator wave
    var f = dayFrac();
    if (f > 0.66 && f < 0.68 && !nightWaveDone) {
      nightWaveDone = true;
      if (S.rand.chance(0.75) && animals.length) {
        var na = animals[S.ri(0, animals.length - 1)];
        na.aggro = true;
        na.x = HUT.x + S.rr(-400, 400); na.y = HUT.y + S.rr(-320, 320);
        E.toast('A wild beast prowls the village in the dark!', '#ffb45a');
        S.audio.sfx('angry');
      }
    }
    if (f < 0.5) nightWaveDone = false;

    // carcass decay
    for (i = carcasses.length - 1; i >= 0; i--) {
      carcasses[i].t += dt;
      if (carcasses[i].t > 45) carcasses.splice(i, 1);
    }

    // ambient flies
    for (i = 0; i < critterFlies.length; i++) {
      var cf = critterFlies[i];
      cf.ph += dt;
      cf.x += Math.cos(cf.ph * 1.3) * 26 * dt;
      cf.y += Math.sin(cf.ph * 1.7) * 20 * dt;
      if (cf.x < 0) cf.x = WORLD_W; if (cf.x > WORLD_W) cf.x = 0;
      if (cf.y < 0) cf.y = WORLD_H; if (cf.y > WORLD_H) cf.y = 0;
    }
    // clouds drift
    for (i = 0; i < clouds.length; i++) {
      clouds[i].x += clouds[i].v * dt;
      if (clouds[i].x > WORLD_W + 300) clouds[i].x = -300;
    }
    // fire smoke ambient
    if (Math.random() < dt * 5) {
      E.particle({ x: HUT.x + S.rr(-4, 4), y: HUT.y + 26, vx: S.rr(-6, 6), vy: -S.rr(24, 40), life: S.rr(1.2, 2.2), size: S.rr(5, 9), color: 'rgba(120,120,130,0.5)', type: 'circle' });
    }

    /* --- lose recovery: never hard-block --- */
    if (members.length === 0) {
      food = Math.max(0, food - 10);
      members.push(makeMember(HUT.x - 40, HUT.y + 60, { chief: true }));
      members.push(makeMember(HUT.x + 40, HUT.y + 50, {}));
      members.push(makeMember(HUT.x, HUT.y + 90, {}));
      E.toast('Survivors regroup at the fire pit... (-10 food)', '#ff9a8a');
      S.audio.sfx('hurt');
      E.cam.follow(HUT.x, HUT.y);
    }
  }
  /* ---------- world drawing helpers ---------- */
  function drawTool(c, tool, t, s) {
    // origin at hand; tool points up-right. s ~ overall scale.
    s = s || 1;
    var col = TOOLS[tool].color;
    c.save();
    c.lineCap = 'round';
    if (tool === 'spear') {
      c.strokeStyle = '#8a6a45'; c.lineWidth = 3 * s;
      c.beginPath(); c.moveTo(-6 * s, 10 * s); c.lineTo(10 * s, -22 * s); c.stroke();
      c.fillStyle = '#c8ccd4'; c.strokeStyle = S.shade('#c8ccd4', -0.4); c.lineWidth = 1;
      c.beginPath(); c.moveTo(10 * s, -22 * s); c.lineTo(6.4 * s, -15 * s); c.lineTo(13 * s, -17 * s); c.closePath(); c.fill(); c.stroke();
    } else if (tool === 'axe') {
      c.strokeStyle = '#8a6a45'; c.lineWidth = 3.4 * s;
      c.beginPath(); c.moveTo(-4 * s, 9 * s); c.lineTo(7 * s, -14 * s); c.stroke();
      c.fillStyle = '#b8b8c0'; c.strokeStyle = S.shade('#b8b8c0', -0.4); c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(4 * s, -16 * s); c.quadraticCurveTo(14 * s, -18 * s, 13 * s, -8 * s);
      c.quadraticCurveTo(8 * s, -10 * s, 5 * s, -10 * s); c.closePath(); c.fill(); c.stroke();
    } else if (tool === 'torch') {
      c.strokeStyle = '#6a4a2a'; c.lineWidth = 3 * s;
      c.beginPath(); c.moveTo(-3 * s, 9 * s); c.lineTo(5 * s, -14 * s); c.stroke();
      var fl = Math.sin(t * 11) * 2;
      var fg = c.createRadialGradient(5 * s, -18 * s, 1, 5 * s, -18 * s, 12 * s);
      fg.addColorStop(0, 'rgba(255,230,140,0.9)'); fg.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = fg;
      c.beginPath(); c.arc(5 * s, -18 * s, 12 * s, 0, S.TAU); c.fill();
      c.fillStyle = '#ff9d45';
      c.beginPath();
      c.moveTo(1 * s, -14 * s);
      c.quadraticCurveTo((3 + fl) * s, -26 * s, 5 * s, -20 * s - fl);
      c.quadraticCurveTo((8 - fl) * s, -25 * s, 9 * s, -14 * s);
      c.quadraticCurveTo(5 * s, -11 * s, 1 * s, -14 * s);
      c.fill();
      c.fillStyle = '#ffe98a';
      c.beginPath(); c.arc(5 * s, -16 * s, 2.6 * s, 0, S.TAU); c.fill();
    } else if (tool === 'drum') {
      c.fillStyle = '#c96a4a'; c.strokeStyle = S.shade('#c96a4a', -0.4); c.lineWidth = 1.4;
      S.engine.ui.rr(c, -8 * s, -6 * s, 16 * s, 13 * s, 3 * s);
      c.fill(); c.stroke();
      c.fillStyle = '#e8d5b0';
      c.beginPath(); c.ellipse(0, -6 * s, 8 * s, 3 * s, 0, 0, S.TAU); c.fill(); c.stroke();
      var bump = Math.max(0, Math.sin(t * 9)) * 3;
      c.strokeStyle = '#6a4a2a'; c.lineWidth = 2 * s;
      c.beginPath(); c.moveTo(-6 * s, -14 * s - bump); c.lineTo(-2 * s, -8 * s); c.stroke();
      c.beginPath(); c.moveTo(7 * s, -14 * s - (3 - bump)); c.lineTo(3 * s, -8 * s); c.stroke();
    } else if (tool === 'shaker') {
      var sh = Math.sin(t * 10) * 0.35;
      c.rotate(sh);
      c.strokeStyle = '#8a6a45'; c.lineWidth = 2.6 * s;
      c.beginPath(); c.moveTo(0, 8 * s); c.lineTo(4 * s, -8 * s); c.stroke();
      c.fillStyle = '#d9c26a'; c.strokeStyle = S.shade('#d9c26a', -0.4); c.lineWidth = 1.2;
      c.beginPath(); c.ellipse(5 * s, -12 * s, 6 * s, 7 * s, 0.3, 0, S.TAU); c.fill(); c.stroke();
      c.fillStyle = S.shade('#d9c26a', -0.45);
      c.beginPath(); c.arc(3 * s, -13 * s, 1.1 * s, 0, S.TAU); c.fill();
      c.beginPath(); c.arc(7 * s, -11 * s, 1.1 * s, 0, S.TAU); c.fill();
    } else if (tool === 'horn') {
      c.fillStyle = '#e8e0c8'; c.strokeStyle = S.shade('#e8e0c8', -0.4); c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-2 * s, 2 * s);
      c.quadraticCurveTo(10 * s, -2 * s, 15 * s, -14 * s);
      c.quadraticCurveTo(17 * s, -19 * s, 12 * s, -17 * s);
      c.quadraticCurveTo(6 * s, -6 * s, -2 * s, -2 * s);
      c.closePath(); c.fill(); c.stroke();
    } else if (tool === 'staff') {
      c.strokeStyle = '#7a5a3a'; c.lineWidth = 3 * s;
      c.beginPath(); c.moveTo(-4 * s, 12 * s); c.quadraticCurveTo(2 * s, -6 * s, 4 * s, -20 * s); c.stroke();
      var gl = 0.6 + Math.sin(t * 4) * 0.4;
      var gg = c.createRadialGradient(4 * s, -23 * s, 1, 4 * s, -23 * s, 10 * s);
      gg.addColorStop(0, 'rgba(140,240,170,' + (0.8 * gl) + ')'); gg.addColorStop(1, 'rgba(140,240,170,0)');
      c.fillStyle = gg;
      c.beginPath(); c.arc(4 * s, -23 * s, 10 * s, 0, S.TAU); c.fill();
      c.fillStyle = '#7ad4a0'; c.strokeStyle = S.shade('#7ad4a0', -0.4); c.lineWidth = 1.2;
      c.beginPath(); c.arc(4 * s, -23 * s, 4 * s, 0, S.TAU); c.fill(); c.stroke();
    }
    c.restore();
  }

  function drawHeaddress(c, x, y, s, t) {
    // arc of feathers above head point (x,y)
    c.save();
    c.translate(x, y);
    var cols = ['#e05a5a', '#e8a03c', '#e8d55a', '#5ac878', '#5a9ae0'];
    for (var i = -2; i <= 2; i++) {
      var a = i * 0.38 - Math.PI / 2;
      var sway = Math.sin(t * 2.4 + i) * 0.06;
      c.save();
      c.rotate(a + sway);
      c.fillStyle = cols[i + 2];
      c.strokeStyle = S.shade(cols[i + 2], -0.35); c.lineWidth = 1;
      c.beginPath();
      c.ellipse(13 * s, 0, 9 * s, 3.2 * s, 0, 0, S.TAU);
      c.fill(); c.stroke();
      c.restore();
    }
    c.fillStyle = '#8a5a30';
    S.engine.ui.rr(c, -7 * s, -3 * s, 14 * s, 5 * s, 2.5 * s);
    c.fill();
    c.restore();
  }

  function drawHutAt(c, x, y, color, opts) {
    opts = opts || {};
    var t = E.time;
    var r = opts.r || 52;
    c.save();
    c.translate(x, y);
    // shadow
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath(); c.ellipse(4, r * 0.42, r * 1.15, r * 0.4, 0, 0, S.TAU); c.fill();
    // base walls
    var wg = c.createLinearGradient(0, -r * 0.5, 0, r * 0.45);
    wg.addColorStop(0, S.shade('#c9a06a', 0.15)); wg.addColorStop(1, S.shade('#c9a06a', -0.25));
    c.fillStyle = wg;
    c.strokeStyle = S.shade('#c9a06a', -0.5); c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-r * 0.82, r * 0.35);
    c.quadraticCurveTo(-r * 0.9, -r * 0.35, 0, -r * 0.42);
    c.quadraticCurveTo(r * 0.9, -r * 0.35, r * 0.82, r * 0.35);
    c.quadraticCurveTo(0, r * 0.55, -r * 0.82, r * 0.35);
    c.closePath(); c.fill(); c.stroke();
    // thatch roof cone
    var rg = c.createLinearGradient(0, -r * 1.5, 0, -r * 0.3);
    rg.addColorStop(0, S.shade(color, 0.25)); rg.addColorStop(1, S.shade(color, -0.2));
    c.fillStyle = rg;
    c.strokeStyle = S.shade(color, -0.45); c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-r * 1.02, -r * 0.28);
    c.quadraticCurveTo(-r * 0.3, -r * 1.05, 0, -r * 1.42);
    c.quadraticCurveTo(r * 0.3, -r * 1.05, r * 1.02, -r * 0.28);
    c.quadraticCurveTo(0, -r * 0.55, -r * 1.02, -r * 0.28);
    c.closePath(); c.fill(); c.stroke();
    // roof texture lines
    c.strokeStyle = S.withAlpha(S.shade(color, -0.4), 0.5); c.lineWidth = 1.5;
    for (var i = -2; i <= 2; i++) {
      c.beginPath();
      c.moveTo(i * r * 0.18, -r * 1.32 + Math.abs(i) * r * 0.06);
      c.quadraticCurveTo(i * r * 0.32, -r * 0.8, i * r * 0.42, -r * 0.34);
      c.stroke();
    }
    // door
    c.fillStyle = 'rgba(50,32,20,0.9)';
    c.beginPath(); c.ellipse(0, r * 0.22, r * 0.22, r * 0.3, 0, Math.PI, 0); c.closePath(); c.fill();
    // damage cracks
    if (opts.hp !== undefined && opts.hpMax && opts.hp < opts.hpMax * 0.65) {
      c.strokeStyle = 'rgba(40,25,12,0.7)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-r * 0.4, -r * 0.9); c.lineTo(-r * 0.28, -r * 0.6); c.lineTo(-r * 0.42, -r * 0.42); c.stroke();
      c.beginPath(); c.moveTo(r * 0.35, -r * 0.75); c.lineTo(r * 0.3, -r * 0.5); c.stroke();
    }
    if (opts.flash) {
      c.globalAlpha = 0.5;
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(0, -r * 0.6, r * 1.1, 0, S.TAU); c.fill();
      c.globalAlpha = 1;
    }
    // burning flames
    if (opts.burning) {
      for (var fi = 0; fi < 4; fi++) {
        var fx = (fi - 1.5) * r * 0.4;
        var fh = (14 + Math.sin(t * 9 + fi * 2) * 5);
        c.fillStyle = fi % 2 ? '#ff9d45' : '#ffce6a';
        c.beginPath();
        c.moveTo(fx - 6, -r * 0.5);
        c.quadraticCurveTo(fx - 2, -r * 0.5 - fh, fx, -r * 0.5 - fh * 1.3);
        c.quadraticCurveTo(fx + 3, -r * 0.5 - fh * 0.7, fx + 6, -r * 0.5);
        c.closePath(); c.fill();
      }
    }
    c.restore();
  }

  function drawFirePit(c, x, y) {
    var t = E.time;
    c.save();
    c.translate(x, y);
    c.fillStyle = 'rgba(0,0,0,0.2)';
    c.beginPath(); c.ellipse(0, 4, 26, 9, 0, 0, S.TAU); c.fill();
    // stones
    for (var i = 0; i < 7; i++) {
      var a = i / 7 * S.TAU;
      c.fillStyle = i % 2 ? '#8a8a95' : '#7a7a85';
      c.beginPath(); c.ellipse(Math.cos(a) * 20, Math.sin(a) * 8 + 2, 5.5, 4, 0, 0, S.TAU); c.fill();
    }
    // logs
    c.strokeStyle = '#6a4a2a'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-9, 2); c.lineTo(9, -3); c.stroke();
    c.beginPath(); c.moveTo(-8, -3); c.lineTo(10, 2); c.stroke();
    c.lineCap = 'butt';
    // flames
    for (var f = 0; f < 3; f++) {
      var fx = (f - 1) * 7;
      var fh = 16 + Math.sin(t * 8 + f * 2.1) * 6;
      c.fillStyle = f === 1 ? '#ffce6a' : '#ff9d45';
      c.beginPath();
      c.moveTo(fx - 5, 0);
      c.quadraticCurveTo(fx - 2, -fh * 0.6, fx + Math.sin(t * 6 + f) * 2, -fh);
      c.quadraticCurveTo(fx + 3, -fh * 0.5, fx + 5, 0);
      c.closePath(); c.fill();
    }
    c.fillStyle = '#ffe98a';
    c.beginPath(); c.ellipse(0, -4, 4, 6, 0, 0, S.TAU); c.fill();
    c.restore();
  }

  function drawRack(c, x, y, kind) {
    // kind 'weapon' | 'music'
    c.save();
    c.translate(x, y);
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.beginPath(); c.ellipse(0, 3, 24, 7, 0, 0, S.TAU); c.fill();
    c.strokeStyle = '#7a5a3a'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-18, 0); c.lineTo(-14, -26); c.stroke();
    c.beginPath(); c.moveTo(18, 0); c.lineTo(14, -26); c.stroke();
    c.beginPath(); c.moveTo(-16, -22); c.lineTo(16, -22); c.stroke();
    c.lineCap = 'butt';
    if (kind === 'weapon') {
      c.save(); c.translate(-8, -8); c.rotate(0.3); drawTool(c, 'spear', 0, 0.7); c.restore();
      c.save(); c.translate(6, -7); c.rotate(-0.2); drawTool(c, 'axe', 0, 0.7); c.restore();
    } else {
      c.save(); c.translate(-8, -6); drawTool(c, 'drum', 0, 0.6); c.restore();
      c.save(); c.translate(8, -8); drawTool(c, 'horn', 0, 0.6); c.restore();
    }
    c.restore();
  }

  function drawBush(c, b) {
    var t = E.time;
    var wob = Math.sin(t * 1.6 + b.wob) * 0.03 + 1;
    c.save();
    c.translate(b.x, b.y);
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.beginPath(); c.ellipse(0, 6, 26, 8, 0, 0, S.TAU); c.fill();
    var bg = c.createLinearGradient(0, -30, 0, 8);
    bg.addColorStop(0, '#6fae4a'); bg.addColorStop(1, '#4a7d34');
    c.fillStyle = bg;
    c.strokeStyle = S.shade('#4a7d34', -0.35); c.lineWidth = 2;
    c.beginPath();
    c.ellipse(-11, -8 * wob, 13, 11 * wob, 0, 0, S.TAU);
    c.ellipse(10, -9 * wob, 12, 10 * wob, 0, 0, S.TAU);
    c.ellipse(0, -16 * wob, 13, 11 * wob, 0, 0, S.TAU);
    c.fill(); c.stroke();
    // berries
    for (var i = 0; i < b.amount; i++) {
      var a = i * 2.4 + b.wob;
      var bx = Math.cos(a) * 14, by = -12 + Math.sin(a * 1.7) * 8;
      c.fillStyle = '#e05a7a';
      c.beginPath(); c.arc(bx, by * wob, 3.4, 0, S.TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.beginPath(); c.arc(bx - 1, by * wob - 1, 1.1, 0, S.TAU); c.fill();
    }
    c.restore();
  }

  function drawFishSpot(c, fs) {
    var t = E.time;
    c.save();
    c.translate(fs.x, fs.y);
    for (var i = 0; i < 3; i++) {
      var ph = ((t * 0.5 + i * 0.33 + fs.wob) % 1);
      c.strokeStyle = 'rgba(230,246,255,' + (0.5 * (1 - ph)) + ')';
      c.lineWidth = 1.6;
      c.beginPath(); c.ellipse(0, 0, 8 + ph * 22, (8 + ph * 22) * 0.45, 0, 0, S.TAU); c.stroke();
    }
    // jumping fish silhouette occasionally
    var jp = (t * 0.7 + fs.wob) % 3;
    if (jp < 0.6) {
      var jt = jp / 0.6;
      var jy = -Math.sin(jt * Math.PI) * 16;
      c.fillStyle = '#9ad4f0';
      c.save();
      c.translate((jt - 0.5) * 20, jy);
      c.rotate((jt - 0.5) * 2.2);
      c.beginPath(); c.ellipse(0, 0, 7, 3, 0, 0, S.TAU); c.fill();
      c.beginPath(); c.moveTo(-6, 0); c.lineTo(-11, -3); c.lineTo(-11, 3); c.closePath(); c.fill();
      c.restore();
    }
    c.restore();
  }

  function drawTree(c, tr) {
    var t = E.time;
    var sway = Math.sin(t * 1.1 + tr.ph) * 0.03;
    c.save();
    c.translate(tr.x, tr.y);
    c.scale(tr.s, tr.s);
    c.fillStyle = 'rgba(0,0,0,0.2)';
    c.beginPath(); c.ellipse(3, 4, 26, 8, 0, 0, S.TAU); c.fill();
    c.strokeStyle = '#7a5a3a'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 2); c.quadraticCurveTo(2, -22, 4 + sway * 60, -40); c.stroke();
    c.lineCap = 'butt';
    c.save();
    c.translate(4 + sway * 80, -52);
    c.rotate(sway);
    var fg = c.createLinearGradient(0, -26, 0, 20);
    fg.addColorStop(0, S.shade(tr.hue, 0.25)); fg.addColorStop(1, S.shade(tr.hue, -0.15));
    c.fillStyle = fg;
    c.strokeStyle = S.shade(tr.hue, -0.4); c.lineWidth = 2.2;
    c.beginPath();
    c.ellipse(-14, 2, 16, 13, 0, 0, S.TAU);
    c.ellipse(14, 2, 15, 12, 0, 0, S.TAU);
    c.ellipse(0, -12, 17, 14, 0, 0, S.TAU);
    c.fill(); c.stroke();
    c.restore();
    c.restore();
  }

  function drawTotem(c, x, y, growT) {
    var s = S.easeOut(growT);
    if (s <= 0.01) return;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.fillStyle = 'rgba(0,0,0,0.2)';
    c.beginPath(); c.ellipse(0, 2, 14, 5, 0, 0, S.TAU); c.fill();
    c.fillStyle = '#b08a5a'; c.strokeStyle = S.shade('#b08a5a', -0.4); c.lineWidth = 2;
    S.engine.ui.rr(c, -8, -52, 16, 52, 4); c.fill(); c.stroke();
    // carved bands
    c.fillStyle = '#8af0a0';
    S.engine.ui.rr(c, -8, -46, 16, 7, 2); c.fill();
    c.fillStyle = '#ffe98a';
    S.engine.ui.rr(c, -8, -30, 16, 7, 2); c.fill();
    // heart emblem
    c.fillStyle = '#e05a7a';
    c.beginPath();
    c.moveTo(0, -10);
    c.bezierCurveTo(-7, -18, -2, -22, 0, -17);
    c.bezierCurveTo(2, -22, 7, -18, 0, -10);
    c.fill();
    // wings
    c.fillStyle = '#c9a06a';
    c.beginPath(); c.moveTo(-8, -50); c.lineTo(-20, -56); c.lineTo(-8, -44); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(8, -50); c.lineTo(20, -56); c.lineTo(8, -44); c.closePath(); c.fill();
    c.restore();
  }

  function drawCloudShadow(c, cl) {
    c.save();
    c.globalAlpha = 0.10;
    c.fillStyle = '#1a3020';
    c.beginPath();
    c.ellipse(cl.x, cl.y, 90 * cl.s, 34 * cl.s, 0, 0, S.TAU);
    c.ellipse(cl.x + 60 * cl.s, cl.y + 8, 60 * cl.s, 26 * cl.s, 0, 0, S.TAU);
    c.fill();
    c.restore();
  }

  function drawMemberWorld(c, m) {
    var sc = memberScale(m);
    var t = E.time + m.id * 0.63;
    // selection ring
    if (m.sel) {
      c.strokeStyle = 'rgba(140,240,160,0.9)'; c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(m.x, m.y + 2, 24 * sc + 8, (24 * sc + 8) * 0.4, 0, 0, S.TAU); c.stroke();
      c.strokeStyle = 'rgba(140,240,160,0.35)'; c.lineWidth = 5;
      c.beginPath(); c.ellipse(m.x, m.y + 2, 24 * sc + 11, (24 * sc + 11) * 0.4, 0, 0, S.TAU); c.stroke();
    }
    S.drawCreature(c, dna, {
      x: m.x, y: m.y, scale: sc, facing: m.facing, t: t,
      walk: m.walk, phase: m.phase, mood: m.mood,
    });
    var h = S.creatureHeight(dna, sc);
    // tool in hands
    if (m.tool) {
      c.save();
      c.translate(m.x + m.facing * 13 * sc * 2, m.y - h * 0.42);
      if (m.facing < 0) c.scale(-1, 1);
      if (m.mood === 'attack') c.rotate(Math.sin(E.time * 16) * 0.5);
      drawTool(c, m.tool, t, sc * 1.7);
      c.restore();
    }
    // chieftain headdress
    if (m.chief) drawHeaddress(c, m.x + m.facing * 8 * sc, m.y - h - 6 * sc, sc * 1.5, t);
    // carried food bundle
    if (m.carry > 0) {
      c.save();
      c.translate(m.x - m.facing * 10 * sc * 2, m.y - h * 0.9);
      c.fillStyle = '#e8d59a'; c.strokeStyle = S.shade('#e8d59a', -0.4); c.lineWidth = 1.2;
      c.beginPath(); c.ellipse(0, 0, 7, 5.5, -0.2, 0, S.TAU); c.fill(); c.stroke();
      c.fillStyle = '#e05a7a';
      c.beginPath(); c.arc(-2, -2, 2, 0, S.TAU); c.fill();
      c.beginPath(); c.arc(2.5, -1, 2, 0, S.TAU); c.fill();
      c.restore();
    }
    // hp bar when hurt
    if (m.hp < m.hpMax) {
      var bw = 34;
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.fillRect(m.x - bw / 2, m.y - h - 14, bw, 5);
      c.fillStyle = m.hp / m.hpMax > 0.4 ? '#7ae06a' : '#e06a5a';
      c.fillRect(m.x - bw / 2 + 1, m.y - h - 13, (bw - 2) * (m.hp / m.hpMax), 3);
    }
    // baby indicator
    if (m.baby) {
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.font = 'bold 10px Trebuchet MS'; c.textAlign = 'center';
      c.fillText('baby', m.x, m.y - h - 18);
    }
  }
  /*==CHUNK5==*/
  return { enter: enter, exit: exit, update: update, draw: draw };
})();
