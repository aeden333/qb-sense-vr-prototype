// Winter: snow over the field of all 3D drills. One layer on top of realism.js and stadium.js (load it right after
// them); without it, or when it is off, the drills look as they always do.
//
// Settings > "Winter field" turns it off (qbsense_winter = 'off', in this browser), and it ends by itself on UNTIL.
// To take it away for everybody, set UNTIL to a day that has passed (and in settings-panel.js, for the row there).
//
//   window.qbSnow   only there while there is snow: the colours and dark edges that keep the ball's trail, the
//                   aiming ring, the lines and the painted routes easy to see on white
(function () {
  'use strict';
  const UNTIL = Date.UTC(2027, 2, 1); // March 1, 2027
  let off = Date.now() >= UNTIL, still = false;
  try { off = off || localStorage.getItem('qbsense_winter') === 'off'; } catch (e) {}
  try { still = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  if (off || !window.qbRealism || !window.qbStadium) return;
  const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Soft noise that repeats: N x N numbers from 0 to 1.
  function noise(N, cells, octaves, seed) {
    const out = new Float32Array(N * N); let amp = 1, sum = 0;
    for (let o = 0; o < octaves; o++, cells *= 2, amp *= 0.5) {
      const rnd = seeded(seed + o * 101), grid = Float32Array.from({ length: cells * cells }, rnd); sum += amp;
      for (let y = 0; y < N; y++) { const gy = y / N * cells, y0 = Math.floor(gy), fy = smooth(0, 1, gy - y0), a = (y0 % cells) * cells, b = ((y0 + 1) % cells) * cells;
        for (let x = 0; x < N; x++) { const gx = x / N * cells, x0 = Math.floor(gx), fx = smooth(0, 1, gx - x0), x1 = (x0 + 1) % cells, x2 = x0 % cells;
          const top = grid[a + x2] + (grid[a + x1] - grid[a + x2]) * fx, low = grid[b + x2] + (grid[b + x1] - grid[b + x2]) * fx; out[y * N + x] += amp * (top + (low - top) * fy); } }
    }
    let lo = 9, hi = -9; for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; } for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo); return out;
  }
  // What a player has to follow, in colours that stand out on white: the trail behind the ball, the aiming ring, the lines and routes.
  window.qbSnow = {
    trail: [1, 0.22, 0.02], aim: 0xff5a00, good: 0x059669,
    outline(THREE, marker, post) { const dark = new THREE.MeshBasicMaterial({ color: 0x0b1730, depthTest: false, transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false }), ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.92, 32), dark), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.48, 8), dark); ring.renderOrder = 9; pole.position.copy(post.position); pole.rotation.copy(post.rotation); pole.renderOrder = 9; post.renderOrder = 10; marker.add(ring, pole); },
    edge(THREE, lines) { for (const l of lines) { const p = l.geometry.parameters, m = new THREE.Mesh(new THREE.PlaneGeometry(p.width, p.height + 0.22), new THREE.MeshBasicMaterial({ color: 0x0b1730, toneMapped: false })); m.position.z = -0.006; l.add(m); } },
    routeEdge(THREE, stripe, length) { const edge = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, length + 0.45), new THREE.MeshBasicMaterial({ color: 0x0b1730, transparent: true, opacity: 0.8, depthWrite: false })); edge.position.copy(stripe.position).setY(0.022); edge.rotation.copy(stripe.rotation); edge.renderOrder = 4; return edge; },
  };
  const baseLook = window.qbRealism, baseStadium = window.qbStadium;

  window.qbRealism = function (THREE, renderer) {
    const look = baseLook(THREE, renderer), { wear, turf, lights } = look, N = 256;
    const grainN = noise(N, 64, 2, 3), driftN = noise(N, 6, 4, 9), clumpN = noise(N, 20, 3, 17);
    const dataMap = (data, w, h, repeat) => { const t = new THREE.DataTexture(data, w, h); t.flipY = t.generateMipmaps = t.needsUpdate = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = look.anisotropy; return t; };
    const px = new Uint8ClampedArray(N * N * 4); for (let i = 0; i < N * N; i++) { px[i * 4] = grainN[i] * 255; px[i * 4 + 1] = driftN[i] * 255; px[i * 4 + 2] = clumpN[i] * 255; px[i * 4 + 3] = 255; }
    // For phones, the slopes of the small bumps (and their height) worked out in advance: much less to do for every point of the picture.
    const bumps = new Uint8ClampedArray(N * N * 4), clump = (x, y) => clumpN[((y + N) % N) * N + (x + N) % N];
    if (!look.high) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) bumps.set([(clump(x + 1, y) - clump(x - 1, y)) * 127.5 + 127.5, (clump(x, y - 1) - clump(x, y + 1)) * 127.5 + 127.5, clump(x, y) * 255, 255], (y * N + x) * 4);
    const noiseMap = dataMap(px, N, N, true), bumpMap = look.high ? null : dataMap(bumps, N, N, true); let cover = null;

    // How deep the snow lies on the field (red) and how much of the grass it hides (green). The crew has cleared the lines and numbers.
    look.wear = function (c, w, h, yards) {
      wear(c, w, h, yards);
      const W = look.high ? 1024 : 512, H = Math.round(W * h / w), yd = H / yards, small = document.createElement('canvas'); small.width = W; small.height = H;
      const g = small.getContext('2d', { willReadFrequently: true }); g.drawImage(c.canvas, 0, 0, W, H); const src = g.getImageData(0, 0, W, H).data, far = 1e4, d = new Float32Array(W * H).fill(far);
      for (let i = 0; i < W * H; i++) if (Math.min(src[i * 4], src[i * 4 + 2]) > 138) d[i] = 0;
      // Distance to the nearest paint, in picture points: once down, once back up.
      const B = 1.4142; for (const [y0, y1, x0, x1, by] of [[1, H, 1, W - 1, 1], [H - 2, -1, W - 2, 0, -1]]) for (let y = y0; y !== y1; y += by) for (let x = x0; x !== x1; x += by) { const i = y * W + x; let v = d[i]; if (v === 0) continue; const up = i - W * by, a = d[i - by] + 1, b = d[up] + 1, c1 = d[up - 1] + B, c2 = d[up + 1] + B; if (a < v) v = a; if (b < v) v = b; if (c1 < v) v = c1; if (c2 < v) v = c2; d[i] = v; }
      const depth = new Float32Array(W * H), M = N - 1, at = (n, x, y, s) => n[((y * s) & M) * N + ((x * s) & M)], k = 19.2 / yd;
      const soft = (n, x, y, s) => { const X = x * s, Y = y * s, a = X | 0, b = Y | 0, u = X - a, v = Y - b, r0 = (b & M) * N, r1 = ((b + 1) & M) * N, c0 = a & M, c1 = (a + 1) & M, top = n[r0 + c0] + (n[r0 + c1] - n[r0 + c0]) * u; return top + (n[r1 + c0] + (n[r1 + c1] - n[r1 + c0]) * u - top) * v; };
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, q = y / yd, end = q < 10 || q > yards - 10, rag = d[i] > 1.6 * yd ? 0 : (soft(clumpN, x, y, 0.42 * k) - 0.5) * 0.3 + (soft(clumpN, x + 50, y + 9, 1.3 * k) - 0.5) * 0.09, away = d[i] / yd + rag, across = x / yd, col = Math.min(Math.abs(across - 20), Math.abs(across - W / yd + 20), across, W / yd - across), fromLine = Math.abs(((q + 2.5) % 5) - 2.5), tick = W / yd > 40 && fromLine > 0.75 && (Math.abs(across - 20) < 0.9 || Math.abs(across - W / yd + 20) < 0.9 || (col < 1.4 && col > 0.62)), broad = soft(driftN, x, y, 0.42 * k);
        let s = 0.72 + 0.28 * broad;
        if (tick) s *= 0.25 + 0.75 * smooth(0.0, 0.22, away); else if (away < 1.3) { s *= 0.13 * soft(clumpN, x + 20, y, 0.9 * k) * smooth(1.3, 0.7, away) + smooth(0.24, 0.46, away); s += 0.34 * Math.exp(-Math.pow((away - 0.66) / 0.17, 2)); }
        // The end zones were swept, so the name stays readable; a thin, uneven layer has come back.
        if (end) s = Math.min(s, 1) * smooth(0.5, 0.86, at(clumpN, x, y, 0.9 * k) * 0.6 + broad * 0.5) * 0.5;
        // Where most plays happen it is trampled down to patches of grass.
        const middle = Math.exp(-Math.pow((x / W - 0.5) / 0.17, 2)); if (!end && middle > 0.02) s *= 1 - 0.93 * middle * smooth(0.6, 0.74, soft(clumpN, x + 77, y + 31, 0.5 * k) * 0.55 + soft(driftN, x, y + 90, 1.3 * k) * 0.5);
        depth[i] = s;
      }
      // Footprints: players walk and run in lines, left foot, right foot.
      const rnd = seeded(71), print = (x, y, turn, deep) => { const a = 0.17 * yd, b = 0.085 * yd, r = Math.ceil(a * 1.8), cs = Math.cos(turn), sn = Math.sin(turn); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.round(x) + i, Y = Math.round(y) + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const u = (i * cs + j * sn) / a, v = (-i * sn + j * cs) / b, e = Math.hypot(u, v), p = Y * W + X; if (e < 1) depth[p] *= 1 - deep * (1 - e * e * 0.5); else if (e < 1.7) depth[p] += 0.1 * (1.7 - e) * Math.min(1, depth[p] * 2); } };
      for (let n = 0; n < 230; n++) { let x = (0.5 + (rnd() + rnd() - 1) * 0.42) * W, y = (0.1 + rnd() * 0.8) * H, turn = (rnd() < 0.72 ? (rnd() < 0.5 ? 1 : -1) * Math.PI / 2 : 0) + (rnd() - 0.5) * 1.1, bend = (rnd() - 0.5) * 0.09, stride = (0.75 + rnd() * 0.75) * yd, steps = 6 + rnd() * 20; const deep = 0.45 + rnd() * 0.35;
        for (let s = 0; s < steps; s++) { const side = s % 2 ? 1 : -1; print(x - Math.sin(turn) * side * 0.15 * yd, y + Math.cos(turn) * side * 0.15 * yd, turn, deep); x += Math.cos(turn) * stride; y += Math.sin(turn) * stride; turn += bend; } }
      const out = new Uint8ClampedArray(W * H * 4), deep = (i) => (depth[i] > 1.4 ? 1.4 : depth[i]);
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const s = depth[i], o = i * 4; out[o] = s / 1.4 * 255; out[o + 1] = smooth(0.1, 0.42, s) * 255; out[o + 2] = (deep(x < W - 1 ? i + 1 : i) - deep(x ? i - 1 : i)) * 127.5 + 127.5; out[o + 3] = (deep(y ? i - W : i) - deep(y < H - 1 ? i + W : i)) * 127.5 + 127.5; }
      cover = dataMap(out, W, H, false);
    };

    // The grass keeps its own code; the snow is laid over its colour and gives it a shape the floodlights can catch.
    look.turf = function (options) {
      const mat = turf(options), grass = mat.onBeforeCompile, own = options.map ? cover : null;
      mat.onBeforeCompile = function (shader, r) {
        grass.call(this, shader, r); shader.uniforms.snowNoise = { value: noiseMap }; if (own) shader.uniforms.snowCover = { value: own }; if (bumpMap) shader.uniforms.snowBumps = { value: bumpMap };
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAcross; varying vec3 vAlong;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcross = normalMatrix * vec3(1., 0., 0.); vAlong = normalMatrix * vec3(0., 1., 0.);');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', ['#include <common>', 'varying vec3 vAcross; varying vec3 vAlong; uniform sampler2D snowNoise; vec4 snow_;', own ? 'uniform sampler2D snowCover;' : '',
          // How deep, how much grass it hides, and which way it slopes.
          own ? 'vec4 snowAt(vec2 uv) { vec4 s = texture2D(snowCover, uv); return vec4(s.r * 1.4, s.g, (s.ba * 2. - 1.) * 1.5); }' : 'vec4 snowAt(vec2 uv) { return vec4(.75 + .4 * texture2D(snowNoise, uv * .021).g, 1., 0., 0.); }',
          bumpMap ? 'uniform sampler2D snowBumps; vec3 bump_;' : 'float swell(vec2 p) { return texture2D(snowNoise, p * .034).g * .6 + texture2D(snowNoise, p.yx * .19).b * .13 + texture2D(snowNoise, p * 1.3).r * .011; }'].join('\n'))
          .replace('#include <color_fragment>', ['#include <color_fragment>', own ? 'snow_ = snowAt(vMapUv);' : 'snow_ = snowAt(vTurf);', bumpMap ? 'bump_ = texture2D(snowBumps, vTurf.yx * .19).rgb;' : '',
            'vec3 sn_ = vec3(texture2D(snowNoise, vTurf * .034).g, ' + (bumpMap ? 'bump_.b' : 'texture2D(snowNoise, vTurf.yx * .19).b') + ', texture2D(snowNoise, vTurf * 1.3).r);',
            // Wet, dark grass around it; snow that has been pressed down is greyer and bluer than fresh snow.
            'diffuseColor.rgb *= .8;',
            'vec3 fresh_ = mix(vec3(.225, .27, .355), vec3(.43, .465, .53), smoothstep(.15, .85, snow_.x * .7 + sn_.y * .16)); fresh_ *= .93 + .1 * sn_.x + .07 * (sn_.z - .5);',
            'diffuseColor.rgb = mix(diffuseColor.rgb, fresh_, snow_.y);'].join('\n'))
          .replace('#include <normal_fragment_maps>', ['#include <normal_fragment_maps>', '{',
            bumpMap ? 'vec2 slope = (bump_.gr - .5) * 6.2 * snow_.y;' : 'float e = .05; float h0 = swell(vTurf), hx = swell(vTurf + vec2(e, 0.)), hy = swell(vTurf + vec2(0., e)); vec2 slope = vec2(hx - h0, hy - h0) / e * snow_.y;',
            'slope += snow_.zw; normal = normalize(normalize(normal) - normalize(vAcross) * slope.x - normalize(vAlong) * slope.y); }'].join('\n'))
          // Single crystals that glint near the camera.
          .replace('#include <emissivemap_fragment>', ['#include <emissivemap_fragment>', look.high ? '{ float near_ = smoothstep(16., 3., length(vViewPosition)); vec2 g_ = floor(vTurf * 90.); float r_ = fract(sin(dot(g_, vec2(12.9898, 78.233))) * 43758.5453), v_ = fract(r_ * 71. + dot(normalize(vViewPosition), vec3(9., 14., 11.))); totalEmissiveRadiance += vec3(.8, .9, 1.) * step(.988, r_) * smoothstep(.86, 1., v_) * near_ * snow_.y * .9; }' : ''].join('\n'));
      };
      mat.customProgramCacheKey = () => 'qb-snow-' + (own ? 'field' : 'ground'); return mat;
    };
    look.lights = function (scene) {
      lights(scene); if (scene.fog) scene.fog.color.set(0x1a2840); if (scene.background && scene.background.isColor) scene.background.set(0x1a2840);
      // Snow throws the light back up at the players.
      scene.traverse((o) => { if (o.isHemisphereLight) { o.color.set(0xa9bde0); o.groundColor.set(0x8296b8); o.intensity = 1.3; } });
    };
    return look;
  };

  window.qbStadium = function (THREE, renderer, look) {
    const park = baseStadium(THREE, renderer, look), SIDE = 38, END = 72, HIGH = Boolean(look && look.high), rnd = seeded(5);
    const at = (turn, out) => { const c = Math.cos(turn), s = Math.sin(turn), p = 2 / 3.6; return [Math.sign(c) * Math.pow(Math.abs(c), p) * (SIDE + out), Math.sign(s) * Math.pow(Math.abs(s), p) * (END + out)]; };
    // Points at even distances around the bowl (the corners are tight, so equal turns would bunch them up).
    const STEPS = 720, turns = []; { const FINE = 14400, fine = []; let last = at(0, 0), sum = 0; for (let i = 0; i <= FINE; i++) { const p = at(i / FINE * Math.PI * 2, 0); sum += Math.hypot(p[0] - last[0], p[1] - last[1]); fine.push(sum); last = p; } let k = 0; for (let i = 0; i <= STEPS; i++) { const want = sum * i / STEPS; while (k < FINE - 1 && fine[k + 1] < want) k++; turns.push((i === STEPS ? FINE : k + Math.min(1, (want - fine[k]) / (fine[k + 1] - fine[k] || 1))) / FINE * Math.PI * 2); } }
    // A ridge of snow around the bowl. "shape": points [out, height] from the field side to the back.
    function ridge(shape, { rough = 0, steps = STEPS, keep = () => true, paint }) {
      const pos = [], idx = [], bumps = Array.from({ length: 97 }, rnd), n = shape.length, wave = (i, k, f) => { const t = (i / steps * f * 97 + k * 13.7) % 97, a = Math.floor(t), u = smooth(0, 1, t - a); return bumps[a % 97] + (bumps[(a + 1) % 97] - bumps[a % 97]) * u; };
      for (let i = 0; i <= steps; i++) for (let j = 0; j < n; j++) { const [out, y] = shape[j], m = i % steps, r = rough ? 0.62 + 0.5 * wave(m, j * 0.2, 1) + 0.34 * wave(m, j, 4) : 1, p = at(turns[i], out - (rough ? (wave(m, 40 + j, 3) - 0.5) * rough : 0)); pos.push(p[0], y * (rough ? r : 1), p[1]); }
      for (let i = 0; i < steps; i++) { const p = at(turns[i], 0); if (!keep(p[0], p[1])) continue; for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, b, a + 1, b + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, paint); park.stadium.add(m); return m;
    }
    const piled = new THREE.MeshLambertMaterial({ color: new THREE.Color(0.4, 0.44, 0.51), side: THREE.DoubleSide }), lip = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.33, 0.38, 0.47), side: THREE.DoubleSide }), sides = (x) => Math.abs(x) > SIDE * 0.86;
    ridge([[-5.6, -0.6], [-4.7, 0.05], [-3.8, 0.36], [-3, 0.66], [-2.2, 0.86], [-1.4, 0.92], [-0.7, 0.84], [-0.05, 0.7]], { rough: 0.4, paint: piled });
    ridge([[-0.08, 1.12], [-0.06, 1.24], [0.15, 1.34], [0.7, 1.4], [1.4, 1.38]], { paint: lip });
    ridge([[18.2, 15.3], [18.2, 15.62], [18.5, 15.86], [19.4, 15.95]], { paint: lip });
    ridge([[20.9, 47.1], [20.8, 47.5], [21.1, 47.95], [22.4, 48.2], [25, 47.6]], { keep: sides, paint: lip });
    // Snow on top of the video board.
    { const cap = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 46, 4, 12).rotateZ(Math.PI / 2).scale(1, 0.8, 1.2), lip); cap.position.set(0, 47 + 9.9, -END - 42); park.stadium.add(cap); }

    // Falling snow, in a box that moves with the camera. Nothing falls right in front of the eyes.
    const n = still ? 0 : HIGH ? 5200 : look && look.level === 'low' ? 900 : 1800, box = new THREE.Vector3(38, 15, 46), spots = new Float32Array(n * 3), kind = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { spots.set([rnd() * box.x, rnd() * box.y, rnd() * box.z], i * 3); kind.set([0.55 + rnd() * rnd() * 1.3, rnd() * 6.283], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(spots, 3)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 2));
    const time = { value: 0 }, tall = { value: 800 }, size = new THREE.Vector2(), flakes = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { time, tall, box: { value: box } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec2 kind; uniform float time, tall; uniform vec3 box; varying float show; void main() { vec3 p = position + vec3(time * .5 + sin(time * .9 + kind.y) * .35, -time * (.85 + kind.x * .45), time * .22 + cos(time * .7 + kind.y) * .3); p = mod(p - cameraPosition, box) - box * .5; float away = length(p); show = smoothstep(2.6, 6., away) * smoothstep(23., 13., away); vec3 w = p + cameraPosition; show *= step(.02, w.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); gl_PointSize = clamp(tall * .056 * kind.x / away, 1.8, tall * .0135); }',
      fragmentShader: 'varying float show; void main() { float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .15, d) * show * .78; if (a < .01) discard; gl_FragColor = vec4(.86, .91, .98, a); }' }));
    flakes.frustumCulled = false; flakes.renderOrder = 60; let capped = false;
    flakes.onBeforeRender = (r, scene) => {
      time.value = (performance.now() / 1000) % 3600; r.getDrawingBufferSize(size); tall.value = size.y;
      if (capped) return; capped = true; const bars = []; scene.traverse((o) => { const q = o.isMesh && o.geometry.type === 'BoxGeometry' && o.geometry.parameters; if (q && (q.width === 5.7 || (q.width === 0.15 && q.height === 7))) bars.push(o); });
      for (const o of bars) { const q = o.geometry.parameters, s = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, q.width, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.75, 1.1), piled); s.position.y = q.height / 2 + 0.04; o.add(s); }
    };
    park.sky.add(flakes); return park;
  };
})();
