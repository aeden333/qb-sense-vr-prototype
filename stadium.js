// The stadium shared by the 3D drills: a night game in a two-deck bowl, with a crowd in the seats, boards along
// the field, a ribbon of lights between the decks, floodlights, canopies over the sides and a video board.
//
//   const park = qbStadium(THREE, renderer, realism);
//   scene.add(park.sky, park.stadium);           // centre park.stadium on the middle of the field
//   scene.fog = new THREE.Fog(park.haze, 130, 340);
//
// Sizes are in metres. The field runs along z (downfield is -z); the wall stands 38 m either side of the
// middle and 72 m beyond it at each end, with round corners, so a 120-yard field fits inside.
(function () {
  function qbStadium(THREE, renderer, look) {
    // On weak phones (realism.js, "low") the crowd is drawn half as fine.
    const FINE = look && look.level === 'low' ? 0.5 : 1, HIGH = Boolean(look && look.high);
    const HAZE = 0x0e1726, SIDE = 38, END = 72;
    function canvasTexture(width, height, draw) {
      const canvas = document.createElement('canvas');
      canvas.width = width * FINE;
      canvas.height = height * FINE;
      const pen = canvas.getContext('2d');
      pen.scale(FINE, FINE);
      draw(pen, width, height);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, look ? look.anisotropy : renderer.capabilities.getMaxAnisotropy());
      return texture;
    }
    // A seeded random generator, so the crowd and the stars look the same on every visit.
    const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    // ---- Sky: deep blue, lit a little from below by the stadium, with thin clouds and stars ----
    const skyMap = canvasTexture(1024, 512, (c, w, h) => {
      const night = c.createLinearGradient(0, 0, 0, h / 2);
      night.addColorStop(0, '#04070f');
      night.addColorStop(0.5, '#091226');
      night.addColorStop(0.85, '#15233f');
      night.addColorStop(1, '#22334f');
      c.fillStyle = night;
      c.fillRect(0, 0, w, h);
      const rnd = seeded(7);
      for (let i = 0; i < 420; i++) { const y = Math.pow(rnd(), 1.3) * h * 0.4, a = 0.15 + rnd() * rnd() * 0.75; c.fillStyle = `rgba(214,228,255,${a.toFixed(2)})`; const s = rnd() < 0.08 ? 1.5 : 0.9; c.fillRect(rnd() * w, y, s, s); }
      for (let i = 0; i < 26; i++) {
        const x = rnd() * w, y = 70 + rnd() * 170, r = 40 + rnd() * 80;
        for (const dx of [-w, 0, w]) {
          c.save(); c.translate(x + dx, y); c.scale(1, 0.22);
          const puff = c.createRadialGradient(0, 0, 0, 0, 0, r);
          puff.addColorStop(0, 'rgba(92,116,158,.17)'); puff.addColorStop(1, 'rgba(92,116,158,0)');
          c.fillStyle = puff; c.fillRect(-r, -r, r * 2, r * 2); c.restore();
        }
      }
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), new THREE.MeshBasicMaterial({ map: skyMap, side: THREE.BackSide, fog: false, depthWrite: false }));
    // Drawn last, where nothing else is.
    sky.renderOrder = 1;

    // ---- The crowd: twelve rows of fans, mostly in the two teams' colours, that repeat along the stands ----
    const ROWS = 12, TILE = 16, ROW = 0.95;
    const crowdMap = canvasTexture(2048, 1024, (c, w, h) => {
      const rnd = seeded(11), pick = (list) => list[Math.floor(rnd() * list.length)], m = w / TILE, step = h / ROWS;
      const SHIRTS = ['#24407f', '#24407f', '#2b4c94', '#36589f', '#1b3170', '#7d3432', '#6c2c2c', '#56282a', '#a9b0bb', '#8d95a3', '#b5bbc6', '#1b2230', '#30394a', '#4b5464', '#8f7c43', '#2f5560'];
      const SKIN = ['#f1c7a5', '#e0ac86', '#c68e6a', '#9a6444', '#6f442d', '#4a2c1d'], HAIR = ['#1f1a17', '#2b1d14', '#4a3426', '#8a5a32', '#c9a26b', '#6b7280'];
      c.fillStyle = '#0a0d14'; c.fillRect(0, 0, w, h);
      // From the back row (top) to the front, so that a head covers the feet behind it.
      for (let row = 0; row < ROWS; row++) {
        const floor = (row + 1) * step;
        c.fillStyle = '#141a26'; c.fillRect(0, floor - step * 0.16, w, step * 0.16);
        const seats = Math.round(TILE / 0.54), seat = w / seats;
        for (let i = 0; i < seats; i++) {
          // Two aisles in every section, and now and then an empty seat.
          if (i === 0 || i === seats >> 1) { c.fillStyle = '#28303f'; c.fillRect(i * seat, floor - step, seat, step); c.fillStyle = '#3a4456'; c.fillRect(i * seat, floor - step * 0.5, seat, 3); c.fillRect(i * seat, floor - 3, seat, 3); continue; }
          if (rnd() < 0.05) { c.fillStyle = '#22356b'; c.fillRect(i * seat + seat * 0.2, floor - step * 0.55, seat * 0.6, step * 0.4); continue; }
          const s = (0.92 + rnd() * 0.16) * m, x = (i + 0.5) * seat + (rnd() - 0.5) * seat * 0.25, stands = rnd() < 0.3, cheers = stands && rnd() < 0.6, shoulder = floor - (stands ? 0.62 : 0.44) * s, head = shoulder - 0.17 * s, shirt = pick(SHIRTS), skin = pick(SKIN), light = 0.72 + rnd() * 0.28;
          c.globalAlpha = 1;
          c.strokeStyle = shirt; c.lineWidth = 0.1 * s; c.lineCap = 'round';
          for (const side of [-1, 1]) { c.beginPath(); c.moveTo(x + side * 0.17 * s, shoulder + 0.06 * s); c.lineTo(x + side * (cheers ? 0.27 + rnd() * 0.08 : 0.23) * s, cheers ? shoulder - 0.36 * s : shoulder + 0.32 * s); c.stroke(); if (cheers) { c.fillStyle = skin; c.beginPath(); c.arc(x + side * 0.31 * s, shoulder - 0.4 * s, 0.05 * s, 0, 7); c.fill(); } }
          c.fillStyle = shirt; c.beginPath(); c.moveTo(x - 0.2 * s, shoulder + 0.09 * s); c.quadraticCurveTo(x - 0.17 * s, shoulder - 0.02 * s, x, shoulder - 0.03 * s); c.quadraticCurveTo(x + 0.17 * s, shoulder - 0.02 * s, x + 0.2 * s, shoulder + 0.09 * s); c.lineTo(x + 0.18 * s, floor); c.lineTo(x - 0.18 * s, floor); c.fill();
          c.fillStyle = skin; c.beginPath(); c.ellipse(x, head, 0.088 * s, 0.11 * s, 0, 0, 7); c.fill();
          c.fillStyle = rnd() < 0.3 ? pick(['#24469a', '#a3322f', '#11161f', '#d3d9e2']) : pick(HAIR); c.beginPath(); c.ellipse(x, head - 0.03 * s, 0.094 * s, 0.085 * s, 0, Math.PI, Math.PI * 2); c.fill();
          // Not everybody catches the same light.
          c.globalAlpha = 1 - light; c.fillStyle = '#060a14'; c.fillRect(x - 0.33 * s, head - 0.3 * s, 0.66 * s, floor - head + 0.3 * s); c.globalAlpha = 1;
        }
      }
    });
    crowdMap.wrapS = crowdMap.wrapT = THREE.RepeatWrapping;

    // ---- Text boards: ads on the wall round the field, and the ribbon between the decks ----
    function boardTexture(width, height, panels, rim) {
      const map = canvasTexture(width, height, (c, w, h) => {
        const step = w / panels.length;
        panels.forEach(([bg, fg, text], i) => {
          const glow = c.createLinearGradient(0, 0, 0, h);
          glow.addColorStop(0, bg[0]); glow.addColorStop(1, bg[1]);
          c.fillStyle = glow; c.fillRect(i * step, 0, step, h);
          c.fillStyle = fg;
          c.font = `900 ${Math.round(h * (rim ? 0.54 : 0.62))}px 'Barlow Condensed', 'Arial Black', Arial, sans-serif`;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          // Every text fits its own panel, with room either side.
          c.save(); c.translate(i * step + step / 2, h / 2 + 2); c.scale(Math.min(1.25, step * 0.8 / c.measureText(text).width), 1); c.fillText(text, 0, 0); c.restore();
        });
        // A bright line along both edges.
        if (rim) { c.fillStyle = rim; c.fillRect(0, 0, w, h * 0.13); c.fillRect(0, h * 0.87, w, h * 0.13); }
      });
      map.wrapS = THREE.RepeatWrapping;
      return map;
    }
    const NAVY = ['#0b2f86', '#071c55'], INK = ['#0d131f', '#070b13'], RED = ['#a31b1b', '#6d1010'], CYAN = ['#0a4a63', '#062c3e'];
    const adMap = boardTexture(2048, 96, [[NAVY, '#ffffff', 'QB SENSE'], [INK, '#facc15', 'READ THE DEFENSE'], [RED, '#ffffff', 'TRAIN YOUR EYES'], [INK, '#7ddcf5', 'MAKE THE THROW']]);
    const ribbonMap = boardTexture(2048, 64, [[CYAN, '#a5f3fc', 'QB SENSE'], [INK, '#ffffff', 'MAKE SOME NOISE'], [CYAN, '#a5f3fc', 'QB SENSE'], [INK, '#facc15', 'FIRST DOWN']], '#22d3ee');

    // ---- The bowl: rings around the field, [metres behind the wall, height] ----
    const AROUND = HIGH ? 128 : 88, stadium = new THREE.Group();
    const at = (turn, out) => { const c = Math.cos(turn), s = Math.sin(turn), p = 2 / 3.6; return [Math.sign(c) * Math.pow(Math.abs(c), p) * (SIDE + out), Math.sign(s) * Math.pow(Math.abs(s), p) * (END + out)]; };
    // Steps of equal length around the bowl, not of equal angle: the corners bend sharply.
    const turns = [], along = [];
    { let last = at(0, 0), sum = 0; const fine = [[0, 0]]; for (let i = 1; i <= 2880; i++) { const p = at(i / 2880 * Math.PI * 2, 0); sum += Math.hypot(p[0] - last[0], p[1] - last[1]); fine.push([i / 2880 * Math.PI * 2, sum]); last = p; } let k = 0; for (let i = 0; i <= AROUND; i++) { const want = sum * i / AROUND; while (k < 2879 && fine[k + 1][1] < want) k++; turns.push(i === AROUND ? Math.PI * 2 : fine[k][0]); along.push(want); } }
    const LONG = along[AROUND];
    // One band between two rings. "tile": how many metres one picture is wide; "rows": the picture's own height.
    function band(list, from, to, { tile = 1, rows = 0, shade = [1, 1], keep = () => true } = {}) {
      const repeat = Math.max(1, Math.round(LONG / tile)), tall = rows ? Math.hypot(to[0] - from[0], to[1] - from[1]) / rows : 1, start = list.position.length / 3;
      for (let i = 0; i <= AROUND; i++) [from, to].forEach((ring, k) => { const p = at(turns[i], ring[0]); list.position.push(p[0], ring[1], p[1]); list.uv.push(along[i] / LONG * repeat, k ? tall : 0); const s = shade[k]; list.color.push(...(Array.isArray(s) ? s : [s, s, s])); });
      for (let i = 0; i < AROUND; i++) { const p = at((turns[i] + turns[i + 1]) / 2, 0); if (!keep(p[0], p[1])) continue; const a = start + i * 2; list.index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const parts = () => ({ position: [], uv: [], color: [], index: [] });
    function mesh(list, material) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(list.position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(list.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(list.color, 3)); g.setIndex(list.index);
      const m = new THREE.Mesh(g, material);
      stadium.add(m);
      return m;
    }
    // Seats: brighter near the field, where the floodlights spill, darker under the canopy.
    const seats = parts();
    band(seats, [1.4, 1.3], [18, 12], { tile: TILE, rows: ROWS * ROW, shade: [[0.36, 0.39, 0.47], [0.13, 0.15, 0.2]] });
    band(seats, [19.4, 15.8], [42, 34], { tile: TILE, rows: ROWS * ROW, shade: [[0.21, 0.235, 0.3], [0.045, 0.053, 0.078]] });
    mesh(seats, new THREE.MeshBasicMaterial({ map: crowdMap, vertexColors: true, side: THREE.DoubleSide }));
    const walls = parts();
    band(walls, [0, 1.15], [1.4, 1.3], { shade: [0.1, 0.05] });
    band(walls, [18, 12], [18.3, 13.5], { shade: [0.012, 0.02] });
    band(walls, [18.3, 15.4], [19.4, 15.8], { shade: [0.05, 0.03] });
    band(walls, [42, 34], [43, 39.5], { shade: [[0.02, 0.025, 0.035], [0.035, 0.045, 0.065]] });
    // Canopies over the two long sides, with a bright line along their edge.
    const sides = (x) => Math.abs(x) > SIDE * 0.86;
    band(walls, [43.5, 41], [21, 46], { shade: [[0.02, 0.024, 0.034], [0.05, 0.06, 0.085]], keep: sides });
    band(walls, [21, 46], [21, 47.3], { shade: [[0.1, 0.12, 0.16], [0.06, 0.07, 0.1]], keep: sides });
    mesh(walls, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const line = parts();
    band(line, [20.96, 46.1], [20.96, 46.45], { shade: [[0.1, 0.75, 1], [0.1, 0.75, 1]], keep: sides });
    const edge = mesh(line, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
    const ads = parts();
    band(ads, [0, 0], [0, 1.15], { tile: 42, shade: [0.8, 0.8] });
    mesh(ads, new THREE.MeshBasicMaterial({ map: adMap, vertexColors: true, side: THREE.DoubleSide }));
    const ribbon = parts();
    band(ribbon, [18.28, 13.5], [18.28, 15.4], { tile: 56 });
    const ribbonMesh = mesh(ribbon, new THREE.MeshBasicMaterial({ map: ribbonMap, side: THREE.DoubleSide }));
    // The ribbon's words wander slowly around the bowl.
    ribbonMesh.onBeforeRender = () => { ribbonMap.offset.x = (performance.now() / 90000) % 1; };

    // ---- Floodlights: banks of lamps on the canopies and at the corners, with their glow ----
    const BANKS = [[-60, 48.5, -44], [-60, 48.5, 0], [-60, 48.5, 44], [60, 48.5, -44], [60, 48.5, 0], [60, 48.5, 44], [-42, 50, -98], [42, 50, -98], [-42, 50, 98], [42, 50, 98]];
    const lamps = parts(), glows = new THREE.SpriteMaterial({ map: canvasTexture(128, 128, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(236,244,255,.95)'); g.addColorStop(0.1, 'rgba(205,226,255,.5)'); g.addColorStop(0.32, 'rgba(120,160,220,.15)'); g.addColorStop(1, 'rgba(70,110,180,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); }), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0.62 });
    const V = (x, y, z) => new THREE.Vector3(x, y, z), glowSprites = [], masts = parts();
    for (const [x, y, z] of BANKS) {
      const middle = V(x, y, z), toward = V(-x, -y - 12, -z * 0.7).normalize(), right = V(0, 1, 0).cross(toward).normalize(), up = toward.clone().cross(right);
      const quad = (list, p, a, b, shade) => { const k = list.position.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const q = p.clone().addScaledVector(right, i * a).addScaledVector(up, j * b); list.position.push(q.x, q.y, q.z); list.uv.push(0, 0); list.color.push(...shade); } list.index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); };
      quad(masts, middle.clone().addScaledVector(toward, -0.12), 7.4, 3.3, [0.03, 0.035, 0.05]);
      for (let r = 0; r < 3; r++) for (let k = 0; k < 7; k++) quad(lamps, middle.clone().addScaledVector(right, (k - 3) * 2).addScaledVector(up, (r - 1) * 2), 0.74, 0.74, [1, 1, 1]);
      // The corner banks stand on masts.
      if (Math.abs(z) > 90) { const k = masts.position.length / 3; for (const [dx, h] of [[-0.6, 0], [0.6, 0], [-0.6, y], [0.6, y]]) { masts.position.push(x + dx, h, z); masts.uv.push(0, 0); masts.color.push(0.03, 0.035, 0.05); } masts.index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      const glow = new THREE.Sprite(glows);
      glow.position.copy(middle).addScaledVector(toward, 1.5); glow.scale.set(42, 34, 1);
      glowSprites.push(glow); stadium.add(glow);
    }
    const lampPaint = new THREE.MeshBasicMaterial({ color: 0xf4f8ff, side: THREE.DoubleSide, fog: false, toneMapped: false });
    mesh(lamps, lampPaint); mesh(masts, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));

    // ---- Camera flashes in the crowd ----
    if (HIGH) {
      const rnd = seeded(31), n = 90, spots = [], phase = [];
      for (let i = 0; i < n; i++) { const upper = rnd() < 0.55, u = rnd(), turn = rnd() * Math.PI * 2, p = at(turn, upper ? 19.4 + 22 * u : 1.4 + 16 * u); spots.push(p[0], (upper ? 16.6 + 18 * u : 2.4 + 10.6 * u), p[1]); phase.push(rnd() * 100); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); g.setAttribute('phase', new THREE.Float32BufferAttribute(phase, 1));
      const time = { value: 0 }, flashes = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'attribute float phase; uniform float time; varying float on; void main() { float t = fract((time + phase) * .11 + phase); on = smoothstep(0., .004, t) * smoothstep(.022, .006, t); vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = on > 0. ? 900. / -p.z : 0.; }',
        fragmentShader: 'varying float on; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.85, .93, 1.) * on * pow(max(0., 1. - d), 2.5), 1.); }' }));
      flashes.frustumCulled = false;
      flashes.onBeforeRender = () => { time.value = (performance.now() / 1000) % 1000; };
      stadium.add(flashes);
    }

    // Grass around the field, out to the wall.
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(2 * SIDE + 1, 2 * END + 1), new THREE.MeshLambertMaterial({ color: 0x24502c }));
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.04;
    stadium.add(apron);

    // ---- The video board above the far end ----
    const screenMap = canvasTexture(1024, 400, (c, w, h) => {
      const glow = c.createRadialGradient(w / 2, h * 0.4, 20, w / 2, h / 2, w * 0.62);
      glow.addColorStop(0, '#1a55c4'); glow.addColorStop(0.55, '#0c2a70'); glow.addColorStop(1, '#050d26');
      c.fillStyle = glow; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(125,220,245,.2)'; c.lineWidth = 26;
      for (let x = -h; x < w + h; x += 130) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h * 0.6, 0); c.stroke(); }
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = "900 190px 'Barlow Condensed', 'Arial Black', Arial, sans-serif";
      const a = c.measureText('QB').width, b = c.measureText('SENSE').width, gap = 48, x = w / 2 - (a + gap + b) / 2;
      // Wide letters (without the site's own font) are squeezed to fit.
      c.save(); c.translate(w / 2, h * 0.42); c.scale(Math.min(1, w * 0.84 / (a + gap + b)), 1); c.translate(-w / 2, 0);
      c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText('QB', x, 0); c.fillStyle = '#facc15'; c.fillText('SENSE', x + a + gap, 0);
      c.restore();
      c.fillStyle = '#facc15'; c.fillRect(0, h - 78, w, 78);
      c.textAlign = 'center'; c.fillStyle = '#0b0f17'; c.font = "800 50px 'Barlow Condensed', Arial, sans-serif"; c.fillText('READ   ·   DECIDE   ·   THROW', w / 2, h - 37);
    });
    const videoBoard = new THREE.Group(), frame = new THREE.MeshBasicMaterial({ color: 0x0c1119 });
    videoBoard.add(new THREE.Mesh(new THREE.BoxGeometry(47, 19.6, 1.2), frame));
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(45, 17.6), new THREE.MeshBasicMaterial({ map: screenMap, fog: false }));
    screen.position.z = 0.62;
    videoBoard.add(screen);
    videoBoard.position.set(0, 47, -END - 42);
    stadium.add(videoBoard);

    // While the stadium is photographed for what shiny things mirror, the lamps are as bright as lamps are.
    function bright(on) {
      lampPaint.color.set(0xf4f8ff); if (on) lampPaint.color.multiplyScalar(70);
      for (const g of glowSprites) g.visible = !on;
      edge.visible = true;
    }
    return { stadium, sky, apron, haze: HAZE, bright };
  }
  window.qbStadium = qbStadium;
})();
