/* Sporelike — engine.js
 * Game loop, input, camera, particles, immediate-mode canvas UI, transitions, saves. */
'use strict';
window.S = window.S || {};

S.engine = (function () {
  var canvas, ctx;
  var W = 0, H = 0, DPR = 1;
  var stages = {};          // name -> stage object {enter, exit, update, draw}
  var current = null, currentName = '';
  var last = 0, time = 0, frame = 0;
  var fade = { alpha: 1, target: 0, speed: 2.5, cb: null };
  var shake = { t: 0, mag: 0 };
  var toasts = [];

  /* ---------- Input ---------- */
  var input = {
    keys: {}, pressed: {},
    mx: 0, my: 0,             // screen-space mouse
    mdown: false, mclicked: false, mreleased: false, mrightDown: false, mrightClicked: false,
    wheel: 0,
    dragging: false, dragStartX: 0, dragStartY: 0,
    uiHot: false,             // set true when UI consumed the pointer this frame
  };

  function initInput() {
    window.addEventListener('keydown', function (e) {
      if (!input.keys[e.code]) input.pressed[e.code] = true;
      input.keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].indexOf(e.code) >= 0) e.preventDefault();
      S.audio.unlock();
    });
    window.addEventListener('keyup', function (e) { input.keys[e.code] = false; });
    window.addEventListener('blur', function () { input.keys = {}; input.mdown = false; });

    function pos(e) {
      var r = canvas.getBoundingClientRect();
      var cx = (e.touches ? e.touches[0].clientX : e.clientX);
      var cy = (e.touches ? e.touches[0].clientY : e.clientY);
      input.mx = cx - r.left; input.my = cy - r.top;
    }
    canvas.addEventListener('mousemove', pos);
    canvas.addEventListener('mousedown', function (e) {
      pos(e); S.audio.unlock();
      if (e.button === 2) { input.mrightDown = true; input.mrightClicked = true; }
      else { input.mdown = true; input.mclicked = true; input.dragStartX = input.mx; input.dragStartY = input.my; }
    });
    window.addEventListener('mouseup', function (e) {
      if (e.button === 2) input.mrightDown = false;
      else { input.mdown = false; input.mreleased = true; input.dragging = false; }
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('wheel', function (e) { input.wheel += e.deltaY > 0 ? 1 : -1; e.preventDefault(); }, { passive: false });
    // Touch → emulate mouse
    canvas.addEventListener('touchstart', function (e) { pos(e); input.mdown = true; input.mclicked = true; S.audio.unlock(); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchmove', function (e) { pos(e); e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchend', function (e) { input.mdown = false; input.mreleased = true; e.preventDefault(); }, { passive: false });
    canvas.addEventListener('touchcancel', function () { input.mdown = false; input.mreleased = true; input.dragging = false; }, { passive: true });
  }

  function key(c) { return !!input.keys[c]; }
  function keyPressed(c) { return !!input.pressed[c]; }

  /* ---------- Camera ---------- */
  var cam = {
    x: 0, y: 0, zoom: 1,
    tx: 0, ty: 0, tzoom: 1,
    minZoom: 0.3, maxZoom: 3,
    follow: function (x, y) { this.tx = x; this.ty = y; },
    update: function (dt) {
      this.x = S.approach(this.x, this.tx, 6, dt);
      this.y = S.approach(this.y, this.ty, 6, dt);
      this.zoom = S.approach(this.zoom, S.clamp(this.tzoom, this.minZoom, this.maxZoom), 8, dt);
    },
    apply: function (c) {
      c.translate(W / 2, H / 2);
      if (shake.t > 0) {
        c.translate(S.rr(-1, 1) * shake.mag * shake.t, S.rr(-1, 1) * shake.mag * shake.t);
      }
      c.scale(this.zoom, this.zoom);
      c.translate(-this.x, -this.y);
    },
    toWorld: function (sx, sy) {
      return { x: (sx - W / 2) / this.zoom + this.x, y: (sy - H / 2) / this.zoom + this.y };
    },
    toScreen: function (wx, wy) {
      return { x: (wx - this.x) * this.zoom + W / 2, y: (wy - this.y) * this.zoom + H / 2 };
    },
    set: function (x, y, zoom) { this.x = this.tx = x; this.y = this.ty = y; if (zoom) this.zoom = this.tzoom = zoom; },
  };

  function mouseWorld() { return cam.toWorld(input.mx, input.my); }

  /* ---------- Particles ---------- */
  var particles = [];
  function spawnParticle(p) {
    // {x,y,vx,vy,life,size,color,type:'circle'|'ring'|'text'|'star', text?, grav?, drag?, fade?}
    p.age = 0; p.life = p.life || 1; p.size = p.size || 4;
    p.drag = p.drag === undefined ? 0.5 : p.drag;
    particles.push(p);
    if (particles.length > 900) particles.splice(0, particles.length - 900);
  }
  function burst(x, y, color, n, speed, size) {
    for (var i = 0; i < (n || 10); i++) {
      var a = S.rr(0, S.TAU), sp = S.rr(0.3, 1) * (speed || 120);
      spawnParticle({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: S.rr(0.4, 0.9), size: S.rr(0.5, 1.4) * (size || 4), color: color, type: 'circle', drag: 2 });
    }
  }
  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.age += dt;
      if (p.age >= p.life) { particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.grav) p.vy += p.grav * dt;
      if (p.drag) { var d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; }
    }
  }
  function drawParticles(c) {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var t = p.age / p.life;
      var alpha = p.fade === false ? 1 : 1 - t;
      c.globalAlpha = alpha;
      if (p.type === 'ring') {
        c.strokeStyle = p.color; c.lineWidth = Math.max(0.5, p.size * 0.15);
        c.beginPath(); c.arc(p.x, p.y, p.size * (0.3 + t * 1.2), 0, S.TAU); c.stroke();
      } else if (p.type === 'text') {
        c.fillStyle = p.color;
        c.font = 'bold ' + Math.round(p.size * 3) + 'px Trebuchet MS';
        c.textAlign = 'center';
        c.fillText(p.text, p.x, p.y);
      } else if (p.type === 'star') {
        c.fillStyle = p.color;
        var s = p.size * (1 - t * 0.5);
        c.save(); c.translate(p.x, p.y); c.rotate(p.age * 3);
        c.fillRect(-s / 2, -s / 6, s, s / 3); c.fillRect(-s / 6, -s / 2, s / 3, s);
        c.restore();
      } else {
        c.fillStyle = p.color;
        c.beginPath(); c.arc(p.x, p.y, Math.max(0.2, p.size * (1 - t * 0.6)), 0, S.TAU); c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  /* ---------- Immediate-mode UI (screen space) ---------- */
  var ui = {
    font: 'Trebuchet MS',
    hotId: null,
    // Rounded rect path
    rr: function (c, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    },
    panel: function (c, x, y, w, h, opts) {
      opts = opts || {};
      c.save();
      this.rr(c, x, y, w, h, opts.r === undefined ? 14 : opts.r);
      c.fillStyle = opts.fill || 'rgba(12, 28, 44, 0.88)';
      c.fill();
      c.strokeStyle = opts.stroke || 'rgba(130, 200, 255, 0.35)';
      c.lineWidth = opts.lw || 2;
      c.stroke();
      c.restore();
      if (this.pointIn(input.mx, input.my, x, y, w, h)) input.uiHot = true;
    },
    pointIn: function (px, py, x, y, w, h) { return px >= x && px <= x + w && py >= y && py <= y + h; },
    button: function (c, x, y, w, h, label, opts) {
      opts = opts || {};
      var over = this.pointIn(input.mx, input.my, x, y, w, h);
      if (over) input.uiHot = true; // even disabled buttons block world input
      var hover = over && !opts.disabled;
      var base = opts.color || '#2b6ea5';
      var fill = opts.disabled ? '#3a4450' : (hover ? S.shade(base, 0.25) : base);
      if (opts.active) fill = S.shade(base, 0.45);
      c.save();
      this.rr(c, x, y, w, h, opts.r === undefined ? h / 2 : opts.r);
      var g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, S.shade(fill, 0.25));
      g.addColorStop(1, S.shade(fill, -0.15));
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = hover ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.35)';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = opts.disabled ? 'rgba(255,255,255,0.4)' : '#fff';
      c.font = (opts.bold === false ? '' : 'bold ') + (opts.size || Math.min(17, h * 0.45)) + 'px ' + this.font;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(label, x + w / 2, y + h / 2 + 1);
      c.restore();
      var clicked = hover && input.mclicked && !opts.disabled;
      if (clicked) { input.mclicked = false; S.audio.sfx('click'); }
      return clicked;
    },
    iconButton: function (c, x, y, r, drawIcon, opts) {
      opts = opts || {};
      var over = S.dist(input.mx, input.my, x, y) < r;
      if (over) input.uiHot = true;
      var hover = over && !opts.disabled;
      c.save();
      c.beginPath(); c.arc(x, y, r, 0, S.TAU);
      var base = opts.color || '#2b6ea5';
      var fill = opts.disabled ? '#3a4450' : (hover ? S.shade(base, 0.3) : base);
      if (opts.active) fill = S.shade(base, 0.5);
      c.fillStyle = fill; c.fill();
      c.strokeStyle = 'rgba(255,255,255,' + (hover ? 0.9 : 0.35) + ')'; c.lineWidth = 2; c.stroke();
      c.translate(x, y);
      drawIcon(c, r);
      c.restore();
      var clicked = hover && input.mclicked && !opts.disabled;
      if (clicked) { input.mclicked = false; S.audio.sfx('click'); }
      return clicked;
    },
    bar: function (c, x, y, w, h, frac, color, bg, label) {
      c.save();
      this.rr(c, x, y, w, h, h / 2);
      c.fillStyle = bg || 'rgba(0,0,0,0.55)';
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1.5; c.stroke();
      if (frac > 0.003) {
        this.rr(c, x + 2, y + 2, Math.max(h - 4, (w - 4) * S.clamp(frac, 0, 1)), h - 4, (h - 4) / 2);
        var g = c.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, S.shade(color, 0.3)); g.addColorStop(1, S.shade(color, -0.2));
        c.fillStyle = g; c.fill();
      }
      if (label) {
        c.fillStyle = '#fff'; c.font = 'bold ' + Math.round(h * 0.62) + 'px ' + this.font;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = 3;
        c.fillText(label, x + w / 2, y + h / 2 + 1);
      }
      c.restore();
    },
    text: function (c, str, x, y, opts) {
      opts = opts || {};
      c.save();
      c.font = (opts.bold ? 'bold ' : '') + (opts.size || 16) + 'px ' + this.font;
      c.textAlign = opts.align || 'left';
      c.textBaseline = opts.baseline || 'alphabetic';
      if (opts.shadow !== false) { c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 4; }
      c.fillStyle = opts.color || '#fff';
      c.fillText(str, x, y);
      c.restore();
    },
    tooltip: function (c, str, x, y) {
      c.save();
      c.font = '14px ' + this.font;
      var lines = String(str).split('\n');
      var w = 0;
      lines.forEach(function (l) { w = Math.max(w, c.measureText(l).width); });
      w += 20;
      var h = lines.length * 18 + 12;
      x = S.clamp(x, 8, W - w - 8); y = S.clamp(y, 8, H - h - 8);
      this.rr(c, x, y, w, h, 8);
      c.fillStyle = 'rgba(8, 18, 30, 0.95)'; c.fill();
      c.strokeStyle = 'rgba(130,200,255,0.5)'; c.lineWidth = 1; c.stroke();
      c.fillStyle = '#cde7ff'; c.textAlign = 'left'; c.textBaseline = 'top';
      for (var i = 0; i < lines.length; i++) c.fillText(lines[i], x + 10, y + 8 + i * 18);
      c.restore();
    },
  };

  /* ---------- Toasts (floating messages) ---------- */
  function toast(msg, color) {
    toasts.push({ msg: msg, color: color || '#cde7ff', t: 0, life: 3.5 });
    if (toasts.length > 4) toasts.shift();
  }
  function drawToasts(c) {
    var y = H - 120;
    for (var i = toasts.length - 1; i >= 0; i--) {
      var t = toasts[i];
      t.t += dtGlobal;
      if (t.t > t.life) { toasts.splice(i, 1); continue; }
      var a = Math.min(1, t.t * 4) * Math.min(1, (t.life - t.t) * 2);
      c.save();
      c.globalAlpha = a;
      c.font = 'bold 17px ' + ui.font;
      var w = c.measureText(t.msg).width + 34;
      ui.rr(c, W / 2 - w / 2, y - 16, w, 32, 16);
      c.fillStyle = 'rgba(8,18,30,0.85)'; c.fill();
      c.strokeStyle = S.withAlpha ? 'rgba(130,200,255,0.4)' : '#88f'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = t.color; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(t.msg, W / 2, y + 1);
      c.restore();
      y -= 40;
    }
  }

  /* ---------- Save / Load ---------- */
  var SAVE_KEY = 'sporelike_save_v1';
  function save(state) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function load() {
    try {
      var s = localStorage.getItem(SAVE_KEY);
      return s ? JSON.parse(s) : null;
    } catch (e) { return null; }
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

  /* ---------- Stage management ---------- */
  function register(name, stage) { stages[name] = stage; }
  function goto(name, params) {
    fade.target = 1; fade.speed = 3;
    fade.cb = function () {
      if (current && current.exit) current.exit();
      currentName = name;
      current = stages[name];
      if (!current) { console.error('No stage: ' + name); current = stages.menu; currentName = 'menu'; }
      particles.length = 0;
      cam.set(0, 0, 1);
      cam.minZoom = 0.3; cam.maxZoom = 3;
      if (current.enter) current.enter(params || {});
      fade.target = 0;
    };
  }
  // Instant switch (initial boot)
  function gotoNow(name, params) {
    if (current && current.exit) current.exit();
    currentName = name;
    current = stages[name];
    particles.length = 0;
    cam.set(0, 0, 1);
    if (current && current.enter) current.enter(params || {});
    fade.alpha = 1; fade.target = 0;
  }

  /* ---------- Main loop ---------- */
  var dtGlobal = 0;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function tick(ts) {
    requestAnimationFrame(tick);
    if (!last) last = ts;
    var dt = Math.min((ts - last) / 1000, 0.05);
    last = ts; time += dt; frame++;
    dtGlobal = dt;

    // Fade transitions
    if (fade.alpha !== fade.target) {
      var dir = fade.target > fade.alpha ? 1 : -1;
      fade.alpha += dir * fade.speed * dt;
      if (dir > 0 && fade.alpha >= 1) fade.alpha = 1;
      if (dir < 0 && fade.alpha <= 0) fade.alpha = 0;
    }
    // Fire a completed fade-out's callback even if goto() was called while alpha
    // was already 1 (otherwise the switch would never happen and updates stall).
    if (fade.alpha >= 1 && fade.target === 1 && fade.cb) {
      var cb = fade.cb; fade.cb = null; cb();
    }
    if (shake.t > 0) shake.t = Math.max(0, shake.t - dt * 2.5);

    ctx.clearRect(0, 0, W, H);
    if (current) {
      if (fade.alpha < 1 || !fade.cb) current.update(dt);
      cam.update(dt);
      // Reset between update and draw: update() sees the uiHot computed by the
      // previous frame's draw, so world input can respect UI hover (the contract).
      input.uiHot = false;
      current.draw(ctx);
    }
    drawToasts(ctx);

    if (fade.alpha > 0.001) {
      ctx.fillStyle = 'rgba(2,5,10,' + fade.alpha + ')';
      ctx.fillRect(0, 0, W, H);
    }

    // Clear one-frame input flags
    input.pressed = {};
    input.mclicked = false; input.mreleased = false; input.mrightClicked = false;
    input.wheel = 0;
  }

  function boot() {
    canvas = document.getElementById('game');
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    initInput();
    requestAnimationFrame(tick);
    var loadEl = document.getElementById('loading');
    if (loadEl) setTimeout(function () { loadEl.classList.add('hidden'); }, 400);
  }

  return {
    boot: boot,
    register: register,
    goto: goto,
    gotoNow: gotoNow,
    get stageName() { return currentName; },
    get W() { return W; }, get H() { return H; },
    get time() { return time; }, get frame() { return frame; },
    get ctx() { return ctx; },
    cam: cam,
    input: input,
    key: key,
    keyPressed: keyPressed,
    mouseWorld: mouseWorld,
    ui: ui,
    toast: toast,
    particle: spawnParticle,
    burst: burst,
    updateParticles: updateParticles,
    drawParticles: drawParticles,
    shake: function (mag) { shake.t = 1; shake.mag = mag || 6; },
    save: save,
    load: load,
    clearSave: clearSave,
  };
})();
