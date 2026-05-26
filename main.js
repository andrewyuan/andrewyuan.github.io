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
      var r     = Math.random() * 40;
      var theta = Math.random() * 2 * Math.PI;
      var phi   = Math.acos(2 * Math.random() - 1);
      return [
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta) * 0.15,
        r * Math.cos(phi)
      ];
    }
    var t      = (i - N * 0.15) / (N * 0.85);
    var arm    = i % 2;
    var angle  = t * 4 * Math.PI + arm * Math.PI;
    var radius = 40 + t * 210;
    return [
      radius * Math.cos(angle) + (Math.random() - 0.5) * 25,
      (Math.random() - 0.5) * radius * 0.15,
      radius * Math.sin(angle) + (Math.random() - 0.5) * 25
    ];
  }

  var particles = [];
  for (var k = 0; k < N; k++) {
    var t0 = nebulaTarget();
    var t1 = sphereTarget(k);
    var t2 = galaxyTarget(k);
    particles.push({
      x: t0[0], y: t0[1], z: t0[2],
      vx: 0, vy: 0, vz: 0,
      px: 0, py: 0,
      targets: [t0, t1, t2],
      layer:  Math.random(),
      baseR:  0.8 + Math.random() * 1.2,
      phase:  Math.random() * Math.PI * 2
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

  var shockwaves   = [];
  var screenFlash  = 0;
  var lastThird    = -1;
  var time         = 0;
  var scrollProg   = 0;

  function spawnShockwave() {
    shockwaves.push({ radius: 0, speed: 8, maxRadius: Math.max(W, H) * 0.7 });
    screenFlash = 0.3;
  }

  window.addEventListener('scroll', function () {
    var maxScroll = document.body.scrollHeight - window.innerHeight;
    scrollProg = maxScroll > 0 ? (window.scrollY / maxScroll) * 2 : 0;
  }, { passive: true });

  function render() {
    time += 0.016;

    // Shockwave at morph boundary
    var currentThird = Math.floor(scrollProg);
    if (lastThird >= 0 && currentThird !== lastThird) { spawnShockwave(); }
    lastThird = currentThird;

    // Camera params
    var prog  = scrollProg / 2;
    var rx    = Math.sin(prog * Math.PI) * 0.3;
    var ry    = scrollProg * 1.5 * Math.PI;
    var rz    = scrollProg * 0.3;
    var zoom  = Math.sin(prog * Math.PI) * -40;
    var driftX = Math.sin(time * 0.3) * 0.015;
    var driftY = Math.cos(time * 0.2) * 0.01;

    // Morph targets
    var seg   = Math.min(Math.floor(scrollProg), 1);
    var blend = easeInOut(Math.min(scrollProg - seg, 1));

    // Spring physics
    for (var i = 0; i < N; i++) {
      var p  = particles[i];
      var aa = p.targets[seg];
      var bb = p.targets[seg + 1];
      var tx = aa[0] + (bb[0] - aa[0]) * blend;
      var ty = aa[1] + (bb[1] - aa[1]) * blend;
      var tz = aa[2] + (bb[2] - aa[2]) * blend;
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
      var v = rotX(p.x, p.y, p.z, rx + driftX);
      v = rotY(v[0], v[1], v[2], ry + driftY);
      v = rotZ(v[0], v[1], v[2], rz);
      var z  = v[2] + zoom;
      var fz = FOCAL + z;
      var sc = fz > 1 ? FOCAL / fz : 0;
      screen.push({ sx: W / 2 + v[0] * sc, sy: H / 2 + v[1] * sc, scale: sc, z: z, idx: i });
    }
    screen.sort(function (a, b) { return a.z - b.z; });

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
          ctx.strokeStyle = 'rgba(74,158,255,' + al + ')';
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
          ctx.beginPath();
          ctx.moveTo(p.px, p.py);
          ctx.lineTo(sp.sx, sp.sy);
          ctx.strokeStyle = 'rgba(74,158,255,' + (Math.min(0.4, td * 0.02) * al) + ')';
          ctx.lineWidth   = r * 0.5;
          ctx.stroke();
        }
      }

      // Foreground glow halo
      if (p.layer > 0.6 && r > 0.8) {
        var grd = ctx.createRadialGradient(sp.sx, sp.sy, 0, sp.sx, sp.sy, r * 4);
        grd.addColorStop(0, 'rgba(74,158,255,' + (0.15 * al) + ')');
        grd.addColorStop(1, 'transparent');
        ctx.beginPath();
        ctx.arc(sp.sx, sp.sy, r * 4, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();
      }

      // Particle dot
      var br = Math.round(100 + df * 155);
      ctx.beginPath();
      ctx.arc(sp.sx, sp.sy, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(' + br + ',' + (br + 40) + ',255,' + (al * 0.9) + ')';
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

    // Shockwave rings
    for (var sw = shockwaves.length - 1; sw >= 0; sw--) {
      var s = shockwaves[sw];
      s.speed  *= 0.995;
      s.radius += s.speed;
      var swa = 1 - s.radius / s.maxRadius;
      if (swa <= 0) { shockwaves.splice(sw, 1); continue; }
      ctx.beginPath(); ctx.arc(W / 2, H / 2, s.radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(74,158,255,' + (swa * 0.8) + ')'; ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H / 2, s.radius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(74,158,255,' + (swa * 0.2) + ')'; ctx.lineWidth = 8; ctx.stroke();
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