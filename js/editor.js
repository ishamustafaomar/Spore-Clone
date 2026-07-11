/* Sporelike — editor.js
 * The Creature Creator: sculpt the spine, drag on parts, paint colors, watch stats.
 * params: { mode:'creature'|'sandbox', budget, dna?, onDone(dna, cost) } */
'use strict';
window.S = window.S || {};

S.editorStage = (function () {
  var E;
  var dna = null, params = null;
  var t = 0;
  var tab = 'mouth';                 // current palette tab ('paint' = colors)
  var dragPart = null;               // {id} being dragged from palette
  var grabbed = null;                // index into dna.parts being moved
  var grabbedSpine = -1;             // spine segment being dragged
  var selected = -1;                 // selected part index
  var previewMood = 'idle';
  var nameEditing = false;
  var keyListener = null;
  var helpOpen = false;

  // layout
  var PAL_W = 236;
  var anchor = { x: 0, y: 0, scale: 2 };

  var SWATCHES = {
    base:  ['#78b74f', '#5f8ddb', '#c95d63', '#9a6fc2', '#d9a441', '#4fb7a4', '#b75f8e', '#8a9a3d', '#d97941', '#6fc2b5', '#8d8d94', '#5b6ee1'],
    belly: ['#e8d59a', '#cfe3f7', '#f2d0a4', '#e6d6f5', '#f7ecc8', '#d8f3e9', '#f5d6e6', '#e9edc4', '#f7dcc8', '#eaf7f5', '#d8d8de', '#c3c9f2'],
    detail:['#c46a3c', '#3f5f9e', '#7a3b45', '#5d3a85', '#8a5a1e', '#2a6e60', '#7c3760', '#55611e', '#8a3c1e', '#3a8578', '#4a4a52', '#38418f'],
  };

  /* ---------- helpers ---------- */
  function cost() { return S.creatureCost(dna); }
  function remaining() { return (params.budget || 0) - cost(); }

  function localFromScreen(sx, sy) {
    var lift = S.creatureLift(dna), bottom = S.creatureBottom(dna);
    return {
      x: (sx - anchor.x) / anchor.scale,
      y: (sy - anchor.y) / anchor.scale + lift + bottom,
    };
  }
  function screenFromLocal(lx, ly) {
    var lift = S.creatureLift(dna), bottom = S.creatureBottom(dna);
    return {
      x: anchor.x + lx * anchor.scale,
      y: anchor.y + (ly - lift - bottom) * anchor.scale,
    };
  }
  function segAt(lx, ly) {
    var best = -1, bestD = 1e9;
    for (var i = 0; i < dna.spine.length; i++) {
      var s = dna.spine[i];
      var d = S.dist(lx, ly, s.x, s.y);
      if (d < s.r + 14 && d < bestD) { bestD = d; best = i; }
    }
    return best;
  }
  function partAt(lx, ly) {
    for (var i = dna.parts.length - 1; i >= 0; i--) {
      var pp = dna.parts[i];
      var seg = dna.spine[S.clamp(pp.seg, 0, dna.spine.length - 1)];
      var a = pp.ang !== undefined ? pp.ang : -Math.PI / 2;
      var px = seg.x + Math.cos(a) * seg.r * 0.92;
      var py = seg.y + Math.sin(a) * seg.r * 0.92;
      if (S.dist(lx, ly, px, py) < 13 * (pp.sc || 1) + 5) return i;
    }
    return -1;
  }
  function attachAt(pp, lx, ly) {
    var si = segAt(lx, ly);
    if (si < 0) return false;
    var seg = dna.spine[si];
    var ang = Math.atan2(ly - seg.y, lx - seg.x);
    var def = S.partById[pp.id];
    if (def.cat === 'foot') ang = S.clamp(ang, Math.PI * 0.3, Math.PI * 0.7); // feet under the body
    pp.seg = si;
    pp.ang = ang;
    return true;
  }
  function iconDna(partId) {
    var def = S.partById[partId];
    var ang = def.cat === 'foot' ? Math.PI / 2 : def.cat === 'mouth' ? 0.1 : def.cat === 'grasper' ? 1.9 : -Math.PI / 2;
    return {
      name: 'icon', colors: dna ? dna.colors : { base: '#78b74f', belly: '#e8d59a', detail: '#c46a3c' },
      spine: [{ x: 0, y: 0, r: 13 }],
      parts: [{ id: partId, seg: 0, ang: ang, sc: 1, mirror: false }],
    };
  }

  function startNameEdit() {
    if (keyListener) window.removeEventListener('keydown', keyListener);
    nameEditing = true;
    keyListener = function (e) {
      if (!nameEditing) return;
      if (e.key === 'Enter' || e.key === 'Escape') { nameEditing = false; return; }
      if (e.key === 'Backspace') { dna.name = dna.name.slice(0, -1); e.preventDefault(); return; }
      if (e.key.length === 1 && dna.name.length < 18) dna.name += e.key;
    };
    window.addEventListener('keydown', keyListener);
  }

  /* ---------- stage ---------- */
  return {
    _debug: function () { return { parts: dna && dna.parts.length, spine: dna && dna.spine.length, cost: dna && cost(), name: dna && dna.name }; },
    enter: function (p) {
      E = S.engine;
      params = p || {};
      params.budget = params.budget || 300;
      dna = S.clone(params.dna || S.game.state.dna || S.starterCreature('omni'));
      if (!dna.name) dna.name = S.nameGen();
      t = 0; tab = 'mouth'; dragPart = null; grabbed = null; selected = -1; grabbedSpine = -1;
      previewMood = 'idle'; helpOpen = false;
      S.audio.music('editor');
    },
    exit: function () {
      if (keyListener) { window.removeEventListener('keydown', keyListener); keyListener = null; }
      nameEditing = false;
    },
    update: function (dt) {
      t += dt;
      anchor.x = PAL_W + (E.W - PAL_W - 210) / 2;
      anchor.y = E.H * 0.72;
      anchor.scale = S.clamp(Math.min(E.W, E.H) / 340, 1.2, 2.6);

      var m = E.input;
      var loc = localFromScreen(m.mx, m.my);

      // modal help overlay: no world interaction underneath
      if (helpOpen) { E.updateParticles(dt); return; }

      // wheel: resize selected/hovered part, else fatten hovered segment
      if (m.wheel !== 0 && !m.uiHot) {
        var pi = grabbed !== null ? grabbed : partAt(loc.x, loc.y);
        if (pi >= 0) {
          var pp = dna.parts[pi];
          pp.sc = S.clamp((pp.sc || 1) - m.wheel * 0.1, 0.6, 1.7);
          S.audio.sfx('hover');
        } else {
          var si = segAt(loc.x, loc.y);
          if (si >= 0) {
            dna.spine[si].r = S.clamp(dna.spine[si].r - m.wheel * 1.6, 6, 30);
            S.audio.sfx('hover');
          }
        }
      }

      // click in world: grab part or spine segment
      if (m.mclicked && !m.uiHot && m.mx > PAL_W && !dragPart) {
        var hit = partAt(loc.x, loc.y);
        if (hit >= 0) {
          grabbed = hit; selected = hit;
        } else {
          var sg = segAt(loc.x, loc.y);
          if (sg >= 0) { grabbedSpine = sg; selected = -1; }
          else selected = -1;
        }
      }
      // right-click deletes part under cursor
      if (m.mrightClicked && m.mx > PAL_W) {
        var del = partAt(loc.x, loc.y);
        if (del >= 0) {
          var sp = screenFromLocal(loc.x, loc.y);
          E.burst(0, 0, '#ffffff', 0, 0, 0); // no-op keep particles array warm
          dna.parts.splice(del, 1);
          selected = -1; grabbed = null;
          S.audio.sfx('partRemove');
        }
      }

      // drag updates
      if (grabbed !== null) {
        if (m.mdown) {
          attachAt(dna.parts[grabbed], loc.x, loc.y);
        } else {
          // released: if off-body, remove (refund)
          if (segAt(loc.x, loc.y) < 0) {
            dna.parts.splice(grabbed, 1);
            selected = -1;
            S.audio.sfx('partRemove');
          } else S.audio.sfx('partPlace');
          grabbed = null;
        }
      }
      if (grabbedSpine >= 0) {
        if (m.mdown) {
          var s = dna.spine[grabbedSpine];
          s.y = S.clamp(loc.y, -34, 20);
          if (grabbedSpine > 0 && grabbedSpine < dna.spine.length - 1) {
            var prev = dna.spine[grabbedSpine - 1], nxt = dna.spine[grabbedSpine + 1];
            s.x = S.clamp(loc.x, nxt.x + 4, prev.x - 4);
          }
        } else grabbedSpine = -1;
      }
      // palette drag drop
      if (dragPart && !m.mdown) {
        if (m.mx > PAL_W) {
          var def = S.partById[dragPart.id];
          var npp = { id: dragPart.id, seg: 0, ang: -Math.PI / 2, sc: 1, mirror: def.cat === 'eye' || def.cat === 'foot' || def.cat === 'grasper' || def.cat === 'wing' };
          if (attachAt(npp, loc.x, loc.y)) {
            var testDna = S.clone(dna); testDna.parts.push(npp);
            if (params.mode !== 'sandbox' && (params.budget - S.creatureCost(testDna)) < 0) {
              E.toast('Not enough DNA points!', '#ff9c9c'); S.audio.sfx('error');
            } else {
              dna.parts.push(npp);
              selected = dna.parts.length - 1;
              S.audio.sfx('partPlace');
              var spx = screenFromLocal(loc.x, loc.y);
              E.burst((spx.x - anchor.x) / anchor.scale + 0, 0, '#9fe8ff', 0, 0, 0);
            }
          } else S.audio.sfx('partRemove');
        }
        dragPart = null;
      }
      if (E.keyPressed('Delete') || E.keyPressed('Backspace')) {
        if (!nameEditing && selected >= 0) { dna.parts.splice(selected, 1); selected = -1; grabbed = null; S.audio.sfx('partRemove'); }
      }
      E.updateParticles(dt);
    },

    draw: function (c) {
      var W = E.W, H = E.H;
      // background room
      var g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1d3b52'); g.addColorStop(0.72, '#2a5570'); g.addColorStop(0.75, '#3d6b50'); g.addColorStop(1, '#2e5240');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      // soft light circle behind creature
      var rg = c.createRadialGradient(anchor.x, anchor.y - 90, 10, anchor.x, anchor.y - 90, 340);
      rg.addColorStop(0, 'rgba(180,230,255,0.20)'); rg.addColorStop(1, 'rgba(180,230,255,0)');
      c.fillStyle = rg; c.fillRect(0, 0, W, H);
      // pedestal
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.beginPath(); c.ellipse(anchor.x, anchor.y + 8, 190, 26, 0, 0, S.TAU); c.fill();

      // ----- creature -----
      var mood = previewMood;
      var walk = mood === 'walk' ? 1 : 0;
      S.drawCreature(c, dna, {
        x: anchor.x, y: anchor.y, scale: anchor.scale, t: t,
        mood: mood === 'walk' ? 'idle' : mood, walk: walk, phase: t * 4,
      });

      // spine handles
      var loc = localFromScreen(E.input.mx, E.input.my);
      var hoverSeg = (E.input.mx > PAL_W && !E.input.uiHot) ? segAt(loc.x, loc.y) : -1;
      for (var i = 0; i < dna.spine.length; i++) {
        var sp = screenFromLocal(dna.spine[i].x, dna.spine[i].y);
        var hov = i === hoverSeg || i === grabbedSpine;
        c.beginPath(); c.arc(sp.x, sp.y, hov ? 7 : 5, 0, S.TAU);
        c.fillStyle = hov ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.35)';
        c.fill();
        c.strokeStyle = 'rgba(40,80,110,0.8)'; c.lineWidth = 2; c.stroke();
      }
      // selected part ring
      if (selected >= 0 && selected < dna.parts.length) {
        var pp2 = dna.parts[selected];
        var seg2 = dna.spine[S.clamp(pp2.seg, 0, dna.spine.length - 1)];
        var a2 = pp2.ang !== undefined ? pp2.ang : -Math.PI / 2;
        var pt = screenFromLocal(seg2.x + Math.cos(a2) * seg2.r * 0.92, seg2.y + Math.sin(a2) * seg2.r * 0.92);
        c.strokeStyle = 'rgba(255,255,160,0.9)'; c.lineWidth = 2;
        c.setLineDash([5, 4]);
        c.beginPath(); c.arc(pt.x, pt.y, 16 * (pp2.sc || 1) * anchor.scale * 0.55 + 8, 0, S.TAU); c.stroke();
        c.setLineDash([]);
      }

      // dragged palette part follows mouse
      if (dragPart) {
        var thumb = S.creatureThumb(iconDna(dragPart.id), 72);
        c.globalAlpha = 0.85;
        c.drawImage(thumb, E.input.mx - 36, E.input.my - 36);
        c.globalAlpha = 1;
      }

      this.drawPalette(c);
      this.drawStats(c);
      this.drawTopBar(c);
      this.drawBottomBar(c);

      if (helpOpen) {
        E.ui.panel(c, W / 2 - 240, H / 2 - 150, 480, 280);
        var lines = [
          'CREATURE CREATOR',
          '',
          'Drag parts from the left panel onto the body.',
          'Drag a placed part to move it - drop off-body to remove.',
          'Right-click a part to remove it (full refund).',
          'Mouse wheel over a part: resize it.',
          'Mouse wheel over the body: fatten / slim that segment.',
          'Drag the white dots to sculpt the spine.',
          '+ / - buttons grow or shrink the tail.',
          'A mouth is required to survive!',
        ];
        for (var li = 0; li < lines.length; li++) {
          E.ui.text(c, lines[li], W / 2, H / 2 - 118 + li * 24, { size: li === 0 ? 18 : 15, bold: li === 0, align: 'center', color: '#dbeeff' });
        }
        if (E.ui.button(c, W / 2 - 50, H / 2 + 92, 100, 32, 'Close')) helpOpen = false;
      }
    },

    /* ----- palette (left) ----- */
    drawPalette: function (c) {
      var H = E.H;
      E.ui.panel(c, 8, 64, PAL_W - 16, H - 148, { r: 16 });
      // tabs
      var tabs = S.partCats.concat(['paint']);
      var tw = (PAL_W - 32) / 4;
      for (var i = 0; i < tabs.length; i++) {
        var tx = 16 + (i % 4) * tw, ty = 74 + Math.floor(i / 4) * 34;
        var name = tabs[i] === 'paint' ? 'Paint' : S.partCatNames[tabs[i]].slice(0, 7);
        if (E.ui.button(c, tx, ty, tw - 4, 28, name, { size: 11, r: 8, active: tab === tabs[i], color: tabs[i] === 'paint' ? '#8a5fc2' : '#2b6ea5' })) tab = tabs[i];
      }
      var listY = 148;
      if (tab === 'paint') {
        var rows = [['base', 'Body'], ['belly', 'Belly'], ['detail', 'Detail']];
        for (var r = 0; r < rows.length; r++) {
          E.ui.text(c, rows[r][1], 22, listY + 14, { size: 14, bold: true, color: '#bfe0ff' });
          var sw = SWATCHES[rows[r][0]];
          for (var s2 = 0; s2 < sw.length; s2++) {
            var sx = 22 + (s2 % 6) * 33, sy = listY + 24 + Math.floor(s2 / 6) * 33;
            var hov = E.ui.pointIn(E.input.mx, E.input.my, sx, sy, 28, 28);
            if (hov) E.input.uiHot = true;
            E.ui.rr(c, sx, sy, 28, 28, 7);
            c.fillStyle = sw[s2]; c.fill();
            c.strokeStyle = dna.colors[rows[r][0]] === sw[s2] ? '#fff' : (hov ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.35)');
            c.lineWidth = dna.colors[rows[r][0]] === sw[s2] ? 3 : 1.5; c.stroke();
            if (hov && E.input.mclicked) { dna.colors[rows[r][0]] = sw[s2]; E.input.mclicked = false; S.audio.sfx('click'); }
          }
          listY += 96;
        }
        return;
      }
      // parts grid for tab
      var list = S.parts.filter(function (p) { return p.cat === tab; });
      for (var j = 0; j < list.length; j++) {
        var p = list[j];
        var px = 20 + (j % 2) * ((PAL_W - 40) / 2), py = listY + Math.floor(j / 2) * 108;
        var bw = (PAL_W - 48) / 2, bh = 98;
        var hov2 = E.ui.pointIn(E.input.mx, E.input.my, px, py, bw, bh);
        if (hov2) E.input.uiHot = true;
        // auto-mirrored categories drop as a pair, which costs 1.75x (see S.creatureCost)
        var mir = p.cat === 'eye' || p.cat === 'foot' || p.cat === 'grasper' || p.cat === 'wing';
        var price = Math.round(p.cost * (mir ? 1.75 : 1));
        var afford = params.mode === 'sandbox' || remaining() >= price;
        E.ui.rr(c, px, py, bw, bh, 12);
        c.fillStyle = hov2 && afford ? 'rgba(70,130,180,0.55)' : 'rgba(20,42,64,0.8)';
        c.fill();
        c.strokeStyle = hov2 && afford ? 'rgba(255,255,255,0.8)' : 'rgba(130,200,255,0.25)'; c.lineWidth = 1.5; c.stroke();
        var thumb = S.creatureThumb(iconDna(p.id), 56);
        c.globalAlpha = afford ? 1 : 0.35;
        c.drawImage(thumb, px + bw / 2 - 28, py + 4);
        c.globalAlpha = 1;
        E.ui.text(c, p.name, px + bw / 2, py + 72, { size: 11, align: 'center', color: afford ? '#e8f4ff' : '#8899aa' });
        E.ui.text(c, price + ' DNA' + (mir ? ' (pair)' : ''), px + bw / 2, py + 88, { size: 11, bold: true, align: 'center', color: afford ? '#9fe8a9' : '#c98080' });
        if (hov2) {
          if (E.input.mclicked && afford) { dragPart = { id: p.id }; E.input.mclicked = false; S.audio.sfx('hover'); }
          if (!dragPart) E.ui.tooltip(c, p.name + '\n' + p.desc, E.input.mx + 14, E.input.my + 8);
        }
      }
    },

    /* ----- stats (right) ----- */
    drawStats: function (c) {
      var W = E.W;
      var x = W - 202, y = 64, w = 194;
      var st = S.creatureStats(dna);
      var rows = [
        ['Health', st.health, 10, '#e05f5f'],
        ['Speed', st.speed, 5, '#63c6e0'],
        ['Bite', st.bite, 5, '#e08b4a'],
        ['Strike', st.strike, 5, '#d8654f'],
        ['Spit', st.spit, 5, '#a3cf5a'],
        ['Charge', st.charge, 5, '#c9a23c'],
        ['Sing', st.sing, 5, '#6fd3a7'],
        ['Dance', st.dance, 5, '#7f8ce8'],
        ['Charm', st.charm, 5, '#e08fd0'],
        ['Pose', st.pose, 5, '#b8a3e8'],
        ['Sneak', st.sneak, 5, '#8ea6b8'],
        ['Glide', st.glide, 5, '#9fd8ff'],
      ];
      var h = 66 + rows.length * 24;
      E.ui.panel(c, x, y, w, h, { r: 14 });
      var diet = st.diet === 'carn' ? 'CARNIVORE' : st.diet === 'omni' ? 'OMNIVORE' : 'HERBIVORE';
      var dietCol = st.diet === 'carn' ? '#ff9c8a' : st.diet === 'omni' ? '#e8d59a' : '#a9e89c';
      E.ui.text(c, 'ABILITIES', x + w / 2, y + 22, { size: 14, bold: true, align: 'center', color: '#bfe0ff' });
      E.ui.text(c, diet, x + w / 2, y + 42, { size: 12, bold: true, align: 'center', color: dietCol });
      for (var i = 0; i < rows.length; i++) {
        var ry = y + 56 + i * 24;
        E.ui.text(c, rows[i][0], x + 12, ry + 10, { size: 12, color: '#cde2f5' });
        E.ui.bar(c, x + 64, ry, w - 76, 13, rows[i][1] / rows[i][2], rows[i][3], undefined, String(rows[i][1]));
      }
    },

    /* ----- top bar ----- */
    drawTopBar: function (c) {
      var W = E.W;
      E.ui.panel(c, 8, 8, W - 16, 48, { r: 14 });
      // name
      var nm = dna.name + (nameEditing && Math.sin(t * 6) > 0 ? '|' : '');
      var hovName = E.ui.pointIn(E.input.mx, E.input.my, 20, 14, 300, 36);
      E.ui.text(c, nm, 24, 40, { size: 24, bold: true, color: nameEditing ? '#ffe98a' : (hovName ? '#cde7ff' : '#fff') });
      E.ui.text(c, hovName && !nameEditing ? '(click to rename)' : '', 330, 38, { size: 12, color: '#7fb2d9' });
      if (hovName && E.input.mclicked) { E.input.mclicked = false; startNameEdit(); }
      else if (E.input.mclicked && nameEditing) nameEditing = false;

      // DNA budget
      if (params.mode !== 'sandbox') {
        var rem = remaining();
        c.save();
        c.font = 'bold 22px Trebuchet MS'; c.textAlign = 'right';
        c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 3;
        c.fillStyle = rem < 20 ? '#ffb08a' : '#9fe8a9';
        c.fillText('DNA ' + rem, W - 96, 40);
        c.restore();
        // dna helix icon
        c.save();
        c.translate(W - 76, 30);
        c.strokeStyle = '#9fe8a9'; c.lineWidth = 2.4;
        for (var k = 0; k < 2; k++) {
          c.beginPath();
          for (var yy = -12; yy <= 12; yy += 2) {
            var xx = Math.sin(yy * 0.4 + k * Math.PI + t * 2) * 6;
            if (yy === -12) c.moveTo(xx, yy); else c.lineTo(xx, yy);
          }
          c.stroke();
        }
        c.restore();
      } else {
        E.ui.text(c, 'SANDBOX', W - 76, 38, { size: 18, bold: true, align: 'right', color: '#c9a5f5' });
      }
      // help
      if (E.ui.iconButton(c, W - 36, 32, 15, function (cc) {
        cc.fillStyle = '#fff'; cc.font = 'bold 18px Trebuchet MS'; cc.textAlign = 'center'; cc.textBaseline = 'middle';
        cc.fillText('?', 0, 1);
      }, { color: helpOpen ? '#3fa14f' : '#2b6ea5' })) helpOpen = !helpOpen;
    },

    /* ----- bottom bar ----- */
    drawBottomBar: function (c) {
      var W = E.W, H = E.H;
      var y = H - 72;
      E.ui.panel(c, 8, y, W - 16, 64, { r: 14 });

      // vertebra +/- and preview moods
      if (E.ui.button(c, 22, y + 12, 40, 40, '+', { size: 22, r: 10, color: '#3fa14f' })) {
        if (dna.spine.length < 8) {
          var tail = dna.spine[dna.spine.length - 1];
          dna.spine.push({ x: tail.x - tail.r - 6, y: tail.y, r: Math.max(6, tail.r * 0.8) });
          S.audio.sfx('partPlace');
        }
      }
      if (E.ui.button(c, 68, y + 12, 40, 40, '-', { size: 22, r: 10, color: '#a54f2b' })) {
        if (dna.spine.length > 2) {
          var lastSeg = dna.spine.length - 1;
          dna.parts = dna.parts.filter(function (pp) { return pp.seg < lastSeg; });
          dna.spine.pop();
          S.audio.sfx('partRemove');
        }
      }
      E.ui.text(c, 'spine', 65, y + 60, { size: 10, align: 'center', color: '#7fb2d9' });

      var moods = [['idle', 'Idle'], ['walk', 'Walk'], ['dance', 'Dance'], ['sing', 'Sing'], ['attack', 'Rawr']];
      for (var i = 0; i < moods.length; i++) {
        if (E.ui.button(c, 130 + i * 78, y + 16, 72, 32, moods[i][1], { size: 13, active: previewMood === moods[i][0] })) previewMood = moods[i][0];
      }

      // randomize
      if (E.ui.button(c, 130 + moods.length * 78 + 12, y + 16, 100, 32, 'Randomize', { size: 13, color: '#8a5fc2' })) {
        var budget = params.mode === 'sandbox' ? 1e9 : params.budget;
        for (var tries = 0; tries < 24; tries++) {
          var cand = S.randomCreature(S.rand, {});
          if (S.creatureCost(cand) <= budget) { cand.name = dna.name; cand.colors = dna.colors; dna = cand; break; }
        }
        S.audio.sfx('dna');
      }

      // done
      var st = S.creatureStats(dna);
      var hasMouth = dna.parts.some(function (pp) { var d = S.partById[pp.id]; return d && d.cat === 'mouth'; });
      var over = params.mode !== 'sandbox' && remaining() < 0;
      var label = !hasMouth ? 'Needs a mouth!' : over ? 'Over budget!' : (params.mode === 'sandbox' ? 'Back to Menu' : 'Into the World!');
      if (E.ui.button(c, W - 220, y + 10, 200, 44, label, { size: 17, color: '#3fa14f', disabled: !hasMouth || over })) {
        var done = params.onDone;
        var finalDna = S.clone(dna);
        S.audio.sfx('levelup');
        if (done) done(finalDna, cost());
        else S.engine.goto('menu', {});
      }
      void st;
    },
  };
})();
