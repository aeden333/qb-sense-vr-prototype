// QB Sense VR: football players for the 3D drills that use classic three.js (r128 and newer). The same
// sculpted players as Read & Throw (lofted limbs, helmet with face mask, numbers on the jersey), with
// legs and arms on joints so they can run, block and throw.
//
//   const players = qbPlayers3D(THREE, renderer);
//   const p = players.build({ offence: true, number: 74, bulk: 1.18, low: true });  // a lineman
//   scene.add(p.group);
//   players.animate(p, { speed, yaw, engaged, t, run });  // every frame
//
// Sizes are in metres; a player faces -z when his yaw is 0.
(function () {
  function qbPlayers3D(THREE, renderer) {
    const UP = new THREE.Vector3(0, 1, 0);
    // True while a flag football player is being built: no pads, no helmet, two flags on the belt.
    let flagKit = false;
    const material = (color, shine = 8) => new THREE.MeshPhongMaterial({ color, shininess: shine, specular: 0x222222 });
    // Welded parts (see weld) use one matte and one glossy material, whatever their colours: each part
    // carries its own colour. Far fewer things to draw.
    const MATTE = material(0xffffff, 14), GLOSSY = material(0xffffff, 90);
    MATTE.vertexColors = GLOSSY.vertexColors = true;
    const PAINT = { get: (mat) => (!mat.isMeshPhongMaterial || mat.side !== THREE.FrontSide ? null : mat.shininess >= 90 ? GLOSSY : MATTE) };
    const KIT = {
      offence: { jersey: material(0x1746a8), pants: material(0xd9dee6, 30), helmet: material(0x143a8c, 90), trim: material(0xffffff, 40), number: '#ffffff' },
      defence: { jersey: material(0xb91c1c), pants: material(0x232b36, 30), helmet: material(0x991b1b, 90), trim: material(0xf1f5f9, 40), number: '#ffffff' },
    };
    const SKINS = [0xc68e6a, 0x9a6444, 0x6f442d, 0xe0ac86].map((color) => material(color));
    const HAIR = [0x1c1917, 0x3b2416, 0x5a3a22].map((color) => material(color)), FLAG_CLOTH = { offence: material(0xfacc15), defence: material(0xf97316) };
    const DARK = material(0x14161a, 20), MASK = material(0xaab2bd, 90), SOCK = material(0xf4f4f5);
    const vector = (p) => new THREE.Vector3(...p);
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    function canvasTexture(width, height, draw) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      draw(canvas.getContext('2d'), width, height);
      const texture = new THREE.CanvasTexture(canvas);
      if ('colorSpace' in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
      if (renderer) texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return texture;
    }
    function add(group, geometry, mat, position) {
      const mesh = new THREE.Mesh(geometry, mat);
      if (position) mesh.position.set(...position);
      group.add(mesh);
      return mesh;
    }
    const ball = (group, at, radius, mat, scale = [1, 1, 1]) => {
      const mesh = add(group, new THREE.SphereGeometry(radius, 18, 14), mat, at);
      mesh.scale.set(...scale);
      return mesh;
    };
    // Lofted segments: rings of varying width and depth, so a thigh or a calf has a muscle's outline.
    function loft(stations, length, sides = 14) {
      const positions = [], index = [];
      for (const [t, rx, rz, dz = 0, dx = 0] of stations) {
        for (let j = 0; j < sides; j++) {
          const a = j / sides * Math.PI * 2;
          positions.push(Math.cos(a) * rx + dx, t * length, Math.sin(a) * rz + dz);
        }
      }
      for (let i = 0; i < stations.length - 1; i++) {
        for (let j = 0; j < sides; j++) {
          const a = i * sides + j, b = a + sides, c = i * sides + (j + 1) % sides, d = c + sides;
          index.push(a, b, c, b, d, c);
        }
      }
      for (const [ring, up] of [[0, false], [stations.length - 1, true]]) {
        const [t, , , dz = 0, dx = 0] = stations[ring], centre = positions.length / 3;
        positions.push(dx, t * length, dz);
        for (let j = 0; j < sides; j++) {
          const a = ring * sides + j, b = ring * sides + (j + 1) % sides;
          if (up) index.push(centre, b, a);
          else index.push(centre, a, b);
        }
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(index);
      geometry.computeVertexNormals();
      return geometry;
    }
    function frameOf(from, to) {
      const y = vector(to).sub(vector(from));
      const length = y.length();
      y.normalize();
      const x = new THREE.Vector3(1, 0, 0).addScaledVector(y, -y.x).normalize();
      const z = new THREE.Vector3().crossVectors(x, y);
      if (z.z < 0) { x.negate(); z.negate(); }
      const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
      return { length, turn, outward: (side) => side * Math.sign(x.x || 1) };
    }
    function segment(group, from, to, stations, mat, sides) {
      const { length, turn } = frameOf(from, to);
      const mesh = add(group, loft(stations, length, sides), mat, from);
      mesh.quaternion.copy(turn);
      return mesh;
    }
    function thigh(group, from, to, side, bulk, kit) {
      const r = (v) => v * bulk;
      segment(group, from, to, [[-0.06, r(0.075), r(0.08)], [0.08, r(0.112), r(0.12), 0.008], [0.35, r(0.106), r(0.112)], [0.65, r(0.086), r(0.09), -0.006], [0.9, r(0.068), r(0.072)], [1.04, r(0.062), r(0.066)]], kit.pants);
      const x = frameOf(from, to).outward(side);
      segment(group, from, to, [[0.1, 0.007, 0.013, 0.004, x * r(0.108)], [0.35, 0.007, 0.015, 0, x * r(0.103)], [0.65, 0.006, 0.012, -0.006, x * r(0.083)], [0.92, 0.005, 0.009, 0, x * r(0.066)]], kit.trim, 6);
    }
    function shin(group, from, to, bulk, kit) {
      const r = (v) => v * bulk, cuff = mix(from, to, 0.18);
      ball(group, [from[0], from[1], from[2] - 0.018], r(0.064), kit.pants, [1, 1.1, 0.9]);
      segment(group, from, cuff, [[0, r(0.064), r(0.066)], [1, r(0.062), r(0.064)]], kit.pants);
      segment(group, from, to, [[0.16, r(0.058), r(0.06)], [0.32, r(0.07), r(0.08), 0.016], [0.5, r(0.064), r(0.07), 0.012], [0.75, r(0.045), r(0.048)], [0.92, 0.038, 0.042], [1.02, 0.04, 0.044]], SOCK);
      for (const t of [0.22, 0.29]) segment(group, mix(from, to, t), mix(from, to, t + 0.035), [[0, r(0.069), r(0.077), 0.011], [1, r(0.069), r(0.077), 0.011]], kit.jersey, 12);
    }
    function cleat(group, ankle, kit) {
      const [x, y, z] = ankle;
      const heel = [x, y - 0.025, z + 0.075], toe = [x, y - 0.045, z - 0.175];
      segment(group, heel, toe, [[0, 0.035, 0.03], [0.12, 0.052, 0.052], [0.4, 0.054, 0.05], [0.75, 0.058, 0.036], [0.95, 0.045, 0.026], [1, 0.02, 0.014]], DARK, 12);
      segment(group, [x, y - 0.07, z + 0.07], [x, y - 0.078, z - 0.165], [[0, 0.045, 0.012], [0.5, 0.055, 0.012], [1, 0.032, 0.01]], SOCK, 8);
      segment(group, mix(heel, toe, 0.38), mix(heel, toe, 0.5), [[0, 0.058, 0.052], [1, 0.059, 0.05]], kit.trim, 10);
    }
    function upperArm(group, from, to, bulk, kit, skin, sleeved) {
      const r = (v) => v * bulk;
      segment(group, from, to, [[-0.05, r(0.072), r(0.076)], [0.15, r(0.083), r(0.086)], [0.4, r(0.074), r(0.078)]], kit.jersey);
      segment(group, from, to, [[0.38, r(0.067), r(0.07)], [0.6, r(0.066), r(0.074), -0.004], [0.85, r(0.05), r(0.054)], [1.03, r(0.044), r(0.046)]], sleeved ? DARK : skin);
      segment(group, mix(from, to, 0.34), mix(from, to, 0.41), [[0, r(0.077), r(0.081)], [1, r(0.076), r(0.08)]], kit.trim, 12);
    }
    function forearm(group, elbow, hand, bulk, kit, skin, sleeved) {
      const r = (v) => v * bulk, wrist = mix(elbow, hand, 0.78);
      segment(group, elbow, wrist, [[-0.04, r(0.044), r(0.046)], [0.22, r(0.058), r(0.056)], [0.55, r(0.047), r(0.044)], [0.9, 0.031, 0.028], [1.02, 0.03, 0.027]], sleeved ? DARK : skin);
      segment(group, mix(elbow, wrist, 0.82), wrist, [[0, 0.037, 0.034], [1, 0.036, 0.033]], SOCK, 10);
      const tip = mix(elbow, hand, 1.12);
      segment(group, wrist, tip, [[0, 0.032, 0.024], [0.3, 0.048, 0.027], [0.65, 0.046, 0.023], [0.9, 0.036, 0.017], [1, 0.016, 0.01]], DARK, 10);
      segment(group, mix(wrist, tip, 0.12), mix(wrist, tip, 0.3), [[0, 0.044, 0.027], [1, 0.05, 0.029]], kit.jersey, 10);
    }
    function printNumber(text, colour, width, height, rx, rz, front) {
      const map = canvasTexture(128, 128, (c) => {
        c.font = '900 92px Arial';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 8;
        c.strokeStyle = 'rgba(0,0,0,.35)';
        c.strokeText(text, 64, 68);
        c.fillStyle = colour;
        c.fillText(text, 64, 68);
      });
      const geometry = new THREE.PlaneGeometry(width, height, 10, 1);
      if (front) geometry.rotateY(Math.PI);
      const at = geometry.attributes.position;
      for (let i = 0; i < at.count; i++) {
        const x = at.getX(i);
        at.setZ(i, (front ? -1 : 1) * (rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) + 0.007));
      }
      geometry.computeVertexNormals();
      return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, transparent: true, color: 0xe8e8e8 }));
    }
    function torso(body, hip, chest, kit, number, bulk, towel) {
      const direction = vector(chest).sub(vector(hip));
      const length = direction.length();
      const part = new THREE.Group();
      part.position.copy(vector(hip));
      part.quaternion.setFromUnitVectors(UP, direction.normalize());
      const heavy = bulk > 1.1 ? 1.14 : 1;
      const rows = (list) => list.map(([t, rx, rz, dz = 0]) => [t, rx * bulk, rz * bulk, dz]);
      const waist = (list) => rows(list).map(([t, rx, rz, dz]) => [t, rx * heavy, rz * heavy, dz]);
      add(part, loft(waist([[-0.2, 0.06, 0.06], [-0.1, 0.122, 0.098, 0.006], [0.02, 0.14, 0.11, 0.006], [0.14, 0.132, 0.106]]), length, 18), kit.pants);
      add(part, loft(waist([[0.09, 0.14, 0.116], [0.17, 0.14, 0.115]]), length, 18), DARK);
      add(part, loft([...waist([[0.16, 0.134, 0.11], [0.34, 0.136, 0.112, -0.006]]), ...rows([[0.55, 0.164, 0.132, -0.012], [0.75, 0.2, 0.15, -0.012], [0.9, 0.215, 0.152], [1.05, 0.185, 0.132], [1.18, 0.09, 0.088]])], length, 18), kit.jersey);
      if (flagKit) add(part, loft(rows([[0.78, 0.19, 0.146, -0.006], [0.92, 0.235, 0.15, -0.004], [1.02, 0.232, 0.136], [1.1, 0.17, 0.108], [1.16, 0.09, 0.08]]), length, 20), kit.jersey);
      else add(part, loft(rows([[0.8, 0.185, 0.148, -0.005], [0.9, 0.27, 0.166, -0.006], [0.99, 0.306, 0.17], [1.07, 0.296, 0.158], [1.13, 0.235, 0.128], [1.17, 0.11, 0.09]]), length, 20), kit.jersey);
      const collar = add(part, new THREE.TorusGeometry(0.078 * bulk, 0.012, 6, 20), kit.trim, [0, 1.175 * length, -0.004]);
      collar.rotation.x = Math.PI / 2;
      for (const front of [true, false]) {
        const plate = printNumber(String(number), kit.number, 0.3 * bulk, 0.25, 0.235 * bulk, 0.165 * bulk, front);
        plate.position.y = 0.6 * length;
        part.add(plate);
      }
      if (towel) {
        const cloth = add(part, new THREE.BoxGeometry(0.1, 0.22, 0.012), SOCK, [0.06, -0.1 * length, 0.15 * bulk * heavy]);
        cloth.rotation.x = -0.18;
      }
      body.add(part);
    }
    const SHELLS = new Map();
    function shellFor(kit) {
      if (!SHELLS.has(kit)) {
        const full = new THREE.SphereGeometry(0.139, 30, 22).toNonIndexed();
        const at = full.attributes.position, kept = [], v = new THREE.Vector3();
        for (let i = 0; i < at.count; i += 3) {
          v.set(0, 0, 0);
          for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(at, i + k));
          v.normalize();
          const face = v.z < -0.5 && v.y < 0.28 && v.y > -0.78 && Math.abs(v.x) < 0.7;
          if (face || v.y < -0.82) continue;
          for (let k = 0; k < 3; k++) kept.push(at.getX(i + k), at.getY(i + k), at.getZ(i + k));
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(kept.map((n) => n / 0.139), 3));
        const mat = kit.helmet.clone();
        mat.side = THREE.DoubleSide;
        SHELLS.set(kit, { geometry, mat });
      }
      return SHELLS.get(kit);
    }
    const bar = (group, points, radius, mat) => add(group, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(vector)), 14, radius, 6), mat);
    function helmet(body, head, kit, skin, visor) {
      const part = new THREE.Group();
      part.position.set(...head);
      if (flagKit) {
        ball(part, [0, -0.02, -0.012], 0.103, skin, [0.88, 1.16, 1]);
        ball(part, [0, 0.026, 0.016], 0.108, HAIR[SKINS.indexOf(skin) % HAIR.length], [0.9, 0.98, 0.98]);
        ball(part, [0, -0.032, -0.112], 0.016, skin, [0.8, 1.2, 1]);
        for (const side of [-1, 1]) ball(part, [side * 0.092, -0.03, 0.004], 0.02, skin, [0.5, 1.1, 0.8]);
        if (visor) segment(part, [0, 0.03, 0], [0, 0.056, 0], [[0, 0.1, 0.113], [1, 0.1, 0.113]], kit.jersey, 18);
        body.add(part);
        return;
      }
      const shell = shellFor(kit);
      add(part, shell.geometry.clone(), shell.mat).scale.set(0.94, 1.02, 1.1);
      ball(part, [0, -0.025, -0.04], 0.095, skin, [0.92, 1.1, 0.95]);
      if (visor) ball(part, [0, 0.012, -0.095], 0.066, DARK, [1.45, 0.6, 0.85]);
      for (const [y, wide, deep] of [[-0.028, 0.118, 0.172], [-0.072, 0.114, 0.182], [-0.114, 0.092, 0.165]]) {
        bar(part, [[-wide, y + 0.012, -0.07], [-wide * 0.7, y, -deep * 0.9], [0, y - 0.004, -deep], [wide * 0.7, y, -deep * 0.9], [wide, y + 0.012, -0.07]], 0.0068, MASK);
      }
      for (const x of [-0.042, 0.042]) bar(part, [[x, -0.028, -0.17], [x, -0.075, -0.178], [x * 0.9, -0.116, -0.16]], 0.0062, MASK);
      bar(part, [[-0.108, -0.065, -0.04], [-0.052, -0.125, -0.1], [0, -0.135, -0.11], [0.052, -0.125, -0.1], [0.108, -0.065, -0.04]], 0.009, SOCK);
      for (const side of [-1, 1]) ball(part, [side * 0.126, -0.03, 0.008], 0.024, DARK, [0.35, 1, 1]);
      const stripe = add(part, new THREE.TorusGeometry(0.141, 0.011, 6, 30, Math.PI * 0.93), kit.trim);
      stripe.rotation.y = -Math.PI / 2;
      stripe.scale.set(1.1, 1.02, 1);
      body.add(part);
    }
    // Parts that never move against each other become one mesh per material (fast on phones).
    function weld(group, joints = []) {
      for (const child of [...group.children]) {
        if (!child.isGroup || joints.includes(child)) continue;
        child.updateMatrix();
        for (const piece of [...child.children]) {
          piece.applyMatrix4(child.matrix);
          group.add(piece);
        }
        group.remove(child);
      }
      const batches = new Map();
      for (const child of [...group.children]) {
        if (!child.isMesh || child.material.map || child.material.transparent) continue;
        child.updateMatrix();
        const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
        geometry.applyMatrix4(child.matrix);
        const shared = PAINT.get(child.material) || child.material;
        if (shared !== child.material) {
          const { r, g, b } = child.material.color, paint = new Float32Array(geometry.attributes.position.count * 3);
          for (let i = 0; i < paint.length; i += 3) { paint[i] = r; paint[i + 1] = g; paint[i + 2] = b; }
          geometry.setAttribute('color', new THREE.BufferAttribute(paint, 3));
        }
        if (!batches.has(shared)) batches.set(shared, []);
        batches.get(shared).push(geometry);
        child.geometry.dispose();
        group.remove(child);
      }
      for (const [mat, list] of batches) {
        const merged = new THREE.BufferGeometry();
        for (const name of mat.vertexColors ? ['position', 'normal', 'color'] : ['position', 'normal']) {
          const data = new Float32Array(list.reduce((sum, g) => sum + g.attributes[name].array.length, 0));
          let offset = 0;
          for (const g of list) { data.set(g.attributes[name].array, offset); offset += g.attributes[name].array.length; }
          merged.setAttribute(name, new THREE.BufferAttribute(data, 3));
        }
        for (const g of list) g.dispose();
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow = true;
        group.add(mesh);
      }
    }
    const shadowMap = canvasTexture(128, 128, (c) => {
      const fade = c.createRadialGradient(64, 64, 4, 64, 64, 62);
      fade.addColorStop(0, 'rgba(0,0,0,.5)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = fade;
      c.fillRect(0, 0, 128, 128);
    });
    const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false });

    // One player on joints: legs (hip and knee), arms (shoulder and elbow), trunk and helmet. "low"
    // players (linemen) are built lower, in their stance.
    function build({ offence = true, number = 40, bulk = 1, low = false, flag = false }) {
      flagKit = flag;
      const kit = offence ? KIT.offence : KIT.defence;
      const skin = SKINS[number % SKINS.length];
      const group = new THREE.Group(), body = new THREE.Group();
      const hip = low ? [0, 0.78, 0.08] : [0, 0.96, 0];
      const chest = low ? [0, 1.2, -0.2] : [0, 1.45, -0.12];
      const head = low ? [0, 1.4, -0.34] : [0, 1.69, -0.18];
      const legs = [], arms = [];
      const sleeved = number % 3 === 1;
      for (const side of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(side * (low ? 0.2 : 0.13) * bulk, hip[1], hip[2]);
        thigh(leg, [0, 0, 0], [0, -0.44, 0], side, bulk, kit);
        const knee = new THREE.Group();
        knee.position.set(0, -0.44, 0);
        shin(knee, [0, 0, 0], [0, -0.44, 0], bulk, kit);
        cleat(knee, [0, -0.43, 0], kit);
        weld(knee);
        leg.add(knee);
        weld(leg, [knee]);
        body.add(leg);
        legs.push({ leg, knee, side });
        const arm = new THREE.Group();
        arm.position.set(side * (flag ? 0.255 : 0.29) * bulk, chest[1] - 0.02, chest[2]);
        ball(arm, [0, 0, 0], 0.082 * bulk, kit.jersey, [1, 1.05, 1]);
        upperArm(arm, [0, 0, 0], [0, -0.31, 0], bulk, kit, skin, sleeved);
        const elbow = new THREE.Group();
        elbow.position.set(0, -0.31, 0);
        forearm(elbow, [0, 0, 0], [0, -0.34, 0], bulk, kit, skin, sleeved);
        elbow.rotation.x = 1.25;
        weld(elbow);
        arm.add(elbow);
        weld(arm, [elbow]);
        body.add(arm);
        arms.push({ arm, elbow, side });
      }
      const trunk = new THREE.Group();
      torso(trunk, hip, chest, kit, number, bulk, false);
      weld(trunk);
      const flags = flag ? [-1, 1].map((side) => {
        const strip = add(trunk, new THREE.BoxGeometry(0.055, 0.36, 0.012), offence ? FLAG_CLOTH.offence : FLAG_CLOTH.defence, [side * 0.165 * bulk, hip[1] - 0.13, 0.03]);
        strip.rotation.set(0.12, side * 1.2, side * 0.12);
        return strip;
      }) : null;
      const upper = new THREE.Group();
      segment(upper, mix(chest, head, 0.15), mix(chest, head, 0.8), [[0, 0.082 * bulk, 0.082 * bulk], [0.5, 0.064 * bulk, 0.066 * bulk], [1, 0.062, 0.064]], skin, 12);
      helmet(upper, head, kit, skin, number % 4 === 0);
      weld(upper);
      body.add(trunk, upper);
      body.rotation.order = 'YXZ';
      group.add(body);
      const shadow = add(group, new THREE.PlaneGeometry(1.3, 1.3), shadowMaterial, [0, 0.025, 0]);
      shadow.rotation.x = -Math.PI / 2;
      return { group, body, legs, arms, low, run: 0, chest, head, flags };
    }

    // Poses a player for this frame. speed in m/s, yaw the way he faces, engaged: hands on an opponent
    // (a block or a rush move), arms: optional { left: [shoulder, elbow], right: [...] } for a quarterback.
    function animate(p, { speed = 0, yaw = 0, engaged = false, t = 0, dt = 0, arms = null, lean = null, fall = 0 }) {
      p.run += speed * dt;
      p.body.rotation.y = yaw;
      const swing = engaged ? 0.35 : Math.min(0.85, speed * 0.13);
      const phase = engaged ? t * 11 + (p.low ? 1.5 : 0) : p.run * 2.4;
      p.body.rotation.x = lean !== null ? lean : engaged ? (p.low ? -0.1 : -0.18) : -Math.min(0.22, speed * 0.028);
      p.body.rotation.z = 0;
      p.body.position.y = 0;
      for (const { leg, knee, side } of p.legs) {
        leg.rotation.z = side * (engaged ? 0.16 : 0);
        leg.rotation.x = Math.sin(phase) * swing * side * (p.low ? 0.4 : 1) + (p.low ? 0.6 : 0.12);
        knee.rotation.x = -((p.low ? 1.15 : 0.25) + Math.max(0, Math.cos(phase) * side) * swing * (p.low ? 0.5 : 1.4));
      }
      for (const { arm, elbow, side } of p.arms) {
        const set = arms && (side < 0 ? arms.left : arms.right);
        if (set) { arm.rotation.x = set[0]; arm.rotation.z = set[2] || 0; elbow.rotation.x = set[1]; continue; }
        if (engaged) {
          const punch = Math.sin(t * 7 + side) * 0.12;
          arm.rotation.x = 1.3 + punch;
          arm.rotation.z = -side * 0.12;
          elbow.rotation.x = 0.3 - punch;
        } else {
          arm.rotation.x = -Math.sin(phase) * swing * side * 1.1 + 0.15;
          arm.rotation.z = side * 0.08;
          elbow.rotation.x = 1.25;
        }
      }
      // Going down (a sack): the body tips over and drops.
      if (fall > 0) {
        p.body.rotation.x = -fall * 1.45;
        p.body.position.y = -fall * 0.25;
      }
    }
    return { build, animate, canvasTexture, material };
  }
  window.qbPlayers3D = qbPlayers3D;
})();
