/* Sporelike — parts.js
 * Catalog of cell parts and creature parts with costs and ability stats (levels 1-5).
 * All parts are original designs, functionally inspired by classic evolution-game roles. */
'use strict';
window.S = window.S || {};

/* ---------- CELL STAGE PARTS ----------
 * type: mouth | move | attack
 * Unlocked progressively by eating meteor-shard part drops. */
S.cellParts = [
  { id: 'filter',   name: 'Filter Mouth', type: 'mouth', diet: 'herb',  cost: 15, desc: 'Eats plant matter.\nGentle and safe.' },
  { id: 'jaw',      name: 'Snap Jaw',     type: 'mouth', diet: 'carn',  cost: 15, desc: 'Eats meat chunks and\nbites other cells.' },
  { id: 'sucker',   name: 'Sucker',       type: 'mouth', diet: 'omni',  cost: 25, desc: 'Sips both plants and\nmeat. Adaptable.' },
  { id: 'flagella', name: 'Flagella',     type: 'move',  speed: 1,      cost: 10, desc: 'Whip-tail. +Speed.' },
  { id: 'cilia',    name: 'Cilia',        type: 'move',  speed: 0.6, turn: 1, cost: 10, desc: 'Fine hairs. +Turning,\na little speed.' },
  { id: 'jet',      name: 'Bio-Jet',      type: 'move',  speed: 1.6,    cost: 25, desc: 'Water jet. Big burst\nof speed.' },
  { id: 'spike',    name: 'Spike',        type: 'attack', dmg: 1,       cost: 15, desc: 'Stabs cells you ram.\nAlso a deterrent.' },
  { id: 'zapper',   name: 'Zapper',       type: 'attack', dmg: 0, stun: 1, cost: 25, desc: 'Shocks nearby cells,\nstunning them briefly.' },
  { id: 'toxin',    name: 'Toxin Sac',    type: 'attack', dmg: 0.5, poison: 1, cost: 25, desc: 'Leaves a poison trail\npredators avoid.' },
];
S.cellPartById = {};
S.cellParts.forEach(function (p) { S.cellPartById[p.id] = p; });

/* ---------- CREATURE PARTS ----------
 * cat: mouth | eye | grasper | foot | weapon | detail | wing
 * stats are ability levels contributing to the creature's totals (max useful level 5).
 * cost = DNA points in the editor. */
S.parts = [
  /* Mouths — determine diet; grant bite + sing */
  { id: 'm_beak',    cat: 'mouth', name: 'Snapper Beak',  cost: 25, diet: 'carn', stats: { bite: 3, sing: 1 }, desc: 'Carnivore. Bite 3, Sing 1' },
  { id: 'm_muncher', cat: 'mouth', name: 'Grazer Muncher',cost: 25, diet: 'herb', stats: { bite: 1, sing: 3 }, desc: 'Herbivore. Sing 3, Bite 1' },
  { id: 'm_gob',     cat: 'mouth', name: 'Gobbler',       cost: 35, diet: 'omni', stats: { bite: 2, sing: 2 }, desc: 'Omnivore. Bite 2, Sing 2' },
  { id: 'm_needle',  cat: 'mouth', name: 'Needle Trunk',  cost: 45, diet: 'omni', stats: { bite: 1, sing: 4, spit: 1 }, desc: 'Omnivore. Sing 4, Spit 1' },
  { id: 'm_croc',    cat: 'mouth', name: 'Vice Maw',      cost: 55, diet: 'carn', stats: { bite: 5 }, desc: 'Carnivore. Bite 5' },
  { id: 'm_flute',   cat: 'mouth', name: 'Flute Bill',    cost: 55, diet: 'herb', stats: { sing: 5, bite: 1 }, desc: 'Herbivore. Sing 5' },

  /* Eyes — enable sight; small sneak/charm bonuses */
  { id: 'e_dot',    cat: 'eye', name: 'Beady Eye',   cost: 10, stats: {}, desc: 'A humble eye.' },
  { id: 'e_stalk',  cat: 'eye', name: 'Stalk Eye',   cost: 15, stats: { sneak: 1 }, desc: 'Periscope vision. Sneak 1' },
  { id: 'e_big',    cat: 'eye', name: 'Peeper',      cost: 15, stats: { charm: 1 }, desc: 'Adorable. Charm 1' },
  { id: 'e_mean',   cat: 'eye', name: 'Glare Eye',   cost: 15, stats: { pose: 1 }, desc: 'Intimidating. Pose 1' },

  /* Graspers (arms/hands) — strike */
  { id: 'g_stub',   cat: 'grasper', name: 'Stub Arm',    cost: 20, stats: { strike: 1 }, desc: 'Strike 1' },
  { id: 'g_claw',   cat: 'grasper', name: 'Scrapper Claw', cost: 35, stats: { strike: 3 }, desc: 'Strike 3' },
  { id: 'g_mitt',   cat: 'grasper', name: 'Drummer Mitt', cost: 35, stats: { strike: 1, dance: 2 }, desc: 'Strike 1, Dance 2' },
  { id: 'g_razor',  cat: 'grasper', name: 'Razor Talon', cost: 55, stats: { strike: 5 }, desc: 'Strike 5' },

  /* Feet/legs — speed, dance, jump, charge */
  { id: 'f_nub',    cat: 'foot', name: 'Nub Foot',     cost: 20, stats: { speed: 1, dance: 1 }, desc: 'Speed 1, Dance 1' },
  { id: 'f_hoof',   cat: 'foot', name: 'Thumper Hoof', cost: 35, stats: { speed: 3, charge: 2 }, desc: 'Speed 3, Charge 2' },
  { id: 'f_tap',    cat: 'foot', name: 'Tapper Toes',  cost: 35, stats: { speed: 2, dance: 3 }, desc: 'Speed 2, Dance 3' },
  { id: 'f_spring', cat: 'foot', name: 'Spring Shank', cost: 55, stats: { speed: 4, dance: 1, jump: 2 }, desc: 'Speed 4, Jump 2' },

  /* Weapons — horns/spikes: charge, strike, pose */
  { id: 'w_horn',   cat: 'weapon', name: 'Ram Horn',    cost: 25, stats: { charge: 3 }, desc: 'Charge 3' },
  { id: 'w_spikes', cat: 'weapon', name: 'Back Spikes', cost: 25, stats: { pose: 2, strike: 1 }, desc: 'Pose 2, Strike 1' },
  { id: 'w_club',   cat: 'weapon', name: 'Tail Club',   cost: 45, stats: { strike: 2, charge: 2 }, desc: 'Strike 2, Charge 2' },
  { id: 'w_spitter',cat: 'weapon', name: 'Spit Gland',  cost: 45, stats: { spit: 4 }, desc: 'Spit 4 (ranged!)' },

  /* Details — charm, pose, sneak */
  { id: 'd_frill',  cat: 'detail', name: 'Neck Frill',  cost: 15, stats: { charm: 2 }, desc: 'Charm 2' },
  { id: 'd_plume',  cat: 'detail', name: 'Plume Crest', cost: 25, stats: { charm: 2, pose: 2 }, desc: 'Charm 2, Pose 2' },
  { id: 'd_moss',   cat: 'detail', name: 'Moss Tufts',  cost: 15, stats: { sneak: 2 }, desc: 'Sneak 2' },
  { id: 'd_lantern',cat: 'detail', name: 'Glow Lantern',cost: 25, stats: { charm: 3, sneak: -1 }, desc: 'Charm 3, Sneak -1' },

  /* Wings */
  { id: 'wing_stub',cat: 'wing', name: 'Flutter Wing', cost: 35, stats: { glide: 2, dance: 1 }, desc: 'Glide 2, Dance 1' },
  { id: 'wing_big', cat: 'wing', name: 'Soar Wing',    cost: 55, stats: { glide: 4 }, desc: 'Glide 4' },
];
S.partById = {};
S.parts.forEach(function (p) { S.partById[p.id] = p; });
S.partCats = ['mouth', 'eye', 'grasper', 'foot', 'weapon', 'detail', 'wing'];
S.partCatNames = { mouth: 'Mouths', eye: 'Eyes', grasper: 'Graspers', foot: 'Feet', weapon: 'Weapons', detail: 'Details', wing: 'Wings' };

/* Compute total ability stats for a creature dna. */
S.creatureStats = function (dna) {
  var st = { bite: 0, strike: 0, spit: 0, charge: 0, sing: 0, dance: 0, charm: 0, pose: 0, speed: 1, sneak: 0, glide: 0, jump: 0, health: 3 };
  var diet = null;
  (dna.parts || []).forEach(function (pp) {
    var def = S.partById[pp.id];
    if (!def) return;
    var mult = pp.mirror ? 1 : 1; // mirrored pairs count once for balance
    Object.keys(def.stats || {}).forEach(function (k) {
      st[k] = (st[k] || 0) + def.stats[k] * mult;
    });
    if (def.cat === 'mouth' && !diet) diet = def.diet;
    if (def.cat === 'foot') st.health += 0.5;
  });
  // Body size adds health
  var size = 0;
  (dna.spine || []).forEach(function (s) { size += s.r; });
  st.health = Math.round(st.health + size / 26);
  Object.keys(st).forEach(function (k) { if (k !== 'health' && k !== 'speed') st[k] = S.clamp(st[k], 0, 5); });
  st.speed = S.clamp(st.speed, 1, 5);
  st.diet = diet || 'herb';
  st.social = Math.max(st.sing, st.dance, st.charm, st.pose);
  st.attack = Math.max(st.bite, st.strike, st.spit, st.charge);
  return st;
};

/* Cost of a creature dna in DNA points. */
S.creatureCost = function (dna) {
  var c = 0;
  (dna.parts || []).forEach(function (pp) {
    var def = S.partById[pp.id];
    if (def) c += def.cost * (pp.mirror ? 2 : 1) * 0.75 + def.cost * 0.25; // mirrored pairs discounted
  });
  c += Math.max(0, (dna.spine || []).length - 3) * 10; // extra vertebrae
  return Math.round(c);
};
