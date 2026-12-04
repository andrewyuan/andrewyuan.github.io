/* ============================================================
   Andrew Yuan — homepage
   3D particle canvas that answers the pointer (gravity, click ripples),
   an orbit of six threads to turn,
   typed tagline, nav reveal, scroll reveal, card tilt.
   ============================================================ */

(function () {
  'use strict';

  // ===== 3D PARTICLE CANVAS =================================
  var canvas = document.getElementById('particle-canvas');
  var ctx = canvas.getContext('2d');
  var W, H, DPR = 1;
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Quiet zones: text blocks marked data-quiet get a soft dark pool behind them, and particles
  // thin out there, so copy stays readable over the field. Measured every frame (a handful of rects).
  var quietEls = Array.prototype.slice.call(document.querySelectorAll('[data-quiet]'));
  var zones = [];
  function measureZones() {
    zones.length = 0;
    for (var qi = 0; qi < quietEls.length; qi++) {
      var r = quietEls[qi].getBoundingClientRect();
      if (r.bottom < -80 || r.top > H + 80 || r.width === 0) continue;
      zones.push({ cx: r.left + r.width / 2, cy: r.top + r.height / 2, rx: r.width / 2 + 64, ry: r.height / 2 + 52 });
    }
  }

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    // Sharp on high-density screens; capped so phones don't pay for 3x fill.
    DPR = Math.min(window.devicePixelRatio || 1, W < 760 ? 1.5 : 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  // Pointer: gentle parallax on the whole field, plus a slow vortex around the cursor (mouse only).
  var ptrX = 0, ptrY = 0, ptrSX = 0, ptrSY = 0;
  var mx = -9999, my = -9999, mouseIn = false, lastMove = 0, gravity = 0;
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    ptrX = e.clientX / W * 2 - 1;
    ptrY = e.clientY / H * 2 - 1;
    mx = e.clientX;
    my = e.clientY;
    mouseIn = true;
    lastMove = time;
  }, { passive: true });
  document.addEventListener('mouseout', function (e) { if (!e.relatedTarget) mouseIn = false; });
  window.addEventListener('blur', function () { mouseIn = false; });

  var N = 250;
  var FOCAL = 600;
  var GALAXY_COLOR_RADIUS = 360;

  function nebulaTarget() {
    var theta = Math.random() * 2 * Math.PI;
    var phi   = Math.acos(2 * Math.random() - 1);
    var r     = Math.pow(Math.random(), 0.5) * 350;
    return [
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi)
    ];
  }

  function sphereTarget(i) {
    var golden = Math.PI * (3 - Math.sqrt(5));
    var y      = 1 - (i / (N - 1)) * 2;
    var r      = Math.sqrt(1 - y * y) * 180;
    var theta  = golden * i;
    return [r * Math.cos(theta), y * 180, r * Math.sin(theta)];
  }

  function galaxyTarget(i) {
    if (i < N * 0.15) {
      // Central bulge — very flat tight core
      var r     = Math.random() * 90;  // 3× wider
      var theta = Math.random() * 2 * Math.PI;
      return [
        r * Math.cos(theta) + (Math.random() - 0.5) * 24,
        (Math.random() - 0.5) * 8,
        r * Math.sin(theta) + (Math.random() - 0.5) * 24
      ];
    }
    var t      = (i - N * 0.15) / (N * 0.85);
    var arm    = i % 2;
    // Tighter logarithmic spiral: k=0.35 gives classic Milky Way look
    var spiralAngle = t * 5 * Math.PI + arm * Math.PI;
    var radius = (35 + Math.exp(0.35 * t * 4) * 20) * 3; // 3× wider: ~165..~350px
    radius = Math.min(radius, GALAXY_COLOR_RADIUS);
    var scatter = (10 + t * 18) * 3; // 3× scatter
    return [
      radius * Math.cos(spiralAngle) + (Math.random() - 0.5) * scatter,
      (Math.random() - 0.5) * Math.max(3, radius * 0.02), // keep disk flat
      radius * Math.sin(spiralAngle) + (Math.random() - 0.5) * scatter
    ];
  }

  function radialGalaxyColor(n) {
    var stops = [
      [0.00, 255, 50,  20],
      [0.08, 255, 100, 25],
      [0.16, 255, 165, 35],
      [0.24, 255, 220, 50],
      [0.34, 210, 245, 70],
      [0.44, 130, 255, 95],
      [0.54, 65,  255, 130],
      [0.61, 45,  235, 155],
      [0.66, 80,  225, 205],
      [0.70, 155, 200, 255]
    ];
    if (n >= 0.70) return { r: 155, g: 200, b: 255 };
    for (var si = 0; si < stops.length - 1; si++) {
      var a = stops[si], b = stops[si + 1];
      if (n <= b[0]) {
        var f = (n - a[0]) / (b[0] - a[0]);
        return {
          r: Math.round(a[1] + (b[1] - a[1]) * f),
          g: Math.round(a[2] + (b[2] - a[2]) * f),
          b: Math.round(a[3] + (b[3] - a[3]) * f)
        };
      }
    }
    return { r: 155, g: 200, b: 255 };
  }

  var particles = [];
  for (var k = 0; k < N; k++) {
    var t0 = nebulaTarget();
    var t1 = sphereTarget(k);
    var t2 = galaxyTarget(k);
    // Radial galaxy color: smooth core-to-rim transition, with outer 30%=opening-state icy blue
    var gxz = Math.sqrt(t2[0] * t2[0] + t2[2] * t2[2]);
    var gn  = Math.min(1, gxz / GALAXY_COLOR_RADIUS);  // 0=center, 1=outer rim
    var galaxyColor = radialGalaxyColor(gn);
    particles.push({
      x: t0[0], y: t0[1], z: t0[2],
      vx: 0, vy: 0, vz: 0,
      px: 0, py: 0,
      targets: [t0, t1, t2],
      layer:  Math.random(),
      baseR:  0.8 + Math.random() * 1.2,
      phase:  Math.random() * Math.PI * 2,
      // per-particle organic drift
      driftFx: 0.018 + Math.random() * 0.016,
      driftFy: 0.016 + Math.random() * 0.016,
      driftFz: 0.014 + Math.random() * 0.016,
      driftAx: 20 + Math.random() * 25,
      driftAy: 20 + Math.random() * 25,
      driftAz: 15 + Math.random() * 20,
      driftPx: Math.random() * Math.PI * 2,
      driftPy: Math.random() * Math.PI * 2,
      driftPz: Math.random() * Math.PI * 2,
      ox: 0, oy: 0, ovx: 0, ovy: 0,   // screen-space push from the pointer and ripples
      glow: 0,
      galaxyR: galaxyColor.r, galaxyG: galaxyColor.g, galaxyB: galaxyColor.b
    });
  }

  function rotX(x, y, z, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return [x, y * c - z * s, y * s + z * c];
  }
  function rotY(x, y, z, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return [x * c + z * s, y, -x * s + z * c];
  }
  function rotZ(x, y, z, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return [x * c - y * s, x * s + y * c, z];
  }
  function easeInOut(t) {
    return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
  }
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function smoothstep(edge0, edge1, x) {
    var t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }
  function deg(rad) {
    return rad * 180 / Math.PI;
  }
  function continueAngle(from, to, dir) {
    var full = Math.PI * 2;
    if (dir >= 0) {
      while (to < from) to += full;
    } else {
      while (to > from) to -= full;
    }
    return to;
  }

  var shockwaves   = [];
  var novaBursts   = [];
  var screenFlash  = 0;
  var lastThird    = -1;
  var time         = 0;
  var scrollProg   = 0;
  var galaxyRot    = 0;

  function spawnShockwave(isGalaxy) {
    if (isGalaxy) {
      // Supporting pulse rings
      var cols = [[255,196,74],[255,80,200],[74,255,200],[255,255,255]];
      for (var ci = 0; ci < cols.length; ci++) {
        shockwaves.push({ radius: ci * 18, speed: 7 + ci * 0.8,
          maxRadius: Math.max(W, H) * (0.55 + ci * 0.12),
          r: cols[ci][0], g: cols[ci][1], b: cols[ci][2] });
      }

      // Cinematic supernova burst: core flash + jets + ejecta sparks
      var burst = {
        age: 0,
        duration: 92,
        sparks: [],
        jets: []
      };

      var sparkPalette = [
        [255, 220, 160], [255, 170, 90], [255, 120, 80],
        [255, 95, 210], [120, 240, 255], [255, 255, 255]
      ];
      for (var si = 0; si < 64; si++) {
        var sa = Math.random() * Math.PI * 2;
        var sv = 2.8 + Math.random() * 5.6;
        var c = sparkPalette[(Math.random() * sparkPalette.length) | 0];
        burst.sparks.push({
          x: 0, y: 0,
          vx: Math.cos(sa) * sv,
          vy: Math.sin(sa) * sv,
          drag: 0.985 + Math.random() * 0.01,
          size: 0.8 + Math.random() * 1.8,
          life: 36 + Math.random() * 50,
          age: Math.random() * 8,
          r: c[0], g: c[1], b: c[2]
        });
      }
      for (var ji = 0; ji < 24; ji++) {
        burst.jets.push({
          a: (ji / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.18,
          len: 0.65 + Math.random() * 0.75,
          wobble: 0.03 + Math.random() * 0.08,
          hue: (Math.random() < 0.75) ? 0 : 1 // warm/cyan split
        });
      }
      novaBursts.push(burst);

      screenFlash = 0.68;
    } else {
      shockwaves.push({ radius: 0, speed: 8, maxRadius: Math.max(W, H) * 0.7,
        r: 74, g: 158, b: 255 });
      screenFlash = 0.3;
    }
  }

  // ===== HOW I THINK: AN ORBIT YOU CAN TURN ==================
  // The six threads spiral out of the sun while the galaxy forms (that part follows the scroll).
  // Then they sit on a ring the visitor turns: drag or swipe with a flick, click a card,
  // the 01-06 buttons, or the arrow keys. Same JS->CSS contract as the original page: JS sets
  // --card-* custom properties and state classes, and style.css builds the transform.
  var focusSection = document.getElementById('focus');
  var focusConstellation = document.getElementById('focus-constellation');
  var focusLines = focusConstellation ? focusConstellation.querySelector('.focus-lines') : null;
  var focusCards = focusConstellation ? Array.prototype.slice.call(focusConstellation.querySelectorAll('[data-focus-card]')) : [];
  var focusPaths = focusCards.map(function (_, i) {
    return focusConstellation.querySelector('[data-focus-path="' + i + '"]');
  });
  var orbitControls = document.getElementById('orbit-controls');
  var orbitDots = Array.prototype.slice.call(document.querySelectorAll('[data-orbit-go]'));
  var orbitStatus = document.getElementById('orbit-status');
  var NC = focusCards.length;
  var STEP = Math.PI * 2 / Math.max(1, NC);
  var orbitRot = 0;          // continuous: the card at the front is round(orbitRot) mod NC
  var orbitTarget = 0;
  var orbitDrag = null;
  var orbitTouched = false;  // the visitor has turned it at least once
  var orbitNudged = false;
  var orbitFront = -1;
  var orbitAnnounced = 0;
  var orbitSpacing = 300;    // px of drag that moves the ring by one card
  var kick = function () {}; // reduced motion: asks for one redraw (set further down)

  function wrap(n, m) { return ((n % m) + m) % m; }
  function orbitGo(idx) {
    var cur = Math.round(orbitTarget);
    orbitTarget = cur + wrap(idx - cur + NC / 2, NC) - NC / 2;   // shortest way round
    orbitTouched = true;
    kick();
  }
  function orbitStep(dir) {
    orbitTarget = Math.round(orbitTarget) + dir;
    orbitTouched = true;
    kick();
  }

  function focusFormationProgress() {
    if (!focusSection) return 0;
    var start = Math.max(window.innerHeight, focusSection.offsetTop - window.innerHeight * 0.05);
    var end = focusSection.offsetTop + focusSection.offsetHeight - window.innerHeight * 1.05;
    return clamp((window.scrollY - start) / Math.max(1, end - start), 0, 1);
  }

  function updateFocusConstellation() {
    if (!focusConstellation || !NC) return;
    var p = focusFormationProgress();
    var rect = focusConstellation.getBoundingClientRect();
    var cw = rect.width;
    var ch = rect.height;
    var narrow = cw < 760;
    var cx = cw / 2;
    var cy = ch / 2;
    var Rx = narrow ? cw * 0.62 : Math.min(500, cw * 0.34);
    var Ry = narrow ? Math.min(64, ch * 0.08) : Math.min(105, ch * 0.11);
    orbitSpacing = Math.max(120, Rx * 0.87);
    if (focusLines) focusLines.setAttribute('viewBox', '0 0 ' + cw + ' ' + ch);
    focusConstellation.style.setProperty('--focus-sun-opacity', (0.22 + smoothstep(0, 0.15, p) * 0.55).toFixed(3));

    var formed = REDUCED ? (p > 0.01 ? 1 : 0) : smoothstep(0.02, 0.62, p);
    if (orbitControls) {
      var co = REDUCED ? formed : smoothstep(0.42, 0.62, p);
      orbitControls.style.setProperty('--controls-opacity', co.toFixed(3));
      orbitControls.classList.toggle('is-hidden', co < 0.05);
    }
    // Once formed, a small turn and back, so it is clear the ring moves.
    if (!orbitNudged && formed > 0.98) {
      orbitNudged = true;
      if (!orbitTouched && !REDUCED) {
        orbitTarget = 0.24;
        setTimeout(function () { if (!orbitTouched) orbitTarget = 0; }, 620);
      }
    }

    if (!orbitDrag) orbitRot += (orbitTarget - orbitRot) * (REDUCED ? 1 : 0.11);
    var spin = REDUCED ? 0 : (1 - easeOutCubic(formed)) * Math.PI * 1.5;
    var front = wrap(Math.round(orbitRot), NC);
    var settled = !orbitDrag && Math.abs(orbitTarget - orbitRot) < 0.03;

    for (var i = 0; i < NC; i++) {
      var card = focusCards[i];
      var path = focusPaths[i];
      var e = REDUCED ? formed : smoothstep(0.02 + i * 0.045, 0.38 + i * 0.045, p);
      var ee = easeOutCubic(e);
      var th = (i - orbitRot) * STEP - spin;
      var c = Math.cos(th), s = Math.sin(th);
      var depth = (1 - c) / 2;                 // 0 at the front, 1 at the back
      var x = s * Rx * ee;
      var y = c * Ry * ee;                     // the near side of the ring sits lower
      var scale = (1 - 0.56 * depth) * lerp(0.1, 1, ee);
      var opacity = e * (1 - 0.55 * Math.pow(depth, 0.7));
      if (narrow) opacity *= lerp(1, 0.5, smoothstep(0.02, 0.25, depth));   // phones: only edges peek in, keep them quiet
      var rotY = s * 24 * ee;                  // cards on the sides turn their outer edge away
      var bodyOpacity = lerp(1, 0.16, smoothstep(0.015, 0.25, depth)) * (1 - smoothstep(0.5, 0.9, depth));
      var readable = i === front && formed > 0.9 && depth < 0.03;

      // Whole pixels for the card being read, so its text stays crisp.
      card.style.setProperty('--card-x', (readable ? Math.round(x) : x.toFixed(1)) + 'px');
      card.style.setProperty('--card-y', (readable ? Math.round(y) : y.toFixed(1)) + 'px');
      card.style.setProperty('--card-rotate-y', rotY.toFixed(2) + 'deg');
      card.style.setProperty('--card-scale', scale.toFixed(3));
      card.style.setProperty('--card-opacity', opacity.toFixed(3));
      card.style.setProperty('--title-opacity', (1 - 0.4 * smoothstep(0.4, 1, depth)).toFixed(3));
      card.style.setProperty('--body-opacity', bodyOpacity.toFixed(3));
      card.style.setProperty('--rim-opacity', (0.16 + 0.5 * (1 - depth) * e).toFixed(3));
      card.style.setProperty('--card-z-index', String(100 + Math.round((1 - depth) * 200)));
      card.classList.toggle('is-active', i === front && formed > 0.9);
      card.classList.toggle('is-readable', readable);

      if (path) {
        var ex = cx + x, ey = cy + y;
        var vx = ex - cx, vy = ey - cy, vl = Math.max(1, Math.sqrt(vx * vx + vy * vy));
        var bow = (26 + (1 - ee) * 90) * (i % 2 ? 1 : -1);
        var qx = (cx + ex) / 2 - vy / vl * bow;
        var qy = (cy + ey) / 2 + vx / vl * bow;
        path.setAttribute('d', 'M ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' Q ' + qx.toFixed(1) + ' ' + qy.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1));
        path.style.setProperty('--path-offset', (1 - e).toFixed(3));
        path.style.setProperty('--path-opacity', (e * (0.1 + 0.5 * Math.pow(1 - depth, 2))).toFixed(3));
      }
    }

    // The 01-06 buttons follow the ring; screen readers hear the new thread once it settles.
    if (front !== orbitFront) {
      orbitFront = front;
      for (var di = 0; di < orbitDots.length; di++) {
        if (di === front) orbitDots[di].setAttribute('aria-current', 'true');
        else orbitDots[di].removeAttribute('aria-current');
      }
    }
    if (settled && orbitTouched && orbitStatus && orbitAnnounced !== front + 1) {
      orbitAnnounced = front + 1;
      var h = focusCards[front].querySelector('h3');
      orbitStatus.textContent = 'Thread ' + (front + 1) + ' of ' + NC + ': ' + (h ? h.textContent : '');
    }
  }

  if (focusConstellation && NC) {
    // Drag / swipe. touch-action: pan-y in the CSS leaves vertical swipes to the page scroll.
    focusConstellation.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      orbitDrag = { id: e.pointerId, x0: e.clientX, rot0: orbitRot, lastX: e.clientX, lastT: performance.now(),
        v: 0, moved: false, card: e.target.closest('[data-focus-card]') };
    });
    window.addEventListener('pointermove', function (e) {
      var d = orbitDrag;
      if (!d || e.pointerId !== d.id) return;
      var dx = e.clientX - d.x0;
      if (!d.moved) {
        if (Math.abs(dx) < 6) return;
        d.moved = true;
        focusConstellation.classList.add('is-dragging');
        try { focusConstellation.setPointerCapture(e.pointerId); } catch (err) {}
      }
      var now = performance.now();
      var inst = -(e.clientX - d.lastX) / orbitSpacing / Math.max(1, now - d.lastT);  // cards per ms
      d.v = d.v * 0.6 + inst * 0.4;
      d.lastX = e.clientX;
      d.lastT = now;
      orbitRot = d.rot0 - dx / orbitSpacing;
      orbitTarget = orbitRot;
      orbitTouched = true;
      kick();
    });
    var endDrag = function (e) {
      var d = orbitDrag;
      if (!d || e.pointerId !== d.id) return;
      orbitDrag = null;
      focusConstellation.classList.remove('is-dragging');
      if (d.moved) {
        var fresh = performance.now() - d.lastT < 90;          // a flick, not a drag that stopped
        orbitTarget = Math.round(orbitRot + (fresh ? clamp(d.v * 240, -2, 2) : 0));
        kick();
      } else if (d.card && e.type === 'pointerup') {
        orbitGo(+d.card.getAttribute('data-focus-card'));       // click a card to bring it round
      }
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    focusConstellation.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') orbitStep(1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') orbitStep(-1);
      else if (e.key === 'Home') orbitGo(0);
      else if (e.key === 'End') orbitGo(NC - 1);
      else return;
      e.preventDefault();
    });
    document.querySelectorAll('[data-orbit-step]').forEach(function (b) {
      b.addEventListener('click', function () { orbitStep(+b.getAttribute('data-orbit-step')); });
    });
    orbitDots.forEach(function (b) {
      b.addEventListener('click', function () { orbitGo(+b.getAttribute('data-orbit-go')); });
    });

    // Deep links: /#thread-5 opens the page on the formed orbit, turned to thread 5,
    // so an application can point at the thread that fits the role.
    var openFromHash = function () {
      var m = /^#thread-(\d+)$/.exec(location.hash);
      if (!m || !focusSection) return;
      var idx = clamp(+m[1] - 1, 0, NC - 1);
      orbitRot = orbitTarget = idx;
      orbitTouched = orbitNudged = true;
      var end = focusSection.offsetTop + focusSection.offsetHeight - window.innerHeight * 1.05;
      window.scrollTo({ top: end, behavior: 'instant' });
      kick();
    };
    window.addEventListener('hashchange', openFromHash);
    window.addEventListener('load', openFromHash);
  }

  // Click ripples: a ring that pushes and lights up the particles it passes.
  var ripples = [];
  function spawnRipple(x, y) {
    if (ripples.length > 5) ripples.shift();
    ripples.push({ x: x, y: y, r: 0, v: 10, max: Math.max(W, H) * 0.6 });
  }

  function updateScrollProgress() {
    var maxScroll = Math.max(1, document.body.scrollHeight - window.innerHeight);
    var galaxyStart = focusSection
      ? Math.max(window.innerHeight, focusSection.offsetTop - window.innerHeight * 0.05)
      : maxScroll * 0.6;
    var galaxyEnd = focusSection
      ? focusSection.offsetTop + focusSection.offsetHeight - window.innerHeight * 1.05
      : maxScroll;
    galaxyEnd = Math.max(galaxyStart + window.innerHeight * 0.8, galaxyEnd);
    if (window.scrollY <= galaxyStart) {
      scrollProg = galaxyStart > 0 ? window.scrollY / galaxyStart : 0;
    } else {
      scrollProg = 1 + Math.min(1, (window.scrollY - galaxyStart) / (galaxyEnd - galaxyStart));
    }
  }

  window.addEventListener('scroll', updateScrollProgress, { passive: true });
  window.addEventListener('resize', updateScrollProgress, { passive: true });
  updateScrollProgress();
  updateFocusConstellation();

  function render() {
    time += 0.016;

    // Galaxy phase progress (0 = sphere, 1 = full galaxy)
    var gPhase = Math.max(0, Math.min(1, scrollProg - 1));
    galaxyRot += 0.002 * gPhase;
    updateFocusConstellation();

    // Shockwave at morph boundary
    var currentThird = Math.floor(scrollProg);
    if (!REDUCED && lastThird >= 0 && currentThird !== lastThird) { spawnShockwave(currentThird === 1); }
    lastThird = currentThird;

    // Camera params
    var prog  = scrollProg / 2;
    var rx    = Math.sin(prog * Math.PI) * 0.3;
    var ry    = scrollProg * 1.5 * Math.PI;
    var rz    = scrollProg * 0.3;
    var zoom  = Math.sin(prog * Math.PI) * -40;
    // Layered camera breathing: slow sway + faster harmonic
    var driftX = REDUCED ? 0 : Math.sin(time * 0.13) * 0.08 + Math.sin(time * 0.31 + 1.1) * 0.025;
    var driftY = REDUCED ? 0 : Math.cos(time * 0.11) * 0.08 + Math.cos(time * 0.27 + 0.7) * 0.025;
    if (!REDUCED) {
      ptrSX += (ptrX - ptrSX) * 0.04;
      ptrSY += (ptrY - ptrSY) * 0.04;
      driftX += ptrSY * 0.12;
      driftY += ptrSX * 0.2;
    }
    // Slow galaxy auto-rotation — only applied in final phase
    var galaxyTiltX = Math.sin(galaxyRot * 0.25) * 0.9 * gPhase;
    var galaxyTurnY = galaxyRot * gPhase;

    // Morph targets
    var seg   = Math.min(Math.floor(scrollProg), 1);
    var blend = easeInOut(Math.min(scrollProg - seg, 1));

    // Spring physics + per-particle organic drift
    for (var i = 0; i < N; i++) {
      var p  = particles[i];
      var aa = p.targets[seg];
      var bb = p.targets[seg + 1];
      // base interpolated target
      var tx = aa[0] + (bb[0] - aa[0]) * blend;
      var ty = aa[1] + (bb[1] - aa[1]) * blend;
      var tz = aa[2] + (bb[2] - aa[2]) * blend;
      // add unique sine drift so each particle floats independently
      if (REDUCED) { p.x = tx; p.y = ty; p.z = tz; continue; }
      tx += Math.sin(time * p.driftFx + p.driftPx) * p.driftAx;
      ty += Math.sin(time * p.driftFy + p.driftPy) * p.driftAy;
      tz += Math.cos(time * p.driftFz + p.driftPz) * p.driftAz;
      p.vx += (tx - p.x) * 0.015;  p.vy += (ty - p.y) * 0.015;  p.vz += (tz - p.z) * 0.015;
      p.vx *= 0.92; p.vy *= 0.92; p.vz *= 0.92;
      p.x  += p.vx * 0.4; p.y += p.vy * 0.4; p.z += p.vz * 0.4;
    }

    // Trail fill (NO clearRect). Reduced motion draws clean frames instead of trails.
    ctx.fillStyle = REDUCED ? 'rgb(5,5,8)' : 'rgba(5,5,8,0.25)';
    ctx.fillRect(0, 0, W, H);

    // Legibility: a soft dark pool behind each quiet zone (hero text, About copy).
    measureZones();
    for (var zi = 0; zi < zones.length; zi++) {
      var zn = zones[zi];
      ctx.save();
      ctx.translate(zn.cx, zn.cy);
      ctx.scale(1, zn.ry / zn.rx);
      var pool = ctx.createRadialGradient(0, 0, 0, 0, 0, zn.rx * 1.15);
      pool.addColorStop(0, 'rgba(5,5,8,0.5)');
      pool.addColorStop(0.6, 'rgba(5,5,8,0.28)');
      pool.addColorStop(1, 'rgba(5,5,8,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(-zn.rx * 1.2, -zn.rx * 1.2, zn.rx * 2.4, zn.rx * 2.4);
      ctx.restore();
    }
    // 1 away from quiet zones, fading towards ~0.18 inside them.
    function textWindow(x, y) {
      var w = 1;
      for (var zj = 0; zj < zones.length; zj++) {
        var z = zones[zj];
        var dx = (x - z.cx) / z.rx, dy = (y - z.cy) / z.ry;
        var d = dx * dx + dy * dy;
        if (d < 1.3) w *= 1 - (1 - smoothstep(0.55, 1.3, d)) * 0.82;
      }
      return w;
    }

    // Center ambient glow
    var cg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.4);
    cg.addColorStop(0, 'rgba(10,20,60,0.12)');
    cg.addColorStop(1, 'transparent');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, W, H);

    // Pointer vortex strength: full while the mouse moves, easing to a gentle eddy when it rests.
    var gTarget = (!REDUCED && mouseIn) ? (time - lastMove < 2.5 ? 1 : 0.4) : 0;
    gravity += (gTarget - gravity) * 0.05;
    var GR = Math.min(190, Math.max(W, H) * 0.14);
    for (var ri = ripples.length - 1; ri >= 0; ri--) {
      var rp = ripples[ri];
      rp.v *= 0.988;
      rp.r += rp.v;
      if (rp.r > rp.max) ripples.splice(ri, 1);
    }

    // Project particles to screen
    var screen = [];
    for (var i = 0; i < N; i++) {
      var p = particles[i];
      var v = rotX(p.x, p.y, p.z, rx + driftX + galaxyTiltX);
      v = rotY(v[0], v[1], v[2], ry + driftY + galaxyTurnY);
      v = rotZ(v[0], v[1], v[2], rz);
      var z  = v[2] + zoom;
      var fz = FOCAL + z;
      var sc = fz > 1 ? FOCAL / fz : 0;
      var sx = W / 2 + v[0] * sc, sy = H / 2 + v[1] * sc;
      if (!REDUCED) {
        var qx = sx + p.ox, qy = sy + p.oy;
        if (gravity > 0.01) {
          var gdx = qx - mx, gdy = qy - my, gd2 = gdx * gdx + gdy * gdy;
          if (gd2 < GR * GR && gd2 > 1) {
            var gd = Math.sqrt(gd2), gf = 1 - gd / GR;
            gf = gf * gf * gravity;
            // swirl around the cursor, with a little pull towards it
            p.ovx += (-gdy / gd * 1.15 - gdx / gd * 0.4) * gf;
            p.ovy += ( gdx / gd * 1.15 - gdy / gd * 0.4) * gf;
          }
        }
        for (var rj = 0; rj < ripples.length; rj++) {
          var rq = ripples[rj];
          var rdx = qx - rq.x, rdy = qy - rq.y, rd = Math.sqrt(rdx * rdx + rdy * rdy) || 1;
          var band = 1 - Math.abs(rd - rq.r) / 42;
          if (band > 0) {
            var rfade = 1 - rq.r / rq.max;
            p.ovx += rdx / rd * band * 1.5 * rfade;
            p.ovy += rdy / rd * band * 1.5 * rfade;
            p.glow = Math.max(p.glow, band * rfade);
          }
        }
        p.ovx = (p.ovx - p.ox * 0.012) * 0.9;
        p.ovy = (p.ovy - p.oy * 0.012) * 0.9;
        p.ox += p.ovx;
        p.oy += p.ovy;
        sx += p.ox;
        sy += p.oy;
      }
      screen.push({ sx: sx, sy: sy, scale: sc, z: z, idx: i, tw: textWindow(sx, sy) });
    }
    screen.sort(function (a, b) { return a.z - b.z; });

    function particleColor(p, sp) {
      var df = Math.min(1, (sp.z + 300) / 300);
      var br = Math.round(100 + df * 155);
      return {
        r: Math.round(br      + (p.galaxyR - br)        * gPhase),
        g: Math.round(br + 40 + (p.galaxyG - (br + 40)) * gPhase),
        b: Math.round(255     + (p.galaxyB - 255)        * gPhase)
      };
    }

    // Connections
    var MAX_D = 160;
    for (var a = 0; a < N; a++) {
      for (var b = a + 1; b < N; b++) {
        var sa = screen[a], sb = screen[b];
        var pi = particles[sa.idx], pj = particles[sb.idx];
        var dx = pi.x - pj.x, dy = pi.y - pj.y, dz = pi.z - pj.z;
        var d  = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < MAX_D) {
          var al = (1 - d / MAX_D) * (sa.scale + sb.scale) * 0.5 * 0.25 * Math.min(sa.tw, sb.tw);
          ctx.beginPath();
          ctx.moveTo(sa.sx, sa.sy);
          ctx.lineTo(sb.sx, sb.sy);
          // Use color of the outer (larger radius) node for the line
          var outerP = (pi.targets[2][0]*pi.targets[2][0] + pi.targets[2][2]*pi.targets[2][2]) >
                       (pj.targets[2][0]*pj.targets[2][0] + pj.targets[2][2]*pj.targets[2][2]) ? pi : pj;
          var outerS = outerP === pi ? sa : sb;
          var lc = particleColor(outerP, outerS);
          ctx.strokeStyle = 'rgba(' + lc.r + ',' + lc.g + ',' + lc.b + ',' + al + ')';
          ctx.lineWidth   = 0.5;
          ctx.stroke();
        }
      }
    }

    // Draw particles
    for (var s = 0; s < N; s++) {
      var sp = screen[s];
      var p  = particles[sp.idx];
      var pulse = 1 + Math.sin(time * 2 + p.phase) * 0.15;
      var gl    = p.glow;
      var r     = Math.max(0.4, p.baseR * pulse * sp.scale) * (1 + gl * 1.5);
      var al    = Math.min(1, sp.scale * 1.5 + gl * 0.6) * sp.tw;
      var df    = Math.min(1, (sp.z + 300) / 300);

      // Motion trail
      if (p.px !== 0 || p.py !== 0) {
        var td = Math.sqrt((sp.sx - p.px) * (sp.sx - p.px) + (sp.sy - p.py) * (sp.sy - p.py));
        if (td > 0.5 && td < 30) {
          var tc = particleColor(p, sp);
          ctx.beginPath();
          ctx.moveTo(p.px, p.py);
          ctx.lineTo(sp.sx, sp.sy);
          ctx.strokeStyle = 'rgba(' + tc.r + ',' + tc.g + ',' + tc.b + ',' + (Math.min(0.4, td * 0.02) * al) + ')';
          ctx.lineWidth   = r * 0.5;
          ctx.stroke();
        }
      }

      // Foreground glow halo
      if (p.layer > 0.6 && r > 0.8) {
        var hc = particleColor(p, sp);
        var grd = ctx.createRadialGradient(sp.sx, sp.sy, 0, sp.sx, sp.sy, r * 4);
        grd.addColorStop(0, 'rgba(' + hc.r + ',' + hc.g + ',' + hc.b + ',' + (0.15 * al) + ')');
        grd.addColorStop(1, 'transparent');
        ctx.beginPath();
        ctx.arc(sp.sx, sp.sy, r * 4, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();
      }

      // Particle dot — blend to galaxy color in final phase
      var pc = particleColor(p, sp);
      if (gl > 0.01) {   // lit by a passing ripple: whiter, brighter
        pc.r = Math.round(pc.r + (255 - pc.r) * gl * 0.6);
        pc.g = Math.round(pc.g + (255 - pc.g) * gl * 0.6);
        pc.b = Math.round(pc.b + (255 - pc.b) * gl * 0.6);
        p.glow *= 0.93;
      }
      ctx.beginPath();
      ctx.arc(sp.sx, sp.sy, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + pc.r + ',' + pc.g + ',' + pc.b + ',' + (al * 0.9) + ')';
      ctx.fill();

      p.px = sp.sx; p.py = sp.sy;
    }

    // Dynamic central glow
    var intensity = Math.sin(prog * Math.PI) * 0.1;
    if (intensity > 0.001) {
      var cg2 = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 150);
      cg2.addColorStop(0, 'rgba(74,158,255,' + intensity + ')');
      cg2.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, 150, 0, Math.PI * 2);
      ctx.fillStyle = cg2;
      ctx.fill();
    }

    // Sun at galaxy center — grows in with gPhase
    if (gPhase > 0.01) {
      var cx = W / 2, cy = H / 2;
      // Outer corona: deep orange
      var sg1 = ctx.createRadialGradient(cx, cy, 0, cx, cy, 110 * gPhase);
      sg1.addColorStop(0,   'rgba(255,90,10,'  + (0.22 * gPhase) + ')');
      sg1.addColorStop(0.5, 'rgba(255,60,10,'  + (0.08 * gPhase) + ')');
      sg1.addColorStop(1,   'transparent');
      ctx.beginPath(); ctx.arc(cx, cy, 110 * gPhase, 0, Math.PI * 2);
      ctx.fillStyle = sg1; ctx.fill();
      // Mid halo: yellow-orange
      var sg2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, 42 * gPhase);
      sg2.addColorStop(0,   'rgba(255,240,160,' + (0.75 * gPhase) + ')');
      sg2.addColorStop(0.5, 'rgba(255,160,40,'  + (0.45 * gPhase) + ')');
      sg2.addColorStop(1,   'transparent');
      ctx.beginPath(); ctx.arc(cx, cy, 42 * gPhase, 0, Math.PI * 2);
      ctx.fillStyle = sg2; ctx.fill();
      // Bright hot core dot
      var sg3 = ctx.createRadialGradient(cx, cy, 0, cx, cy, 7 * gPhase);
      sg3.addColorStop(0, 'rgba(255,255,240,' + gPhase + ')');
      sg3.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.beginPath(); ctx.arc(cx, cy, 7 * gPhase, 0, Math.PI * 2);
      ctx.fillStyle = sg3; ctx.fill();
    }

    // Supernova bursts
    for (var nb = novaBursts.length - 1; nb >= 0; nb--) {
      var n = novaBursts[nb];
      n.age += 1;
      var nt = n.age / n.duration;
      if (nt >= 1) { novaBursts.splice(nb, 1); continue; }

      var fade = 1 - nt;
      var cx = W / 2, cy = H / 2;
      var shellR = 24 + nt * nt * Math.max(W, H) * 0.62;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Core flash plume
      var core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 22 + nt * 160);
      core.addColorStop(0,    'rgba(255,255,245,' + (0.55 * fade) + ')');
      core.addColorStop(0.25, 'rgba(255,220,130,' + (0.42 * fade) + ')');
      core.addColorStop(0.55, 'rgba(255,110,40,'  + (0.18 * fade) + ')');
      core.addColorStop(1,    'rgba(255,110,40,0)');
      ctx.beginPath();
      ctx.arc(cx, cy, 22 + nt * 160, 0, Math.PI * 2);
      ctx.fillStyle = core;
      ctx.fill();

      // Turbulent blast shell (irregular edge)
      ctx.beginPath();
      var lobes = 36;
      for (var li = 0; li <= lobes; li++) {
        var a = (li / lobes) * Math.PI * 2;
        var turbulence = Math.sin(a * 5 + n.age * 0.22) * 0.06 + Math.sin(a * 11 - n.age * 0.17) * 0.03;
        var rr = shellR * (1 + turbulence);
        var x = cx + Math.cos(a) * rr;
        var y = cy + Math.sin(a) * rr;
        if (li === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255,200,120,' + (0.48 * fade) + ')';
      ctx.lineWidth = 2 + 7 * fade;
      ctx.stroke();

      ctx.beginPath();
      for (var li2 = 0; li2 <= lobes; li2++) {
        var a2 = (li2 / lobes) * Math.PI * 2 + 0.08;
        var turbulence2 = Math.sin(a2 * 6 - n.age * 0.19) * 0.045;
        var rr2 = shellR * (0.92 + turbulence2);
        var x2 = cx + Math.cos(a2) * rr2;
        var y2 = cy + Math.sin(a2) * rr2;
        if (li2 === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
      }
      ctx.closePath();
      ctx.strokeStyle = 'rgba(120,235,255,' + (0.26 * fade) + ')';
      ctx.lineWidth = 1 + 3 * fade;
      ctx.stroke();

      // Radial jets
      ctx.lineCap = 'round';
      for (var j = 0; j < n.jets.length; j++) {
        var jt = n.jets[j];
        var ja = jt.a + Math.sin(n.age * 0.1 + j) * jt.wobble;
        var jLen = shellR * (0.35 + nt * 0.9) * jt.len;
        var jx = cx + Math.cos(ja) * jLen;
        var jy = cy + Math.sin(ja) * jLen;
        var jr = jt.hue ? 120 : 255;
        var jg = jt.hue ? 240 : 190;
        var jb = jt.hue ? 255 : 110;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(jx, jy);
        ctx.strokeStyle = 'rgba(' + jr + ',' + jg + ',' + jb + ',' + (0.22 * fade) + ')';
        ctx.lineWidth = 0.8 + 2.5 * fade;
        ctx.stroke();
      }

      // Ejecta sparks
      for (var ei = n.sparks.length - 1; ei >= 0; ei--) {
        var e = n.sparks[ei];
        e.age += 1;
        if (e.age > e.life) { n.sparks.splice(ei, 1); continue; }
        e.vx *= e.drag;
        e.vy *= e.drag;
        e.x += e.vx;
        e.y += e.vy;
        var ea = (1 - e.age / e.life) * fade;

        // short spark trail
        ctx.beginPath();
        ctx.moveTo(cx + e.x - e.vx * 1.8, cy + e.y - e.vy * 1.8);
        ctx.lineTo(cx + e.x, cy + e.y);
        ctx.strokeStyle = 'rgba(' + e.r + ',' + e.g + ',' + e.b + ',' + (0.4 * ea) + ')';
        ctx.lineWidth = e.size;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx + e.x, cy + e.y, e.size * 0.9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + e.r + ',' + e.g + ',' + e.b + ',' + (0.85 * ea) + ')';
        ctx.fill();
      }

      ctx.restore();
    }

    // Shockwave rings (supporting layer)
    for (var sw = shockwaves.length - 1; sw >= 0; sw--) {
      var s = shockwaves[sw];
      s.speed  *= 0.995;
      s.radius += s.speed;
      var swa = 1 - s.radius / s.maxRadius;
      if (swa <= 0) { shockwaves.splice(sw, 1); continue; }
      ctx.beginPath(); ctx.arc(W / 2, H / 2, s.radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(' + s.r + ',' + s.g + ',' + s.b + ',' + (swa * 0.8) + ')'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H / 2, s.radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(' + s.r + ',' + s.g + ',' + s.b + ',' + (swa * 0.2) + ')'; ctx.lineWidth = 8; ctx.stroke();
    }

    // Ripple rings
    for (var rk = 0; rk < ripples.length; rk++) {
      var ring = ripples[rk];
      var ra = 1 - ring.r / ring.max;
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(120,235,255,' + (ra * 0.55) + ')'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r * 0.82, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(155,200,255,' + (ra * 0.16) + ')'; ctx.lineWidth = 6; ctx.stroke();
    }

    // Screen flash
    if (!REDUCED && screenFlash > 0.001) {
      ctx.fillStyle = 'rgba(255,255,255,' + screenFlash + ')';
      ctx.fillRect(0, 0, W, H);
      screenFlash *= 0.94;
    }

    if (!REDUCED) requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
  if (REDUCED) {
    // No continuous animation: redraw only when the page moves.
    var redrawPending = false;
    var redraw = function () {
      if (redrawPending) return;
      redrawPending = true;
      requestAnimationFrame(function () { redrawPending = false; render(); });
    };
    window.addEventListener('scroll', redraw, { passive: true });
    window.addEventListener('resize', redraw, { passive: true });
    kick = redraw;   // the orbit asks for a frame when it is turned
  }

  // ===== NAV VISIBILITY =====================================
  var nav = document.getElementById('nav');
  window.addEventListener('scroll', function () {
    nav.classList.toggle('visible', window.scrollY > window.innerHeight * 0.5);
  }, { passive: true });

  // ===== TYPED TAGLINE ======================================
  var typedEl = document.getElementById('hero-typed');
  var phrases = [
    'Building AI systems that reason, not just retrieve.',
    'Teaching machines when to distrust what they know.',
    'Agents that know when to stop and ask for help.',
    'Turning data into decisions people actually make.',
    'Engineer \u2192 architect \u2192 analyst \u2192 scientist \u2192 AI.'
  ];

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function typedLoop() {
    if (!typedEl || REDUCED) return;
    var idx = 0;
    var first = true;  // phrase 0 is already in the HTML, so start by holding it
    while (true) {
      var text = phrases[idx];
      if (!first) {
        for (var i = 0; i <= text.length; i++) { typedEl.textContent = text.slice(0, i); await sleep(45); }
      }
      first = false;
      await sleep(2800);
      for (var i = text.length; i >= 0; i--) { typedEl.textContent = text.slice(0, i); await sleep(25); }
      await sleep(400);
      idx = (idx + 1) % phrases.length;
    }
  }
  typedLoop();

  // ===== SCROLL REVEAL ======================================
  var reveals = document.querySelectorAll('.reveal');
  var revealObs = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
  reveals.forEach(function (el) { revealObs.observe(el); });

  // ===== CLICK RIPPLES ======================================
  // Anywhere that isn't a control, a card or the orbit (which has its own drag).
  window.addEventListener('click', function (e) {
    if (REDUCED) return;
    if (e.target.closest('a, button, input, textarea, select, label, .project-card, .focus-stage, .nav')) return;
    spawnRipple(e.clientX, e.clientY);
  });

  // ===== CARD TILT ==========================================
  document.querySelectorAll('.project-card').forEach(function (el) {
    el.addEventListener('mousemove', function (e) {
      if (REDUCED) return;
      var rect = el.getBoundingClientRect();
      var x  = (e.clientX - rect.left)  / rect.width;
      var y  = (e.clientY - rect.top)   / rect.height;
      var rx = (0.5 - y) * 6;
      var ry = (x - 0.5) * 6;
      el.style.transform = 'translateY(-4px) perspective(800px) rotateX(' + rx + 'deg) rotateY(' + ry + 'deg)';
    });
    el.addEventListener('mouseleave', function () { el.style.transform = ''; });
  });

})();