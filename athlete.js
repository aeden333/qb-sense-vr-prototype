// QB Sense VR: the football players in every 3D drill (three.js r170).
//
// Each player is one smooth body on a skeleton, plus a helmet: two things to draw instead of a dozen.
// The body is sculpted here, when the page opens, as one continuous surface (pads, jersey, muscles, folds
// of the knee), so there is nothing to download. All players of one build share the same shape; colours,
// numbers, sleeves, stripes and gloves are painted on by the graphics card, sharp at any distance.
//
//   const athletes = window.qbAthletes(THREE, renderer, realism, { kit: 'pads' });   // or 'seven', 'flag'
//   const look = athletes.look({ offence: true, number: 74, bulk: 1.18, towel: true });
//   const a = athletes.running(look, low);       // { body, legs, arms }: legs and arms turn on their joints
//   const b = athletes.standing(look, stance);   // a body that holds a stance (joint positions in metres)
//
// Sizes are in metres; a player faces -z. "realism" (realism.js) says which level of detail is on.
(function () {
  'use strict';
  var THIGH = 0.44, SHIN = 0.43, UPPER = 0.31, FORE = 0.34, HIP = 0.96, TRUNK = 0.5;
  // The bones, in this order: hips, chest, head, left leg (thigh, shin, foot), right leg, left arm, right arm.
  var PELVIS = 0, CHEST = 1, HEAD = 2, LEG = [3, 6], ARM = [9, 11];

  // The ball points along z. Its leather, seams and laces are on its first child, which can spin in flight.
  window.qbFootball = function (THREE, realism) {
    var HALF = 0.15, WIDE = 0.088, profile = [], i, football = new THREE.Group(), spinner = new THREE.Group();
    for (i = 0; i <= 18; i++) { var u = i / 9 - 1; profile.push(new THREE.Vector2(Math.max(0.0005, WIDE * Math.pow(Math.cos(u * Math.PI / 2), 0.78)), u * HALF)); }
    var canvas = document.createElement('canvas'), c;
    canvas.width = 512; canvas.height = 256; c = canvas.getContext('2d');
    c.fillStyle = '#8a4520';
    c.fillRect(0, 0, 512, 256);
    for (i = 0; i < 5200; i++) { c.fillStyle = i % 2 ? 'rgba(50,20,6,.28)' : 'rgba(205,130,80,.2)'; c.fillRect((i * 97.13) % 512, (i * 61.7) % 256, 1.6, 1.6); }
    // The white half rings near each end, on the two panels beside the laces.
    c.fillStyle = '#f4f1ea';
    [52, 190].forEach(function (y) { c.fillRect(128, y, 256, 14); });
    c.fillStyle = 'rgba(35,14,4,.75)';
    [0, 127, 255, 383, 510].forEach(function (x) { c.fillRect(x, 0, 2, 256); });
    var leather = new THREE.CanvasTexture(canvas);
    leather.colorSpace = THREE.SRGBColorSpace;
    leather.anisotropy = realism.anisotropy;
    spinner.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 24).rotateX(Math.PI / 2), realism.high ? new THREE.MeshStandardMaterial({ map: leather, roughness: 0.55 }) : new THREE.MeshPhongMaterial({ map: leather, shininess: 24, specular: 0x2a2a2a })));
    // The laces: one long stitch and seven across, joined into one shape.
    var spots = [], normals = [], index = [];
    [[0.008, 0.105, 0]].concat([-3, -2, -1, 0, 1, 2, 3].map(function (k) { return [0.036, 0.006, k * 0.015]; })).forEach(function (b) {
      var box = new THREE.BoxGeometry(b[0], 0.006, b[1]).translate(0, WIDE - 0.001, b[2]), from = spots.length / 3;
      Array.prototype.push.apply(spots, box.attributes.position.array); Array.prototype.push.apply(normals, box.attributes.normal.array);
      for (var j = 0; j < box.index.count; j++) index.push(box.index.array[j] + from);
      box.dispose();
    });
    var laces = new THREE.BufferGeometry();
    laces.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    laces.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    laces.setIndex(index);
    spinner.add(new THREE.Mesh(laces, new THREE.MeshLambertMaterial({ color: 0xffffff })));
    football.add(spinner);
    realism.castShadows(football);
    return football;
  };

  window.qbAthletes = function (THREE, renderer, realism, options) {
    var kit = (options && options.kit) || 'pads', PADS = kit === 'pads';
    var LEVEL = realism.level || (realism.high ? 'high' : 'light');
    // Size of the pieces the surface is made of: body, hands, shoes, face; then the helmet's sections.
    var DETAIL = { high: [0.036, 0.0175, 0.024, 0.0175, 26, 7], light: [0.04, 0.021, 0.027, 0.021, 22, 6], low: [0.05, 0.027, 0.033, 0.028, 16, 5] }[LEVEL];

    var clamp01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
    var smooth = function (v) { v = clamp01(v); return v * v * (3 - 2 * v); };
    // Joins two surfaces with a soft crease "k" wide.
    var join = function (a, b, k) { var h = k - Math.abs(a - b); return h > 0 ? Math.min(a, b) - h * h * 0.25 / k : Math.min(a, b); };
    var carve = function (a, b, k) { return -join(-a, -b, k); };

    // ---------------------------------------------------------------- Shapes (distance to a surface)
    function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
      x -= cx; y -= cy; z -= cz;
      var ax = x / rx, ay = y / ry, az = z / rz, bx = ax / rx, by = ay / ry, bz = az / rz;
      var k0 = Math.sqrt(ax * ax + ay * ay + az * az), k1 = Math.sqrt(bx * bx + by * by + bz * bz);
      return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
    }
    function capsule(x, y, z, a, b, ra, rb) {
      var bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
      var h = clamp01((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
      px -= bx * h; py -= by * h; pz -= bz * h;
      return Math.sqrt(px * px + py * py + pz * pz) - (ra + (rb - ra) * h);
    }
    // A limb or a trunk: rings [along, half width, half depth, depth offset] with smooth curves between them.
    function loft(rings) {
      var n = rings.length, first = rings[0][0], last = rings[n - 1][0], N = 64, table = new Float32Array((N + 1) * 3);
      for (var i = 0; i <= N; i++) {
        var s = first + (last - first) * i / N, k = 0;
        while (k < n - 2 && s > rings[k + 1][0]) k++;
        var a = rings[k], b = rings[k + 1], before = rings[Math.max(0, k - 1)], after = rings[Math.min(n - 1, k + 2)];
        var u = (s - a[0]) / (b[0] - a[0]), u2 = u * u, u3 = u2 * u;
        for (var c = 1; c <= 3; c++) {
          var va = a[c] || 0, vb = b[c] || 0, gap = b[0] - a[0];
          var ma = k ? (vb - (before[c] || 0)) / (b[0] - before[0]) * gap : vb - va, mb = k < n - 2 ? ((after[c] || 0) - va) / (after[0] - a[0]) * gap : vb - va;
          table[i * 3 + c - 1] = (2 * u3 - 3 * u2 + 1) * va + (u3 - 2 * u2 + u) * ma + (3 * u2 - 2 * u3) * vb + (u3 - u2) * mb;
        }
      }
      return function (x, s, z) {
        var f = (s - first) / (last - first) * N, over = f < 0 ? first - s : f > N ? s - last : 0;
        f = f < 0 ? 0 : f > N ? N : f;
        var i = Math.min(N - 1, f | 0), t = f - i, j = i * 3;
        var rx = table[j] + (table[j + 3] - table[j]) * t, rz = table[j + 1] + (table[j + 4] - table[j + 1]) * t;
        z -= table[j + 2] + (table[j + 5] - table[j + 2]) * t;
        var ax = x / rx, az = z / rz, k0 = Math.sqrt(ax * ax + az * az), k1 = Math.sqrt(ax * ax / (rx * rx) + az * az / (rz * rz));
        var d = k1 < 1e-9 ? -Math.min(rx, rz) : k0 * (k0 - 1) / k1;
        return over > 0 ? Math.sqrt(Math.max(d, 0) * Math.max(d, 0) + over * over) + Math.min(d, 0) * 0.2 : d;
      };
    }

    // ---------------------------------------------------------------- From a shape to a surface
    // "Surface nets": one point per small cube that the surface passes through, pulled on to the surface.
    function skinOf(field, lo, hi, cell) {
      var nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
      var value = new Float32Array(nx * ny * nz).fill(1), B = 4, far = cell * B * 1.6;
      var at = function (i, j, k) { return i + nx * (j + ny * k); };
      for (var bk = 0; bk < nz; bk += B) for (var bj = 0; bj < ny; bj += B) for (var bi = 0; bi < nx; bi += B) {
        var middle = field(lo[0] + (bi + B / 2) * cell, lo[1] + (bj + B / 2) * cell, lo[2] + (bk + B / 2) * cell);
        var out = middle > far, inside = middle < -far;
        for (var k = bk; k < Math.min(nz, bk + B); k++) for (var j = bj; j < Math.min(ny, bj + B); j++) for (var i = bi; i < Math.min(nx, bi + B); i++) {
          value[at(i, j, k)] = out ? 1 : inside ? -1 : field(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
        }
      }
      var spots = [], index = [], point = new Int32Array(nx * ny * nz).fill(-1);
      var corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
      var edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
      var v = new Float32Array(8);
      for (var z = 0; z < nz - 1; z++) for (var y = 0; y < ny - 1; y++) for (var x = 0; x < nx - 1; x++) {
        var mask = 0;
        for (var c = 0; c < 8; c++) { v[c] = value[at(x + corner[c][0], y + corner[c][1], z + corner[c][2])]; if (v[c] < 0) mask |= 1 << c; }
        if (mask === 0 || mask === 255) continue;
        var sx = 0, sy = 0, sz = 0, count = 0;
        for (var e = 0; e < 12; e++) {
          var a = edges[e][0], b = edges[e][1];
          if ((v[a] < 0) === (v[b] < 0)) continue;
          var t = v[a] / (v[a] - v[b]);
          sx += corner[a][0] + (corner[b][0] - corner[a][0]) * t; sy += corner[a][1] + (corner[b][1] - corner[a][1]) * t; sz += corner[a][2] + (corner[b][2] - corner[a][2]) * t;
          count++;
        }
        point[at(x, y, z)] = spots.length / 3;
        spots.push(lo[0] + (x + sx / count) * cell, lo[1] + (y + sy / count) * cell, lo[2] + (z + sz / count) * cell);
      }
      var quad = function (a, b, c, d, flip) { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) index.push(a, c, b, a, d, c); else index.push(a, b, c, a, c, d); };
      for (z = 1; z < nz - 1; z++) for (y = 1; y < ny - 1; y++) for (x = 1; x < nx - 1; x++) {
        var here = value[at(x, y, z)] < 0;
        if (here !== (value[at(x + 1, y, z)] < 0)) quad(point[at(x, y - 1, z - 1)], point[at(x, y, z - 1)], point[at(x, y, z)], point[at(x, y - 1, z)], !here);
        if (here !== (value[at(x, y + 1, z)] < 0)) quad(point[at(x - 1, y, z - 1)], point[at(x - 1, y, z)], point[at(x, y, z)], point[at(x, y, z - 1)], !here);
        if (here !== (value[at(x, y, z + 1)] < 0)) quad(point[at(x - 1, y - 1, z)], point[at(x, y - 1, z)], point[at(x, y, z)], point[at(x - 1, y, z)], !here);
      }
      var normals = new Float32Array(spots.length), h = cell * 0.35;
      for (var p = 0; p < spots.length; p += 3) {
        for (var pass = 0; pass < 3; pass++) {
          var X = spots[p], Y = spots[p + 1], Z = spots[p + 2];
          var d1 = field(X + h, Y - h, Z - h), d2 = field(X - h, Y - h, Z + h), d3 = field(X - h, Y + h, Z - h), d4 = field(X + h, Y + h, Z + h);
          var gx = d1 - d2 - d3 + d4, gy = -d1 - d2 + d3 + d4, gz = -d1 + d2 - d3 + d4, size = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
          gx /= size; gy /= size; gz /= size;
          if (pass === 2) { normals[p] = gx; normals[p + 1] = gy; normals[p + 2] = gz; break; }
          var off = Math.max(-cell * 0.5, Math.min(cell * 0.5, (d1 + d2 + d3 + d4) / 4));
          spots[p] -= gx * off; spots[p + 1] -= gy * off; spots[p + 2] -= gz * off;
        }
      }
      return { spots: spots, normals: normals, index: index };
    }

    // ---------------------------------------------------------------- The body
    // It is sculpted standing with arms and legs a little apart and bent, so that they do not grow together
    // and bend well both ways. The bones know that pose (see "inverses").
    var builds = new Map();
    function build(bulk) {
      var name = bulk > 1.12 ? 'line' : bulk > 1.01 ? 'backer' : 'skill';
      if (builds.has(name)) return builds.get(name);
      var b = bulk, heavy = name === 'line' ? 1.13 : 1, chestY = HIP + TRUNK, headAt = [0, chestY + 0.245, -0.055];
      var hipX = (name === 'line' ? 0.17 : 0.125) * b, armX = (PADS ? 0.28 : 0.25) * b;
      var bind = [], place = function (parent, x, y, z, rx, rz) {
        var m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx || 0, 0, rz || 0, 'XYZ')).setPosition(x, y, z);
        if (parent) m.premultiply(parent);
        bind.push(m);
        return m;
      };
      place(null, 0, HIP, 0); place(null, 0, chestY, 0); place(null, headAt[0], headAt[1], headAt[2]);
      [-1, 1].forEach(function (side) {
        var thigh = place(null, side * hipX, HIP, 0, 0.22, side * 0.13), shin = place(thigh, 0, -THIGH, 0, -0.45);
        place(shin, 0, -SHIN, 0, 0.23);
      });
      [-1, 1].forEach(function (side) { place(place(null, side * armX, chestY - 0.015, 0, 0.12, side * 0.72), 0, -UPPER, 0, 0.6); });
      var inverses = bind.map(function (m) { return m.clone().invert(); }), inv = inverses.map(function (m) { return m.elements; });
      var L = [0, 0, 0];
      var local = function (bone, x, y, z) {
        var e = inv[bone];
        L[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; L[1] = -(e[1] * x + e[5] * y + e[9] * z + e[13]); L[2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      };
      var wide = function (rings, k, deep) { return loft(rings.map(function (r) { return [r[0], r[1] * k, r[2] * (deep || k), r[3] || 0]; })); };

      var core = wide(PADS
        ? [[-0.13, 0.06, 0.07], [-0.08, 0.122, 0.108, 0.004], [-0.01, 0.15 * heavy, 0.12 * heavy, 0.004], [0.06, 0.149 * heavy, 0.118 * heavy], [0.12, 0.151 * heavy, 0.119 * heavy, -0.003], [0.2, 0.167 * heavy, 0.13 * heavy, -0.007], [0.3, 0.195, 0.147, -0.008], [0.4, 0.212, 0.154, -0.004], [0.48, 0.2, 0.142], [0.55, 0.13, 0.11], [0.6, 0.075, 0.075]]
        : [[-0.13, 0.06, 0.07], [-0.08, 0.128, 0.112, 0.004], [-0.01, 0.152, 0.122, 0.004], [0.06, 0.142, 0.114], [0.12, 0.134, 0.107, -0.002], [0.2, 0.143, 0.113, -0.006], [0.3, 0.172, 0.13, -0.01], [0.4, 0.196, 0.138, -0.008], [0.48, 0.19, 0.12, 0.002], [0.55, 0.12, 0.088, 0.006], [0.6, 0.07, 0.07]], b);
      var yoke = wide([[0.31, 0.185, 0.148, -0.004], [0.37, 0.228, 0.167, -0.004], [0.44, 0.262, 0.176], [0.5, 0.268, 0.168], [0.55, 0.215, 0.142], [0.6, 0.115, 0.105]], b);
      var neck = wide([[0.5, 0.09, 0.09], [0.59, 0.076, 0.078, -0.01], [0.66, 0.069, 0.073, -0.028], [0.74, 0.064, 0.069, -0.045]], b > 1 ? 1 + (b - 1) * 1.2 : 1);
      var upper = wide(PADS
        ? [[-0.05, 0.066, 0.07], [0.02, 0.08, 0.085], [0.08, 0.081, 0.086], [0.128, 0.079, 0.084], [0.139, 0.064, 0.069], [0.18, 0.062, 0.07, -0.003], [0.24, 0.054, 0.059], [0.3, 0.047, 0.05], [0.33, 0.046, 0.049]]
        : [[-0.05, 0.05, 0.058], [0.01, 0.07, 0.077], [0.07, 0.074, 0.08], [0.152, 0.075, 0.082], [0.163, 0.056, 0.063], [0.19, 0.056, 0.064, -0.003], [0.24, 0.051, 0.056], [0.3, 0.044, 0.047], [0.33, 0.043, 0.046]], b);
      var fore = wide([[-0.02, 0.045, 0.047], [0.04, 0.053, 0.055, -0.002], [0.09, 0.053, 0.052, -0.002], [0.16, 0.043, 0.041], [0.23, 0.033, 0.03], [0.27, 0.031, 0.028], [0.3, 0.03, 0.026]], b > 1 ? 1 + (b - 1) * 0.6 : 1);
      var thigh = wide(PADS
        ? [[-0.07, 0.08, 0.09], [0.03, 0.108, 0.122, 0.006], [0.12, 0.109, 0.121, -0.002], [0.22, 0.099, 0.108, -0.006], [0.32, 0.08, 0.085, -0.006], [0.41, 0.067, 0.072, -0.004], [0.47, 0.063, 0.067]]
        : [[-0.07, 0.085, 0.095], [0.03, 0.113, 0.127, 0.006], [0.12, 0.116, 0.126], [0.24, 0.112, 0.119], [0.253, 0.088, 0.094, -0.005], [0.32, 0.076, 0.08, -0.005], [0.41, 0.062, 0.066, -0.003], [0.47, 0.058, 0.062]], b);
      var shin = wide([[-0.03, 0.06, 0.063], [0.04, 0.061, 0.064, 0.002], [0.1, 0.066, 0.075, 0.014], [0.17, 0.064, 0.073, 0.016], [0.25, 0.052, 0.057, 0.009], [0.33, 0.041, 0.046, 0.003], [0.4, 0.037, 0.042], [0.45, 0.037, 0.042]], b > 1 ? 1 + (b - 1) * 0.8 : 1);

      // What is nearest at a point: trunk, leg or arm. Left out for the plain distance.
      var T = 0, G = 0, A = 0;
      function body(x, y, z) {
        var side = x < 0 ? 0 : 1, sx = Math.abs(x), h = y - HIP, d = core(x, h, z);
        d = join(d, ellipsoid(sx, h, z, 0.07 * b, -0.045, 0.052, 0.086 * b, 0.1, 0.082 * b), 0.05);
        if (name === 'line') d = join(d, ellipsoid(x, h, z, 0, 0.13, -0.045, 0.135 * b, 0.13, 0.105 * b), 0.07);
        if (PADS) {
          // Shoulder pads: a wide yoke, a chest plate either side of the breastbone, and a cap over each arm.
          var pads = yoke(x, h, z);
          pads = join(pads, ellipsoid(sx, h, z, 0.095 * b, 0.395, -0.105 * b, 0.095 * b, 0.085, 0.062 * b), 0.03);
          pads = join(pads, ellipsoid(sx, h, z, 0.09 * b, 0.4, 0.1 * b, 0.095 * b, 0.1, 0.06 * b), 0.03);
          pads = join(pads, ellipsoid(sx, h, z, armX + 0.002, 0.497, 0, 0.104 * b, 0.066, 0.117 * b), 0.035);
          d = join(d, pads, 0.022);
        } else {
          // A shirt: chest and shoulder blades underneath.
          d = join(d, ellipsoid(sx, h, z, 0.08 * b, 0.39, -0.085 * b, 0.085 * b, 0.07, 0.05 * b), 0.05);
          d = join(d, ellipsoid(sx, h, z, 0.19 * b, 0.485, 0.002, 0.09 * b, 0.055, 0.075 * b), 0.06);
        }
        T = d;
        var n = neck(x, h, z);
        d = join(d, n, 0.022);
        T = Math.min(T, n);
        // Legs.
        local(LEG[side], x, y, z);
        var g = thigh(L[0], L[1], L[2]);
        g = join(g, ellipsoid(L[0], L[1], L[2], 0, 0.2, -0.045 * b, 0.07 * b, 0.13, 0.066 * b), 0.04);
        g = join(g, ellipsoid(L[0], L[1], L[2], 0, 0.435, -0.028 * b, 0.05 * b, 0.062, 0.05 * b), 0.025);
        local(LEG[side] + 1, x, y, z);
        g = join(g, shin(L[0], L[1], L[2]), 0.02);
        G = g;
        d = join(d, g, 0.045);
        // Arms.
        local(ARM[side], x, y, z);
        var a = upper(L[0], L[1], L[2]);
        local(ARM[side] + 1, x, y, z);
        a = join(a, fore(L[0], L[1], L[2]), 0.02);
        A = a;
        return join(d, a, 0.03);
      }
      // One hand and one shoe, in their bone's own space ("down" is along the limb).
      function hand(side) {
        return function (x, y, z) {
          var s = -y, q = x * side;
          var d = ellipsoid(q, s, z, -0.002, 0.316, 0, 0.0185, 0.045, 0.043);
          d = join(d, capsule(q, s, z, [0, 0.25, 0], [0, 0.29, 0], 0.034, 0.029), 0.02);
          for (var f = 0; f < 4; f++) {
            var w = -0.0285 + f * 0.019, long = [0.066, 0.076, 0.071, 0.056][f];
            var knuckle = [-0.004, 0.345, w], mid = [-0.012, 0.345 + long * 0.55, w * 1.06], tip = [-0.03, 0.345 + long * 0.95, w * 1.02];
            d = join(d, Math.min(capsule(q, s, z, knuckle, mid, 0.0112, 0.0103), capsule(q, s, z, mid, tip, 0.0103, 0.0088)), 0.006);
          }
          return join(d, Math.min(capsule(q, s, z, [-0.006, 0.292, -0.032], [-0.02, 0.33, -0.058], 0.0145, 0.0118), capsule(q, s, z, [-0.02, 0.33, -0.058], [-0.03, 0.362, -0.064], 0.0118, 0.0095)), 0.01);
        };
      }
      function shoe(x, y, z) {
        var d = ellipsoid(x, y, z, 0, -0.043, 0.036, 0.041, 0.05, 0.052);
        d = join(d, capsule(x, y, z, [0, -0.02, 0.0], [0, -0.064, -0.115], 0.044, 0.03), 0.03);
        d = join(d, ellipsoid(x, y, z, 0, -0.066, -0.125, 0.05, 0.03, 0.075), 0.03);
        d = join(d, ellipsoid(x, y, z, 0, 0.012, 0.004, 0.046, 0.034, 0.05), 0.02);
        d = join(d, ellipsoid(x, y, z, 0, -0.08, -0.05, 0.047, 0.016, 0.125), 0.012);
        return carve(d, -(y + 0.09), 0.008);
      }
      // A plain head: brow, nose, jaw, no particular person.
      function head(x, y, z) {
        var sx = Math.abs(x), d = ellipsoid(x, y, z, 0, 0.012, 0.012, 0.079, 0.1, 0.098);
        d = join(d, ellipsoid(x, y, z, 0, -0.05, -0.028, 0.06, 0.072, 0.07), 0.04);
        d = join(d, ellipsoid(x, y, z, 0, -0.106, -0.058, 0.027, 0.02, 0.026), 0.03);
        d = join(d, ellipsoid(sx, y, z, 0.03, 0.014, -0.078, 0.032, 0.011, 0.014), 0.02);
        d = carve(d, -ellipsoid(sx, y, z, 0.032, -0.008, -0.106, 0.019, 0.013, 0.017), 0.016);
        d = join(d, capsule(x, y, z, [0, 0.0, -0.09], [0, -0.034, -0.109], 0.0085, 0.0125), 0.014);
        d = join(d, ellipsoid(x, y, z, 0, -0.071, -0.088, 0.024, 0.0105, 0.012), 0.012);
        if (!PADS) {
          d = join(d, ellipsoid(sx, y, z, 0.083, -0.012, 0.006, 0.011, 0.028, 0.018), 0.008);
          if (kit === 'flag') d = join(d, carve(ellipsoid(x, y, z, 0, 0.024, 0.018, 0.0875, 0.1, 0.103), -(y - 0.052 - (z < -0.03 ? (-0.03 - z) * 0.12 : (-0.03 - z) * 0.75)), 0.012), 0.006);
        }
        return d;
      }

      // "only": 0 or 1 for just the left or right arm (the quarterback's own, seen from his eyes).
      function sculpt(only) {
      // ---- Put together: position, normal, the bones that move it, and what the painter needs to know:
      // gear = (metres down the arm, metres down the leg, limb front/back, limb outside), bake = (shade, part).
      var position = [], normal = [], bones = [], weights = [], gear = [], bake = [], index = [];
      var shaded = function (field, x, y, z, nx, ny, nz) {
        var light = 1;
        [[0.025, 0.42], [0.06, 0.34], [0.12, 0.3]].forEach(function (s) {
          var p = [x + nx * s[0], y + ny * s[0], z + nz * s[0]];
          var open = Math.min(field(p[0], p[1], p[2]), ellipsoid(p[0], p[1], p[2], headAt[0], headAt[1], headAt[2], 0.135, 0.145, 0.155));
          light -= s[1] * clamp01(1 - open / s[0]);
        });
        return clamp01(light);
      };
      var put = function (skin, make) {
        var from = position.length / 3;
        for (var i = 0; i < skin.spots.length; i += 3) make(skin.spots[i], skin.spots[i + 1], skin.spots[i + 2], skin.normals[i], skin.normals[i + 1], skin.normals[i + 2]);
        for (i = 0; i < skin.index.length; i++) index.push(skin.index[i] + from);
      };
      var carry = function (list) {
        list.sort(function (a, b) { return b[1] - a[1]; });
        var sum = 0;
        for (var i = 0; i < 4; i++) sum += list[i] ? list[i][1] : 0;
        for (i = 0; i < 4; i++) { bones.push(list[i] ? list[i][0] : 0); weights.push(list[i] ? list[i][1] / sum : 0); }
      };
      var reach = armX + 0.58, floor = 0.04;
      var armField = function (x, y, z) { body(x, y, z); return A; }, own = only !== undefined;
      var box = own ? (only ? [[0.2, 0.7, -0.4], [reach, 1.6, 0.2]] : [[-reach, 0.7, -0.4], [-0.2, 1.6, 0.2]]) : [[-reach, floor, -0.36], [reach, 1.64, 0.3]];
      put(skinOf(own ? armField : body, box[0], box[1], own ? DETAIL[0] * 0.6 : DETAIL[0]), function (x, y, z, nx, ny, nz) {
        body(x, y, z);
        var t = T, g = G, a = A, side = x < 0 ? 0 : 1, sign = side ? 1 : -1;
        local(ARM[side], x, y, z);
        // The outside of the shoulder belongs to the arm as well, or the pad would poke through the sleeve.
        var s = L[1], ax = L[0], az = L[2], outer = smooth(1 + ax * sign / 0.06) * smooth((s + 0.01) / 0.09);
        var onArm = Math.max(smooth(0.5 + (t - a) / 0.05) * smooth((s + 0.03) / 0.1), outer);
        local(ARM[side] + 1, x, y, z);
        var bent = smooth((s - UPPER + 0.045) / 0.09), down = s + (UPPER + L[1] - s) * bent;
        // The cap over the shoulder rides along with the arm a little.
        var cap = PADS ? smooth((Math.abs(x) - armX + 0.09) / 0.12) * smooth((y - chestY + 0.09) / 0.08) * 0.38 : smooth((Math.abs(x) - armX + 0.08) / 0.12) * 0.5 * smooth((y - chestY + 0.12) / 0.1);
        var arm = Math.max(onArm, y > chestY - 0.16 ? cap : 0);
        local(LEG[side], x, y, z);
        var u = L[1], onLeg = smooth(0.5 + (t - g) / 0.07) * smooth((u + 0.07) / 0.17) * (1 - onArm), lx = L[0] * sign, lz = L[2];
        local(LEG[side] + 1, x, y, z);
        var kneeling = smooth((u - THIGH + 0.05) / 0.1), under = u + (THIGH + L[1] - u) * kneeling;
        if (kneeling > 0.5) { lx = L[0] * sign; lz = L[2]; }
        if (own) { arm = onArm = 1; onLeg = 0; down = Math.max(down, 0.02); }
        var h = y - HIP, up = smooth((h - 0.03) / 0.27), nod = smooth((h - 0.6) / 0.09) * (1 - arm), trunk = 1 - Math.max(arm, onLeg);
        carry([[PELVIS, trunk * (1 - up)], [CHEST, trunk * up * (1 - nod)], [HEAD, trunk * up * nod], [LEG[side], onLeg * (1 - kneeling)], [LEG[side] + 1, onLeg * kneeling], [ARM[side], arm * (1 - bent)], [ARM[side] + 1, arm * bent]].filter(function (w) { return w[1] > 0.004; }));
        position.push(x, y, z); normal.push(nx, ny, nz);
        var armed = own ? 1 : smooth((s - 0.015) / 0.045) * smooth((0.2 - Math.sqrt(ax * ax + az * az)) / 0.03) * smooth(onArm * 8);
        gear.push(armed > 0 ? Math.max(0, down) * armed : 0, onLeg > 0.02 ? Math.max(0, under) * smooth(onLeg * 3) : 0, onLeg > 0.02 ? lz : az, onLeg > 0.02 ? lx : down);
        bake.push(own ? 0.75 + 0.25 * smooth((down - 0.1) / 0.1) : shaded(body, x, y, z, nx, ny, nz), 0);
      });
      var e = new THREE.Vector3(), nv = new THREE.Vector3();
      var attach = function (skin, bone, part, shade, sign) {
        put(skin, function (x, y, z, nx, ny, nz) {
          e.set(x, y, z).applyMatrix4(bind[bone]); nv.set(nx, ny, nz).transformDirection(bind[bone]);
          position.push(e.x, e.y, e.z); normal.push(nv.x, nv.y, nv.z);
          bones.push(bone, 0, 0, 0); weights.push(1, 0, 0, 0);
          gear.push(x * sign, y, z, 0); bake.push(shade(x, y, z, nx, ny, nz), part);
        });
      };
      [0, 1].forEach(function (side) {
        if (own && side !== only) return;
        var sign = side ? 1 : -1, grip = hand(sign), near = function (field) {
          return function (x, y, z, nx, ny, nz) { return clamp01(1 - 0.5 * clamp01(1 - field(x + nx * 0.012, y + ny * 0.012, z + nz * 0.012) / 0.012) - 0.4 * clamp01(1 - field(x + nx * 0.03, y + ny * 0.03, z + nz * 0.03) / 0.03)); };
        };
        attach(skinOf(grip, [-0.065, -0.455, -0.095], [0.065, -0.24, 0.065], DETAIL[1]), ARM[side] + 1, 1, near(grip), sign);
        if (!own) attach(skinOf(shoe, [-0.075, -0.115, -0.225], [0.075, 0.07, 0.115], DETAIL[2]), LEG[side] + 2, 2, near(shoe), sign);
      });
      if (!own) attach(skinOf(head, PADS ? [-0.1, -0.15, -0.15] : [-0.125, -0.16, -0.16], PADS ? [0.1, 0.09, 0.03] : [0.125, 0.16, 0.15], DETAIL[3]), HEAD, 3, function (x, y, z, nx, ny, nz) {
        // Inside the helmet it is darker towards the top and the sides.
        var open = clamp01(1 - 0.7 * clamp01(1 - head(x + nx * 0.02, y + ny * 0.02, z + nz * 0.02) / 0.02));
        return PADS ? open * (0.42 + 0.58 * smooth((0.045 - y) / 0.075) * smooth((0.092 - Math.abs(x)) / 0.05)) : open * (0.7 + 0.3 * smooth((y + 0.13) / 0.06));
      }, 1);
      if (PADS && !own) {
        // The towel some players tuck in their belt. Players without one fold it away (see "towel" below).
        var cloth = { spots: [], normals: [], index: [] };
        for (var r = 0; r <= 4; r++) for (var q = 0; q < 2; q++) { cloth.spots.push(0.035 + q * 0.085, 0.005 - r * 0.062, 0.138 * b * heavy + r * 0.008 - (r === 0 ? 0.03 : 0)); cloth.normals.push(q ? 0.3 : -0.3, 0.1, 0.95); }
        for (r = 0; r < 4; r++) { var c = r * 2; cloth.index.push(c, c + 2, c + 1, c + 1, c + 2, c + 3, c, c + 1, c + 2, c + 1, c + 3, c + 2); }
        attach(cloth, PELVIS, 4, function (x, y) { return 0.75 + 0.25 * smooth((0.02 - y) / 0.1); }, 1);
      }

      var geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(normal, function (n) { return Math.round(n * 127); }), 3, true));
      geometry.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(bones, 4));
      geometry.setAttribute('skinWeight', new THREE.BufferAttribute(Uint8Array.from(weights, function (w) { return Math.round(w * 255); }), 4, true));
      geometry.setAttribute('gear', new THREE.Float32BufferAttribute(gear, 4));
      geometry.setAttribute('bake', new THREE.Float32BufferAttribute(bake, 2));
      geometry.setIndex(index);
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.5);
      geometry.boundingBox = new THREE.Box3(new THREE.Vector3(-1, -0.2, -1), new THREE.Vector3(1, 2.1, 1));
      return geometry;
      }
      var made = { geometry: sculpt(), inverses: inverses, sculpt: sculpt };
      builds.set(name, made);
      return made;
    }

    // ---------------------------------------------------------------- The helmet
    // A shell with a clean, rimmed opening, a cage of bars, a chin strap and, for some, a dark visor. In 7v7
    // it is a soft padded cap. Positions are measured from the middle of the head. "part" says what it is:
    // 0 shell, 1 bars, 2 strap, 3 visor, 4 padding.
    var caps = new Map();
    function cap(visor) {
      if (caps.has(visor)) return caps.get(visor);
      var position = [], normal = [], part = [], index = [], AROUND = DETAIL[4], BACK = DETAIL[5], soft = !PADS;
      var push = function (x, y, z, nx, ny, nz, p) { var s = Math.hypot(nx, ny, nz) || 1; position.push(x, y, z); normal.push(nx / s, ny / s, nz / s); part.push(p); return part.length - 1; };
      // The opening, as the angle from the way it faces, around it from the brow (0) to the neck (180).
      var tilt = soft ? 1.12 : 0.72, F = [0, -Math.sin(tilt), -Math.cos(tilt)], U = [0, Math.cos(tilt), -Math.sin(tilt)];
      var opening = soft ? [[0, 1.45], [60, 1.46], [100, 1.5], [140, 1.46], [180, 1.42]] : [[0, 1.0], [40, 1.03], [72, 1.13], [98, 1.12], [122, 0.98], [138, 1.0], [152, 1.22], [166, 1.5], [180, 1.6]];
      var edgeAt = function (degrees) {
        var i = 0;
        while (i < opening.length - 2 && degrees > opening[i + 1][0]) i++;
        return opening[i][1] + (opening[i + 1][1] - opening[i][1]) * smooth((degrees - opening[i][0]) / (opening[i + 1][0] - opening[i][0]));
      };
      var R = soft ? [0.107, 0.122, 0.126] : [0.129, 0.142, 0.154];
      var shell = function (around, back, scale, wanted, inward) {
        var rows = [], a, r;
        for (r = 0; r <= back; r++) {
          var row = [];
          for (a = 0; a < around; a++) {
            var turn = a / around * Math.PI * 2, degrees = Math.abs(((turn * 180 / Math.PI) + 180) % 360 - 180), from = edgeAt(degrees), angle = from + (Math.PI - 0.0001 - from) * r / back;
            var c = Math.cos(angle), s = Math.sin(angle), up = s * Math.cos(turn), out = s * Math.sin(turn);
            var d = [out, F[1] * c + U[1] * up, F[2] * c + U[2] * up];
            // Flat over the ears, full at the back, a soft ridge along the top.
            var grow = scale * (1 + (soft ? 0.02 * Math.cos(d[0] * 26) * (d[1] > 0 ? 1 : 0.3) : 0.03 * smooth((d[2] - 0.1) / 0.6) * smooth((0.6 - d[1]) / 0.8) + 0.022 * smooth((d[1] - 0.2) / 0.5) * smooth((0.34 - Math.abs(d[0])) / 0.12) - 0.02 * smooth((Math.abs(d[0]) - 0.75) / 0.2)));
            var n = [d[0] / R[0], d[1] / R[1], d[2] / R[2]];
            row.push(push(d[0] * R[0] * grow, d[1] * R[1] * grow, d[2] * R[2] * grow, n[0] * inward, n[1] * inward, n[2] * inward, wanted));
          }
          rows.push(row);
        }
        for (r = 0; r < back; r++) for (a = 0; a < around; a++) {
          var p = rows[r][a], q = rows[r][(a + 1) % around], m = rows[r + 1][a], o = rows[r + 1][(a + 1) % around];
          if (inward > 0) index.push(p, m, q, q, m, o); else index.push(p, q, m, q, o, m);
        }
        return rows[0];
      };
      var outside = shell(AROUND, BACK, 1, 0, 1), inside = shell(AROUND, Math.max(3, BACK >> 1), 0.9, 4, -1);
      // The rim.
      for (var a = 0; a < AROUND; a++) {
        var n = (a + 1) % AROUND, corners = [outside[a], outside[n], inside[a], inside[n]].map(function (i) { return push(position[i * 3], position[i * 3 + 1], position[i * 3 + 2], F[0], F[1], F[2], soft ? 0 : 5); });
        index.push(corners[0], corners[2], corners[1], corners[1], corners[2], corners[3]);
      }
      var tube = function (points, radius, wanted, steps, flat) {
        var curve = new THREE.CatmullRomCurve3(points.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }));
        var SIDES = LEVEL === 'high' ? 5 : 4, g = new THREE.TubeGeometry(curve, LEVEL === 'high' ? steps : Math.ceil(steps * 0.7), radius, SIDES), at = g.attributes.position, no = g.attributes.normal, from = part.length;
        for (var i = 0; i < at.count; i++) push(at.getX(i), at.getY(i) , at.getZ(i), no.getX(i), no.getY(i), no.getZ(i), wanted);
        for (i = 0; i < g.index.count; i++) index.push(g.index.array[i] + from);
        g.dispose();
      };
      if (!soft) {
        [[-0.022, 0.119, 0.176], [-0.066, 0.115, 0.187], [-0.108, 0.098, 0.176]].forEach(function (row) {
          var y = row[0], w = row[1], z = row[2];
          tube([[-w, y + 0.01, -0.058], [-w * 0.86, y + 0.002, -z * 0.72], [-w * 0.42, y - 0.003, -z * 0.965], [0, y - 0.004, -z], [w * 0.42, y - 0.003, -z * 0.965], [w * 0.86, y + 0.002, -z * 0.72], [w, y + 0.01, -0.058]], 0.0056, 1, 12);
        });
        [-1, 1].forEach(function (side) {
          tube([[side * 0.036, -0.068, -0.186], [side * 0.036, -0.092, -0.184], [side * 0.034, -0.112, -0.174]], 0.0052, 1, 4);
          tube([[side * 0.099, -0.02, -0.128], [side * 0.1, -0.066, -0.135], [side * 0.085, -0.108, -0.128]], 0.0052, 1, 6);
          tube([[side * 0.118, -0.03, -0.03], [side * 0.082, -0.1, -0.07], [side * 0.03, -0.128, -0.1]], 0.0065, 2, 6);
        });
        tube([[-0.034, -0.127, -0.098], [0, -0.128, -0.112], [0.034, -0.127, -0.098]], 0.0135, 2, 5);
        if (visor) {
          var W = 10, H = 3, first = part.length;
          for (var j = 0; j <= H; j++) for (var i = 0; i <= W; i++) {
            var turn = (i / W - 0.5) * 2.05, y = 0.04 - j / H * 0.062, x = Math.sin(turn) * 0.113, z = -Math.cos(turn) * 0.15 + 0.008;
            push(x, y, z, Math.sin(turn), 0.12, -Math.cos(turn), 3);
          }
          for (j = 0; j < H; j++) for (i = 0; i < W; i++) { var k = first + j * (W + 1) + i, below = k + W + 1; index.push(k, k + 1, below, k + 1, below + 1, below); }
        }
      }
      var geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      geometry.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
      geometry.setIndex(index);
      caps.set(visor, geometry);
      return geometry;
    }

    // ---------------------------------------------------------------- Paint
    // The digits 0 to 9 side by side: red is the figure, green the figure with its outline.
    var digits = (function () {
      var canvas = document.createElement('canvas'), S = LEVEL === 'high' ? 128 : 96, c;
      canvas.width = S * 10; canvas.height = S;
      c = canvas.getContext('2d');
      c.fillStyle = '#000'; c.fillRect(0, 0, S * 10, S);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      c.font = '900 ' + Math.round(S * 0.86) + 'px "Arial Black", Impact, Arial, sans-serif';
      for (var i = 0; i < 10; i++) {
        var wide = c.measureText(String(i)).width, squeeze = Math.min(1, S * 0.74 / wide);
        c.save(); c.translate((i + 0.5) * S, S * 0.53); c.scale(squeeze, 1.02);
        c.strokeStyle = '#0f0'; c.lineWidth = S * 0.13; c.strokeText(String(i), 0, 0);
        c.fillStyle = '#ff0'; c.fillText(String(i), 0, 0);
        c.restore();
      }
      var map = new THREE.CanvasTexture(canvas);
      map.anisotropy = Math.min(4, realism.anisotropy || 4);
      return map;
    })();

    var f = function (v) { return Number(v).toFixed(4); };
    var BODY_VERTEX = ['attribute vec4 gear;', 'attribute vec2 bake;', 'uniform float towel;', 'varying vec3 vRest;', 'varying vec4 vGear;', 'varying vec2 vBake;'].join('\n');
    var NOISE = ['float hash1(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}',
      'float noise3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hash1(i),hash1(i+vec3(1,0,0)),f.x),mix(hash1(i+vec3(0,1,0)),hash1(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash1(i+vec3(0,0,1)),hash1(i+vec3(1,0,1)),f.x),mix(hash1(i+vec3(0,1,1)),hash1(i+vec3(1,1,1)),f.x),f.y),f.z);}'].join('\n');
    var BODY_FRAGMENT = ['varying vec3 vRest;', 'varying vec4 vGear;', 'varying vec2 vBake;', 'uniform vec3 uJersey, uPants, uTrim, uSkin, uSleeve, uSock, uGlove, uShoe, uHair, uFigure;', 'uniform vec3 uNumber;', 'uniform float uBand;', 'uniform sampler2D digits;',
      'float softness, crease;',
      'float past(float edge, float x, float w) { return smoothstep(edge - w, edge + w, x); }',
      'float within(float a, float b, float x, float w) { return past(a, x, w) * (1. - past(b, x, w)); }',
      realism.high ? NOISE : ''].join('\n');
    var SLEEVE = PADS ? 0.134 : 0.158, HEM = PADS ? 0.505 : 0.247, COLLAR = PADS ? 0.62 : 0.568;
    var PAINTING = [
      'float arm = vGear.x, leg = vGear.y, high = vRest.y - ' + f(HIP) + ';',
      'float wa = fwidth(arm) * .7 + 1e-5, wl = fwidth(leg) * .7 + 1e-5, wh = fwidth(high) * .7 + 1e-5, wz = fwidth(vGear.z) * .7 + 1e-5, wr = fwidth(vRest.z) * .7 + 1e-5;',
      // The number on the chest (smaller) and the back.
      'float back = step(0., vRest.z), tall = mix(.225, .265, back), two = step(-.5, uNumber.x);',
      'vec2 place = vec2(mix(-vRest.x, vRest.x, back) / (tall * .92), (high - mix(' + f(PADS ? 0.325 : 0.315) + ', ' + f(PADS ? 0.33 : 0.32) + ', back)) / tall + .5);',
      'vec2 left = vec2(place.x + .895, place.y), right = vec2(place.x + mix(.5, .105, two), place.y);',
      'vec2 du = vec2(.1, 1.);',
      'vec4 inkR = texture2D(digits, (clamp(right, .02, .98) + vec2(uNumber.y, 0.)) * du);',
      'vec4 inkL = texture2D(digits, (clamp(left, .02, .98) + vec2(max(uNumber.x, 0.), 0.)) * du);',
      'float onR = step(0., right.x) * step(right.x, 1.) * step(0., right.y) * step(right.y, 1.), onL = two * step(0., left.x) * step(left.x, 1.) * step(0., left.y) * step(left.y, 1.);',
      'vec2 ink = max(inkR.rg * onR, inkL.rg * onL) * step(arm, .015) * step(' + f(0.1) + ', high) * (1. - step(' + f(0.56) + ', high));',
      'vec3 dark = uJersey * .3, c; softness = 1.;',
      'if (vBake.y < .5) {',
      // Trunk: jersey with darker side panels, belt, pants.
      '  float panel = within(-.034, .034, vRest.z + .012, wr) * (1. - past(.36, high, wh));',
      '  vec3 jersey = mix(uJersey, uJersey * .5, panel);',
      '  float piping = max(within(-.040, -.034, vRest.z + .012, wr), within(.034, .040, vRest.z + .012, wr)) * (1. - past(.355, high, wh));',
      '  jersey = mix(jersey, uTrim, piping * .85);',
      '  jersey = mix(jersey, dark, smoothstep(.3, .6, ink.y) * .9); jersey = mix(jersey, uFigure, smoothstep(.35, .65, ink.x));',
      '  float neckline = high - vRest.z * .1 + abs(vRest.x) * .05, wn = fwidth(neckline) * .7 + 1e-5, ring = 1. - step(.135, length(vRest.xz));',
      '  jersey = mix(jersey, uTrim, past(' + f(COLLAR - 0.014) + ', neckline, wn) * ring); jersey = mix(jersey, uSkin, past(' + f(COLLAR) + ', neckline, wn) * ring);',
      '  softness = 1. - .9 * past(' + f(COLLAR) + ', neckline, wn) * ring;',
      PADS ? '  c = mix(uPants, vec3(.012), past(.052, high, wh)); c = mix(c, jersey, past(.084, high, wh));'
        : '  c = mix(uPants, vec3(.012), past(.058, high, wh)); c = mix(c, jersey, past(.078, high, wh));',
      // Sleeve with two stripes, then skin or a long sleeve, then tape at the wrist.
      // (arm says where the arm is, along how far down it: that one is exact, so the hem is a clean line)
      '  float along = vGear.w, wd = fwidth(along) * .7 + 1e-5;',
      '  if (arm > .015 && leg < .004 && (along < ' + f(SLEEVE - 0.05) + ' || arm > along * .5)) {',
      '    vec3 sleeve = mix(uJersey, uTrim, max(within(' + f(SLEEVE - 0.044) + ', ' + f(SLEEVE - 0.03) + ', along, wd), within(' + f(SLEEVE - 0.018) + ', ' + f(SLEEVE - 0.004) + ', along, wd)));',
      '    c = mix(arm < .05 ? c : sleeve, sleeve, past(.03, arm, .012)); float bare = past(' + f(SLEEVE + 0.004) + ', along, wd);',
      '    c *= 1. - .6 * past(' + f(SLEEVE - 0.002) + ', along, .003);',
      '    c = mix(c, uSleeve * (.62 + .38 * smoothstep(' + f(SLEEVE) + ', ' + f(SLEEVE + 0.05) + ', arm)), bare); c = mix(c, uTrim * .92, past(.545, along, wd)); softness = 1. - bare * .88;',
      '  }',
      // Pants with a stripe, sock with two bands.
      '  if (leg > .004) {',
      '    vec3 pants = mix(uPants, ' + (PADS ? 'uTrim' : 'uTrim') + ', within(-.017, .017, vGear.z, wz) * step(0., vGear.w)); pants = mix(pants, uJersey, within(-.0065, .0065, vGear.z, wz) * step(0., vGear.w));',
      '    float below = past(' + f(HEM) + ', leg, wl);',
      '    pants *= 1. - .35 * within(' + f(HEM - 0.012) + ', ' + f(HEM) + ', leg, wl);',
      PADS ? '    vec3 sock = mix(uSock, uJersey, max(within(.545, .563, leg, wl), within(.578, .596, leg, wl)));'
        : '    vec3 sock = mix(uSleeve, uSock, past(.66, leg, wl)); sock = mix(sock, uJersey, within(.672, .69, leg, wl));',
      '    float hips = past(.052, high, wh) * step(leg, .12);',
      '    c = mix(mix(pants, sock, below), c, hips); softness = mix(.55, ' + (PADS ? '.8' : '.15 + .7 * past(.66, leg, wl)') + ', below);',
      '  } else if (high < .06) softness = .55;',
      '} else if (vBake.y < 1.5) {',
      // Gloves: a cuff, and a lighter palm.
      '  c = mix(uGlove, uTrim, past(-.268, vGear.y, fwidth(vGear.y))); softness = .3;',
      '} else if (vBake.y < 2.5) {',
      // Shoes: upper, a slanted stripe, white sole.
      '  float up = vGear.y, wu = fwidth(up) * .7 + 1e-5, slant = vGear.z + up * .7, ws = fwidth(slant) * .7 + 1e-5;',
      '  c = mix(uShoe, uShoe.r > .4 ? uJersey : uTrim, max(within(-.052, -.036, slant, ws), within(-.026, -.01, slant, ws)) * step(up, -.022) * step(.012, abs(vGear.x)));',
      '  c = mix(c, uSock, past(.02, up, wu)); c = mix(uShoe.r > .4 ? vec3(.05) : vec3(.82), c, past(-.0735, up, wu)); softness = .1;',
      '} else if (vBake.y < 3.5) {',
      // A plain face: eyes, brows and lips only hinted at.
      '  vec3 h = vGear.xyz; float ax = abs(h.x), front = step(h.z, -.06);',
      '  c = uSkin;',
      '  float eye = 1. - smoothstep(.8, 1.1, length(vec2((ax - .0315) / .0135, (h.y + .008) / .0062)));',
      '  float iris = 1. - smoothstep(.8, 1.15, length(vec2(ax - .031, h.y + .0075) / .0058));',
      '  c = mix(c, vec3(.7), eye * front); c = mix(c, vec3(.02, .015, .01), iris * front);',
      '  c = mix(c, uHair, .8 * front * (1. - smoothstep(.7, 1.2, length(vec2((ax - .033) / .02, (h.y - .0125 + ax * .05) / .0045)))));',
      '  c = mix(c, uSkin * vec3(.62, .42, .4), .75 * front * (1. - smoothstep(.6, 1.1, length(vec2(h.x / .024, (h.y + .071) / .0075)))));',
      kit === 'flag' ? '  float line = h.y - .052 - (h.z < -.03 ? (-.03 - h.z) * .12 : (-.03 - h.z) * .75), wf = fwidth(line) + 1e-5; c = mix(c, uHair, past(0., line, wf)); c = mix(c, uJersey, uBand * within(.0, .021, h.y - .034, fwidth(h.y)));' : '',
      '  softness = .05;',
      '} else { c = vec3(.86); softness = .7; }',
      realism.high ? '' : 'c *= 1. + .07 * softness * sin(vRest.y * 74. + 2.2 * sin(vRest.x * 33.)) * sin(vRest.x * 27. + vRest.z * 31. + vRest.y * 15.);',
      'c *= mix(.34, 1., vBake.x);',
      'diffuseColor.rgb = c;',
    ].join('\n');
    // Folds in the cloth (High): they catch the light, and only run where there is cloth.
    var FOLDS = [
      'crease = noise3(vRest * vec3(11., 30., 11.)) * .6 + noise3(vRest * vec3(26., 60., 26.) + 7.) * .4;',
      'diffuseColor.rgb *= mix(1., .87 + .26 * crease, step(.3, softness));',
    ].join('\n');
    var FOLD_LIGHT = ['#include <normal_fragment_maps>',
      '{ vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition); float bump = crease * softness * .008;',
      '  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);',
      '  vec3 slope = sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2);',
      '  float near = 1. - smoothstep(9., 22., length(vViewPosition));',
      '  normal = normalize(mix(normal, normalize(abs(det) * normal + slope + normal * 1e-9), near)); }'].join('\n');
    // Light from the sky along the edges, so that a player stands out from the stands behind him.
    var RIM = '#include <emissivemap_fragment>\n{ float rim = 1. - max(dot(normalize(vViewPosition), normal), 0.); totalEmissiveRadiance += diffuseColor.rgb * vec3(.55, .7, 1.) * pow(rim, 3.) * (.35 + .65 * max(normal.y, 0.)) * vBake.x * .55; }';

    function painted(paint) {
      var mat = realism.high ? new THREE.MeshStandardMaterial({ roughness: 0.8 }) : new THREE.MeshLambertMaterial();
      mat.onBeforeCompile = function (shader) {
        Object.assign(shader.uniforms, paint);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + BODY_VERTEX)
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vGear = gear; vBake = bake;\nif (bake.y > 3.5 && towel < .5) transformed = vec3(0., ' + f(HIP) + ', 0.);');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + BODY_FRAGMENT)
          .replace('#include <color_fragment>', '#include <color_fragment>\n' + PAINTING + (realism.high ? '\n' + FOLDS : ''))
          .replace('#include <emissivemap_fragment>', RIM);
        if (realism.high) shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.52, .9, softness);').replace('#include <normal_fragment_maps>', FOLD_LIGHT);
      };
      mat.customProgramCacheKey = function () { return 'qb-athlete-' + kit + '-' + LEVEL; };
      return realism.special(mat, paint.uJersey.value);
    }
    var HELMET_PAINT = ['diffuseColor.rgb = uShell;', 'float wx = fwidth(vRest.x) * .7 + 1e-5, sideX = abs(vRest.x);',
      'gloss = 1.;',
      'if (vPart < .5) {',
      PADS ? '  float stripe = 1. - smoothstep(.0145 - wx, .0145 + wx, sideX), pin = smoothstep(.02 - wx, .02 + wx, sideX) * (1. - smoothstep(.0245 - wx, .0245 + wx, sideX)); diffuseColor.rgb = mix(diffuseColor.rgb, uTrim, max(stripe, pin) * step(-.06, vRest.y + max(vRest.z, 0.)));'
        : '  gloss = 0.; diffuseColor.rgb *= .78 + .22 * smoothstep(-.6, .4, cos(vRest.x * 235.));',
      PADS ? '  float ear = length(vRest.yz - vec2(-.028, .004)), we = fwidth(ear) * .7 + 1e-5; diffuseColor.rgb = mix(vec3(.01), diffuseColor.rgb, smoothstep(.0125 - we, .0125 + we, ear));' : '',
      '  diffuseColor.rgb *= .72 + .28 * smoothstep(-.12, .03, vRest.y);',
      '} else if (vPart < 1.5) { diffuseColor.rgb = uBars; gloss = .55; }',
      'else if (vPart < 2.5) { diffuseColor.rgb = vec3(.8); gloss = 0.; }',
      'else if (vPart < 3.5) { diffuseColor.rgb = vec3(.012, .014, .022); }',
      'else if (vPart < 4.5) { diffuseColor.rgb = vec3(.012); gloss = 0.; }',
      'else { diffuseColor.rgb = vec3(.03); gloss = 0.; }'].join('\n');
    function helmetMaterial(colours) {
      var mat;
      if (realism.high && PADS) mat = new THREE.MeshPhysicalMaterial({ roughness: 0.42, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.35 });
      else if (realism.high) mat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
      else mat = new THREE.MeshPhongMaterial({ shininess: PADS ? 70 : 6, specular: PADS ? 0x8a8a8a : 0x101010, envMap: PADS ? realism.environment : null, combine: THREE.MixOperation, reflectivity: 0.16 });
      mat.onBeforeCompile = function (shader) {
        Object.assign(shader.uniforms, colours);
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float part;\nvarying float vPart;\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = part; vRest = position;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPart;\nvarying vec3 vRest;\nuniform vec3 uShell, uTrim, uBars;\nfloat gloss;')
          .replace('#include <color_fragment>', '#include <color_fragment>\n' + HELMET_PAINT)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.85, roughnessFactor, gloss);')
          .replace('#include <specularmap_fragment>', '#include <specularmap_fragment>\nspecularStrength *= gloss;')
          .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= step(.7, gloss);\n#endif');
      };
      mat.customProgramCacheKey = function () { return 'qb-helmet-' + kit + '-' + LEVEL; };
      return realism.special(mat, colours.uShell.value);
    }

    // ---------------------------------------------------------------- Who wears what
    var colour = function (hex) { return { value: new THREE.Color(hex) }; };
    var KITS = {
      offence: { uJersey: colour(0x1a4bb5), uPants: colour(PADS ? 0xd3d8df : 0x16356f), uTrim: colour(0xf4f6f8), uSock: colour(PADS ? 0xeceef1 : 0xf1f3f5), uGlove: colour(0x173f96), uFigure: colour(0xffffff) },
      defence: { uJersey: colour(0xbd1f1f), uPants: colour(0x252c36), uTrim: colour(0xf1f5f9), uSock: colour(PADS ? 0xeceef1 : 0xf1f3f5), uGlove: colour(0x17191d), uFigure: colour(0xffffff) },
    };
    var SKINS = [0xc68e6a, 0x9a6444, 0x6f442d, 0xe0ac86], HAIRS = [0x1c1917, 0x3b2416, 0x5a3a22];
    var shells = {};
    [['offence', 0x153f9c], ['defence', 0xa31c1c]].forEach(function (k) {
      shells[k[0]] = helmetMaterial({ uShell: colour(k[1]), uTrim: KITS[k[0]].uTrim, uBars: colour(k[0] === 'offence' ? 0xc3cad3 : 0x9aa3ae) });
    });
    var shared = { digits: { value: digits } };
    function look(o) {
      var number = Number(o.number) || 0, skin = SKINS[number % SKINS.length], sleeved = number % 3 === 1;
      var paint = Object.assign({}, shared, o.offence ? KITS.offence : KITS.defence, {
        uSkin: colour(skin), uHair: colour(HAIRS[SKINS.indexOf(skin) % HAIRS.length]), uSleeve: colour(sleeved ? 0x191c21 : skin),
        uGlove: o.bare ? colour(skin) : (o.offence ? KITS.offence : KITS.defence).uGlove,
        uShoe: colour(number % 5 === 2 ? 0xe9ebee : 0x15171b), uBand: { value: number % 4 === 0 ? 1 : 0 },
        uNumber: { value: new THREE.Vector3(number > 9 ? Math.floor(number / 10) % 10 : -1, number % 10, 0) }, towel: { value: o.towel ? 1 : 0 },
      });
      return { offence: Boolean(o.offence), number: number, bulk: o.bulk || 1, visor: PADS && number % 4 === 0, skin: painted(paint), shell: shells[o.offence ? 'offence' : 'defence'] };
    }

    // ---------------------------------------------------------------- Players
    function dress(look, holder, list, headBone) {
      var shape = build(look.bulk), mesh = new THREE.SkinnedMesh(shape.geometry, look.skin);
      mesh.bind(new THREE.Skeleton(list, shape.inverses), new THREE.Matrix4());
      mesh.boundingSphere = shape.geometry.boundingSphere;
      mesh.boundingBox = shape.geometry.boundingBox;
      holder.add(mesh);
      var parts = [mesh];
      if (kit !== 'flag') { var helmet = new THREE.Mesh(cap(look.visor), look.shell); headBone.add(helmet); parts.push(helmet); }
      if (realism.high) parts.forEach(function (m) { m.castShadow = m.receiveShadow = true; });
      return parts;
    }
    var UP = new THREE.Vector3(0, 1, 0), none = new THREE.Quaternion();
    function trunkBones(holder, hip, chest, head) {
      var lean = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(chest[0] - hip[0], chest[1] - hip[1], chest[2] - hip[2]).normalize());
      return [[hip, none.clone().slerp(lean, 0.55)], [chest, lean], [head, none]].map(function (p) {
        var bone = new THREE.Bone();
        bone.position.set(p[0][0], p[0][1], p[0][2]);
        bone.quaternion.copy(p[1]);
        holder.add(bone);
        return bone;
      });
    }
    // Legs and arms that turn on their joints. "low" players (linemen) are built lower, in their stance.
    function running(look, low) {
      var body = new THREE.Group(), b = look.bulk, legs = [], arms = [];
      var hip = low ? [0, 0.78, 0.08] : [0, 0.96, 0], chest = low ? [0, 1.2, -0.2] : [0, 1.45, -0.12], head = low ? [0, 1.4, -0.34] : [0, 1.69, -0.18];
      var bones = trunkBones(body, hip, chest, head), limbs = [];
      [-1, 1].forEach(function (side) {
        var leg = new THREE.Bone(), knee = new THREE.Bone(), foot = new THREE.Bone();
        leg.position.set(side * (low ? 0.2 : 0.13) * b, hip[1], hip[2]); knee.position.y = -THIGH; foot.position.y = -SHIN;
        knee.add(foot); leg.add(knee); body.add(leg);
        bones.push(leg, knee, foot); legs.push({ leg: leg, knee: knee, foot: foot, side: side });
      });
      [-1, 1].forEach(function (side) {
        var arm = new THREE.Bone(), elbow = new THREE.Bone();
        arm.position.set(side * (PADS ? 0.29 : 0.262) * b, chest[1] - 0.02, chest[2]); elbow.position.y = -UPPER; elbow.rotation.x = 1.25;
        arm.add(elbow); body.add(arm);
        limbs.push(arm, elbow); arms.push({ arm: arm, elbow: elbow, side: side });
      });
      bones = bones.concat(limbs);
      dress(look, body, bones, bones[HEAD]);
      body.rotation.order = 'YXZ';
      // Where each bone starts from, for "ready" and "hold".
      body.userData.base = bones.map(function (bone) { return { position: bone.position.clone(), quaternion: bone.quaternion.clone() }; });
      body.userData.bones = bones;
      return { body: body, legs: legs, arms: arms, trunk: bones[CHEST], hips: bones[PELVIS], neck: bones[HEAD], chest: chest, head: head };
    }
    // A body holding a stance: { feet, knees, hip, chest, head, elbows, hands }, pairs are [left, right].
    function standing(look, pose) {
      var body = new THREE.Group(), b = look.bulk, bones = trunkBones(body, pose.hip, pose.chest, pose.head), limbs = [];
      var bone = function (from, to, length) {
        var o = new THREE.Bone(), a = new THREE.Vector3(from[0], from[1], from[2]), y = a.clone().sub(new THREE.Vector3(to[0], to[1], to[2])), long = y.length();
        y.normalize();
        var x = new THREE.Vector3(1, 0, 0).addScaledVector(y, -y.x).normalize(), z = new THREE.Vector3().crossVectors(x, y);
        o.position.copy(a);
        o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
        o.scale.y = length ? long / length : 1;
        body.add(o);
        return o;
      };
      [0, 1].forEach(function (i) {
        var side = i ? 1 : -1, foot = pose.feet[i], ankle = [foot[0], foot[1] + 0.02, foot[2]];
        bones.push(bone([side * 0.12 * b, pose.hip[1], pose.hip[2]], pose.knees[i], THIGH), bone(pose.knees[i], ankle, SHIN), bone(ankle, [ankle[0], ankle[1] - 1, ankle[2]], 0));
        // Toes turned out a little.
        bones[bones.length - 1].rotation.y = -side * 0.16;
        limbs.push(bone([side * (PADS ? 0.265 : 0.245) * b, pose.chest[1] - 0.01, pose.chest[2]], pose.elbows[i], UPPER), bone(pose.elbows[i], pose.hands[i], FORE));
      });
      bones = bones.concat(limbs);
      dress(look, body, bones, bones[HEAD]);
      body.userData.stance = holding(bones);
      return body;
    }
    // Football stances for a player of about 1.88 m, in metres. The body faces -z (negative z is forward).
    // Pairs are [left, right]; each point is [x, y, z].
    var pair = function (p) { return [[-p[0], p[1], p[2]], p]; };
    var STANCES = {
      // Defensive line and tight end: three-point stance, right hand on the ground.
      threePoint: { feet: [[-0.26, 0.07, 0.12], [0.26, 0.07, 0.38]], knees: [[-0.27, 0.46, -0.14], [0.26, 0.4, 0.06]],
        hip: [0, 0.78, 0.18], chest: [0, 0.82, -0.32], head: [0, 0.96, -0.55],
        elbows: [[-0.36, 0.62, -0.3], [0.24, 0.45, -0.44]], hands: [[-0.27, 0.52, -0.1], [0.16, 0.06, -0.52]] },
      // Offensive line in shotgun pass protection: low two-point stance.
      protect: { feet: pair([0.32, 0.07, 0.08]), knees: pair([0.34, 0.45, -0.16]),
        hip: [0, 0.76, 0.14], chest: [0, 1.18, -0.1], head: [0, 1.38, -0.2],
        elbows: pair([0.38, 0.92, -0.18]), hands: pair([0.24, 0.84, -0.42]) },
      // Linebackers: knees bent, chest forward, hands ready.
      linebacker: { feet: pair([0.28, 0.07, 0]), knees: pair([0.28, 0.5, -0.14]),
        hip: [0, 0.9, 0.08], chest: [0, 1.35, -0.1], head: [0, 1.58, -0.18],
        elbows: pair([0.37, 1.07, -0.1]), hands: pair([0.27, 0.9, -0.34]) },
      // Defensive backs and receivers: light bend, one foot in front.
      ready: { feet: [[-0.2, 0.07, -0.2], [0.2, 0.07, 0.25]], knees: [[-0.2, 0.52, -0.18], [0.2, 0.51, 0.08]],
        hip: [0, 0.95, 0.04], chest: [0, 1.43, -0.08], head: [0, 1.67, -0.13],
        elbows: pair([0.35, 1.15, -0.02]), hands: pair([0.29, 0.96, -0.2]) },
    };
    // The same stance for a body that can run: every joint turned against the one above it.
    var CHILD = [4, 5, 7, 8, 10, 12];
    function holding(bones) {
      return bones.map(function (bone, i) {
        var parent = CHILD.indexOf(i) < 0 ? null : bones[i - 1];
        return { position: parent ? null : bone.position.clone(), quaternion: parent ? parent.quaternion.clone().invert().multiply(bone.quaternion) : bone.quaternion.clone() };
      });
    }
    var held = {};
    function stanceOf(name, look) {
      var key = name + look.bulk;
      if (!held[key]) held[key] = standing(look, STANCES[name]).userData.stance;
      return held[key];
    }

    // ---------------------------------------------------------------- Moving
    // The page turns legs and arms (its own running, blocking, catching and tackling); these add the rest of
    // the body. Only the picture changes: where a player is and what he does stays the page's.
    // ready: before posing. Every joint back to where it starts.
    function ready(r) {
      var base = r.body.userData.base, bones = r.body.userData.bones;
      for (var i = 0; i < bones.length; i++) { bones[i].position.copy(base[i].position); if (CHILD.indexOf(i) < 0 || i === 5 || i === 8) bones[i].quaternion.copy(base[i].quaternion); else bones[i].rotation.set(0, 0, 0); }
    }
    var twist = new THREE.Quaternion();
    // stride: the shoulders turn against the hips, the arms bend and stretch as they swing, the body rises and falls.
    function stride(r, o) {
      if (o.engaged) return;
      var share = Math.min(1, o.swing / 0.85), beat = Math.sin(o.phase), turn = -0.17 * share * beat;
      r.trunk.quaternion.multiply(twist.setFromAxisAngle(UP, turn));
      r.hips.quaternion.multiply(twist.setFromAxisAngle(UP, -turn * 0.7));
      for (var i = 0; i < 2; i++) {
        var a = r.arms[i], l = r.legs[i];
        a.arm.position.z -= a.arm.position.x * Math.sin(turn);
        l.leg.position.z += l.leg.position.x * Math.sin(turn * 0.7);
        if (o.free) { a.elbow.rotation.x += share * (0.22 + 0.3 * -beat * a.side); a.arm.rotation.z -= a.side * share * 0.1 * Math.max(0, -beat * a.side); }
        if (!r.low) {
          // The knee drives higher in front, and the foot swings through close to the body.
          l.leg.rotation.x += share * 0.16 * Math.max(0, beat * l.side);
          l.knee.rotation.x -= share * 0.32 * Math.max(0, Math.cos(o.phase) * l.side);
        }
      }
      r.body.position.y += share * 0.028 * Math.cos(o.phase * 2);
    }
    // hold: part of the way ("w", 0 to 1) from the present pose into a stance.
    function hold(r, stance, w) {
      var bones = r.body.userData.bones;
      for (var i = 0; i < bones.length; i++) {
        if (stance[i].position) bones[i].position.lerp(stance[i].position, w);
        bones[i].quaternion.slerp(stance[i].quaternion, w);
      }
    }
    // settle: after posing. Feet follow the legs, and the first steps grow out of the stance he was in.
    function settle(r, time) {
      for (var i = 0; i < 2; i++) {
        var l = r.legs[i], flat = -(l.leg.rotation.x + l.knee.rotation.x + r.body.rotation.x);
        l.foot.rotation.x = flat > 0.4 ? 0.4 : flat < -0.75 ? -0.75 : flat;
      }
      var stance = r.stance && r.stance.userData.stance;
      if (!stance || time >= 0.32) return;
      var w = 1 - smooth(time / 0.32), off = r.home - r.body.rotation.y;
      hold(r, stance, w);
      r.body.rotation.x *= 1 - w;
      r.body.rotation.y += Math.atan2(Math.sin(off), Math.cos(off)) * w;
    }

    // ---------------------------------------------------------------- Shadows on the grass
    // High has real ones, and only a dark spot under the feet here. Otherwise a drawn shadow: soft, and falling
    // the way the sun throws it.
    var spot = null, drawn = null;
    function shadeMap(w, h, blobs) {
      var canvas = document.createElement('canvas'), c;
      canvas.width = w; canvas.height = h; c = canvas.getContext('2d');
      blobs.forEach(function (b) {
        c.save(); c.translate(b[0] * w, b[1] * h); c.scale(b[2] * w, b[3] * h);
        var fade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        fade.addColorStop(0, 'rgba(0,0,0,' + b[4] + ')'); fade.addColorStop(0.45, 'rgba(0,0,0,' + b[4] * 0.72 + ')'); fade.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = fade; c.fillRect(-1, -1, 2, 2); c.restore();
      });
      return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    }
    var shadows = [], round = new THREE.PlaneGeometry(1.3, 1.3), long = new THREE.PlaneGeometry(1.25, 2.6);
    function fall(mesh, cast) {
      if (!spot) {
        spot = shadeMap(64, 64, [[0.5, 0.5, 0.5, 0.5, 0.3]]);
        // From the feet (bottom) to the head (top).
        drawn = shadeMap(96, 192, [[0.5, 0.74, 0.42, 0.2, 0.5], [0.4, 0.62, 0.17, 0.17, 0.32], [0.6, 0.62, 0.17, 0.17, 0.32], [0.5, 0.42, 0.34, 0.19, 0.42], [0.5, 0.2, 0.19, 0.12, 0.34]]);
      }
      mesh.material = cast ? spot : drawn; mesh.geometry = cast ? round : long;
      mesh.rotation.set(-Math.PI / 2, 0, cast ? 0 : SUN_TURN);
      mesh.position.set(cast ? 0 : -0.62 * Math.sin(SUN_TURN), 0.022, cast ? 0 : -0.62 * Math.cos(SUN_TURN));
    }
    // The sun of realism.js stands at (27, 34, 21).
    var SUN_TURN = Math.atan2(27, 21);
    function shadow() { var mesh = new THREE.Mesh(round, undefined); fall(mesh, realism.high); shadows.push(mesh); return mesh; }
    function lighten() { shadows.forEach(function (mesh) { fall(mesh, false); }); }

    // One arm by itself, for the quarterback's view: { upper, lower } are placed by the page.
    function arm(look, side, holder) {
      var shape = build(look.bulk), i = side < 0 ? 0 : 1, upper = new THREE.Bone(), lower = new THREE.Bone(), first = ARM[i];
      var geometry = shape.sculpt(i), names = geometry.attributes.skinIndex;
      for (var k = 0; k < names.array.length; k++) names.array[k] = names.array[k] === first + 1 ? 1 : 0;
      var mesh = new THREE.SkinnedMesh(geometry, look.skin);
      holder.add(upper, lower, mesh);
      mesh.bind(new THREE.Skeleton([upper, lower], [shape.inverses[first], shape.inverses[first + 1]]), new THREE.Matrix4());
      mesh.frustumCulled = false;
      return { upper: upper, lower: lower, mesh: mesh };
    }
    return { look: look, running: running, arm: arm, standing: standing, stances: STANCES, stanceOf: stanceOf, ready: ready, stride: stride, hold: hold, settle: settle, shadow: shadow, lighten: lighten, level: LEVEL, prepare: build };
  };
})();
