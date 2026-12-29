/* Artheons New Year card: every scene is painted here, onto one canvas.
   p = how far the story has gone, o = seconds since the rocket was lit (-1 before), t = time. */
(function (root) {
  'use strict';
  var TAU = Math.PI * 2;
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function seg(x, a, b) { return clamp((x - a) / (b - a)); }
  function smooth(k) { return k * k * (3 - 2 * k); }
  function out3(k) { return 1 - Math.pow(1 - k, 3); }
  function out5(k) { return 1 - Math.pow(1 - k, 5); }
  function inout(k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function hash(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

  var INK = '#1d2745', NAVY = '#0a2145', SITE = 'www.artheons.com';
  var F = {
    script: 'NYScript, "Pinyon Script", cursive',
    display: 'NYBodoni, "Bodoni Moda", Georgia, serif',
    serif: 'NYSerif, "Cormorant Garamond", Georgia, serif',
    italic: 'NYSerifI, "Cormorant Garamond", Georgia, serif',
    sans: 'NYPop, Poppins, system-ui, sans-serif'
  };

  /* timed to audio/music.mp3: a beat every .4 s. The rocket leaves on the fourth beat and bursts on the ninth */
  var BEAT = .4, LIFT = 1.2, BURST = 3.2, OPENED = 6.4;
  /* the fireworks around the greeting, on the beat: across, up, second, colour, size, kind */
  var SHOW = [[.18, .2, 4.8, 1, .3, 0], [.84, .16, 5.2, 0, .32, 0], [.12, .6, 5.6, 3, .28, 0], [.88, .56, 6, 4, .3, 2], [.5, .1, 6.4, 0, .4, 1]];

  /* Where each part of the story sits */
  var S = {
    fall: [0, 1], clip: [.35, 3.2], crowd: [1, 1.75], light: [2.85, 3.3], begin: [3.25, 3.55, 3.8, 4], paper: [3.7, 4.1], letter: [3.9, 5.2],
    toCal: [5.55, 6.25], tear: [6.45, 7.3], ring: [7.35, 7.7], toCards: [8.05, 8.75], cards: [8.8, 12.4], sun: [12.5, 13.3], taxi: [12.95, 13.85], end: 14.1
  };
  var CLIP = 7.9; /* seconds of video/opening.mp4 that are used */
  /* how the card moves by itself: [seconds, place in the story] */
  var PACE = [[0, 0], [1, .35], [8.9, 3.2], [10.7, 3.6], [15.2, 5.2], [20.4, 5.5], [21.9, 6.25], [22.4, 6.45], [24, 7.3], [24.8, 7.7], [27, 8.05], [28.7, 8.8],
    [31, 9.22], [32.4, 9.8], [34.7, 10.22], [36.1, 10.8], [38.4, 11.22], [39.8, 11.8], [42.6, 12.4], [44.6, 13.3], [47.4, 14.1]];
  function pace(p) { for (var i = 1; i < PACE.length; i++) if (p < PACE[i][1]) return (PACE[i][1] - PACE[i - 1][1]) / (PACE[i][0] - PACE[i - 1][0]); return 0; }
  var STOPS = [['Midnight', 0], ['The doors', 1.5], ['The letter', 5.3], ['The calendar', 7.8], ['Four wishes', 8.95], ['Sunrise', 14.1]];

  var WISHES = [
    { img: 'wkites', a: 'Fly higher', b: ['May your plans catch', 'the wind and climb.'], y: .2, ink: '#6d2140', body: '#3a2036', glow: '255,240,220', ga: .8 },
    { img: 'wcolours', a: 'Live in colour', b: ['May your days be bright', 'and full of friends.'], y: .265, ink: '#a01f63', body: '#4a2140', glow: '255,246,236', ga: .85 },
    { img: 'wrain', a: 'Slow down', b: ['May there always be time', 'for one more cup of chai.'], y: .165, ink: '#7a4310', body: '#2f2a28', glow: '255,244,214', ga: .85 },
    { img: 'wlamps', a: 'Stay bright', b: ['May your home be warm', 'and your heart be light.'], y: .13, ink: 'gold', body: '#fdeccb', glow: '40,16,70', ga: .55 }
  ];
  var LETTER = [
    'Thank you for being part of our 2026. Everything good in it had good people behind it.',
    'May 2027 bring you work you are proud of, good health at home, and long evenings with the people you love.'
  ];

  function create(opt) {
    var I = opt.images, mk = opt.makeCanvas, D = opt.dpr || 1, calm = !!opt.calm;
    var W = 0, H = 0, SH = 0, X0 = 0, FW = 0, cache = {}, extra = [], shots = [];
    var ctx;

    function resize(fullW, fullH, safeH, dpr) {
      FW = fullW; H = fullH; SH = safeH || fullH; D = dpr || D;
      W = Math.min(fullW, Math.round(fullH * .64)); X0 = Math.round((fullW - W) / 2); cache = {};
    }
    function safe(v) { SH = v; } /* how much of the height is really in view; nothing already painted is thrown away */
    function rgba(rgb, a) { return 'rgba(' + rgb + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; }

    /* ---------- small painted helpers, made once and reused ---------- */
    function sprite(key, w, h, paint) {
      if (cache[key]) return cache[key];
      var c = mk(Math.max(1, Math.ceil(w * D)), Math.max(1, Math.ceil(h * D))), g = c.getContext('2d');
      g.scale(D, D); paint(g, w, h);
      return (cache[key] = { c: c, w: w, h: h });
    }
    function put(s, x, y, a, sx, sy) {
      if (a !== undefined) { if (a <= .003) return; ctx.globalAlpha = Math.min(1, a); }
      sx = sx === undefined ? 1 : sx; sy = sy === undefined ? sx : sy;
      ctx.drawImage(s.c, x - s.w * sx / 2, y - s.h * sy / 2, s.w * sx, s.h * sy);
      ctx.globalAlpha = 1;
    }
    function glow(rgb) {
      return sprite('glow' + rgb, 128, 128, function (g) {
        var r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        r.addColorStop(0, 'rgba(' + rgb + ',1)'); r.addColorStop(.18, 'rgba(' + rgb + ',.55)');
        r.addColorStop(.5, 'rgba(' + rgb + ',.13)'); r.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.fillStyle = r; g.fillRect(0, 0, 128, 128);
      });
    }
    function light(rgb, x, y, r, a) {
      if (a <= .003) return;
      ctx.globalCompositeOperation = 'lighter'; put(glow(rgb), x, y, a, r / 64); ctx.globalCompositeOperation = 'source-over';
    }
    function goldFill(g, y0, y1) {
      var l = g.createLinearGradient(0, y0, 0, y1);
      l.addColorStop(0, '#fffae3'); l.addColorStop(.36, '#fbe49c'); l.addColorStop(.58, '#e0ae45');
      l.addColorStop(.7, '#fff0b8'); l.addColorStop(1, '#dba63c'); return l;
    }
    function lettering(str, font, size, fill, ls, soft) {
      var key = 'T' + str + font + size + fill + (ls || 0) + (soft || '');
      if (cache[key]) return cache[key];
      var probe = (cache.probe || (cache.probe = mk(4, 4).getContext('2d')));
      probe.font = size + 'px ' + F[font]; ls = ls || 0;
      var w = 0, i, chars = null;
      if (ls) { chars = []; for (i = 0; i < str.length; i++) { var m = probe.measureText(str[i]).width; chars.push(w); w += m + ls; } w -= ls; }
      else w = probe.measureText(str).width;
      var pad = size * (font === 'script' ? .75 : .4), h = size * (font === 'script' ? 2 : 1.7);
      var s = sprite(key, w + pad * 2, h, function (g) {
        g.font = size + 'px ' + F[font]; g.textBaseline = 'alphabetic';
        var base = h * .64;
        g.fillStyle = fill === 'gold' ? goldFill(g, base - size * .78, base + size * .2) : fill;
        if (soft) { g.shadowColor = soft; g.shadowBlur = size * .28 * D; }
        if (font === 'script') { g.strokeStyle = g.fillStyle; g.lineWidth = size * .016; g.lineJoin = 'round'; g.strokeText(str, pad, base); }
        var k; for (k = 0; k < (soft ? 2 : 1); k++) {
          if (k === 1) { g.shadowBlur = 0; g.shadowColor = 'transparent'; }
          if (chars) for (i = 0; i < str.length; i++) g.fillText(str[i], pad + chars[i], base);
          else g.fillText(str, pad, base);
        }
      });
      s.inkW = w; s.pad = pad; return s;
    }
    function written(s, x, y, k, a) {
      if (k <= 0) return;
      if (k >= 1) { put(s, x, y, a); return; }
      var x0 = x - s.w / 2, edge = s.pad * .5 + (s.w - s.pad * .6) * k, soft = s.w * .1, n = 10, i;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y - s.h / 2, Math.max(0, edge - soft), s.h); ctx.clip(); put(s, x, y, a); ctx.restore();
      for (i = 0; i < n; i++) {
        var a0 = Math.max(0, edge - soft + soft * i / n), a1 = edge - soft + soft * (i + 1) / n; if (a1 <= 0) continue;
        ctx.save(); ctx.beginPath(); ctx.rect(x0 + a0, y - s.h / 2, a1 - a0, s.h); ctx.clip(); put(s, x, y, (a === undefined ? 1 : a) * (1 - (i + .5) / n)); ctx.restore();
      }
    }
    function cover(name, z, ox, oy, a) {
      var im = I[name], k = Math.max(W / im.width, H / im.height) * (z || 1), w = im.width * k, h = im.height * k;
      var x = (W - w) / 2 + (ox || 0), y = (H - h) / 2 + (oy || 0);
      if (a === undefined || a > .003) { ctx.globalAlpha = a === undefined ? 1 : Math.min(1, a); ctx.drawImage(im, x, y, w, h); ctx.globalAlpha = 1; }
      return function (u, v) { return [x + u * w, y + v * h, w, h]; };
    }
    function shade(rgb, a) { if (a > .003) { ctx.fillStyle = 'rgba(' + rgb + ',' + Math.min(1, a) + ')'; ctx.fillRect(-X0, 0, FW, H); } }
    function motes(t, n, rgb, a, seed) {
      for (var i = 0; i < n; i++) {
        var h1 = hash(i + seed), h2 = hash(i * 3.3 + seed), sp = .012 + .02 * hash(i * 7.7 + seed);
        var y = ((h2 - t * sp) % 1 + 1) % 1, x = h1 + .03 * Math.sin(t * (.3 + h2) + i);
        light(rgb, x * W, y * H, 3 + 6 * hash(i * 5.1), a * (.35 + .65 * Math.pow(.5 + .5 * Math.sin(t * (1 + h1 * 2) + i * 2), 2)));
      }
    }
    function star4(x, y, r, a, rot) {
      if (a <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.globalAlpha = Math.min(1, a); ctx.fillStyle = '#fff4cf';
      ctx.beginPath(); for (var i = 0; i < 8; i++) { var q = i % 2 ? r * .13 : r, g = i * TAU / 8; ctx.lineTo(Math.cos(g) * q, Math.sin(g) * q); } ctx.fill(); ctx.restore();
    }
    function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function lockup(w) {
      var h = w * .2;
      return sprite('lockup' + w, w, h, function (g) {
        var mh = h * .8, mw = mh * I.mark.width / I.mark.height, tw = w - mw - h * .42, th = tw * I.word.height / I.word.width;
        g.shadowColor = 'rgba(230,190,90,.55)'; g.shadowBlur = 5 * D; g.drawImage(I.mark, 1, (h - mh) / 2, mw, mh); g.shadowBlur = 0; g.shadowColor = 'transparent';
        g.drawImage(I.word, w - tw, (h - th) / 2 - h * .05, tw, th);
        g.fillStyle = '#d4af37'; g.fillRect(w - tw, (h + th) / 2 + h * .06, tw * .22, Math.max(1.4, h * .035));
      });
    }

    /* ---------- fireworks ---------- */
    var HUES = [['255,196,80', '#ffc64d'], ['255,96,130', '#ff6f91'], ['255,214,130', '#ffe08a'], ['60,210,200', '#46d9cb'], ['255,140,60', '#ff9a45']];
    function burst(x, y, R, age, hue, seed, a, wy, kind, dry) {
      var c = HUES[hue], L = kind === 1 ? 3 : 2.2, j, n = kind === 1 ? 60 : 72;
      if (age < 0) {
        var q = 1 + age / .75; if (q < 0) return;
        var y0 = wy || H * .6, yy = lerp(y0, y, out3(q)), y1 = lerp(y0, y, out3(Math.max(0, q - .16)));
        ctx.globalAlpha = a * .8; ctx.strokeStyle = c[1]; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 3 * Math.sin(q * 9), y1); ctx.lineTo(x, yy); ctx.stroke(); ctx.globalAlpha = 1; return;
      }
      if (age > L) return;
      var fade = Math.pow(1 - age / L, 1.1) * a, drag = kind === 1 ? 1.7 : 2.7, g = R * (kind === 1 ? .16 : .1);
      light(c[0], x, y, R * 2.1, a * .34 * Math.min(1, .3 + age * 3) * Math.max(0, 1 - age * 1.3)); light('255,255,255', x, y, R * .5, a * .7 * Math.max(0, 1 - age * 7));
      if (wy && !dry) light(c[0], x, wy + (wy - y) * .42, R * 1.9, a * .2 * Math.max(0, 1 - age * .8));
      function reach(s) { return (1 - Math.exp(-drag * s)); }
      var tail = (kind === 1 ? .8 : .42) * Math.min(1, .35 + age), r0 = reach(Math.max(0, age - tail)), r1 = reach(age), g0 = g * Math.pow(Math.max(0, age - tail), 2), g1 = g * age * age;
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round'; ctx.strokeStyle = c[1];
      var pts = [];
      for (j = 0; j < n; j++) {
        var z = hash(j * 2.7 + seed) * 2 - 1, an = j * 2.39996 + seed, m = (kind === 2 ? 1 : Math.sqrt(1 - z * z * .92)) * R * (kind === 2 ? 1 : .8 + .2 * hash(j + seed));
        pts.push(x + Math.cos(an) * m * r0, y + Math.sin(an) * m * r0 + g0, x + Math.cos(an) * m * r1, y + Math.sin(an) * m * r1 + g1);
      }
      var young = Math.min(1, .25 + age * 1.6);
      [[0, 1.1, .34], [.45, 1.7, .5], [.75, 2.6, .8]].forEach(function (q) { /* trails get brighter towards the spark */
        ctx.globalAlpha = Math.min(1, fade * q[2] * young); ctx.lineWidth = q[1]; ctx.beginPath();
        for (j = 0; j < pts.length; j += 4) { ctx.moveTo(lerp(pts[j], pts[j + 2], q[0]), lerp(pts[j + 1], pts[j + 3], q[0])); ctx.lineTo(pts[j + 2], pts[j + 3]); } ctx.stroke();
      });
      ctx.globalAlpha = Math.min(1, fade * 1.3); ctx.strokeStyle = age < .35 ? '#fffbe9' : c[1]; ctx.lineWidth = 2.6; ctx.beginPath();
      for (j = 0; j < pts.length; j += 4) if (age < 1.2 || hash(j + Math.floor(age * 14)) > .45) { ctx.moveTo(pts[j + 2], pts[j + 3]); ctx.lineTo(pts[j + 2] + .1, pts[j + 3]); } ctx.stroke();
      if (wy && !dry) {
        ctx.globalAlpha = fade * .3; ctx.strokeStyle = c[1]; ctx.lineWidth = 1.4; ctx.beginPath();
        for (j = 0; j < pts.length; j += 8) { var ry = wy + (wy - pts[j + 3]) * .42; if (ry > wy) { ctx.moveTo(pts[j + 2] - 3, ry); ctx.lineTo(pts[j + 2] + 3, ry); } } ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }

    /* ---------- scene one: the family by the sea, the rocket, and 2027 in the sky ---------- */
    function rise(o) { return calm ? (o > .3 ? 1 : 0) : inout(seg(o, LIFT + .15, BURST - .1)); }
    function camera(p, o) { return H * (o < 0 ? 0 : o < OPENED && p <= 0 ? rise(o) : 1 - inout(seg(p, S.fall[0], S.fall[1]))); }
    function skyPainting() { /* the high sky, with its lower edge melting into the sky over the sea */
      return sprite('sky', W, H * 1.16, function (g, w, h) {
        var im = I.hsky, k = Math.max(w / im.width, h / im.height), iw = im.width * k, ih = im.height * k; g.drawImage(im, (w - iw) / 2, h - ih, iw, ih);
        var l = g.createLinearGradient(0, h * .866, 0, h); l.addColorStop(0, 'rgba(0,0,0,0)'); l.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = l; g.fillRect(0, h * .866, w, h * .134 + 1);
      });
    }
    function frameBox(im, z) { var k = Math.max(W / im.width, H / im.height) * (z || 1); return [(W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k]; }
    function sea(y0, t, z) { /* the quiet harbour; its water is redrawn in thin slices so that it moves */
      var im = I.quiet, b = frameBox(im, z), i, N = 40, top = .575;
      ctx.drawImage(im, b[0], b[1] + y0, b[2], b[3]); if (calm) return;
      for (i = 0; i < N; i++) {
        var v = top + (1 - top) * i / N, h = (1 - top) / N, near = i / N, dx = (1 + 5 * near) * Math.sin(t * 1.6 + i * .75) * .5 + (1 + 2 * near) * Math.sin(t * .9 - i * .4) * .5;
        ctx.drawImage(im, 0, im.height * v, im.width, im.height * h, b[0] + dx - 4, b[1] + y0 + b[3] * v, b[2] + 8, b[3] * h + .7);
      }
      [[.155, .572], [.337, .588], [.708, .596], [.08, .487], [.94, .484]].forEach(function (q, n) { light('255,190,100', b[0] + b[2] * q[0], b[1] + y0 + b[3] * q[1], W * .06, .35 + .12 * Math.sin(t * 5 + n * 2)); });
    }
    function half(side) { /* one half of the crowd, in night light */
      var im = I[side], k = W * .83 / 1011;
      return sprite('crowd' + side, im.width * k, im.height * k, function (g, w, h) {
        g.drawImage(im, 0, 0, w, h); g.globalCompositeOperation = 'source-atop'; var l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(12,16,52,.34)'); l.addColorStop(1, 'rgba(6,8,30,.66)'); g.fillStyle = l; g.fillRect(0, 0, w, h);
      });
    }
    function wall() {
      return sprite('wall', W, W * .5, function (g, w, h) {
        var im = I.wall, k = W * .83 / 1011, iw = im.width * k, ih = im.height * k, x, y, n;
        for (n = 0, y = 0; y < h; y += ih - 1, n++) for (x = -iw * .03; x < w; x += iw) { g.save(); g.translate(x, n % 2 ? y + ih : y); g.scale(1, n % 2 ? -1 : 1); g.drawImage(im, 0, 0, iw + 1, ih); g.restore(); }
        var l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(8,8,28,.42)'); l.addColorStop(.2, 'rgba(6,6,24,.72)'); l.addColorStop(.6, 'rgba(4,5,20,.93)'); g.fillStyle = l; g.fillRect(0, 0, w, h);
      });
    }
    function floorY() { return SH - W * .235; }
    var RK = { h: 0 };
    function rocketAt(o) { /* where the rocket is on the screen, and its size */
      var h = SH * .27, rest = floorY() + W * .055 - h, k = seg(o, LIFT, BURST), y = lerp(rest, SH * .33, smooth(k)), s = 1 - .5 * k * k;
      RK.h = h; return { x: W / 2 + (o > LIFT ? Math.sin(o * 9) * 2.2 * k : 0), y: y, s: s, h: h };
    }
    function drawRocket(o, t, cam) {
      var lit = o >= 0, r, pot = I.pot, k0 = SH * .27 / 1010, pw = pot.width * k0, ph = pot.height * k0, y1 = floorY() + W * .055 + cam * 1.25, i;
      var flying = o >= LIFT && o < BURST;
      if (!flying && !(lit && o >= BURST)) {
        r = rocketAt(0); var im = I.rocket, shake = lit ? Math.sin(o * 70) * .9 : 0, rw = im.width * k0, rh = im.height * k0, y0 = y1 - ph - rh + 6 * k0;
        light('255,190,90', W / 2, y0 + rh * .5, rh * .8, .2 + .05 * Math.sin(t * 2));
        ctx.drawImage(im, W / 2 - 121 * k0 + shake, y0, rw, rh);
        if (lit) { /* the fuse */
          var fy = y0 + 610 * k0 + (1 - seg(o, 0, LIFT)) * 34 * k0, fx = W / 2 + 6 * k0; light('255,210,120', fx, fy, W * .16, .9); light('255,255,240', fx, fy, W * .045, 1);
          ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 1.4; ctx.beginPath(); for (i = 0; i < 26; i++) { var an = hash(i + Math.floor(o * 24)) * TAU, l0 = 3 + 4 * hash(i * 3), l1 = l0 + 8 + 20 * hash(i * 7 + Math.floor(o * 24)); ctx.moveTo(fx + Math.cos(an) * l0, fy + Math.sin(an) * l0); ctx.lineTo(fx + Math.cos(an) * l1, fy + Math.sin(an) * l1); } ctx.stroke();
        }
      }
      ctx.drawImage(pot, W / 2 - 121 * k0, y1 - ph, pw, ph);
      if (o > LIFT - .1 && o < LIFT + 3) for (i = 0; i < 18; i++) { /* smoke rolling out along the wall */
        var q = seg(o, LIFT - .1 + hash(i) * .5, LIFT + 1.6 + hash(i) * 1.4); if (q <= 0 || q >= 1) continue; var sd = i % 2 ? 1 : -1;
        put(glow('205,190,200'), W / 2 + sd * W * (.05 + .5 * hash(i * 3)) * out3(q), y1 - ph * .8 - W * .22 * q * hash(i * 5) + 10, .5 * (1 - q) * Math.min(1, q * 8), W * (.1 + .2 * q) / 64);
      }
    }
    function drawFlight(o, cam) {
      if (o < LIFT || o > BURST + 1.2) return; var i, r, now = Math.min(o, BURST);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      for (i = 0; i < 90; i++) { /* sparks left behind stay where they fell in the sky */
        var te = o - (i + hash(i)) * .013 * (1 + i * .02), ag = o - te; if (te < LIFT || te > BURST) continue; r = rocketAt(te);
        var y = r.y + r.h * r.s * .66 - H * rise(te) + H * rise(o) + ag * ag * 50, x = r.x + (hash(i * 3 + Math.floor(te * 60)) - .5) * (6 + 46 * ag), a = Math.max(0, 1 - ag / 1.25);
        ctx.strokeStyle = i % 3 ? '#ffb44a' : '#fff1c2'; ctx.globalAlpha = a; ctx.lineWidth = 3.4 * a + .6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (hash(i) - .5) * 4, y + 9 + 12 * a); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      for (i = 0; i < 16; i++) { te = o - i * .045; if (te < LIFT || te > BURST) continue; r = rocketAt(te); light('255,150,60', r.x, r.y + r.h * r.s * .68 + H * (rise(o) - rise(te)), W * (.1 + .012 * i) , .3 * (1 - i / 16)); }
      if (o >= BURST) return;
      r = rocketAt(now); var im = I.rocket, k = r.h / 1010 * r.s, cut = 640, tail = r.y + cut * k, fl = 1 + .25 * Math.sin(o * 60);
      ctx.save(); ctx.translate(r.x, tail); ctx.scale(1, 3.2 * fl); light('255,150,50', 0, W * .035, W * .14 * r.s, .9); light('255,240,190', 0, W * .018, W * .06 * r.s, 1); ctx.restore();
      ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(Math.sin(o * 9) * .02); ctx.drawImage(im, -121 * k, 0, im.width * k, im.height * k); ctx.restore();
    }
    function crowd(p, o, t, cam) {
      var go = inout(seg(p, S.crowd[0], S.crowd[1])); if (go >= 1 || cam > H * .8) return;
      var y = floorY() + cam * 1.25 + go * H * .5, z = 1 + go * .8, l = half('left'), r = half('right'), gap = W * .072, hop = o > BURST && !calm ? Math.abs(Math.sin(o * Math.PI / BEAT / 2)) : 0;
      var glowing = o > 0 ? Math.max(seg(o, 0, LIFT) * (1 - seg(o, LIFT + .3, LIFT + 1.4)), p > 0 ? .55 + .25 * Math.sin(t * 5) : 0) : 0;
      function side(s, im, dir) {
        var hw = s.w * z, hh = s.h * z, x = dir < 0 ? W / 2 - gap - hw - go * W * .7 : W / 2 + gap + go * W * .7, yy = y - hh + 1.5 * z + (dir < 0 ? hop : 1 - hop) * -2.5 * (o > BURST ? 1 : 0);
        ctx.drawImage(s.c, x, yy, hw, hh); if (glowing > .02) { ctx.globalAlpha = glowing * .6; ctx.drawImage(im, x, yy, hw, hh); ctx.globalAlpha = 1; }
      }
      side(l, I.left, -1); side(r, I.right, 1);
      var w = wall(); ctx.drawImage(w.c, 0, y, w.w, w.h); if (y + w.h < H) for (var e = y + w.h * .55; e < H; e += w.h * .44) ctx.drawImage(w.c, 0, w.c.height * .55, w.c.width, w.c.height * .45, 0, e, w.w, w.h * .45);
      if (go <= 0) drawRocket(o, t, cam); else { var k0 = SH * .27 / 1010 * z; ctx.drawImage(I.pot, W / 2 - 121 * k0, y + W * .055 - I.pot.height * k0, I.pot.width * k0, I.pot.height * k0); }
    }
    function garland(n, len, lamp) { /* one string of marigolds, painted once */
      var f = W * .058;
      return sprite('gar' + n + len + lamp, W * .2, len + W * .36, function (g, w) {
        var x = w / 2, y = -f * .3, i = 0; g.strokeStyle = '#6b4a14'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, len); g.stroke();
        for (; y < len - f; i++, y += f * .74) { var im = (i + n) % 5 < 3 ? I.mari1 : I.mari2; g.save(); g.translate(x, y + f / 2); g.rotate(i * 1.3); g.drawImage(im, -f / 2, -f / 2, f, f); g.restore(); }
        if (lamp) { var lw = W * .115, lh = lw * I.glass.height / I.glass.width; g.drawImage(I.glass, x - lw / 2, y + f * .15, lw, lh); }
        else { var e = W * .034; [-.5, .5, 0].forEach(function (a) { g.save(); g.translate(x, y + f * .3); g.rotate(a); g.drawImage(I.leaf, -e / 2, 0, e, e * 2.7); g.restore(); }); g.drawImage(I.bud, x - f * .2, y + f * .5, f * .4, f * 1.1); }
        g.globalCompositeOperation = 'source-atop'; if (n < 90) { g.fillStyle = 'rgba(16,14,50,.22)'; g.fillRect(0, 0, w, len + W * .36); }
      });
    }
    function garlands(t, dy, set, base) {
      set.forEach(function (q, n) {
        var s = garland(base + n, Math.round(q[1] * H), q[2]), sw = calm ? 0 : .035 * Math.sin(t * (1.05 + .12 * n) + n * 1.7) + .012 * Math.sin(t * 2.3 + n);
        ctx.save(); ctx.translate(q[0] * W, dy - 4); ctx.rotate(sw); ctx.drawImage(s.c, -s.w / 2, 0, s.w, s.h);
        if (q[2]) light('255,190,100', 0, q[1] * H + W * .1, W * .17, .42 + .1 * Math.sin(t * 6 + n)); ctx.restore();
      });
    }
    /* sparks that fly out of the burst and settle into the shape of 2027 */
    function sparkPoints() {
      if (cache.pts) return cache.pts;
      var w = 240, h = 100, c = mk(w, h), g = c.getContext('2d'), pts = [], i, d; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '100px ' + F.display; g.fillText('2027', w / 2, 86);
      d = g.getImageData(0, 0, w, h).data; for (i = 0; pts.length < 620 && i < 60000; i++) { var x = Math.floor(hash(i * 1.37) * w), y = Math.floor(hash(i * 2.71 + 5) * h); if (d[(y * w + x) * 4 + 3] > 130) pts.push([(x - w / 2) / 100, (y - 86) / 100, hash(i * 3.3), hash(i * 5.9)]); }
      return (cache.pts = pts);
    }
    function greeting(p, o, t, cam) {
      var b = calm ? 3 : o - BURST, y0 = cam - H, size = Math.round(W * .345), g0 = SH < W * 2 ? .145 : .18, cy = Math.max(SH * .42, SH * g0 + W * .475) + y0, fall = seg(p, .02, .75), i; if (b < 0 || cam < H * .1) return;
      var boom = Math.max(0, 1 - b * 1.6); if (boom > 0) { light('255,196,110', W / 2, SH * .36 + y0, W * 1.7, .55 * boom); light('255,240,205', W / 2, SH * .36 + y0, W * .55, .6 * boom * boom); }
      if (!calm) burst(W / 2, SH * .36 + y0, W * .72, b, 0, 5, .9 * (1 - fall), 0, 1);
      ctx.save(); ctx.translate(W / 2, SH * .33 + y0); ctx.scale(1, .82); put(glow('14,8,50'), 0, 0, .8 * seg(b, .4, 1.2) * (1 - fall), W * .8 / 64); ctx.restore();
      var solid = seg(b, .75, 1.35) * (1 - seg(p, .06, .4)), pts = sparkPoints(), n = lettering('2027', 'display', size, 'gold', 0, 'rgba(255,176,60,.55)');
      put(n, W / 2, cy - size * .25, solid, 1 + (calm ? 0 : .022 * Math.exp(-((o % BEAT) / BEAT) * 4)));
      if (!calm) {
        ctx.globalCompositeOperation = 'lighter';
        for (var pass = 0; pass < 2; pass++) {
          ctx.fillStyle = pass ? '#fff6d8' : '#ffc558'; ctx.globalAlpha = Math.max(0, (pass ? .95 : .85) * (1 - fall)); ctx.beginPath();
          for (i = pass; i < pts.length; i += 2) {
            var q = pts[i], k = out5(seg(b, 0, .75 + .5 * q[2])), tx = W / 2 + q[0] * size, ty = cy + q[1] * size, x = lerp(W / 2, tx, k) + (1 - k) * Math.sin(q[3] * TAU) * W * .25, y = lerp(SH * .36 + y0, ty, k) + (1 - k) * Math.cos(q[3] * TAU) * W * .25;
            y += fall * fall * H * (.35 + .8 * q[2]) + fall * 10 * Math.sin(i); x += fall * (q[3] - .5) * W * .5;
            var r = (b > 1.2 && fall < .05 && Math.sin(t * (4 + 5 * q[2]) + i) < .25 ? .3 : 1) * (1 + 1.1 * q[3]) * W / 390; ctx.rect(x - r / 2, y - r / 2, r, fall > .02 ? r * (1 + 5 * fall) : r);
          }
          ctx.fill();
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      var a = 1 - seg(p, .25, .6);
      put(lettering('Wishing everybody a', 'italic', Math.round(W * .07), '#fdeec4', 0, 'rgba(10,6,40,.9)'), W / 2, SH * g0 + y0, a * seg(b, .9, 1.4));
      written(lettering('Happy New Year', 'script', Math.round(W * .134), 'gold', 0, 'rgba(10,6,40,.95)'), W / 2, SH * g0 + W * .125 + y0, seg(b, 1.1, 2.1), a);
      put(lettering('from all of us at', 'italic', Math.round(W * .052), '#f4e3bd', 0, 'rgba(10,6,40,.9)'), W / 2, cy + W * .1, a * seg(b, 1.9, 2.4));
      put(lockup(Math.round(W * .43)), W / 2, cy + W * .185, a * seg(b, 2, 2.6));
    }
    function diya() { /* a clay lamp on a ring of marigolds, afloat */
      return sprite('diya', 200, 150, function (g) {
        function flower(i, x, y, r) { var f = i % 2 ? I.mari1 : I.mari2; g.drawImage(f, x - r, y - r * .74, r * 2, r * 1.48); }
        var i, a, l = g.createRadialGradient(100, 112, 10, 100, 112, 96); l.addColorStop(0, 'rgba(2,6,14,.75)'); l.addColorStop(.75, 'rgba(2,6,14,.45)'); l.addColorStop(1, 'rgba(2,6,14,0)');
        g.save(); g.translate(0, 56); g.scale(1, .5); g.fillStyle = l; g.beginPath(); g.arc(100, 112, 98, 0, TAU); g.fill(); g.restore();
        for (i = 0; i < 9; i++) { a = i / 9 * TAU; g.save(); g.translate(100 + Math.cos(a) * 62, 106 + Math.sin(a) * 25); g.rotate(Math.atan2(Math.sin(a) * 25, Math.cos(a) * 62) + Math.PI / 2); g.drawImage(I.leaf, -11, -30, 22, 46); g.restore(); }
        for (i = 0; i < 16; i++) { a = (i + .5) / 16 * TAU - Math.PI / 2; if (Math.sin(a) < .1) flower(i, 100 + Math.cos(a) * 58, 100 + Math.sin(a) * 20, 16); }
        g.fillStyle = '#5b230f'; g.beginPath(); g.ellipse(100, 92, 44, 14, 0, 0, TAU); g.fill();
        l = g.createLinearGradient(56, 0, 144, 0); l.addColorStop(0, '#7c3416'); l.addColorStop(.35, '#d9793a'); l.addColorStop(.6, '#c2602a'); l.addColorStop(1, '#6b2a12');
        g.fillStyle = l; g.beginPath(); g.moveTo(54, 86); g.bezierCurveTo(58, 122, 82, 128, 100, 128); g.bezierCurveTo(118, 128, 142, 122, 146, 86); g.closePath(); g.fill();
        l = g.createRadialGradient(100, 84, 2, 100, 86, 44); l.addColorStop(0, '#ffe9a0'); l.addColorStop(.4, '#f3a63b'); l.addColorStop(1, '#8a3d14');
        g.save(); g.translate(0, 86); g.scale(1, .3); g.translate(0, -86); g.fillStyle = l; g.beginPath(); g.arc(100, 86, 45, 0, TAU); g.fill(); g.lineWidth = 3; g.strokeStyle = '#f0b061'; g.stroke(); g.restore();
        for (i = 0; i < 16; i++) { a = (i + .5) / 16 * TAU - Math.PI / 2; if (Math.sin(a) >= .1) flower(i, 100 + Math.cos(a) * 60, 104 + Math.sin(a) * 22, 17); }
        g.globalCompositeOperation = 'source-atop'; l = g.createRadialGradient(100, 70, 20, 100, 84, 92); l.addColorStop(0, 'rgba(60,14,10,0)'); l.addColorStop(.45, 'rgba(50,12,14,.18)'); l.addColorStop(1, 'rgba(20,6,24,.62)'); g.fillStyle = l; g.fillRect(0, 0, 200, 150); g.globalCompositeOperation = 'source-over';
      });
    }
    function diyas(b, a, t) { /* two lamps float in the near water of the film, one in each lower corner; b is the film's own box */
      if (a <= .003) return; var s = diya(), k = b[2] / 720 * .92;
      [[.8333, 0], [.1667, 1]].forEach(function (q) {
        var f = q[1] * 2.1, m = calm ? 0 : 1, x = b[0] + b[2] * q[0], y = b[1] + b[3] * .9063 + m * Math.sin(t * 1.3 + f) * 3 * k, r = m * Math.sin(t * .9 + f) * .025, fl = 1 + m * (.09 * Math.sin(t * 11 + f * 3) + .06 * Math.sin(t * 17.3 + f)), i;
        ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * .5; ctx.drawImage(glow('255,150,50').c, -150, -120, 300, 230);
        ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a; ctx.rotate(r);
        ctx.drawImage(s.c, -s.w / 2, -102, s.w, s.h); /* the flowers sit over the middle of the box */
        ctx.translate(0, -18); ctx.scale(1, fl); 
        var l = ctx.createLinearGradient(0, -40, 0, 4); l.addColorStop(0, 'rgba(255,150,40,.85)'); l.addColorStop(.45, '#ffd45e'); l.addColorStop(.85, '#fff6cf'); l.addColorStop(1, 'rgba(120,170,255,.8)');
        ctx.fillStyle = l; ctx.beginPath(); ctx.moveTo(0, -42); ctx.bezierCurveTo(5, -26, 11, -16, 8, -5); ctx.bezierCurveTo(6, 3, -6, 3, -8, -5); ctx.bezierCurveTo(-11, -16, -5, -26, 0, -42); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * (.55 + .2 * fl); ctx.drawImage(glow('255,190,90').c, -48, -62, 96, 96);
        ctx.restore();
      });
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    function openingScene(p, o, t) {
      var cam = camera(p, o), i, ct = seg(p, S.clip[0], S.clip[1]) * CLIP, film = p > .1 ? opt.clip && opt.clip(ct) : null, z = 1 + .04 * (o > 0 ? seg(o, 0, 3) : 0) + (o < 0 && !calm ? .008 * Math.sin(t * .5) : 0);
      if (cam < H) {
        if (p < .5 || !film) { sea(cam, t, z); if (!film && p > 1) { ctx.globalAlpha = seg(ct, 3, 6); ctx.drawImage(I.light, 0, 0, W, H); ctx.globalAlpha = 1; diyas([0, 0, W, H], seg(ct, 3, 3.6), t); } }
        if (film) { var b = frameBox({ width: 720, height: 1280 }, 1.04 - .04 * seg(p, .4, 1.4)); ctx.globalAlpha = seg(p, .2, .45); ctx.drawImage(film, b[0], b[1] + cam, b[2], b[3]); ctx.globalAlpha = 1; diyas([b[0], b[1] + cam, b[2], b[3]], seg(p, .15, .3), t); }
      }
      if (cam > 0) {
        var s = skyPainting(); ctx.drawImage(s.c, 0, cam - H, s.w, s.h);
        if (!calm) for (i = 0; i < 30; i++) star4(hash(i * 3.1) * W, cam - H + hash(i * 7.7) * H * .7, 1.5 + 3 * hash(i), Math.pow(.5 + .5 * Math.sin(t * (1 + hash(i)) + i * 3), 6), 0);
        if (o < BURST) drawFlight(o, cam);
        var y0 = cam - H; if (!calm) { SHOW.forEach(function (v, n) { if (o > v[2] - .8 && o < v[2] + 3.1) burst(v[0] * W, v[1] * SH + y0, W * v[4], o - v[2], v[3], n * 3 + 1, 1, v[1] * SH + y0 + H * .3 + 1e-3, v[5], 1); });
          if (o > OPENED) for (var q = Math.floor((o - .8) / .8) - 2; q <= Math.floor(o / .8) + 1; q++) { var tq = q * .8, h1 = hash(q * 1.7); if (tq < OPENED + .5) continue; burst((q % 2 ? .06 + h1 * .2 : .74 + h1 * .2) * W, (.08 + .55 * hash(q * 4.1)) * SH + y0, W * (.2 + .12 * hash(q * 9)), o - tq, Math.floor(hash(q * 6.1) * 5), q, 1, (.08 + .55 * hash(q * 4.1)) * SH + y0 + H * .25, [0, 1, 2, 0][q % 4], 1); } }
        if (o >= BURST || calm) { if (o < BURST + 1.2) drawFlight(o, cam); greeting(p, o, t, cam); }
        for (i = shots.length - 1; i >= 0; i--) { var sh = shots[i]; if (t - sh.t > 3.2) { shots.splice(i, 1); continue; } burst(sh.x, sh.y + y0, W * .3, t - sh.t - .35, sh.h, sh.t, 1, sh.y + y0 + H * .3, sh.h % 3, 1); }
      } else if (o >= 0 && o < BURST) drawFlight(o, cam);
      crowd(p, o, t, cam);
      if (o < LIFT + .5 && p <= 0) garlands(t, -smooth(seg(o, LIFT - .3, LIFT + .5)) * H * .55, [[.04, .35, 0], [.14, .2, 1], [.27, .08, 0], [.73, .08, 0], [.86, .2, 1], [.96, .35, 0]], 0);
      if (!calm && o > BURST && o < BURST + 8.5) petals(o - BURST, 1 - seg(p, .1, .6));
      /* words before the tap, and the count */
      var a = 1 - (o < 0 ? 0 : seg(o, 0, .3)), i2;
      if (a > 0) {
        put(lockup(Math.round(W * .36)), W / 2, SH * .15, a);
        put(lettering('Everyone is looking up,', 'italic', Math.round(W * .068), '#fdeec4', 0, 'rgba(4,8,30,.95)'), W / 2, SH * .222, a); put(lettering('waiting for you.', 'italic', Math.round(W * .068), '#fdeec4', 0, 'rgba(4,8,30,.95)'), W / 2, SH * .222 + W * .083, a);
        var py = SH - W * .1, pu = calm ? 0 : .5 + .5 * Math.sin(t * 3), pw = W * .62, ph = W * .118;
        light('255,205,110', W / 2, py, W * .42, (.2 + .16 * pu) * a); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(8,24,58,.88)'; rr(ctx, W / 2 - pw / 2, py - ph / 2, pw, ph, ph / 2); ctx.fill(); ctx.strokeStyle = rgba('240,205,120', .7 + .3 * pu); ctx.lineWidth = 1.5; ctx.stroke(); ctx.globalAlpha = 1;
        put(lettering('Tap to light the rocket', 'sans', Math.round(W * .041), '#fff0c8', 0), W / 2, py - W * .003, a);
        if (!calm) { var pk = (t * .8) % 1, ry = floorY() - SH * .1; ctx.strokeStyle = rgba('255,226,150', .7 * (1 - pk) * a); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(W / 2, ry, W * (.07 + .09 * pk), SH * (.13 + .035 * pk), 0, 0, TAU); ctx.stroke(); }
      }
      if (o >= 0 && o < LIFT + .1 && !calm) { i2 = Math.min(2, Math.floor(o / BEAT)); var fk = (o - i2 * BEAT) / BEAT; put(lettering(String(3 - i2), 'display', Math.round(W * .42), 'gold', 0, 'rgba(255,170,60,.6)'), W / 2, SH * .25, 1 - seg(fk, .55, 1.05), lerp(1.5, 1, out3(Math.min(1, fk * 2.2)))); }
      /* the light behind the doors fills the screen */
      var L = smooth(seg(p, S.light[0], S.light[1])); if (L > 0) { light('255,240,200', W / 2, H * .49, H * (.3 + L), L); shade('255,246,224', L * L); }
      var bw = seg(p, S.begin[0], S.begin[1]) * (1 - seg(p, S.begin[2], S.begin[3]));
      if (bw > 0) { light('255,205,110', W / 2, SH * .45, W * .8, .3 * bw); put(lettering('And a whole', 'script', Math.round(W * .15), '#8a5410'), W / 2, SH * .4, bw, 1.04 - .04 * bw); put(lettering('new year begins', 'script', Math.round(W * .15), '#8a5410'), W / 2, SH * .4 + W * .165, bw, 1.04 - .04 * bw); if (!calm) motes(t, 16, '255,200,90', bw * .6, 21); }
    }
    /* marigold and rose petals thrown as the sky opens */
    function petals(a, k) {
      var C = ['#ff9b21', '#ffc531', '#f0562e', '#ef6d9c', '#ffb347'];
      for (var i = 0; i < 64; i++) {
        var h1 = hash(i * 1.3), h2 = hash(i * 2.9), h3 = hash(i * 5.7), from = i % 2, q = a - h3 * 1.4; if (q < 0) continue;
        var x = (from ? 1.04 : -.04) * W + (from ? -1 : 1) * W * (.15 + .85 * h1) * (1 - Math.exp(-q * 2)) + 12 * Math.sin(q * 2.4 + i), y = H * (.5 - .55 * h2 * (1 - Math.exp(-q * 2.6)) + .085 * q * q * (.5 + .5 * h1) + .03 * q);
        if (y > H + 10) continue; var z = 3.5 + 5 * h3;
        ctx.save(); ctx.translate(x, y); ctx.rotate(q * (1.5 + 3 * h1) + i); ctx.scale(1, .35 + .65 * Math.abs(Math.sin(q * 3 + i))); ctx.globalAlpha = k * Math.min(1, q * 6) * (1 - seg(a, 6.5, 8)); ctx.fillStyle = C[i % 5];
        ctx.beginPath(); ctx.moveTo(0, -z); ctx.quadraticCurveTo(z * 1.1, -z * .2, 0, z); ctx.quadraticCurveTo(-z * 1.1, -z * .2, 0, -z); ctx.fill(); ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    /* ---------- scene three: the letter ---------- */
    function wrap(str, font, size, max) {
      var g = cache.probe || (cache.probe = mk(4, 4).getContext('2d')); g.font = size + 'px ' + F[font];
      var out = [], line = ''; str.split(' ').forEach(function (w) { var n = line ? line + ' ' + w : w; if (g.measureText(n).width > max && line) { out.push(line); line = w; } else line = n; }); out.push(line); return out;
    }
    function balanced(str, font, size, max) { var best = wrap(str, font, size, max), m = max, next; while (m > max * .6) { m -= max * .02; next = wrap(str, font, size, m); if (next.length > best.length) break; best = next; } return best; }
    function letterScene(p, t, enter) {
      var lift = inout(seg(p, S.toCal[0], S.toCal[1])), k = seg(p, S.letter[0], S.letter[1]); if (lift >= 1) return;
      ctx.save(); ctx.translate(0, -lift * H * 1.04);
      if (lift > 0) { var g = ctx.createLinearGradient(0, H, 0, H + 40); g.addColorStop(0, 'rgba(0,0,20,.55)'); g.addColorStop(1, 'rgba(0,0,20,0)'); ctx.fillStyle = g; ctx.fillRect(0, H, W, 40); }
      var z = 1.3 - .3 * out3(enter); ctx.globalAlpha = enter; ctx.drawImage(I.satin, W / 2 - W * z / 2, H / 2 - H * z / 2, W * z, H * z); ctx.globalAlpha = 1;
      light('255,226,160', W / 2, H * .45, H * .6, .2 * enter * (1 - seg(p, 4.1, 4.6))); if (!calm) motes(t, 10, '255,190,80', .35 * enter, 33);
      var size = Math.round(Math.min(W * .057, SH * .0285)), lh = size * 1.32, y = SH * .235, i, n = 0;
      var rows = []; rows.push(['to', opt.name ? 'Dear ' + opt.name + ',' : 'To you and yours,']);
      LETTER.forEach(function (para) { rows.push(['gap']); balanced(para, 'serif', size, W * .72).forEach(function (l) { rows.push(['l', l]); }); });
      rows.push(['gap']); rows.push(['i', 'With warm wishes,']); rows.push(['sig']); rows.push(['f']); 
      var steps = rows.filter(function (r) { return r[0] !== 'gap'; }).length;
      rows.forEach(function (r) {
        if (r[0] === 'gap') { y += lh * .5; return; }
        var a = smooth(seg(k, n / steps * .8, n / steps * .8 + .2)), dy = 12 * (1 - a); n++;
        if (r[0] === 'to') { written(lettering(r[1], 'script', Math.round(W * (r[1].length > 20 ? .082 : .1)), '#a06a12'), W / 2, y, a, 1); y += lh * 1.55; }
        else if (r[0] === 'l') { put(lettering(r[1], 'serif', size, INK), W / 2, y + dy, a); y += lh; }
        else if (r[0] === 'i') { put(lettering(r[1], 'italic', size, INK), W / 2, y + dy, a); y += lh * 1.6; }
        else if (r[0] === 'sig') { written(lettering('Chandan Arora', 'script', Math.round(W * .118), '#152550'), W / 2, y, a, 1); y += lh * 1.75; }
        else if (r[0] === 'f') plaque(W / 2, y + lh * .45 + W * .026, W * .47, a);
      });
      ctx.restore();
    }
    function plaque(x, y, w, a, over) {
      if (a <= .003) return; w = Math.round(w); var h = Math.round(w * .41);
      var s = sprite('plaque' + w, w + 24, h + 24, function (g) {
        g.shadowColor = 'rgba(20,16,50,.4)'; g.shadowBlur = 9 * D; g.shadowOffsetY = 3 * D; g.fillStyle = NAVY; rr(g, 12, 12, w, h, w * .072); g.fill(); g.shadowColor = 'transparent';
        g.strokeStyle = '#d4af37'; g.lineWidth = 1.4; rr(g, 15.5, 15.5, w - 7, h - 7, w * .054); g.stroke();
        var l = lockup(Math.round(w * .76)); g.drawImage(l.c, 12 + (w - l.w) / 2, 12 + w * .15 - l.h / 2, l.w, l.h);
        var u = lettering(SITE, 'sans', Math.max(9, Math.round(w * .078)), '#f6dc93', w * .004); g.drawImage(u.c, 12 + (w - u.w) / 2, 12 + w * .315 - u.h / 2, u.w, u.h);
      });
      put(s, x, y, a);
    }

    /* ---------- scene four: the calendar ---------- */
    function page(month, num, day, w, h, special) {
      return sprite('page' + num + w, w, h, function (g) {
        var b = g.createLinearGradient(0, 0, 0, h); b.addColorStop(0, '#f2e7d0'); b.addColorStop(.12, '#fdf8ec'); b.addColorStop(1, '#f8efdc'); g.fillStyle = b; rr(g, 0, 0, w, h, 5); g.fill();
        g.fillStyle = special ? '#8f1d2f' : NAVY; g.fillRect(0, h * .075, w, h * .135); g.fillStyle = '#d4af37'; g.fillRect(0, h * .075, w, 1.5); g.fillRect(0, h * .21 - 1.5, w, 1.5);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fbeec3'; g.font = (h * .062) + 'px ' + F.sans; g.fillText(month, w / 2, h * .146);
        g.fillStyle = special ? '#8f1d2f' : INK; g.font = (h * .5) + 'px ' + F.display; g.textBaseline = 'alphabetic'; g.fillText(num, w / 2, h * .7);
        g.fillStyle = INK; g.font = (h * .098) + 'px ' + F.italic; g.fillText(day, w / 2, h * .86);
        g.strokeStyle = 'rgba(190,140,50,.55)'; g.lineWidth = 1; g.strokeRect(w * .05, h * .25, w * .9, h * .69);
      });
    }
    function remaining(now) {
      var d = opt.now ? opt.now() : now || new Date(), end = new Date(2027, 0, 1), s = Math.floor((end - d) / 1000); if (s <= 0) return null;
      return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
    }
    function calendarScene(p, t) {
      var inn = seg(p, S.toCal[0], S.toCal[1]), k = seg(p, S.tear[0], S.tear[1]), i;
      var z = 1.12 - .12 * inn; ctx.drawImage(I.silk, W / 2 - W * z / 2, H / 2 - H * z / 2, W * z, H * z);
      shade('70,24,30', .3 * (1 - inn)); 
      var w = Math.round(Math.min(W * .6, SH * .33)), h = Math.round(w * 1.24), x = W / 2 - w / 2, y = Math.round(SH * .485 - h * .5), sw = calm ? 0 : .012 * Math.sin(t * .9);
      garlands(t, -(1 - inn) * H * .4, [[.04, .26, 0], [.14, .09, 0], [.86, .09, 0], [.96, .26, 0]], 90);
      var a1 = 1 - seg(k, .25, .55), a2 = seg(k, .6, .95);
      put(lettering('One last page', 'italic', Math.round(W * .092), '#7d2331', 0), W / 2, y - w * .25, a1);
      put(lettering('A fresh one is yours', 'italic', Math.round(W * .092), '#7d2331', 0), W / 2, y - w * .25, a2);
      ctx.save(); ctx.translate(W / 2, y - 16); ctx.rotate(sw); ctx.translate(-W / 2, -(y - 16));
      var sh = sprite('calshadow' + w, w + 70, h + 70, function (g) { g.shadowColor = 'rgba(90,34,24,.55)'; g.shadowBlur = 24 * D; g.shadowOffsetY = 12 * D; g.fillStyle = '#6b4a14'; rr(g, 31, 31, w + 8, h + 8, 8); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = goldFill(g, 31, h + 39); rr(g, 31, 31, w + 8, h + 8, 8); g.fill(); });
      ctx.drawImage(sh.c, x - 35, y - 35, sh.w, sh.h);
      ctx.fillStyle = '#e4d6b8'; for (i = 3; i > 0; i--) { rr(ctx, x + i * .8, y + i * 1.8, w - i * 1.6, h, 5); ctx.fillStyle = i % 2 ? '#dccba6' : '#f3e8cf'; ctx.fill(); }
      var next = page('JANUARY 2027', '1', 'Friday', w, h, true); ctx.drawImage(next.c, x, y, w, h);
      if (k < 1) peel(page('DECEMBER 2026', '31', 'Thursday', w, h, false), x, y, w, h, k);
      /* binding */
      var bar = sprite('bar' + w, w + 16, 22, function (g, bw) { g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 5 * D; g.shadowOffsetY = 2 * D; g.fillStyle = goldFill(g, 3, 18); rr(g, 3, 3, bw - 6, 14, 6); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = 'rgba(90,55,5,.6)'; for (var q = 0; q < 9; q++) { g.beginPath(); g.arc(bw * (q + 1) / 10, 10, 1.8, 0, TAU); g.fill(); } });
      ctx.drawImage(bar.c, x - 8, y - 8, bar.w, bar.h);
      /* the date gets its circle */
      var r = inout(seg(p, S.ring[0], S.ring[1]));
      if (r > 0) { ctx.strokeStyle = '#d4a12f'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.beginPath(); for (i = 0; i <= 60 * r; i++) { var an = -2.2 + i / 60 * TAU * 1.08, rx = w * (.235 + .012 * i / 60), ry = h * (.222 + .012 * i / 60); ctx.lineTo(x + w / 2 + Math.cos(an) * rx, y + h * .523 + Math.sin(an) * ry); } ctx.stroke(); }
      ctx.restore();
      var c = seg(p, S.tear[1] - .15, S.tear[1] + .2);
      if (c > 0) countdown(y + h + w * .3, w, c);
    }
    function countdown(y, w, a) {
      var r = remaining(), size = Math.round(W * .036);
      if (!r) { put(lettering('2027 is here', 'script', Math.round(W * .13), '#8f1d2f', 0), W / 2, y + 8, a); return; }
      put(lettering('2027 begins in', 'sans', size, '#7d2331', .6), W / 2, y - W * .035, a);
      var L = ['days', 'hours', 'min', 'sec'], step = W * .15, i; ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      for (i = 0; i < 4; i++) {
        var x = W / 2 + (i - 1.5) * step; ctx.fillStyle = 'rgba(255,248,236,.72)'; rr(ctx, x - step * .44, y + W * .002, step * .88, W * .13, 7); ctx.fill(); ctx.fillStyle = '#8f1d2f'; ctx.font = Math.round(W * .083) + 'px ' + F.display; ctx.fillText((r[i] < 10 && i ? '0' : '') + r[i], x, y + W * .075);
        ctx.fillStyle = '#7a3a34'; ctx.font = Math.round(W * .03) + 'px ' + F.sans; ctx.fillText(L[i], x, y + W * .12);
      }
      ctx.globalAlpha = 1; ctx.textAlign = 'left';
    }
    function peel(s, x, y, w, h, k) {
      if (calm) { put(s, x + w / 2, y + h / 2, 1 - k); return; }
      var curl = smooth(seg(k, 0, .62)), off = seg(k, .55, 1), N = 34, i, yy = 0, z = 0, v0 = 1 - curl * 1.05;
      ctx.save(); ctx.translate(x + w / 2, y); 
      if (off > 0) { ctx.translate(-off * off * W * .34, -off * h * .35 - off * off * H * .75); ctx.rotate(-off * .75); }
      if (off < 1) {
        /* soft shadow the lifting page throws on the next one */
        if (off === 0 && curl > 0) { ctx.fillStyle = 'rgba(40,24,10,' + .26 * curl + ')'; ctx.fillRect(-w / 2, h * Math.max(.02, v0), w, h * (1 - Math.max(.02, v0))); }
        var rows = [];
        for (i = 0; i < N; i++) { var v = i / N, ph = Math.min(2.5, Math.max(0, v - v0) * 3.4 * (1 + .4 * off)), dy = Math.cos(ph) * h / N; z += Math.sin(ph) * h / N; rows.push([v, yy, yy + dy, 1 + .55 * z / h, ph]); yy += dy; }
        for (i = 0; i < N; i++) {
          var r = rows[i], hw = w * r[3], top = Math.min(r[1], r[2]), hh = Math.abs(r[2] - r[1]) + .9, back = Math.cos(r[4]) < 0, lift = -(r[3] - 1) * h * .22;
          if (back) { ctx.fillStyle = '#efe3c9'; ctx.fillRect(-hw / 2, top + lift, hw, hh); }
          else ctx.drawImage(s.c, 0, s.c.height * r[0], s.c.width, s.c.height / N, -hw / 2, top + lift, hw, hh);
          var d = Math.sin(r[4]) * .26; ctx.fillStyle = 'rgba(70,42,10,' + d.toFixed(3) + ')'; ctx.fillRect(-hw / 2, top + lift, hw, hh);
        }
      }
      ctx.restore();
    }

    /* ---------- scene five: four wishes, each one a whole world ---------- */
    function world(c, z, dx, t, live, u) {
      var at = cover(c.img, z, dx, 0), i, q, m; if (calm || live < .05) return;
      if (c.img === 'wkites') for (i = 0; i < 9; i++) {
        q = (hash(i * 2) + t * .02 * (1 + hash(i))) % 1.3 - .15; m = W * (.025 + .06 * hash(i * 4)); ctx.save(); ctx.translate(q * W, H * (.08 + .5 * hash(i * 6)) + 9 * Math.sin(t * 1.1 + i)); ctx.rotate(.3 + .25 * Math.sin(t * .9 + i)); ctx.globalAlpha = live;
        ctx.strokeStyle = 'rgba(120,40,50,.55)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, m * .5); ctx.bezierCurveTo(8 * Math.sin(t * 2 + i), m, -8 * Math.sin(t * 2 + i), m * 1.5, 5 * Math.sin(t * 1.4 + i), m * 2.1); ctx.stroke(); ctx.drawImage(I.kite, -m / 2, -m * .55, m, m * 1.09); ctx.restore(); ctx.globalAlpha = 1;
      }
      if (c.img === 'wcolours') {
        var C = ['246,120,170', '250,196,70', '80,190,200', '165,110,215'];
        for (i = 0; i < 12; i++) { q = (t * .07 + hash(i * 3)) % 1; m = at(.2 + .62 * hash(i * 5), .5 - .3 * q); put(glow(C[i % 4]), m[0] + 14 * Math.sin(t * .6 + i), m[1], .42 * live * Math.sin(q * Math.PI), W * (.1 + .24 * q) / 64); }
        for (i = 0; i < 46; i++) { q = (t * (.09 + .1 * hash(i)) + hash(i * 3)) % 1; ctx.fillStyle = rgba(C[i % 4], live * .95 * Math.sin(q * Math.PI)); ctx.beginPath(); ctx.arc(W * (hash(i * 5) + .05 * Math.sin(t + i)), H * (.72 - q * .55), 1.2 + 2.2 * hash(i * 9), 0, TAU); ctx.fill(); }
      }
      if (c.img === 'wrain') {
        light('255,236,180', at(.62, .16)[0], at(.62, .16)[1], W * .6, live * (.2 + .08 * Math.sin(t * .8)));
        ctx.strokeStyle = 'rgba(226,238,246,' + .4 * live + ')'; ctx.lineWidth = 1.1; ctx.beginPath(); for (i = 0; i < 90; i++) { q = ((hash(i * 3) + t * (1.05 + hash(i) * .6)) % 1) * .72; m = hash(i * 7.3) * W * 1.1 - q * W * .12; ctx.moveTo(m, q * H - 17); ctx.lineTo(m - 3, q * H); } ctx.stroke();
        for (i = 0; i < 10; i++) { q = (t * .22 + i / 10) % 1; m = at(i % 2 ? .258 : .36, .685 - .14 * q); put(glow('255,244,230'), m[0] + 7 * Math.sin(t * 1.3 + i + q * 4), m[1], .34 * live * Math.sin(Math.PI * q), W * (.02 + .07 * q) / 64); }
      }
      if (c.img === 'wlamps') {
        [[.07, .735], [.22, .7], [.35, .665], [.06, .84], [.19, .82], [.31, .79], [.42, .82], [.47, .73], [.5, .885], [.66, .795], [.95, .87], [.73, .65], [.12, .62], [.9, .6]].forEach(function (v, n) { m = at(v[0], v[1]); light('255,176,80', m[0], m[1], W * (.09 + .02 * Math.sin(t * 9 + n * 3)), live * (.42 + .2 * Math.sin(t * 7 + n * 2.7) * Math.sin(t * 3.1 + n))); });
        for (i = 0; i < 9; i++) { q = (t * .045 + hash(i * 3)) % 1; lantern(W * (.12 + .76 * hash(i * 5)) + 10 * Math.sin(t * .5 + i), H * (.62 - .62 * q), W * (.035 + .05 * hash(i * 7)), live * Math.min(1, q * 5) * (1 - seg(q, .75, 1)), .06 * Math.sin(t * .7 + i)); }
      }
    }
    function wishText(c, a, y, t) {
      if (a <= .01) return; var x = W / 2; y += SH * c.y;
      ctx.save(); ctx.translate(x, y + W * .1); ctx.scale(1, .5); put(glow(c.glow), 0, 0, c.ga * a, W * .74 / 64); put(glow(c.glow), 0, 0, c.ga * a * .7, W * .74 / 64); ctx.restore();
      var dark = c.ink === 'gold' ? 'rgba(20,8,40,.95)' : ''; written(lettering(c.a, 'script', Math.round(W * .18), c.ink, 0, dark), x, y, a, 1);
      put(lettering(c.b[0], 'serif', Math.round(W * .071), c.body, 0, dark), x, y + W * .145, seg(a, .3, .8)); put(lettering(c.b[1], 'serif', Math.round(W * .071), c.body, 0, dark), x, y + W * .23, seg(a, .5, 1));
    }
    function wishesScene(p, t) {
      var q = seg(p, S.cards[0], S.cards[1]) * 3.6, i = Math.min(3, Math.floor(q)), u = q - i, f = i < 3 ? seg(u, .42, 1) : 0, A = WISHES[i], B = WISHES[i + 1], n, k, R = Math.hypot(W, H);
      var z = 1.16 - .05 * u, zb = 1.22 - .06 * f, first = i === 0 ? seg(p, S.toCards[0] + .35, S.cards[0] + .05) : 1;
      function a() { world(A, z, (u - .3) * -W * .03, t, 1, u); } function b(live) { world(B, zb, W * .012, t, live === undefined ? 1 : live, 0); }
      if (f <= 0) a();
      else if (i === 0) { /* clouds of colour blow across */
        k = smooth(seg(f, .3, .62)); a(); if (k > 0) { ctx.save(); ctx.globalAlpha = 1; if (k < 1) { ctx.beginPath(); ctx.arc(W / 2, H * .55, k * R, 0, TAU); ctx.clip(); } b(k); ctx.restore(); }
        var C = ['240,84,150', '252,184,50', '60,180,196', '150,90,210', '255,130,90'];
        for (n = 0; n < 34; n++) { var d = hash(n * 3.1) * .22, e = seg(f, d, d + .78); if (e <= 0 || e >= 1) continue; var an = hash(n * 7) * TAU, far = (.1 + .62 * hash(n * 5)) * H * out3(e); put(glow(C[n % 5]), W / 2 + Math.cos(an) * far * .72, H * .56 + Math.sin(an) * far, Math.min(1, e * 6) * Math.pow(1 - e, .8) * 1.5, W * (.25 + 1 * out3(e)) / 64); }
      } else if (i === 1) { /* a golden umbrella spins open, then lifts away */
        if (f < .5) a(); else b(seg(f, .5, .8)); k = f < .5 ? out3(seg(f, 0, .46)) : 1; var lift = f < .54 ? 0 : inout(seg(f, .54, 1)), size = (k * R * 1.22) * (1 - .55 * lift);
        ctx.save(); ctx.translate(W / 2 + lift * W * .5, lerp(H * .95, H * .5, k) - lift * H * 1.15); ctx.rotate((1 - k) * -2.2 + lift * 1.6); ctx.shadowColor = 'transparent'; ctx.drawImage(I.umbrella, -size / 2, -size / 2, size, size); ctx.restore();
      } else { /* one flame opens into a courtyard of lamps */
        a(); shade('24,10,40', .55 * seg(f, 0, .5)); k = Math.pow(inout(f), 1.3); var cx = W * .5, cy = H * .72, r = k * R * 1.05; light('255,170,70', cx, cy, r * 1.25 + W * .3 * seg(f, 0, .12), .95 * (1 - seg(f, .8, 1)));
        if (r > 1) { ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip(); b(seg(f, .3, .8)); ctx.restore(); ctx.strokeStyle = rgba('255,226,150', 1 - seg(f, .75, 1)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke(); }
        for (n = 0; n < 40; n++) { var g = hash(n) * TAU + f * 2; star4(cx + Math.cos(g) * r * (1 + .12 * hash(n * 3)), cy + Math.sin(g) * r * (1 + .12 * hash(n * 3)), 3 + 6 * hash(n * 5), (1 - f) * 1.4 * seg(f, .02, .1), f * 5 + n); }
      }
      wishText(A, first * (1 - seg(f, 0, i === 1 ? .1 : .28)), -f * H * .05, t); if (B) wishText(B, seg(f, .68, 1), (1 - seg(f, .68, 1)) * 14, t);
      var on = first * (1 - seg(p, S.sun[0], S.sun[0] + .2)); for (n = 0; n < 4; n++) { var h = clamp(1 - Math.abs(n - i - inout(f))); ctx.fillStyle = 'rgba(8,16,44,' + .35 * on + ')'; rr(ctx, W / 2 + (n - 1.5) * 20 - 5 - 5 * h, SH - 40, 10 + 10 * h, 9, 4.5); ctx.fill(); ctx.fillStyle = 'rgba(255,240,196,' + (.6 + .4 * h) * on + ')'; rr(ctx, W / 2 + (n - 1.5) * 20 - 3 - 5 * h, SH - 38, 6 + 10 * h, 5, 2.5); ctx.fill(); }
    }
    function blurred(name) {
      return cache['b' + name] || (cache['b' + name] = (function () {
        var im = I[name], a = mk(26, 40), g = a.getContext('2d'); g.imageSmoothingQuality = 'high';
        var m = mk(130, 200), q = m.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(im, im.width * .1, 0, im.width * .8, im.height, 0, 0, 130, 200); g.drawImage(m, 0, 0, 26, 40);
        var b = mk(130, 200), e = b.getContext('2d'); e.imageSmoothingEnabled = true; e.imageSmoothingQuality = 'high'; e.drawImage(a, 0, 0, 130, 200); return b;
      })());
    }

    /* ---------- scene six: the first sunrise, and the taxi ---------- */
    function lantern(x, y, w, a, sway) { ctx.save(); ctx.translate(x, y); ctx.rotate(sway); light('255,190,110', 0, w * .3, w * 1.5, a * .5); ctx.globalAlpha = a; ctx.drawImage(I.lantern, -w / 2, -w * .64, w, w * 1.285); ctx.restore(); ctx.globalAlpha = 1; }
    function birds(t, a) {
      if (a <= 0) return; ctx.strokeStyle = 'rgba(52,26,62,' + .75 * a + ')'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      for (var i = 0; i < 7; i++) {
        var x = ((t * .022 + i * .035 + .1) % 1.3 - .15) * W, y = H * (.385 + .02 * Math.abs(i - 3)) + 4 * Math.sin(t + i), f = Math.sin(t * 6 + i * 1.3) * 3, s = 5 + (i % 3);
        ctx.beginPath(); ctx.moveTo(x - s, y - f); ctx.quadraticCurveTo(x - s * .4, y - 2, x, y); ctx.quadraticCurveTo(x + s * .4, y - 2, x + s, y - f); ctx.stroke();
      }
    }
    function sunriseScene(p, t) {
      var k = seg(p, S.sun[0], S.sun[1]), e = inout(k), im = I.marine, h0 = SH, base = Math.max(W / im.width, h0 / im.height), i;
      var z = 1.1 - .08 * e, shift = -Math.min(W * .06, (im.width * base * z - W) / 2), sx = W / 2 + shift + .4 * im.width * base * z, sy = h0 / 2 + .075 * im.height * base * z, edge = k < 1;
      ctx.save();
      if (edge) {
        var R = Math.pow(e, 1.5) * Math.hypot(W, H) * 1.05 + 1;
        light('255,190,90', sx, sy, R * 1.35 + 40 * seg(k, 0, .1), .9); ctx.beginPath(); ctx.arc(sx, sy, R, 0, TAU); ctx.clip();
      }
      var pw = im.width * base * z, ph = im.height * base * z, px = (W - pw) / 2 + shift, py = (h0 - ph) / 2;
      if (py + ph < H) { var more = H - py - ph + 2, src = Math.min(im.height * .16, more / (base * z)); ctx.save(); ctx.translate(0, py + ph - 1); ctx.scale(1, -1); ctx.drawImage(im, 0, im.height - src, im.width, src, px, -more, pw, more); ctx.restore(); }
      ctx.drawImage(im, px, py, pw, ph);
      light('255,236,180', sx, sy, W * .85, .42); light('255,252,230', sx, sy, W * .16, .5);
      for (i = 0; i < 12; i++) light('255,236,170', sx - W * .07 * i * hash(i), sy + H * (.02 + .16 * hash(i * 5)), W * .03, .55 * Math.pow(.5 + .5 * Math.sin(t * 1.7 + i * 1.9), 3));
      birds(t * .8 + 9, .8);
      var la = seg(p, 13.2, 13.6);
      if (la > 0) for (i = 0; i < 5; i++) { var q = calm ? .5 : (t * .02 + i * .21) % 1; lantern(W * ([.16, .62, .8, .4, .93][i]) + 8 * Math.sin(t * .4 + i * 2), SH * (.6 - q * .2), W * (.06 + .035 * hash(i * 3)), la * Math.sin(Math.PI * q), .06 * Math.sin(t * .6 + i)); }
      for (i = extra.length - 1; i >= 0; i--) { var L = extra[i], ag = t - L.t; if (ag > 11) { extra.splice(i, 1); continue; } lantern(L.x + 14 * Math.sin(ag * .7 + L.x), L.y - ag * H * .075, W * L.w * Math.min(1, .3 + ag * 1.5), Math.min(1, ag * 4) * (1 - seg(ag, 8, 11)), .08 * Math.sin(ag)); }
      /* taxi */
      var d = calm ? 1 : out3(seg(p, S.taxi[0], S.taxi[1])), tw = Math.min(W * .66, SH * .36), th = tw * I.taxi.height / I.taxi.width, tx = lerp(-tw * 1.1, W * .5 - tw / 2, d), ty = Math.max(SH * .84, Math.min(SH * .91, SH - 76)) - th, tk = tw / I.taxi.width;
      if (seg(p, S.taxi[0], S.taxi[1]) > 0 || calm) {
        var sh = sprite('tshadow', 200, 24, function (g) { g.scale(1, .12); var r = g.createRadialGradient(100, 100, 10, 100, 100, 100); r.addColorStop(0, 'rgba(20,8,20,.75)'); r.addColorStop(.7, 'rgba(20,8,20,.45)'); r.addColorStop(1, 'rgba(20,8,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 200, 200); });
        ctx.drawImage(sh.c, tx - tw * .02, ty + th * .93, tw * 1.04, th * .13);
        var bob = calm ? 0 : Math.sin(t * 9) * .5; ctx.drawImage(I.taxi, tx, ty + bob, tw, th);
        [[212, 401], [814, 401]].forEach(function (c) { /* the wheels turn with the distance driven */
          var r = 58, cx = tx + c[0] * tk, cy = ty + c[1] * tk; ctx.save(); ctx.translate(cx, cy); ctx.beginPath(); ctx.arc(0, 0, r * tk, 0, TAU); ctx.clip(); ctx.rotate(tx / (77 * tk)); ctx.drawImage(I.taxi, c[0] - r, c[1] - r, r * 2, r * 2, -r * tk, -r * tk, r * 2 * tk, r * 2 * tk); ctx.restore();
        });
        light('255,240,190', tx + tw * .985, ty + th * .7, tw * .12, .7);
      }
      /* closing words */
      var a = seg(p, 13.25, 13.6), b = seg(p, 13.5, 13.85), c = seg(p, 13.65, 14.05);
      var y0 = SH * .115, u = Math.min(W, SH * .5);
      written(lettering('Happy New Year', 'script', Math.round(u * .136), '#3a1444'), W / 2, y0, a, 1);
      put(lettering('everybody', 'script', Math.round(u * .136), '#3a1444'), W / 2, y0 + u * .15, seg(p, 13.4, 13.7));
      put(lettering('The road ahead looks beautiful.', 'italic', Math.round(u * .062), '#3a1444'), W / 2, y0 + u * .3, b);
      put(lettering('Chandan Arora', 'script', Math.round(u * .1), '#3a1444'), W / 2, y0 + u * .43, c);
      plaque(W / 2, y0 + u * .618, u * .5, c);
      ctx.restore();
    }

    /* ---------- one frame ---------- */
    function draw(target, p, o, t) {
      ctx = target; ctx.setTransform(D, 0, 0, D, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      if (X0 > 0) { ctx.drawImage(blurred('hsky'), 0, 0, FW, H); ctx.fillStyle = 'rgba(5,8,30,.6)'; ctx.fillRect(0, 0, FW, H); }
      ctx.save(); ctx.translate(X0, 0); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      if (calm) t = 3;
      if (o < 0 || p < S.paper[1]) openingScene(Math.max(0, p), o, t);
      if (o >= 0 && p > S.paper[0] && p < S.toCal[1]) {
        var a = smooth(seg(p, S.paper[0], S.paper[1])); if (p > S.toCal[0]) calendarScene(p, t);
        ctx.globalAlpha = 1; letterScene(p, t, a);
      } else if (p >= S.toCal[1] && p < S.toCards[1]) {
        calendarScene(p, t); var w = inout(seg(p, S.toCards[0], S.toCards[1]));
        if (w > 0) { /* a kite pulls the next picture across */
          var L = lerp(-.62, 1.3, w) * H, sl = W * .55, kx = lerp(-.1, 1.15, w) * W, ky = H - L - sl * kx / W, m = W * .4;
          ctx.save(); ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(W, H); ctx.lineTo(W, H - L - sl); ctx.quadraticCurveTo(W / 2, H - L - sl * .5 - 26 * Math.sin(p * 20), 0, H - L); ctx.closePath(); ctx.clip(); wishesScene(p, t); ctx.restore();
          var g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(185,133,32,0)'); g.addColorStop(.5, '#fff1bf'); g.addColorStop(1, '#c8932f'); ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, H - L); ctx.quadraticCurveTo(W / 2, H - L - sl * .5 - 26 * Math.sin(p * 20), W, H - L - sl); ctx.stroke();
          ctx.save(); ctx.translate(kx, ky - m * .3); ctx.rotate(.75 + .12 * Math.sin(p * 26)); ctx.strokeStyle = '#b8283a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, m * .5); ctx.bezierCurveTo(m * .25 * Math.sin(p * 30), m * .8, -m * .25 * Math.sin(p * 30), m * 1.1, m * .1, m * 1.5); ctx.stroke(); ctx.drawImage(I.kite, -m / 2, -m * .55, m, m * 1.09); ctx.restore();
        }
      } else if (p >= S.toCards[1]) { if (p < S.sun[1]) wishesScene(p, t); if (p > S.sun[0]) sunriseScene(p, t); }
      ctx.restore();
      if (X0 > 0) { ctx.fillStyle = '#d4af37'; ctx.globalAlpha = .5; ctx.fillRect(X0 - 1, 0, 1, H); ctx.fillRect(X0 + W, 0, 1, H); ctx.globalAlpha = 1; }
    }
    function tap(x, y, p, o, t) {
      x -= X0; if (p > S.sun[1] - .2) { if (extra.length < 14) extra.push({ x: x, y: y, t: t, w: .08 + .05 * Math.random() }); return 'lantern'; }
      if (p < .5 && o > 4) { if (shots.length < 5) shots.push({ x: x, y: y + H - camera(p, o), t: t, h: Math.floor(Math.random() * 5) }); return 'firework'; }
      return null;
    }
    return { resize: resize, safe: safe, draw: draw, tap: tap, stage: function () { return { x: X0, w: W }; } };
  }
  var api = { create: create, S: S, STOPS: STOPS, WISHES: WISHES, LETTER: LETTER, pace: pace, CLIP: CLIP, OPENED: OPENED };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.NewYearScenes = api;
})(typeof window !== 'undefined' ? window : this);
