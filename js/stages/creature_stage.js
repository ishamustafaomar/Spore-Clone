/* Sporelike — stages/creature_stage.js
 * Creature stage: roam a 2.5D wilderness, befriend species (sing/dance/charm/pose)
 * or hunt them (bite/strike/spit/charge). Earn DNA, evolve at your nest, grow your
 * brain through 5 levels, then found a tribe.
 * Ends: S.game.completeStage('creature', {trait:'social'|'aggressive'|'mixed'}) */
'use strict';
window.S = window.S || {};

S.creatureStage = (function () {
  var E;
  var t = 0;
  var player;                 // {x,y,dna,stats,hp,maxHp,hunger,dnaPts,...}
  var species = [];           // NPC species
  var critters = [];          // all NPC creatures
  var props = [];             // bushes, trees, rocks, fruit, meat
  var posse = [];             // befriended followers (critter refs)
  var brain = 0, brainNeed = 5; // resolved-species milestones fill the brain
  var brainLevel = 0;
  var encounter = null;       // {target, mode:'social'|'fight', progress, wantMove, moveT, boredom}
  var moveTarget = null;
  var respawnT = 0;
  var helpOpen = false;
  var friendCount = 0, killCount = 0;
  var epic = null;
  var notesFx = [];
  var abilityCd = {};
  var evolvePromptT = 0;

  var WORLD_W = 3600, WORLD_H = 2200;
  var NEST = { x: 400, y: 1100 };
  var persist = null;         // survives editor round-trips within a run

  var SOCIAL_MOVES = ['sing', 'dance', 'charm', 'pose'];
  var ATTACK_MOVES = ['bite', 'strike', 'spit', 'charge'];
  var MOVE_ICONS = { sing: '♫', dance: '❀', charm: '♥', pose: '★', bite: 'V', strike: '/', spit: 'o', charge: '>' };
  var MOVE_COLORS = { sing: '#6fd3a7', dance: '#7f8ce8', charm: '#e08fd0', pose: '#b8a3e8', bite: '#e08b4a', strike: '#d8654f', spit: '#a3cf5a', charge: '#c9a23c' };

  /* ---------- world generation ---------- */
  function genWorld() {
    var rng = new S.RNG(S.game.state.seed + 7);
    species = []; critters = []; props = []; posse = [];
    // props
    for (var i = 0; i < 90; i++) {
      var kind = rng.pick(['tree', 'tree', 'bush', 'bush', 'rock', 'flower']);
      props.push({
        kind: kind,
        x: rng.range(100, WORLD_W - 100), y: rng.range(120, WORLD_H - 60),
        seed: rng.int(1, 9999), sc: rng.range(0.8, 1.4),
        fruitT: 0, fruit: kind === 'bush' ? rng.int(2, 3) : 0,
      });
    }
    // species with nests spread around
    var slots = [
      { x: 1100, y: 500 }, { x: 2000, y: 350 }, { x: 2900, y: 700 },
      { x: 1500, y: 1650 }, { x: 2500, y: 1500 }, { x: 3200, y: 1800 },
    ];
    for (var s2 = 0; s2 < slots.length; s2++) {
      var social = rng.chance(0.5);
      var dna = S.randomCreature(rng, { social: social });
      var sp = {
        id: s2, name: dna.name, dna: dna,
        nest: slots[s2],
        stats: S.creatureStats(dna),
        power: 1 + s2 * 0.35 + rng.range(0, 0.3), // difficulty ramp by distance
        friendly: 0, killed: 0, need: 3,
        allied: false, extinct: false,
        aggressive: !social,
      };
      species.push(sp);
      var n = rng.int(3, 4);
      for (var m = 0; m < n; m++) spawnCritter(sp, rng);
    }
    // the epic
    var epicDna = S.randomCreature(rng, { social: false });
    epic = {
      species: null, dna: epicDna, epic: true,
      x: WORLD_W * 0.6, y: WORLD_H * 0.45,
      hp: 400, maxHp: 400, scale: 2.6,
      state: 'wander', wanderA: 0, vx: 0, vy: 0, phase: rng.range(0, 9),
      stats: S.creatureStats(epicDna), stunT: 0, hitT: 0, facing: 1,
    };
    critters.push(epic);
  }

  function spawnCritter(sp, rng) {
    rng = rng || S.rand;
    var cr = {
      species: sp, dna: sp.dna,
      x: sp.nest.x + rng.range(-140, 140), y: sp.nest.y + rng.range(-90, 90),
      hp: 20 * sp.power, maxHp: 20 * sp.power,
      state: 'idle', stateT: rng.range(0, 3),
      vx: 0, vy: 0, facing: rng.chance(0.5) ? 1 : -1,
      phase: rng.range(0, 9), scale: 0.62,
      friend: false, mood: 'idle', moodT: 0, stunT: 0, hitT: 0,
    };
    critters.push(cr);
    return cr;
  }

  /* ---------- player ---------- */
  function makePlayer() {
    var dna = S.game.state.dna || S.starterCreature('omni');
    var st = S.creatureStats(dna);
    var traits = S.game.traits();
    return {
      x: NEST.x, y: NEST.y, vx: 0, vy: 0, facing: 1,
      dna: dna, stats: st,
      hp: 30 + st.health * 6, maxHp: 30 + st.health * 6,
      hunger: 80, maxHunger: 100,
      dnaPts: S.game.state.dnaPoints || 0,
      phase: 0, mood: 'idle', moodT: 0, scale: 0.7,
      atkBonus: traits.atkBonus, socBonus: traits.socBonus,
    };
  }

  function refreshStats() {
    player.stats = S.creatureStats(player.dna);
    player.maxHp = 30 + player.stats.health * 6;
    player.hp = Math.min(player.hp, player.maxHp);
  }

  function playerSpeed() { return 150 + player.stats.speed * 28; }

  function gainDna(v, x, y) {
    player.dnaPts += v;
    S.audio.sfx('dna');
    E.particle({ x: x, y: y - 60, vx: 0, vy: -30, life: 1, size: 7, color: '#c6ff9e', type: 'text', text: '+' + v + ' DNA' });
  }

  /* ---------- species resolution ---------- */
  function resolveSpecies(sp, how) {
    if (sp.allied || sp.extinct) return;
    if (how === 'ally') {
      sp.allied = true; friendCount++;
      E.toast(sp.name + ' are now your friends!', '#9fe8a9');
      S.audio.sfx('friend');
      gainDna(40, player.x, player.y);
    } else {
      sp.extinct = true; killCount++;
      E.toast('The ' + sp.name + ' have gone extinct...', '#ff9c9c');
      S.audio.sfx('death');
      gainDna(40, player.x, player.y);
    }
    brain++;
    brainLevel = brain;
    evolvePromptT = 6;
    S.audio.sfx('levelup');
    E.toast('Your brain grew! (' + brain + '/' + brainNeed + ')  Evolve at your nest!', '#ffe98a');
    if (brain >= brainNeed) finishStage();
  }

  function finishStage() {
    var trait = friendCount > killCount ? 'social' : killCount > friendCount ? 'aggressive' : 'mixed';
    S.game.state.history.creature = trait;
    S.game.state.dnaPoints = player.dnaPts;
    S.game.state.dna = player.dna;
    S.game.completeStage('creature', { trait: trait });
  }

  /* ---------- encounters ---------- */
  function startEncounter(cr, mode) {
    if (cr.epic) mode = 'fight';
    encounter = {
      target: cr, mode: mode,
      progress: 0, need: 3,
      wantMove: S.rpick(SOCIAL_MOVES),
      moveT: 0, boredom: 0, fled: false,
    };
    cr.state = 'encounter';
    if (mode === 'social') { cr.mood = 'idle'; S.audio.sfx('sing'); }
    else { cr.mood = 'angry'; S.audio.sfx('angry'); }
  }

  function endEncounter() {
    if (encounter && encounter.target) {
      var cr = encounter.target;
      if (cr.state === 'encounter') cr.state = 'idle';
    }
    encounter = null;
  }

  function socialAttempt(move) {
    var enc = encounter, cr = enc.target;
    var myLevel = player.stats[move] + player.socBonus;
    var theirSocial = Math.max(1, cr.species.stats.social);
    player.mood = move === 'sing' ? 'sing' : move === 'dance' ? 'dance' : 'charm';
    player.moodT = 1.2;
    spawnNotes(player.x, player.y - 90, MOVE_COLORS[move]);
    S.audio.sfx(move === 'sing' ? 'sing' : 'click');
    var match = move === enc.wantMove;
    var roll = myLevel + S.rr(0, 2) - (match ? 0 : 2.2);
    setTimeout(function () {}, 0);
    cr.mood = 'sing'; cr.moodT = 1;
    spawnNotes(cr.x, cr.y - 70, match ? '#9fe8a9' : '#8ea6b8');
    if (roll >= theirSocial) {
      enc.progress++;
      S.audio.sfx('friend');
      E.burst(cr.x, cr.y - 50, '#f5c0e0', 10, 90, 4);
      if (enc.progress >= enc.need) {
        cr.friend = true;
        cr.species.friendly++;
        E.toast('You impressed a ' + cr.species.name + '!', '#f5c0e0');
        if (posse.length < 3) {
          posse.push(cr);
          cr.state = 'follow';
          E.toast(cr.species.name + ' joined your pack!', '#9fe8a9');
        } else cr.state = 'idle';
        gainDna(15, cr.x, cr.y);
        if (cr.species.friendly >= cr.species.need) resolveSpecies(cr.species, 'ally');
        encounter = null;
        return;
      }
    } else {
      enc.boredom++;
      S.audio.sfx('error');
      if (enc.boredom >= 3) {
        E.toast('It lost interest...', '#8ea6b8');
        if (cr.species.aggressive && S.rand.chance(0.5)) { startEncounter(cr, 'fight'); return; }
        cr.state = 'wander'; cr.stateT = 3;
        encounter = null;
        return;
      }
    }
    enc.wantMove = S.rpick(SOCIAL_MOVES);
  }

  function attackAttempt(move) {
    var enc = encounter, cr = enc.target;
    if ((abilityCd[move] || 0) > 0) return;
    var lvl = player.stats[move];
    if (lvl <= 0) return;
    abilityCd[move] = move === 'charge' ? 2.2 : move === 'spit' ? 1.6 : 1.0;
    player.mood = 'attack'; player.moodT = 0.5;
    var dmg = (3 + lvl * 3 + player.atkBonus * 2) * (cr.epic ? 1 : 1);
    if (move === 'charge') {
      var a = S.angleTo(player.x, player.y, cr.x, cr.y);
      player.vx += Math.cos(a) * 500; player.vy += Math.sin(a) * 500;
      dmg *= 1.4;
    }
    if (move === 'spit') {
      spawnSpit(player.x, player.y - 50, cr, dmg);
      S.audio.sfx('laser');
      return;
    }
    S.audio.sfx('bite');
    dealDamage(cr, dmg);
  }

  function dealDamage(cr, dmg) {
    cr.hp -= dmg;
    cr.hitT = 0.25;
    E.burst(cr.x, cr.y - 40, '#ffd0d0', 8, 110, 4);
    E.shake(3);
    if (cr.hp <= 0) killCritter(cr);
  }

  function killCritter(cr) {
    S.audio.sfx('death');
    E.burst(cr.x, cr.y - 30, '#c9c9d4', 20, 150, 5);
    props.push({ kind: 'meat', x: cr.x, y: cr.y, seed: 1, sc: 1, fruit: 2 });
    var idx = critters.indexOf(cr);
    if (idx >= 0) critters.splice(idx, 1);
    var pidx = posse.indexOf(cr);
    if (pidx >= 0) posse.splice(pidx, 1);
    if (encounter && encounter.target === cr) encounter = null;
    if (cr.epic) {
      E.toast('YOU FELLED THE EPIC! Legendary!', '#ffe98a');
      gainDna(150, cr.x, cr.y);
      epic = null;
      return;
    }
    gainDna(12, cr.x, cr.y);
    var sp = cr.species;
    sp.killed++;
    var remaining = critters.filter(function (c2) { return c2.species === sp; }).length;
    if (remaining === 0) resolveSpecies(sp, 'extinct');
    else if (S.rand.chance(0.6)) {
      // survivors turn hostile
      critters.forEach(function (c2) { if (c2.species === sp && c2.state === 'idle') { c2.state = 'hostile'; } });
    }
  }

  /* ---------- projectiles / fx ---------- */
  var spits = [];
  function spawnSpit(x, y, target, dmg) {
    spits.push({ x: x, y: y, tx: target, dmg: dmg, t: 0 });
  }
  function spawnNotes(x, y, color) {
    for (var i = 0; i < 3; i++) {
      notesFx.push({ x: x + S.rr(-10, 10), y: y, vy: -40 - i * 10, t: 0, life: 1.2, color: color, ch: S.rpick(['♪', '♫']) });
    }
  }

  /* ---------- eat ---------- */
  function tryEat() {
    var diet = player.stats.diet;
    for (var i = props.length - 1; i >= 0; i--) {
      var p = props[i];
      if (S.dist(p.x, p.y, player.x, player.y) > 90) continue;
      if (p.kind === 'bush' && p.fruit > 0 && diet !== 'carn') {
        p.fruit--; p.fruitT = 20;
        eatFx('#a9e89c'); return true;
      }
      if (p.kind === 'meat' && p.fruit > 0 && diet !== 'herb') {
        p.fruit--;
        if (p.fruit <= 0) props.splice(i, 1);
        eatFx('#f5a3a3'); return true;
      }
    }
    return false;
  }
  function eatFx(color) {
    S.audio.sfx('eat');
    player.hunger = Math.min(player.maxHunger, player.hunger + 24);
    player.hp = Math.min(player.maxHp, player.hp + 5);
    player.mood = 'attack'; player.moodT = 0.4;
    E.burst(player.x + player.facing * 40, player.y - 40, color, 8, 80, 4);
  }

  /* ---------- props drawing ---------- */
  function drawProp(c, p) {
    var x = p.x, y = p.y, sc = p.sc;
    if (p.kind === 'tree') {
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.beginPath(); c.ellipse(x, y, 42 * sc, 12 * sc, 0, 0, S.TAU); c.fill();
      c.fillStyle = '#7a5a38';
      c.fillRect(x - 7 * sc, y - 95 * sc, 14 * sc, 95 * sc);
      var sway = Math.sin(t * 0.8 + p.seed) * 4;
      for (var i = 0; i < 3; i++) {
        var ly = y - (95 + i * 26) * sc;
        c.fillStyle = S.shade('#4e9e4a', i * 0.12 - (p.seed % 3) * 0.04);
        c.beginPath(); c.ellipse(x + sway * (i + 1) * 0.3, ly, (52 - i * 10) * sc, (30 - i * 5) * sc, 0, 0, S.TAU); c.fill();
      }
    } else if (p.kind === 'bush') {
      c.fillStyle = 'rgba(0,0,0,0.15)';
      c.beginPath(); c.ellipse(x, y, 36 * sc, 10 * sc, 0, 0, S.TAU); c.fill();
      c.fillStyle = '#4e8e46';
      c.beginPath();
      c.arc(x - 18 * sc, y - 16 * sc, 18 * sc, 0, S.TAU);
      c.arc(x, y - 26 * sc, 22 * sc, 0, S.TAU);
      c.arc(x + 18 * sc, y - 14 * sc, 17 * sc, 0, S.TAU);
      c.fill();
      for (var f = 0; f < p.fruit; f++) {
        var fa = p.seed + f * 2.4;
        c.fillStyle = '#e85f7a';
        c.beginPath(); c.arc(x + Math.cos(fa) * 18 * sc, y - 20 * sc + Math.sin(fa) * 10 * sc, 5 * sc, 0, S.TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.5)';
        c.beginPath(); c.arc(x + Math.cos(fa) * 18 * sc - 1.5, y - 20 * sc + Math.sin(fa) * 10 * sc - 1.5, 1.6 * sc, 0, S.TAU); c.fill();
      }
    } else if (p.kind === 'rock') {
      c.fillStyle = 'rgba(0,0,0,0.15)';
      c.beginPath(); c.ellipse(x, y, 30 * sc, 9 * sc, 0, 0, S.TAU); c.fill();
      c.fillStyle = '#8d8d94';
      c.beginPath();
      c.moveTo(x - 26 * sc, y);
      c.lineTo(x - 16 * sc, y - 24 * sc);
      c.lineTo(x + 8 * sc, y - 30 * sc);
      c.lineTo(x + 24 * sc, y - 8 * sc);
      c.lineTo(x + 20 * sc, y);
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.beginPath(); c.moveTo(x - 16 * sc, y - 24 * sc); c.lineTo(x + 8 * sc, y - 30 * sc); c.lineTo(x + 4 * sc, y - 18 * sc); c.closePath(); c.fill();
    } else if (p.kind === 'flower') {
      c.strokeStyle = '#5a8e46'; c.lineWidth = 2 * sc;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3, y - 10 * sc, x, y - 18 * sc); c.stroke();
      c.fillStyle = ['#e8a3c0', '#e8d59a', '#a3c0e8'][p.seed % 3];
      for (var pt = 0; pt < 5; pt++) {
        var pa = pt / 5 * S.TAU + p.seed;
        c.beginPath(); c.ellipse(x + Math.cos(pa) * 5 * sc, y - 18 * sc + Math.sin(pa) * 5 * sc, 4 * sc, 2.5 * sc, pa, 0, S.TAU); c.fill();
      }
      c.fillStyle = '#e8c95a';
      c.beginPath(); c.arc(x, y - 18 * sc, 3 * sc, 0, S.TAU); c.fill();
    } else if (p.kind === 'meat') {
      c.fillStyle = 'rgba(0,0,0,0.15)';
      c.beginPath(); c.ellipse(x, y, 24, 8, 0, 0, S.TAU); c.fill();
      c.fillStyle = '#d97979';
      c.beginPath(); c.ellipse(x, y - 8, 20, 12, 0.2, 0, S.TAU); c.fill();
      c.fillStyle = '#f2eee6';
      c.beginPath(); c.arc(x - 14, y - 12, 5, 0, S.TAU); c.fill();
    } else if (p.kind === 'nest') {
      c.fillStyle = 'rgba(0,0,0,0.15)';
      c.beginPath(); c.ellipse(x, y, 90, 26, 0, 0, S.TAU); c.fill();
      c.fillStyle = '#9a7a4e';
      c.beginPath(); c.ellipse(x, y - 6, 84, 22, 0, 0, S.TAU); c.fill();
      c.fillStyle = '#c0995f';
      c.beginPath(); c.ellipse(x, y - 10, 66, 16, 0, 0, S.TAU); c.fill();
      c.strokeStyle = '#7a5a38'; c.lineWidth = 3;
      for (var st2 = 0; st2 < 8; st2++) {
        var sa = st2 / 8 * S.TAU;
        c.beginPath();
        c.moveTo(x + Math.cos(sa) * 70, y - 8 + Math.sin(sa) * 18);
        c.lineTo(x + Math.cos(sa + 0.5) * 84, y - 4 + Math.sin(sa + 0.5) * 22);
        c.stroke();
      }
    }
  }

  /* ---------- stage ---------- */
  return {
    _debug: function () { return { brain: brain, dnaPts: player && player.dnaPts, hp: player && player.hp, critters: critters.length, species: species.length }; },
    enter: function () {
      E = S.engine;
      t = 0;
      player = makePlayer();
      genWorld();
      props.push({ kind: 'nest', x: NEST.x, y: NEST.y + 10, seed: 1, sc: 1, fruit: 0 });
      brain = 0; brainLevel = 0; friendCount = 0; killCount = 0;
      // restore progress after an editor round-trip (same run only)
      if (persist && persist.seed === S.game.state.seed) {
        brain = persist.brain; brainLevel = brain;
        friendCount = persist.friendCount; killCount = persist.killCount;
        persist.species.forEach(function (ps, i) {
          if (!species[i]) return;
          species[i].allied = ps.allied; species[i].extinct = ps.extinct;
          species[i].friendly = ps.friendly; species[i].killed = ps.killed;
          if (ps.extinct) {
            critters = critters.filter(function (cr) { return cr.species !== species[i]; });
          } else if (ps.alive !== undefined) {
            // trim respawned members back down to how many were actually left
            var extra = critters.filter(function (cr) { return cr.species === species[i]; }).length - ps.alive;
            for (var ci = critters.length - 1; ci >= 0 && extra > 0; ci--) {
              if (critters[ci].species === species[i]) { critters.splice(ci, 1); extra--; }
            }
          }
        });
        if (persist.epicDead) { critters = critters.filter(function (cr) { return !cr.epic; }); epic = null; }
      }
      persist = null;
      encounter = null; moveTarget = null; respawnT = 0; helpOpen = false;
      spits = []; notesFx = []; abilityCd = {}; evolvePromptT = 0;
      E.cam.set(player.x, player.y - 60, 1);
      E.cam.minZoom = 0.5; E.cam.maxZoom = 1.6;
      S.audio.music('creature');
    },

    update: function (dt) {
      t += dt;
      if (E.keyPressed('KeyK')) { brain = brainNeed; friendCount++; finishStage(); return; }
      if (helpOpen) return;

      Object.keys(abilityCd).forEach(function (k) { abilityCd[k] = Math.max(0, abilityCd[k] - dt); });
      if (player.moodT > 0) { player.moodT -= dt; if (player.moodT <= 0) player.mood = 'idle'; }
      evolvePromptT = Math.max(0, evolvePromptT - dt);

      // pack members chip in during fights (dt-timed, not frame-tied)
      if (encounter && encounter.mode === 'fight' && posse.length) {
        encounter.posseT = (encounter.posseT === undefined ? 1 : encounter.posseT) - dt;
        if (encounter.posseT <= 0 && encounter.target) {
          encounter.posseT = 1;
          dealDamage(encounter.target, posse.length * 2);
        }
      }
      // resting at the nest heals
      if (respawnT <= 0 && S.dist(player.x, player.y, NEST.x, NEST.y) < 200) {
        player.hp = Math.min(player.maxHp, player.hp + 6 * dt);
      }

      if (respawnT > 0) {
        respawnT -= dt;
        if (respawnT <= 0) {
          player.hp = player.maxHp; player.hunger = 60;
          player.x = NEST.x; player.y = NEST.y;
          endEncounter();
        }
        return;
      }

      // hunger
      player.hunger -= dt * 1.1;
      if (player.hunger <= 0) { player.hunger = 0; player.hp -= dt * 2; }
      if (player.hp <= 0) {
        S.audio.sfx('death');
        E.toast('You were lost... but the species endures.', '#ff9c9c');
        player.dnaPts = Math.max(0, player.dnaPts - 10);
        respawnT = 2;
        return;
      }

      // movement (disabled during social encounter)
      var inSocial = encounter && encounter.mode === 'social';
      var mvx = 0, mvy = 0;
      if (!inSocial) {
        if (E.key('KeyW') || E.key('ArrowUp')) mvy -= 1;
        if (E.key('KeyS') || E.key('ArrowDown')) mvy += 1;
        if (E.key('KeyA') || E.key('ArrowLeft')) mvx -= 1;
        if (E.key('KeyD') || E.key('ArrowRight')) mvx += 1;
        if (E.input.mclicked && !E.input.uiHot) {
          var mw = E.mouseWorld();
          // clicking a creature approaches it; ground click = move
          var picked = null;
          for (var ci = 0; ci < critters.length; ci++) {
            var cr0 = critters[ci];
            if (S.dist(mw.x, mw.y, cr0.x, cr0.y - 40) < 70 * (cr0.epic ? 2.4 : 1)) { picked = cr0; break; }
          }
          moveTarget = { x: S.clamp(mw.x, 60, WORLD_W - 60), y: S.clamp(mw.y, 80, WORLD_H - 40), cr: picked };
        }
        if (mvx || mvy) moveTarget = null;
        if (moveTarget) {
          var mtd = S.dist(player.x, player.y, moveTarget.x, moveTarget.y);
          if (mtd < 20) moveTarget = null;
          else {
            var ma = S.angleTo(player.x, player.y, moveTarget.x, moveTarget.y);
            mvx = Math.cos(ma); mvy = Math.sin(ma);
          }
        }
      }
      var spd = playerSpeed();
      var ml = Math.sqrt(mvx * mvx + mvy * mvy) || 1;
      player.vx = S.approach(player.vx, mvx / ml * spd, 10, dt);
      player.vy = S.approach(player.vy, mvy / ml * spd, 10, dt);
      player.x = S.clamp(player.x + player.vx * dt, 60, WORLD_W - 60);
      player.y = S.clamp(player.y + player.vy * dt, 80, WORLD_H - 40);
      if (Math.abs(player.vx) > 10) player.facing = player.vx > 0 ? 1 : -1;
      player.phase += dt * (Math.abs(player.vx) + Math.abs(player.vy)) / 40;

      // auto-eat when walking over food, or E key
      if (E.keyPressed('KeyE')) { if (!tryEat()) { S.audio.sfx('error'); } }

      // camera
      E.cam.follow(player.x, player.y - 80);
      if (E.input.wheel !== 0 && !E.input.uiHot) E.cam.tzoom = S.clamp(E.cam.tzoom - E.input.wheel * 0.12, 0.5, 1.6);

      // encounter proximity check
      if (encounter) {
        var enc = encounter, cr = enc.target;
        var ed = S.dist(player.x, player.y, cr.x, cr.y);
        if (ed > 420 || cr.hp <= 0) endEncounter();
        else if (enc.mode === 'fight') {
          // enemy fights back
          cr.facing = player.x > cr.x ? 1 : -1;
          if (ed > 90 * (cr.epic ? 2.2 : 1)) {
            var ca = S.angleTo(cr.x, cr.y, player.x, player.y);
            cr.vx = Math.cos(ca) * (cr.species ? 60 + cr.species.power * 20 : 80);
            cr.vy = Math.sin(ca) * 60;
          } else {
            cr.vx = cr.vy = 0;
            cr.atkT = (cr.atkT || 0) - dt;
            if (cr.atkT <= 0) {
              cr.atkT = cr.epic ? 1.6 : 2.1;
              cr.mood = 'attack'; cr.moodT = 0.5;
              var dmgIn = cr.epic ? 18 : 3 + (cr.species ? cr.species.stats.attack * 2.4 * cr.species.power : 6);
              player.hp -= dmgIn;
              S.audio.sfx('hurt');
              E.shake(4);
              E.burst(player.x, player.y - 40, '#ff9c9c', 8, 100, 4);
            }
          }
        }
      }

      // critters AI
      for (var i2 = critters.length - 1; i2 >= 0; i2--) {
        var c2 = critters[i2];
        if (c2.moodT > 0) { c2.moodT -= dt; if (c2.moodT <= 0) c2.mood = 'idle'; }
        if (c2.hitT > 0) c2.hitT -= dt;
        var pd = S.dist(c2.x, c2.y, player.x, player.y);
        if (c2.state === 'encounter') { c2.vx = c2.vy = 0; }
        else if (c2.state === 'follow') {
          if (pd > 130) {
            var fa = S.angleTo(c2.x, c2.y, player.x, player.y);
            c2.vx = Math.cos(fa) * playerSpeed() * 0.9;
            c2.vy = Math.sin(fa) * playerSpeed() * 0.9;
          } else { c2.vx = c2.vy = 0; }
        } else if (c2.state === 'hostile' && pd < 500) {
          var ha = S.angleTo(c2.x, c2.y, player.x, player.y);
          c2.vx = Math.cos(ha) * 90; c2.vy = Math.sin(ha) * 90;
          if (pd < 90 && !encounter) startEncounter(c2, 'fight');
        } else if (c2.epic) {
          c2.stateT = (c2.stateT || 0) - dt;
          if (c2.stateT <= 0) { c2.stateT = S.rr(2, 5); c2.wanderA = S.rr(0, S.TAU); }
          c2.vx = Math.cos(c2.wanderA) * 40; c2.vy = Math.sin(c2.wanderA) * 30;
          if (pd < 260 && !encounter) {
            // epic stomps at you!
            if (S.rand.chance(0.005)) { startEncounter(c2, 'fight'); }
          }
        } else {
          c2.stateT -= dt;
          if (c2.stateT <= 0) {
            c2.stateT = S.rr(2, 6);
            c2.state = S.rand.chance(0.6) ? 'wander' : 'idle';
            c2.wanderA = S.rr(0, S.TAU);
          }
          if (c2.state === 'wander') {
            // stay near nest
            var nest = c2.species.nest;
            var na = S.dist(c2.x, c2.y, nest.x, nest.y) > 320 ? S.angleTo(c2.x, c2.y, nest.x, nest.y) : c2.wanderA;
            c2.vx = Math.cos(na) * 55; c2.vy = Math.sin(na) * 45;
          } else { c2.vx = c2.vy = 0; }
          // aggressive species attack nearby player
          if (c2.species && c2.species.aggressive && !c2.friend && pd < 140 && !encounter && S.rand.chance(0.01)) {
            startEncounter(c2, 'fight');
          }
        }
        c2.x = S.clamp(c2.x + c2.vx * dt, 60, WORLD_W - 60);
        c2.y = S.clamp(c2.y + c2.vy * dt, 80, WORLD_H - 40);
        if (Math.abs(c2.vx) > 5) c2.facing = c2.vx > 0 ? 1 : -1;
        c2.phase += dt * (Math.abs(c2.vx) + Math.abs(c2.vy)) / 40;
      }

      // spit projectiles
      for (var si = spits.length - 1; si >= 0; si--) {
        var sp2 = spits[si];
        sp2.t += dt;
        var tgt = sp2.tx;
        if (!tgt || critters.indexOf(tgt) < 0) { spits.splice(si, 1); continue; }
        var sa2 = S.angleTo(sp2.x, sp2.y, tgt.x, tgt.y - 40);
        sp2.x += Math.cos(sa2) * 500 * dt;
        sp2.y += Math.sin(sa2) * 500 * dt;
        if (S.dist(sp2.x, sp2.y, tgt.x, tgt.y - 40) < 30) {
          dealDamage(tgt, sp2.dmg);
          spits.splice(si, 1);
        }
      }

      // notes fx
      for (var ni = notesFx.length - 1; ni >= 0; ni--) {
        var nn = notesFx[ni];
        nn.t += dt; nn.y += nn.vy * dt;
        if (nn.t > nn.life) notesFx.splice(ni, 1);
      }

      // bush fruit regrow
      props.forEach(function (p) {
        if (p.kind === 'bush' && p.fruit < 3) {
          p.fruitT -= dt;
          if (p.fruitT <= 0) { p.fruit++; p.fruitT = 20; }
        }
      });

      E.updateParticles(dt);
    },

    draw: function (c) {
      var W = E.W, H = E.H;
      // sky
      var g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#8fd0e8'); g.addColorStop(0.45, '#c2e8d9'); g.addColorStop(0.5, '#7ab263'); g.addColorStop(1, '#4e8e46');
      c.fillStyle = g; c.fillRect(0, 0, W, H);

      c.save();
      E.cam.apply(c);

      // surrounding ocean, then the island ground on top
      c.fillStyle = '#3f7ea6';
      c.fillRect(-4000, -4000, WORLD_W + 8000, WORLD_H + 8000);
      // beach fringe
      c.fillStyle = '#d9c98a';
      E.ui.rr(c, -70, -70, WORLD_W + 140, WORLD_H + 140, 220);
      c.fill();
      var gg = c.createLinearGradient(0, 0, 0, WORLD_H);
      gg.addColorStop(0, '#6fae5c'); gg.addColorStop(1, '#3f7a3a');
      c.fillStyle = gg;
      E.ui.rr(c, 0, 0, WORLD_W, WORLD_H, 200);
      c.fill();
      // gentle waves along the shore
      c.strokeStyle = 'rgba(255,255,255,0.25)';
      c.lineWidth = 6;
      var wavePulse = 12 + Math.sin(t * 1.4) * 8;
      E.ui.rr(c, -70 - wavePulse, -70 - wavePulse, WORLD_W + 140 + wavePulse * 2, WORLD_H + 140 + wavePulse * 2, 240);
      c.stroke();
      // grass texture patches
      for (var gp = 0; gp < 120; gp++) {
        var gx = S.hash2(gp, 11) * WORLD_W, gy = S.hash2(gp, 17) * WORLD_H;
        c.fillStyle = 'rgba(255,255,255,' + (S.hash2(gp, 5) * 0.05) + ')';
        c.beginPath(); c.ellipse(gx, gy, 60 + S.hash2(gp, 7) * 90, 20 + S.hash2(gp, 9) * 30, 0, 0, S.TAU); c.fill();
      }

      // nest markers for species
      species.forEach(function (sp) {
        if (sp.extinct) return;
        c.save();
        c.translate(sp.nest.x, sp.nest.y + 30);
        c.fillStyle = 'rgba(0,0,0,0.12)';
        c.beginPath(); c.ellipse(0, 0, 120, 34, 0, 0, S.TAU); c.fill();
        c.strokeStyle = sp.allied ? 'rgba(159,232,169,0.7)' : 'rgba(122,90,56,0.6)';
        c.lineWidth = 4;
        c.beginPath(); c.ellipse(0, 0, 110, 30, 0, 0, S.TAU); c.stroke();
        c.restore();
      });

      // depth-sorted drawables
      var drawables = [];
      props.forEach(function (p) { drawables.push({ y: p.y, fn: function () { drawProp(c, p); } }); });
      critters.forEach(function (cr) {
        drawables.push({ y: cr.y, fn: function () {
          var moodDraw = cr.mood;
          S.drawCreature(c, cr.dna, {
            x: cr.x, y: cr.y, scale: cr.scale || 0.62,
            facing: cr.facing, t: t + cr.phase, walk: (Math.abs(cr.vx) + Math.abs(cr.vy)) > 8 ? 1 : 0,
            phase: cr.phase * 4, mood: moodDraw,
            tint: cr.hitT > 0 ? 'rgba(255,80,80,0.4)' : null,
          });
          // status ring / hp
          if (cr.friend) {
            c.fillStyle = '#9fe8a9';
            c.font = 'bold 16px Trebuchet MS'; c.textAlign = 'center';
            c.fillText('♥', cr.x, cr.y - S.creatureHeight(cr.dna, cr.scale || 0.62) - 14);
          }
          if (cr.hp < cr.maxHp) {
            var hw = cr.epic ? 120 : 54;
            E.ui.bar(c, cr.x - hw / 2, cr.y - S.creatureHeight(cr.dna, cr.scale || 0.62) - 12, hw, 7, cr.hp / cr.maxHp, cr.epic ? '#e0a23c' : '#e05f5f');
          }
        } });
      });
      if (respawnT <= 0) {
        drawables.push({ y: player.y, fn: function () {
          S.drawCreature(c, player.dna, {
            x: player.x, y: player.y, scale: player.scale, facing: player.facing,
            t: t, walk: (Math.abs(player.vx) + Math.abs(player.vy)) > 20 ? 1 : 0,
            phase: player.phase * 4, mood: player.mood,
          });
        } });
      }
      drawables.sort(function (a, b) { return a.y - b.y; });
      drawables.forEach(function (d) { d.fn(); });

      // spits
      c.fillStyle = '#a3cf5a';
      spits.forEach(function (sp2) {
        c.beginPath(); c.arc(sp2.x, sp2.y, 7, 0, S.TAU); c.fill();
      });
      // notes
      notesFx.forEach(function (nn) {
        c.save();
        c.globalAlpha = 1 - nn.t / nn.life;
        c.fillStyle = nn.color;
        c.font = 'bold 22px Trebuchet MS'; c.textAlign = 'center';
        c.fillText(nn.ch, nn.x + Math.sin(nn.t * 5) * 6, nn.y);
        c.restore();
      });

      E.drawParticles(c);
      c.restore();

      /* ------- HUD ------- */
      // hp/hunger
      E.ui.bar(c, 16, 16, 190, 18, player.hp / player.maxHp, '#e05f5f', undefined, 'HP');
      E.ui.bar(c, 16, 40, 190, 14, player.hunger / player.maxHunger, '#e0a23c', undefined, 'hunger');
      E.ui.text(c, 'DNA ' + player.dnaPts, 16, 78, { size: 18, bold: true, color: '#9fe8a9' });

      // brain progress
      var bw = Math.min(480, W * 0.5);
      E.ui.bar(c, W / 2 - bw / 2, H - 40, bw, 18, brain / brainNeed, '#c98fe8', undefined, 'BRAIN  ' + brain + ' / ' + brainNeed);
      E.ui.text(c, 'befriend or hunt species to grow your brain', W / 2, H - 48, { size: 11, align: 'center', color: '#e8f4ff' });

      // species tracker (right)
      var sy = 70;
      E.ui.text(c, 'SPECIES', W - 26, 58, { size: 12, bold: true, align: 'right', color: '#cde7ff' });
      species.forEach(function (sp) {
        var col = sp.allied ? '#9fe8a9' : sp.extinct ? '#8a8a92' : sp.aggressive ? '#ffb08a' : '#e8d59a';
        var label = sp.name + (sp.allied ? ' ♥' : sp.extinct ? ' ☠' : ' ' + sp.friendly + '/' + sp.need);
        E.ui.text(c, label, W - 26, sy + 16, { size: 13, align: 'right', color: col });
        sy += 20;
      });

      // nest actions
      var nearNest = S.dist(player.x, player.y, NEST.x, NEST.y) < 200;
      if (nearNest && respawnT <= 0) {
        if (E.ui.button(c, W / 2 - 90, H - 110, 180, 42, 'EVOLVE  (' + player.dnaPts + ' DNA)', { color: '#8a5fc2', size: 14 })) {
          S.game.state.dnaPoints = player.dnaPts;
          persist = {
            seed: S.game.state.seed,
            brain: brain, friendCount: friendCount, killCount: killCount,
            epicDead: !epic,
            species: species.map(function (sp) {
              return {
                allied: sp.allied, extinct: sp.extinct, friendly: sp.friendly, killed: sp.killed,
                alive: critters.filter(function (cr) { return cr.species === sp; }).length,
              };
            }),
          };
          var oldCost = S.creatureCost(player.dna), oldPts = player.dnaPts;
          E.goto('editor', {
            mode: 'creature', budget: oldPts + oldCost,
            dna: player.dna,
            onDone: function (newDna, cost) {
              S.game.state.dna = newDna;
              S.game.state.speciesName = newDna.name;
              S.game.state.dnaPoints = Math.max(0, oldPts + oldCost - cost);
              S.game.save();
              E.goto('creature', {});
            },
          });
        }
      }
      if (evolvePromptT > 0 && !nearNest) {
        var na2 = S.angleTo(player.x, player.y, NEST.x, NEST.y);
        var arX = W / 2 + Math.cos(na2) * 120, arY = H / 2 + Math.sin(na2) * 90;
        c.save();
        c.translate(arX, arY); c.rotate(na2);
        c.fillStyle = 'rgba(200,143,232,' + (0.5 + Math.sin(t * 6) * 0.3) + ')';
        c.beginPath(); c.moveTo(18, 0); c.lineTo(-8, -12); c.lineTo(-8, 12); c.closePath(); c.fill();
        c.restore();
      }

      // encounter panel
      if (encounter) this.drawEncounter(c);
      else {
        // context: near a critter → offer socialize/attack
        var near = null, nd = 1e9;
        critters.forEach(function (cr) {
          var d2 = S.dist(player.x, player.y, cr.x, cr.y);
          if (d2 < 170 * (cr.epic ? 2 : 1) && d2 < nd && !cr.friend) { near = cr; nd = d2; }
        });
        if (near && respawnT <= 0) {
          var scr = E.cam.toScreen(near.x, near.y);
          var can = !near.epic;
          if (can && E.ui.button(c, scr.x - 130, scr.y + 30, 120, 34, 'Socialize', { color: '#3fa14f', size: 14 })) startEncounter(near, 'social');
          if (E.ui.button(c, scr.x + 10, scr.y + 30, 120, 34, near.epic ? 'FIGHT EPIC' : 'Attack', { color: '#a5432b', size: 14 })) startEncounter(near, 'fight');
        }
      }

      // eat hint
      var canEatHere = props.some(function (p) {
        return S.dist(p.x, p.y, player.x, player.y) < 90 &&
          ((p.kind === 'bush' && p.fruit > 0 && player.stats.diet !== 'carn') || (p.kind === 'meat' && p.fruit > 0 && player.stats.diet !== 'herb'));
      });
      if (canEatHere) E.ui.text(c, 'press E to eat', W / 2, H - 128, { size: 15, bold: true, align: 'center', color: '#ffe98a' });

      // menu + help buttons
      if (E.ui.iconButton(c, W - 36, 32, 15, function (cc) {
        cc.fillStyle = '#fff'; cc.font = 'bold 18px Trebuchet MS'; cc.textAlign = 'center'; cc.textBaseline = 'middle'; cc.fillText('?', 0, 1);
      }, { color: helpOpen ? '#3fa14f' : '#2b6ea5' })) helpOpen = !helpOpen;
      if (E.ui.iconButton(c, W - 76, 32, 15, function (cc) {
        cc.strokeStyle = '#fff'; cc.lineWidth = 2.5;
        cc.beginPath(); cc.moveTo(-6, -5); cc.lineTo(6, -5); cc.moveTo(-6, 0); cc.lineTo(6, 0); cc.moveTo(-6, 5); cc.lineTo(6, 5); cc.stroke();
      })) { S.game.state.dnaPoints = player.dnaPts; S.game.save(); E.goto('menu', {}); }

      if (respawnT > 0) {
        c.fillStyle = 'rgba(10,5,5,0.45)'; c.fillRect(0, 0, W, H);
        E.ui.text(c, 'returning to the nest...', W / 2, H / 2, { size: 28, bold: true, align: 'center', color: '#ff9c9c' });
      }

      if (helpOpen) {
        E.ui.panel(c, W / 2 - 250, H / 2 - 150, 500, 290);
        var lines = [
          'CREATURE STAGE',
          '',
          'Move: WASD / arrows / click. Wheel: zoom. E: eat nearby food.',
          'Approach a creature: Socialize (match the move it asks for',
          'with your Sing / Dance / Charm / Pose) or Attack it.',
          'Befriend 3 of a species to ally them. Wipe them out instead',
          'if that is your way. Either grows your BRAIN.',
          'Allied friends can join your pack and help you.',
          'Evolve at your nest to spend DNA on new parts.',
          'Fill the brain bar to found a TRIBE!',
        ];
        for (var li = 0; li < lines.length; li++) {
          E.ui.text(c, lines[li], W / 2, H / 2 - 118 + li * 25, { size: li === 0 ? 18 : 14, bold: li === 0, align: 'center', color: '#dbeeff' });
        }
        if (E.ui.button(c, W / 2 - 50, H / 2 + 104, 100, 30, 'Close')) helpOpen = false;
      }
    },

    drawEncounter: function (c) {
      var W = E.W, H = E.H;
      var enc = encounter, cr = enc.target;
      var pw = 480, px = W / 2 - pw / 2, py = H - 190;
      E.ui.panel(c, px, py, pw, 120, { r: 16 });
      var title = (enc.mode === 'social' ? 'Impress the ' : 'Fight the ') + (cr.epic ? 'EPIC' : cr.species.name) + '!';
      E.ui.text(c, title, px + pw / 2, py + 24, { size: 16, bold: true, align: 'center', color: enc.mode === 'social' ? '#f5c0e0' : '#ffb08a' });

      if (enc.mode === 'social') {
        // what they want
        E.ui.text(c, 'they want:', px + 22, py + 52, { size: 13, color: '#cde7ff' });
        c.save();
        c.font = 'bold 30px Trebuchet MS'; c.textAlign = 'center';
        c.fillStyle = MOVE_COLORS[enc.wantMove];
        c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 4;
        c.fillText(MOVE_ICONS[enc.wantMove], px + 120, py + 60);
        c.restore();
        E.ui.text(c, enc.wantMove.toUpperCase(), px + 120, py + 78, { size: 11, bold: true, align: 'center', color: MOVE_COLORS[enc.wantMove] });
        // hearts progress
        for (var hh = 0; hh < enc.need; hh++) {
          c.save();
          c.font = '22px Trebuchet MS'; c.textAlign = 'center';
          c.fillStyle = hh < enc.progress ? '#e08fd0' : 'rgba(255,255,255,0.2)';
          c.fillText('♥', px + pw - 90 + hh * 26, py + 30);
          c.restore();
        }
        // move buttons
        for (var i = 0; i < SOCIAL_MOVES.length; i++) {
          var mv = SOCIAL_MOVES[i];
          var lvl = player.stats[mv];
          var bx = px + 160 + i * 78;
          if (E.ui.button(c, bx, py + 44, 72, 42, MOVE_ICONS[mv] + ' ' + lvl, { size: 15, color: MOVE_COLORS[mv], disabled: lvl <= 0 })) socialAttempt(mv);
          E.ui.text(c, mv, bx + 36, py + 100, { size: 11, align: 'center', color: '#cde7ff' });
        }
      } else {
        for (var j = 0; j < ATTACK_MOVES.length; j++) {
          var am = ATTACK_MOVES[j];
          var alvl = player.stats[am];
          var abx = px + 30 + j * 88;
          var cd = abilityCd[am] || 0;
          if (E.ui.button(c, abx, py + 44, 80, 42, MOVE_ICONS[am] + ' ' + alvl, { size: 15, color: MOVE_COLORS[am], disabled: alvl <= 0 || cd > 0 })) attackAttempt(am);
          if (cd > 0) E.ui.bar(c, abx, py + 90, 80, 6, 1 - cd / 2.2, '#cde7ff');
          E.ui.text(c, am, abx + 40, py + 108, { size: 11, align: 'center', color: '#cde7ff' });
        }
        // posse assists
        if (posse.length) E.ui.text(c, 'pack: +' + posse.length + ' helping!', px + pw - 20, py + 108, { size: 11, align: 'right', color: '#9fe8a9' });
      }
      if (E.ui.button(c, px + pw - 34, py + 8, 26, 26, 'x', { size: 13, r: 13, color: '#5a5a66' })) endEncounter();
    },
  };
})();
