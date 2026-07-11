/* Sporelike — stages/cell.js
 * Cell stage: a 2D primordial tide pool. Swim to the mouse, eat plants/meat,
 * grow through 5 levels, unlock and equip cell parts, dodge predators.
 * Ends when the brain grows: S.game.completeStage('cell', {trait: diet}). */
'use strict';
window.S = window.S || {};

S.cellStage = (function () {
  var E;
  var t = 0;
  var player, ents, level, progress, progressNeed, dna, dnaPts;
  var plantsEaten, meatEaten, deaths;
  var editorOpen = false, helpOpen = false, paused = false;
  var unlocked;               // set of unlocked part ids
  var zapCd = 0, boostCd = 0;
  var respawnT = 0;
  var levelUpFlash = 0;
  var spawnT = 0;
  var WORLD = 2600;

  var LEVEL_NEED = [30, 55, 85, 120, 160];
  var LEVEL_R = [16, 22, 30, 40, 52];

  /* ---------- player / npc cell model ---------- */
  function makePlayer() {
    return {
      x: 0, y: 0, vx: 0, vy: 0, ang: 0,
      r: LEVEL_R[0],
      hp: 10, maxHp: 10,
      parts: { mouth: 'filter', move: ['flagella'], attack: [] },
      stunT: 0,
    };
  }

  var NPC_KINDS = {
    plant:    { food: 'herb', v: 3 },
    meat:     { food: 'carn', v: 4 },
    shard:    { food: 'shard', v: 0 },
    prey:     { speed: 55, flee: true, hue: 150 },
    grazer:   { speed: 30, hue: 90 },
    predator: { speed: 78, chase: true, hue: 0 },
  };

  function spawnNpc(kind, x, y, sizeMul) {
    var def = NPC_KINDS[kind];
    var rng = S.rand;
    var e = {
      kind: kind, x: x, y: y,
      vx: rng.range(-10, 10), vy: rng.range(-10, 10),
      ang: rng.range(0, S.TAU),
      r: 6, hp: 3, stunT: 0, poisonT: 0,
      seed: rng.int(1, 99999),
      wanderA: rng.range(0, S.TAU),
    };
    if (kind === 'plant') { e.r = rng.range(4, 7); }
    else if (kind === 'meat') { e.r = rng.range(5, 8); }
    else if (kind === 'shard') { e.r = 9; }
    else if (kind === 'prey') { e.r = player.r * rng.range(0.35, 0.55); e.hp = 2; }
    else if (kind === 'grazer') { e.r = player.r * rng.range(0.8, 1.15); e.hp = 6; }
    else if (kind === 'predator') { e.r = player.r * rng.range(1.35, 1.75) * (sizeMul || 1); e.hp = 8 + level * 3; }
    ents.push(e);
    return e;
  }

  function populate() {
    ents = [];
    var rng = S.rand;
    // dense band of food near the start, thinning outward
    for (var i = 0; i < 90; i++) spawnNpc(rng.chance(0.75) ? 'plant' : 'meat', rng.range(-900, 900), rng.range(-900, 900));
    for (var i2 = 0; i2 < 60; i2++) spawnNpc(rng.chance(0.72) ? 'plant' : 'meat', rng.range(-WORLD, WORLD), rng.range(-WORLD, WORLD));
    for (var p = 0; p < 8; p++) spawnNpc('prey', rng.range(-1000, 1000), rng.range(-1000, 1000));
    for (var p2 = 0; p2 < 6; p2++) spawnNpc('prey', rng.range(-WORLD, WORLD), rng.range(-WORLD, WORLD));
    for (var g = 0; g < 10; g++) spawnNpc('grazer', rng.range(-WORLD, WORLD), rng.range(-WORLD, WORLD));
    for (var d = 0; d < 5 + level * 2; d++) {
      var a0 = rng.range(0, S.TAU), r0 = rng.range(900, WORLD); // predators never spawn on top of you
      spawnNpc('predator', Math.cos(a0) * r0, Math.sin(a0) * r0);
    }
    for (var s = 0; s < 3; s++) spawnNpc('shard', rng.range(-1400, 1400), rng.range(-1400, 1400));
  }

  /* ---------- derived player abilities ---------- */
  function speedStat() {
    var sp = 60;
    player.parts.move.forEach(function (id) { var d = S.cellPartById[id]; if (d) sp += d.speed * 55; });
    return sp;
  }
  function turnStat() {
    var tu = 4;
    player.parts.move.forEach(function (id) { var d = S.cellPartById[id]; if (d && d.turn) tu += d.turn * 3; });
    return tu;
  }
  function dmgStat() {
    var dm = S.cellPartById[player.parts.mouth].diet !== 'herb' ? 2 : 1;
    player.parts.attack.forEach(function (id) { var d = S.cellPartById[id]; if (d) dm += d.dmg * 2; });
    return dm;
  }
  function canEat(foodKind) {
    var diet = S.cellPartById[player.parts.mouth].diet;
    if (foodKind === 'shard') return true;
    if (diet === 'omni') return true;
    return diet === foodKind;
  }
  function hasPart(id) {
    return player.parts.mouth === id || player.parts.move.indexOf(id) >= 0 || player.parts.attack.indexOf(id) >= 0;
  }

  /* ---------- eat / damage ---------- */
  function gainProgress(v, x, y) {
    progress += v;
    dnaPts += Math.round(v);
    player.hp = Math.min(player.maxHp, player.hp + 1); // food heals, like the classic
    E.particle({ x: x, y: y, vx: 0, vy: -30, life: 0.8, size: 6, color: '#c6ff9e', type: 'text', text: '+' + Math.round(v) });
    if (progress >= progressNeed) levelUp();
  }

  function levelUp() {
    level++;
    S.audio.sfx('levelup');
    levelUpFlash = 1;
    if (level >= 5) { brainTime(); return; }
    progress = 0;
    progressNeed = LEVEL_NEED[level];
    player.r = LEVEL_R[level];
    player.maxHp = 10 + level * 4;
    player.hp = player.maxHp;
    dnaPts += 20;
    E.toast('Your cell grew! New waters open up...', '#c6ff9e');
    E.burst(player.x, player.y, '#c6ff9e', 26, 160, 6);
    // bigger world, meaner predators
    var rng = S.rand;
    for (var d = 0; d < 3; d++) spawnNpc('predator', player.x + rng.range(-WORLD, WORLD), player.y + rng.range(-WORLD, WORLD));
    for (var s = 0; s < 2; s++) spawnNpc('shard', player.x + rng.range(-800, 800), player.y + rng.range(-800, 800));
    editorOpen = true; // invite an evolve moment, like growing between levels
  }

  function brainTime() {
    var trait = plantsEaten > meatEaten * 2 ? 'herb' : meatEaten > plantsEaten * 2 ? 'carn' : 'omni';
    S.game.state.history.cell = trait;
    S.game.state.dnaPoints = 240 + Math.round(dnaPts * 0.5);
    S.game.state.cell = { diet: trait, parts: S.clone(player.parts) };
    E.toast('Your brain is growing!', '#ffe98a');
    S.audio.sfx('levelup');
    S.game.completeStage('cell', { trait: trait });
  }

  function hurtPlayer(dmg, fromX, fromY) {
    if (respawnT > 0) return;
    player.hp -= dmg;
    S.audio.sfx('hurt');
    E.shake(5);
    E.burst(player.x, player.y, '#ff8080', 10, 120, 4);
    var a = S.angleTo(fromX, fromY, player.x, player.y);
    player.vx += Math.cos(a) * 220; player.vy += Math.sin(a) * 220;
    if (player.hp <= 0) {
      S.audio.sfx('death');
      deaths++;
      E.burst(player.x, player.y, '#aef2c0', 30, 180, 6);
      for (var i = 0; i < 3; i++) spawnNpc('meat', player.x + S.rr(-20, 20), player.y + S.rr(-20, 20));
      respawnT = 1.6;
      progress = Math.max(0, progress - progressNeed * 0.15);
    }
  }

  /* ---------- drawing helpers ---------- */
  function drawCellBody(c, e, time, palette) {
    // wobbly membrane circle
    var n = 14;
    c.beginPath();
    for (var i = 0; i <= n; i++) {
      var a = i / n * S.TAU;
      var wob = Math.sin(a * 3 + time * 3 + e.seed) * 0.06 + Math.sin(a * 5 - time * 2 + e.seed) * 0.04;
      var rr = e.r * (1 + wob);
      var x = e.x + Math.cos(a) * rr, y = e.y + Math.sin(a) * rr;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
    var g = c.createRadialGradient(e.x - e.r * 0.3, e.y - e.r * 0.3, e.r * 0.15, e.x, e.y, e.r * 1.15);
    g.addColorStop(0, palette.inner);
    g.addColorStop(1, palette.outer);
    c.fillStyle = g; c.fill();
    c.strokeStyle = palette.line; c.lineWidth = Math.max(1.5, e.r * 0.09); c.stroke();
  }

  function drawFlagella(c, x, y, ang, len, time, color, wig) {
    c.strokeStyle = color; c.lineWidth = 2.4; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, y);
    for (var i = 1; i <= 8; i++) {
      var f = i / 8;
      var off = Math.sin(time * (8 + wig) + f * 5) * len * 0.22 * f;
      var px = x - Math.cos(ang) * len * f - Math.sin(ang) * off * -1;
      var py = y - Math.sin(ang) * len * f + Math.cos(ang) * off * -1;
      c.lineTo(px, py);
    }
    c.stroke();
    c.lineCap = 'butt';
  }

  function drawPlayerCell(c, time) {
    var e = player;
    var pal = { inner: 'rgba(190, 240, 190, 0.95)', outer: 'rgba(110, 190, 120, 0.9)', line: '#3f7d4e' };
    // movement parts behind
    if (hasPart('flagella') || hasPart('jet')) {
      drawFlagella(c, e.x - Math.cos(e.ang) * e.r * 0.9, e.y - Math.sin(e.ang) * e.r * 0.9, e.ang, e.r * 1.6, time, '#5da76d', hasPart('jet') ? 4 : 0);
    }
    if (hasPart('jet') && boostCd > 0.35) {
      E.particle({ x: e.x - Math.cos(e.ang) * e.r, y: e.y - Math.sin(e.ang) * e.r, vx: -Math.cos(e.ang) * 120, vy: -Math.sin(e.ang) * 120, life: 0.4, size: 5, color: 'rgba(160,220,255,0.7)', type: 'circle' });
    }
    drawCellBody(c, e, time, pal);
    // cilia
    if (hasPart('cilia')) {
      c.strokeStyle = '#4f8f5e'; c.lineWidth = 1.6;
      for (var i = 0; i < 16; i++) {
        var a = i / 16 * S.TAU;
        var wob = Math.sin(time * 10 + i) * 0.25;
        c.beginPath();
        c.moveTo(e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r);
        c.lineTo(e.x + Math.cos(a + wob) * (e.r + 6), e.y + Math.sin(a + wob) * (e.r + 6));
        c.stroke();
      }
    }
    // spikes
    if (hasPart('spike')) {
      c.fillStyle = '#e0e8ef'; c.strokeStyle = '#7e8a96'; c.lineWidth = 1;
      for (var s2 = 0; s2 < 6; s2++) {
        var sa = s2 / 6 * S.TAU + 0.5;
        var sx = e.x + Math.cos(sa) * e.r * 0.95, sy = e.y + Math.sin(sa) * e.r * 0.95;
        c.beginPath();
        c.moveTo(sx + Math.cos(sa - 0.35) * 3, sy + Math.sin(sa - 0.35) * 3);
        c.lineTo(sx + Math.cos(sa) * (e.r * 0.32 + 6), sy + Math.sin(sa) * (e.r * 0.32 + 6));
        c.lineTo(sx + Math.cos(sa + 0.35) * 3, sy + Math.sin(sa + 0.35) * 3);
        c.closePath(); c.fill(); c.stroke();
      }
    }
    // zapper arcs
    if (hasPart('zapper') && zapCd > 2.2) {
      c.strokeStyle = 'rgba(150, 220, 255, 0.9)'; c.lineWidth = 2;
      for (var z = 0; z < 5; z++) {
        var za = S.rr(0, S.TAU);
        c.beginPath(); c.moveTo(e.x + Math.cos(za) * e.r, e.y + Math.sin(za) * e.r);
        c.lineTo(e.x + Math.cos(za + S.rr(-0.4, 0.4)) * (e.r + S.rr(8, 26)), e.y + Math.sin(za + S.rr(-0.4, 0.4)) * (e.r + S.rr(8, 26)));
        c.stroke();
      }
    }
    // toxin sac visual
    if (hasPart('toxin')) {
      c.fillStyle = 'rgba(170, 110, 200, 0.8)';
      c.beginPath(); c.arc(e.x - Math.cos(e.ang) * e.r * 0.5, e.y - Math.sin(e.ang) * e.r * 0.5, e.r * 0.22, 0, S.TAU); c.fill();
    }
    // nucleus
    c.fillStyle = 'rgba(70, 130, 90, 0.55)';
    c.beginPath(); c.arc(e.x - e.r * 0.15, e.y + e.r * 0.1, e.r * 0.3, 0, S.TAU); c.fill();
    // eyes
    var ex = e.x + Math.cos(e.ang) * e.r * 0.45, ey = e.y + Math.sin(e.ang) * e.r * 0.45;
    var perp = e.ang + Math.PI / 2;
    var eyeR = Math.max(3, e.r * 0.16);
    [1, -1].forEach(function (side) {
      var cx = ex + Math.cos(perp) * e.r * 0.3 * side, cy = ey + Math.sin(perp) * e.r * 0.3 * side;
      c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, eyeR, 0, S.TAU); c.fill();
      c.fillStyle = '#223'; c.beginPath(); c.arc(cx + Math.cos(e.ang) * eyeR * 0.4, cy + Math.sin(e.ang) * eyeR * 0.4, eyeR * 0.5, 0, S.TAU); c.fill();
    });
    // mouth
    var mDef = player.parts.mouth;
    var mx = e.x + Math.cos(e.ang) * e.r * 0.92, my = e.y + Math.sin(e.ang) * e.r * 0.92;
    c.save();
    c.translate(mx, my); c.rotate(e.ang);
    if (mDef === 'jaw') {
      c.fillStyle = '#d8e6ee'; c.strokeStyle = '#6f7d8a'; c.lineWidth = 1;
      var open = Math.sin(time * 6) * 0.2 + 0.4;
      [-1, 1].forEach(function (sd) {
        c.beginPath();
        c.moveTo(-2, 0);
        c.lineTo(e.r * 0.4, sd * (2 + open * e.r * 0.28));
        c.lineTo(e.r * 0.42, sd * open * e.r * 0.1);
        c.closePath(); c.fill(); c.stroke();
      });
    } else if (mDef === 'sucker') {
      c.fillStyle = '#b06a8f';
      c.beginPath(); c.ellipse(2, 0, e.r * 0.22, e.r * 0.3, 0, 0, S.TAU); c.fill();
      c.fillStyle = '#7d3f60';
      c.beginPath(); c.ellipse(3, 0, e.r * 0.1, e.r * 0.16, 0, 0, S.TAU); c.fill();
    } else { // filter
      c.strokeStyle = '#3f7d4e'; c.lineWidth = 2;
      for (var f2 = -2; f2 <= 2; f2++) {
        c.beginPath();
        c.moveTo(0, f2 * e.r * 0.13);
        c.lineTo(6 + Math.sin(time * 7 + f2) * 2, f2 * e.r * 0.18);
        c.stroke();
      }
    }
    c.restore();
  }

  function npcPalette(e) {
    if (e.kind === 'prey') return { inner: 'rgba(210,235,250,0.9)', outer: 'rgba(130,180,220,0.85)', line: '#4a7a9e' };
    if (e.kind === 'grazer') return { inner: 'rgba(235,230,190,0.9)', outer: 'rgba(190,170,110,0.85)', line: '#8a7a3e' };
    return { inner: 'rgba(250,205,205,0.92)', outer: 'rgba(215,110,110,0.9)', line: '#8a3535' };
  }

  function drawNpc(c, e, time) {
    if (e.kind === 'plant') {
      c.fillStyle = 'rgba(140, 220, 110, 0.9)';
      for (var i = 0; i < 3; i++) {
        var a = e.seed + i * 2.1 + Math.sin(time + e.seed) * 0.1;
        c.beginPath(); c.arc(e.x + Math.cos(a) * e.r * 0.4, e.y + Math.sin(a) * e.r * 0.4, e.r * 0.65, 0, S.TAU); c.fill();
      }
      c.fillStyle = 'rgba(90, 170, 70, 0.9)';
      c.beginPath(); c.arc(e.x, e.y, e.r * 0.5, 0, S.TAU); c.fill();
      return;
    }
    if (e.kind === 'meat') {
      c.fillStyle = 'rgba(220, 120, 120, 0.92)';
      c.beginPath(); c.arc(e.x, e.y, e.r, 0, S.TAU); c.fill();
      c.fillStyle = 'rgba(245, 190, 190, 0.9)';
      c.beginPath(); c.arc(e.x - e.r * 0.25, e.y - e.r * 0.2, e.r * 0.45, 0, S.TAU); c.fill();
      c.strokeStyle = '#8a4444'; c.lineWidth = 1.4;
      c.beginPath(); c.arc(e.x, e.y, e.r, 0, S.TAU); c.stroke();
      return;
    }
    if (e.kind === 'shard') {
      var glow = 0.6 + Math.sin(time * 5 + e.seed) * 0.4;
      var g = c.createRadialGradient(e.x, e.y, 1, e.x, e.y, e.r * 2.6);
      g.addColorStop(0, 'rgba(255, 236, 150,' + (0.7 * glow) + ')');
      g.addColorStop(1, 'rgba(255, 236, 150, 0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(e.x, e.y, e.r * 2.6, 0, S.TAU); c.fill();
      c.save();
      c.translate(e.x, e.y); c.rotate(time + e.seed);
      c.fillStyle = '#ffe98a'; c.strokeStyle = '#b8912f'; c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(0, -e.r); c.lineTo(e.r * 0.7, 0); c.lineTo(0, e.r); c.lineTo(-e.r * 0.7, 0);
      c.closePath(); c.fill(); c.stroke();
      c.restore();
      return;
    }
    // living cells
    drawCellBody(c, e, time, npcPalette(e));
    var stunned = e.stunT > 0;
    if (e.kind === 'predator') {
      // teeth ring at mouth
      var mx = e.x + Math.cos(e.ang) * e.r * 0.85, my = e.y + Math.sin(e.ang) * e.r * 0.85;
      c.fillStyle = '#f2f5f7';
      for (var t2 = -2; t2 <= 2; t2++) {
        var ta = e.ang + t2 * 0.22;
        c.beginPath();
        c.moveTo(e.x + Math.cos(ta - 0.08) * e.r * 0.85, e.y + Math.sin(ta - 0.08) * e.r * 0.85);
        c.lineTo(e.x + Math.cos(ta) * (e.r * 0.85 + 7), e.y + Math.sin(ta) * (e.r * 0.85 + 7));
        c.lineTo(e.x + Math.cos(ta + 0.08) * e.r * 0.85, e.y + Math.sin(ta + 0.08) * e.r * 0.85);
        c.closePath(); c.fill();
      }
      drawFlagella(c, e.x - Math.cos(e.ang) * e.r * 0.9, e.y - Math.sin(e.ang) * e.r * 0.9, e.ang, e.r * 1.3, time + e.seed, '#a05050', 0);
    }
    // simple eye(s)
    var ex = e.x + Math.cos(e.ang) * e.r * 0.4, ey = e.y + Math.sin(e.ang) * e.r * 0.4;
    var er = Math.max(2.5, e.r * 0.18);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, er, 0, S.TAU); c.fill();
    c.fillStyle = '#223';
    if (stunned) {
      c.font = 'bold ' + er * 2 + 'px Trebuchet MS'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('x', ex, ey);
    } else {
      c.beginPath(); c.arc(ex + Math.cos(e.ang) * er * 0.35, ey + Math.sin(e.ang) * er * 0.35, er * 0.5, 0, S.TAU); c.fill();
    }
  }

  /* ---------- in-stage cell editor ---------- */
  function drawCellEditor(c) {
    var W = E.W, H = E.H;
    var pw = 560, ph = 420;
    var px = W / 2 - pw / 2, py = H / 2 - ph / 2;
    c.fillStyle = 'rgba(3, 10, 18, 0.55)';
    c.fillRect(0, 0, W, H);
    E.ui.panel(c, px, py, pw, ph, { r: 18 });
    E.ui.text(c, 'EVOLVE YOUR CELL', px + pw / 2, py + 34, { size: 22, bold: true, align: 'center', color: '#c6ff9e' });
    E.ui.text(c, 'DNA points: ' + dnaPts, px + pw / 2, py + 60, { size: 16, align: 'center', color: '#9fe8a9' });

    var cols = 3, bw = (pw - 60) / cols, bh = 86;
    for (var i = 0; i < S.cellParts.length; i++) {
      var p = S.cellParts[i];
      var bx = px + 24 + (i % cols) * (bw + 6), byy = py + 82 + Math.floor(i / cols) * (bh + 6);
      var owned = hasPart(p.id);
      var isUnlocked = unlocked[p.id];
      var afford = dnaPts >= p.cost;
      var hov = E.ui.pointIn(E.input.mx, E.input.my, bx, byy, bw, bh);
      if (hov) E.input.uiHot = true;
      E.ui.rr(c, bx, byy, bw, bh, 10);
      c.fillStyle = owned ? 'rgba(70, 140, 90, 0.65)' : hov && isUnlocked ? 'rgba(70,120,170,0.6)' : 'rgba(18, 38, 58, 0.85)';
      c.fill();
      c.strokeStyle = owned ? '#9fe8a9' : 'rgba(130,200,255,0.3)'; c.lineWidth = 1.5; c.stroke();
      if (!isUnlocked) {
        E.ui.text(c, '?', bx + bw / 2, byy + 40, { size: 30, bold: true, align: 'center', color: '#5a7186' });
        E.ui.text(c, 'find a glowing shard', bx + bw / 2, byy + 66, { size: 11, align: 'center', color: '#5a7186' });
        continue;
      }
      E.ui.text(c, p.name, bx + bw / 2, byy + 22, { size: 14, bold: true, align: 'center' });
      E.ui.text(c, p.type === 'mouth' ? (p.diet === 'herb' ? 'eats plants' : p.diet === 'carn' ? 'eats meat' : 'eats anything') : p.type, bx + bw / 2, byy + 42, { size: 12, align: 'center', color: '#9fc6e8' });
      E.ui.text(c, owned ? (p.type === 'mouth' ? 'EQUIPPED' : 'sell +' + p.cost) : p.cost + ' DNA', bx + bw / 2, byy + 64, { size: 12, bold: true, align: 'center', color: owned ? '#c6ff9e' : afford ? '#9fe8a9' : '#c98080' });
      if (hov) {
        E.ui.tooltip(c, p.desc, E.input.mx + 14, E.input.my + 10);
        if (E.input.mclicked) {
          E.input.mclicked = false;
          if (p.type === 'mouth') {
            if (!owned && afford) { dnaPts -= p.cost; player.parts.mouth = p.id; S.audio.sfx('partPlace'); }
            else if (!owned) S.audio.sfx('error');
          } else {
            var listName = p.type === 'move' ? 'move' : 'attack';
            var lst = player.parts[listName];
            if (owned) { lst.splice(lst.indexOf(p.id), 1); dnaPts += p.cost; S.audio.sfx('partRemove'); }
            else if (afford) { dnaPts -= p.cost; lst.push(p.id); S.audio.sfx('partPlace'); }
            else S.audio.sfx('error');
          }
        }
      }
    }
    if (E.ui.button(c, px + pw / 2 - 90, py + ph - 56, 180, 40, 'Back to the Pool', { color: '#3fa14f' })) editorOpen = false;
  }

  /* ---------- stage object ---------- */
  return {
    _debug: function () { return { progress: progress, dnaPts: dnaPts, level: level, hp: player && player.hp, ents: ents && ents.length, px: player && Math.round(player.x), py: player && Math.round(player.y), vx: player && Math.round(player.vx) }; },
    enter: function () {
      E = S.engine;
      t = 0; level = 0; progress = 0; progressNeed = LEVEL_NEED[0];
      dnaPts = 30; plantsEaten = 0; meatEaten = 0; deaths = 0;
      player = makePlayer();
      unlocked = { filter: true, flagella: true, jaw: true };
      // start with the chosen diet visible: everyone starts filter; carnivore path unlocks via jaw
      populate();
      editorOpen = false; helpOpen = false; paused = false;
      respawnT = 0; zapCd = 0; boostCd = 0;
      E.cam.set(0, 0, 1.6);
      E.cam.minZoom = 0.5; E.cam.maxZoom = 2.2;
      S.audio.music('cell');
    },

    update: function (dt) {
      t += dt;
      if (E.keyPressed('KeyK')) { brainTime(); return; }
      if (E.keyPressed('Escape')) { editorOpen = false; helpOpen = false; }
      if (editorOpen || helpOpen) return;
      levelUpFlash = Math.max(0, levelUpFlash - dt);
      zapCd = Math.max(0, zapCd - dt);
      boostCd = Math.max(0, boostCd - dt);

      if (respawnT > 0) {
        respawnT -= dt;
        if (respawnT <= 0) {
          player.hp = player.maxHp;
          player.x = player.x + S.rr(-300, 300); player.y = player.y + S.rr(-300, 300);
          player.vx = player.vy = 0;
        }
        E.updateParticles(dt);
        return;
      }

      // --- player movement: swim toward mouse ---
      var mw = E.mouseWorld();
      var d = S.dist(player.x, player.y, mw.x, mw.y);
      var targetA = S.angleTo(player.x, player.y, mw.x, mw.y);
      player.ang = S.angleLerp(player.ang, targetA, S.clamp(turnStat() * dt, 0, 1));
      var sp = speedStat() * S.clamp(d / 80, 0.15, 1);
      if (hasPart('jet') && E.input.mdown && !E.input.uiHot && boostCd <= 0.01) {
        sp *= 2.1;
        boostCd = 0.5;
        S.audio.sfx('thrust');
      } else if (boostCd > 0.35) sp *= 2.1;
      player.vx += Math.cos(player.ang) * sp * dt * 3;
      player.vy += Math.sin(player.ang) * sp * dt * 3;
      var drag = Math.exp(-2.2 * dt);
      player.vx *= drag; player.vy *= drag;
      player.x += player.vx * dt; player.y += player.vy * dt;
      // soft world bounds
      var lim = WORLD * 1.2;
      if (Math.abs(player.x) > lim) player.vx -= Math.sign(player.x) * 300 * dt;
      if (Math.abs(player.y) > lim) player.vy -= Math.sign(player.y) * 300 * dt;

      // zapper: Space
      if (hasPart('zapper') && E.keyPressed('Space') && zapCd <= 0) {
        zapCd = 3;
        S.audio.sfx('laser');
        E.burst(player.x, player.y, 'rgba(150,220,255,0.9)', 18, 200, 5);
        ents.forEach(function (e) {
          if ((e.kind === 'predator' || e.kind === 'prey' || e.kind === 'grazer') && S.dist(e.x, e.y, player.x, player.y) < player.r + 130) e.stunT = 2.2;
        });
      }
      // toxin trail
      if (hasPart('toxin') && (E.frame % 6) === 0) {
        E.particle({ x: player.x - Math.cos(player.ang) * player.r, y: player.y - Math.sin(player.ang) * player.r, vx: 0, vy: 0, life: 2.4, size: 10, color: 'rgba(170,110,200,0.35)', type: 'circle', drag: 0 });
      }

      // camera follows, zooms out as you grow
      E.cam.follow(player.x + Math.cos(player.ang) * 40, player.y + Math.sin(player.ang) * 40);
      E.cam.tzoom = S.clamp(26 / player.r, 0.55, 1.7);

      // --- NPCs ---
      var i, e;
      for (i = ents.length - 1; i >= 0; i--) {
        e = ents[i];
        var toP = S.dist(e.x, e.y, player.x, player.y);
        if (e.stunT > 0) e.stunT -= dt;
        else if (e.kind === 'prey' || e.kind === 'grazer' || e.kind === 'predator') {
          var def = NPC_KINDS[e.kind];
          var wantA = null;
          if (e.kind === 'predator' && toP < 460 && player.hp > 0 && respawnT <= 0) wantA = S.angleTo(e.x, e.y, player.x, player.y);
          else if (def.flee && toP < 260) wantA = S.angleTo(player.x, player.y, e.x, e.y);
          else { e.wanderA += S.rr(-1, 1) * dt * 2; wantA = e.wanderA; }
          // toxin avoidance for predators: back off if just hurt
          if (e.poisonT > 0) { e.poisonT -= dt; wantA = S.angleTo(player.x, player.y, e.x, e.y); }
          e.ang = S.angleLerp(e.ang, wantA, 2.4 * dt);
          var esp = def.speed * (e.kind === 'predator' ? (1 + level * 0.08) : 1);
          e.vx += Math.cos(e.ang) * esp * dt * 3;
          e.vy += Math.sin(e.ang) * esp * dt * 3;
        }
        var ed = Math.exp(-2 * dt);
        e.vx *= ed; e.vy *= ed;
        e.x += e.vx * dt; e.y += e.vy * dt;

        // interactions with player
        if (respawnT <= 0 && toP < e.r + player.r * 0.9) {
          if (e.kind === 'plant' || e.kind === 'meat') {
            if (canEat(NPC_KINDS[e.kind].food)) {
              S.audio.sfx('eat');
              if (e.kind === 'plant') plantsEaten++; else meatEaten++;
              gainProgress(NPC_KINDS[e.kind].v, e.x, e.y);
              E.burst(e.x, e.y, e.kind === 'plant' ? '#a9e89c' : '#f5a3a3', 8, 90, 3);
              ents.splice(i, 1);
              continue;
            }
          } else if (e.kind === 'shard') {
            // unlock a random locked part
            var locked = S.cellParts.filter(function (p) { return !unlocked[p.id]; });
            S.audio.sfx('dna');
            E.burst(e.x, e.y, '#ffe98a', 20, 160, 5);
            if (locked.length) {
              var pick = S.rpick(locked);
              unlocked[pick.id] = true;
              E.toast('New part discovered: ' + pick.name + '!', '#ffe98a');
              editorOpen = true;
            } else {
              dnaPts += 25;
              E.toast('+25 DNA', '#ffe98a');
            }
            ents.splice(i, 1);
            continue;
          } else if (e.kind === 'prey' || e.kind === 'grazer' || (e.kind === 'predator' && e.stunT > 0)) {
            // bite them if we have a meat-capable mouth or spikes
            var meatMouth = S.cellPartById[player.parts.mouth].diet !== 'herb';
            if (meatMouth || hasPart('spike')) {
              e.hp -= dmgStat() * dt * 4;
              if ((E.frame % 14) === 0) S.audio.sfx('bite');
              if (hasPart('toxin')) e.poisonT = 1.5;
              if (e.hp <= 0) {
                S.audio.sfx('squish');
                E.burst(e.x, e.y, '#f5c0c0', 16, 140, 5);
                for (var mm = 0; mm < (e.kind === 'predator' ? 4 : 2); mm++) spawnNpc('meat', e.x + S.rr(-14, 14), e.y + S.rr(-14, 14));
                if (e.kind === 'predator') { dnaPts += 15; E.toast('Predator defeated! +15 DNA', '#c6ff9e'); }
                ents.splice(i, 1);
                continue;
              }
            } else {
              // bounce off
              var ba = S.angleTo(e.x, e.y, player.x, player.y);
              player.vx += Math.cos(ba) * 120 * dt * 20; player.vy += Math.sin(ba) * 120 * dt * 20;
            }
          } else if (e.kind === 'predator') {
            // predator's mouth faces us?
            var mouthA = Math.abs(((S.angleTo(e.x, e.y, player.x, player.y) - e.ang + Math.PI * 3) % S.TAU) - Math.PI);
            if (mouthA < 0.9) {
              hurtPlayer(3 + level, e.x, e.y);
              if (hasPart('spike')) { e.hp -= 3; e.poisonT = 1; }
              if (hasPart('toxin')) e.poisonT = 2;
              e.stunT = 0.4; // brief pause after biting
            } else if (hasPart('spike')) {
              e.hp -= dmgStat() * dt * 3;
              if (e.hp <= 0) {
                S.audio.sfx('squish');
                E.burst(e.x, e.y, '#f5c0c0', 16, 140, 5);
                for (var m2 = 0; m2 < 4; m2++) spawnNpc('meat', e.x + S.rr(-14, 14), e.y + S.rr(-14, 14));
                dnaPts += 15;
                ents.splice(i, 1);
                continue;
              }
            }
          }
        }
        // cull far entities
        if (toP > WORLD * 2.4) { ents.splice(i, 1); continue; }
      }

      // keep the pool stocked (spawn near, but offscreen)
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = 0.5;
        var counts = { plant: 0, meat: 0, prey: 0, grazer: 0, predator: 0, shard: 0 };
        ents.forEach(function (e2) { counts[e2.kind]++; });
        var rng = S.rand;
        function near() {
          // at least half the screen diagonal away so spawns are always offscreen
          var a = rng.range(0, S.TAU);
          var r = Math.max(rng.range(700, 1400), Math.hypot(E.W, E.H) / 2 + 80) / E.cam.zoom;
          return { x: player.x + Math.cos(a) * r, y: player.y + Math.sin(a) * r };
        }
        if (counts.plant < 55) { var p1 = near(); spawnNpc('plant', p1.x, p1.y); }
        if (counts.meat < 16) { var p2 = near(); spawnNpc('meat', p2.x, p2.y); }
        if (counts.prey < 9) { var p3 = near(); spawnNpc('prey', p3.x, p3.y); }
        if (counts.grazer < 7) { var p4 = near(); spawnNpc('grazer', p4.x, p4.y); }
        if (counts.predator < 4 + level * 2) { var p5 = near(); spawnNpc('predator', p5.x, p5.y); }
        if (counts.shard < 2 && rng.chance(0.3)) { var p6 = near(); spawnNpc('shard', p6.x, p6.y); }
      }

      E.updateParticles(dt);
    },

    draw: function (c) {
      var W = E.W, H = E.H;
      // water background
      var g = c.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, Math.max(W, H) * 0.75);
      g.addColorStop(0, '#2f7f96');
      g.addColorStop(1, '#123c4f');
      c.fillStyle = g; c.fillRect(0, 0, W, H);

      // light rays
      c.save();
      c.globalAlpha = 0.08;
      for (var r2 = 0; r2 < 5; r2++) {
        var rx = (r2 * 0.23 + 0.06) * W + Math.sin(t * 0.3 + r2) * 40;
        c.fillStyle = '#dff5ff';
        c.beginPath();
        c.moveTo(rx - 30, -20); c.lineTo(rx + 60, -20);
        c.lineTo(rx + 220, H + 20); c.lineTo(rx + 80, H + 20);
        c.closePath(); c.fill();
      }
      c.restore();

      c.save();
      E.cam.apply(c);

      // parallax specks
      c.fillStyle = 'rgba(220, 245, 255, 0.25)';
      var camx = E.cam.x, camy = E.cam.y;
      for (var i = 0; i < 70; i++) {
        var sx = ((S.hash2(i, 1) * 4000 - camx * 0.5) % 2200 + 2200) % 2200 - 1100 + camx;
        var sy = ((S.hash2(i, 2) * 4000 - camy * 0.5) % 1600 + 1600) % 1600 - 800 + camy;
        c.beginPath(); c.arc(sx, sy + Math.sin(t + i) * 6, S.hash2(i, 3) * 3 + 0.8, 0, S.TAU); c.fill();
      }

      E.drawParticles(c);
      var time = t;
      ents.forEach(function (e) { drawNpc(c, e, time); });
      if (respawnT <= 0) drawPlayerCell(c, time);

      c.restore();

      // ------- HUD -------
      // progress bar with level pips
      var bw = Math.min(520, W * 0.55);
      var bx = W / 2 - bw / 2, by = H - 46;
      E.ui.bar(c, bx, by, bw, 20, progress / progressNeed, '#78d64b', 'rgba(0,0,0,0.5)');
      for (var lp = 0; lp < 5; lp++) {
        c.beginPath();
        c.arc(bx + 12 + lp * ((bw - 24) / 4), by + 10, 7, 0, S.TAU);
        c.fillStyle = lp <= level ? '#c6ff9e' : 'rgba(0,0,0,0.5)';
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 1.5; c.stroke();
      }
      E.ui.text(c, 'CELL PROGRESS', W / 2, by - 8, { size: 11, align: 'center', color: '#9fd8ff' });

      // hp + dna
      E.ui.bar(c, 16, 16, 180, 18, player.hp / player.maxHp, '#e05f5f', undefined, 'HP');
      E.ui.text(c, 'DNA ' + dnaPts, 16, 58, { size: 18, bold: true, color: '#9fe8a9' });
      var dietNow = S.cellPartById[player.parts.mouth].diet;
      E.ui.text(c, dietNow === 'herb' ? 'HERBIVORE' : dietNow === 'carn' ? 'CARNIVORE' : 'OMNIVORE', 16, 80, { size: 12, bold: true, color: '#cde7ff' });

      // evolve button
      if (E.ui.button(c, 16, H - 62, 130, 40, 'Evolve (E)', { color: '#3fa14f', size: 15 }) || E.keyPressed('KeyE')) {
        editorOpen = !editorOpen;
      }

      // menu + help
      if (E.ui.iconButton(c, W - 36, 32, 15, function (cc) {
        cc.fillStyle = '#fff'; cc.font = 'bold 18px Trebuchet MS'; cc.textAlign = 'center'; cc.textBaseline = 'middle'; cc.fillText('?', 0, 1);
      }, { color: helpOpen ? '#3fa14f' : '#2b6ea5' })) helpOpen = !helpOpen;
      if (E.ui.iconButton(c, W - 76, 32, 15, function (cc) {
        cc.strokeStyle = '#fff'; cc.lineWidth = 2.5;
        cc.beginPath(); cc.moveTo(-6, -5); cc.lineTo(6, -5); cc.moveTo(-6, 0); cc.lineTo(6, 0); cc.moveTo(-6, 5); cc.lineTo(6, 5); cc.stroke();
      })) { S.game.save(); E.goto('menu', {}); }

      if (respawnT > 0) {
        E.ui.text(c, 'ouch...', W / 2, H / 2, { size: 34, bold: true, align: 'center', color: '#ff9c9c' });
      }
      if (levelUpFlash > 0) {
        c.fillStyle = 'rgba(198, 255, 158,' + levelUpFlash * 0.25 + ')';
        c.fillRect(0, 0, W, H);
      }

      if (helpOpen) {
        E.ui.panel(c, W / 2 - 230, H / 2 - 130, 460, 240);
        var lines = [
          'CELL STAGE',
          '',
          'Swim toward the mouse. Eat green plants and red meat',
          '(your mouth decides which). Glowing shards unlock parts.',
          'Press E to evolve: buy parts with DNA points.',
          'Space: zap (needs Zapper part). Click: jet boost (Bio-Jet).',
          'Avoid the mouths of bigger cells. Fill the bar 5 times!',
        ];
        for (var li = 0; li < lines.length; li++) {
          E.ui.text(c, lines[li], W / 2, H / 2 - 98 + li * 26, { size: li === 0 ? 18 : 14, bold: li === 0, align: 'center', color: '#dbeeff' });
        }
        if (E.ui.button(c, W / 2 - 50, H / 2 + 72, 100, 30, 'Close')) helpOpen = false;
      }

      if (editorOpen) drawCellEditor(c);
    },
  };
})();
