/* The places: each family place as a paper relief model, with old maps laid over the real ground.
   Data is in data/places.js, loaded the first time the view opens. Uses three.js r128, already on the page.
   World units: the model is 10 units across. y is up, x is east, z is south. */
(function () {
  'use strict';
  var P = window.PAPER = {};
  var S = 10, BASE = 0.32, MR = 6378137;
  var started = false, running = false, failed = false, raf = 0, dirty = true;
  var el, cv, lab, card, renderer, scene, camera, top, sides, shadow, stems;
  var place = null, grid = null, maxE = 1, rise = 1, riseT0 = 0, mixT0 = 0, mixing = false;
  var texA, texB, texCache = {}, pins = [], sel = -1;
  var orb = { th: -0.5, ph: 0.92, d: 15.5, tth: -0.5, tph: 0.92, td: 15.5 }, idle = true;

  function $(s, r) { return (r || document).querySelector(s); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mx(lon) { return lon * Math.PI / 180 * MR; }
  function my(lat) { return Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * MR; }
  function uv(lat, lon) { var b = place.bbox; return [(mx(lon) - b[0]) / (b[2] - b[0]), (b[3] - my(lat)) / (b[3] - b[1])]; }
  function decode(d) {
    var s = atob(d.b), n = d.n * d.n, a = new Float32Array(n), k = d.hi - d.lo;
    for (var i = 0; i < n; i++) a[i] = d.lo + (s.charCodeAt(2 * i) | s.charCodeAt(2 * i + 1) << 8) / 65535 * k;
    return { n: d.n, v: a, lo: d.lo, hi: d.hi };
  }
  function hgt(u, v) {
    var n = grid.n, x = clamp(u, 0, 1) * (n - 1), y = clamp(v, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(x)), j = Math.min(n - 2, Math.floor(y)), fx = x - i, fy = y - j, a = grid.v, o = j * n + i;
    var m = a[o] * (1 - fx) * (1 - fy) + a[o + 1] * fx * (1 - fy) + a[o + n] * (1 - fx) * fy + a[o + n + 1] * fx * fy;
    return Math.pow(clamp((m - grid.lo) / Math.max(1, grid.hi - grid.lo), 0, 1), 0.9) * maxE * rise;
  }

  /* model height for the full span: true scale for mountains, raised for flat country so the shape shows. */
  function scaleFor(p, g) {
    var span = Math.max(1, g.hi - g.lo), truth = span / (2000 * p.km) * S, cap = S * 0.145;
    var e = Math.max(truth, cap * Math.tanh(truth * 5 / cap));
    return { e: e, x: e / truth };
  }

  var VS = 'varying vec2 vUv; varying vec3 vN; varying float vY; void main(){ vUv = uv; vN = normalize(normal); vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
  var FS_TOP = [
    'uniform sampler2D A; uniform sampler2D B; uniform float mixv; uniform vec3 sun; varying vec2 vUv; varying vec3 vN;',
    'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }',
    'void main(){ vec3 c = mix(texture2D(A, vUv).rgb, texture2D(B, vUv).rgb, mixv);',
    ' float l = max(dot(normalize(vN), normalize(sun)), 0.0); float k = 0.5 + 0.62 * l;',
    ' c = c * vec3(0.97, 0.95, 0.9) * k; c += (h(floor(vUv * 900.0)) - 0.5) * 0.03;',
    ' gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }'].join('\n');
  var FS_SIDE = [
    'uniform float top; varying vec3 vN; varying float vY; varying vec2 vUv;',
    'void main(){ float band = fract((vY + 1.0) * 7.0); float edge = smoothstep(0.0, 0.08, band) * smoothstep(1.0, 0.9, band);',
    ' vec3 paper = vec3(0.9, 0.87, 0.8); vec3 c = mix(paper * 0.72, paper, edge);',
    ' float l = 0.55 + 0.35 * max(dot(normalize(vN), normalize(vec3(-0.6, 0.5, 0.6))), 0.0);',
    ' gl_FragColor = vec4(c * l, 1.0); }'].join('\n');

  function blank() {
    var c = document.createElement('canvas'); c.width = c.height = 4; var g = c.getContext('2d'); g.fillStyle = '#e8e1d3'; g.fillRect(0, 0, 4, 4);
    return new THREE.CanvasTexture(c);
  }
  function loadTex(src, cb) {
    if (texCache[src]) { cb(texCache[src]); return; }
    new THREE.TextureLoader().load(src, function (t) { t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.minFilter = THREE.LinearMipmapLinearFilter; texCache[src] = t; cb(t); }, undefined, function () { cb(null); });
  }

  function start() {
    started = true;
    el = $('#pp'); cv = $('canvas', el); lab = $('.pp-labels', el); card = $('.pp-card', el);
    if (!window.THREE) { fail('The 3D library did not load, so the models are not shown.'); return; }
    try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { fail('This browser could not start WebGL, so the models are not shown.'); return; }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);

    var n = 161, geo = new THREE.PlaneGeometry(S, S, n - 1, n - 1); geo.rotateX(-Math.PI / 2);
    var blankT = blank();
    top = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS_TOP, uniforms: { A: { value: blankT }, B: { value: blankT }, mixv: { value: 1 }, sun: { value: new THREE.Vector3(-0.55, 0.75, -0.35) } } }));
    scene.add(top);
    sides = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS_SIDE, uniforms: { top: { value: 0 } }, side: THREE.DoubleSide }));
    scene.add(sides);

    var sc = document.createElement('canvas'); sc.width = sc.height = 128; var g = sc.getContext('2d'), rg = g.createRadialGradient(64, 64, 20, 64, 64, 64);
    rg.addColorStop(0, 'rgba(0,0,0,.6)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    shadow = new THREE.Mesh(new THREE.PlaneGeometry(S * 1.7, S * 1.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.set(0.5, -BASE - 0.01, 0.6); scene.add(shadow);
    stems = new THREE.Group(); scene.add(stems);

    controls();
    if (el.clientWidth < 600) { el.classList.add('pp-min'); $('#pp-tog').textContent = 'Show'; $('#pp-tog').setAttribute('aria-expanded', 'false'); }
    window.addEventListener('resize', function () { dirty = true; });
    $('.pp-zoom', el).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; orb.td = clamp(orb.td * (b.dataset.z === 'in' ? 0.8 : 1.25), 7, 30); idle = false; kick(); });
    $('.pp-eras', el).addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) era(+b.dataset.i); });
    $('#pp-pick').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pick(b.dataset.id); });
    $('#pp-back').addEventListener('click', P.back);
    $('#pp-tog').addEventListener('click', function () { var m = el.classList.toggle('pp-min'); this.textContent = m ? 'Show' : 'Hide'; this.setAttribute('aria-expanded', String(!m)); });
    lab.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pin(+b.dataset.i); });

    var s = document.createElement('script'); s.src = 'data/places.js';
    s.onload = function () { buildPicker(); pick(window.PLACES[0].id); };
    s.onerror = function () { fail('The map data did not load. Try reloading the page.'); };
    document.body.appendChild(s);
  }

  function fail(msg) { failed = true; var f = $('.pp-fail', el); f.textContent = msg; f.hidden = false; }

  function buildPicker() {
    var L = { berget: 'The Berget line', fylling: 'The Fylling line' };
    $('#pp-pick').innerHTML = ['berget', 'fylling'].map(function (k) {
      return '<div class="pp-row"><span class="mono">' + L[k] + '</span><div>' + window.PLACES.filter(function (p) { return p.line === k; }).map(function (p) {
        return '<button type="button" data-id="' + p.id + '" aria-pressed="false">' + esc(p.short) + '<small>' + esc(p.years) + '</small></button>';
      }).join('') + '</div></div>';
    }).join('');
  }

  function pick(id) {
    var p = window.PLACES.filter(function (q) { return q.id === id; })[0]; if (!p || p === place) return;
    place = p; grid = decode(p.dem); var sc = scaleFor(p, grid); maxE = sc.e; sel = -1;
    document.querySelectorAll('#pp-pick button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.id === id)); });
    $('.pp-eras', el).innerHTML = p.maps.map(function (m, i) { return '<button type="button" data-i="' + i + '" aria-pressed="false">' + esc(m[0]) + '</button>'; }).join('');
    $('#pp-x').textContent = sc.x < 1.15 ? 'Heights true to scale' : 'Heights raised ' + (sc.x < 3 ? sc.x.toFixed(1) : Math.round(sc.x)) + ' times so the shape shows';
    texA = texB = null; top.material.uniforms.mixv.value = 1;
    era(0, true);
    pins = p.pins.map(function (q) { var t = uv(q[1], q[2]); return { n: q[0], u: t[0], v: t[1], t: q[3], go: q[4] }; });
    lab.innerHTML = pins.map(function (q, i) { return '<button type="button" data-i="' + i + '"><span>' + esc(q.n) + '</span></button>'; }).join('');
    showPlace();
    rise = 0.02; riseT0 = performance.now();
    orb.th = orb.tth - 0.6; orb.d = orb.td + 6; idle = true;
    kick();
  }

  function showPlace() {
    var p = place;
    $('#pp-step').textContent = p.where + ' · ' + p.years;
    $('#pp-h').textContent = p.name;
    $('#pp-p').textContent = p.text;
    $('#pp-go').innerHTML = p.more.map(function (m) { return '<a href="#' + m[0] + '">' + esc(m[1]) + ' →</a>'; }).join('');
    $('#pp-back').hidden = true;
    lab.querySelectorAll('button').forEach(function (b) { b.classList.remove('on'); });
  }
  function pin(i) {
    if (sel === i) { sel = -1; showPlace(); return; }
    sel = i; var q = pins[i];
    $('#pp-step').textContent = place.name;
    $('#pp-h').textContent = q.n; $('#pp-p').textContent = q.t;
    $('#pp-go').innerHTML = q.go ? '<a href="#' + q.go + '">Read more →</a>' : '';
    $('#pp-back').hidden = false;
    lab.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', +b.dataset.i === i); });
    if (el.classList.contains('pp-min')) $('#pp-tog').click();
  }
  P.back = function () { sel = -1; showPlace(); };

  function era(i, first) {
    var m = place.maps[i], me = place;
    $('.pp-eras', el).querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.i === i)); });
    el.classList.add('pp-busy');
    loadTex(m[1], function (t) {
      if (place !== me) return; el.classList.remove('pp-busy'); if (!t) return;
      var u = top.material.uniforms;
      if (first || !texB) { u.A.value = t; u.B.value = t; u.mixv.value = 1; texB = t; }
      else { u.A.value = texB; u.B.value = t; texB = t; u.mixv.value = 0; mixing = true; mixT0 = performance.now(); }
      kick();
    });
  }

  function rebuild() {
    var g = top.geometry, pos = g.attributes.position, n = 161, i, j;
    for (j = 0; j < n; j++) for (i = 0; i < n; i++) pos.setY(j * n + i, hgt(i / (n - 1), j / (n - 1)));
    pos.needsUpdate = true; g.computeVertexNormals();
    /* the four paper walls, from the edge of the ground down to the base */
    var P2 = [], N = [], U = [], h = S / 2, edges = [[0, 0, 1, 0, 0, 0, -1], [1, 0, 1, 1, 1, 0, 0], [1, 1, 0, 1, 0, 0, 1], [0, 1, 0, 0, -1, 0, 0]];
    edges.forEach(function (e) {
      for (var k = 0; k < n - 1; k++) {
        var a = k / (n - 1), b = (k + 1) / (n - 1);
        var u0 = e[0] + (e[2] - e[0]) * a, v0 = e[1] + (e[3] - e[1]) * a, u1 = e[0] + (e[2] - e[0]) * b, v1 = e[1] + (e[3] - e[1]) * b;
        var x0 = u0 * S - h, z0 = v0 * S - h, x1 = u1 * S - h, z1 = v1 * S - h, y0 = hgt(u0, v0), y1 = hgt(u1, v1), yb = -BASE;
        P2.push(x0, y0, z0, x0, yb, z0, x1, y1, z1, x1, y1, z1, x0, yb, z0, x1, yb, z1);
        for (var q = 0; q < 6; q++) { N.push(e[4], e[5], e[6]); U.push(0, 0); }
      }
    });
    var sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    sides.geometry.dispose(); sides.geometry = sg;
    while (stems.children.length) { var c = stems.children.pop(); c.geometry.dispose(); }
    pins.forEach(function (q) {
      var y = hgt(q.u, q.v), x = q.u * S - h, z = q.v * S - h;
      var lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 0.7, z)]);
      stems.add(new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0x15191c, transparent: true, opacity: 0.75 })));
      q.top = new THREE.Vector3(x, y + 0.7, z);
    });
  }

  function controls() {
    var pts = {}, last = null, pinch = 0;
    function count() { return Object.keys(pts).length; }
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); pts[e.pointerId] = [e.clientX, e.clientY]; idle = false; });
    cv.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      var p = pts[e.pointerId], dx = e.clientX - p[0], dy = e.clientY - p[1]; pts[e.pointerId] = [e.clientX, e.clientY];
      if (count() === 1) { orb.tth -= dx * 0.006; orb.tph = clamp(orb.tph - dy * 0.005, 0.25, 1.38); }
      else if (count() === 2) { var k = Object.keys(pts), a = pts[k[0]], b = pts[k[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) orb.td = clamp(orb.td * pinch / d, 7, 30); pinch = d; }
      kick();
    });
    function up(e) { delete pts[e.pointerId]; pinch = 0; }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', function (e) { e.preventDefault(); idle = false; orb.td = clamp(orb.td * Math.exp(e.deltaY * 0.0012), 7, 30); kick(); }, { passive: false });
  }

  function size() {
    var w = el.clientWidth, h = el.clientHeight;
    if (cv.width !== Math.round(w * renderer.getPixelRatio()) || cv.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  }

  function frame(t) {
    raf = 0; if (!running || failed) return;
    var moving = false;
    if (rise < 1) { var r = clamp((t - riseT0) / 1100, 0, 1); rise = 0.02 + 0.98 * (1 - Math.pow(1 - r, 3)); rebuild(); moving = true; }
    else if (dirty === 'geo') rebuild();
    if (mixing) { var m = clamp((t - mixT0) / 700, 0, 1); top.material.uniforms.mixv.value = m; if (m >= 1) mixing = false; moving = true; }
    if (idle) { orb.tth += 0.0009; moving = true; }
    var e = 0.09;
    orb.th += (orb.tth - orb.th) * e; orb.ph += (orb.tph - orb.ph) * e; orb.d += (orb.td - orb.d) * e;
    if (Math.abs(orb.tth - orb.th) + Math.abs(orb.tph - orb.ph) + Math.abs(orb.td - orb.d) > 0.0005) moving = true;
    size();
    var sp = Math.sin(orb.ph);
    var dd = orb.d * Math.max(1, 1.25 / camera.aspect);
    camera.position.set(dd * sp * Math.sin(orb.th), dd * Math.cos(orb.ph), dd * sp * Math.cos(orb.th));
    camera.lookAt(0, maxE * 0.25, 0);
    renderer.render(scene, camera);
    labels();
    dirty = false;
    if (moving) raf = requestAnimationFrame(frame);
  }
  function labels() {
    var w = el.clientWidth, h = el.clientHeight, bs = lab.children, v = new THREE.Vector3();
    var L = [];
    pins.forEach(function (q, i) {
      var b = bs[i]; if (!b || !q.top) return;
      v.copy(q.top).project(camera);
      var x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h;
      if (!b._w) b._w = b.firstChild.offsetWidth || 90;
      L.push({ b: b, x: x, y: y, w: b._w, off: v.z > 1 || x < -40 || x > w + 40 || y < -20 || y > h + 20 });
    });
    /* nudge labels up so they do not sit on top of each other */
    L.sort(function (a, c) { return c.y - a.y; });
    L.forEach(function (a, i) {
      for (var k = 0; k < i; k++) { var c = L[k]; if (Math.abs(a.x - c.x) < (a.w + c.w) / 2 + 4 && Math.abs(a.y - c.y) < 28) a.y = c.y - 28; }
      a.b.style.transform = 'translate(' + a.x.toFixed(1) + 'px,' + a.y.toFixed(1) + 'px)'; a.b.style.visibility = a.off ? 'hidden' : '';
    });
  }
  function kick() { if (running && !raf) raf = requestAnimationFrame(frame); }

  P.show = function (on) {
    if (on && !started) start();
    running = on && !failed;
    if (running) kick();
  };
})();
