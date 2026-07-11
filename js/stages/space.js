/* Sporelike — stages/space.js
 * SPACE STAGE: a two-level sandbox. Galaxy map: a seeded spiral galaxy of
 * ~60 star systems, wormhole pairs and a hostile red gauntlet around the
 * Galactic Core. System view: fly a procedural saucer over a side-scrolling
 * planet surface — abduct, laser, terraform, seed life, plant colonies and
 * talk to alien empires. Trade spice, buy upgrades, survive pirate raids,
 * and finally punch through the core zone to win the game. */
'use strict';
window.S = window.S || {};

S.spaceStage = (function () {
  var E = S.engine;

  /* ---------- constants ---------- */
  var GAL_R = 1550;               // galaxy radius (world units)
  var ZONE_R = 430;               // hostile core-zone radius
  var SW = 3200;                  // planet surface strip width
  var SKY_TOP = -600;             // highest the saucer can fly
  var STAR_COLS = ['#fff3c8', '#ffd9a0', '#ffb37a', '#cde4ff', '#ffe9e0', '#d8c8ff'];
  var EMP_COLS = ['#e0655a', '#5aa9e0', '#a06fe0', '#e0a53f', '#4fc48f', '#e05aa5', '#8fd44f'];
  var PTYPE = {
    barren: { name: 'Barren',  ground: ['#7a6a5a', '#4a4038'], hi: '#9a8a76', sky0: '#050710', sky1: '#241d26', sun: '#ffe9c8' },
    hot:    { name: 'Molten',  ground: ['#8a4a30', '#54291a'], hi: '#c07040', sky0: '#0a0508', sky1: '#4a1f14', sun: '#ff9a5a' },
    cold:   { name: 'Frozen',  ground: ['#9ab4c8', '#5a7690'], hi: '#d8ecf8', sky0: '#04060f', sky1: '#1c3448', sun: '#e8f4ff' },
    lush:   { name: 'Verdant', ground: ['#7ab35a', '#47713a'], hi: '#a8d880', sky0: '#0a1626', sky1: '#3a80b8', sun: '#fff3c8' },
  };
  var LUSH = PTYPE.lush;
  var UPG_DEFS = [
    { id: 'cargo',  name: 'Cargo Hold',    max: 4, base: 300, desc: '+12 spice / +3 life capacity' },
    { id: 'laser',  name: 'Pulse Laser',   max: 4, base: 450, desc: '+4 laser damage, faster fire' },
    { id: 'shield', name: 'Deflector',     max: 3, base: 700, desc: '+25 hull, big damage reduction' },
    { id: 'drive',  name: 'Warp Drive',    max: 3, base: 800, desc: '+120 jump range. Lv3 = core run' },
    { id: 'energy', name: 'Power Cell',    max: 3, base: 400, desc: '+25 energy, faster recharge' },
    { id: 'terra',  name: 'Terra Booster', max: 3, base: 450, desc: 'terraform 40% faster per level' },
  ];
  var TOOL_NAMES = ['Abduction Beam', 'Laser', 'Terraform Ray', 'Life Seeder', 'Colony Pod', 'Comm-Link'];
  var TOOL_HINTS = [
    'hold to lift creatures, plants & spice',
    'hold to fire at pirates & vermin',
    'hold to raise the Terrascore',
    'click to drop a life sample',
    'click to found a colony',
    'click to hail the locals',
  ];

  /* ---------- module state ---------- */
  var seed = 1, tr = null, playerDna = null;
  var mode = 'galaxy';            // 'galaxy' | 'system'
  var stars = [], nodes = [], empires = [];
  var homeIdx = 0, coreIdx = 0, curNode = 0;
  var bgCanvas = null;
  var warp = null, hoverNode = -1, drag = null;
  var money = 0, spice = 0, lifeC = 0, lifeP = 0;
  var upg = null;
  var hull = 100, energy = 70, lastHurtT = -99, invulnT = 0, shieldFlash = 0, zoneWarnT = 0;
  var missions = [], nextMid = 1;
  var raid = null, raidTimer = 80, ambushT = 60;
  var allies = [];                // empire indices
  var tool = 1;
  var commsOpen = false, tradeOpen = false, upgOpen = false, helpOpen = false, menuOpen = false;
  var winning = false, winT = 0, completed = false, fwT = 0;
  var hintT = 0, simDt = 0.016, toastGate = {};
  var sys = null;                 // transient surface state
  var galDust = [];

  /* ---------- small helpers ---------- */
  function disc() { return tr.spaceDiscount; }
  function price$(p) { return Math.round(p * disc()); }
  function cargoMax() { return 24 + upg.cargo * 12; }
  function lifeMax() { return 6 + upg.cargo * 3; }
  function energyMax() { return 70 + upg.energy * 25; }
  function hullMax() { return 80 + upg.shield * 25; }
  function jumpRange() { return 250 + upg.drive * 120; }
  function laserDmg() { return 9 + upg.laser * 4 + tr.spaceWeaponBonus * 5; }
  function zoneDps() { return Math.max(0.6, 8 - upg.shield * 2.4 - Math.min(allies.length, 2) * 0.8); }
  function enemyDmg(base) { return base * (1 - 0.16 * upg.shield); }
  function inZone(n) { return Math.sqrt(n.x * n.x + n.y * n.y) < ZONE_R; }
  function starZone(st) { return st.x * st.x + st.y * st.y < ZONE_R * ZONE_R; }
  function modalOpen() { return commsOpen || upgOpen || helpOpen || menuOpen; }
  function gToast(key, gap, msg, col) {
    if (E.time - (toastGate[key] || -99) < gap) return;
    toastGate[key] = E.time;
    E.toast(msg, col);
  }
  function hurtShip(dmg) {
    if (invulnT > 0 || winning) return;
    hull -= dmg;
    lastHurtT = E.time;
    shieldFlash = 0.4;
    if (dmg > 2) { S.audio.sfx('hurt'); E.shake(3); }
    // death is resolved in update() so we never tear down sys mid-iteration
  }
  function shipDown() {
    hull = 0.01;
    var deadAt = mode === 'system' && sys ? { x: sys.ship.x, y: sys.ship.y } : null;
    if (deadAt) E.burst(deadAt.x, deadAt.y, '#ffb35c', 30, 220, 6);
    S.audio.sfx('death');
    E.shake(8);
    money = Math.floor(money * 0.9);
    if (mode === 'system') exitSystem();
    curNode = homeIdx;
    E.cam.set(nodes[homeIdx].x, nodes[homeIdx].y, 0.9);
    hull = hullMax(); energy = energyMax(); invulnT = 4; warp = null;
    E.toast('Saucer destroyed! Rescue drones tow you home (-10% funds).', '#ff9a9a');
  }

  /* ================================================================
   *  GALAXY GENERATION
   * ================================================================ */
  function makePlanet(grng, zone) {
    var type = zone ? (grng.chance(0.6) ? 'hot' : 'barren')
      : S.wpick(grng, [{ v: 'barren', w: 32 }, { v: 'hot', w: 24 }, { v: 'cold', w: 22 }, { v: 'lush', w: 22 }]).v;
    var T = type === 'lush' ? 3 : (type === 'barren' ? 0 : (grng.chance(0.4) ? 1 : 0));
    return {
      type: type, T: T, atmo: T, stable: true, seedNeed: 0,
      rings: grng.chance(0.4) ? grng.int(1, 3) : 0,
      price: grng.int(7, 26),
      inhabited: false, empire: -1, pirate: false, infested: false,
      colonies: [], critterN: 0, turretN: 0, pirN: 0,
      crateN: grng.int(1, 4), wildN: 0, plantN: 0, wildDna: null,
      cityX: grng.range(SW * 0.25, SW * 0.75),
      surfOff: grng.range(0, 900),
    };
  }
  function makeStar(x, y, grng, zone) {
    return {
      kind: 'star', x: x, y: y,
      name: S.nameGen(grng, 'planet'),
      col: grng.pick(STAR_COLS), sr: grng.range(6, 9), tw: grng.range(0, S.TAU),
      visited: false, zone: !!zone,
      planet: makePlanet(grng, zone),
    };
  }

  function buildGalaxy() {
    var grng = new S.RNG((seed ^ 0x51a7c3) >>> 0);
    stars = []; empires = [];
    var a, r, th, i, st;
    // 3 spiral arms of chained stars (spacing < base jump range)
    for (a = 0; a < 3; a++) {
      r = 300 + grng.range(0, 50);
      while (r < GAL_R) {
        th = a * (S.TAU / 3) + r * 0.00115 + grng.range(-0.14, 0.14);
        stars.push(makeStar(Math.cos(th) * r, Math.sin(th) * r, grng, false));
        r += grng.range(115, 165);
      }
    }
    // field stars sprinkled between arms
    for (i = 0; i < 18; i++) {
      r = grng.range(520, GAL_R * 0.97);
      th = grng.range(0, S.TAU);
      stars.push(makeStar(Math.cos(th) * r, Math.sin(th) * r, grng, false));
    }
    // the gauntlet: a ring of hostile-zone stars near the core
    for (i = 0; i < 6; i++) {
      th = i / 6 * S.TAU + grng.range(-0.2, 0.2);
      r = grng.range(250, 390);
      stars.push(makeStar(Math.cos(th) * r, Math.sin(th) * r, grng, true));
    }
    // homeworld: the star farthest from the core
    homeIdx = 0;
    var bd = -1, d;
    for (i = 0; i < stars.length; i++) {
      d = stars[i].x * stars[i].x + stars[i].y * stars[i].y;
      if (d > bd) { bd = d; homeIdx = i; }
    }
    st = stars[homeIdx];
    st.name = S.game.state.planetName || st.name;
    st.visited = true;
    st.planet.type = 'lush'; st.planet.T = 3; st.planet.atmo = 3;
    st.planet.inhabited = true; st.planet.empire = -1; st.planet.price = 12;
    st.planet.pirate = false; st.planet.infested = false;
    // guarantee the homeworld has a neighbor within base warp range: if the
    // nearest star is too far (possible for far-flung field stars), lay a
    // chain of bridge stars toward it so a fresh drive can always leave home
    var ni = -1, nd = 1e9;
    for (i = 0; i < stars.length; i++) {
      if (i === homeIdx || stars[i].zone) continue;
      d = S.dist(st.x, st.y, stars[i].x, stars[i].y);
      if (d < nd) { nd = d; ni = i; }
    }
    if (ni >= 0 && nd > 220) {
      var steps = Math.ceil(nd / 220);
      for (var bs = 1; bs < steps; bs++) {
        stars.push(makeStar(S.lerp(st.x, stars[ni].x, bs / steps), S.lerp(st.y, stars[ni].y, bs / steps), grng, false));
      }
    }
    // 7 alien empires on far-flung lush worlds
    var cands = [];
    for (i = 0; i < stars.length; i++) {
      if (i === homeIdx || stars[i].zone) continue;
      if (Math.sqrt(stars[i].x * stars[i].x + stars[i].y * stars[i].y) < 560) continue;
      cands.push(i);
    }
    var k, j, picked = [];
    for (k = 0; k < 7 && cands.length; k++) {
      // keep empires spread out
      var tries = 0, idx = -1;
      while (tries++ < 30) {
        var c = cands[grng.int(0, cands.length - 1)];
        var ok = true;
        for (j = 0; j < picked.length; j++) {
          if (S.dist(stars[c].x, stars[c].y, stars[picked[j]].x, stars[picked[j]].y) < 380) { ok = false; break; }
        }
        if (S.dist(stars[c].x, stars[c].y, st.x, st.y) < 320) ok = false;
        if (ok) { idx = c; break; }
      }
      if (idx < 0) idx = cands[grng.int(0, cands.length - 1)];
      picked.push(idx);
      var es = stars[idx];
      es.planet.type = 'lush'; es.planet.T = 3; es.planet.atmo = 3;
      es.planet.inhabited = true; es.planet.empire = k;
      es.planet.pirate = false; es.planet.infested = false;
      empires.push({
        name: S.nameGen(grng), color: EMP_COLS[k], star: idx,
        rep: grng.int(42, 58), allied: false,
        dna: S.randomCreature(new S.RNG((seed * 31 + k * 977) >>> 0), { legs: true }),
      });
      cands.splice(cands.indexOf(idx), 1);
    }
    // pirate outposts & infestations on wild worlds
    var pir = 0, inf = 0;
    for (i = 0; i < stars.length && (pir < 5 || inf < 4); i++) {
      var p = stars[i].planet;
      if (p.inhabited || stars[i].zone || starZone(stars[i]) || i === homeIdx) continue;
      if (pir < 5 && p.type === 'barren' && grng.chance(0.55)) {
        p.pirate = true; p.pirN = grng.int(2, 3); p.turretN = grng.int(1, 2); p.crateN = grng.int(4, 6);
        pir++;
      } else if (inf < 4 && (p.type === 'lush' || p.type === 'cold') && grng.chance(0.5)) {
        p.infested = true; p.critterN = grng.int(6, 8);
        inf++;
      }
    }
    // wildlife / flora counts
    for (i = 0; i < stars.length; i++) {
      var pl = stars[i].planet;
      pl.wildN = pl.T >= 1 ? grng.int(2, 3) + pl.T : 0;
      pl.plantN = pl.T >= 1 ? 3 + pl.T * 2 : (pl.type === 'barren' ? 1 : 0);
    }
    // wormholes: 3 pairs bridging distant regions
    var worms = [];
    function wormNear(sIdx, twin) {
      var an = grng.range(0, S.TAU);
      worms.push({
        kind: 'worm', x: stars[sIdx].x + Math.cos(an) * 105, y: stars[sIdx].y + Math.sin(an) * 105,
        name: 'Wormhole', twin: twin, ph: grng.range(0, S.TAU),
      });
    }
    var far = 0; bd = -1;
    for (i = 0; i < stars.length; i++) {
      d = S.dist2(stars[i].x, stars[i].y, st.x, st.y);
      if (d > bd && !stars[i].zone) { bd = d; far = i; }
    }
    var nearHome = homeIdx === 0 ? 1 : 0; bd = 1e18;
    for (i = 0; i < stars.length; i++) {
      if (i === homeIdx) continue;
      d = S.dist2(stars[i].x, stars[i].y, st.x, st.y);
      if (d < bd) { bd = d; nearHome = i; }
    }
    var innerish = 0; bd = 1e18;
    for (i = 0; i < stars.length; i++) {
      if (stars[i].zone) continue;
      d = Math.abs(Math.sqrt(stars[i].x * stars[i].x + stars[i].y * stars[i].y) - 560);
      if (d < bd) { bd = d; innerish = i; }
    }
    var midA = stars.length >> 2, midB = (stars.length * 3) >> 2;
    var base = stars.length;
    wormNear(nearHome, base + 1); wormNear(far, base + 0);        // pair 1
    wormNear(midA, base + 3); wormNear(midB, base + 2);           // pair 2
    wormNear(far === midB ? midA : midB, base + 5); wormNear(innerish, base + 4); // pair 3
    // node list = stars + wormholes + core
    nodes = stars.concat(worms);
    coreIdx = nodes.length;
    nodes.push({ kind: 'core', x: 0, y: 0, name: 'Galactic Core' });
    curNode = homeIdx;
    // ambient dust motes for the map
    galDust = [];
    for (i = 0; i < 40; i++) {
      r = grng.range(120, GAL_R);
      th = grng.range(0, S.TAU);
      galDust.push({ x: Math.cos(th) * r, y: Math.sin(th) * r, s: grng.range(1, 3), ph: grng.range(0, S.TAU) });
    }
    buildGalaxyBg();
  }

  function buildGalaxyBg() {
    var size = 480, half = size / 2;
    var span = (GAL_R + 260) * 2;
    var sc = size / span;
    bgCanvas = document.createElement('canvas');
    bgCanvas.width = size; bgCanvas.height = size;
    var c = bgCanvas.getContext('2d');
    var px, py, wx, wy, r, th, arm, dust, b;
    for (py = 0; py < size; py++) {
      for (px = 0; px < size; px++) {
        wx = (px - half) / sc; wy = (py - half) / sc;
        r = Math.sqrt(wx * wx + wy * wy);
        if (r > GAL_R + 220) continue;
        th = Math.atan2(wy, wx);
        arm = 0.5 + 0.5 * Math.cos(3 * th - r * 0.00345);
        arm = arm * arm;
        dust = S.fbm2(wx * 0.0021 + 9.2, wy * 0.0021 + 3.7, 3);
        b = arm * S.clamp(1.15 - r / (GAL_R + 150), 0, 1) * (0.35 + 0.85 * dust);
        b += Math.max(0, 1 - r / 320) * 0.55; // core bloom
        if (b < 0.05) continue;
        var hue = 222 - Math.max(0, 1 - r / 420) * 32 + dust * 26;
        c.fillStyle = S.hsl(hue, 62, 16 + b * 42, S.clamp(b * 0.8, 0, 0.85));
        c.fillRect(px, py, 1, 1);
      }
    }
    bgCanvas._span = span;
  }

  /* ================================================================
   *  MISSIONS / EMPIRES
   * ================================================================ */
  function giverName(g) { return g < 0 ? 'Homeworld Command' : empires[g].name; }
  function addRep(g, amt) {
    if (g < 0) return;
    var e = empires[g];
    e.rep = S.clamp(e.rep + amt * (1 + 0.5 * tr.spaceCharmBonus), 0, 100);
  }

  function offerMission(g, starIdx) {
    if (missions.length >= 3) { gToast('m3', 3, 'Mission log full (3 max).', '#ffcf7a'); return; }
    var i, m = null, cands = [], grow = S.rand;
    var type = grow.pick(['fetch', 'explore', 'erad', 'explore']);
    if (type === 'erad') {
      for (i = 0; i < stars.length; i++) if (stars[i].planet.infested && stars[i].planet.critterN > 0) cands.push(i);
      if (!cands.length) type = 'explore';
      else {
        var tgt = grow.pick(cands);
        m = { id: nextMid++, type: 'erad', giver: g, star: tgt, need: 0, reward: 550 + grow.int(0, 25) * 10 };
      }
    }
    if (type === 'explore') {
      for (i = 0; i < stars.length; i++) {
        if (stars[i].visited || stars[i].zone || starZone(stars[i]) || i === starIdx) continue;
        cands.push(i);
      }
      if (!cands.length) type = 'fetch';
      else {
        cands.sort(function (a, b) {
          return S.dist2(stars[a].x, stars[a].y, stars[starIdx].x, stars[starIdx].y) -
                 S.dist2(stars[b].x, stars[b].y, stars[starIdx].x, stars[starIdx].y);
        });
        var pickI = cands[grow.int(0, Math.min(9, cands.length - 1))];
        var dd = S.dist(stars[pickI].x, stars[pickI].y, stars[starIdx].x, stars[starIdx].y);
        m = { id: nextMid++, type: 'explore', giver: g, star: pickI, need: 0, reward: Math.round(280 + dd * 0.45) };
      }
    }
    if (type === 'fetch') {
      var need = 10 + grow.int(0, 3) * 5;
      m = { id: nextMid++, type: 'fetch', giver: g, star: starIdx, need: need, reward: need * (stars[starIdx].planet.price + 9) };
    }
    if (!m) return;
    missions.push(m);
    E.toast('Mission accepted: ' + missionLabel(m), '#aee4ff');
    S.audio.sfx('dna');
  }

  function missionLabel(m) {
    if (m.type === 'fetch') return 'Deliver ' + m.need + ' spice to ' + stars[m.star].name;
    if (m.type === 'explore') return 'Survey the ' + stars[m.star].name + ' system';
    return 'Clear the infestation on ' + stars[m.star].name;
  }

  function completeMission(m) {
    money += m.reward;
    addRep(m.giver, 14);
    missions.splice(missions.indexOf(m), 1);
    E.toast('Mission complete! +$' + S.fmt(m.reward), '#9ff09f');
    S.audio.sfx('levelup');
  }

  function checkExplore(starIdx) {
    var i;
    for (i = missions.length - 1; i >= 0; i--) {
      if (missions[i].type === 'explore' && missions[i].star === starIdx) completeMission(missions[i]);
    }
  }
  function checkErad(starIdx) {
    var p = stars[starIdx].planet;
    if (p.critterN > 0) return;
    p.infested = false;
    E.toast('Infestation eradicated on ' + stars[starIdx].name + '!', '#9ff09f');
    var i;
    for (i = missions.length - 1; i >= 0; i--) {
      if (missions[i].type === 'erad' && missions[i].star === starIdx) completeMission(missions[i]);
    }
  }

  /* ================================================================
   *  SYSTEM (PLANET SURFACE) VIEW
   * ================================================================ */
  function groundY(x) {
    var p = sys.p;
    var amp = p.type === 'barren' ? 150 : p.type === 'hot' ? 120 : 90;
    return -(S.fbm2(x * 0.0016 + p.surfOff, 7.7, 4) - 0.5) * 2 * amp;
  }

  function enterSystem(idx) {
    var st = stars[idx];
    if (!st || st.kind !== 'star') return;
    mode = 'system';
    curNode = idx;
    var wasNew = !st.visited;
    st.visited = true;
    var p = st.planet;
    var srng = new S.RNG((seed ^ (idx * 977 + 13)) >>> 0);
    if (!p.wildDna) {
      p.wildDna = [
        S.randomCreature(new S.RNG((seed * 17 + idx * 53) >>> 0), { legs: true }),
        S.randomCreature(new S.RNG((seed * 23 + idx * 71) >>> 0), { legs: true }),
      ];
    }
    sys = {
      star: idx, p: p,
      ship: { x: SW / 2, y: -260, vx: 0, vy: 0, bank: 0, fireCd: 0, thrustT: 0 },
      crates: [], plants: [], wild: [], critters: [], pirates: [], turrets: [],
      bolts: [], wings: [], citizens: [],
      beamOn: false, terraOn: false, beamSfxT: 0, terraFxT: 0, dustT: 0,
    };
    var i, x;
    for (i = 0; i < p.crateN; i++) {
      x = srng.range(140, SW - 140);
      sys.crates.push({ x: x, y: 0, amt: srng.int(4, 8), lift: false, ph: srng.range(0, S.TAU) });
    }
    for (i = 0; i < p.plantN; i++) {
      x = srng.range(90, SW - 90);
      sys.plants.push({ x: x, y: 0, kind: srng.int(0, 2), sc: srng.range(0.75, 1.3), lift: false, ph: srng.range(0, S.TAU) });
    }
    for (i = 0; i < p.wildN; i++) {
      x = srng.range(160, SW - 160);
      sys.wild.push({
        x: x, y: 0, dna: p.wildDna[i % 2], dir: srng.chance(0.5) ? 1 : -1,
        sc: srng.range(0.45, 0.65), t: srng.range(1, 4), phase: srng.range(0, 9), lift: false, walk: 0,
      });
    }
    for (i = 0; i < p.critterN; i++) {
      x = srng.range(200, SW - 200);
      sys.critters.push({ x: x, y: 0, hp: 12, dir: srng.chance(0.5) ? 1 : -1, hopT: srng.range(0, 0.8), spitCd: srng.range(1, 3), lift: false, ph: srng.range(0, S.TAU) });
    }
    for (i = 0; i < p.turretN; i++) {
      x = srng.range(SW * 0.3, SW * 0.7);
      sys.turrets.push({ x: x + i * 160, hp: 46, aim: -Math.PI / 2, cd: srng.range(0.5, 2) });
    }
    for (i = 0; i < p.pirN; i++) spawnPirate(srng.range(200, SW - 200), false);
    if (raid && raid.star === idx) for (i = 0; i < raid.n; i++) spawnPirate(srng.range(300, SW - 300), true);
    // allied wingmen (max 2)
    for (i = 0; i < Math.min(allies.length, 2); i++) {
      sys.wings.push({ emp: allies[i], x: sys.ship.x - 80 - i * 50, y: sys.ship.y - 20, vx: 0, vy: 0, cd: 1, bank: 0 });
    }
    // inhabited city citizens
    if (p.inhabited) {
      var cdna = p.empire < 0 ? playerDna : empires[p.empire].dna;
      for (i = 0; i < 2; i++) {
        sys.citizens.push({ x: p.cityX - 60 + i * 120, dna: cdna, dir: i ? -1 : 1, t: srng.range(1, 3), phase: srng.range(0, 9), walk: 0 });
      }
    }
    E.cam.minZoom = 0.55; E.cam.maxZoom = 1.6;
    E.cam.set(sys.ship.x, sys.ship.y - 40, 0.9);
    E.cam.tzoom = 0.9;
    hoverNode = -1; drag = null; commsOpen = false; tradeOpen = false;
    checkExplore(idx);
    var feats = [];
    if (p.inhabited) feats.push(p.empire < 0 ? 'your homeworld' : 'empire of the ' + empires[p.empire].name);
    if (p.pirate) feats.push('pirate outpost!');
    if (p.infested) feats.push('infested!');
    E.toast(st.name + ' — ' + PTYPE[p.type].name + ' world, T' + p.T + (feats.length ? ' · ' + feats.join(' · ') : ''), '#aee4ff');
    if (wasNew) { money += 25; E.particle({ x: sys.ship.x, y: sys.ship.y - 40, vx: 0, vy: -30, life: 1, size: 7, color: '#ffe98a', type: 'text', text: '+$25 survey' }); S.audio.sfx('coin'); }
  }

  function exitSystem() {
    if (!sys) { mode = 'galaxy'; return; }
    var p = sys.p;
    p.crateN = sys.crates.length;
    p.plantN = sys.plants.length;
    p.wildN = sys.wild.length;
    p.critterN = sys.critters.length;
    p.turretN = sys.turrets.length;
    var n = 0, i;
    for (i = 0; i < sys.pirates.length; i++) if (!sys.pirates[i].raider) n++;
    p.pirN = n;
    sys = null;
    mode = 'galaxy';
    E.cam.minZoom = 0.3; E.cam.maxZoom = 1.8;
    E.cam.set(nodes[curNode].x, nodes[curNode].y, 0.9);
    E.cam.tzoom = 0.9;
    drag = null;
  }

  function spawnPirate(x, raider) {
    sys.pirates.push({
      x: x, y: -300 - S.rr(0, 120), vx: S.rr(-40, 40), vy: 0,
      hp: 34, fireCd: S.rr(1, 2.5), strafe: S.rr(0, S.TAU), raider: !!raider, bank: 0,
    });
  }

  /* ---------- tools ---------- */
  function beamTick(dt) {
    var sh = sys.ship;
    if (energy < 1) { gToast('noe', 4, 'Energy depleted — it recharges over time.', '#ffcf7a'); return; }
    energy = Math.max(0, energy - 3 * dt);
    sys.beamSfxT -= dt;
    if (sys.beamSfxT <= 0) { sys.beamSfxT = 0.55; S.audio.sfx('abduct'); }
    var gy = groundY(sh.x);
    function inBeam(o) {
      var frac = S.clamp((o.y - sh.y) / Math.max(40, gy - sh.y), 0, 1);
      return Math.abs(o.x - sh.x) < S.lerp(24, 85, frac) + 14;
    }
    function lift(o, dt2) {
      o.lift = true;
      o.y = S.approach(o.y, sh.y + 18, 2.2, dt2);
      o.x = S.approach(o.x, sh.x, 3, dt2);
      if (Math.random() < dt2 * 8) E.particle({ x: o.x + S.rr(-8, 8), y: o.y, vx: 0, vy: -40, life: 0.5, size: 2.5, color: '#9fe8ff' });
      return S.dist(o.x, o.y, sh.x, sh.y + 18) < 26;
    }
    var i, o;
    for (i = sys.crates.length - 1; i >= 0; i--) {
      o = sys.crates[i];
      if (!inBeam(o)) { o.lift = false; continue; }
      if (lift(o, dt)) {
        var space = cargoMax() - spice;
        if (space < 1) { gToast('full', 4, 'Cargo hold full! Sell spice at a market.', '#ffcf7a'); o.lift = false; o.falling = true; continue; }
        var take = Math.min(o.amt, space);
        spice += take;
        o.amt -= take;
        if (o.amt <= 0) sys.crates.splice(i, 1);
        else { o.lift = false; o.falling = true; } // remainder drops back down
        E.burst(sh.x, sh.y + 14, '#e8a63f', 10, 90, 3);
        E.particle({ x: sh.x, y: sh.y - 26, vx: 0, vy: -30, life: 0.9, size: 6, color: '#ffe98a', type: 'text', text: '+' + take + ' spice' });
        S.audio.sfx('coin');
      }
    }
    for (i = sys.wild.length - 1; i >= 0; i--) {
      o = sys.wild[i];
      if (!inBeam(o)) { o.lift = false; continue; }
      if (lift(o, dt)) {
        if (lifeC + lifeP >= lifeMax()) { gToast('lfull', 4, 'Specimen bay full.', '#ffcf7a'); o.lift = false; o.falling = true; continue; }
        lifeC++;
        sys.wild.splice(i, 1);
        E.burst(sh.x, sh.y + 14, '#9fe8ff', 12, 100, 3);
        E.particle({ x: sh.x, y: sh.y - 26, vx: 0, vy: -30, life: 0.9, size: 6, color: '#9fe8ff', type: 'text', text: '+1 creature' });
        S.audio.sfx('squish');
      }
    }
    for (i = sys.plants.length - 1; i >= 0; i--) {
      o = sys.plants[i];
      if (!inBeam(o)) { o.lift = false; continue; }
      if (lift(o, dt)) {
        if (lifeC + lifeP >= lifeMax()) { gToast('lfull', 4, 'Specimen bay full.', '#ffcf7a'); o.lift = false; o.falling = true; continue; }
        lifeP++;
        sys.plants.splice(i, 1);
        E.burst(sh.x, sh.y + 14, '#8fd44f', 12, 100, 3);
        E.particle({ x: sh.x, y: sh.y - 26, vx: 0, vy: -30, life: 0.9, size: 6, color: '#b9f09f', type: 'text', text: '+1 flora' });
        S.audio.sfx('eat');
      }
    }
    for (i = sys.critters.length - 1; i >= 0; i--) {
      o = sys.critters[i];
      if (!inBeam(o)) { o.lift = false; continue; }
      if (lift(o, dt)) {
        sys.critters.splice(i, 1);
        sys.p.critterN = sys.critters.length;
        E.burst(sh.x, sh.y + 14, '#c05a8a', 10, 90, 3);
        E.toast('Vermin beamed into the recycler. Yuck.', '#cde7ff');
        S.audio.sfx('squish');
        checkErad(sys.star);
      }
    }
    // hoover spice from own colonies
    for (i = 0; i < sys.p.colonies.length; i++) {
      var col = sys.p.colonies[i];
      if (Math.abs(col.x - sh.x) < 95 && col.stock >= 0.2) {
        var mv = Math.min(col.stock, 6 * dt, cargoMax() - spice);
        if (mv > 0) {
          col.stock -= mv; spice += mv;
          if (Math.random() < dt * 6) {
            E.particle({ x: col.x + S.rr(-10, 10), y: groundY(col.x) - 20, vx: (sh.x - col.x) * 0.6, vy: (sh.y - groundY(col.x)) * 0.9, life: 0.6, size: 3.5, color: '#e8a63f', drag: 0 });
          }
        } else if (cargoMax() - spice < 0.2) gToast('full', 4, 'Cargo hold full! Sell spice at a market.', '#ffcf7a');
      }
    }
  }

  function terraTick(dt) {
    var p = sys.p, sh = sys.ship;
    if (p.T >= 3) { gToast('t3', 4, 'Terrascore already at maximum (T3).', '#cde7ff'); return; }
    if (!p.stable) { gToast('unst', 4, 'Biosphere unstable — seed ' + p.seedNeed + ' more life (tool 4).', '#ffcf7a'); return; }
    if (energy < 1) { gToast('noe', 4, 'Energy depleted — it recharges over time.', '#ffcf7a'); return; }
    energy = Math.max(0, energy - 4.5 * dt);
    p.terraProg = (p.terraProg || 0) + dt * 0.055 * (1 + 0.4 * upg.terra);
    sys.terraFxT -= dt;
    if (sys.terraFxT <= 0) {
      sys.terraFxT = 0.1;
      var gy = groundY(sh.x + S.rr(-60, 60));
      E.particle({ x: sh.x + S.rr(-60, 60), y: gy, vx: S.rr(-8, 8), vy: S.rr(-60, -30), life: S.rr(0.5, 1.1), size: S.rr(2, 4.5), color: '#8fe89f', drag: 0.8 });
    }
    if (p.terraProg >= 1) {
      p.terraProg = 0;
      p.T++;
      p.stable = false;
      p.seedNeed = 2;
      E.toast('TERRASCORE RAISED to T' + p.T + '! Seed 2 life samples to stabilize.', '#9ff09f');
      S.audio.sfx('levelup');
      E.shake(4);
      var k;
      for (k = 0; k < 26; k++) {
        E.particle({ x: S.rr(0, SW), y: groundY(S.rr(0, SW)) - S.rr(0, 200), vx: 0, vy: S.rr(-40, -10), life: S.rr(0.8, 1.6), size: S.rr(3, 7), color: k % 2 ? '#8fe89f' : '#9fe8ff', type: k % 3 ? 'circle' : 'ring' });
      }
    }
  }

  function dropSeed() {
    var p = sys.p, sh = sys.ship;
    if (lifeC + lifeP <= 0) { gToast('nolife', 3, 'No life samples! Abduct creatures & plants (tool 1).', '#ffcf7a'); S.audio.sfx('error'); return; }
    if (p.T < 1) { gToast('t0', 3, 'Nothing survives at T0 — terraform first (tool 3).', '#ffcf7a'); S.audio.sfx('error'); return; }
    var dropPlant = lifeP > 0 && (lifeC === 0 || Math.random() < 0.55);
    if (dropPlant) {
      lifeP--;
      sys.plants.push({ x: sh.x, y: sh.y + 20, kind: S.ri(0, 2), sc: S.rr(0.8, 1.2), lift: false, ph: S.rr(0, S.TAU), falling: true });
    } else {
      lifeC--;
      var w = { x: sh.x, y: sh.y + 20, dna: p.wildDna[S.ri(0, 1)], dir: S.rand.chance(0.5) ? 1 : -1, sc: S.rr(0.45, 0.62), t: 2, phase: S.rr(0, 9), lift: false, walk: 0, falling: true };
      sys.wild.push(w);
    }
    S.audio.sfx('splash');
    E.burst(sh.x, sh.y + 22, '#b9f09f', 8, 70, 3);
    if (!p.stable) {
      p.seedNeed--;
      if (p.seedNeed <= 0) {
        p.stable = true;
        E.toast('Biosphere stabilized at T' + p.T + '! Colonies allowed: ' + p.T, '#9ff09f');
        S.audio.sfx('friend');
      } else {
        E.toast('Life takes root... ' + p.seedNeed + ' more sample(s) needed.', '#cde7ff');
      }
    }
  }

  function colonyCost() { return price$(550); }
  function placeColony() {
    var p = sys.p, sh = sys.ship;
    if (p.inhabited) { gToast('inh', 3, 'This world is already claimed by an empire.', '#ffcf7a'); S.audio.sfx('error'); return; }
    if (p.T < 1) { gToast('ct0', 3, 'Terrascore too low — terraform to T1 first (tool 3).', '#ffcf7a'); S.audio.sfx('error'); return; }
    if (!p.stable) { gToast('cunst', 3, 'Biosphere unstable — seed life first (tool 4).', '#ffcf7a'); S.audio.sfx('error'); return; }
    if (p.colonies.length >= p.T) { gToast('cmax', 3, 'Colony limit reached for T' + p.T + ' — raise the Terrascore.', '#ffcf7a'); S.audio.sfx('error'); return; }
    if (money < colonyCost()) { gToast('cmoney', 3, 'Need $' + S.fmt(colonyCost()) + ' for a colony pod.', '#ffcf7a'); S.audio.sfx('error'); return; }
    money -= colonyCost();
    p.colonies.push({ x: S.clamp(sh.x, 100, SW - 100), stock: 0, dropT: 1 });
    E.toast('Colony founded on ' + stars[sys.star].name + '! It brews spice over time.', '#9ff09f');
    S.audio.sfx('build');
    E.burst(sh.x, groundY(sh.x), '#9fe8ff', 16, 130, 4);
  }

  function tryComms() {
    var p = sys.p;
    if (p.inhabited || p.colonies.length) {
      commsOpen = !commsOpen;
      tradeOpen = false;
      if (commsOpen) S.audio.sfx('sing');
    } else {
      gToast('noans', 3, 'Only wind answers your hails...', '#cde7ff');
      S.audio.sfx('error');
    }
  }

  function fireLaser(w) {
    var sh = sys.ship;
    if (energy < 1) { gToast('noe', 4, 'Energy depleted!', '#ffcf7a'); return; }
    energy = Math.max(0, energy - 0.8);
    sh.fireCd = 0.3 - upg.laser * 0.035;
    var a = S.angleTo(sh.x, sh.y + 8, w.x, w.y);
    sys.bolts.push({ x: sh.x + Math.cos(a) * 30, y: sh.y + 8 + Math.sin(a) * 30, vx: Math.cos(a) * 720, vy: Math.sin(a) * 720, life: 0.9, dmg: laserDmg(), from: 'p', col: '#8affc8' });
    S.audio.sfx('laser');
  }

  /* ---------- system update ---------- */
  function killPirate(pi, idx) {
    E.burst(pi.x, pi.y, '#ff8a4a', 22, 170, 5);
    E.particle({ x: pi.x, y: pi.y, vx: 0, vy: 0, life: 0.6, size: 30, color: '#ffd9a0', type: 'ring' });
    S.audio.sfx('explosion');
    E.shake(3);
    var loot = S.ri(40, 90);
    money += loot;
    E.particle({ x: pi.x, y: pi.y - 20, vx: 0, vy: -34, life: 1, size: 7, color: '#ffe98a', type: 'text', text: '+$' + loot });
    sys.crates.push({ x: S.clamp(pi.x, 80, SW - 80), y: pi.y, amt: S.ri(4, 8), lift: false, ph: 0, falling: true });
    var wasRaider = pi.raider;
    sys.pirates.splice(idx, 1);
    if (wasRaider && raid && raid.star === sys.star) {
      var left = 0, i;
      for (i = 0; i < sys.pirates.length; i++) if (sys.pirates[i].raider) left++;
      if (left === 0) {
        raid = null;
        money += 150;
        E.toast('Raid repelled! +$150 salvage bonus.', '#9ff09f');
        S.audio.sfx('levelup');
      }
    }
  }

  function updateSystem(dt) {
    var sh = sys.ship, p = sys.p, i, o, gy;
    // steering: saucer chases the mouse
    var w = E.mouseWorld();
    var tx = S.clamp(w.x, 40, SW - 40);
    var ty = S.clamp(w.y, SKY_TOP, groundY(w.x) - 42);
    if (modalOpen()) { tx = sh.x; ty = sh.y; }
    var maxV = 340;
    var dvx = S.clamp((tx - sh.x) * 3.2, -maxV, maxV);
    var dvy = S.clamp((ty - sh.y) * 3.2, -maxV, maxV);
    sh.vx = S.approach(sh.vx, dvx, 4, dt);
    sh.vy = S.approach(sh.vy, dvy, 4, dt);
    sh.x = S.clamp(sh.x + sh.vx * dt, 40, SW - 40);
    sh.y = S.clamp(sh.y + sh.vy * dt, SKY_TOP, groundY(sh.x) - 40);
    sh.bank = S.approach(sh.bank, S.clamp(sh.vx / maxV, -1, 1) * 0.36, 6, dt);
    sh.fireCd = Math.max(0, sh.fireCd - dt);
    sh.thrustT -= dt;
    if (sh.thrustT <= 0 && Math.abs(sh.vx) + Math.abs(sh.vy) > 300) { sh.thrustT = 1.1; S.audio.sfx('thrust'); }
    // engine sparkle
    sys.dustT -= dt;
    if (sys.dustT <= 0) {
      sys.dustT = 0.08;
      E.particle({ x: sh.x - Math.sin(sh.bank) * 10 + S.rr(-12, 12), y: sh.y + 16, vx: -sh.vx * 0.15 + S.rr(-8, 8), vy: 30 + S.rr(0, 20), life: 0.45, size: S.rr(1.5, 3.2), color: S.withAlpha('#9fe8ff', 0.8), drag: 1 });
    }
    // atmosphere eases toward T
    p.atmo = S.approach(p.atmo, p.T, 0.5, dt);
    // wildlife wanders
    for (i = 0; i < sys.wild.length; i++) {
      o = sys.wild[i];
      if (o.lift && !sys.beamOn) { o.lift = false; o.falling = true; }
      if (o.lift) { o.walk = 0; continue; }
      gy = groundY(o.x);
      if (o.falling) { o.y += 220 * dt; if (o.y >= gy) { o.y = gy; o.falling = false; E.burst(o.x, gy, '#b9f09f', 6, 60, 2.5); } continue; }
      o.y = gy;
      o.t -= dt;
      if (o.t <= 0) { o.t = S.rr(1.5, 4); if (S.rand.chance(0.4)) o.dir = -o.dir; o.moving = S.rand.chance(0.7); }
      if (o.moving) {
        o.x += o.dir * 26 * dt;
        o.phase += dt * 5;
        o.walk = S.approach(o.walk, 1, 5, dt);
        if (o.x < 60 || o.x > SW - 60) o.dir = -o.dir;
      } else o.walk = S.approach(o.walk, 0, 5, dt);
    }
    // plants settle
    for (i = 0; i < sys.plants.length; i++) {
      o = sys.plants[i];
      if (o.lift && !sys.beamOn) { o.lift = false; o.falling = true; }
      if (o.lift) continue;
      gy = groundY(o.x);
      if (o.falling) { o.y += 220 * dt; if (o.y >= gy) { o.y = gy; o.falling = false; E.burst(o.x, gy, '#8fd44f', 6, 60, 2.5); } }
      else o.y = gy;
    }
    // crates settle
    for (i = 0; i < sys.crates.length; i++) {
      o = sys.crates[i];
      if (o.lift && !sys.beamOn) { o.lift = false; o.falling = true; }
      if (o.lift) continue;
      gy = groundY(o.x);
      if (o.falling) { o.y += 260 * dt; if (o.y >= gy) { o.y = gy; o.falling = false; } }
      else o.y = gy;
    }
    // critters hop & spit
    for (i = 0; i < sys.critters.length; i++) {
      o = sys.critters[i];
      if (o.lift && !sys.beamOn) o.lift = false;
      if (o.lift) continue;
      gy = groundY(o.x);
      o.hopT -= dt;
      if (o.hopT <= 0) { o.hopT = S.rr(0.5, 1.2); o.vy = -S.rr(60, 120); if (S.rand.chance(0.3)) o.dir = -o.dir; }
      o.vy = (o.vy || 0) + 360 * dt;
      o.y = Math.min(gy, (o.y || gy) + o.vy * dt);
      o.x = S.clamp(o.x + o.dir * 42 * dt, 60, SW - 60);
      o.spitCd -= dt;
      if (o.spitCd <= 0 && S.dist(o.x, o.y, sh.x, sh.y) < 260) {
        o.spitCd = S.rr(2.2, 3.4);
        var sa = S.angleTo(o.x, o.y - 8, sh.x, sh.y);
        sys.bolts.push({ x: o.x, y: o.y - 8, vx: Math.cos(sa) * 260, vy: Math.sin(sa) * 260, life: 1.4, dmg: enemyDmg(3), from: 'e', col: '#c05a8a' });
        S.audio.sfx('bite');
      }
    }
    // turrets
    for (i = 0; i < sys.turrets.length; i++) {
      o = sys.turrets[i];
      var ty2 = groundY(o.x) - 34;
      var d = S.dist(o.x, ty2, sh.x, sh.y);
      if (d < 500) {
        o.aim = S.angleLerp(o.aim, S.angleTo(o.x, ty2, sh.x, sh.y), 1 - Math.exp(-3 * dt));
        o.cd -= dt;
        if (o.cd <= 0) {
          o.cd = 1.7;
          sys.bolts.push({ x: o.x + Math.cos(o.aim) * 22, y: ty2 + Math.sin(o.aim) * 22, vx: Math.cos(o.aim) * 330, vy: Math.sin(o.aim) * 330, life: 1.8, dmg: enemyDmg(6), from: 'e', col: '#ff6a5a' });
          S.audio.sfx('laser');
        }
      }
    }
    // pirates
    for (i = 0; i < sys.pirates.length; i++) {
      o = sys.pirates[i];
      o.strafe += dt * 1.4;
      var px = sh.x + Math.cos(o.strafe) * 190;
      var py = sh.y - 70 + Math.sin(o.strafe * 0.7) * 50;
      py = S.clamp(py, SKY_TOP, groundY(px) - 60);
      o.vx = S.approach(o.vx, S.clamp((px - o.x) * 2.4, -260, 260), 3, dt);
      o.vy = S.approach(o.vy, S.clamp((py - o.y) * 2.4, -260, 260), 3, dt);
      o.x += o.vx * dt; o.y += o.vy * dt;
      o.bank = S.approach(o.bank, S.clamp(o.vx / 260, -1, 1) * 0.3, 5, dt);
      o.fireCd -= dt;
      if (o.fireCd <= 0 && S.dist(o.x, o.y, sh.x, sh.y) < 420) {
        o.fireCd = S.rr(1.4, 2);
        var pa = S.angleTo(o.x, o.y, sh.x, sh.y) + S.rr(-0.08, 0.08);
        sys.bolts.push({ x: o.x + Math.cos(pa) * 24, y: o.y + Math.sin(pa) * 24, vx: Math.cos(pa) * 380, vy: Math.sin(pa) * 380, life: 1.5, dmg: enemyDmg(7), from: 'e', col: '#ff6a5a' });
        S.audio.sfx('laser');
      }
    }
    // wingmen escort & shoot
    for (i = 0; i < sys.wings.length; i++) {
      o = sys.wings[i];
      var wx = sh.x - 85 - i * 55 + Math.sin(E.time * 1.4 + i) * 8;
      var wy = sh.y - 26 + Math.cos(E.time * 1.1 + i * 2) * 8;
      o.vx = S.approach(o.vx, S.clamp((wx - o.x) * 3, -320, 320), 4, dt);
      o.vy = S.approach(o.vy, S.clamp((wy - o.y) * 3, -320, 320), 4, dt);
      o.x += o.vx * dt; o.y += o.vy * dt;
      o.bank = S.approach(o.bank, S.clamp(o.vx / 320, -1, 1) * 0.3, 5, dt);
      o.cd -= dt;
      if (o.cd <= 0) {
        var bt = null, bdd = 430 * 430, j2, dd2;
        for (j2 = 0; j2 < sys.pirates.length; j2++) {
          dd2 = S.dist2(o.x, o.y, sys.pirates[j2].x, sys.pirates[j2].y);
          if (dd2 < bdd) { bdd = dd2; bt = sys.pirates[j2]; }
        }
        if (bt) {
          o.cd = 0.85;
          var ba = S.angleTo(o.x, o.y, bt.x, bt.y);
          sys.bolts.push({ x: o.x + Math.cos(ba) * 22, y: o.y + Math.sin(ba) * 22, vx: Math.cos(ba) * 600, vy: Math.sin(ba) * 600, life: 0.9, dmg: 8, from: 'p', col: '#ffe98a' });
          S.audio.sfx('laser');
        } else o.cd = 0.4;
      }
    }
    // citizens stroll near their city
    for (i = 0; i < sys.citizens.length; i++) {
      o = sys.citizens[i];
      o.t -= dt;
      if (o.t <= 0) { o.t = S.rr(2, 4); o.moving = S.rand.chance(0.6); if (S.rand.chance(0.5)) o.dir = -o.dir; }
      if (o.moving) {
        o.x = S.clamp(o.x + o.dir * 20 * dt, p.cityX - 150, p.cityX + 150);
        o.phase += dt * 5;
        o.walk = S.approach(o.walk, 1, 5, dt);
      } else o.walk = S.approach(o.walk, 0, 5, dt);
    }
    // bolts
    for (i = sys.bolts.length - 1; i >= 0; i--) {
      o = sys.bolts[i];
      o.life -= dt;
      o.x += o.vx * dt; o.y += o.vy * dt;
      var dead = o.life <= 0 || o.y > groundY(o.x);
      if (o.y > groundY(o.x)) E.burst(o.x, groundY(o.x), o.col, 5, 60, 2);
      if (!dead && o.from === 'p') {
        var j, t2;
        for (j = sys.pirates.length - 1; j >= 0; j--) {
          t2 = sys.pirates[j];
          if (S.dist(o.x, o.y, t2.x, t2.y) < 30) {
            t2.hp -= o.dmg; dead = true;
            E.burst(o.x, o.y, '#ffb35c', 6, 80, 2.5);
            if (t2.hp <= 0) killPirate(t2, j);
            break;
          }
        }
        if (!dead) for (j = sys.turrets.length - 1; j >= 0; j--) {
          t2 = sys.turrets[j];
          if (S.dist(o.x, o.y, t2.x, groundY(t2.x) - 30) < 30) {
            t2.hp -= o.dmg; dead = true;
            E.burst(o.x, o.y, '#ffb35c', 6, 80, 2.5);
            if (t2.hp <= 0) {
              E.burst(t2.x, groundY(t2.x) - 26, '#ff8a4a', 18, 150, 5);
              S.audio.sfx('explosion');
              sys.turrets.splice(j, 1);
              money += 60;
              E.particle({ x: t2.x, y: groundY(t2.x) - 50, vx: 0, vy: -30, life: 1, size: 7, color: '#ffe98a', type: 'text', text: '+$60' });
            }
            break;
          }
        }
        if (!dead) for (j = sys.critters.length - 1; j >= 0; j--) {
          t2 = sys.critters[j];
          if (S.dist(o.x, o.y, t2.x, t2.y - 8) < 20) {
            t2.hp -= o.dmg; dead = true;
            E.burst(o.x, o.y, '#c05a8a', 6, 70, 2.5);
            if (t2.hp <= 0) {
              E.burst(t2.x, t2.y, '#c05a8a', 12, 100, 3);
              S.audio.sfx('squish');
              sys.critters.splice(j, 1);
              sys.p.critterN = sys.critters.length;
              checkErad(sys.star);
            }
            break;
          }
        }
      } else if (!dead && o.from === 'e') {
        if (S.dist(o.x, o.y, sh.x, sh.y) < 34) {
          hurtShip(o.dmg);
          dead = true;
          E.burst(o.x, o.y, '#9fe8ff', 8, 90, 3);
        }
      }
      if (dead) sys.bolts.splice(i, 1);
    }
    // ambush timer while hauling valuable cargo
    if (spice >= 12 && sys.star !== homeIdx && !p.inhabited) {
      ambushT -= dt;
      if (ambushT <= 0) {
        ambushT = S.rr(55, 90);
        var n2 = S.ri(1, 2), k2;
        for (k2 = 0; k2 < n2; k2++) spawnPirate(S.clamp(sh.x + S.rr(-500, 500), 100, SW - 100), false);
        E.toast('Pirate saucers inbound — they smell spice!', '#ff9a9a');
        S.audio.sfx('horn');
      }
    }
    // camera
    E.cam.follow(sh.x, sh.y - 30);
    var halfW = E.W / (2 * E.cam.zoom), halfH = E.H / (2 * E.cam.zoom);
    E.cam.tx = S.clamp(E.cam.tx, Math.min(halfW, SW / 2), Math.max(SW - halfW, SW / 2));
    E.cam.ty = S.clamp(E.cam.ty, SKY_TOP + halfH * 0.4, 120);
  }

  /* ================================================================
   *  GALAXY UPDATE
   * ================================================================ */
  function nodeAt(w) {
    var i, best = -1, bd = 30 / E.cam.zoom + 14;
    for (i = 0; i < nodes.length; i++) {
      var d = S.dist(w.x, w.y, nodes[i].x, nodes[i].y);
      var rr2 = nodes[i].kind === 'core' ? 60 : bd;
      if (d < rr2) { best = i; bd = Math.min(bd, d); }
    }
    return best;
  }

  function tryJump(idx) {
    if (warp || idx === curNode) return;
    var from = nodes[curNode], to = nodes[idx];
    var d = S.dist(from.x, from.y, to.x, to.y);
    if (d > jumpRange()) { gToast('rng', 2.5, 'Out of warp range — upgrade your drive or hop closer.', '#ffcf7a'); S.audio.sfx('error'); return; }
    if (inZone(to) && upg.drive < 3) {
      gToast('drv', 3, 'The core zone tears apart ships without a Lv3 Warp Drive!', '#ff9a9a');
      S.audio.sfx('error');
      return;
    }
    var cost = Math.round(8 + d * 0.015);
    if (energy < cost) { gToast('je', 3, 'Not enough energy (' + cost + ' needed) — it recharges over time.', '#ffcf7a'); S.audio.sfx('error'); return; }
    energy -= cost;
    warp = { from: curNode, to: idx, t: 0, dur: 0.7, via: false };
    S.audio.sfx('warp');
    S.audio.sfx('thrust');
  }

  function updateGalaxy(dt) {
    var i;
    if (warp) {
      warp.t += dt;
      var f = nodes[warp.from], t = nodes[warp.to];
      var k = S.easeInOut(warp.t / warp.dur);
      var wx = S.lerp(f.x, t.x, k), wy = S.lerp(f.y, t.y, k);
      E.cam.follow(wx, wy);
      if (Math.random() < dt * 40) {
        var a = S.angleTo(f.x, f.y, t.x, t.y);
        E.particle({ x: wx - Math.cos(a) * 14, y: wy - Math.sin(a) * 14, vx: -Math.cos(a) * 160 + S.rr(-30, 30), vy: -Math.sin(a) * 160 + S.rr(-30, 30), life: 0.5, size: S.rr(2, 4), color: '#9fe8ff', drag: 0 });
      }
      if (warp.t >= warp.dur) {
        curNode = warp.to;
        var wasVia = warp.via;
        warp = null;
        var n = nodes[curNode];
        E.burst(n.x, n.y, '#9fe8ff', 14, 120, 4);
        if (n.kind === 'star') {
          n.visited = true;
          if (raid && raid.star === curNode) E.toast('The raiders are here — enter the system and fight!', '#ff9a9a');
        } else if (n.kind === 'worm' && !wasVia) {
          var tw = nodes[n.twin];
          warp = { from: curNode, to: n.twin, t: 0, dur: 0.55, via: true };
          E.toast('Wormhole transit!', '#d8b9ff');
          S.audio.sfx('warp');
          E.shake(5);
          E.particle({ x: tw.x, y: tw.y, vx: 0, vy: 0, life: 0.8, size: 46, color: '#b98aff', type: 'ring' });
        } else if (n.kind === 'core') {
          startWin();
        }
      }
    } else if (!winning) {
      // keyboard pan
      var pan = 440 / E.cam.zoom * dt;
      if (E.key('KeyW') || E.key('ArrowUp')) E.cam.ty -= pan;
      if (E.key('KeyS') || E.key('ArrowDown')) E.cam.ty += pan;
      if (E.key('KeyA') || E.key('ArrowLeft')) E.cam.tx -= pan;
      if (E.key('KeyD') || E.key('ArrowRight')) E.cam.tx += pan;
      E.cam.tx = S.clamp(E.cam.tx, -GAL_R - 260, GAL_R + 260);
      E.cam.ty = S.clamp(E.cam.ty, -GAL_R - 260, GAL_R + 260);
    }
    // ambient core swirl sparks
    if (Math.random() < dt * 6) {
      var ca = S.rr(0, S.TAU), cr = S.rr(20, 110);
      E.particle({ x: Math.cos(ca) * cr, y: Math.sin(ca) * cr, vx: -Math.sin(ca) * 40, vy: Math.cos(ca) * 40, life: S.rr(0.6, 1.4), size: S.rr(2, 4), color: S.hsl(S.rr(190, 260), 85, 70), drag: 0 });
    }
  }

  /* ================================================================
   *  SHARED UPDATE (timers, economy, gauntlet, win/lose)
   * ================================================================ */
  function startWin() {
    if (winning) return;
    winning = true; winT = 0; fwT = 0;
    commsOpen = tradeOpen = upgOpen = helpOpen = menuOpen = false;
    if (mode === 'system') exitSystem();
    curNode = coreIdx;
    warp = null;
    E.cam.follow(0, 0);
    E.cam.tzoom = 1.35;
    E.toast('THE GALACTIC CORE AWAKENS...', '#ffe98a');
    S.audio.sfx('levelup');
    S.audio.sfx('warp');
  }

  function update(dt) {
    simDt = dt;
    hintT += dt;
    invulnT = Math.max(0, invulnT - dt);
    shieldFlash = Math.max(0, shieldFlash - dt);
    // dev cheat: run the normal victory path immediately
    if (E.keyPressed('KeyK') && !winning) startWin();
    if (E.keyPressed('Escape')) { commsOpen = tradeOpen = upgOpen = helpOpen = menuOpen = false; }
    if (winning) {
      winT += dt;
      fwT -= dt;
      if (fwT <= 0) {
        fwT = 0.16;
        var fa = S.rr(0, S.TAU), fr = S.rr(40, 320);
        E.burst(Math.cos(fa) * fr, Math.sin(fa) * fr, S.hsl(S.rr(0, 360), 90, 65), 16, 170, 5);
        E.particle({ x: Math.cos(fa) * fr, y: Math.sin(fa) * fr, vx: 0, vy: 0, life: 0.8, size: 28, color: '#fff', type: 'ring' });
        if (Math.random() < 0.35) S.audio.sfx('coin');
      }
      E.cam.follow(0, 0);
      if (winT > 4.4 && !completed) {
        completed = true;
        S.game.completeStage('space', {});
      }
      E.updateParticles(dt);
      return;
    }
    // regen
    energy = Math.min(energyMax(), energy + (3 + upg.energy * 1.4) * dt);
    if (E.time - lastHurtT > 5 && hull < hullMax()) hull = Math.min(hullMax(), hull + 2 * dt);
    // colonies brew spice everywhere
    var i, j, p2;
    for (i = 0; i < stars.length; i++) {
      p2 = stars[i].planet;
      for (j = 0; j < p2.colonies.length; j++) {
        var col = p2.colonies[j];
        col.dropT = Math.max(0, (col.dropT || 0) - dt);
        col.stock = Math.min(30, col.stock + 0.32 * dt);
      }
    }
    // gauntlet damage while inside the red zone
    if (inZone(nodes[curNode]) && !warp) {
      hull -= zoneDps() * dt;
      lastHurtT = E.time;
      zoneWarnT += dt;
      if (Math.random() < dt * 8) {
        var n = nodes[curNode];
        var zx = mode === 'system' && sys ? sys.ship.x : n.x, zy = mode === 'system' && sys ? sys.ship.y : n.y;
        E.particle({ x: zx + S.rr(-30, 30), y: zy + S.rr(-24, 24), vx: S.rr(-60, 60), vy: S.rr(-60, 60), life: 0.4, size: S.rr(2, 4), color: '#ff6a5a', drag: 1 });
      }
      gToast('zone', 6, 'HOSTILE TERRITORY — hull ' + zoneDps().toFixed(1) + '/s. Shields & allies help!', '#ff9a9a');
      if (hull <= 0) { shipDown(); return; }
    } else zoneWarnT = 0;
    // pirate raid event
    var colonyCount = 0;
    for (i = 0; i < stars.length; i++) colonyCount += stars[i].planet.colonies.length;
    if (!raid && colonyCount > 0) {
      raidTimer -= dt;
      if (raidTimer <= 0) {
        raidTimer = S.rr(80, 120);
        var cands = [];
        for (i = 0; i < stars.length; i++) if (stars[i].planet.colonies.length && i !== (mode === 'system' && sys ? sys.star : -1)) cands.push(i);
        if (!cands.length) for (i = 0; i < stars.length; i++) if (stars[i].planet.colonies.length) cands.push(i);
        if (cands.length) {
          raid = { star: S.rpick(cands), t: 42, n: 3 };
          E.toast('PIRATE RAID on your colony at ' + stars[raid.star].name + '! Defend it!', '#ff9a9a');
          S.audio.sfx('horn');
          E.shake(4);
        }
      }
    }
    if (raid) {
      raid.t -= dt;
      if (raid.t <= 0) {
        var lostAny = false;
        p2 = stars[raid.star].planet;
        for (j = 0; j < p2.colonies.length; j++) { if (p2.colonies[j].stock > 1) lostAny = true; p2.colonies[j].stock = 0; }
        E.toast('Pirates plundered ' + stars[raid.star].name + (lostAny ? ' — colony spice stolen!' : '.'), '#ff9a9a');
        S.audio.sfx('angry');
        raid = null;
      } else if (mode === 'system' && sys && sys.star === raid.star) {
        var have = 0;
        for (i = 0; i < sys.pirates.length; i++) if (sys.pirates[i].raider) have++;
        if (have === 0 && raid.t > 2) { for (i = 0; i < raid.n; i++) spawnPirate(S.rr(300, SW - 300), true); }
      }
    }
    if (mode === 'system') updateSystem(dt);
    else updateGalaxy(dt);
    if (hull <= 0) shipDown();   // deferred so entity loops never see a torn-down sys
    E.updateParticles(dt);
  }

  /* ================================================================
   *  DRAW — shared bits
   * ================================================================ */
  function drawSaucer(c, x, y, o) {
    o = o || {};
    var sc = o.scale || 1;
    var col = o.col || '#8fa8bd';
    var t = E.time;
    c.save();
    c.translate(x, y);
    c.rotate(o.bank || 0);
    c.scale(sc, sc);
    if (o.evil) {
      // pirate hull: angular, dark
      c.fillStyle = '#3a2f42';
      c.strokeStyle = S.shade('#3a2f42', -0.45); c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(-42, 2); c.lineTo(-18, -10); c.lineTo(18, -10); c.lineTo(42, 2);
      c.lineTo(24, 12); c.lineTo(-24, 12); c.closePath();
      c.fill(); c.stroke();
      c.fillStyle = '#241c2e';
      c.beginPath(); c.moveTo(-50, 4); c.lineTo(-38, -4); c.lineTo(-32, 6); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(50, 4); c.lineTo(38, -4); c.lineTo(32, 6); c.closePath(); c.fill();
      var rp = 0.5 + Math.sin(t * 6 + (o.ph || 0)) * 0.5;
      c.fillStyle = S.withAlpha('#ff5a4a', 0.5 + rp * 0.5);
      c.beginPath(); c.arc(0, -12, 6, 0, S.TAU); c.fill();
      c.fillStyle = '#ff9a8a';
      c.beginPath(); c.arc(0, -12, 2.6, 0, S.TAU); c.fill();
    } else {
      // engine glow
      var gg = c.createRadialGradient(0, 14, 2, 0, 14, 26);
      gg.addColorStop(0, S.withAlpha('#9fe8ff', 0.55 + Math.sin(t * 9) * 0.12));
      gg.addColorStop(1, 'rgba(159,232,255,0)');
      c.fillStyle = gg;
      c.beginPath(); c.arc(0, 14, 26, 0, S.TAU); c.fill();
      // hull
      var hg = c.createLinearGradient(0, -10, 0, 14);
      hg.addColorStop(0, S.shade(col, 0.4));
      hg.addColorStop(0.55, col);
      hg.addColorStop(1, S.shade(col, -0.3));
      c.fillStyle = hg;
      c.strokeStyle = S.shade(col, -0.45); c.lineWidth = 2.4;
      c.beginPath(); c.ellipse(0, 2, 46, 14, 0, 0, S.TAU); c.fill(); c.stroke();
      // belly stripe in the player's species color
      c.fillStyle = S.withAlpha(o.stripe || '#78b74f', 0.85);
      c.beginPath(); c.ellipse(0, 7, 34, 6, 0, 0, Math.PI); c.fill();
      // running lights
      var li;
      for (li = -1; li <= 1; li++) {
        var lp = 0.5 + Math.sin(t * 5 + li * 2.1) * 0.5;
        c.fillStyle = S.withAlpha('#ffe98a', 0.35 + lp * 0.65);
        c.beginPath(); c.arc(li * 26, 6, 3, 0, S.TAU); c.fill();
      }
      // glass dome with the pilot inside
      c.save();
      c.beginPath(); c.arc(0, -4, 17, Math.PI, 0); c.closePath();
      c.clip();
      c.fillStyle = 'rgba(140,210,255,0.28)';
      c.fillRect(-18, -22, 36, 20);
      if (o.dna) S.drawCreature(c, o.dna, { x: 0, y: -2, scale: 0.24, t: t, shadow: false, walk: 0 });
      c.restore();
      c.strokeStyle = 'rgba(210,240,255,0.75)'; c.lineWidth = 2;
      c.beginPath(); c.arc(0, -4, 17, Math.PI, 0); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1.4;
      c.beginPath(); c.arc(-4, -8, 10, Math.PI * 1.15, Math.PI * 1.6); c.stroke();
    }
    c.restore();
  }

  function drawPlantShape(c, o, p) {
    var t = E.time, sw = Math.sin(t * 1.6 + o.ph) * 0.06;
    c.save();
    c.translate(o.x, o.y);
    c.rotate(sw);
    c.scale(o.sc, o.sc);
    var kind = o.kind, ty = p.type;
    if (ty === 'hot' && !o.lift) kind = 0;
    if (kind === 0) { // spire cactus / obsidian shard
      var cc = ty === 'hot' ? '#7a4a3a' : ty === 'cold' ? '#8ab8d8' : '#5a9e4a';
      c.fillStyle = cc; c.strokeStyle = S.shade(cc, -0.4); c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-8, 0); c.quadraticCurveTo(-6, -34, 0, -42); c.quadraticCurveTo(6, -34, 8, 0);
      c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-4, -16); c.quadraticCurveTo(-16, -20, -18, -32); c.lineWidth = 5; c.strokeStyle = cc; c.stroke();
    } else if (kind === 1) { // puff tree
      var tc = ty === 'cold' ? '#b8d8ec' : ty === 'hot' ? '#c07040' : '#6ab04f';
      c.strokeStyle = '#7a5a3c'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -26); c.stroke();
      c.lineCap = 'butt';
      var g = c.createRadialGradient(-4, -36, 3, 0, -32, 20);
      g.addColorStop(0, S.shade(tc, 0.35)); g.addColorStop(1, S.shade(tc, -0.15));
      c.fillStyle = g; c.strokeStyle = S.shade(tc, -0.4); c.lineWidth = 2;
      c.beginPath();
      c.arc(-9, -30, 10, 0, S.TAU); c.arc(9, -30, 10, 0, S.TAU); c.arc(0, -40, 12, 0, S.TAU);
      c.fill(); c.stroke();
    } else { // glow bulb
      c.strokeStyle = '#5a7a4c'; c.lineWidth = 3.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(4, -14, 0, -24); c.stroke();
      c.lineCap = 'butt';
      var glow = 0.6 + Math.sin(t * 3 + o.ph) * 0.4;
      var g2 = c.createRadialGradient(0, -28, 1, 0, -28, 13);
      g2.addColorStop(0, 'rgba(180,255,220,' + (0.8 * glow) + ')');
      g2.addColorStop(1, 'rgba(180,255,220,0)');
      c.fillStyle = g2;
      c.beginPath(); c.arc(0, -28, 13, 0, S.TAU); c.fill();
      c.fillStyle = '#9fe8c8'; c.strokeStyle = '#4a8a6a'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(0, -28, 5.5, 0, S.TAU); c.fill(); c.stroke();
    }
    c.restore();
  }

  function drawCritter(c, o) {
    var t = E.time;
    c.save();
    c.translate(o.x, o.y);
    c.scale(o.dir, 1);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath(); c.ellipse(0, 1, 12, 3.5, 0, 0, S.TAU); c.fill();
    var jaw = 0.4 + Math.sin(t * 9 + o.ph) * 0.35;
    var bg = c.createLinearGradient(0, -18, 0, 0);
    bg.addColorStop(0, '#c05a8a'); bg.addColorStop(1, '#7a2c52');
    c.fillStyle = bg;
    c.strokeStyle = '#4a1a32'; c.lineWidth = 1.8;
    c.beginPath(); c.ellipse(0, -9, 10, 8, 0, 0, S.TAU); c.fill(); c.stroke();
    // spiky back
    var i;
    c.fillStyle = '#e07aaa';
    for (i = -1; i <= 1; i++) {
      c.beginPath(); c.moveTo(i * 5 - 3, -14); c.lineTo(i * 5, -21); c.lineTo(i * 5 + 3, -14); c.closePath(); c.fill();
    }
    // snapping jaw
    c.fillStyle = '#4a1a32';
    c.beginPath(); c.moveTo(6, -10); c.lineTo(15, -12 - jaw * 4); c.lineTo(14, -8); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(6, -7); c.lineTo(15, -5 + jaw * 4); c.lineTo(14, -9); c.closePath(); c.fill();
    // eye
    c.fillStyle = '#ffe98a';
    c.beginPath(); c.arc(3, -12, 2.4, 0, S.TAU); c.fill();
    c.fillStyle = '#000';
    c.beginPath(); c.arc(3.7, -12, 1.1, 0, S.TAU); c.fill();
    // legs scuttle
    c.strokeStyle = '#7a2c52'; c.lineWidth = 2.2; c.lineCap = 'round';
    for (i = 0; i < 3; i++) {
      var la = Math.sin(t * 14 + i * 2.1) * 3;
      c.beginPath(); c.moveTo(i * 5 - 6, -3); c.lineTo(i * 5 - 6 + la, 1); c.stroke();
    }
    c.restore();
  }

  function drawColony(c, col, p) {
    var gy = groundY(col.x);
    var drop = col.dropT > 0 ? S.easeOut(1 - col.dropT) : 1;
    c.save();
    c.translate(col.x, gy - (1 - drop) * 220);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath(); c.ellipse(0, 2, 46, 8, 0, 0, S.TAU); c.fill();
    // base ring
    c.fillStyle = '#5a6a78'; c.strokeStyle = '#39434e'; c.lineWidth = 2.5;
    c.beginPath(); c.ellipse(0, 0, 42, 10, 0, 0, S.TAU); c.fill(); c.stroke();
    // glass dome & tiny citizens
    c.save();
    c.beginPath(); c.arc(0, 0, 32, Math.PI, 0); c.closePath(); c.clip();
    var dg = c.createLinearGradient(0, -32, 0, 0);
    dg.addColorStop(0, 'rgba(170,225,255,0.5)'); dg.addColorStop(1, 'rgba(120,180,230,0.25)');
    c.fillStyle = dg;
    c.fillRect(-34, -34, 68, 34);
    S.drawCreature(c, playerDna, { x: -10 + Math.sin(E.time * 0.8 + col.x) * 6, y: -1, scale: 0.2, t: E.time, shadow: false, walk: 0.4, phase: E.time * 2 });
    c.restore();
    c.strokeStyle = 'rgba(220,245,255,0.8)'; c.lineWidth = 2.2;
    c.beginPath(); c.arc(0, 0, 32, Math.PI, 0); c.stroke();
    // antenna + beacon
    c.strokeStyle = '#39434e'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(22, -22); c.lineTo(30, -40); c.stroke();
    var bp = 0.5 + Math.sin(E.time * 4 + col.x) * 0.5;
    c.fillStyle = S.withAlpha('#8affc8', 0.4 + bp * 0.6);
    c.beginPath(); c.arc(30, -42, 3.5, 0, S.TAU); c.fill();
    // spice stock bubble
    if (col.stock >= 1) {
      c.fillStyle = 'rgba(8,18,30,0.8)';
      c.strokeStyle = S.withAlpha('#e8a63f', 0.8); c.lineWidth = 1.5;
      E.ui.rr(c, -26, -66, 52, 18, 9);
      c.fill(); c.stroke();
      c.fillStyle = '#ffcf7a'; c.font = 'bold 11px Trebuchet MS'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(Math.floor(col.stock) + ' spice', 0, -57);
    }
    c.restore();
  }

  function drawCity(c, p) {
    var gy = groundY(p.cityX);
    var col = p.empire < 0 ? '#4aa3e0' : empires[p.empire].color;
    c.save();
    c.translate(p.cityX, gy);
    c.fillStyle = 'rgba(0,0,0,0.28)';
    c.beginPath(); c.ellipse(0, 3, 120, 12, 0, 0, S.TAU); c.fill();
    var i;
    for (i = -1; i <= 1; i++) {
      var dx = i * 62, dr = i === 0 ? 46 : 30, dh = i === 0 ? 0 : -4;
      c.fillStyle = '#5a6a78'; c.strokeStyle = '#39434e'; c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(dx, dh, dr + 8, 8, 0, 0, S.TAU); c.fill(); c.stroke();
      var dg = c.createLinearGradient(dx, dh - dr, dx, dh);
      dg.addColorStop(0, S.withAlpha(S.shade(col, 0.5), 0.55));
      dg.addColorStop(1, S.withAlpha(col, 0.3));
      c.fillStyle = dg;
      c.beginPath(); c.arc(dx, dh, dr, Math.PI, 0); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(230,245,255,0.7)'; c.lineWidth = 2;
      c.beginPath(); c.arc(dx, dh, dr, Math.PI, 0); c.stroke();
      // window lights
      var wl;
      for (wl = 0; wl < 3; wl++) {
        var tw2 = 0.5 + Math.sin(E.time * 2 + wl * 2 + i * 3) * 0.5;
        c.fillStyle = S.withAlpha('#ffe98a', 0.3 + tw2 * 0.6);
        c.beginPath(); c.arc(dx - dr * 0.4 + wl * dr * 0.4, dh - dr * 0.35, 3, 0, S.TAU); c.fill();
      }
    }
    // banner spire
    c.strokeStyle = '#39434e'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, -46); c.lineTo(0, -84); c.stroke();
    c.fillStyle = col;
    c.beginPath(); c.moveTo(0, -84); c.lineTo(26 + Math.sin(E.time * 3) * 3, -76); c.lineTo(0, -68); c.closePath(); c.fill();
    c.restore();
  }

  function drawTurret(c, o) {
    var gy = groundY(o.x);
    c.save();
    c.translate(o.x, gy);
    c.fillStyle = 'rgba(0,0,0,0.25)';
    c.beginPath(); c.ellipse(0, 2, 20, 5, 0, 0, S.TAU); c.fill();
    c.fillStyle = '#4a3f52'; c.strokeStyle = '#2a2230'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-14, 0); c.lineTo(-8, -28); c.lineTo(8, -28); c.lineTo(14, 0); c.closePath(); c.fill(); c.stroke();
    c.translate(0, -34);
    c.rotate(o.aim);
    c.fillStyle = '#5a4f66';
    E.ui.rr(c, -4, -5, 26, 10, 4); c.fill(); c.stroke();
    c.rotate(-o.aim);
    var rp = 0.5 + Math.sin(E.time * 5) * 0.5;
    c.fillStyle = S.withAlpha('#ff5a4a', 0.4 + rp * 0.6);
    c.beginPath(); c.arc(0, 0, 5, 0, S.TAU); c.fill();
    c.restore();
  }

  function drawCrate(c, o) {
    c.save();
    c.translate(o.x, o.y);
    var bob = o.lift ? Math.sin(E.time * 6 + o.ph) * 2 : 0;
    c.translate(0, bob);
    if (!o.lift) {
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.beginPath(); c.ellipse(0, 1, 14, 4, 0, 0, S.TAU); c.fill();
    }
    var g = c.createLinearGradient(0, -22, 0, 0);
    g.addColorStop(0, '#b98a4a'); g.addColorStop(1, '#7a5a2a');
    c.fillStyle = g; c.strokeStyle = '#4a3618'; c.lineWidth = 2;
    E.ui.rr(c, -11, -22, 22, 22, 5);
    c.fill(); c.stroke();
    var gp = 0.5 + Math.sin(E.time * 3 + o.ph) * 0.5;
    c.fillStyle = S.withAlpha('#ffcf4d', 0.5 + gp * 0.5);
    c.beginPath(); c.arc(0, -11, 4.5, 0, S.TAU); c.fill();
    c.strokeStyle = S.withAlpha('#ffe98a', 0.6);
    c.lineWidth = 1.5;
    c.beginPath(); c.arc(0, -11, 7, 0, S.TAU); c.stroke();
    c.restore();
  }

  /* ================================================================
   *  DRAW — system view
   * ================================================================ */
  function skyCols() {
    var p = sys.p, base = PTYPE[p.type], k = S.clamp(p.atmo / 3, 0, 1) * 0.85;
    return {
      top: S.mixHex(base.sky0, LUSH.sky0, k),
      hor: S.mixHex(base.sky1, LUSH.sky1, k),
      g0: S.mixHex(base.ground[0], LUSH.ground[0], k * 0.8),
      g1: S.mixHex(base.ground[1], LUSH.ground[1], k * 0.8),
      hi: S.mixHex(base.hi, LUSH.hi, k * 0.8),
      starA: 1 - k * 0.85,
    };
  }

  function drawSystem(c) {
    var W = E.W, H = E.H, i, p = sys.p, sh = sys.ship;
    var sk = skyCols();
    // sky
    var g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, sk.top);
    g.addColorStop(0.75, sk.hor);
    g.addColorStop(1, S.shade(sk.hor, -0.25));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // space stars fade out as atmosphere thickens
    if (sk.starA > 0.05) {
      c.save();
      c.globalAlpha = sk.starA;
      for (i = 0; i < 90; i++) {
        var sx = ((S.hash2(i, 5) * W * 2 - E.cam.x * 0.06) % W + W) % W;
        var sy = S.hash2(i, 11) * H * 0.7;
        var tw = 0.4 + Math.sin(E.time * (1 + S.hash2(i, 3)) + i) * 0.4;
        c.fillStyle = 'rgba(220,235,255,' + (0.25 + tw * 0.5) + ')';
        c.fillRect(sx, sy, 1.6 + S.hash2(i, 7), 1.6 + S.hash2(i, 7));
      }
      c.restore();
    }
    // sun
    var sunX = W * 0.78 - E.cam.x * 0.02, sunY = H * 0.18;
    var sg = c.createRadialGradient(sunX, sunY, 4, sunX, sunY, 70);
    sg.addColorStop(0, PTYPE[p.type].sun);
    sg.addColorStop(0.35, S.withAlpha(PTYPE[p.type].sun, 0.5));
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sg;
    c.beginPath(); c.arc(sunX, sunY, 70, 0, S.TAU); c.fill();
    // orbital rings arcing across the sky
    for (i = 0; i < p.rings; i++) {
      c.save();
      c.strokeStyle = S.withAlpha('#d8c8ff', 0.14 - i * 0.03);
      c.lineWidth = 16 - i * 4;
      c.beginPath();
      c.ellipse(W / 2 - E.cam.x * 0.03, H * (0.55 + i * 0.06), W * 0.75, H * (0.34 - i * 0.05), -0.06, Math.PI * 1.05, Math.PI * 1.95);
      c.stroke();
      c.restore();
    }
    // parallax hill layers (screen space)
    var L, layers = [{ par: 0.25, amp: 90, base: -220, alpha: 0.35 }, { par: 0.5, amp: 130, base: -120, alpha: 0.6 }];
    for (L = 0; L < 2; L++) {
      var ly = layers[L];
      var horizonS = E.cam.toScreen(0, ly.base).y;
      c.save();
      c.globalAlpha = ly.alpha;
      c.fillStyle = S.mixHex(sk.hor, sk.g1, 0.55 + L * 0.2);
      c.beginPath();
      c.moveTo(-10, H + 10);
      var px2;
      for (px2 = -10; px2 <= W + 10; px2 += 22) {
        var wx2 = E.cam.x * ly.par + px2 * 2;
        var hh = S.fbm2(wx2 * 0.0016 + p.surfOff + L * 40, 3.3, 3) * ly.amp * E.cam.zoom;
        c.lineTo(px2, horizonS - hh);
      }
      c.lineTo(W + 10, H + 10);
      c.closePath();
      c.fill();
      c.restore();
    }
    // atmosphere haze band
    var hz = c.createLinearGradient(0, H * 0.45, 0, H);
    hz.addColorStop(0, 'rgba(255,255,255,0)');
    hz.addColorStop(1, S.withAlpha(sk.hor, 0.1 + S.clamp(p.atmo / 3, 0, 1) * 0.16));
    c.fillStyle = hz;
    c.fillRect(0, H * 0.45, W, H * 0.55);

    /* ----- world space ----- */
    c.save();
    E.cam.apply(c);
    // terrain strip
    var left = E.cam.x - W / (2 * E.cam.zoom) - 60;
    var right = E.cam.x + W / (2 * E.cam.zoom) + 60;
    left = Math.max(left, -160); right = Math.min(right, SW + 160);
    var tg = c.createLinearGradient(0, -170, 0, 320);
    tg.addColorStop(0, sk.g0);
    tg.addColorStop(1, sk.g1);
    c.fillStyle = tg;
    c.beginPath();
    c.moveTo(left, 600);
    var x;
    for (x = left; x <= right; x += 24) c.lineTo(x, groundY(x));
    c.lineTo(right, 600);
    c.closePath();
    c.fill();
    // crest highlight
    c.strokeStyle = S.withAlpha(sk.hi, 0.8);
    c.lineWidth = 3.5;
    c.beginPath();
    for (x = left; x <= right; x += 24) { if (x === left) c.moveTo(x, groundY(x)); else c.lineTo(x, groundY(x)); }
    c.stroke();
    c.strokeStyle = S.withAlpha(S.shade(sk.g1, -0.4), 0.55);
    c.lineWidth = 1.6;
    c.stroke();
    // ground speckles
    for (i = 0; i < 40; i++) {
      var spx = left + ((i * 137.7 + p.surfOff * 31) % (right - left + 1));
      var spn = S.hash2(Math.floor(spx), 3);
      c.fillStyle = S.withAlpha(spn > 0.5 ? sk.hi : S.shade(sk.g1, -0.3), 0.35);
      c.beginPath(); c.arc(spx, groundY(spx) + 8 + spn * 26, 1.8 + spn * 2.4, 0, S.TAU); c.fill();
    }
    // edge glow walls
    c.fillStyle = 'rgba(140,210,255,0.07)';
    c.fillRect(-160, SKY_TOP - 200, 190, 1300);
    c.fillRect(SW - 30, SKY_TOP - 200, 190, 1300);

    // surface objects
    for (i = 0; i < sys.plants.length; i++) drawPlantShape(c, sys.plants[i], p);
    if (p.inhabited) drawCity(c, p);
    for (i = 0; i < p.colonies.length; i++) drawColony(c, p.colonies[i], p);
    for (i = 0; i < sys.turrets.length; i++) drawTurret(c, sys.turrets[i]);
    for (i = 0; i < sys.crates.length; i++) drawCrate(c, sys.crates[i]);
    for (i = 0; i < sys.citizens.length; i++) {
      var cz = sys.citizens[i];
      S.drawCreature(c, cz.dna, { x: cz.x, y: groundY(cz.x), scale: 0.5, facing: cz.dir, t: E.time, walk: cz.walk, phase: cz.phase, mood: 'idle' });
    }
    for (i = 0; i < sys.wild.length; i++) {
      var wd = sys.wild[i];
      S.drawCreature(c, wd.dna, { x: wd.x, y: wd.y, scale: wd.sc, facing: wd.dir, t: E.time, walk: wd.walk, phase: wd.phase, mood: wd.lift ? 'fly' : 'idle', shadow: !wd.lift && !wd.falling });
    }
    for (i = 0; i < sys.critters.length; i++) drawCritter(c, sys.critters[i]);

    // abduction beam cone
    if (sys.beamOn) {
      var gy2 = groundY(sh.x);
      var flick = 0.22 + Math.sin(E.time * 16) * 0.05;
      var bg2 = c.createLinearGradient(0, sh.y, 0, gy2);
      bg2.addColorStop(0, S.withAlpha('#9fe8ff', flick + 0.25));
      bg2.addColorStop(1, S.withAlpha('#9fe8ff', flick * 0.4));
      c.fillStyle = bg2;
      c.beginPath();
      c.moveTo(sh.x - 22, sh.y + 12);
      c.lineTo(sh.x - 95, gy2 + 4);
      c.lineTo(sh.x + 95, gy2 + 4);
      c.lineTo(sh.x + 22, sh.y + 12);
      c.closePath();
      c.fill();
      c.fillStyle = S.withAlpha('#e8ffff', 0.5 + Math.sin(E.time * 16) * 0.2);
      c.beginPath(); c.ellipse(sh.x, gy2 + 2, 90, 9, 0, 0, S.TAU); c.fill();
    }
    // terraform ray
    if (sys.terraOn && p.T < 3 && p.stable) {
      var gy3 = groundY(sh.x);
      c.strokeStyle = S.withAlpha('#8fe89f', 0.75 + Math.sin(E.time * 20) * 0.2);
      c.lineWidth = 6 + Math.sin(E.time * 22) * 2;
      c.beginPath(); c.moveTo(sh.x, sh.y + 14); c.lineTo(sh.x, gy3); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2;
      c.stroke();
      c.fillStyle = S.withAlpha('#8fe89f', 0.3);
      c.beginPath(); c.ellipse(sh.x, gy3, 66, 8, 0, 0, S.TAU); c.fill();
    }

    // pirates & wingmen & player
    for (i = 0; i < sys.pirates.length; i++) {
      var pi = sys.pirates[i];
      drawSaucer(c, pi.x, pi.y, { evil: true, bank: pi.bank, scale: 0.85, ph: i * 2 });
      if (pi.hp < 34) {
        c.fillStyle = 'rgba(0,0,0,0.5)';
        c.fillRect(pi.x - 20, pi.y - 30, 40, 5);
        c.fillStyle = '#ff6a5a';
        c.fillRect(pi.x - 19, pi.y - 29, 38 * S.clamp(pi.hp / 34, 0, 1), 3);
      }
    }
    for (i = 0; i < sys.wings.length; i++) {
      var wg = sys.wings[i];
      drawSaucer(c, wg.x, wg.y, { col: S.shade(empires[wg.emp].color, 0.1), stripe: empires[wg.emp].color, bank: wg.bank, scale: 0.62, dna: empires[wg.emp].dna });
    }
    // player shadow
    var pgy = groundY(sh.x);
    var shAl = S.clamp(1 - (pgy - sh.y) / 700, 0.15, 0.5);
    c.fillStyle = 'rgba(0,0,0,' + shAl + ')';
    c.beginPath(); c.ellipse(sh.x, pgy + 3, 46 * shAl + 18, 6, 0, 0, S.TAU); c.fill();
    var hover = Math.sin(E.time * 2.3) * 3;
    if (invulnT > 0 && Math.floor(E.time * 10) % 2) c.globalAlpha = 0.4;
    drawSaucer(c, sh.x, sh.y + hover, { col: '#8fa8bd', stripe: playerDna.colors.base, bank: sh.bank, dna: playerDna });
    c.globalAlpha = 1;
    if (shieldFlash > 0) {
      c.strokeStyle = S.withAlpha('#9fe8ff', shieldFlash * 1.6);
      c.lineWidth = 3;
      c.beginPath(); c.ellipse(sh.x, sh.y + hover + 2, 58, 30, 0, 0, S.TAU); c.stroke();
    }
    // bolts
    for (i = 0; i < sys.bolts.length; i++) {
      var b = sys.bolts[i];
      c.save();
      c.translate(b.x, b.y);
      c.rotate(Math.atan2(b.vy, b.vx));
      c.fillStyle = '#fff';
      c.beginPath(); c.ellipse(0, 0, 8, 2.6, 0, 0, S.TAU); c.fill();
      c.fillStyle = b.col;
      c.beginPath(); c.ellipse(-5, 0, 6, 2, 0, 0, S.TAU); c.fill();
      c.restore();
    }
    E.drawParticles(c);
    c.restore();

    // terraform progress arc over ship (screen space)
    if ((p.terraProg || 0) > 0.01 && p.T < 3) {
      var ss = E.cam.toScreen(sh.x, sh.y - 46);
      c.save();
      c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 7;
      c.beginPath(); c.arc(ss.x, ss.y, 20, -Math.PI / 2, -Math.PI / 2 + S.TAU); c.stroke();
      c.strokeStyle = '#8fe89f'; c.lineWidth = 5;
      c.beginPath(); c.arc(ss.x, ss.y, 20, -Math.PI / 2, -Math.PI / 2 + S.TAU * p.terraProg); c.stroke();
      c.restore();
    }
  }

  /* ================================================================
   *  DRAW — galaxy view
   * ================================================================ */
  function drawGalaxy(c) {
    var W = E.W, H = E.H, i, n;
    // deep space
    var g = c.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, Math.max(W, H));
    g.addColorStop(0, '#0a1020');
    g.addColorStop(1, '#020409');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    // parallax starfield (two depths)
    var L2;
    for (L2 = 0; L2 < 2; L2++) {
      var par = L2 === 0 ? 0.12 : 0.3;
      c.save();
      for (i = 0; i < 60; i++) {
        var sx = ((S.hash2(i, 40 + L2) * W * 2 - E.cam.x * par * E.cam.zoom) % W + W) % W;
        var sy = ((S.hash2(i, 80 + L2) * H * 2 - E.cam.y * par * E.cam.zoom) % H + H) % H;
        var tw = 0.4 + Math.sin(E.time * (0.7 + S.hash2(i, 9)) + i * 2) * 0.4;
        c.fillStyle = 'rgba(200,225,255,' + ((0.14 + tw * 0.3) * (L2 + 1) * 0.6) + ')';
        var s2 = 1 + L2 + S.hash2(i, 13);
        c.fillRect(sx, sy, s2, s2);
      }
      c.restore();
    }

    c.save();
    E.cam.apply(c);
    // nebula/arm backdrop
    if (bgCanvas) {
      var span = bgCanvas._span;
      c.drawImage(bgCanvas, -span / 2, -span / 2, span, span);
    }
    // drifting dust motes
    for (i = 0; i < galDust.length; i++) {
      var dm = galDust[i];
      var da = 0.15 + Math.sin(E.time * 0.8 + dm.ph) * 0.1;
      c.fillStyle = 'rgba(180,205,255,' + da + ')';
      c.beginPath(); c.arc(dm.x + Math.sin(E.time * 0.2 + dm.ph) * 8, dm.y + Math.cos(E.time * 0.16 + dm.ph) * 8, dm.s, 0, S.TAU); c.fill();
    }
    // hostile core territory
    var zp = 0.5 + Math.sin(E.time * 2) * 0.5;
    c.fillStyle = 'rgba(255,60,50,' + (0.07 + zp * 0.025) + ')';
    c.beginPath(); c.arc(0, 0, ZONE_R, 0, S.TAU); c.fill();
    c.save();
    c.strokeStyle = 'rgba(255,90,74,' + (0.5 + zp * 0.3) + ')';
    c.lineWidth = 2.5;
    c.setLineDash([14, 10]);
    c.lineDashOffset = -E.time * 24;
    c.beginPath(); c.arc(0, 0, ZONE_R, 0, S.TAU); c.stroke();
    c.setLineDash([]);
    c.restore();
    // warning pips on the ring
    for (i = 0; i < 8; i++) {
      var wa = i / 8 * S.TAU + E.time * 0.06;
      c.save();
      c.translate(Math.cos(wa) * ZONE_R, Math.sin(wa) * ZONE_R);
      c.rotate(wa + Math.PI / 2);
      c.fillStyle = 'rgba(255,110,90,' + (0.5 + zp * 0.4) + ')';
      c.beginPath(); c.moveTo(-7, 6); c.lineTo(0, -8); c.lineTo(7, 6); c.closePath(); c.fill();
      c.restore();
    }
    // the galactic core
    var cg = c.createRadialGradient(0, 0, 4, 0, 0, 130);
    cg.addColorStop(0, 'rgba(255,250,220,0.95)');
    cg.addColorStop(0.25, 'rgba(160,200,255,0.55)');
    cg.addColorStop(1, 'rgba(120,140,255,0)');
    c.fillStyle = cg;
    c.beginPath(); c.arc(0, 0, 130, 0, S.TAU); c.fill();
    for (i = 0; i < 40; i++) {
      var sa = i / 40 * S.TAU * 2.5 + E.time * (winning ? 1.4 : 0.35);
      var sr = 12 + i * 2.4;
      c.fillStyle = S.hsl(205 + i * 3, 85, 65, 0.55 - i * 0.01);
      c.beginPath(); c.arc(Math.cos(sa) * sr, Math.sin(sa) * sr * 0.55, 2.6, 0, S.TAU); c.fill();
    }
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(0, 0, 7 + Math.sin(E.time * 3) * 1.5, 0, S.TAU); c.fill();

    // travel range ring
    var cur = nodes[curNode];
    if (!warp && !winning) {
      c.save();
      c.strokeStyle = 'rgba(140,225,200,0.5)';
      c.lineWidth = 2;
      c.setLineDash([10, 8]);
      c.lineDashOffset = -E.time * 16;
      c.beginPath(); c.arc(cur.x, cur.y, jumpRange(), 0, S.TAU); c.stroke();
      c.setLineDash([]);
      c.strokeStyle = 'rgba(140,225,200,0.14)';
      c.lineWidth = 14;
      c.beginPath(); c.arc(cur.x, cur.y, jumpRange(), 0, S.TAU); c.stroke();
      c.restore();
    }
    // wormholes
    for (i = stars.length; i < nodes.length; i++) {
      n = nodes[i];
      if (n.kind !== 'worm') continue;
      c.save();
      c.translate(n.x, n.y);
      c.rotate(E.time * 1.5 + n.ph);
      var k2;
      for (k2 = 0; k2 < 3; k2++) {
        c.strokeStyle = S.withAlpha('#b98aff', 0.65 - k2 * 0.16);
        c.lineWidth = 3 - k2 * 0.6;
        c.beginPath(); c.arc(0, 0, 8 + k2 * 6, k2 * 2, k2 * 2 + Math.PI * 1.4); c.stroke();
      }
      var wg2 = c.createRadialGradient(0, 0, 1, 0, 0, 22);
      wg2.addColorStop(0, 'rgba(216,185,255,0.7)');
      wg2.addColorStop(1, 'rgba(216,185,255,0)');
      c.fillStyle = wg2;
      c.beginPath(); c.arc(0, 0, 22, 0, S.TAU); c.fill();
      c.restore();
    }
    // stars
    for (i = 0; i < stars.length; i++) {
      n = stars[i];
      var p = n.planet;
      var tw3 = 0.75 + Math.sin(E.time * 2 + n.tw) * 0.25;
      var hg = c.createRadialGradient(n.x, n.y, 1, n.x, n.y, n.sr * 3);
      hg.addColorStop(0, S.withAlpha(n.col, 0.65 * tw3));
      hg.addColorStop(1, S.withAlpha(n.col, 0));
      c.fillStyle = hg;
      c.beginPath(); c.arc(n.x, n.y, n.sr * 3, 0, S.TAU); c.fill();
      c.fillStyle = n.col;
      c.beginPath(); c.arc(n.x, n.y, n.sr * (0.85 + tw3 * 0.2), 0, S.TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.beginPath(); c.arc(n.x - n.sr * 0.25, n.y - n.sr * 0.25, n.sr * 0.35, 0, S.TAU); c.fill();
      // feature markers
      if (p.inhabited) {
        c.strokeStyle = p.empire < 0 ? 'rgba(140,225,255,0.9)' : S.withAlpha(empires[p.empire].color, 0.9);
        c.lineWidth = 2;
        c.beginPath(); c.arc(n.x, n.y, n.sr + 6, 0, S.TAU); c.stroke();
      }
      if (p.colonies.length) {
        c.fillStyle = '#8affc8';
        c.beginPath(); c.arc(n.x + n.sr + 7, n.y - n.sr - 5, 3.5, 0, S.TAU); c.fill();
      }
      if (p.pirate) {
        c.fillStyle = 'rgba(255,110,90,0.95)';
        c.beginPath(); c.moveTo(n.x - 5, n.y - n.sr - 8); c.lineTo(n.x, n.y - n.sr - 17); c.lineTo(n.x + 5, n.y - n.sr - 8); c.closePath(); c.fill();
      }
      if (p.infested) {
        c.fillStyle = '#c05a8a';
        c.beginPath(); c.arc(n.x - n.sr - 7, n.y - n.sr - 5, 3.5, 0, S.TAU); c.fill();
      }
      if (i === homeIdx) {
        var hp2 = 0.6 + Math.sin(E.time * 3) * 0.4;
        c.strokeStyle = 'rgba(140,255,200,' + hp2 + ')';
        c.lineWidth = 2.5;
        c.beginPath(); c.arc(n.x, n.y, n.sr + 11 + Math.sin(E.time * 3) * 2, 0, S.TAU); c.stroke();
        E.ui.text(c, 'HOME', n.x, n.y - n.sr - 22, { size: 11, bold: true, align: 'center', color: '#8affc8' });
      }
      if (raid && raid.star === i) {
        var rp2 = Math.floor(E.time * 4) % 2;
        if (rp2) {
          c.strokeStyle = '#ff5a4a'; c.lineWidth = 3;
          c.beginPath(); c.arc(n.x, n.y, n.sr + 14, 0, S.TAU); c.stroke();
        }
        E.ui.text(c, 'RAID ' + Math.ceil(raid.t) + 's', n.x, n.y + n.sr + 24, { size: 12, bold: true, align: 'center', color: '#ff9a9a' });
      }
      // labels when zoomed in / visited
      if (E.cam.zoom > 0.85 && n.visited) {
        E.ui.text(c, n.name, n.x, n.y + n.sr + 16, { size: 10, align: 'center', color: 'rgba(205,231,255,0.75)' });
      }
    }
    // mission target beacons
    for (i = 0; i < missions.length; i++) {
      var mt = stars[missions[i].star];
      var mp = 6 + Math.sin(E.time * 4) * 3;
      c.strokeStyle = 'rgba(255,233,138,0.9)';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(mt.x - mt.sr - mp, mt.y - mt.sr - mp + 7); c.lineTo(mt.x - mt.sr - mp, mt.y - mt.sr - mp); c.lineTo(mt.x - mt.sr - mp + 7, mt.y - mt.sr - mp);
      c.moveTo(mt.x + mt.sr + mp, mt.y + mt.sr + mp - 7); c.lineTo(mt.x + mt.sr + mp, mt.y + mt.sr + mp); c.lineTo(mt.x + mt.sr + mp - 7, mt.y + mt.sr + mp);
      c.stroke();
    }
    // hover route line
    if (hoverNode >= 0 && hoverNode !== curNode && !warp && !winning) {
      var hn = nodes[hoverNode];
      var d = S.dist(cur.x, cur.y, hn.x, hn.y);
      var can = d <= jumpRange() && !(inZone(hn) && upg.drive < 3);
      c.save();
      c.strokeStyle = can ? 'rgba(140,255,200,0.7)' : 'rgba(255,110,90,0.7)';
      c.lineWidth = 2;
      c.setLineDash([8, 8]);
      c.lineDashOffset = -E.time * 30;
      c.beginPath(); c.moveTo(cur.x, cur.y); c.lineTo(hn.x, hn.y); c.stroke();
      c.setLineDash([]);
      c.restore();
    }
    // player marker (or warp streak)
    if (warp) {
      var f = nodes[warp.from], t2 = nodes[warp.to];
      var k3 = S.easeInOut(warp.t / warp.dur);
      var wx3 = S.lerp(f.x, t2.x, k3), wy3 = S.lerp(f.y, t2.y, k3);
      var wa2 = S.angleTo(f.x, f.y, t2.x, t2.y);
      c.save();
      c.translate(wx3, wy3);
      c.rotate(wa2);
      var wg3 = c.createLinearGradient(-70, 0, 10, 0);
      wg3.addColorStop(0, 'rgba(159,232,255,0)');
      wg3.addColorStop(1, 'rgba(159,232,255,0.8)');
      c.fillStyle = wg3;
      c.beginPath(); c.ellipse(-30, 0, 44, 5, 0, 0, S.TAU); c.fill();
      c.restore();
      drawSaucer(c, wx3, wy3, { scale: 0.5, bank: 0, dna: playerDna, stripe: playerDna.colors.base });
    } else {
      var bob2 = Math.sin(E.time * 2.5) * 3;
      drawSaucer(c, cur.x, cur.y - 24 + bob2, { scale: 0.5, bank: Math.sin(E.time * 1.2) * 0.08, dna: playerDna, stripe: playerDna.colors.base });
      // allied escorts
      for (i = 0; i < Math.min(allies.length, 2); i++) {
        var ea = E.time * 1.2 + i * Math.PI;
        drawSaucer(c, cur.x + Math.cos(ea) * 34, cur.y - 22 + Math.sin(ea) * 10, { scale: 0.28, col: S.shade(empires[allies[i]].color, 0.1), stripe: empires[allies[i]].color });
      }
    }
    E.drawParticles(c);
    c.restore();

    // hover tooltip (screen space)
    if (hoverNode >= 0 && !warp && !winning && !E.input.uiHot) {
      n = nodes[hoverNode];
      var lines;
      if (n.kind === 'core') {
        lines = 'THE GALACTIC CORE\nRequires Lv3 Warp Drive.\nThe final destination.';
      } else if (n.kind === 'worm') {
        lines = 'Wormhole\nJump in to be flung across the galaxy!';
      } else {
        var p3 = n.planet;
        var d2 = Math.round(S.dist(nodes[curNode].x, nodes[curNode].y, n.x, n.y));
        lines = n.name + (hoverNode === curNode ? ' (here)' : '') + '\n' +
          (n.visited ? PTYPE[p3.type].name + ' world · T' + p3.T + '\nSpice price: $' + p3.price : 'Unexplored system') +
          (p3.inhabited && n.visited ? '\n' + (p3.empire < 0 ? 'Your empire' : 'Empire: ' + empires[p3.empire].name) : '') +
          (p3.colonies.length ? '\nYour colonies: ' + p3.colonies.length : '') +
          (hoverNode === curNode ? '\nClick again to enter the system' : '\nDistance: ' + d2 + ' · energy ' + Math.round(8 + d2 * 0.015));
      }
      E.ui.tooltip(c, lines, E.input.mx + 16, E.input.my + 12);
    }
  }

  /* ================================================================
   *  HUD
   * ================================================================ */
  function toolIcon(idx) {
    return function (cc, r) {
      cc.strokeStyle = '#fff'; cc.fillStyle = '#fff'; cc.lineWidth = 2;
      if (idx === 0) {          // beam
        cc.fillStyle = 'rgba(255,255,255,0.35)';
        cc.beginPath(); cc.moveTo(-3, -r * 0.5); cc.lineTo(3, -r * 0.5); cc.lineTo(r * 0.5, r * 0.45); cc.lineTo(-r * 0.5, r * 0.45); cc.closePath(); cc.fill();
        cc.fillStyle = '#fff';
        cc.beginPath(); cc.ellipse(0, -r * 0.5, r * 0.38, r * 0.16, 0, 0, S.TAU); cc.fill();
      } else if (idx === 1) {   // laser
        cc.lineWidth = 3; cc.lineCap = 'round';
        cc.beginPath(); cc.moveTo(-r * 0.45, r * 0.45); cc.lineTo(r * 0.1, -0.05 * r); cc.lineTo(-r * 0.1, -0.2 * r); cc.lineTo(r * 0.45, -r * 0.5); cc.stroke();
        cc.lineCap = 'butt';
      } else if (idx === 2) {   // terraform
        cc.beginPath(); cc.arc(0, r * 0.12, r * 0.4, 0, S.TAU); cc.stroke();
        cc.beginPath(); cc.moveTo(0, -r * 0.15); cc.lineTo(0, -r * 0.62); cc.stroke();
        cc.beginPath(); cc.moveTo(-r * 0.18, -r * 0.42); cc.lineTo(0, -r * 0.65); cc.lineTo(r * 0.18, -r * 0.42); cc.stroke();
      } else if (idx === 3) {   // seeder sprout
        cc.lineWidth = 2.5; cc.lineCap = 'round';
        cc.beginPath(); cc.moveTo(0, r * 0.5); cc.quadraticCurveTo(1, 0, 0, -r * 0.35); cc.stroke();
        cc.beginPath(); cc.moveTo(0, -r * 0.05); cc.quadraticCurveTo(-r * 0.45, -r * 0.2, -r * 0.4, -r * 0.55); cc.stroke();
        cc.beginPath(); cc.moveTo(0, -r * 0.15); cc.quadraticCurveTo(r * 0.4, -r * 0.3, r * 0.38, -r * 0.6); cc.stroke();
        cc.lineCap = 'butt';
      } else if (idx === 4) {   // colony dome
        cc.beginPath(); cc.arc(0, r * 0.25, r * 0.45, Math.PI, 0); cc.stroke();
        cc.beginPath(); cc.moveTo(-r * 0.6, r * 0.25); cc.lineTo(r * 0.6, r * 0.25); cc.stroke();
        cc.beginPath(); cc.arc(0, r * 0.05, r * 0.12, 0, S.TAU); cc.fill();
      } else {                  // comms
        cc.beginPath(); cc.arc(-r * 0.25, r * 0.3, r * 0.12, 0, S.TAU); cc.fill();
        var k;
        for (k = 1; k <= 3; k++) {
          cc.beginPath(); cc.arc(-r * 0.25, r * 0.3, r * 0.22 * k, -Math.PI * 0.55, -Math.PI * 0.08); cc.stroke();
        }
      }
    };
  }

  function drawTopLeft(c) {
    var ui = E.ui;
    ui.panel(c, 10, 10, 330, 92, {});
    // money coin
    c.save();
    c.translate(32, 34);
    var cg = c.createRadialGradient(-2, -2, 1, 0, 0, 11);
    cg.addColorStop(0, '#fff3b0'); cg.addColorStop(1, '#e0a62f');
    c.fillStyle = cg;
    c.beginPath(); c.arc(0, 0, 11, 0, S.TAU); c.fill();
    c.strokeStyle = '#8a5f14'; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#8a5f14'; c.font = 'bold 12px Trebuchet MS'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('$', 0, 1);
    c.restore();
    ui.text(c, '$' + S.fmt(money), 50, 39, { size: 18, bold: true, color: '#ffe98a' });
    ui.text(c, 'Spice ' + Math.floor(spice) + '/' + cargoMax(), 150, 30, { size: 13, bold: true, color: '#ffcf7a' });
    ui.text(c, 'Life ' + (lifeC + lifeP) + '/' + lifeMax() + '  (' + lifeC + ' fauna, ' + lifeP + ' flora)', 150, 46, { size: 11, color: '#b9f09f' });
    var loc = nodes[curNode];
    var locTxt = loc.kind === 'star' ? loc.name : loc.name;
    if (mode === 'system' && sys) {
      var p = sys.p;
      locTxt = stars[sys.star].name + ' · ' + PTYPE[p.type].name + ' T' + p.T + (p.stable ? '' : ' (unstable!)');
    }
    ui.text(c, locTxt, 22, 64, { size: 13, bold: true, color: '#aee4ff' });
    ui.bar(c, 22, 72, 148, 12, hull / hullMax(), hull / hullMax() < 0.3 ? '#ff6a5a' : '#6ee06e', null, 'hull ' + Math.round(hull));
    ui.bar(c, 178, 72, 148, 12, energy / energyMax(), '#5aa9e0', null, 'energy ' + Math.round(energy));
  }

  function drawMissionPanel(c) {
    if (!missions.length && !raid) return;
    var ui = E.ui;
    var w = 258, x = E.W - w - 10, y = 104;
    var h = 30 + missions.length * 40 + (raid ? 22 : 0);
    ui.panel(c, x, y, w, h, {});
    ui.text(c, 'MISSIONS', x + 12, y + 20, { size: 12, bold: true, color: '#7fb2d9' });
    var i;
    for (i = 0; i < missions.length; i++) {
      var m = missions[i];
      var my = y + 32 + i * 40;
      var icon = m.type === 'fetch' ? '$' : m.type === 'explore' ? '?' : '!';
      c.save();
      c.fillStyle = m.type === 'fetch' ? '#e0a53f' : m.type === 'explore' ? '#5aa9e0' : '#c05a8a';
      c.beginPath(); c.arc(x + 22, my + 8, 9, 0, S.TAU); c.fill();
      c.fillStyle = '#fff'; c.font = 'bold 12px Trebuchet MS'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(icon, x + 22, my + 9);
      c.restore();
      ui.text(c, missionLabel(m), x + 38, my + 6, { size: 11, color: '#e8f4ff' });
      ui.text(c, giverName(m.giver) + ' · $' + S.fmt(m.reward) + (m.type === 'fetch' ? ' · have ' + Math.floor(spice) + '/' + m.need : ''), x + 38, my + 20, { size: 10, color: '#7fb2d9' });
    }
    if (raid) {
      ui.text(c, 'RAID at ' + stars[raid.star].name + ' — ' + Math.ceil(raid.t) + 's left!', x + 12, y + h - 10, { size: 11, bold: true, color: '#ff9a9a' });
    }
  }

  function drawHotbar(c) {
    var ui = E.ui;
    var n = 6, sp = 56, r = 23;
    var x0 = E.W / 2 - (n - 1) * sp / 2, y = E.H - 44;
    var i;
    for (i = 0; i < n; i++) {
      var col = i === 0 ? '#3a86a8' : i === 1 ? '#a84a42' : i === 2 ? '#4a9a5a' : i === 3 ? '#7aa83a' : i === 4 ? '#8a6ac2' : '#c2903a';
      if (ui.iconButton(c, x0 + i * sp, y, r, toolIcon(i), { color: col, active: tool === i + 1 })) {
        tool = i + 1;
        if (i === 5 && mode === 'system' && sys) tryComms();
      }
      ui.text(c, String(i + 1), x0 + i * sp, y - r - 6, { size: 11, bold: true, align: 'center', color: tool === i + 1 ? '#ffe98a' : '#7fb2d9' });
      if (S.dist(E.input.mx, E.input.my, x0 + i * sp, y) < r) {
        ui.tooltip(c, TOOL_NAMES[i] + '\n' + TOOL_HINTS[i], E.input.mx + 14, E.input.my - 52);
      }
    }
    // upgrades button
    if (ui.iconButton(c, x0 + n * sp + 16, y, r, function (cc, rr2) {
      cc.strokeStyle = '#fff'; cc.lineWidth = 3; cc.lineCap = 'round';
      cc.beginPath(); cc.moveTo(-rr2 * 0.35, rr2 * 0.35); cc.lineTo(rr2 * 0.1, -rr2 * 0.15); cc.stroke();
      cc.beginPath(); cc.arc(rr2 * 0.25, -rr2 * 0.3, rr2 * 0.28, -2.6, 1.2); cc.stroke();
      cc.lineCap = 'butt';
    }, { color: '#4a5a68', active: upgOpen })) {
      upgOpen = !upgOpen; commsOpen = false; helpOpen = false;
    }
    ui.text(c, 'ship', x0 + n * sp + 16, y - r - 6, { size: 10, align: 'center', color: '#7fb2d9' });
  }

  function drawTopRight(c) {
    var ui = E.ui;
    if (ui.iconButton(c, E.W - 34, 34, 17, function (cc, r) {
      cc.strokeStyle = '#fff'; cc.lineWidth = 2.5; cc.lineCap = 'round';
      cc.beginPath();
      cc.moveTo(-r * 0.45, -r * 0.3); cc.lineTo(r * 0.45, -r * 0.3);
      cc.moveTo(-r * 0.45, 0); cc.lineTo(r * 0.45, 0);
      cc.moveTo(-r * 0.45, r * 0.3); cc.lineTo(r * 0.45, r * 0.3);
      cc.stroke();
      cc.lineCap = 'butt';
    }, { active: menuOpen })) { menuOpen = !menuOpen; helpOpen = false; }
    if (ui.iconButton(c, E.W - 76, 34, 17, function (cc) {
      cc.fillStyle = '#fff'; cc.font = 'bold 19px Trebuchet MS';
      cc.textAlign = 'center'; cc.textBaseline = 'middle';
      cc.fillText('?', 0, 1);
    }, { active: helpOpen })) { helpOpen = !helpOpen; menuOpen = false; }
    // galaxy / system toggle
    var label = mode === 'galaxy' ? (nodes[curNode].kind === 'star' ? 'Enter System' : 'No planet here') : 'Galaxy Map';
    var canToggle = !(winning || warp || (mode === 'galaxy' && nodes[curNode].kind !== 'star'));
    if (ui.button(c, E.W - 232, 20, 140, 30, label + ' (G)', { size: 13, color: '#2b6ea5', disabled: !canToggle })) {
      if (mode === 'galaxy') enterSystem(curNode);
      else exitSystem();
    }
    if (menuOpen) {
      ui.panel(c, E.W - 190, 60, 180, 96, {});
      if (ui.button(c, E.W - 176, 72, 152, 30, 'Resume', { size: 14 })) menuOpen = false;
      if (ui.button(c, E.W - 176, 110, 152, 30, 'Back to Menu', { size: 14, color: '#8a4a42' })) {
        E.goto('menu', {});
      }
    }
  }

  function drawUpgrades(c) {
    var ui = E.ui;
    var w = 360, h = 96 + UPG_DEFS.length * 50, x = E.W / 2 - w / 2, y = E.H / 2 - h / 2 - 20;
    ui.panel(c, x, y, w, h, {});
    ui.text(c, 'SAUCER UPGRADES', x + 18, y + 28, { size: 16, bold: true, color: '#aee4ff' });
    if (disc() < 1) ui.text(c, 'Trader heritage: ' + Math.round((1 - disc()) * 100) + '% off!', x + 18, y + 46, { size: 11, color: '#9ff09f' });
    var i, j;
    for (i = 0; i < UPG_DEFS.length; i++) {
      var d = UPG_DEFS[i];
      var ry = y + 58 + i * 50;
      var lvl = upg[d.id];
      ui.text(c, d.name, x + 18, ry + 12, { size: 14, bold: true, color: '#e8f4ff' });
      ui.text(c, d.desc, x + 18, ry + 28, { size: 10, color: '#7fb2d9' });
      for (j = 0; j < d.max; j++) {
        c.fillStyle = j < lvl ? '#8affc8' : 'rgba(255,255,255,0.15)';
        c.beginPath(); c.arc(x + 196 + j * 15, ry + 8, 5, 0, S.TAU); c.fill();
      }
      if (lvl >= d.max) {
        ui.text(c, 'MAX', x + w - 52, ry + 16, { size: 13, bold: true, color: '#8affc8' });
      } else {
        var cost = price$(d.base * (lvl + 1));
        if (ui.button(c, x + w - 106, ry, 92, 30, '$' + S.fmt(cost), { size: 13, color: '#3fa14f', disabled: money < cost })) {
          money -= cost;
          upg[d.id]++;
          if (d.id === 'shield') hull = Math.min(hullMax(), hull + 25);
          if (d.id === 'energy') energy = Math.min(energyMax(), energy + 25);
          S.audio.sfx('levelup');
          E.toast(d.name + ' upgraded to Lv' + upg[d.id] + '!', '#9ff09f');
          if (d.id === 'drive' && upg.drive >= 3) E.toast('Your drive can now brave the CORE ZONE!', '#ffe98a');
        }
      }
    }
    if (ui.button(c, x + w / 2 - 50, y + h - 38, 100, 26, 'Close', { size: 13 })) upgOpen = false;
  }

  function drawComms(c) {
    if (!(mode === 'system' && sys)) return;
    var ui = E.ui;
    var p = sys.p;
    var w = 300, x = 10, y = 112;
    var isHome = sys.star === homeIdx;
    var emp = p.inhabited && p.empire >= 0 ? empires[p.empire] : null;
    var colonyOnly = !p.inhabited && p.colonies.length > 0;
    var h = colonyOnly ? 150 : (isHome ? 240 : 288);
    if (tradeOpen) h += 66;
    ui.panel(c, x, y, w, h, {});
    var title = colonyOnly ? 'Colony Outpost' : isHome ? 'Homeworld Command' : 'The ' + emp.name + ' Empire';
    ui.text(c, title, x + 14, y + 24, { size: 16, bold: true, color: emp ? S.shade(emp.color, 0.35) : '#8affc8' });
    var cy = y + 38;
    if (emp) {
      // rep bar + tiny portrait
      var thumb = S.creatureThumb(emp.dna, 44);
      c.drawImage(thumb, x + w - 58, y + 8, 44, 44);
      ui.bar(c, x + 14, cy, 170, 12, emp.rep / 100, emp.allied ? '#8affc8' : emp.rep >= 80 ? '#6ee06e' : '#ffcf4d', null, emp.allied ? 'ALLIED' : 'rep ' + Math.round(emp.rep));
      cy += 22;
    }
    if (colonyOnly) {
      var stock = 0, i;
      for (i = 0; i < p.colonies.length; i++) stock += p.colonies[i].stock;
      ui.text(c, p.colonies.length + ' colony dome(s), ' + Math.floor(stock) + ' spice stored', x + 14, cy + 12, { size: 12, color: '#cde7ff' });
      cy += 24;
      if (ui.button(c, x + 14, cy, w - 28, 30, 'Collect stored spice (beam also works)', { size: 12, color: '#c2903a', disabled: stock < 1 || spice >= cargoMax() })) {
        var take = Math.min(stock, cargoMax() - spice);
        spice += take;
        var left = take;
        for (i = 0; i < p.colonies.length && left > 0; i++) {
          var drain = Math.min(p.colonies[i].stock, left);
          p.colonies[i].stock -= drain; left -= drain;
        }
        S.audio.sfx('coin');
        E.toast('+' + Math.floor(take) + ' spice collected.', '#ffe98a');
      }
      cy += 38;
    } else {
      ui.text(c, 'Spice price here: $' + p.price + ' / unit', x + 14, cy + 12, { size: 13, color: '#ffcf7a' });
      cy += 22;
      if (ui.button(c, x + 14, cy, (w - 36) / 2, 30, 'Trade', { size: 13, color: '#c2903a', active: tradeOpen })) tradeOpen = !tradeOpen;
      var hasMission = false, mi;
      for (mi = 0; mi < missions.length; mi++) if (missions[mi].giver === (isHome ? -1 : p.empire)) hasMission = true;
      if (ui.button(c, x + 22 + (w - 36) / 2, cy, (w - 36) / 2, 30, 'Request Mission', { size: 12, color: '#5a6aa8', disabled: hasMission || missions.length >= 3 })) {
        offerMission(isHome ? -1 : p.empire, sys.star);
      }
      cy += 38;
      if (tradeOpen) {
        var b5 = p.price * 5; // no trader discount on spice buys: keeps buy >= sell at one market
        if (ui.button(c, x + 14, cy, 86, 28, 'Buy 5  $' + b5, { size: 11, color: '#3fa14f', disabled: money < b5 || spice + 5 > cargoMax() })) {
          money -= b5; spice += 5; S.audio.sfx('coin');
        }
        if (ui.button(c, x + 108, cy, 86, 28, 'Sell 5  $' + p.price * 5, { size: 11, color: '#a8763a', disabled: spice < 5 })) {
          money += p.price * 5; spice -= 5; S.audio.sfx('coin');
        }
        if (ui.button(c, x + 202, cy, 84, 28, 'Sell all', { size: 11, color: '#a8763a', disabled: Math.floor(spice) < 1 })) {
          var amt = Math.floor(spice);
          money += amt * p.price; spice -= amt;
          S.audio.sfx('coin');
          E.toast('Sold ' + amt + ' spice for $' + S.fmt(amt * p.price) + '.', '#ffe98a');
        }
        cy += 36;
        ui.text(c, 'buy low (green), haul it somewhere pricey', x + 14, cy + 8, { size: 10, color: '#7fb2d9' });
        cy += 22;
      }
      // fetch delivery
      for (mi = 0; mi < missions.length; mi++) {
        var m = missions[mi];
        if (m.type === 'fetch' && m.star === sys.star) {
          if (ui.button(c, x + 14, cy, w - 28, 30, 'Deliver ' + m.need + ' spice  (+$' + S.fmt(m.reward) + ')', { size: 12, color: '#3fa14f', disabled: spice < m.need })) {
            spice -= m.need;
            completeMission(m);
          }
          cy += 38;
          break;
        }
      }
      if (!isHome && emp) {
        var giftC = price$(200);
        if (ui.button(c, x + 14, cy, (w - 36) / 2, 30, 'Gift $' + giftC, { size: 12, color: '#3fa14f', disabled: money < giftC || emp.allied })) {
          money -= giftC;
          addRep(p.empire, 9);
          S.audio.sfx('friend');
          E.toast('The ' + emp.name + ' appreciate your gift.', '#cde7ff');
        }
        if (ui.button(c, x + 22 + (w - 36) / 2, cy, (w - 36) / 2, 30, emp.allied ? 'Allied!' : 'Form Alliance', { size: 12, color: '#8a5fc2', disabled: emp.allied || emp.rep < 80 })) {
          emp.allied = true;
          allies.push(p.empire);
          S.audio.sfx('levelup');
          E.toast('ALLIANCE with the ' + emp.name + '! A wingman joins your fleet.', '#9ff09f');
          if (sys.wings.length < 2) sys.wings.push({ emp: p.empire, x: sys.ship.x - 80, y: sys.ship.y - 30, vx: 0, vy: 0, cd: 1, bank: 0 });
        }
        cy += 38;
        ui.text(c, emp.rep >= 80 ? 'They admire you — seal the alliance!' : 'Alliance at 80 rep. Missions & gifts help.', x + 14, cy + 8, { size: 10, color: '#7fb2d9' });
        cy += 20;
      }
      // repair
      var repCost = isHome ? 0 : price$(Math.ceil((hullMax() - hull) * 1.5));
      if (hull < hullMax() - 1) {
        if (ui.button(c, x + 14, cy, w - 28, 28, isHome ? 'Repair hull (free at home)' : 'Repair hull  $' + S.fmt(repCost), { size: 12, color: '#4a8a6a', disabled: !isHome && money < repCost })) {
          if (!isHome) money -= repCost;
          hull = hullMax();
          S.audio.sfx('build');
          E.toast('Hull restored.', '#9ff09f');
        }
      }
    }
    if (ui.button(c, x + w - 66, y + h - 32, 54, 22, 'Close', { size: 11 })) { commsOpen = false; tradeOpen = false; }
  }

  function drawHelp(c) {
    var ui = E.ui;
    var w = 430, h = 380, x = E.W / 2 - w / 2, y = E.H / 2 - h / 2;
    ui.panel(c, x, y, w, h, {});
    ui.text(c, 'SPACE STAGE — CONTROLS', x + 20, y + 30, { size: 17, bold: true, color: '#aee4ff' });
    var lines = [
      'GALAXY: drag/WASD pan · wheel zoom · click a star',
      '  inside the dashed ring to warp (costs energy)',
      '  click your current star (or G) to enter the system',
      '  purple swirls are wormholes — free rides across space',
      'SYSTEM: the saucer follows your mouse · G to leave',
      '  1 Beam (hold) — abduct creatures, plants, spice',
      '  2 Laser (hold) — fight pirates, turrets & vermin',
      '  3 Terraform (hold) — raise Terrascore T0 to T3',
      '  4 Seeder (click) — drop life to stabilize new T levels',
      '  5 Colony (click) — build spice-brewing domes (max = T)',
      '  6 Comms (click) — trade, missions, gifts, alliances',
      'Buy spice cheap, sell it dear. Upgrade via the wrench.',
      'GOAL: fit a Lv3 Warp Drive (shields help!), cross the',
      'red core zone and touch the GALACTIC CORE.',
      'Esc closes panels.',
    ];
    var i;
    for (i = 0; i < lines.length; i++) ui.text(c, lines[i], x + 20, y + 56 + i * 19, { size: 12.5, color: '#e8f4ff' });
    if (ui.button(c, x + w / 2 - 50, y + h - 40, 100, 28, 'Close', { size: 14 })) helpOpen = false;
  }

  function drawHud(c) {
    drawTopLeft(c);
    drawTopRight(c);
    drawMissionPanel(c);
    if (mode === 'system') drawHotbar(c);
    if (commsOpen) drawComms(c);
    if (upgOpen) drawUpgrades(c);
    if (helpOpen) drawHelp(c);
    // core-zone vignette
    if (inZone(nodes[curNode]) && !winning) {
      var vp = 0.12 + Math.sin(E.time * 4) * 0.05;
      var vg = c.createRadialGradient(E.W / 2, E.H / 2, E.H * 0.3, E.W / 2, E.H / 2, E.H * 0.85);
      vg.addColorStop(0, 'rgba(255,40,30,0)');
      vg.addColorStop(1, 'rgba(255,40,30,' + vp + ')');
      c.fillStyle = vg;
      c.fillRect(0, 0, E.W, E.H);
      E.ui.text(c, '! HOSTILE TERRITORY !', E.W / 2, 78, { size: 16, bold: true, align: 'center', color: '#ff9a9a' });
    }
    // early hints
    if (hintT < 14 && !winning) {
      var ha = S.clamp(hintT - 1.5, 0, 1) * S.clamp((14 - hintT) / 2, 0, 1);
      c.save();
      c.globalAlpha = ha;
      var hint = mode === 'galaxy'
        ? 'Warp between stars, grow rich on spice, and reach the core at the galaxy’s heart.'
        : 'Hold the beam (1) over things to abduct them. Press 6 near domes to talk & trade.';
      E.ui.text(c, hint, E.W / 2, E.H - 92, { size: 14, align: 'center', color: '#ffe98a' });
      c.restore();
    }
  }

  function drawWin(c) {
    var W = E.W, H = E.H;
    var a = S.clamp(winT * 0.8, 0, 1);
    c.save();
    c.globalAlpha = a;
    c.fillStyle = 'rgba(4,7,13,0.35)';
    c.fillRect(0, 0, W, H);
    E.ui.text(c, 'YOU HAVE REACHED THE GALACTIC CORE', W / 2, H * 0.32, { size: Math.min(40, W * 0.05), bold: true, align: 'center', color: '#ffe98a' });
    E.ui.text(c, 'The heart of the galaxy hums a greeting, ' + (S.game.state.speciesName || 'traveler') + '.', W / 2, H * 0.32 + 40, { size: 17, align: 'center', color: '#e8f4ff' });
    E.ui.text(c, 'From a speck in a tide pool... to this.', W / 2, H * 0.32 + 66, { size: 15, align: 'center', color: '#9fd8ff' });
    c.restore();
  }

  /* ================================================================
   *  INPUT (called at end of draw so uiHot is fresh)
   * ================================================================ */
  function handleGalaxyInput() {
    if (winning) return;
    if (E.input.wheel !== 0) {
      E.cam.tzoom = S.clamp(E.cam.tzoom * Math.pow(1.18, -E.input.wheel), E.cam.minZoom, E.cam.maxZoom);
    }
    var w = E.mouseWorld();
    hoverNode = E.input.uiHot ? -1 : nodeAt(w);
    if (E.input.mclicked && !E.input.uiHot) {
      drag = { sx: E.input.mx, sy: E.input.my, cx: E.cam.x, cy: E.cam.y, moved: false };
    }
    if (drag && E.input.mdown) {
      var dx = E.input.mx - drag.sx, dy = E.input.my - drag.sy;
      if (Math.abs(dx) + Math.abs(dy) > 7) drag.moved = true;
      if (drag.moved) {
        E.cam.set(
          S.clamp(drag.cx - dx / E.cam.zoom, -GAL_R - 260, GAL_R + 260),
          S.clamp(drag.cy - dy / E.cam.zoom, -GAL_R - 260, GAL_R + 260)
        );
      }
    }
    if (E.input.mreleased && drag) {
      if (!drag.moved && !E.input.uiHot && !warp) {
        var idx = nodeAt(E.cam.toWorld(E.input.mx, E.input.my));
        if (idx === curNode && nodes[idx].kind === 'star') enterSystem(idx);
        else if (idx >= 0) tryJump(idx);
      }
      drag = null;
    }
  }

  function handleSystemInput(dt) {
    if (winning || !sys) return;
    if (E.input.wheel !== 0) {
      E.cam.tzoom = S.clamp(E.cam.tzoom * Math.pow(1.15, -E.input.wheel), E.cam.minZoom, E.cam.maxZoom);
    }
    var held = E.input.mdown && !E.input.uiHot && !modalOpen();
    sys.beamOn = false; sys.terraOn = false;
    if (held) {
      if (tool === 1) { sys.beamOn = true; beamTick(dt); }
      else if (tool === 2) { if (sys.ship.fireCd <= 0) fireLaser(E.mouseWorld()); }
      else if (tool === 3) { sys.terraOn = true; terraTick(dt); }
    }
    if (E.input.mclicked && !E.input.uiHot && !modalOpen()) {
      if (tool === 4) dropSeed();
      else if (tool === 5) placeColony();
      else if (tool === 6) tryComms();
    }
  }

  function handleKeys() {
    var i;
    for (i = 1; i <= 6; i++) {
      if (E.keyPressed('Digit' + i)) {
        tool = i;
        S.audio.sfx('click');
        if (i === 6 && mode === 'system' && sys) tryComms();
      }
    }
    if (E.keyPressed('KeyG') && !winning && !warp) {
      if (mode === 'system') exitSystem();
      else if (nodes[curNode].kind === 'star') enterSystem(curNode);
      else gToast('nog', 2, 'No planet here to visit.', '#cde7ff');
    }
  }

  /* ---------- stage draw ---------- */
  function draw(c) {
    if (mode === 'system' && sys) drawSystem(c);
    else drawGalaxy(c);
    drawHud(c);
    if (winning) drawWin(c);
    handleKeys();
    if (mode === 'galaxy') handleGalaxyInput();
    else handleSystemInput(simDt);
  }

  /* ---------- stage object ---------- */
  var stage = {
    enter: function (params) {
      seed = (S.game.state && S.game.state.seed) || 24601;
      tr = S.game.traits();
      playerDna = (S.game.state && S.game.state.dna) || S.starterCreature('omni');
      mode = 'galaxy';
      money = 1200; spice = 0; lifeC = 2; lifeP = 2;
      upg = { cargo: 0, laser: 0, shield: 0, drive: 0, energy: 0, terra: 0 };
      hull = hullMax(); energy = energyMax();
      lastHurtT = -99; invulnT = 0; shieldFlash = 0; zoneWarnT = 0;
      missions = []; nextMid = 1;
      raid = null; raidTimer = 90; ambushT = 60;
      allies = [];
      tool = 1;
      commsOpen = tradeOpen = upgOpen = helpOpen = menuOpen = false;
      winning = false; winT = 0; completed = false; fwT = 0;
      hintT = 0; toastGate = {}; sys = null; warp = null; hoverNode = -1; drag = null;
      buildGalaxy();
      E.cam.minZoom = 0.3; E.cam.maxZoom = 1.8;
      E.cam.set(nodes[homeIdx].x, nodes[homeIdx].y, 0.9);
      S.audio.music('space');
      E.toast('The stars are yours. Seek the Galactic Core!', '#aee4ff');
    },
    exit: function () {
      stars = []; nodes = []; empires = []; missions = [];
      sys = null; bgCanvas = null; galDust = [];
    },
    update: update,
    draw: draw,
  };

  return stage;
})();
