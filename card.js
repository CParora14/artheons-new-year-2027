/* Artheons New Year card: loading, opening, scrolling, music and buttons. The scenes are painted in scenes.js. */
(function () {
  'use strict';
  /* Set this to the public address once the card has one, so the WhatsApp message carries the link. */
  var PUBLIC_URL = 'https://artheons-new-year-2027.vercel.app/card';
  var SCREEN = .8; /* how much of a screen height one step of the story takes to scroll */

  var N = window.NewYearScenes, S = N.S, $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement, canvas = $('card'), ctx = canvas.getContext('2d', { alpha: false });
  var music = $('music'), calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NAMES = ['quiet', 'left', 'right', 'wall', 'rocket', 'pot', 'mari1', 'mari2', 'leaf', 'bud', 'glass', 'hsky', 'light', 'satin', 'silk', 'kite', 'wkites', 'wcolours', 'umbrella', 'wrain', 'wlamps', 'marine', 'taxi', 'lantern'];
  var START = 8, REST = 2600; /* seconds before the card moves on by itself; milliseconds of quiet after a touch before it goes on */
  var images = {}, scene = null, p = 0, unit = 700, openedAt = null, last = 0, still = 0, lastTarget = 0, vw = 0, vh = 0;

  /* on a phone that allows it, the first tap also hides the address bar */
  var phone = window.matchMedia && matchMedia('(pointer: coarse)').matches, canFill = !!(phone && document.fullscreenEnabled && root.requestFullscreen), view = 0, viewTo = 0;
  var video = $('film'), filmReady = false, wantTime = 0, moving = false, still1 = null;

  history.scrollRestoration = 'manual'; root.classList.add('closed');

  /* a link ending in #Priya greets Priya by name */
  var name = '';
  try { name = decodeURIComponent(location.hash.slice(1)).replace(/[-_+]/g, ' ').replace(/[^\p{L}\p{M} .']/gu, '').trim().slice(0, 24); } catch (e) { name = ''; }

  N.LETTER.forEach(function (l) { var e = document.createElement('p'); e.textContent = l; $('letter').appendChild(e); });
  N.WISHES.forEach(function (w) { var e = document.createElement('p'); e.textContent = w.a + '. ' + w.b.join(' '); $('wishes').appendChild(e); });

  /* ---------- loading ---------- */
  var total = NAMES.length + 8, done = 0;
  function step() { done++; $('wait').querySelector('i').style.transform = 'scaleX(' + Math.max(.04, done / total) + ')'; }
  function picture(key, src) {
    return new Promise(function (ok) {
      var im = new Image(), tries = 0;
      im.onload = function () { images[key] = im; step(); if (im.decode) im.decode().then(ok, ok); else ok(); };
      im.onerror = function () { if (tries++ < 2) setTimeout(function () { im.src = src + '?again=' + tries; }, 700 * tries); else ok(key); };
      im.src = src;
    });
  }
  var jobs = NAMES.map(function (n) { return picture(n, 'img/' + n + '.webp'); }).concat([picture('mark', 'img/mark.png'), picture('word', 'img/word.png')]);
  ['NYScript', 'NYBodoni', 'NYSerif', 'NYSerifI', 'NYPop'].forEach(function (f) { jobs.push(document.fonts ? document.fonts.load('30px ' + f).then(step, step) : Promise.resolve()); });
  jobs.push(film());
  Promise.all(jobs).then(function (r) {
    if (r.some(function (x) { return typeof x === 'string'; })) { $('wait').querySelector('p').textContent = 'The pictures did not load. Please open the card again.'; return; }
    scene = N.create({ clip: filmAt, images: images, name: name, calm: calm, makeCanvas: function (w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; } });
    size(true); window.scrollTo(0, 0); if (canFill) scene.safe(vh);
    /* paint each scene once behind the loading screen, so nothing stutters later */
    var warm = [[0, 6.3], [0, 4.4], [0, 3.4], [1.2, 9], [3.6, 12], [5, 20], [7.9, 20], [9.1, 20], [10.1, 20], [11.1, 20], [12.1, 20], [14.1, 20], [0, -1]], n = 0;
    (function next() { if (n < warm.length) { if (n === warm.length - 1) scene.safe(view); scene.draw(ctx, warm[n][0], warm[n][1], 5); n++; setTimeout(next, 0); } else { requestAnimationFrame(frame); setTimeout(function () { $('wait').classList.add('gone'); }, 150); } })();
  });

  /* ---------- the opening film: it plays while the card moves by itself, and follows the finger otherwise ---------- */
  function film() { /* never holds the card back for more than a few seconds; a painted scene stands in for it */
    return new Promise(function (ok) {
      var said = false; function done1() { if (!said) { said = true; step(); ok(); } }
      video.addEventListener('loadeddata', function () { filmReady = true; done1(); }); video.addEventListener('error', done1); setTimeout(done1, 9000);
      if (video.readyState >= 2) { filmReady = true; done1(); } else video.load();
    });
  }
  function filmAt(sec) { wantTime = Math.min(sec, (video.duration || 8) - .06); 
    if (filmReady && video.readyState >= 2 && !video.seeking) { /* keep the last good picture, so nothing flickers while the film catches up with a finger */
      if (!still1) { still1 = document.createElement('canvas'); still1.width = 720; still1.height = 1280; }
      try { still1.getContext('2d').drawImage(video, 0, 0, 720, 1280); } catch (e) { /* not decoded yet */ }
    }
    return still1;
  }
  function driveFilm() {
    if (!filmReady) return; var on = p > S.clip[0] - .12 && p < S.clip[1], gap = wantTime - video.currentTime;
    if (on && moving && p > S.clip[0]) { if (Math.abs(gap) > .35 && !video.seeking) video.currentTime = wantTime; else { var v = Math.max(.7, Math.min(1.35, 1 + gap)); if (Math.abs(video.playbackRate - v) > .04) video.playbackRate = v; } if (video.paused) { var q = video.play(); if (q && q.catch) q.catch(function () {}); } }
    else { if (!video.paused) video.pause(); if (on && !video.seeking && Math.abs(gap) > .03) video.currentTime = wantTime; }
  }

  /* ---------- size ---------- */
  function size(force) {
    var w = root.clientWidth || innerWidth, h; canvas.style.height = '';
    h = Math.max(canvas.clientHeight || 0, innerHeight);
    if (canFill && w < h && Math.abs(screen.width - w) < 4 && screen.height > h) { h = screen.height; canvas.style.height = h + 'px'; } /* painted for the whole screen from the start, so filling it later costs nothing */
    /* phone address bars come and go: only a real change repaints everything */
    if (!force && w === vw && Math.abs(h - vh) < 130) return;
    var keep = unit ? scrollY / unit : 0; vw = w; vh = h;
    var d = Math.min(window.devicePixelRatio || 1, 2); d = Math.min(d, Math.sqrt(3600000 / (w * h)));
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d);
    view = viewTo = Math.min(h, innerHeight); scene.resize(w, h, view, d); pace1();
    root.style.setProperty('--sx', scene.stage().x + 'px');
    if (openedAt !== null) window.scrollTo(0, keep * unit);
  }
  function pace1() { unit = innerHeight * SCREEN; $('track').style.height = Math.round(S.end * unit + vh) + 'px'; }
  addEventListener('resize', function () { if (scene) { size(false); if (document.fullscreenElement) fit(); } });

  /* ---------- the whole screen: asked for by the first tap; where a phone says no, the card simply goes on as it is ---------- */
  function fill() {
    if (!canFill || document.fullscreenElement) return;
    try { var q = root.requestFullscreen({ navigationUI: 'hide' }); if (q && q.catch) q.catch(function () {}); } catch (e) { /* not allowed here */ }
  }
  function fit() { viewTo = Math.min(vh, innerHeight); if (openedAt !== null && !root.classList.contains('closed')) { view = viewTo; scene.safe(view); } else pace1(); }
  document.addEventListener('fullscreenchange', function () { if (scene) fit(); });
  function ease(o, dt) { /* the cover slides down to its new place while the count runs */
    if (view === viewTo) return; view += (viewTo - view) * (1 - Math.exp(-dt * 10)); if (Math.abs(viewTo - view) < .5 || o > 1.1) view = viewTo; scene.safe(view);
  }

  /* ---------- moving by itself: on until someone touches, and on again a moment after they stop ---------- */
  var auto = true, held = false, touched = -1e9, place = 0, lastY = 0;
  function user() { touched = performance.now(); }
  ['wheel', 'touchmove', 'keydown'].forEach(function (k) { addEventListener(k, user, { passive: true }); });
  addEventListener('touchstart', function () { held = true; user(); }, { passive: true });
  ['touchend', 'touchcancel'].forEach(function (k) { addEventListener(k, function (e) { held = e.touches && e.touches.length > 0; user(); }, { passive: true }); });
  addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') user(); });
  function advance(o, dt) {
    var ms = performance.now(), free = auto && !calm && o > START && !held && ms - touched > REST && $('list').hidden && p < S.end;
    if (!free) { if (Math.abs(scrollY - lastY) > 1.5 && o > 0 && !moving) user(); lastY = scrollY; moving = false; return; } /* a flick that is still rolling counts as a touch */
    if (!moving) { moving = true; place = Math.min(S.end, scrollY / unit); }
    place = Math.min(S.end, place + N.pace(place) * dt); window.scrollTo(0, place * unit); lastY = scrollY;
  }

  /* ---------- every frame ---------- */
  function clockNow() { return performance.now() / 1000; }
  function frame() {
    requestAnimationFrame(frame); if (document.hidden) { last = clockNow(); return; }
    var now = clockNow(), dt = Math.min(.05, now - last); last = now;
    var o = openedAt === null ? -1 : now - openedAt; advance(o, dt); ease(o, dt);
    var target = moving ? place : Math.min(S.end, Math.max(0, scrollY / unit)); if (o < N.OPENED && !calm) target = 0;
    p += (target - p) * (calm ? 1 : 1 - Math.exp(-dt * (moving ? 14 : 9))); if (Math.abs(target - p) < .0005) p = target;
    if (Math.abs(target - lastTarget) > .002) { still = now; lastTarget = target; }
    scene.draw(ctx, p, o, now); driveFilm(); buttons(o, now); mix(now);
  }
  var shown = {}, tipped = false, WORDS = 'Swipe up';
  function show(id, on) { if (shown[id] !== on) { shown[id] = on; $(id).classList.toggle('on', on); } }
  function buttons(o, now) {
    var ready = o > (calm ? 1 : N.OPENED);
    if (ready && root.classList.contains('closed')) { root.classList.remove('closed'); still = now; }
    var atEnd = p > S.end - .25;
    show('sound', o > .5 && !atEnd); show('menu', ready && !atEnd); show('end', atEnd);
    show('pause', ready && !atEnd && !calm);
    show('hint', calm ? ready && !atEnd && $('list').hidden && now - still > 2.5 : ready && !atEnd && $('list').hidden && (!auto && now - still > 2.5 || !tipped && moving && p > .9 && p < 2.2));
    if (p > 2.2 && !tipped) tipped = true; $('hint').lastElementChild.textContent = auto && !calm ? 'Touch to pause, swipe to move' : WORDS;
  }

  /* ---------- opening ---------- */
  $('open').onclick = function () {
    if (!scene || openedAt !== null) return;
    openedAt = clockNow(); p = 0; place = 0; moving = false; held = false; touched = -1e9; atRest = 0; window.scrollTo(0, 0); lastY = 0; if (filmReady) { var q = video.play(); if (q && q.then) q.then(function () { if (p < S.clip[0]) video.pause(); }, function () {}); } $('open').hidden = true; play(true); fill();
  };
  $('again').onclick = function () {
    window.scrollTo(0, 0); p = 0; place = 0; moving = false; setAuto(true); openedAt = null; root.classList.add('closed'); $('open').hidden = false; $('open').focus({ preventScroll: true });
    stopMusic();
  };

  function setAuto(on) { auto = on; $('pause').setAttribute('aria-pressed', String(!on)); $('pause').setAttribute('aria-label', on ? 'Stop the card moving by itself' : 'Let the card move by itself'); }
  $('pause').onclick = function () { setAuto(!auto); touched = -1e9; };

  /* ---------- music: audio/music.mp3 is one unbroken loop (25.6 s, plus one spare second so the join can't be heard) ---------- */
  var wanted = false, AC = window.AudioContext || window.webkitAudioContext, ac = null, gain = null, buffer = null, source = null, level = 1;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older phones */ }
  if (AC && window.fetch) fetch(music.getAttribute('src')).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (data) {
    var c = new AC(); return new Promise(function (ok, no) { c.decodeAudioData(data, ok, no); }).then(function (b) { ac = c; buffer = b; gain = c.createGain(); gain.connect(c.destination); });
  }).catch(function () { /* the plain player below does the job */ });
  function play(fresh) {
    wanted = true;
    if (buffer) {
      ac.resume(); if (fresh || !source) {
        if (source) { source.onended = null; source.stop(); }
        var mine = source = ac.createBufferSource(); mine.buffer = buffer; mine.loop = true; mine.loopStart = .5; mine.loopEnd = 26.1; mine.connect(gain); mine.start(); mine.onended = function () { if (source === mine) { source = null; wanted = false; label(); } };
      }
    } else { if (fresh) try { music.currentTime = 0; } catch (e) { /* not loaded yet */ } var q = music.play(); if (q && q.catch) q.catch(function () { wanted = false; label(); }); }
    label();
  }
  music.onended = function () { wanted = false; label(); };
  function quiet() { if (ac) ac.suspend(); music.pause(); }
  function stopMusic() { wanted = false; if (source) { source.onended = null; source.stop(); source = null; } quiet(); label(); }
  function label() { $('sound').setAttribute('aria-pressed', String(wanted)); }
  /* full for the fireworks and the sunrise, softer under the letter; once the last scene has rested it fades away */
  var atRest = 0;
  function mix(now) {
    if (p < S.end - .03) atRest = 0; else if (!atRest) atRest = now;
    var ease = Math.min(1, Math.max(0, (p - 2.7) / .8)) * Math.min(1, Math.max(0, (S.sun[1] + .3 - p) / .8)), v = (1 - .55 * ease) * (atRest ? Math.max(0, 1 - Math.max(0, now - atRest - 7) / 4) : 1);
    if (atRest && v === 0 && wanted) { stopMusic(); return; }
    if (Math.abs(v - level) < .01) return; level = v; if (gain) gain.gain.setTargetAtTime(v, ac.currentTime, .12); try { music.volume = v; } catch (e) { /* some phones fix the volume */ }
  }
  $('sound').onclick = function () { if (wanted) stopMusic(); else play(true); };
  document.addEventListener('visibilitychange', function () { if (document.hidden) quiet(); else if (wanted) play(false); });

  /* ---------- the list of scenes ---------- */
  N.STOPS.forEach(function (s) {
    var li = document.createElement('li'), b = document.createElement('button'); b.textContent = s[0];
    b.onclick = function () { list(false); moving = false; window.scrollTo(0, s[1] * unit); lastY = s[1] * unit; touched = performance.now() - REST + 900; }; li.appendChild(b); $('list').appendChild(li);
  });
  function list(on) {
    $('list').hidden = !on; $('menu').setAttribute('aria-expanded', String(on));
    if (on) { var at = 0; N.STOPS.forEach(function (s, i) { if (p >= s[1] - .3) at = i; }); [].forEach.call($('list').querySelectorAll('button'), function (b, i) { b.setAttribute('aria-current', String(i === at)); }); }
  }
  $('menu').onclick = function (e) { e.stopPropagation(); list($('list').hidden); };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') list(false); });

  /* ---------- touching the sky, and swiping the wish cards sideways ---------- */
  document.addEventListener('click', function (e) {
    if (!$('list').hidden && !$('list').contains(e.target)) { list(false); return; }
    if (!scene || openedAt === null || calm || !e.target.closest || e.target.closest('button,a')) return;
    scene.tap(e.clientX, e.clientY, p, clockNow() - openedAt, clockNow());
  });
  var sx = 0, sy = 0;
  addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (openedAt === null || Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.6 || p < S.cards[0] - .1 || p > S.cards[1] + .1) return;
    var i = Math.round(p - S.cards[0] - .2) + (dx < 0 ? 1 : -1); if (i >= 0 && i < 4) window.scrollTo({ top: (S.cards[0] + .2 + i) * unit, behavior: calm ? 'auto' : 'smooth' });
  }, { passive: true });

  var wish = 'Happy New Year 2027! A little card for you. Tap to light the rocket.' + (PUBLIC_URL ? ' ' + PUBLIC_URL : ''), logoPicture = null;
  $('share').href = 'https://wa.me/?text=' + encodeURIComponent(wish);
  /* on a phone the logo picture itself goes along, with the wish and the link as its caption */
  if (phone && navigator.canShare && window.File && window.fetch) {
    fetch('preview-taxi.jpg').then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { if (b) { var f = new File([b], 'artheons-new-year-2027.jpg', { type: 'image/jpeg' }); if (navigator.canShare({ files: [f] })) logoPicture = f; } }).catch(function () {});
    $('share').addEventListener('click', function (e) {
      if (!logoPicture) return; e.preventDefault(); var go = this.href;
      navigator.share({ files: [logoPicture], text: wish }).catch(function (err) { if (!err || err.name !== 'AbortError') location.href = go; });
    });
  }
  if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) WORDS = 'Scroll down';
})();
