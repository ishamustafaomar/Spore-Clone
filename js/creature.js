/* Sporelike — creature.js
 * Procedural creature model + animated vector renderer.
 *
 * DNA format:
 * {
 *   name: 'Wobblorb',
 *   colors: { base:'#7ac74f', belly:'#e8d59a', detail:'#c0392b' },
 *   spine: [{x,y,r}, ...]        // side view, head first (largest x), facing +x
 *   parts: [{ id, seg, ang, sc, mirror }]
 *       seg   : spine index the part is attached to
 *       ang   : attachment angle on that segment circle (0 = forward, -PI/2 = up)
 *       sc    : part scale multiplier
 *       mirror: draw as a near/far pair (legs, arms, wings, eyes)
 * }
 *
 * Render opts:
 * { x, y, scale, facing(1|-1), t(seconds), walk(0..1), phase, mood, mouthOpen(0..1),
 *   shadow(bool), alpha, tint, lift(extra y lift), dead(bool) }
 * The creature's feet touch (x, y); the body is lifted by its legs automatically.
 */
'use strict';
window.S = window.S || {};

(function () {

  /* ---------- helpers ---------- */
  function smoothPath(c, pts, close) {
    if (pts.length < 3) return;
    c.beginPath();
    c.moveTo((pts[0].x + pts[pts.length - 1].x) / 2, (pts[0].y + pts[pts.length - 1].y) / 2);
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], n = pts[(i + 1) % pts.length];
      c.quadraticCurveTo(p.x, p.y, (p.x + n.x) / 2, (p.y + n.y) / 2);
    }
    if (close !== false) c.closePath();
  }

  function hasLegs(dna) {
    for (var i = 0; i < dna.parts.length; i++) {
      var def = S.partById[dna.parts[i].id];
      if (def && def.cat === 'foot') return true;
    }
    return false;
  }

  function legLength(dna) {
    var maxR = 0;
    dna.spine.forEach(function (s) { maxR = Math.max(maxR, s.r); });
    var sc = 1;
    dna.parts.forEach(function (p) { var d = S.partById[p.id]; if (d && d.cat === 'foot') sc = Math.max(sc, p.sc || 1); });
    return maxR * 0.9 * sc + 8;
  }

  /* body bottom (max y+r) in local coords */
  function bodyBottom(dna) {
    var b = -1e9;
    dna.spine.forEach(function (s) { b = Math.max(b, s.y + s.r); });
    return b;
  }

  /* ---------- part drawing ----------
   * Each drawer runs with origin at attachment point, +x pointing outward from
   * the body along the attachment angle already applied where useful.
   * ctx state: fillStyle etc. free to change (wrapped in save/restore). */

  function drawEye(c, pp, dna, o, px, py, s) {
    var blink = Math.max(0, Math.sin(o.t * 1.3 + px * 0.13) - 0.965) / 0.035; // occasional blink
    var openY = 1 - blink;
    var id = pp.id;
    c.save();
    c.translate(px, py);
    if (id === 'e_stalk') {
      c.strokeStyle = S.shade(dna.colors.base, -0.25);
      c.lineWidth = 3.5 * s;
      c.beginPath(); c.moveTo(0, 0);
      var top = -14 * s + Math.sin(o.t * 2) * 1.5;
      c.quadraticCurveTo(2 * s, top / 2, 0, top);
      c.stroke();
      c.translate(0, top);
    }
    var r = (id === 'e_big' ? 8 : id === 'e_dot' ? 3.5 : 6) * s;
    if (id === 'e_dot') {
      c.fillStyle = '#1b1b22';
      c.beginPath(); c.ellipse(0, 0, r, r * openY + 0.4, 0, 0, S.TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.beginPath(); c.arc(-r * 0.3, -r * 0.35, r * 0.3, 0, S.TAU); c.fill();
    } else {
      c.fillStyle = '#fdfdf4';
      c.strokeStyle = S.shade(dna.colors.base, -0.4); c.lineWidth = 1.6 * s;
      c.beginPath(); c.ellipse(0, 0, r, Math.max(r * 0.12, r * openY), 0, 0, S.TAU); c.fill(); c.stroke();
      if (openY > 0.3) {
        var look = o.mood === 'sleep' ? 0 : S.clamp(Math.sin(o.t * 0.7 + py), -1, 1);
        c.fillStyle = '#23232d';
        c.beginPath(); c.arc(look * r * 0.35 + r * 0.15, 0, r * 0.45 * openY, 0, S.TAU); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.9)';
        c.beginPath(); c.arc(look * r * 0.35, -r * 0.25, r * 0.16, 0, S.TAU); c.fill();
      }
      if (id === 'e_mean') { // angry lid
        c.fillStyle = S.shade(dna.colors.base, -0.15);
        c.beginPath(); c.moveTo(-r, -r * 0.9); c.lineTo(r, -r * 0.1); c.lineTo(r, -r * 1.4); c.lineTo(-r, -r * 1.4); c.closePath(); c.fill();
      }
    }
    c.restore();
  }

  function drawMouth(c, pp, dna, o, px, py, s) {
    var open = (o.mouthOpen || 0) + (o.mood === 'sing' ? 0.35 + Math.sin(o.t * 7) * 0.3 : 0) + (o.mood === 'attack' ? 0.6 : 0);
    open = S.clamp(open, 0, 1);
    var dc = dna.colors.detail;
    var id = pp.id;
    c.save();
    c.translate(px, py);
    c.fillStyle = dc;
    c.strokeStyle = S.shade(dc, -0.35); c.lineWidth = 1.5 * s;
    if (id === 'm_beak' || id === 'm_croc') {
      var L = (id === 'm_croc' ? 26 : 16) * s;
      var hh = (id === 'm_croc' ? 7 : 6) * s;
      var gap = open * 10 * s;
      // upper
      c.beginPath(); c.moveTo(0, -hh - gap * 0.4); c.quadraticCurveTo(L * 0.7, -hh - gap * 0.5, L, -gap * 0.5 - 1);
      c.quadraticCurveTo(L * 0.6, -gap * 0.4, 0, -gap * 0.3); c.closePath(); c.fill(); c.stroke();
      // lower
      c.beginPath(); c.moveTo(0, hh * 0.8 + gap * 0.4); c.quadraticCurveTo(L * 0.65, hh + gap * 0.5, L * 0.9, gap * 0.5 + 1);
      c.quadraticCurveTo(L * 0.55, gap * 0.4, 0, gap * 0.3); c.closePath(); c.fill(); c.stroke();
      if (id === 'm_croc') { // teeth
        c.fillStyle = '#fffbe8';
        for (var i = 1; i <= 3; i++) {
          var tx = L * 0.25 * i;
          c.beginPath(); c.moveTo(tx - 2 * s, -gap * 0.5 - 1); c.lineTo(tx, -gap * 0.5 + 4 * s); c.lineTo(tx + 2 * s, -gap * 0.5 - 1); c.closePath(); c.fill();
        }
      }
    } else if (id === 'm_needle' || id === 'm_flute') {
      var len = (id === 'm_flute' ? 24 : 20) * s;
      c.lineWidth = (id === 'm_flute' ? 7 : 4) * s;
      c.strokeStyle = dc;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, 0);
      c.quadraticCurveTo(len * 0.6, 2 * s + open * 4, len, 6 * s + open * 5);
      c.stroke();
      c.lineCap = 'butt';
      if (o.mood === 'sing') { // music note puffs handled by stages; draw bell opening
        c.fillStyle = S.shade(dc, -0.3);
        c.beginPath(); c.arc(len, 6 * s + open * 5, 3 * s + open * 2, 0, S.TAU); c.fill();
      }
    } else { // muncher / gob — soft lips
      var w = (id === 'm_gob' ? 15 : 11) * s;
      c.beginPath();
      c.ellipse(w * 0.35, 0, w, (4 + open * 8) * s, 0.15, 0, S.TAU);
      c.fillStyle = S.shade(dc, -0.5); c.fill();
      c.beginPath();
      c.ellipse(w * 0.35, -(3 + open * 7) * s, w, 4 * s, 0.1, Math.PI, 0);
      c.fillStyle = dc; c.fill(); c.stroke();
      c.beginPath();
      c.ellipse(w * 0.35, (3 + open * 7) * s, w * 0.9, 3.4 * s, -0.05, 0, Math.PI);
      c.fillStyle = dc; c.fill(); c.stroke();
    }
    c.restore();
  }

  function drawGrasper(c, pp, dna, o, px, py, s, side) {
    // side: 0 near, 1 far
    var base = side ? S.shade(dna.colors.base, -0.22) : dna.colors.base;
    var dc = side ? S.shade(dna.colors.detail, -0.22) : dna.colors.detail;
    var L = 15 * s;
    var swing;
    if (o.mood === 'attack') swing = Math.sin(o.t * 14) * 1.1 - 0.4;
    else if (o.mood === 'dance') swing = Math.sin(o.t * 6 + side * Math.PI) * 1.2 - 1.6;
    else if (o.mood === 'charm') swing = -1.2 + Math.sin(o.t * 3) * 0.2;
    else swing = Math.sin(o.t * 2 + side * 2.1) * 0.15 + 0.55 + (o.walk || 0) * Math.sin((o.phase || 0) * 2 + side * Math.PI) * 0.5;
    var ex = px + Math.cos(swing) * L, ey = py + Math.sin(swing) * L;
    var hx = ex + Math.cos(swing + 0.7) * L * 0.9, hy = ey + Math.sin(swing + 0.7) * L * 0.9;
    c.save();
    c.strokeStyle = base; c.lineWidth = 5.5 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(px, py); c.lineTo(ex, ey); c.lineTo(hx, hy); c.stroke();
    c.lineCap = 'butt';
    c.translate(hx, hy);
    c.rotate(swing + 0.7);
    var id = pp.id;
    c.fillStyle = dc; c.strokeStyle = S.shade(dc, -0.35); c.lineWidth = 1.2 * s;
    if (id === 'g_claw' || id === 'g_razor') {
      var n = id === 'g_razor' ? 3 : 3, cl = (id === 'g_razor' ? 11 : 7) * s;
      for (var i = 0; i < n; i++) {
        var a = (i - 1) * 0.45;
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(Math.cos(a) * cl * 0.7, Math.sin(a) * cl * 0.7 - 2 * s, Math.cos(a) * cl, Math.sin(a) * cl);
        c.quadraticCurveTo(Math.cos(a) * cl * 0.6, Math.sin(a) * cl * 0.6 + 2 * s, 0, 2 * s);
        c.closePath(); c.fill(); c.stroke();
      }
    } else if (id === 'g_mitt') {
      c.beginPath(); c.arc(2 * s, 0, 6.5 * s, 0, S.TAU); c.fill(); c.stroke();
    } else {
      c.beginPath(); c.ellipse(2 * s, 0, 5 * s, 4 * s, 0, 0, S.TAU); c.fill(); c.stroke();
    }
    c.restore();
  }

  function drawLeg(c, pp, dna, o, hipX, hipY, groundY, s, side, phaseOff) {
    var base = side ? S.shade(dna.colors.base, -0.22) : dna.colors.base;
    var dc = side ? S.shade(dna.colors.detail, -0.22) : dna.colors.detail;
    var walk = o.walk || 0;
    var ph = (o.phase || 0) * 2 + phaseOff;
    var stepX = walk * Math.sin(ph) * 9 * s;
    var stepY = walk * Math.max(0, Math.cos(ph)) * 6 * s;
    if (o.mood === 'dance') { stepX = Math.sin(o.t * 6 + phaseOff) * 6; stepY = Math.max(0, Math.sin(o.t * 12 + phaseOff)) * 5; }
    var fx = hipX + 2 + stepX, fy = groundY - stepY;
    // two-bone IK
    var dx = fx - hipX, dy = fy - hipY;
    var d = Math.min(Math.sqrt(dx * dx + dy * dy), 0.999 * (fy - hipY + 24 * s));
    var L1 = Math.max(d * 0.62, 10);
    var a = Math.atan2(dy, dx);
    var cosK = S.clamp((d * d) / (2 * L1 * d), -1, 1);
    var bend = Math.acos(cosK) * 0.9;
    var kx = hipX + Math.cos(a - bend) * L1, ky = hipY + Math.sin(a - bend) * L1;
    c.save();
    c.strokeStyle = base; c.lineWidth = 6.5 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(hipX, hipY); c.lineTo(kx, ky); c.lineTo(fx, fy); c.stroke();
    c.lineCap = 'butt';
    // foot
    c.translate(fx, fy);
    c.fillStyle = dc; c.strokeStyle = S.shade(dc, -0.35); c.lineWidth = 1.2 * s;
    var id = pp.id;
    if (id === 'f_hoof') {
      c.beginPath(); c.moveTo(-4 * s, 0); c.lineTo(8 * s, 0); c.lineTo(6 * s, -6 * s); c.lineTo(-3 * s, -6 * s); c.closePath(); c.fill(); c.stroke();
    } else if (id === 'f_tap') {
      for (var i = 0; i < 3; i++) { c.beginPath(); c.ellipse(2 + i * 4.2 * s, -1.5 * s, 3.4 * s, 2.6 * s, 0, 0, S.TAU); c.fill(); }
      c.stroke();
    } else if (id === 'f_spring') {
      c.beginPath(); c.ellipse(3 * s, -2 * s, 7 * s, 3 * s, 0, 0, S.TAU); c.fill(); c.stroke();
      c.strokeStyle = S.shade(dc, -0.2); c.lineWidth = 2 * s;
      c.beginPath(); c.arc(0, -6 * s, 4 * s, 0, Math.PI * 1.4); c.stroke();
    } else {
      c.beginPath(); c.ellipse(2.5 * s, -2 * s, 6 * s, 3.5 * s, 0, 0, S.TAU); c.fill(); c.stroke();
    }
    c.restore();
  }

  function drawWeapon(c, pp, dna, o, px, py, s, ang) {
    var dc = dna.colors.detail;
    var id = pp.id;
    c.save();
    c.translate(px, py);
    c.rotate(ang);
    c.fillStyle = dc; c.strokeStyle = S.shade(dc, -0.35); c.lineWidth = 1.4 * s;
    if (id === 'w_horn') {
      c.beginPath();
      c.moveTo(-4 * s, 0);
      c.quadraticCurveTo(6 * s, -14 * s, 16 * s, -18 * s);
      c.quadraticCurveTo(8 * s, -8 * s, 5 * s, 2 * s);
      c.closePath(); c.fill(); c.stroke();
    } else if (id === 'w_spikes') {
      for (var i = -1; i <= 1; i++) {
        c.beginPath();
        c.moveTo(i * 9 * s - 4 * s, 2 * s);
        c.lineTo(i * 9 * s, -11 * s);
        c.lineTo(i * 9 * s + 4 * s, 2 * s);
        c.closePath(); c.fill(); c.stroke();
      }
    } else if (id === 'w_club') {
      c.beginPath(); c.arc(6 * s, 0, 8 * s, 0, S.TAU); c.fill(); c.stroke();
      for (var j = 0; j < 5; j++) {
        var a = j / 5 * S.TAU;
        c.beginPath();
        c.moveTo(6 * s + Math.cos(a) * 7 * s, Math.sin(a) * 7 * s);
        c.lineTo(6 * s + Math.cos(a) * 12 * s, Math.sin(a) * 12 * s);
        c.lineWidth = 2.4 * s; c.stroke();
      }
    } else if (id === 'w_spitter') {
      c.beginPath(); c.moveTo(-7 * s, 2 * s); c.quadraticCurveTo(-3 * s, -9 * s, 0, -10 * s);
      c.quadraticCurveTo(3 * s, -9 * s, 7 * s, 2 * s); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = S.shade(dc, -0.45);
      c.beginPath(); c.ellipse(0, -9 * s, 2.8 * s, 1.6 * s, 0, 0, S.TAU); c.fill();
    }
    c.restore();
  }

  function drawDetail(c, pp, dna, o, px, py, s, ang) {
    var dc = dna.colors.detail;
    var id = pp.id;
    c.save();
    c.translate(px, py);
    if (id === 'd_frill') {
      c.rotate(ang);
      c.fillStyle = S.withAlpha(dc, 0.85); c.strokeStyle = S.shade(dc, -0.3); c.lineWidth = 1.3 * s;
      c.beginPath();
      c.moveTo(0, 0);
      for (var i = 0; i <= 6; i++) {
        var a = -Math.PI * 0.75 + i / 6 * Math.PI * 1.0;
        var r = (13 + (i % 2) * 5) * s;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath(); c.fill(); c.stroke();
    } else if (id === 'd_plume') {
      c.rotate(ang);
      for (var j = -1; j <= 1; j++) {
        c.strokeStyle = j === 0 ? dc : S.shade(dc, 0.25);
        c.lineWidth = 3.6 * s; c.lineCap = 'round';
        var sway = Math.sin(o.t * 3 + j) * 2;
        c.beginPath(); c.moveTo(0, 0);
        c.quadraticCurveTo(j * 7 * s + sway, -12 * s, j * 11 * s + sway, -19 * s);
        c.stroke();
      }
      c.lineCap = 'butt';
    } else if (id === 'd_moss') {
      c.fillStyle = S.withAlpha('#5a7d3c', 0.9);
      for (var k = 0; k < 5; k++) {
        var aa = k / 5 * S.TAU;
        c.beginPath(); c.arc(Math.cos(aa) * 4 * s, Math.sin(aa) * 3 * s, 3.6 * s, 0, S.TAU); c.fill();
      }
    } else if (id === 'd_lantern') {
      c.strokeStyle = S.shade(dc, -0.2); c.lineWidth = 2.5 * s;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(4 * s, -10 * s, 0, -15 * s); c.stroke();
      var glow = 0.7 + Math.sin(o.t * 4) * 0.3;
      var g = c.createRadialGradient(0, -18 * s, 1, 0, -18 * s, 9 * s);
      g.addColorStop(0, 'rgba(255,240,150,' + (0.9 * glow) + ')');
      g.addColorStop(1, 'rgba(255,240,150,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(0, -18 * s, 9 * s, 0, S.TAU); c.fill();
      c.fillStyle = '#ffe98a';
      c.beginPath(); c.arc(0, -18 * s, 3.2 * s, 0, S.TAU); c.fill();
    }
    c.restore();
  }

  function drawWing(c, pp, dna, o, px, py, s, side) {
    var base = side ? S.shade(dna.colors.detail, -0.25) : dna.colors.detail;
    var flap = (o.mood === 'fly' ? Math.sin(o.t * 12) * 0.8 : Math.sin(o.t * 2.2) * 0.12) - 0.5;
    var big = pp.id === 'wing_big';
    var L = (big ? 30 : 18) * s;
    c.save();
    c.translate(px, py);
    c.rotate(flap * (side ? -0.6 : 1));
    c.fillStyle = S.withAlpha(base, 0.9);
    c.strokeStyle = S.shade(base, -0.3); c.lineWidth = 1.5 * s;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(-L * 0.5, -L * 0.9, -L, -L * 0.75);
    c.quadraticCurveTo(-L * 0.75, -L * 0.35, -L * 0.85, -L * 0.15);
    c.quadraticCurveTo(-L * 0.5, -L * 0.05, 0, 4 * s);
    c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  /* ---------- main renderer ---------- */
  S.drawCreature = function (c, dna, o) {
    o = o || {};
    var t = o.t !== undefined ? o.t : (S.engine ? S.engine.time : 0);
    o.t = t;
    var scale = o.scale || 1;
    var legs = hasLegs(dna);
    var legL = legs ? legLength(dna) : 0;
    var bottom = bodyBottom(dna);
    var breathe = Math.sin(t * 2.4) * 0.02 + 1;
    var bob = (o.walk || 0) * Math.abs(Math.sin((o.phase || 0) * 2)) * 3;
    if (o.mood === 'dance') bob = Math.abs(Math.sin(t * 6)) * 6;
    var lift = legs ? legL : 0;

    c.save();
    c.translate(o.x || 0, o.y || 0);
    if (o.alpha !== undefined) c.globalAlpha = o.alpha;

    // shadow (unscaled by facing)
    if (o.shadow !== false) {
      var len = 0;
      dna.spine.forEach(function (s2) { len = Math.max(len, Math.abs(s2.x) + s2.r); });
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.beginPath();
      c.ellipse(0, 0, len * scale * 0.9, Math.max(5, len * scale * 0.22), 0, 0, S.TAU);
      c.fill();
    }

    c.scale((o.facing || 1) * scale, scale);
    if (o.dead) c.rotate(Math.PI * 0.5);
    c.translate(0, -lift - bottom - bob + (o.lift || 0));

    var groundY = bottom + lift + bob; // in body-local coords, where feet touch

    // Collect parts by role
    var partsList = dna.parts || [];
    var eyes = [], mouths = [], graspers = [], feet = [], weapons = [], details = [], wings = [];
    partsList.forEach(function (pp) {
      var def = S.partById[pp.id];
      if (!def) return;
      if (def.cat === 'eye') eyes.push(pp);
      else if (def.cat === 'mouth') mouths.push(pp);
      else if (def.cat === 'grasper') graspers.push(pp);
      else if (def.cat === 'foot') feet.push(pp);
      else if (def.cat === 'weapon') weapons.push(pp);
      else if (def.cat === 'detail') details.push(pp);
      else if (def.cat === 'wing') wings.push(pp);
    });

    function attach(pp) {
      var seg = dna.spine[S.clamp(pp.seg, 0, dna.spine.length - 1)];
      var a = pp.ang !== undefined ? pp.ang : -Math.PI / 2;
      return {
        x: seg.x + Math.cos(a) * seg.r * 0.92,
        y: seg.y + Math.sin(a) * seg.r * 0.92,
        ang: a, seg: seg,
      };
    }

    // 1. Far-side limbs & wings (mirrored pairs)
    wings.forEach(function (pp) { var at = attach(pp); drawWing(c, pp, dna, o, at.x, at.y - 2, (pp.sc || 1), 1); });
    graspers.forEach(function (pp) { if (pp.mirror !== false) { var at = attach(pp); drawGrasper(c, pp, dna, o, at.x, at.y, (pp.sc || 1), 1); } });
    var i;
    for (i = 0; i < feet.length; i++) {
      var pp = feet[i];
      if (pp.mirror !== false) {
        var at = attach(pp);
        drawLeg(c, pp, dna, o, at.seg.x, at.seg.y + at.seg.r * 0.5, groundY, (pp.sc || 1), 1, i * 2.1 + Math.PI);
      }
    }

    // 2. Behind-body weapons/details on the back (ang pointing up)
    weapons.forEach(function (pp) {
      var at = attach(pp);
      if (Math.sin(at.ang) < -0.3) drawWeapon(c, pp, dna, o, at.x, at.y, pp.sc || 1, at.ang + Math.PI / 2);
    });
    details.forEach(function (pp) {
      var at = attach(pp);
      if (pp.id === 'd_frill') drawDetail(c, pp, dna, o, at.x, at.y, pp.sc || 1, at.ang + Math.PI / 2);
    });

    // 3. Body blob
    var spine = dna.spine;
    var pts = [];
    var wob = function (idx) { return Math.sin(t * 2.1 + idx * 1.7) * 0.03; };
    var head = spine[0], tail = spine[spine.length - 1];
    pts.push({ x: head.x + head.r * (1 + wob(0)) * breathe, y: head.y });
    for (i = 0; i < spine.length; i++) pts.push({ x: spine[i].x, y: spine[i].y - spine[i].r * (1 + wob(i)) * breathe });
    pts.push({ x: tail.x - tail.r * (1 + wob(9)) * breathe, y: tail.y });
    for (i = spine.length - 1; i >= 0; i--) pts.push({ x: spine[i].x, y: spine[i].y + spine[i].r * (1 + wob(i + 5)) * breathe });

    var minY = 1e9, maxY = -1e9;
    spine.forEach(function (s2) { minY = Math.min(minY, s2.y - s2.r); maxY = Math.max(maxY, s2.y + s2.r); });
    var grad = c.createLinearGradient(0, minY, 0, maxY);
    grad.addColorStop(0, S.shade(dna.colors.base, 0.22));
    grad.addColorStop(0.62, dna.colors.base);
    grad.addColorStop(1, S.shade(dna.colors.base, -0.18));
    smoothPath(c, pts);
    c.fillStyle = grad;
    c.fill();
    c.strokeStyle = S.shade(dna.colors.base, -0.42);
    c.lineWidth = 2.2;
    c.stroke();

    // belly band
    c.save();
    smoothPath(c, pts);
    c.clip();
    c.fillStyle = S.withAlpha(dna.colors.belly, 0.85);
    c.beginPath();
    for (i = 0; i < spine.length; i++) {
      var s3 = spine[i];
      c.ellipse(s3.x, s3.y + s3.r * 0.75, s3.r * 0.95, s3.r * 0.55, 0, 0, S.TAU);
    }
    c.fill();
    c.restore();

    // 4. Back weapons pointing forward/up drawn over body; other details
    weapons.forEach(function (pp) {
      var at = attach(pp);
      if (Math.sin(at.ang) >= -0.3) drawWeapon(c, pp, dna, o, at.x, at.y, pp.sc || 1, at.ang + Math.PI / 2);
    });
    details.forEach(function (pp) {
      if (pp.id === 'd_frill') return;
      var at = attach(pp);
      drawDetail(c, pp, dna, o, at.x, at.y, pp.sc || 1, at.ang + Math.PI / 2);
    });

    // 5. Near-side limbs
    for (i = 0; i < feet.length; i++) {
      var pf = feet[i];
      var atf = attach(pf);
      drawLeg(c, pf, dna, o, atf.seg.x, atf.seg.y + atf.seg.r * 0.5, groundY, (pf.sc || 1), 0, i * 2.1);
    }
    graspers.forEach(function (pp) { var at = attach(pp); drawGrasper(c, pp, dna, o, at.x, at.y, (pp.sc || 1), 0); });
    wings.forEach(function (pp) { var at = attach(pp); drawWing(c, pp, dna, o, at.x - 3, at.y - 4, (pp.sc || 1), 0); });

    // 6. Face
    mouths.forEach(function (pp) { var at = attach(pp); drawMouth(c, pp, dna, o, at.x, at.y, pp.sc || 1); });
    eyes.forEach(function (pp) {
      var at = attach(pp);
      drawEye(c, pp, dna, o, at.x, at.y, pp.sc || 1);
      if (pp.mirror) drawEye(c, pp, dna, o, at.x - at.seg.r * 0.55, at.y - 1, (pp.sc || 1) * 0.92);
    });

    if (o.tint) {
      c.globalCompositeOperation = 'source-atop';
      // note: tint applies via overlay circle on body bounds
      c.fillStyle = o.tint;
      smoothPath(c, pts);
      c.fill();
      c.globalCompositeOperation = 'source-over';
    }

    c.restore();
  };

  /* Approx creature height in world units (for HUD placement) */
  S.creatureHeight = function (dna, scale) {
    var minY = 1e9, bottom = bodyBottom(dna);
    dna.spine.forEach(function (s) { minY = Math.min(minY, s.y - s.r); });
    var legs = hasLegs(dna) ? legLength(dna) : 0;
    return (bottom - minY + legs) * (scale || 1);
  };
  S.creatureHasLegs = hasLegs;
  /* Body-local -> render transform helpers (for editor hit-testing):
   * screen = (x + facing*scale*px, y + scale*(py - lift - bottom)) */
  S.creatureLift = function (dna) { return hasLegs(dna) ? legLength(dna) : 0; };
  S.creatureBottom = bodyBottom;

  /* ---------- default & random creatures ---------- */
  S.starterCreature = function (diet) {
    var mouth = diet === 'carn' ? 'm_beak' : diet === 'omni' ? 'm_gob' : 'm_muncher';
    return {
      name: 'Newling',
      colors: { base: '#78b74f', belly: '#e8d59a', detail: '#c46a3c' },
      spine: [
        { x: 26, y: -4, r: 15 },
        { x: 6, y: 0, r: 17 },
        { x: -16, y: 2, r: 13 },
        { x: -32, y: 4, r: 8 },
      ],
      parts: [
        { id: mouth, seg: 0, ang: 0.25, sc: 1, mirror: false },
        { id: 'e_big', seg: 0, ang: -1.25, sc: 1, mirror: true },
        { id: 'f_nub', seg: 1, ang: Math.PI / 2, sc: 1, mirror: true },
        { id: 'f_nub', seg: 2, ang: Math.PI / 2, sc: 1, mirror: true },
      ],
    };
  };

  var PALETTES = [
    ['#78b74f', '#e8d59a', '#c46a3c'], ['#5f8ddb', '#cfe3f7', '#3f5f9e'],
    ['#c95d63', '#f2d0a4', '#7a3b45'], ['#9a6fc2', '#e6d6f5', '#5d3a85'],
    ['#d9a441', '#f7ecc8', '#8a5a1e'], ['#4fb7a4', '#d8f3e9', '#2a6e60'],
    ['#b75f8e', '#f5d6e6', '#7c3760'], ['#8a9a3d', '#e9edc4', '#55611e'],
    ['#d97941', '#f7dcc8', '#8a3c1e'], ['#6fc2b5', '#eaf7f5', '#3a8578'],
  ];

  S.randomCreature = function (rng, opts) {
    rng = rng || S.rand;
    opts = opts || {};
    var pal = rng.pick(PALETTES);
    var segN = rng.int(3, 5);
    var spine = [];
    var x = 20 + segN * 7;
    for (var i = 0; i < segN; i++) {
      var r = (i === 0 ? rng.range(12, 18) : i === segN - 1 ? rng.range(6, 11) : rng.range(12, 20));
      spine.push({ x: x, y: rng.range(-6, 6), r: r });
      x -= r * 1.35 + 5;
    }
    var parts = [];
    var social = opts.social !== undefined ? opts.social : rng.chance(0.5);
    var mouthChoices = social ? ['m_muncher', 'm_flute', 'm_gob', 'm_needle'] : ['m_beak', 'm_croc', 'm_gob'];
    parts.push({ id: rng.pick(mouthChoices), seg: 0, ang: rng.range(0.1, 0.45), sc: rng.range(0.8, 1.2), mirror: false });
    parts.push({ id: rng.pick(['e_dot', 'e_stalk', 'e_big', 'e_mean']), seg: 0, ang: rng.range(-1.5, -0.9), sc: rng.range(0.8, 1.3), mirror: rng.chance(0.7) });
    var legRoll = rng.chance(0.9); // roll unconditionally so seeded sequences stay stable
    if (opts.legs === true || (opts.legs !== false && legRoll)) {
      var footId = rng.pick(['f_nub', 'f_hoof', 'f_tap', 'f_spring']);
      parts.push({ id: footId, seg: 1, ang: Math.PI / 2, sc: rng.range(0.8, 1.2), mirror: true });
      if (segN > 3) parts.push({ id: footId, seg: segN - 2, ang: Math.PI / 2, sc: rng.range(0.8, 1.2), mirror: true });
    }
    if (rng.chance(0.55)) parts.push({ id: rng.pick(['g_stub', 'g_claw', 'g_mitt', 'g_razor']), seg: 0, ang: rng.range(1.6, 2.2), sc: rng.range(0.8, 1.1), mirror: true });
    if (rng.chance(0.5)) parts.push({ id: rng.pick(['w_horn', 'w_spikes', 'w_club', 'w_spitter']), seg: rng.int(0, segN - 1), ang: -Math.PI / 2 + rng.range(-0.4, 0.4), sc: rng.range(0.8, 1.2), mirror: false });
    if (rng.chance(0.5)) parts.push({ id: rng.pick(['d_frill', 'd_plume', 'd_moss', 'd_lantern']), seg: rng.int(0, segN - 1), ang: -Math.PI / 2 + rng.range(-0.6, 0.6), sc: rng.range(0.8, 1.2), mirror: false });
    if (rng.chance(0.25)) parts.push({ id: rng.pick(['wing_stub', 'wing_big']), seg: 1, ang: -Math.PI / 2 + 0.3, sc: 1, mirror: true });
    return {
      name: S.nameGen(rng),
      colors: { base: pal[0], belly: pal[1], detail: pal[2] },
      spine: spine,
      parts: parts,
    };
  };

  /* ---------- cached thumbnails (portraits) ---------- */
  var thumbCache = {};
  S.creatureThumb = function (dna, size) {
    size = size || 64;
    var key = size + '|' + JSON.stringify(dna);
    if (thumbCache[key]) return thumbCache[key];
    var keys = Object.keys(thumbCache);
    if (keys.length > 40) delete thumbCache[keys[0]];
    var cv = document.createElement('canvas');
    cv.width = cv.height = size;
    var c = cv.getContext('2d');
    var len = 10;
    dna.spine.forEach(function (s) { len = Math.max(len, Math.abs(s.x) + s.r * 2); });
    var h = S.creatureHeight(dna, 1);
    var sc = size / Math.max(len * 2.1, h * 1.5);
    S.drawCreature(c, dna, { x: size / 2, y: size * 0.9, scale: sc, t: 1, shadow: false });
    thumbCache[key] = cv;
    return cv;
  };
})();
