/* ============================================================
   Andrew Yuan — Cinematic Portfolio Scripts
   3D Particle Canvas, scroll morphing, typed tagline,
   nav reveal, scroll reveal, card tilt.
   ============================================================ */

(function () {
  'use strict';

  // ===== 3D PARTICLE CANVAS =================================
  var canvas = document.getElementById('particle-canvas');
  var ctx = canvas.getContext('2d');
  var W, H;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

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

  var focusSection = document.getElementById('focus');
  var focusConstellation = document.getElementById('focus-constellation');
  var focusLines = focusConstellation ? focusConstellation.querySelector('.focus-lines') : null;
  var focusCards = focusConstellation ? Array.prototype.slice.call(focusConstellation.querySelectorAll('[data-focus-card]')) : [];
  var focusPaths = focusCards.map(function (_, i) {
    return focusConstellation.querySelector('[data-focus-path="' + i + '"]');
  });
  var focusMotion = [
    { spawn: 0.55, dir: 1,  turns: 0.48, lockStart: 0.18, lockEnd: 0.30 },
    { spawn: 1.65, dir: -1, turns: 0.54, lockStart: 0.29, lockEnd: 0.41 },
    { spawn: 2.75, dir: 1,  turns: 0.60, lockStart: 0.40, lockEnd: 0.52 },
    { spawn: 3.85, dir: -1, turns: 0.66, lockStart: 0.51, lockEnd: 0.63 },
    { spawn: 4.80, dir: 1,  turns: 0.72, lockStart: 0.62, lockEnd: 0.74 },
    { spawn: 5.65, dir: -1, turns: 0.78, lockStart: 0.73, lockEnd: 0.85 }
  ];
  var focusReturnStart = 0.86;
  var focusReturnEnd = 0.98;

  function focusSlot(i, w, h) {
    if (w < 760) {
      var mobileY = [-260, -156, -52, 52, 156, 260];
      return { x: 0, y: mobileY[i] };
    }
    var spreadX = Math.min(420, w * 0.35);
    var topY    = -Math.min(205, h * 0.23);
    var midY    =  Math.min(20, h * 0.025);
    var bottomY =  Math.min(245, h * 0.27);
    var slots = [
      { x: -spreadX, y: topY },
      { x:  spreadX, y: topY },
      { x: -spreadX, y: midY },
      { x:  spreadX, y: midY },
      { x: -spreadX, y: bottomY },
      { x:  spreadX, y: bottomY }
    ];
    return slots[i];
  }

  function focusFormationProgress() {
    if (!focusSection) return 0;
    var start = Math.max(window.innerHeight, focusSection.offsetTop - window.innerHeight * 0.05);
    var end = focusSection.offsetTop + focusSection.offsetHeight - window.innerHeight * 1.05;
    return clamp((window.scrollY - start) / Math.max(1, end - start), 0, 1);
  }

  function updateFocusConstellation() {
    if (!focusConstellation || !focusCards.length) return;
    var p = focusFormationProgress();
    var detached = p >= (focusReturnStart + 0.015);
    focusConstellation.classList.toggle('is-detached', detached);
    var rect = focusConstellation.getBoundingClientRect();
    var cw = rect.width;
    var ch = rect.height;
    var isPhoneAspect = cw <= 900 && (cw / Math.max(1, ch)) <= (10 / 16);
    focusConstellation.classList.toggle('is-phone-aspect', isPhoneAspect);
    var cx = cw / 2;
    var cy = ch / 2;
    var baseOrbit = Math.min(cw, ch);
    if (focusLines) focusLines.setAttribute('viewBox', '0 0 ' + cw + ' ' + ch);
    focusConstellation.style.setProperty('--focus-sun-opacity', (0.22 + smoothstep(0, 0.15, p) * 0.55).toFixed(3));

    for (var i = 0; i < focusCards.length; i++) {
      var cfg = focusMotion[i];
      var card = focusCards[i];
      var path = focusPaths[i];
      var spawn = smoothstep(0, 0.08, p);
      var lock = smoothstep(cfg.lockStart, cfg.lockEnd, p);
      var returnProgress = smoothstep(focusReturnStart, focusReturnEnd, p);
      var orbitProgress = clamp(p / Math.max(0.2, cfg.lockStart), 0, 1);
      var orbitGrow = easeInOut(orbitProgress);
      var fullTurn = Math.PI * 2;
      var orbitAngle = cfg.spawn + cfg.dir * (orbitProgress * fullTurn * cfg.turns + lock * fullTurn * 0.12);
      var orbitRadius = lerp(baseOrbit * 0.035, baseOrbit * 0.31, orbitGrow);
      var slot = focusSlot(i, cw, ch);
      var xzRadius = lerp(orbitRadius, Math.max(baseOrbit * 0.18, Math.abs(slot.x)), easeOutCubic(lock));
      var xOrbit = Math.cos(orbitAngle) * xzRadius;
      var zOrbit = Math.sin(orbitAngle) * xzRadius * 1.45;
      var yOrbit = Math.sin(orbitAngle * 0.55 + cfg.spawn) * baseOrbit * 0.026;
      var x = lerp(xOrbit, slot.x, easeOutCubic(lock));
      var y = lerp(yOrbit, slot.y, easeInOut(lock));
      var settle = smoothstep(cfg.lockEnd - (cfg.lockEnd - cfg.lockStart) * 0.24, cfg.lockEnd, p);
      var z = lerp(zOrbit, 0, settle);

      var mobileReader = 0;
      var mobileSettle = 0;
      if (cw < 760) {
        var nextCfg = focusMotion[i + 1];
        mobileSettle = smoothstep(cfg.lockStart, cfg.lockEnd, p);
        var readIn = smoothstep(Math.max(0, cfg.lockStart - 0.04), cfg.lockStart + 0.05, p);
        var readOut = nextCfg
          ? smoothstep(nextCfg.lockStart - 0.05, nextCfg.lockStart + 0.05, p)
          : smoothstep(focusReturnStart - 0.05, focusReturnStart + 0.05, p);
        mobileReader = readIn * (1 - readOut);

        var mobileSide = (i % 2 === 0) ? -1 : 1;
        var mobileRow = Math.floor(i / 2);
        var miniX = mobileSide * Math.min(138, cw * 0.36);
        var miniY = -Math.min(156, ch * 0.22) + mobileRow * Math.min(84, ch * 0.115);
        var readY = Math.min(126, ch * 0.18);
        var targetX = lerp(miniX, 0, mobileReader);
        var targetY = lerp(miniY, readY, mobileReader);
        var targetZ = lerp(-baseOrbit * 0.32, 0, mobileReader);

        x = lerp(xOrbit, targetX, mobileSettle);
        y = lerp(yOrbit, targetY, mobileSettle);
        z = lerp(zOrbit, targetZ, mobileSettle);
      }

      if (returnProgress > 0) {
        var returnEase = easeInOut(returnProgress);
        var gravityRadius = baseOrbit * (cw < 760 ? 0.12 : 0.16) * (1 + i * 0.035);
        var gravityAngle = cfg.spawn + cfg.dir * (returnProgress * fullTurn * 0.85 + time * 0.38 + i * 0.18);
        var gravityX = Math.cos(gravityAngle) * gravityRadius;
        var gravityZ = Math.sin(gravityAngle) * gravityRadius * 1.35;
        var gravityY = Math.sin(gravityAngle * 0.65 + cfg.spawn) * baseOrbit * (cw < 760 ? 0.018 : 0.026);

        x = lerp(x, gravityX, returnEase);
        y = lerp(y, gravityY, returnEase);
        z = lerp(z, gravityZ, returnEase);
      }

      var toSunX = -x;
      var toSunY = -y;
      var toSunZ = -z;
      var facingDepth = Math.max(120, Math.sqrt(toSunX * toSunX + toSunZ * toSunZ));
      var sunAngle = Math.atan2(toSunY, toSunX);
      var faceY = deg(Math.atan2(toSunX, toSunZ));
      var faceX = clamp(deg(Math.atan2(toSunY, facingDepth)), -18, 18);
      var faceSettle = settle * (1 - returnProgress);
      var selfSpin = cfg.dir * Math.sin(orbitProgress * fullTurn * 1.15 + cfg.spawn) * 10 * (1 - settle);
      selfSpin += cfg.dir * returnProgress * (18 + Math.sin(time * 1.2 + i) * 6);
      var rotZ = lerp(deg(sunAngle) + 90 + selfSpin, 0, faceSettle);
      var rotY = lerp(faceY, 0, faceSettle);
      var rotX = lerp(faceX, 0, faceSettle);
      var depthNorm = clamp((-z) / (baseOrbit * 0.44), 0, 1);
      var depthScale = lerp(1, 0.22, easeInOut(depthNorm));
      var orbitScale = (0.24 + orbitGrow * 0.18) * depthScale;
      var scale = lerp(orbitScale, 1, lock);
      var opacity = (0.28 + 0.72 * spawn) * (0.68 + 0.32 * lock) * lerp(1, 0.55, depthNorm * (1 - lock));
      var titleOpacity = 1;
      var bodyOpacity = 1;
      var readability = 0;
      if (cw < 760) {
        var mobileScale = lerp(0.2, 0.92, mobileReader);
        scale = lerp(scale, mobileScale, mobileSettle);
        opacity = Math.max(opacity, mobileSettle * lerp(0.42, 1, mobileReader));

        if (isPhoneAspect) {
          // At closest/largest point, force readability: flat pane + visible text.
          var readable = smoothstep(0.62, 0.92, mobileReader) * (1 - returnProgress);
          readability = readable;
          rotX = lerp(rotX, 0, readable);
          rotY = lerp(rotY, 0, readable);
          rotZ = lerp(rotZ, 0, readable);
          opacity = Math.max(opacity, 0.9 * readable);
          scale = lerp(scale, 1, readable * 0.82);

          // Reduce visual clutter from cards behind the active readable card on phones.
          if (readable < 0.45 && mobileSettle > 0.08) {
            z = Math.min(z, -baseOrbit * 0.2);
            opacity *= 0.42;
          }
        }
      }
      // readableCard and mutedCard must be computed AFTER readability is set above.
      var readableCard = isPhoneAspect && readability > 0.52;
      var mutedCard = isPhoneAspect && readability < 0.45 && mobileSettle > 0.08;
      if (returnProgress > 0) {
        var returnMiniScale = (0.13 + i * 0.008) * depthScale;
        scale = lerp(scale, returnMiniScale, easeInOut(returnProgress));
        opacity = lerp(opacity, 0.46 + (1 - depthNorm) * 0.18, returnProgress);
      }
      if (isPhoneAspect && mutedCard) {
        opacity *= 0.42;
      }
      var active = p >= cfg.lockStart && p <= cfg.lockEnd;
      var depthOrder = Math.round((z / Math.max(1, baseOrbit * 0.52)) * 120);
      var zIndex;
      if (isPhoneAspect) {
        // On phone, transform-style is flat so z-index is respected.
        // Cards appear one at a time in sequential order (0..5).
        // The currently readable card must always be on top.
        // Previously appeared cards sit just below; not-yet-appeared cards below those.
        if (readableCard) {
          zIndex = 500;            // always topmost
        } else if (mobileSettle > 0.05) {
          zIndex = 200 + i;        // appeared & parked — behind current
        } else {
          zIndex = 10 + i;         // not yet appeared
        }
      } else {
        zIndex = 220 + depthOrder + i;
        if (mutedCard) zIndex = Math.min(zIndex, 160 + i);
        if (readableCard) zIndex = 1000 + i;
      }

      card.style.setProperty('--card-x', x.toFixed(1) + 'px');
      card.style.setProperty('--card-y', y.toFixed(1) + 'px');
      card.style.setProperty('--card-z', z.toFixed(1) + 'px');
      card.style.setProperty('--card-rotate-x', rotX.toFixed(2) + 'deg');
      card.style.setProperty('--card-rotate-y', rotY.toFixed(2) + 'deg');
      card.style.setProperty('--card-rotate-z', rotZ.toFixed(2) + 'deg');
      card.style.setProperty('--card-scale', scale.toFixed(3));
      card.style.setProperty('--card-opacity', opacity.toFixed(3));
      card.style.setProperty('--title-opacity', titleOpacity.toFixed(3));
      card.style.setProperty('--body-opacity', bodyOpacity.toFixed(3));
      card.style.setProperty('--rim-opacity', (0.2 + lock * 0.42 + (active ? 0.16 : 0)).toFixed(3));
      card.style.setProperty('--card-z-index', String(zIndex));
      card.classList.toggle('is-active', active);
      card.classList.toggle('is-locked', lock > 0.985 && returnProgress < 0.08);
      card.classList.toggle('is-orbiting', returnProgress > 0.04);
      card.classList.toggle('is-readable', readableCard);
      card.classList.toggle('is-muted', mutedCard);

      if (path) {
        var ex = cx + x;
        var ey = cy + y;
        var bow = 48 + (1 - lock) * 130;
        var c1x = cx + Math.cos(orbitAngle - cfg.dir * 0.72) * xzRadius * 0.32;
        var c1y = cy + yOrbit * 0.45 + (z / Math.max(1, baseOrbit)) * 90;
        var c2x = cx + x * 0.68 + Math.sin(orbitAngle) * bow;
        var c2y = cy + y * 0.68 - Math.cos(orbitAngle) * bow + (z / Math.max(1, baseOrbit)) * 120;
        path.setAttribute('d', 'M ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ' C ' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1));
        var draw = clamp((0.2 + lock * 0.8) * spawn, 0, 1);
        path.style.setProperty('--path-offset', (1 - draw).toFixed(3));
        var pathOpacity = spawn * (0.16 + lock * 0.58 + (active ? 0.18 : 0) + returnProgress * 0.18);
        if (detached) pathOpacity *= 0.75;
        path.style.setProperty('--path-opacity', pathOpacity.toFixed(3));
      }
    }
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
    if (lastThird >= 0 && currentThird !== lastThird) { spawnShockwave(currentThird === 1); }
    lastThird = currentThird;

    // Camera params
    var prog  = scrollProg / 2;
    var rx    = Math.sin(prog * Math.PI) * 0.3;
    var ry    = scrollProg * 1.5 * Math.PI;
    var rz    = scrollProg * 0.3;
    var zoom  = Math.sin(prog * Math.PI) * -40;
    // Layered camera breathing: slow sway + faster harmonic
    var driftX = Math.sin(time * 0.13) * 0.08 + Math.sin(time * 0.31 + 1.1) * 0.025;
    var driftY = Math.cos(time * 0.11) * 0.08 + Math.cos(time * 0.27 + 0.7) * 0.025;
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
      tx += Math.sin(time * p.driftFx + p.driftPx) * p.driftAx;
      ty += Math.sin(time * p.driftFy + p.driftPy) * p.driftAy;
      tz += Math.cos(time * p.driftFz + p.driftPz) * p.driftAz;
      p.vx += (tx - p.x) * 0.015;  p.vy += (ty - p.y) * 0.015;  p.vz += (tz - p.z) * 0.015;
      p.vx *= 0.92; p.vy *= 0.92; p.vz *= 0.92;
      p.x  += p.vx * 0.4; p.y += p.vy * 0.4; p.z += p.vz * 0.4;
    }

    // Trail fill (NO clearRect)
    ctx.fillStyle = 'rgba(5,5,8,0.25)';
    ctx.fillRect(0, 0, W, H);

    // Center ambient glow
    var cg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.4);
    cg.addColorStop(0, 'rgba(10,20,60,0.12)');
    cg.addColorStop(1, 'transparent');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, W, H);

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
      screen.push({ sx: W / 2 + v[0] * sc, sy: H / 2 + v[1] * sc, scale: sc, z: z, idx: i });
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
          var al = (1 - d / MAX_D) * (sa.scale + sb.scale) * 0.5 * 0.25;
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
      var r     = Math.max(0.4, p.baseR * pulse * sp.scale);
      var al    = Math.min(1, sp.scale * 1.5);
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

    // Screen flash
    if (screenFlash > 0.001) {
      ctx.fillStyle = 'rgba(255,255,255,' + screenFlash + ')';
      ctx.fillRect(0, 0, W, H);
      screenFlash *= 0.94;
    }

    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

  // ===== NAV VISIBILITY =====================================
  var nav = document.getElementById('nav');
  window.addEventListener('scroll', function () {
    nav.classList.toggle('visible', window.scrollY > window.innerHeight * 0.5);
  }, { passive: true });

  // ===== TYPED TAGLINE ======================================
  var typedEl = document.getElementById('hero-typed');
  var phrases = [
    'Building AI systems that reason, not just retrieve.',
    'Teaching machines to improve their own knowledge and context.',
    'Agents that rewrite their own playbook. That\u2019s the frontier.',
    'Turning data into decisions across Asia Pacific.',
    'Patent holder. MIT-credentialed. Economist-featured.',
    'Engineer to Architect to Analyst to Scientist to AI.',
    'Leading 30 data scientists across 12 markets.'
  ];

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  async function typedLoop() {
    if (!typedEl) return;
    var idx = 0;
    while (true) {
      var text = phrases[idx];
      for (var i = 0; i <= text.length; i++) { typedEl.textContent = text.slice(0, i); await sleep(45); }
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

  // ===== CARD TILT ==========================================
  document.querySelectorAll('.project-card').forEach(function (el) {
    el.addEventListener('mousemove', function (e) {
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