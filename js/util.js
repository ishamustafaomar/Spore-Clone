/* Sporelike — util.js
 * Math helpers, seeded RNG, color tools. Everything hangs off the global S namespace. */
'use strict';
window.S = window.S || {};

S.TAU = Math.PI * 2;

S.clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
S.lerp = function (a, b, t) { return a + (b - a) * t; };
S.dist = function (x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return Math.sqrt(dx * dx + dy * dy); };
S.dist2 = function (x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; };
S.angleTo = function (x1, y1, x2, y2) { return Math.atan2(y2 - y1, x2 - x1); };
S.angleLerp = function (a, b, t) {
  var d = (b - a) % S.TAU;
  if (d > Math.PI) d -= S.TAU;
  if (d < -Math.PI) d += S.TAU;
  return a + d * t;
};
S.smoothstep = function (t) { t = S.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
S.easeOut = function (t) { t = S.clamp(t, 0, 1); return 1 - (1 - t) * (1 - t); };
S.easeInOut = function (t) { t = S.clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };
// Frame-rate independent exponential approach: returns new value moving cur toward target.
S.approach = function (cur, target, rate, dt) { return S.lerp(target, cur, Math.exp(-rate * dt)); };

/* ---- Seeded RNG (mulberry32) ---- */
S.RNG = function (seed) { this.s = (seed >>> 0) || 1; };
S.RNG.prototype.next = function () {
  var t = this.s += 0x6D2B79F5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
S.RNG.prototype.range = function (a, b) { return a + this.next() * (b - a); };
S.RNG.prototype.int = function (a, b) { return Math.floor(this.range(a, b + 1)); };
S.RNG.prototype.pick = function (arr) { return arr[Math.floor(this.next() * arr.length)]; };
S.RNG.prototype.chance = function (p) { return this.next() < p; };
S.rand = new S.RNG((Math.random() * 1e9) | 0);
S.rr = function (a, b) { return S.rand.range(a, b); };
S.ri = function (a, b) { return S.rand.int(a, b); };
S.rpick = function (arr) { return S.rand.pick(arr); };

/* ---- 1D/2D value noise (for terrain, wobble) ---- */
S.noiseSeed = 1337;
S.hash2 = function (x, y) {
  var h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + S.noiseSeed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
S.noise2 = function (x, y) {
  var xi = Math.floor(x), yi = Math.floor(y);
  var xf = x - xi, yf = y - yi;
  var a = S.hash2(xi, yi), b = S.hash2(xi + 1, yi), c = S.hash2(xi, yi + 1), d = S.hash2(xi + 1, yi + 1);
  var u = S.smoothstep(xf), v = S.smoothstep(yf);
  return S.lerp(S.lerp(a, b, u), S.lerp(c, d, u), v);
};
S.fbm2 = function (x, y, oct) {
  var v = 0, amp = 0.5, f = 1;
  for (var i = 0; i < (oct || 4); i++) { v += amp * S.noise2(x * f, y * f); amp *= 0.5; f *= 2; }
  return v;
};

/* ---- Color helpers ---- */
S.hsl = function (h, s, l, a) {
  if (a === undefined) a = 1;
  return 'hsla(' + (h % 360) + ',' + S.clamp(s, 0, 100) + '%,' + S.clamp(l, 0, 100) + '%,' + a + ')';
};
// Parse '#rrggbb' -> [r,g,b]
S.hex2rgb = function (hex) {
  var n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
S.rgb2hex = function (r, g, b) {
  return '#' + ((1 << 24) | (S.clamp(r|0,0,255) << 16) | (S.clamp(g|0,0,255) << 8) | S.clamp(b|0,0,255)).toString(16).slice(1);
};
// Shade a hex color: amt in [-1,1]
S.shade = function (hex, amt) {
  var c = S.hex2rgb(hex);
  if (amt >= 0) return S.rgb2hex(c[0] + (255 - c[0]) * amt, c[1] + (255 - c[1]) * amt, c[2] + (255 - c[2]) * amt);
  return S.rgb2hex(c[0] * (1 + amt), c[1] * (1 + amt), c[2] * (1 + amt));
};
S.mixHex = function (h1, h2, t) {
  var a = S.hex2rgb(h1), b = S.hex2rgb(h2);
  return S.rgb2hex(S.lerp(a[0], b[0], t), S.lerp(a[1], b[1], t), S.lerp(a[2], b[2], t));
};
S.withAlpha = function (hex, a) {
  var c = S.hex2rgb(hex);
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
};

/* ---- Misc ---- */
S.fmt = function (n) { // 12345 -> "12,345"
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
};
S.pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
S.uid = (function () { var i = 1; return function () { return i++; }; })();

// Weighted pick: arr of {w: weight, ...}
S.wpick = function (rng, arr) {
  var total = 0, i;
  for (i = 0; i < arr.length; i++) total += arr[i].w || 1;
  var r = rng.next() * total;
  for (i = 0; i < arr.length; i++) { r -= arr[i].w || 1; if (r <= 0) return arr[i]; }
  return arr[arr.length - 1];
};

// Deep clone for plain data
S.clone = function (o) { return JSON.parse(JSON.stringify(o)); };

// Syllable-based name generator (species, planets, cities)
S.nameGen = function (rng, kind) {
  rng = rng || S.rand;
  var starts = ['Gl', 'Br', 'Squ', 'Zor', 'Vex', 'Mun', 'Plo', 'Krel', 'Ta', 'Oo', 'Ny', 'Chi', 'Wib', 'Dro', 'Fen', 'Gor', 'Hu', 'Ick', 'Jub', 'Klo', 'Lum', 'Mor', 'Nar', 'Ost', 'Pip', 'Quog', 'Rez', 'Sni', 'Tro', 'Ulg', 'Vor', 'Wug', 'Xan', 'Yim', 'Zub'];
  var mids = ['ob', 'ar', 'ee', 'ig', 'ul', 'an', 'or', 'iz', 'um', 'el', 'oo', 'ib', 'ak', 'on', 'us'];
  var ends = ['ling', 'pod', 'zoid', 'bert', 'wick', 'ster', 'gon', 'mite', 'nix', 'phant', 'ple', 'roo', 'sky', 'tini', 'vore', 'wog', 'ax', 'is', 'us', 'or', 'a', 'o'];
  var planetEnds = ['ia', 'os', 'une', 'aris', 'era', 'oth', 'ion', 'ary', 'ese', 'ov', ' Prime', ' IV', ' Minor', ' Beta'];
  var n = rng.pick(starts) + (rng.chance(0.5) ? rng.pick(mids) : '') + rng.pick(kind === 'planet' ? planetEnds : ends);
  return n.charAt(0).toUpperCase() + n.slice(1);
};
