/* Original procedural first-person gun models. window.ZGuns.build(id) -> THREE.Group
   Metres, barrel to -Z, up +Y, right +X, origin at the grip top. Fictional designs only. */
(function () {
  'use strict';
  var texCache = {};

  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; }

  // Greyscale surface textures, multiplied over the material colour.
  function grain(kind) {
    if (texCache[kind]) return texCache[kind];
    var S = 256, c = document.createElement('canvas'), g = c.getContext('2d'), r = rng(kind.length * 977 + kind.charCodeAt(0)), i, x, y, v;
    c.width = c.height = S;
    g.fillStyle = '#dedede'; g.fillRect(0, 0, S, S);
    function dot(n, a, b, size, alpha) {
      for (i = 0; i < n; i++) { v = a + r() * (b - a) | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + alpha + ')'; g.fillRect(r() * S, r() * S, size, size); }
    }
    function streak(n, a, b, alpha, len) {
      for (i = 0; i < n; i++) { v = a + r() * (b - a) | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + alpha + ')'; g.fillRect(r() * S - 20, r() * S, len * (0.4 + r()), 1); }
    }
    if (kind === 'metal') { streak(900, 150, 255, 0.16, 70); dot(1500, 140, 255, 1, 0.25); }
    else if (kind === 'poly') { dot(9000, 120, 255, 1, 0.3); dot(1200, 150, 255, 2, 0.18); }
    else if (kind === 'grip') { for (y = 0; y < S; y += 8) for (x = 0; x < S; x += 8) { g.fillStyle = 'rgba(70,70,70,.55)'; g.fillRect(x + ((y / 8) % 2) * 4, y, 4, 4); } dot(3000, 100, 255, 1, 0.25); }
    else if (kind === 'wood') {
      for (y = 0; y < S; y++) {
        v = 175 + 45 * Math.sin(y * 0.19 + 2 * Math.sin(y * 0.05)) + r() * 25 | 0;
        g.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',.7)'; g.beginPath();
        for (x = 0; x <= S; x += 16) g.lineTo(x, y + 3 * Math.sin(x / S * Math.PI * 2 + y * 0.03));
        g.stroke();
      }
      streak(500, 60, 130, 0.25, 26);
    } else if (kind === 'worn') {
      for (i = 0; i < 90; i++) {
        v = r() < 0.6 ? 110 : 245; g.fillStyle = 'rgba(' + v + ',' + (v * 0.93 | 0) + ',' + (v * 0.85 | 0) + ',' + (0.08 + r() * 0.16) + ')';
        x = r() * S; y = r() * S; g.beginPath();
        for (var k = 0; k < 9; k++) { var q = 4 + r() * 14; g.lineTo(x + Math.cos(k * 0.7) * q, y + Math.sin(k * 0.7) * q); }
        g.fill();
      }
      dot(2600, 70, 255, 1, 0.35); streak(80, 80, 255, 0.3, 24);
    } else if (kind === 'cord') { for (x = 0; x < S; x += 16) { var gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#666'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(1, '#666'); g.fillStyle = gr; g.fillRect(x, 0, 16, S); } dot(5000, 90, 230, 1, 0.3); }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.encoding = THREE.sRGBEncoding;
    return (texCache[kind] = t);
  }

  function Builder(palette) { this.pal = palette; this.parts = {}; }
  var P = Builder.prototype;

  // Path with rounded corners. pts: [a, b, radius?]
  function trace(path, pts, R) {
    var n = pts.length;
    for (var i = 0; i < n; i++) {
      var a = pts[(i + n - 1) % n], c = pts[i], b = pts[(i + 1) % n], r = c[2] === undefined ? R : c[2];
      var la = Math.hypot(a[0] - c[0], a[1] - c[1]), lb = Math.hypot(b[0] - c[0], b[1] - c[1]);
      r = Math.min(r, la * 0.48, lb * 0.48);
      var p = [c[0] + (a[0] - c[0]) / la * r, c[1] + (a[1] - c[1]) / la * r];
      if (i) path.lineTo(p[0], p[1]); else path.moveTo(p[0], p[1]);
      if (r > 1e-6) path.quadraticCurveTo(c[0], c[1], c[0] + (b[0] - c[0]) / lb * r, c[1] + (b[1] - c[1]) / lb * r);
    }
    path.closePath(); return path;
  }

  // Outer outlines must be counter-clockwise or ExtrudeGeometry bevels the holes the wrong way.
  function ccw(p) { var a = 0; for (var i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a < 0 ? p.slice().reverse() : p; }

  // Store geometry under a material, with creased normals (if asked), box-projected UVs and edge wear.
  P.add = function (mat, geo, crease) {
    var g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position.array, n = p.length, i, j, k;
    var nor = crease ? new Float32Array(n) : g.attributes.normal.array, fn = new Float32Array(n), map = {}, key;
    for (i = 0; i < n; i += 9) {
      var ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (!crease && nx * nor[i] + ny * nor[i + 1] + nz * nor[i + 2] < 0) {   // keep winding in step with normals
        for (k = 0; k < 3; k++) { var t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; t = nor[i + 3 + k]; nor[i + 3 + k] = nor[i + 6 + k]; nor[i + 6 + k] = t; }
        nx = -nx; ny = -ny; nz = -nz;
      }
      for (j = 0; j < 9; j += 3) {
        fn[i + j] = nx; fn[i + j + 1] = ny; fn[i + j + 2] = nz;
        if (crease) { key = Math.round(p[i + j] * 2e4) + ',' + Math.round(p[i + j + 1] * 2e4) + ',' + Math.round(p[i + j + 2] * 2e4); (map[key] || (map[key] = [])).push(i + j); }
      }
    }
    if (crease) for (key in map) {
      var L = map[key];
      for (i = 0; i < L.length; i++) {
        var a = L[i], la = Math.hypot(fn[a], fn[a + 1], fn[a + 2]) || 1e-20, sx = 0, sy = 0, sz = 0;
        for (j = 0; j < L.length; j++) {
          var b = L[j], lb = Math.hypot(fn[b], fn[b + 1], fn[b + 2]) || 1e-20;
          if ((fn[a] * fn[b] + fn[a + 1] * fn[b + 1] + fn[a + 2] * fn[b + 2]) / la / lb > 0.8) { sx += fn[b]; sy += fn[b + 1]; sz += fn[b + 2]; }
        }
        var ls = Math.hypot(sx, sy, sz) || 1; nor[a] = sx / ls; nor[a + 1] = sy / ls; nor[a + 2] = sz / ls;
      }
    }
    var uv = new Float32Array(n / 3 * 2), col = new Float32Array(n), s = this.pal[mat].uv || 8;
    for (i = 0; i < n; i += 9) {
      var ax = Math.abs(fn[i]), ay = Math.abs(fn[i + 1]), az = Math.abs(fn[i + 2]), l = Math.hypot(ax, ay, az) || 1;
      var wear = crease && ax / l > 0.3 && ax / l < 0.95 ? 1.4 : 1;
      wear *= 0.88 + 0.12 * fn[i + 1] / l;
      for (j = i; j < i + 9; j += 3) {
        var q = j / 3 * 2;
        if (az > ax && az > ay) { uv[q] = p[j] * s; uv[q + 1] = p[j + 1] * s; } else { uv[q] = -p[j + 2] * s; uv[q + 1] = (ax > ay ? p[j + 1] : p[j]) * s; }
        col[j] = col[j + 1] = col[j + 2] = wear;
      }
    }
    (this.parts[mat] || (this.parts[mat] = [])).push({ p: p, n: nor, u: uv, c: col });
  };

  // Side profile [forward, up] extruded across X, centred on o.x
  P.ext = function (mat, pts, w, o) {
    o = o || {};
    var sh = trace(new THREE.Shape(), ccw(pts), o.r === undefined ? 0.004 : o.r), b = Math.min(o.bev === undefined ? 0.0025 : o.bev, w * 0.45);
    (o.holes || []).forEach(function (h) { sh.holes.push(trace(new THREE.Path(), h, o.hr === undefined ? 0.004 : o.hr)); });
    var g = new THREE.ExtrudeGeometry(sh, { depth: w - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: o.bs || 2, curveSegments: o.cs || 4 });
    g.translate(0, 0, -(w - 2 * b) / 2); g.rotateY(Math.PI / 2); g.translate(o.x || 0, 0, 0);
    this.add(mat, g, true);
  };
  // Cross-section [x, y] extruded from f0 to f1
  P.prof = function (mat, pts, f0, f1, o) {
    o = o || {};
    var b = o.bev === undefined ? 0.002 : o.bev, sh = trace(new THREE.Shape(), ccw(pts), o.r === undefined ? 0.003 : o.r);
    (o.holes || []).forEach(function (h) { sh.holes.push(trace(new THREE.Path(), h, o.hr || 0.002)); });
    var g = new THREE.ExtrudeGeometry(sh, { depth: f1 - f0 - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -f1 + b); this.add(mat, g, true);
  };
  // Block f0..f1, y0..y1, width w; sh shears the top forward
  P.box = function (mat, f0, f1, y0, y1, w, o) {
    o = o || {}; var s = o.sh || 0;
    this.ext(mat, [[f0, y0], [f1, y0], [f1 + s, y1], [f0 + s, y1]], w, { x: o.x, r: o.r || 0, bev: o.bev === undefined ? 0.0012 : o.bev, bs: 1 });
  };
  // Turned part: profile [forward, radius] about an axis at (x,y). axis 'x' turns it sideways.
  P.turn = function (mat, prof, y, x, o) {
    o = o || {};
    var N = o.seg || 20, pos = [], nor = [], i, k;
    for (i = 0; i + 1 < prof.length; i++) {
      var a = prof[i], b = prof[i + 1], df = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(df, dr); if (!l) continue;
      var nr = df / l, nf = -dr / l;
      for (k = 0; k < N; k++) {
        var t0 = k / N * 6.283185, t1 = (k + 1) / N * 6.283185, c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
        var V = [[a, c0, s0], [b, c0, s0], [b, c1, s1], [a, c0, s0], [b, c1, s1], [a, c1, s1]];
        for (var m = 0; m < 6; m++) {
          var v = V[m]; pos.push(v[0][1] * v[1], v[0][1] * v[2], -v[0][0]); nor.push(nr * v[1], nr * v[2], -nf);
        }
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (o.side) { g.rotateY(-o.side * Math.PI / 2); g.translate(x || 0, y, -(o.f || 0)); }
    else { if (o.pitch) g.rotateX(o.pitch); g.translate(x || 0, y, -(o.f || 0)); }
    this.add(mat, g, !!o.flat);
  };
  P.tube = function (mat, f0, f1, y, x, r, o) { var c = Math.min(0.0012, r * 0.3); this.turn(mat, [[f0, 0], [f0, r - c], [f0 + c, r], [f1 - c, r], [f1, r - c], [f1, 0]], y, x, o); };
  // Barrel with a visible bore at the end
  P.barrel = function (mat, prof, y, x) {
    var e = prof[prof.length - 1], b = Math.min(0.0045, e[1] * 0.55);
    this.turn(mat, [[prof[0][0], 0]].concat(prof, [[e[0], b], [e[0] - 0.02, b]]), y, x);
    this.turn('dark', [[e[0] - 0.019, b], [e[0] - 0.019, 0]], y, x);
  };
  // Screw / pin on a side face; side = +1 right, -1 left
  P.pin = function (mat, f, y, x, side, r) {
    this.turn(mat, [[0, r], [0.001, r], [0.0016, r * 0.8], [0.0016, 0]], y, side * x, { side: side, f: f, seg: 14 });
    this.turn('dark', [[0.0014, r * 0.45], [0.0019, r * 0.45], [0.0019, 0]], y, side * x, { side: side, f: f, seg: 6 });
  };
  P.pins = function (mat, list, x, r) { var s = this; list.forEach(function (q) { s.pin(mat, q[0], q[1], x, 1, q[2] || r); s.pin(mat, q[0], q[1], x, -1, q[2] || r); }); };
  P.wire = function (mat, pts, r, o) {
    o = o || {};
    var c = new THREE.CatmullRomCurve3(pts.map(function (q) { return new THREE.Vector3(q[2] || 0, q[1], -q[0]); }), !!o.closed, 'catmullrom', o.t === undefined ? 0.35 : o.t);
    this.add(mat, new THREE.TubeGeometry(c, o.n || pts.length * 5, r, o.seg || 10, !!o.closed), false);
  };
  // Notched accessory rail
  P.rail = function (mat, f0, f1, y, w, h, pitch) {
    var pts = [[f0, y], [f1, y]], n = Math.floor((f1 - f0) / pitch), i, f;
    for (i = 0; i < n; i++) { f = f1 - i * pitch; pts.push([f, y + h], [f - pitch * 0.55, y + h], [f - pitch * 0.62, y + h * 0.45], [f - pitch * 0.96, y + h * 0.45]); }
    pts.push([f0, y + h * 0.45]);
    this.ext(mat, pts, w, { r: 0, bev: 0.001, bs: 1 });
  };
  // Magazine following an arc. a0,a1 = forward lean at top and bottom. Returns strip(mat,u0,u1,t0,t1,w)
  P.mag = function (mat, f, y, w, len, a0, a1, th, o) {
    o = o || {}; var self = this;
    function at(t, u) {
      var F = f, Y = y, N = 24, i, a; for (i = 0; i < N; i++) { a = a0 + (a1 - a0) * (i + 0.5) / N * t; F += Math.sin(a) * len * t / N; Y -= Math.cos(a) * len * t / N; }
      a = a0 + (a1 - a0) * t; return [F + Math.cos(a) * u * w, Y + Math.sin(a) * u * w];
    }
    function strip(m, u0, u1, t0, t1, wd, op) {
      var n = a0 === a1 ? 1 : Math.max(1, Math.round(9 * (t1 - t0))), pts = [], i, q;
      for (i = 0; i <= n; i++) { q = at(t0 + (t1 - t0) * i / n, u1); if (i && i < n) q.push(0); pts.push(q); }
      for (i = n; i >= 0; i--) { q = at(t0 + (t1 - t0) * i / n, u0); if (i && i < n) q.push(0); pts.push(q); }
      self.ext(m, pts, wd, op || { r: 0.002, bev: 0.0015, bs: 1 });
    }
    strip(mat, -0.5, 0.5, 0, 1, th, { r: 0.004, bev: 0.004 });
    strip.at = at; return strip;
  };
  P.port = function (f0, f1, y0, y1, x, side, bolt) {
    var X = side * x;
    this.ext('metal2', [[f0 - 0.004, y0 - 0.004], [f1 + 0.004, y0 - 0.004], [f1 + 0.004, y1 + 0.004], [f0 - 0.004, y1 + 0.004]], 0.003, { x: X, bev: 0.0008, r: 0.003, bs: 1, holes: [[[f0, y0], [f0, y1], [f1, y1], [f1, y0]]], hr: 0.002 });
    this.box('dark', f0, f1, y0, y1, 0.001, { x: X, bev: 0 });
    this.box(bolt || 'steel', f0 + (f1 - f0) * 0.3, f1 - 0.002, y0 + 0.003, y1 - 0.003, 0.003, { x: X - side * 0.0007 });
  };
  P.guard = function (mat, pts, hole, w) { this.ext(mat, pts, w || 0.012, { holes: [hole], r: 0.008, hr: 0.007, bev: 0.002 }); };
  P.trigger = function (mat, f, y) { this.ext(mat, [[f - 0.006, y], [f + 0.007, y], [f + 0.004, y - 0.014], [f + 0.010, y - 0.029], [f + 0.006, y - 0.030], [f - 0.003, y - 0.016]], 0.007, { r: 0.004, bev: 0.0015 }); };
  P.grip = function (mat, f, y, rake, len, w, th, o) {
    o = o || {}; var s = Math.sin(rake), c = Math.cos(rake), self = this;
    function q(u, t, r) { return [f + u * w * c - s * t * len, y - u * w * s - c * t * len, r]; }
    this.ext(mat, [q(-0.62, -0.05, 0.004), q(-0.5, 0.12, 0.02), q(-0.56, 0.45, 0.03), q(-0.5, 0.8, 0.02), q(-0.58, 1, 0.006), q(0.5, 1.02, 0.006), q(0.42, 0.82, 0.015), q(0.52, 0.5, 0.02), q(0.4, 0.2, 0.012), q(0.55, -0.05, 0.004)], th, { bev: th * 0.3, bs: 3 });
    if (!o.plain) this.ext(o.panel || 'grip', [q(-0.36, 0.14), q(-0.4, 0.5), q(-0.36, 0.86), q(0.27, 0.86), q(0.32, 0.5), q(0.24, 0.16)], th + 0.0025, { r: 0.007, bev: 0.0015 });
    if (o.cap) this.ext(o.cap, [q(-0.62, 0.97), q(-0.62, 1.05), q(0.54, 1.07), q(0.54, 0.99)], th + 0.002, { r: 0.003 });
    if (o.pin) { var k = q(-0.04, 0.72); self.pins(o.pin, [k], th / 2 + 0.001, 0.0035); }
  };
  P.rear = function (mat, f, y, gap, h) {           // two ears, open top
    this.box(mat, f - 0.012, f + 0.012, y, y + 0.005, gap * 2 + 0.014);
    for (var s = -1; s < 2; s += 2) this.ext(mat, [[f - 0.007, y + 0.003], [f + 0.009, y + 0.003], [f + 0.003, y + h], [f - 0.006, y + h]], 0.005, { x: s * (gap + 0.003), r: 0.003, bev: 0.001 });
  };
  P.front = function (mat, f, y, h, dot) {
    this.ext(mat, [[f - 0.014, y], [f + 0.012, y], [f + 0.005, y + 0.006], [f - 0.006, y + 0.006]], 0.02, { r: 0.002, bev: 0.001 });
    this.box(mat, f - 0.003, f + 0.003, y + 0.004, y + h, 0.0035, { bev: 0.0006 });
    this.box(dot, f - 0.0042, f - 0.0028, y + h - 0.005, y + h - 0.0015, 0.0025, { bev: 0 });
  };
  P.finish = function (muzzle) {
    var grp = new THREE.Group(), tris = 0;
    for (var m in this.parts) {
      var L = this.parts[m], d = this.pal[m], n = 0, o = 0;
      L.forEach(function (e) { n += e.p.length / 3; });
      var p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3), u = new Float32Array(n * 2);
      L.forEach(function (e) { p.set(e.p, o * 3); nn.set(e.n, o * 3); c.set(e.c, o * 3); u.set(e.u, o * 2); o += e.p.length / 3; });
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
      var t = d.tex ? grain(d.tex) : null, mt = new THREE.MeshStandardMaterial({ color: new THREE.Color(d.c).convertSRGBToLinear(), roughness: d.r, metalness: d.m, vertexColors: true, map: t });
      if (t) { mt.bumpMap = t; mt.bumpScale = d.b === undefined ? 0.0004 : d.b; }
      var mesh = new THREE.Mesh(g, mt); mesh.name = m; mesh.castShadow = false; mesh.receiveShadow = false; grp.add(mesh); tris += n / 3;
    }
    grp.userData.muzzle = new THREE.Vector3(0, muzzle[1], -muzzle[0]); grp.userData.triangles = tris;
    return grp;
  };

  // Shared material language per set; each gun overrides its own colours.
  function set(base, over) { var o = {}, k; for (k in base) o[k] = Object.assign({}, base[k]); for (k in over) o[k].c = over[k]; return o; }
  var A = {   // clean machined metal, moulded shells, copper hardware
    metal: { c: '#4a5059', r: 0.42, m: 0.5, tex: 'metal' }, metal2: { c: '#3b4149', r: 0.5, m: 0.45, tex: 'metal' }, steel: { c: '#a9adb0', r: 0.3, m: 0.6, tex: 'metal' },
    shell: { c: '#5f6b66', r: 0.72, m: 0.05, tex: 'poly', uv: 14 }, grip: { c: '#2b2f31', r: 0.9, m: 0, tex: 'grip', uv: 14 }, dark: { c: '#0d0f11', r: 0.9, m: 0.1 }, accent: { c: '#c27a48', r: 0.38, m: 0.5, tex: 'metal' }
  };
  var B = {   // field-made: chipped paint, bare steel, timber, cord
    metal: { c: '#6b5c50', r: 0.7, m: 0.4, tex: 'worn' }, metal2: { c: '#433b36', r: 0.68, m: 0.45, tex: 'worn' }, steel: { c: '#a39d92', r: 0.45, m: 0.55, tex: 'worn' },
    shell: { c: '#7d5636', r: 0.75, m: 0, tex: 'wood', uv: 9, b: 0.0008 }, grip: { c: '#8f7b58', r: 0.95, m: 0, tex: 'cord', uv: 9, b: 0.0015 }, dark: { c: '#14100d', r: 0.95, m: 0.1 }, accent: { c: '#c39a4c', r: 0.42, m: 0.55, tex: 'metal' }
  };
  var C = {   // pale composite shells over navy frames, lime witness marks
    metal: { c: '#4a5674', r: 0.5, m: 0.4, tex: 'metal' }, metal2: { c: '#313a4e', r: 0.55, m: 0.35, tex: 'metal' }, steel: { c: '#b3bac2', r: 0.32, m: 0.55, tex: 'metal' },
    shell: { c: '#c3c6c2', r: 0.62, m: 0.02, tex: 'poly', uv: 14 }, grip: { c: '#232833', r: 0.92, m: 0, tex: 'grip', uv: 16 }, dark: { c: '#0b0e14', r: 0.9, m: 0.1 }, accent: { c: '#a9c23f', r: 0.55, m: 0.1 }
  };
  function slots(n, f, df, y0, y1, w, sh) { var a = []; for (var i = 0; i < n; i++) { var q = f + i * df; a.push([[q, y0], [q + sh, y1], [q + w + sh, y1], [q + w, y0]]); } return a; }
  function disc(f, y, r) { var a = []; for (var i = 0; i < 6; i++) a.push([f + r * 1.08 * Math.cos(i * 1.0472), y + r * 1.08 * Math.sin(i * 1.0472), r]); return a; }

  var guns = {
    marlow: function () {
      var b = new Builder(set(A, {})), s;
      // one-piece chassis running from butt to magazine
      b.ext('shell', [[-0.335, 0.056], [-0.335, -0.085], [-0.30, -0.092], [-0.19, -0.050, 0.03], [-0.10, -0.012, 0.03], [0.07, -0.014], [0.082, -0.036], [0.172, -0.030], [0.215, 0.012], [0.215, 0.03], [-0.05, 0.03], [-0.075, 0.056]], 0.04, { r: 0.008, bev: 0.007, bs: 3, holes: [[[-0.300, -0.052], [-0.286, 0.022], [-0.274, 0.022], [-0.288, -0.052]], [[-0.258, -0.036], [-0.247, 0.022], [-0.235, 0.022], [-0.246, -0.036]], [[-0.216, -0.020], [-0.208, 0.022], [-0.196, 0.022], [-0.204, -0.020]]], hr: 0.005 });
      b.ext('grip', [[-0.352, 0.06], [-0.334, 0.06], [-0.334, -0.09], [-0.356, -0.096]], 0.043, { r: 0.006, bev: 0.004 });
      b.box('metal2', -0.334, -0.328, -0.086, 0.057, 0.042);
      b.ext('metal2', [[-0.285, 0.054], [-0.275, 0.070], [-0.12, 0.070], [-0.10, 0.054]], 0.034, { r: 0.006, bev: 0.005 });
      // receiver
      b.ext('metal', [[-0.085, 0.024], [-0.085, 0.062], [-0.055, 0.079], [0.205, 0.079], [0.222, 0.062], [0.222, 0.018], [0.02, 0.018], [0.0, 0.024]], 0.050, { r: 0.004, bev: 0.007 });
      b.box('dark', -0.084, 0.221, 0.0525, 0.0535, 0.0505, { bev: 0 });
      b.port(0.075, 0.145, 0.040, 0.062, 0.0252, 1); b.box('metal2', -0.02, 0.15, 0.057, 0.069, 0.003, { x: -0.0255 }); b.box('dark', 0.0, 0.145, 0.060, 0.065, 0.0035, { x: -0.0258, bev: 0 });
      b.turn('accent', [[0, 0.004], [0.006, 0.004], [0.007, 0.007], [0.024, 0.0075], [0.026, 0.006], [0.026, 0]], 0.0625, -0.026, { side: -1, f: 0.13 });
      b.pins('accent', [[-0.065, 0.040], [0.045, 0.030], [0.195, 0.032]], 0.025, 0.0048); b.pins('metal2', [[-0.02, 0.008], [0.055, 0.004]], 0.020, 0.004);
      b.box('metal2', -0.045, -0.015, 0.031, 0.037, 0.005, { x: -0.026, sh: 0.004 }); b.box('metal2', -0.045, -0.015, 0.031, 0.037, 0.005, { x: 0.026, sh: 0.004 });
      // raised spine with windows
      b.ext('metal2', [[-0.05, 0.077], [-0.03, 0.096], [0.375, 0.096], [0.43, 0.062], [0.40, 0.055], [0.36, 0.077]], 0.017, { r: 0.004, bev: 0.002, holes: slots(8, 0.0, 0.045, 0.081, 0.090, 0.030, 0.004), hr: 0.003 });
      // handguard with raked slots
      b.ext('shell', [[0.222, 0.068], [0.385, 0.066], [0.412, 0.048], [0.396, 0.010], [0.24, 0.004], [0.222, 0.012]], 0.048, { r: 0.006, bev: 0.006, bs: 3, holes: slots(5, 0.238, 0.030, 0.026, 0.050, 0.007, 0.010), hr: 0.003 });
      b.tube('metal2', 0.22, 0.39, 0.038, 0, 0.0135); b.box('accent', 0.226, 0.231, 0.008, 0.066, 0.0490);
      b.barrel('metal', [[0.2, 0.0105], [0.44, 0.0105], [0.445, 0.0088], [0.50, 0.0088]], 0.038, 0);
      b.turn('metal2', [[0.418, 0.0105], [0.418, 0.016], [0.436, 0.016], [0.438, 0.0105]], 0.038, 0);
      // square ported brake
      b.ext('metal2', [[0.482, 0.022], [0.482, 0.054], [0.555, 0.054], [0.560, 0.049], [0.560, 0.027], [0.555, 0.022]], 0.028, { r: 0.002, bev: 0.004, holes: slots(3, 0.497, 0.018, 0.028, 0.048, 0.009, 0.003), hr: 0.002 });
      b.turn('dark', [[0.5602, 0.006], [0.5605, 0.006], [0.5605, 0]], 0.038, 0);
      s = b.mag('metal', 0.128, -0.018, 0.070, 0.135, 0.10, 0.10, 0.027);
      s('metal2', -0.53, 0.53, 0.94, 1.04, 0.033); s('metal2', -0.30, -0.14, 0.2, 0.9, 0.0295); s('metal2', 0.10, 0.26, 0.2, 0.9, 0.0295); s('accent', -0.51, 0.51, 0.84, 0.87, 0.0285);
      b.guard('metal2', [[-0.012, -0.008], [0.083, -0.008], [0.083, -0.05], [0.07, -0.060], [0.008, -0.056]], [[0.0, -0.012], [0.076, -0.012], [0.076, -0.044], [0.066, -0.053], [0.013, -0.049]]);
      b.trigger('accent', 0.032, -0.010);
      b.grip('shell', -0.022, -0.012, 0.30, 0.105, 0.046, 0.034, { cap: 'metal2', pin: 'accent' });
      b.rear('metal2', -0.02, 0.095, 0.007, 0.016); b.front('metal2', 0.355, 0.095, 0.016, 'accent');
      return b.finish([0.560, 0.038]);
    },

    tern: function () {
      var b = new Builder(set(A, { shell: '#a9a08c', metal: '#5b626a', metal2: '#353a40' })), s;
      // twin-rod skeleton stock
      [0.052, 0.012].forEach(function (y) { b.tube('steel', -0.285, -0.05, y, 0, 0.0065); });
      b.ext('shell', [[-0.305, 0.068], [-0.272, 0.068], [-0.262, 0.03, 0.03], [-0.28, -0.075], [-0.305, -0.082]], 0.034, { r: 0.007, bev: 0.004, bs: 3, holes: [[[-0.293, -0.005], [-0.285, -0.005], [-0.288, -0.050], [-0.293, -0.050]]], hr: 0.002 });
      b.ext('grip', [[-0.314, 0.07], [-0.303, 0.07], [-0.303, -0.084], [-0.317, -0.086]], 0.036, { r: 0.005, bev: 0.003 });
      b.ext('grip', [[-0.225, 0.046], [-0.215, 0.066], [-0.12, 0.064], [-0.112, 0.046]], 0.026, { r: 0.008, bev: 0.007, bs: 3 });
      b.ext('metal2', [[-0.15, 0.056], [-0.138, 0.056], [-0.138, 0.006], [-0.15, 0.006]], 0.018, { r: 0.002 });
      // short wedge receiver
      b.ext('metal', [[-0.07, 0.0], [-0.07, 0.062], [-0.05, 0.072], [0.16, 0.072], [0.19, 0.058], [0.19, 0.006], [0.165, -0.014], [0.085, -0.014], [0.06, -0.004]], 0.044, { r: 0.005, bev: 0.006 });
      b.ext('shell', [[-0.062, 0.008], [-0.045, 0.034], [0.05, 0.034], [0.075, 0.018], [0.15, 0.018], [0.165, -0.004], [0.08, -0.006], [0.058, 0.004]], 0.048, { r: 0.006, bev: 0.003 });
      b.port(0.07, 0.125, 0.036, 0.055, 0.0222, 1);
      b.ext('metal2', [[-0.03, 0.044], [0.15, 0.044], [0.15, 0.051], [-0.03, 0.051]], 0.003, { x: -0.0225, r: 0.002, bev: 0.001 });
      b.ext('accent', [[0.10, 0.042], [0.118, 0.042], [0.124, 0.053], [0.106, 0.053]], 0.018, { x: -0.030, r: 0.003, bev: 0.002 });
      b.pins('accent', [[-0.052, 0.049], [0.172, 0.040]], 0.022, 0.0042); b.pins('metal2', [[0.045, 0.014], [0.135, 0.008], [-0.03, 0.020]], 0.0238, 0.0036);
      b.rail('metal2', -0.045, 0.155, 0.071, 0.017, 0.007, 0.0125);
      // slim guard with oval windows, exposed barrel above a guide rod
      b.ext('shell', [[0.188, 0.062], [0.30, 0.058], [0.345, 0.046], [0.352, 0.022], [0.31, 0.004], [0.188, 0.004]], 0.040, { r: 0.010, bev: 0.007, bs: 3, holes: [0.213, 0.251, 0.289].map(function (f) { return [[f, 0.025], [f, 0.041], [f + 0.015, 0.040], [f + 0.015, 0.025]]; }), hr: 0.007 });
      b.ext('grip', [[0.262, 0.008], [0.318, 0.008], [0.300, -0.03, 0.02], [0.292, -0.052], [0.276, -0.052]], 0.022, { r: 0.008, bev: 0.006, bs: 3 });
      b.barrel('metal2', [[0.18, 0.0085], [0.40, 0.0085], [0.405, 0.0072], [0.455, 0.0072]], 0.040, 0);
      b.tube('steel', 0.19, 0.40, 0.020, 0, 0.0042);
      b.ext('metal', [[0.388, 0.012], [0.408, 0.012], [0.412, 0.05], [0.402, 0.066], [0.392, 0.066], [0.386, 0.05]], 0.020, { r: 0.004, bev: 0.003 });
      b.turn('metal', [[0.440, 0.007], [0.440, 0.0115], [0.452, 0.0115], [0.454, 0.009], [0.462, 0.009], [0.464, 0.0115], [0.472, 0.0115], [0.474, 0.009], [0.480, 0.009], [0.482, 0.0125], [0.500, 0.0105], [0.500, 0.005], [0.485, 0.005]], 0.040, 0);
      b.turn('dark', [[0.486, 0.005], [0.486, 0]], 0.040, 0); b.turn('accent', [[0.432, 0.007], [0.432, 0.0105], [0.437, 0.0105], [0.437, 0.007]], 0.040, 0);
      s = b.mag('shell', 0.122, -0.008, 0.056, 0.135, 0.26, 0.26, 0.023);
      s('metal2', -0.55, 0.55, 0.95, 1.05, 0.028); s('dark', -0.05, 0.10, 0.22, 0.86, 0.0236); s('accent', -0.03, 0.08, 0.24, 0.55, 0.0242); s('shell', -0.5, -0.36, 0.15, 0.95, 0.0255); s('shell', 0.36, 0.5, 0.15, 0.95, 0.0255);
      b.guard('metal2', [[-0.01, 0.002], [0.082, 0.002], [0.088, -0.030], [0.06, -0.052], [0.006, -0.046]], [[0.002, -0.002], [0.075, -0.004], [0.080, -0.027], [0.057, -0.045], [0.011, -0.040]], 0.010);
      b.trigger('metal2', 0.034, -0.001);
      b.grip('shell', -0.022, -0.002, 0.36, 0.10, 0.042, 0.030, { cap: 'metal2' });
      b.rear('metal', -0.03, 0.078, 0.0065, 0.014); b.front('metal', 0.398, 0.065, 0.026, 'accent');
      return b.finish([0.500, 0.040]);
    },

    pell: function () {
      var b = new Builder(set(A, { shell: '#4d5a5c', metal: '#7a7f80' })), i;
      // frame with a deep nose
      b.ext('shell', [[-0.045, 0.012], [-0.052, 0.004], [-0.035, -0.006], [0.028, -0.006], [0.098, -0.004], [0.128, 0.004], [0.132, 0.012]], 0.027, { r: 0.004, bev: 0.004 });
      // fixed front barrel block, half-length moving slide behind it
      b.ext('metal2', [[0.055, 0.011], [0.055, 0.040], [0.118, 0.040], [0.134, 0.030], [0.134, 0.011]], 0.026, { r: 0.004, bev: 0.005, holes: slots(3, 0.074, 0.016, 0.024, 0.034, 0.008, 0.004), hr: 0.002 });
      b.barrel('steel', [[0.05, 0.0068], [0.144, 0.0068]], 0.0265, 0); b.tube('metal2', 0.12, 0.138, 0.0155, 0, 0.0035);
      b.ext('metal', [[-0.046, 0.012], [-0.056, 0.024, 0.008], [-0.046, 0.043, 0.012], [0.050, 0.044], [0.056, 0.038], [0.056, 0.012]], 0.029, { r: 0.004, bev: 0.005, bs: 3 });
      for (i = 0; i < 5; i++) b.box('metal2', -0.040 + i * 0.0065, -0.037 + i * 0.0065, 0.016, 0.036, 0.0298, { sh: 0.006, bev: 0.0004 });
      b.port(0.014, 0.040, 0.026, 0.039, 0.0145, 1); b.box('dark', -0.045, 0.13, 0.0112, 0.0122, 0.0276, { bev: 0 });
      b.ext('accent', [[0.0, 0.002], [0.030, 0.003], [0.030, 0.007], [0.0, 0.008]], 0.003, { x: -0.0145, r: 0.002, bev: 0.0008 });
      b.pins('accent', [[-0.024, 0.003], [0.046, 0.003]], 0.0135, 0.003);
      b.guard('shell', [[-0.006, -0.003], [0.070, -0.003], [0.066, -0.030], [0.050, -0.038], [0.0, -0.034]], [[0.004, -0.007], [0.060, -0.007], [0.057, -0.026], [0.047, -0.032], [0.006, -0.029]], 0.011);
      b.trigger('accent', 0.026, -0.004);
      b.grip('shell', -0.022, -0.002, 0.24, 0.098, 0.044, 0.028, { panel: 'grip', pin: 'accent' });
      b.ext('metal2', [[-0.071, -0.095], [-0.069, -0.107], [-0.018, -0.117], [-0.016, -0.106]], 0.030, { r: 0.003 });
      b.rear('metal2', -0.040, 0.042, 0.004, 0.009); b.front('metal2', 0.104, 0.039, 0.0115, 'accent');
      return b.finish([0.144, 0.0265]);
    },

    oxbow: function () {
      var b = new Builder(set(B, {})), s, i;
      // bent-tube loop stock with corded cheek
      b.wire('metal2', [[-0.05, 0.052], [-0.16, 0.054], [-0.27, 0.050], [-0.325, 0.028], [-0.338, -0.03], [-0.322, -0.082], [-0.285, -0.092], [-0.20, -0.055], [-0.12, -0.020], [-0.05, 0.004]], 0.0095, { n: 60, seg: 12 });
      b.turn('grip', [[-0.255, 0.009], [-0.252, 0.0145], [-0.115, 0.0150], [-0.112, 0.009]], 0.0535, 0);
      b.ext('shell', [[-0.350, 0.022], [-0.326, 0.030], [-0.318, -0.03], [-0.312, -0.082], [-0.332, -0.092], [-0.354, -0.03]], 0.040, { r: 0.012, bev: 0.007, bs: 3 }); b.pins('steel', [[-0.335, 0.006], [-0.330, -0.066]], 0.0195, 0.004);
      b.box('metal', -0.215, -0.200, -0.060, 0.050, 0.008, { sh: 0.0 });
      // folded sheet receiver with riveted doubler
      b.ext('metal', [[-0.075, -0.006], [-0.075, 0.066], [-0.058, 0.082], [0.09, 0.082], [0.105, 0.074], [0.215, 0.074], [0.215, -0.008], [0.19, -0.018], [0.09, -0.018], [0.06, -0.008]], 0.056, { r: 0.005, bev: 0.005 });
      for (i = -1; i < 2; i += 2) b.ext('metal2', [[0.055, 0.032], [0.20, 0.032], [0.205, -0.012], [0.085, -0.014], [0.06, 0.0]], 0.004, { x: i * 0.0285, r: 0.004, bev: 0.0012 });
      b.pins('steel', [[0.072, 0.022], [0.115, 0.024], [0.158, 0.024], [0.192, 0.022], [0.190, -0.004], [-0.060, 0.008], [-0.060, 0.056]], 0.030, 0.0042);
      b.port(0.05, 0.135, 0.044, 0.065, 0.0282, 1);
      b.box('dark', -0.03, 0.14, 0.056, 0.063, 0.001, { x: -0.0282, bev: 0 });
      b.wire('steel', [[0.125, 0.0595, -0.022], [0.125, 0.0595, -0.045], [0.121, 0.066, -0.056], [0.112, 0.078, -0.058]], 0.0045, { n: 14 }); b.tube('shell', 0.098, 0.126, 0.080, -0.058, 0.0085);
      b.ext('metal2', [[-0.045, 0.080], [-0.03, 0.088], [0.07, 0.088], [0.085, 0.080]], 0.028, { r: 0.003 });
      // timber fore-end under a perforated shroud
      b.ext('shell', [[0.216, 0.030], [0.365, 0.030], [0.382, 0.014], [0.360, -0.008, 0.015], [0.29, -0.004, 0.03], [0.235, -0.016, 0.02], [0.216, -0.012]], 0.052, { r: 0.006, bev: 0.012, bs: 3 });
      b.ext('metal', [[0.212, 0.028], [0.212, 0.070], [0.395, 0.070], [0.402, 0.062], [0.402, 0.036], [0.392, 0.028]], 0.044, { r: 0.003, bev: 0.006, holes: [0, 1, 2, 3, 4, 5].map(function (k) { return disc(0.234 + k * 0.028, 0.049, 0.0055); }) });
      b.tube('grip', 0.300, 0.322, 0.024, 0, 0.0335, { seg: 18 });
      b.barrel('metal2', [[0.2, 0.0125], [0.455, 0.0125], [0.460, 0.0105], [0.500, 0.0105]], 0.049, 0);
      b.turn('steel', [[0.402, 0.012], [0.402, 0.0185], [0.416, 0.0185], [0.420, 0.0125]], 0.049, 0);
      // welded pepper-pot muzzle
      b.turn('metal', [[0.468, 0.010], [0.468, 0.0175], [0.474, 0.019], [0.530, 0.019], [0.536, 0.0165], [0.536, 0.008], [0.505, 0.008]], 0.049, 0, { seg: 8, flat: true }); b.turn('dark', [[0.506, 0.008], [0.506, 0]], 0.049, 0);
      for (i = 0; i < 3; i++) b.pins('dark', [[0.484 + i * 0.017, 0.049]], 0.0168, 0.0045);
      // deep welded box magazine, stepped wider toward the base
      s = b.mag('metal2', 0.138, -0.012, 0.086, 0.185, 0.06, 0.06, 0.032);
      s('metal', -0.54, 0.54, 0.55, 0.985, 0.040); s('steel', -0.55, 0.55, 0.535, 0.56, 0.0415); s('metal2', -0.57, 0.57, 0.97, 1.03, 0.045);
      [-0.28, 0.0, 0.28].forEach(function (u) { s('metal2', u - 0.05, u + 0.05, 0.61, 0.93, 0.0425); }); s('grip', -0.56, 0.56, 0.76, 0.84, 0.0445);
      b.guard('metal2', [[-0.012, -0.004], [0.092, -0.004], [0.092, -0.046], [0.080, -0.056], [0.004, -0.056]], [[-0.002, -0.009], [0.086, -0.009], [0.086, -0.043], [0.078, -0.050], [0.010, -0.050]], 0.016);
      b.trigger('steel', 0.036, -0.007);
      b.grip('shell', -0.026, -0.006, 0.26, 0.112, 0.048, 0.036, { cap: 'metal2', pin: 'steel' });
      b.rear('metal2', -0.02, 0.086, 0.0075, 0.016); b.front('metal2', 0.375, 0.069, 0.032, 'accent');
      return b.finish([0.536, 0.049]);
    },

    gantry: function () {
      var b = new Builder(set(B, { shell: '#59452f', metal: '#6d7256', metal2: '#3b3d36' })), i, k;
      // plank stock on a steel spine
      b.ext('shell', [[-0.36, 0.058], [-0.36, -0.075], [-0.32, -0.080], [-0.24, -0.03, 0.03], [-0.10, -0.012], [-0.10, 0.052], [-0.2, 0.052], [-0.24, 0.062]], 0.044, { r: 0.010, bev: 0.009, bs: 3, holes: [[[-0.255, 0.020], [-0.150, 0.020], [-0.150, 0.008], [-0.215, 0.000], [-0.255, -0.012]]], hr: 0.008 });
      b.ext('metal2', [[-0.374, 0.062], [-0.358, 0.062], [-0.358, -0.078], [-0.374, -0.084]], 0.048, { r: 0.004 }); b.pins('steel', [[-0.335, 0.035], [-0.335, -0.055], [-0.122, 0.030]], 0.0215, 0.005);
      // box-beam receiver with bolted side girders
      b.ext('metal', [[-0.105, -0.010], [-0.105, 0.066], [-0.095, 0.074], [0.245, 0.074], [0.255, 0.064], [0.255, -0.010], [0.245, -0.018], [0.06, -0.018], [0.05, -0.010]], 0.060, { r: 0.003, bev: 0.004 });
      for (i = -1; i < 2; i += 2) b.ext('metal2', [[-0.095, 0.0], [-0.095, 0.034], [0.250, 0.034], [0.250, 0.0]], 0.006, { x: i * 0.031, r: 0.004, bev: 0.0015, holes: [0, 1, 2, 3, 4, 5, 6].map(function (k) { var f = -0.078 + k * 0.046; return k % 2 ? [[f, 0.006], [f + 0.036, 0.006], [f + 0.018, 0.028]] : [[f, 0.028], [f + 0.018, 0.006], [f + 0.036, 0.028]]; }), hr: 0.003 });
      b.pins('steel', [[-0.085, 0.052], [0.02, 0.052], [0.235, 0.052]], 0.0295, 0.005);
      // hinged feed cover and side tray with rounds
      b.ext('metal2', [[0.035, 0.072], [0.045, 0.092], [0.19, 0.092], [0.215, 0.080], [0.218, 0.072]], 0.052, { r: 0.005, bev: 0.005 }); b.tube('steel', -0.022, 0.022, 0, 0, 0.005);
      [0.075, 0.105, 0.135, 0.165].forEach(function (f) { b.box('metal', f, f + 0.012, 0.0905, 0.094, 0.036); });
      b.box('metal2', 0.082, 0.182, 0.040, 0.046, 0.045, { x: -0.040 }); b.box('metal2', 0.080, 0.086, 0.040, 0.070, 0.040, { x: -0.042 }); b.box('metal2', 0.178, 0.184, 0.040, 0.070, 0.040, { x: -0.042 });
      for (k = 0; k < 3; k++) { var X = -0.036 - k * 0.0105; b.turn('accent', [[0.093, 0], [0.093, 0.0045], [0.138, 0.0045], [0.144, 0.0032], [0.149, 0.0032]], 0.052 - k * 0.001, X, { seg: 12 }); b.turn('steel', [[0.149, 0.003], [0.160, 0.0022], [0.168, 0]], 0.052 - k * 0.001, X, { seg: 12 }); b.box('metal2', 0.110, 0.122, 0.047 - k * 0.001, 0.0575 - k * 0.001, 0.0095, { x: X }); }
      b.port(0.09, 0.165, 0.042, 0.064, 0.0302, 1);
      b.turn('steel', [[0, 0.004], [0.022, 0.004], [0.023, 0.008], [0.040, 0.008], [0.042, 0.006], [0.042, 0]], 0.050, 0.029, { side: 1, f: 0.045 });
      // hanging ammunition box
      b.ext('metal', [[0.082, -0.012], [0.230, -0.012], [0.236, -0.020], [0.236, -0.128], [0.226, -0.138], [0.090, -0.138], [0.080, -0.128]], 0.088, { x: -0.008, r: 0.006, bev: 0.005 });
      b.box('metal2', 0.078, 0.238, -0.036, -0.026, 0.091, { x: -0.008 }); b.ext('metal2', [[0.10, -0.050], [0.215, -0.050], [0.215, -0.122], [0.10, -0.122]], 0.0905, { x: -0.008, r: 0.006, bev: 0.0015, holes: [[[0.112, -0.060], [0.112, -0.112], [0.203, -0.112], [0.203, -0.060]]] });
      b.box('steel', 0.148, 0.168, -0.052, -0.022, 0.094, { x: -0.008 }); b.wire('grip', [[0.235, -0.03, -0.008], [0.262, -0.05, -0.008], [0.262, -0.09, -0.008], [0.235, -0.115, -0.008]], 0.006, { n: 16 });
      // finned barrel over an open truss
      b.barrel('metal2', [[0.25, 0.014], [0.46, 0.0135], [0.464, 0.0115], [0.545, 0.0115]], 0.044, 0);
      for (i = 0; i < 11; i++) b.turn('metal2', [[0.272 + i * 0.013, 0.0135], [0.272 + i * 0.013, 0.0205], [0.277 + i * 0.013, 0.0205], [0.277 + i * 0.013, 0.0135]], 0.044, 0, { seg: 16 });
      for (i = -1; i < 2; i += 2) b.ext('metal', [[0.250, 0.016], [0.425, 0.022], [0.430, -0.002], [0.250, -0.016]], 0.006, { x: i * 0.019, r: 0.004, bev: 0.0015, holes: [[[0.262, 0.009], [0.300, 0.010], [0.262, -0.008]], [[0.275, -0.008], [0.350, -0.003], [0.312, 0.011]], [[0.325, 0.012], [0.392, 0.014], [0.360, -0.002]], [[0.372, -0.001], [0.418, 0.002], [0.402, 0.014]]], hr: 0.003 });
      b.ext('metal2', [[0.424, -0.004], [0.424, 0.056], [0.432, 0.064], [0.446, 0.064], [0.446, -0.004]], 0.044, { r: 0.004, bev: 0.004 });
      for (i = -1; i < 2; i += 2) { b.wire('steel', [[0.435, 0.0, i * 0.016], [0.36, -0.022, i * 0.021], [0.275, -0.028, i * 0.023]], 0.0048, { n: 10, seg: 8 }); b.box('metal2', 0.262, 0.282, -0.036, -0.022, 0.012, { x: i * 0.023 }); }
      b.turn('metal', [[0.52, 0.011], [0.52, 0.018], [0.545, 0.018], [0.548, 0.0145], [0.556, 0.0145], [0.559, 0.018], [0.578, 0.021], [0.578, 0.008], [0.55, 0.008]], 0.044, 0); b.turn('dark', [[0.551, 0.008], [0.551, 0]], 0.044, 0);
      // offset low carry bar
      b.wire('metal2', [[0.225, 0.070, 0.024], [0.228, 0.092, 0.034], [0.25, 0.100, 0.036], [0.33, 0.100, 0.036], [0.352, 0.092, 0.034], [0.355, 0.050, 0.018]], 0.005, { n: 30 }); b.tube('grip', 0.250, 0.330, 0.100, 0.036, 0.0095);
      b.guard('metal2', [[-0.014, -0.006], [0.084, -0.006], [0.084, -0.058], [0.004, -0.058]], [[-0.003, -0.012], [0.077, -0.012], [0.077, -0.052], [0.010, -0.052]], 0.016);
      b.trigger('steel', 0.034, -0.009);
      b.grip('shell', -0.028, -0.008, 0.22, 0.110, 0.048, 0.038, { cap: 'metal2', pin: 'steel' });
      b.rear('metal2', -0.03, 0.073, 0.008, 0.020); b.front('metal2', 0.435, 0.063, 0.028, 'accent');
      return b.finish([0.578, 0.044]);
    },

    thistle: function () {
      var b = new Builder(set(B, { shell: '#6f4a34', metal: '#a58a4e', metal2: '#4a4641' })), s, i;
      // laminated plank stock with two lightening holes
      b.ext('shell', [[-0.345, 0.050], [-0.345, -0.066], [-0.315, -0.066], [-0.21, -0.022, 0.03], [-0.06, 0.002], [-0.06, 0.050], [-0.14, 0.050], [-0.18, 0.058]], 0.036, { r: 0.008, bev: 0.007, bs: 3, holes: [disc(-0.292, 0.004, 0.026), disc(-0.226, 0.020, 0.017), disc(-0.176, 0.026, 0.011)] });
      b.ext('grip', [[-0.359, 0.054], [-0.343, 0.054], [-0.343, -0.070], [-0.359, -0.070]], 0.039, { r: 0.005, bev: 0.003 }); b.box('accent', -0.343, -0.338, -0.068, 0.052, 0.0375);
      b.turn('grip', [[-0.125, 0.02], [-0.123, 0.027], [-0.092, 0.027], [-0.090, 0.02]], 0.024, 0);
      // round-backed slim receiver
      b.prof('metal', [[-0.021, 0.004], [0.021, 0.004], [0.021, 0.052], [0.013, 0.068], [-0.013, 0.068], [-0.021, 0.052]], -0.075, 0.205, { r: 0.006, bev: 0.003 });
      b.ext('metal2', [[-0.072, 0.014], [0.20, 0.014], [0.20, -0.004], [0.158, -0.018], [0.09, -0.018], [0.066, -0.006], [-0.05, -0.006]], 0.038, { r: 0.006, bev: 0.004 });
      b.port(0.055, 0.125, 0.030, 0.049, 0.0212, 1); b.box('dark', -0.03, 0.13, 0.036, 0.042, 0.001, { x: -0.0212, bev: 0 });
      // pull ring on the left
      b.turn('steel', [[0, 0.0045], [0.010, 0.0045], [0.010, 0]], 0.039, -0.020, { side: -1, f: 0.115 }); b.wire('steel', [0, 1, 2, 3, 4, 5].map(function (k) { return [0.115 + 0.012 * Math.cos(k * 1.0472), 0.039 + 0.012 * Math.sin(k * 1.0472), -0.033]; }), 0.0032, { closed: true, n: 20, seg: 8, t: 0.5 });
      b.pins('steel', [[-0.055, 0.022], [0.185, 0.022]], 0.021, 0.0045); b.pins('accent', [[-0.03, 0.004], [0.055, 0.003], [0.180, 0.004]], 0.0188, 0.0036);
      // slender split fore-end; air gap along its length
      b.ext('shell', [[0.204, 0.024], [0.385, 0.030], [0.405, 0.020], [0.385, 0.006], [0.25, -0.004], [0.204, 0.0]], 0.038, { r: 0.007, bev: 0.008, bs: 3 });
      b.ext('shell', [[0.204, 0.046], [0.204, 0.064], [0.33, 0.061], [0.345, 0.052], [0.335, 0.046]], 0.034, { r: 0.005, bev: 0.007, bs: 3 });
      b.box('metal2', 0.203, 0.212, -0.001, 0.067, 0.040); b.box('metal2', 0.322, 0.332, 0.004, 0.063, 0.040); b.pins('steel', [[0.327, 0.034]], 0.020, 0.0035);
      b.barrel('metal2', [[0.19, 0.0095], [0.42, 0.0095], [0.50, 0.0078], [0.56, 0.0078]], 0.038, 0);
      [0.405, 0.430, 0.455].forEach(function (f, k) { b.turn('steel', [[f, 0.008], [f, 0.0145 - k * 0.001], [f + 0.007, 0.0145 - k * 0.001], [f + 0.009, 0.008]], 0.038, 0); });
      // flared thistle-head muzzle
      b.turn('metal', [[0.535, 0.008], [0.535, 0.0135], [0.541, 0.0155], [0.550, 0.0150], [0.556, 0.0105], [0.561, 0.0105], [0.592, 0.0185], [0.595, 0.0185], [0.595, 0.0155], [0.565, 0.006]], 0.038, 0); b.turn('dark', [[0.566, 0.0063], [0.566, 0]], 0.038, 0);
      for (i = 0; i < 8; i++) { var a = i * 0.7854; b.wire('metal2', [[0.558, 0.038 + 0.0105 * Math.sin(a), 0.0105 * Math.cos(a)], [0.594, 0.038 + 0.019 * Math.sin(a), 0.019 * Math.cos(a)]], 0.0017, { n: 1, seg: 6 }); }
      s = b.mag('metal2', 0.128, -0.010, 0.050, 0.165, -0.10, -0.10, 0.026);
      s('metal', -0.54, 0.54, 0.95, 1.03, 0.031); s('metal', -0.60, 0.60, -0.02, 0.12, 0.034); s('metal', -0.34, -0.20, 0.18, 0.90, 0.0285); s('metal', 0.20, 0.34, 0.18, 0.90, 0.0285); s('dark', -0.06, 0.06, 0.30, 0.85, 0.0265);
      b.wire('metal2', [[-0.012, -0.006], [0.0, -0.045], [0.022, -0.056], [0.060, -0.056], [0.084, -0.044], [0.090, -0.012]], 0.0042, { n: 28 });
      b.trigger('steel', 0.034, -0.005);
      b.grip('shell', -0.022, -0.004, 0.38, 0.105, 0.042, 0.032, { cap: 'accent' });
      b.rail('metal2', -0.05, 0.10, 0.067, 0.015, 0.006, 0.015); b.rear('metal2', -0.035, 0.072, 0.0065, 0.016); b.front('metal2', 0.470, 0.044, 0.044, 'accent');
      return b.finish([0.595, 0.038]);
    },

    wasp: function () {
      var b = new Builder(set(C, { shell: '#d0b56a' })), s, i;
      // banded, tapering "abdomen" shell
      b.ext('metal', [[-0.105, 0.012], [-0.112, 0.036, 0.02], [-0.085, 0.066, 0.02], [0.0, 0.076, 0.05], [0.12, 0.074, 0.05], [0.185, 0.060], [0.185, -0.004], [0.150, -0.020], [0.075, -0.022], [0.050, -0.006], [-0.07, -0.006]], 0.054, { r: 0.008, bev: 0.013, bs: 4 });
      [[-0.082, 0.058], [-0.030, 0.068], [0.022, 0.071]].forEach(function (q, k) { b.ext('shell', [[q[0], 0.009], [q[0] + 0.026 - k * 0.003, 0.009], [q[0] + 0.040 - k * 0.003, q[1] - 0.009], [q[0] + 0.014, q[1] - 0.011]], 0.0560, { r: 0.004, bev: 0.0015 }); });
      b.port(0.082, 0.128, 0.034, 0.054, 0.0270, 1); b.box('dark', 0.07, 0.155, 0.046, 0.052, 0.001, { x: -0.0270, bev: 0 });
      b.ext('accent', [[0.125, 0.043], [0.143, 0.043], [0.147, 0.055], [0.129, 0.055]], 0.016, { x: -0.034, r: 0.003, bev: 0.002 });
      b.pins('steel', [[0.160, 0.010], [0.072, 0.008], [-0.088, 0.022]], 0.0268, 0.004);
      // stubby shroud, twin slots
      b.ext('metal2', [[0.182, 0.066], [0.232, 0.062], [0.246, 0.048], [0.246, 0.020], [0.232, 0.004], [0.182, 0.0]], 0.044, { r: 0.005, bev: 0.006, bs: 3, holes: [[[0.202, 0.044], [0.230, 0.044], [0.230, 0.049], [0.202, 0.050]], [[0.202, 0.019], [0.230, 0.021], [0.230, 0.026], [0.202, 0.025]]], hr: 0.002 });
      b.box('shell', 0.184, 0.190, 0.001, 0.0655, 0.0455, { bev: 0.004 });
      b.ext('grip', [[0.186, 0.004], [0.238, 0.008], [0.230, -0.012], [0.214, -0.030], [0.200, -0.028]], 0.026, { r: 0.008, bev: 0.007, bs: 3 });
      b.barrel('steel', [[0.18, 0.0085], [0.262, 0.0085]], 0.036, 0); b.turn('metal2', [[0.248, 0.008], [0.248, 0.014], [0.262, 0.0125], [0.276, 0.0095], [0.276, 0.0055], [0.262, 0.0055]], 0.036, 0); b.turn('dark', [[0.263, 0.0055], [0.263, 0]], 0.036, 0);
      // folded strut stock
      for (i = -1; i < 2; i += 2) b.ext('metal2', [[-0.10, 0.030], [-0.10, 0.044], [-0.225, 0.040], [-0.225, 0.028]], 0.006, { x: i * 0.017, r: 0.003, bev: 0.0015 });
      b.ext('grip', [[-0.236, 0.056], [-0.218, 0.054], [-0.214, 0.02, 0.02], [-0.222, -0.045], [-0.240, -0.050]], 0.042, { r: 0.007, bev: 0.006, bs: 3 }); b.pins('accent', [[-0.108, 0.037]], 0.0195, 0.0045);
      // magazine raked back toward the grip
      s = b.mag('metal2', 0.120, -0.014, 0.042, 0.125, -0.16, -0.16, 0.024);
      s('shell', -0.55, 0.55, 0.92, 1.04, 0.029); [0.3, 0.45, 0.6, 0.75].forEach(function (t) { s('dark', -0.22, 0.22, t, t + 0.06, 0.0246); });
      b.guard('metal2', [[-0.012, -0.002], [0.080, -0.006], [0.076, -0.042], [0.058, -0.052], [0.004, -0.050]], [[-0.002, -0.008], [0.072, -0.011], [0.069, -0.038], [0.056, -0.045], [0.009, -0.043]], 0.012);
      b.trigger('accent', 0.032, -0.006);
      b.grip('metal', -0.024, -0.004, 0.20, 0.098, 0.044, 0.033, { cap: 'metal2' });
      b.rear('metal2', -0.03, 0.071, 0.007, 0.015); b.front('metal2', 0.165, 0.064, 0.022, 'accent');
      return b.finish([0.276, 0.036]);
    },

    nettle: function () {
      var b = new Builder(set(C, { shell: '#8fa596', metal: '#46565a', metal2: '#262f33' })), s, i;
      // low barrel line with a recoil tube stacked above it
      b.ext('shell', [[-0.075, 0.0], [-0.090, 0.022], [-0.070, 0.046], [0.150, 0.046], [0.172, 0.030], [0.165, -0.012], [0.140, -0.026], [0.085, -0.026], [0.062, -0.006]], 0.042, { r: 0.006, bev: 0.006, bs: 3 });
      b.turn('metal', [[-0.110, 0], [-0.110, 0.012], [-0.104, 0.016], [-0.085, 0.016], [-0.083, 0.014], [0.185, 0.014], [0.187, 0.016], [0.205, 0.016], [0.212, 0.010], [0.212, 0]], 0.060, 0, { seg: 24 });
      for (i = 0; i < 4; i++) b.turn('dark', [[-0.101 + i * 0.0045, 0.0162], [-0.099 + i * 0.0045, 0.0162]], 0.060, 0);
      [-0.045, 0.045, 0.135].forEach(function (f) { b.ext('metal2', [[f, 0.036], [f + 0.018, 0.036], [f + 0.015, 0.077], [f + 0.003, 0.077]], 0.036, { r: 0.004, bev: 0.006, bs: 3 }); });
      b.pins('accent', [[-0.036, 0.040], [0.054, 0.040], [0.144, 0.040]], 0.0205, 0.0035); b.pins('steel', [[-0.062, 0.016], [0.150, -0.006], [0.070, 0.002]], 0.0208, 0.0038);
      b.port(0.080, 0.122, 0.014, 0.031, 0.0212, 1);
      b.ext('metal2', [[-0.04, 0.012], [0.055, 0.012], [0.062, 0.028], [-0.03, 0.028]], 0.002, { x: -0.0213, r: 0.004, bev: 0.0008 });
      b.box('dark', 0.06, 0.128, 0.057, 0.063, 0.003, { x: -0.0132, bev: 0 }); b.turn('accent', [[0, 0.0035], [0.012, 0.0035], [0.013, 0.006], [0.024, 0.006], [0.024, 0]], 0.060, -0.012, { side: -1, f: 0.115 });
      // spiny heat-sink jacket
      b.barrel('metal2', [[0.15, 0.0090], [0.290, 0.0085]], 0.022, 0);
      for (i = 0; i < 9; i++) { var f = 0.176 + i * 0.0105, h = 0.0205 - i * 0.0007; b.ext('metal', [[f, 0.022 - h], [f + 0.0045, 0.022 - h], [f + 0.0075, 0.022 + h * 0.85], [f + 0.003, 0.022 + h * 0.85]], 0.036 - i * 0.001, { r: 0, bev: 0.001, bs: 1 }); }
      b.turn('steel', [[0.272, 0.008], [0.272, 0.012], [0.290, 0.012], [0.294, 0.010], [0.302, 0.010], [0.302, 0.005], [0.285, 0.005]], 0.022, 0, { seg: 8, flat: true }); b.turn('dark', [[0.286, 0.0052], [0.286, 0]], 0.022, 0);
      b.ext('grip', [[0.168, 0.002], [0.198, 0.0], [0.190, -0.024, 0.01], [0.196, -0.052], [0.178, -0.056]], 0.022, { r: 0.007, bev: 0.006, bs: 3 });
      // single wire arch stock
      b.wire('metal2', [[-0.080, 0.030], [-0.130, 0.046], [-0.200, 0.050], [-0.243, 0.034], [-0.250, -0.005], [-0.244, -0.030]], 0.0060, { n: 40 });
      b.ext('grip', [[-0.262, 0.030], [-0.246, 0.036], [-0.238, -0.01], [-0.232, -0.046], [-0.250, -0.050], [-0.262, -0.01]], 0.030, { r: 0.007, bev: 0.006, bs: 3 });
      // long thin straight magazine
      s = b.mag('metal', 0.113, -0.018, 0.034, 0.165, 0.04, 0.04, 0.021);
      s('shell', -0.60, 0.60, -0.02, 0.10, 0.030); s('metal2', -0.58, 0.58, 0.95, 1.03, 0.026); s('dark', -0.12, 0.12, 0.20, 0.88, 0.0216); [0.26, 0.42, 0.58, 0.74].forEach(function (t) { s('accent', -0.09, 0.09, t, t + 0.05, 0.0222); });
      b.guard('shell', [[-0.010, -0.002], [0.088, -0.008], [0.088, -0.030], [0.066, -0.050], [0.004, -0.046]], [[0.002, -0.007], [0.080, -0.012], [0.080, -0.028], [0.063, -0.043], [0.010, -0.039]], 0.011);
      b.trigger('metal2', 0.034, -0.005);
      b.grip('shell', -0.022, -0.002, 0.32, 0.096, 0.040, 0.030, { cap: 'metal2' });
      b.rear('metal2', -0.035, 0.076, 0.0065, 0.013); b.front('metal2', 0.143, 0.076, 0.014, 'accent');
      return b.finish([0.302, 0.022]);
    },

    bulwark: function () { // stubby pump shotgun made for this game
      var b = new Builder(set(A, { shell: '#c8452e', accent: '#e8b23a' })), i;
      b.ext('shell', [[-0.330, 0.050], [-0.335, -0.075], [-0.310, -0.082], [-0.200, -0.040, 0.03], [-0.090, -0.010, 0.03], [-0.02, -0.004], [-0.02, 0.040], [-0.09, 0.052]], 0.042, { r: 0.010, bev: 0.008, bs: 3, holes: [[[-0.285, -0.040], [-0.275, 0.018], [-0.190, 0.022], [-0.200, -0.012]]], hr: 0.008 });
      b.ext('grip', [[-0.350, 0.054], [-0.330, 0.054], [-0.334, -0.079], [-0.354, -0.084]], 0.044, { r: 0.006, bev: 0.005 });
      b.ext('metal', [[-0.060, -0.006], [-0.070, 0.050], [-0.045, 0.074], [0.190, 0.074], [0.205, 0.060], [0.205, -0.014], [0.03, -0.014]], 0.052, { r: 0.006, bev: 0.007 });
      b.port(0.060, 0.135, 0.030, 0.056, 0.0262, 1); b.box('metal2', 0.03, 0.15, 0.000, 0.012, 0.004, { x: -0.0265 });
      b.pins('accent', [[-0.035, 0.022], [0.175, 0.030], [0.045, 0.002]], 0.0262, 0.0048);
      b.barrel('metal2', [[0.19, 0.0165], [0.470, 0.0165], [0.475, 0.0185], [0.520, 0.0185]], 0.050, 0);
      b.turn('dark', [[0.5202, 0.0130], [0.5206, 0.0130], [0.5206, 0]], 0.050, 0);
      b.tube('metal', 0.19, 0.445, 0.010, 0, 0.0145); b.turn('accent', [[0.445, 0.0145], [0.462, 0.0145], [0.466, 0.010], [0.466, 0]], 0.010, 0);
      b.ext('metal2', [[0.405, -0.004], [0.405, 0.066], [0.422, 0.066], [0.422, -0.004]], 0.040, { r: 0.006, bev: 0.004 });
      b.ext('shell', [[0.235, 0.028], [0.385, 0.028], [0.392, 0.010], [0.380, -0.014], [0.245, -0.018], [0.232, 0.0]], 0.052, { r: 0.008, bev: 0.008, bs: 3 });
      for (i = 0; i < 6; i++) b.box('dark', 0.252 + i * 0.021, 0.260 + i * 0.021, -0.010, 0.022, 0.0535, { bev: 0 });
      for (i = 0; i < 4; i++) b.turn('accent', [[-0.022 + 0, 0.0085], [0.034, 0.0085], [0.036, 0]], 0.058 - i * 0.019, -0.036, {});
      b.rail('metal2', -0.04, 0.17, 0.074, 0.018, 0.007, 0.014);
      b.guard('metal2', [[-0.012, -0.010], [0.083, -0.010], [0.083, -0.05], [0.07, -0.060], [0.008, -0.056]], [[0.0, -0.014], [0.076, -0.014], [0.076, -0.044], [0.066, -0.053], [0.013, -0.049]]);
      b.trigger('accent', 0.032, -0.012);
      b.grip('grip', -0.022, -0.010, 0.30, 0.105, 0.046, 0.034, { cap: 'metal2', pin: 'accent' });
      b.rear('metal2', -0.03, 0.080, 0.008, 0.013); b.front('metal2', 0.500, 0.068, 0.025, 'accent');
      return b.finish([0.520, 0.050]);
    },

    dory: function () {
      var b = new Builder(set(C, { shell: '#c9ccc8' })), s, i;
      // boat-hull body: keel sweeps up to the bow, action sits behind the grip
      b.ext('shell', [[-0.340, 0.066], [-0.345, -0.040], [-0.325, -0.062], [-0.235, -0.050], [-0.215, -0.030], [-0.125, -0.030], [-0.105, -0.014, 0.01], [-0.02, -0.006], [0.08, -0.012, 0.03], [0.20, 0.0, 0.05], [0.290, 0.030], [0.300, 0.046], [0.285, 0.054], [0.06, 0.054], [-0.02, 0.066]], 0.048, { r: 0.010, bev: 0.011, bs: 4 });
      b.ext('grip', [[-0.356, 0.066], [-0.338, 0.069], [-0.338, -0.060], [-0.352, -0.062], [-0.362, 0.0]], 0.046, { r: 0.008, bev: 0.006, bs: 3 });
      // navy gunwale strip and deck
      b.ext('metal', [[-0.325, 0.060], [-0.31, 0.078], [0.20, 0.078], [0.255, 0.066], [0.275, 0.050], [0.06, 0.047], [-0.02, 0.058]], 0.036, { r: 0.006, bev: 0.006, bs: 3 });
      for (i = -1; i < 2; i += 2) {
        b.ext('metal2', [[-0.315, 0.032], [0.05, 0.026], [0.255, 0.038], [0.250, 0.043], [0.05, 0.033], [-0.315, 0.040]], 0.003, { x: i * 0.0238, r: 0.002, bev: 0.001 });
        b.ext('metal2', [[-0.320, 0.016], [-0.250, 0.016], [-0.262, -0.036], [-0.315, -0.044]], 0.003, { x: i * 0.0238, r: 0.008, bev: 0.001 });
        for (var k = 0; k < 3; k++) b.box('dark', -0.310 + k * 0.016, -0.302 + k * 0.016, -0.028, 0.008, 0.0035, { x: i * 0.0242, sh: 0.004, bev: 0, r: 0.002 });
        for (k = 0; k < 4; k++) b.ext('dark', [[0.105 + k * 0.034, 0.012 + k * 0.003], [0.125 + k * 0.034, 0.014 + k * 0.003], [0.130 + k * 0.034, 0.024 + k * 0.003], [0.110 + k * 0.034, 0.022 + k * 0.003]], 0.002, { x: i * 0.0238, r: 0.004, bev: 0.0005 });
      }
      b.port(-0.215, -0.150, 0.004, 0.026, 0.0242, 1); b.box('metal2', -0.215, -0.150, 0.004, 0.026, 0.003, { x: -0.0240 });
      b.box('dark', 0.03, 0.17, 0.062, 0.067, 0.001, { x: -0.0181, bev: 0 }); b.ext('accent', [[0.135, 0.058], [0.152, 0.058], [0.158, 0.071], [0.141, 0.071]], 0.018, { x: -0.026, r: 0.003, bev: 0.002 });
      b.pins('steel', [[-0.235, 0.050], [-0.10, 0.012], [0.07, 0.008]], 0.0238, 0.0042); b.pins('accent', [[-0.05, 0.016]], 0.0238, 0.0055);
      // bow collar, barrel, cage muzzle
      b.barrel('metal2', [[0.25, 0.0095], [0.350, 0.0085]], 0.043, 0); b.turn('steel', [[0.292, 0.009], [0.292, 0.0145], [0.304, 0.0145], [0.307, 0.009]], 0.043, 0);
      b.turn('metal', [[0.332, 0.008], [0.332, 0.013], [0.340, 0.013], [0.340, 0.0085]], 0.043, 0); for (i = 0; i < 5; i++) { var a = i * 1.2566 + 0.31; b.tube('metal', 0.338, 0.368, 0.043 + 0.0105 * Math.sin(a), 0.0105 * Math.cos(a), 0.0025, { seg: 8 }); }
      b.turn('metal', [[0.364, 0.006], [0.364, 0.013], [0.374, 0.012], [0.374, 0.006], [0.364, 0.006]], 0.043, 0);
      // rear-set, back-raked magazine
      s = b.mag('metal', -0.170, -0.024, 0.056, 0.140, -0.06, 0.16, 0.026);
      s('shell', -0.54, 0.54, 0.93, 1.03, 0.031); s('metal2', -0.34, -0.20, 0.2, 0.88, 0.0282); s('metal2', 0.20, 0.34, 0.2, 0.88, 0.0282); s('accent', -0.06, 0.06, 0.55, 0.82, 0.0268);
      // closed hand loop: guard runs from grip foot to keel
      b.ext('metal2', [[-0.010, -0.004], [0.108, -0.006], [0.112, -0.020], [0.070, -0.066, 0.02], [0.006, -0.118], [-0.036, -0.118], [-0.032, -0.100]], 0.014, { r: 0.006, bev: 0.003, holes: [[[0.008, -0.016], [0.092, -0.018], [0.057, -0.054], [0.003, -0.098], [-0.014, -0.098], [0.000, -0.050]]], hr: 0.007 });
      b.trigger('accent', 0.036, -0.008);
      b.grip('metal2', -0.020, -0.006, 0.18, 0.105, 0.042, 0.033, {});
      b.rail('metal2', -0.06, 0.09, 0.077, 0.016, 0.006, 0.0125); b.rear('metal2', -0.045, 0.082, 0.0065, 0.014); b.front('metal2', 0.185, 0.077, 0.019, 'accent');
      return b.finish([0.374, 0.043]);
    }
  };

  window.ZGuns = {
    ids: Object.keys(guns),
    build: function (id) {
      if (!Object.prototype.hasOwnProperty.call(guns, id)) throw new Error('ZGuns: unknown gun "' + id + '"');
      var g = guns[id](); g.name = id; return g;
    }
  };
})();
