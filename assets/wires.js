/* Navexia v5 hero: animates the photoreal wires artwork from the dark studio mockup.
   Three pixel-aligned masked layers of the same image (nest, gate, ribbons) over a clean plate.
   Deterministic: every frame is a pure function of t (seconds) via window.renderAt(t).
   ?t=<seconds> freezes a frame. prefers-reduced-motion renders the finished state. */
(function () {
  'use strict';
  var stage = document.getElementById('stage');
  if (!stage) return;
  function bezier(x1, y1, x2, y2) {
    function a(p1, p2) { return 1 - 3 * p2 + 3 * p1; }
    function b(p1, p2) { return 3 * p2 - 6 * p1; }
    function c(p1) { return 3 * p1; }
    function calc(t, p1, p2) { return ((a(p1, p2) * t + b(p1, p2)) * t + c(p1)) * t; }
    function slope(t, p1, p2) { return 3 * a(p1, p2) * t * t + 2 * b(p1, p2) * t + c(p1); }
    return function (x) {
      if (x <= 0) return 0; if (x >= 1) return 1;
      var t = x;
      for (var i = 0; i < 8; i++) { var s = slope(t, x1, x2); if (Math.abs(s) < 1e-6) break; t -= (calc(t, x1, x2) - x) / s; }
      return calc(Math.min(1, Math.max(0, t)), y1, y2);
    };
  }
  var EASE = { enter: bezier(0.16, 1, 0.3, 1), move: bezier(0.76, 0, 0.24, 1), reveal: bezier(0.45, 0.05, 0.2, 1) };
  function seg(t, s, d) { return Math.min(1, Math.max(0, (t - s) / d)); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function $(sel) { return stage.querySelector(sel); }

  // geometry in % of the 1220x680 crop
  var GATE_L = 64.1, GATE_R = 71.0;                       // gate column (with its cast shadow)
  var BANDS = [[40.3, 50.9], [50.9, 60.6], [60.6, 75.6]]; // ribbon rows incl. shadow
  var A = $('.lyr-a'), B = $('.lyr-b'), G = $('.glint'), GB = $('.gleam-band');
  var C = [$('.lyr-c1'), $('.lyr-c2'), $('.lyr-c3')];
  var F = [$('.front-1'), $('.front-2'), $('.front-3')];
  var C_START = [1.05, 1.15, 1.25], C_DUR = 0.95;
  var END = 2.95;

  function renderAt(t) {
    t = Math.max(0, t);
    // A — cable nest & steel tiles: soft-edged left-to-right sweep, scale settle, lighting rise
    var ea = EASE.reveal(seg(t, 0.0, 0.9));
    var soft = 12, edge = lerp(-14, GATE_L + soft + 2, ea);
    var m = 'linear-gradient(90deg,#000 ' + (edge - soft).toFixed(2) + '%,transparent ' + edge.toFixed(2) + '%)';
    A.style.webkitMaskImage = m; A.style.maskImage = m;
    A.style.transform = 'scale(' + lerp(1.03, 1, EASE.enter(seg(t, 0, 1.1))).toFixed(4) + ')';
    A.style.filter = 'brightness(' + lerp(0.4, 1, EASE.enter(seg(t, 0.05, 1.0))).toFixed(3) + ')';
    // B — teal gate opens vertically from its centre
    var eb = EASE.enter(seg(t, 0.65, 0.55)), half = 50 * (1 - eb);
    B.style.clipPath = 'inset(' + half.toFixed(2) + '% ' + (100 - GATE_R).toFixed(2) + '% ' + half.toFixed(2) + '% ' + GATE_L + '%)';
    var gl = seg(t, 1.02, 0.42);
    G.style.opacity = (gl > 0 && gl < 1 ? Math.sin(gl * Math.PI) * 0.85 : 0).toFixed(3);
    // C — three ribbons extrude from the gate face to the right edge, staggered, with a leading sheen
    for (var i = 0; i < 3; i++) {
      var ec = EASE.enter(seg(t, C_START[i], C_DUR));
      var right = (100 - GATE_R) * (1 - ec);
      C[i].style.clipPath = 'inset(' + BANDS[i][0] + '% ' + right.toFixed(2) + '% ' + (100 - BANDS[i][1]).toFixed(2) + '% ' + GATE_R + '%)';
      var front = 100 - right;
      F[i].style.left = (front - 4).toFixed(2) + '%';
      F[i].style.opacity = (ec > 0 && ec < 0.985 ? 1 - ec * 0.6 : 0).toFixed(3);
    }
    // finish — one machined diagonal gleam across the ribbons
    var eg = EASE.move(seg(t, 2.2, 0.7));
    GB.style.transform = 'translateX(' + lerp(-200, 1250, eg).toFixed(1) + '%) skewX(-24deg)';
    GB.style.opacity = (eg > 0 && eg < 1) ? 1 : 0;
    window.__wiresT = t;
  }
  window.renderAt = renderAt;

  var replayBtn = document.getElementById('replay');
  var params = new URLSearchParams(location.search);
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var t0 = null, raf = 0;
  function tick(now) {
    if (t0 === null) t0 = now;
    var cur = (now - t0) / 1000;
    renderAt(cur);
    if (cur < END) raf = requestAnimationFrame(tick);
    else { renderAt(END); replayBtn.hidden = false; }
  }
  function play() { cancelAnimationFrame(raf); t0 = null; renderAt(0); replayBtn.hidden = true; raf = requestAnimationFrame(tick); }
  function ready() {
    var imgs = Array.prototype.slice.call(stage.querySelectorAll('img'));
    return Promise.all(imgs.map(function (im) {
      if (im.complete && im.naturalWidth) return Promise.resolve();
      return (im.decode ? im.decode() : new Promise(function (r) { im.onload = r; })).catch(function () {});
    }));
  }

  if (params.has('t')) {
    var ft = parseFloat(params.get('t')) || 0;
    renderAt(ft); replayBtn.hidden = ft < END;
  } else if (reduce) {
    renderAt(END); replayBtn.hidden = false;
  } else {
    renderAt(0);
    ready().then(play);
  }
  replayBtn.addEventListener('click', function () { if (reduce) { renderAt(END); return; } play(); });
})();
