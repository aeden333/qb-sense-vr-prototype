// QB Sense VR: the football players in every 3D drill (three.js r170).
//
// The players' shapes (pads, jersey with its folds, muscles, gloves, cleats, helmet with cage and visor) are
// sculpted beforehand and kept in models/: three levels of detail for each kit. Colours, numbers, stripes and
// cloth are painted on by the graphics card, sharp at any distance. All players on the field are drawn
// together, near ones finer than far ones, so a full 11 against 11 costs a handful of drawing steps.
//
//   await window.qbPlayerFiles('pads', level);     // first: fetches the shapes ('pads', or 'shirt' for 7v7 and flag)
//   const athletes = window.qbAthletes(THREE, renderer, realism, { kit: 'pads', scene });   // or 'seven', 'flag'
//   const look = athletes.look({ offence: true, number: 74, bulk: 1.18, towel: true });
//   const a = athletes.running(look, low);         // { body, legs, arms }: legs and arms turn on their joints
//   const b = athletes.standing(look, stance);     // a body that holds a stance (joint positions in metres)
//
// Sizes are in metres; a player faces -z. "realism" (realism.js) says which level of detail is on.
(function () {
  'use strict';
  var THIGH = 0.44, SHIN = 0.43, UPPER = 0.31, FORE = 0.34, HIP = 0.96, HIPS = 0.098, SHOULDERS = 0.205;
  // The bones, in this order: hips, chest, head, left leg (thigh, shin, foot), right leg, left arm, right arm.
  var PELVIS = 0, CHEST = 1, HEAD = 2, LEG = [3, 6], ARM = [9, 11], BONES = 13;

  // ---------------------------------------------------------------- Fetching the shapes
  // Each file: "QBP1", the length of its table of contents, the contents (JSON), then the numbers. A number is
  // stored as the difference from the one before it, low bytes first, which packs well.
  var shapes = {};
  function unpack(bytes, from, n, parts, Type) {
    var B = Type.BYTES_PER_ELEMENT, out = new Type(n * parts), most = B === 1 ? 255 : B === 2 ? 65535 : -1, o = from;
    for (var p = 0; p < parts; p++) {
      var last = 0;
      for (var i = 0; i < n; i++) {
        var d = 0;
        for (var b = 0; b < B; b++) d |= bytes[o + i + b * n] << (8 * b);
        last = (last + d) & most;
        out[i * parts + p] = last;
      }
      o += n * B;
    }
    return out;
  }
  function open(bytes) {
    if (bytes[0] !== 81 || bytes[1] !== 66 || bytes[2] !== 80) throw new Error('not a player file');
    var size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(4, true), start = 8 + size;
    var book = JSON.parse(new TextDecoder().decode(bytes.subarray(8, start)));
    book.meshes.forEach(function (m) {
      m.data = {
        position: unpack(bytes, start + m.at.position, m.vertices, 4, Int16Array), normal: unpack(bytes, start + m.at.normal, m.vertices, 4, Int8Array),
        index: unpack(bytes, start + m.at.index, m.indices, 1, m.wide === 4 ? Uint32Array : Uint16Array),
      };
      if (m.at.bone === undefined) return;
      m.data.bone = unpack(bytes, start + m.at.bone, m.vertices, 4, Uint8Array);
      m.data.weight = unpack(bytes, start + m.at.weight, m.vertices, 4, Uint8Array);
      m.data.place = unpack(bytes, start + m.at.place, m.vertices, 4, Int16Array);
    });
    return book;
  }
  async function fetchShape(name) {
    var packed = typeof DecompressionStream === 'function';
    for (var turn = 0; ; turn++) {
      try {
        var answer = await fetch('models/' + name + '.json');
        if (!answer.ok) throw new Error(name + ' ' + answer.status);
        var bytes = Uint8Array.from(atob((await answer.json()).gzip), function (c) { return c.charCodeAt(0); });
        // (Some servers unpack it on the way.)
        if (bytes[0] === 0x1f && bytes[1] === 0x8b) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
        return open(bytes);
      } catch (error) {
        if (turn === 3) throw error;
        if (turn === 1) packed = false;
        await new Promise(function (r) { setTimeout(r, 400 * (turn + 1)); });
      }
    }
  }
  var levelsFor = function (level) { return level === 'low' ? [3, 4] : [2, 3, 4]; };
  window.qbPlayerFiles = function (kit, level) {
    var names = levelsFor(level || (window.qbGraphicsLevel ? window.qbGraphicsLevel() : 'light')).concat('own').map(function (l) { return 'players-' + kit + '-' + l; });
    return Promise.all(names.map(function (name) { return shapes[name] || (shapes[name] = fetchShape(name)); })).then(function (list) { list.forEach(function (book, i) { shapes[names[i]] = book; }); });
  };

  // The ball points along z. Its leather, seams and laces are on its first child, which can spin in flight.
  window.qbFootball = function (THREE, realism) {
    var HALF = 0.143, WIDE = 0.086, profile = [], i, football = new THREE.Group(), spinner = new THREE.Group(), FINE = realism.level === 'low' ? 1 : 2;
    for (i = 0; i <= 12 * FINE; i++) { var u = i / (6 * FINE) - 1; profile.push(new THREE.Vector2(Math.max(0.0004, WIDE * Math.pow(Math.cos(u * Math.PI / 2), 0.76)), u * HALF)); }
    var canvas = document.createElement('canvas'), c;
    canvas.width = 512; canvas.height = 256; c = canvas.getContext('2d');
    c.fillStyle = '#7a3a1a'; c.fillRect(0, 0, 512, 256);
    // Worn patches, then the pebbles pressed into the leather.
    for (i = 0; i < 90; i++) { var x = (i * 97.13) % 512, y = (i * 61.7) % 256, r = 14 + (i * 7.7) % 30, patch = c.createRadialGradient(x, y, 0, x, y, r); patch.addColorStop(0, i % 2 ? 'rgba(48,16,5,.3)' : 'rgba(168,92,48,.26)'); patch.addColorStop(1, 'rgba(90,40,16,0)'); c.fillStyle = patch; c.fillRect(x - r, y - r, r * 2, r * 2); }
    for (var row = 0; row < 64; row++) for (var col = 0; col < 128; col++) { x = col * 4 + (row % 2) * 2; y = row * 4; c.fillStyle = 'rgba(30,10,3,.34)'; c.fillRect(x, y + 1, 3, 2.4); c.fillStyle = 'rgba(214,138,88,.2)'; c.fillRect(x + 0.6, y + 0.4, 1.6, 1.1); }
    // The white half rings near each end, on the two panels beside the laces.
    c.fillStyle = '#ece8df';
    [40, 202].forEach(function (y) { c.fillRect(128, y, 256, 14); });
    c.fillStyle = 'rgba(24,9,3,.85)';
    [0, 127, 255, 383, 509].forEach(function (x) { c.fillRect(x, 0, 3, 256); });
    var leather = new THREE.CanvasTexture(canvas);
    leather.colorSpace = THREE.SRGBColorSpace;
    leather.anisotropy = realism.anisotropy;
    spinner.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 16 * FINE).rotateX(Math.PI / 2), new THREE.MeshPhongMaterial({ map: leather, shininess: 38, specular: 0x4a4440 })));
    // The laces: one long stitch and eight across, joined into one shape.
    var spots = [], normals = [], index = [];
    [[0.0055, 0.106, 0]].concat([-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5].map(function (k) { return [0.029, 0.0048, k * 0.0135]; })).forEach(function (b) {
      var box = new THREE.BoxGeometry(b[0], 0.0055, b[1]).translate(0, WIDE * Math.pow(Math.cos(b[2] / HALF * Math.PI / 2), 0.76) + 0.001, b[2]), from = spots.length / 3;
      Array.prototype.push.apply(spots, box.attributes.position.array); Array.prototype.push.apply(normals, box.attributes.normal.array);
      for (var j = 0; j < box.index.count; j++) index.push(box.index.array[j] + from);
      box.dispose();
    });
    var laces = new THREE.BufferGeometry();
    laces.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    laces.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    laces.setIndex(index);
    spinner.add(new THREE.Mesh(laces, new THREE.MeshLambertMaterial({ color: 0xf2f0ea })));
    football.add(spinner);
    realism.castShadows(football);
    return football;
  };

  window.qbAthletes = function (THREE, renderer, realism, options) {
    var kit = (options && options.kit) || 'pads', PADS = kit === 'pads', FILES = PADS ? 'pads' : 'shirt';
    var LEVEL = realism.level || (realism.high ? 'high' : 'light'), LEVELS = levelsFor(LEVEL), HIGH = LEVEL === 'high', LOW = LEVEL === 'low';
    var clamp01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
    var smooth = function (v) { v = clamp01(v); return v * v * (3 - 2 * v); };

    // ---------------------------------------------------------------- Who wears what
    // Each player has a row of colours (as the lights see them: linear) and a few marks in the fourth numbers.
    var KITS = PADS ? {
      offence: { jersey: [0.01, 0.055, 0.36], pants: [0.46, 0.48, 0.52], trim: [0.8, 0.82, 0.85], sock: [0.54, 0.56, 0.59], glove: [0.55, 0.57, 0.6], palm: [0.014, 0.07, 0.4], figure: [0.86, 0.87, 0.9], shell: [0.01, 0.052, 0.38], bars: [0.34, 0.36, 0.4], sleeve: [0.72, 0.73, 0.76], shoe: [0.6, 0.61, 0.63] },
      defence: { jersey: [0.36, 0.008, 0.012], pants: [0.017, 0.018, 0.021], trim: [0.78, 0.78, 0.78], sock: [0.03, 0.03, 0.033], glove: [0.015, 0.015, 0.017], palm: [0.4, 0.012, 0.016], figure: [0.86, 0.86, 0.86], shell: [0.33, 0.007, 0.011], bars: [0.035, 0.035, 0.04], sleeve: [0.014, 0.014, 0.016], shoe: [0.016, 0.016, 0.018] },
    } : {
      offence: { jersey: [0.012, 0.075, 0.48], pants: [0.008, 0.03, 0.14], trim: [0.8, 0.82, 0.85], sock: [0.54, 0.56, 0.59], glove: [0.55, 0.57, 0.6], palm: [0.014, 0.07, 0.4], figure: [0.86, 0.87, 0.9], shell: [0.012, 0.06, 0.4], bars: [0.34, 0.36, 0.4], sleeve: [0.72, 0.73, 0.76], shoe: [0.6, 0.61, 0.63] },
      defence: { jersey: [0.44, 0.01, 0.014], pants: [0.02, 0.021, 0.025], trim: [0.78, 0.78, 0.78], sock: [0.03, 0.03, 0.033], glove: [0.015, 0.015, 0.017], palm: [0.4, 0.012, 0.016], figure: [0.86, 0.86, 0.86], shell: [0.36, 0.008, 0.012], bars: [0.035, 0.035, 0.04], sleeve: [0.014, 0.014, 0.016], shoe: [0.016, 0.016, 0.018] },
    };
    var SKINS = [[0.32, 0.15, 0.08], [0.17, 0.073, 0.038], [0.08, 0.035, 0.019], [0.44, 0.235, 0.14]], HAIRS = [[0.012, 0.009, 0.007], [0.03, 0.016, 0.008], [0.1, 0.045, 0.018]];
    var WARDROBE = 13, MOST_LOOKS = 64, wardrobe = new Float32Array(WARDROBE * MOST_LOOKS * 4), worn = 0;
    var looks = new THREE.DataTexture(wardrobe, WARDROBE, MOST_LOOKS, THREE.RGBAFormat, THREE.FloatType);
    function look(o) {
      var number = Number(o.number) || 0, bulk = o.bulk || 1, line = bulk > 1.12, K = o.offence ? KITS.offence : KITS.defence, skin = number % SKINS.length, sleeved = number % 3 === 1 && !o.bare, visor = PADS && !line && (number % 4 === 0 || number === 21);
      var row = worn++ % MOST_LOOKS, set = function (i, c, mark) { wardrobe.set([c[0], c[1], c[2], mark || 0], (row * WARDROBE + i) * 4); };
      set(0, K.jersey, number > 9 ? Math.floor(number / 10) % 10 : -1); set(1, K.pants, number % 10); set(2, K.trim, visor ? 1 : 0);
      set(3, K.sock, line ? 2 : bulk > 1.01 ? 1 : 0); set(4, o.bare ? SKINS[skin] : K.glove, o.towel ? 1 : 0); set(5, o.bare ? SKINS[skin] : K.palm, !sleeved && number % 5 < 2 ? 1 : 0);
      set(6, K.shoe, !sleeved && number % 5 === 3 ? 1 : 0); set(7, K.figure, sleeved ? 1 : 0); set(8, K.shell, number % 4 === 0 ? 1 : 0); set(9, K.bars, o.bare ? 1 : 0);
      set(10, SKINS[skin], number % 2); set(11, sleeved ? K.sleeve : SKINS[skin]); set(12, HAIRS[skin === 3 ? 2 - number % 2 : skin % 2]);
      looks.needsUpdate = true;
      // No two players are quite the same height.
      return { offence: Boolean(o.offence), number: number, bulk: bulk, row: row, line: line && PADS, tall: (line ? 1.015 : 1) + ((number * 7) % 9 - 4) * 0.0062 };
    }

    // ---------------------------------------------------------------- Pictures the paint uses
    // Block digits side by side: red is the figure, green the figure with its outline.
    function digitMap() {
      var W = HIGH ? 192 : 96, H = W * 1.5, canvas = document.createElement('canvas'), g, k = 0.2, h = 1.42;
      canvas.width = W * 10; canvas.height = H; g = canvas.getContext('2d');
      var LINES = [
        [[[k, 0], [1 - k, 0], [1, k], [1, h - k], [1 - k, h], [k, h], [0, h - k], [0, k], 0]],
        [[[0.12, 0.2], [0.5, 0], [0.5, h]], [[0.12, h], [0.88, h]]],
        [[[0, 0.3], [0, k], [k, 0], [1 - k, 0], [1, k], [1, 0.5], [0, h - 0.27], [0, h], [1, h]]],
        [[[0, 0.28], [0, k], [k, 0], [1 - k, 0], [1, k], [1, h / 2 - 0.15], [0.86, h / 2], [0.42, h / 2]], [[0.86, h / 2], [1, h / 2 + 0.15], [1, h - k], [1 - k, h], [k, h], [0, h - k], [0, h - 0.28]]],
        [[[0.72, h], [0.72, 0], [0, h - 0.42], [1.05, h - 0.42]]],
        [[[0.96, 0], [0.04, 0], [0.04, 0.6], [1 - k, 0.6], [1, 0.6 + k], [1, h - k], [1 - k, h], [k, h], [0, h - k], [0, h - 0.26]]],
        [[[1, 0.26], [1, k], [1 - k, 0], [k, 0], [0, k], [0, h - k], [k, h], [1 - k, h], [1, h - k], [1, 0.62 + k], [1 - k, 0.62], [0.05, 0.62]]],
        [[[0, 0.26], [0, 0], [1, 0], [1, 0.2], [0.42, h]]],
        [[[k, 0], [1 - k, 0], [1, k], [1, h / 2 - 0.15], [0.86, h / 2], [1, h / 2 + 0.15], [1, h - k], [1 - k, h], [k, h], [0, h - k], [0, h / 2 + 0.15], [0.14, h / 2], [0, h / 2 - 0.15], [0, k], 0], [[0.14, h / 2], [0.86, h / 2]]],
        [[[0, h - 0.26], [0, h - k], [k, h], [1 - k, h], [1, h - k], [1, k], [1 - k, 0], [k, 0], [0, k], [0, h - 0.62 - k], [k, h - 0.62], [0.95, h - 0.62]]],
      ];
      g.fillStyle = '#000'; g.fillRect(0, 0, canvas.width, H); g.lineJoin = 'miter'; g.miterLimit = 3;
      LINES.forEach(function (lines, d) {
        [['#0f0', 0.47], ['#ff0', 0.31]].forEach(function (pen) {
          g.save(); g.translate(d * W + W * 0.205, H * 0.13); g.scale(W * 0.59, W * 0.666); g.strokeStyle = pen[0]; g.lineWidth = pen[1]; g.lineCap = pen[1] > 0.4 ? 'square' : 'butt';
          lines.forEach(function (line) { g.beginPath(); line.forEach(function (p, i) { if (p === 0) g.closePath(); else if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke(); });
          g.restore();
        });
      });
      var map = new THREE.CanvasTexture(canvas);
      map.anisotropy = Math.min(4, realism.anisotropy || 4);
      return map;
    }
    // Even noise that repeats, in three sizes: for cloth, skin and scuffs.
    function grainMap() {
      var N = 128, seed = 77, rnd = function () { return (seed = (seed * 16807) % 2147483647) / 2147483647; }, base = new Float32Array(N * N), out = new Uint8Array(N * N * 4);
      for (var i = 0; i < N * N; i++) base[i] = rnd();
      var at = function (x, y, cells) {
        var size = N / cells, fx = x / size, fy = y / size, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
        u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        var p = function (a, b) { return base[(a % cells) + N * (b % cells)]; };
        return (p(i, j) * (1 - u) + p(i + 1, j) * u) * (1 - v) + (p(i, j + 1) * (1 - u) + p(i + 1, j + 1) * u) * v;
      };
      for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
        var o = (y * N + x) * 4;
        out[o] = 255 * at(x, y, 8); out[o + 1] = 255 * at(x, y, 20 > N ? N : 32); out[o + 2] = 255 * at(x, y, 64); out[o + 3] = 255 * base[y * N + x];
      }
      var map = new THREE.DataTexture(out, N, N, THREE.RGBAFormat);
      map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
      return map;
    }

    // ---------------------------------------------------------------- Drawing them all together
    // Every bone of every player on the field is a row in one picture; a player's points look up their bones there.
    var MOST = 48, bonePicture = new Float32Array(BONES * 3 * MOST * 4), bones = new THREE.DataTexture(bonePicture, BONES * 3, MOST, THREE.RGBAFormat, THREE.FloatType);
    var shared = { bones: { value: bones }, looks: { value: looks }, digits: { value: digitMap() }, grain: { value: grainMap() }, room: { value: null } };
    var uniforms = function (more) {
      var u = THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog, more || {}]);
      for (var name in shared) u[name] = shared[name];
      return u;
    };
    var CARRY = [
      'attribute vec4 spot; attribute vec4 facing; attribute vec4 weight; attribute vec4 bone; attribute vec4 place; attribute vec2 slot;', 'uniform highp sampler2D bones; uniform highp sampler2D looks;',
      'vec4 r0, r1, r2;', 'void pull(float b, float w, int row) { int x = int(b + .5) * 3; r0 += w * texelFetch(bones, ivec2(x, row), 0); r1 += w * texelFetch(bones, ivec2(x + 1, row), 0); r2 += w * texelFetch(bones, ivec2(x + 2, row), 0); }',
      'vec4 mark(int i) { return texelFetch(looks, ivec2(i, int(slot.y + .5)), 0); }',
    ].join('\n');
    var PLACE_BODY = [
      'int row = int(slot.x + .5), part = int(bone.w + .5); r0 = r1 = r2 = vec4(0.); pull(bone.x, weight.x, row); if (weight.y > 0.) pull(bone.y, weight.y, row); if (weight.z > 0.) pull(bone.z, weight.z, row);',
      'vec4 rest = vec4(spot.xyz * 1.28 + vec3(0., 1., 0.), 1.); vec4 worldPosition = vec4(dot(r0, rest), dot(r1, rest), dot(r2, rest), 1.);',
      'bool gone = part == 8 && mark(4).a < .5;',
    ].join('\n');
    // The helmet sits on the head's bone. Bars and visor depend on who wears it.
    var PLACE_HELMET = [
      'int row = int(slot.x + .5), part = int(facing.w + .5); r0 = r1 = r2 = vec4(0.); pull(2., 1., row);',
      'vec4 rest = vec4(spot.xyz * .32 + vec3(0., ' + (HIP + 0.732).toFixed(4) + ', -.042), 1.); vec4 worldPosition = vec4(dot(r0, rest), dot(r1, rest), dot(r2, rest), 1.);',
      'float cage = mark(3).a; bool gone = (part == 6 && mark(2).a < .5) || (part == 7 && cage < 1.5) || (part == 8 && cage < .5) || (part == 9 && cage > .5);',
    ].join('\n');
    var vertex = function (helmet) {
      return ['#include <common>', '#include <fog_pars_vertex>', '#include <shadowmap_pars_vertex>', helmet ? CARRY.replace('attribute vec4 weight; attribute vec4 bone; attribute vec4 place; ', '') : CARRY,
        'varying vec4 vA; varying vec3 vN, vW; varying vec2 vE; flat varying int vPart, vLook;', 'void main() {', helmet ? PLACE_HELMET : PLACE_BODY,
        'vec3 n = facing.xyz; vN = normalize(vec3(dot(r0.xyz, n), dot(r1.xyz, n), dot(r2.xyz, n)));', 'vPart = part; vLook = int(slot.y + .5); vW = worldPosition.xyz;',
        helmet ? 'vA = vec4(spot.xyz * .32, 0.); vE = vec2(0., spot.w);' : 'vA = place * 1.28; vE = vec2(spot.w * 1.28, weight.w);',
        'vec4 mvPosition = viewMatrix * worldPosition; gl_Position = projectionMatrix * mvPosition; if (gone) gl_Position = vec4(2., 2., 2., 1.);',
        'vec3 transformedNormal = (viewMatrix * vec4(vN, 0.)).xyz;', '#include <shadowmap_vertex>', '#include <fog_vertex>', '}'].join('\n');
    };
    var LIGHTING = [
      '#include <common>', '#include <packing>', '#include <fog_pars_fragment>', '#include <lights_pars_begin>', '#include <shadowmap_pars_fragment>',
      'varying vec4 vA; varying vec3 vN, vW; varying vec2 vE; flat varying int vPart, vLook;', 'uniform highp sampler2D looks; uniform sampler2D digits, grain; uniform samplerCube room;',
      '#define COLOUR(i) texelFetch(looks, ivec2(i, vLook), 0).rgb', '#define MARK(i) texelFetch(looks, ivec2(i, vLook), 0).a',
      'float past(float e, float x, float w) { return smoothstep(e - w, e + w, x); }', 'float within(float a, float b, float x, float w) { return past(a, x, w) * (1. - past(b, x, w)); }',
      // Light on a surface: "rough" 0 to 1, "coat" a hard shiny layer on top, "under" the colour light takes on inside skin.
      'vec3 lit(vec3 n, vec3 base, float rough, float metal, float coat, vec3 under, float open, float shine) {',
      '  vec3 v = normalize(cameraPosition - vW), nv = normalize((viewMatrix * vec4(n, 0.)).xyz), vv = normalize((viewMatrix * vec4(v, 0.)).xyz); float ndv = clamp(dot(n, v), .02, 1.), side = 1. - ndv, edge = side * side * side * side * side;',
      '  vec3 f0 = mix(vec3(.04 * shine), base, metal), flatLight = vec3(0.), gloss = vec3(0.), clear = vec3(0.); float a = max(rough * rough, .02), a2 = a * a, shade = 1.;',
      '  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0', '  if (receiveShadow) shade = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);', '  #endif',
      '  #if NUM_DIR_LIGHTS > 0', '  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {',
      '    vec3 l = directionalLights[i].direction, c = directionalLights[i].color * (i == 0 ? shade : 1.); float d = dot(nv, l), ndl = clamp(d, 0., 1.);',
      '    flatLight += c * (ndl + under * (clamp((d + .45) / 1.45, 0., 1.) - ndl));',
      LOW ? '' : '    vec3 h = normalize(l + vv); float ndh = clamp(dot(nv, h), 0., 1.), k = ndh * ndh * (a2 - 1.) + 1., f = pow(1. - clamp(dot(vv, h), 0., 1.), 5.); gloss += c * ndl * (f0 + (shine - f0) * f) * a2 / (PI * k * k) * .5 / (mix(2. * ndl * ndv, ndl + ndv, a) + .001);',
      LOW ? '' : '    if (coat > 0.) { float q = ndh * ndh * (.0016 - 1.) + 1.; clear += c * ndl * (.04 + .96 * f) * min(.0016 / (PI * q * q), 60.) * .25; }',
      '  }', '  #endif',
      '  float up = n.y * .5 + .5; vec3 sky = vec3(0.);', '  #if NUM_HEMI_LIGHTS > 0', '  sky = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, up);', '  #endif',
      '  float occ = open * open; vec3 total = base * (1. - metal) * RECIPROCAL_PI * (flatLight * (.4 + .6 * open) + sky * occ) + gloss * open;',
      LOW ? '' : '  vec3 r = reflect(-v, n); float so = clamp(pow(ndv + open, exp2(-10. * rough - 1.)) - 1. + open, 0., 1.); total += textureLod(room, r, rough * 7.).rgb * (f0 + (max(vec3(1. - rough) * shine, f0) - f0) * edge) * so;',
      LOW ? '' : '  if (coat > 0.) total = total * (1. - coat * (.04 + .9 * edge)) + coat * (clear + textureLod(room, r, .6).rgb * (.045 + .9 * edge) * so);',
      '  return total;', '}',
      // Small bumps, from a height in metres.
      'vec3 bumped(vec3 n, float height) { vec3 sx = dFdx(vW), sy = dFdy(vW), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1); return normalize(abs(det) * n - sign(det) * (dFdx(height) * r1 + dFdy(height) * r2) + n * 1e-12); }',
      'void finish(vec3 c) { gl_FragColor = vec4(c, 1.); }',
    ].join('\n');
    var END = ['#include <tonemapping_fragment>', '#include <colorspace_fragment>', '#include <fog_fragment>', '}'].join('\n');
    var f = function (v) { return Number(v).toFixed(4); };
    var HEM = PADS ? 0.153 : 0.172, BANDS = PADS ? [0.098, 0.112, 0.124, 0.138] : [0.124, 0.136, 0.146, 0.158];
    var BODY = [LIGHTING, 'void main() {',
      '  vec3 c = vec3(.5), under = vec3(0.), n = normalize(vN); float rough = .8, high = 0., coat = 0., open = vE.y, e = vE.x, shine = 1.; vec3 p = vA.xyz; float s = vA.w;',
      '  float far = length(cameraPosition - vW);',
      LOW ? '  vec4 g = vec4(.5);' : '  vec4 g = texture2D(grain, vec2(p.x + p.z, p.y) * 3.1);',
      HIGH ? '  vec4 fine = texture2D(grain, vec2(p.x + p.z * .8, p.y) * 14.); float close = 1. - smoothstep(6., 16., far);' : '  vec4 fine = vec4(.5); float close = 0.;',
      '  if (vPart == 0) {',
      // Jersey: a mesh panel down the side, the number, sleeve bands, collar.
      '    vec3 J = COLOUR(0), T = COLOUR(2); float wy = fwidth(p.y) + 1e-5, wz = fwidth(p.z) + 1e-5, ws = fwidth(s) + 1e-5; c = J;',
      '    float side = abs(p.z + .004), low = (1. - past(-.135, p.y, wy)) * (1. - smoothstep(.2, .5, e)); c = mix(c, J * .42, (1. - past(.036, side, wz)) * low); c = mix(c, T, within(.036, .0425, side, wz) * low);',
      '    float back = step(0., p.z), tall = mix(' + (PADS ? '.205, .255' : '.19, .24') + ', back), tens = MARK(0), two = step(-.5, tens), v = (p.y - mix(' + (PADS ? '-.158, -.135' : '-.17, -.15') + ', back)) / tall + .5, u = mix(-p.x, p.x, back) / (tall * .667);',
      '    vec2 r = vec2(u + mix(.5, .03, two), v), l = vec2(u + .97, v), gx = vec2(.1, 1.), dx = dFdx(vec2(u, v)) * gx, dy = dFdy(vec2(u, v)) * gx;',
      '    vec2 ink = vec2(0.); if (e < .5 && abs(v - .5) < .56 && abs(u) < 1.02 && abs(p.z) > .04) { vec2 inkR = textureGrad(digits, (clamp(r, .004, .996) + vec2(MARK(1), 0.)) * gx, dx, dy).rg * step(0., r.x) * step(r.x, 1.) * step(0., v) * step(v, 1.);',
      '    vec2 inkL = textureGrad(digits, (clamp(l, .004, .996) + vec2(max(tens, 0.), 0.)) * gx, dx, dy).rg * step(0., l.x) * step(l.x, 1.) * step(0., v) * step(v, 1.) * two;',
      '    ink = max(inkR, inkL); } float print = smoothstep(.35, .6, ink.y); c = mix(c, J * .16, print); c = mix(c, COLOUR(7), smoothstep(.35, .6, ink.x));',
      '    c = mix(c, T, max(within(' + f(BANDS[0]) + ', ' + f(BANDS[1]) + ', s, ws), within(' + f(BANDS[2]) + ', ' + f(BANDS[3]) + ', s, ws)) * past(.5, e, .08)); float nk = length(p.xz + vec2(0., .02)); c = mix(c, T, step(.02, p.y) * (1. - past(' + (PADS ? '.106' : '.094') + ', nk, fwidth(nk) + 1e-5)) * step(e, .5));',
      '    c *= .9 + .2 * g.r; rough = .86 - .2 * print; shine = .35 + .4 * print;',
      HIGH ? '    vec2 q = mix(vec2(p.x + p.z, p.y), vec2(p.z * 1.3, s), step(.5, e)) * vec2(330., 300.); float hole = sin(q.x) * sin(q.y); hole = smoothstep(.2, .8, hole) * (1. - print) * (1. - smoothstep(.5, 1.6, length(fwidth(q)))); c *= 1. - .3 * hole; high = .00035 * fine.g + .00015 * fine.b - .0004 * hole + .0006 * print;' : '',
      '  } else if (vPart == 1) {',
      // Pants: stripes down the outside, the belt, grass stains on the knees.
      '    float x = p.x, z = p.z + .004, wz = fwidth(z) + 1e-5, wp = fwidth(s) + 1e-5, outer = step(0., x); vec3 T = COLOUR(2); c = COLOUR(1);',
      PADS ? '    c = mix(c, T, within(-.022, .022, z, wz) * outer); c = mix(c, COLOUR(0), within(-.0115, .0115, z, wz) * outer); float belt = within(.0625, .0975, s, wp); c = mix(c, vec3(.012), belt); c = mix(c, vec3(.35), belt * step(abs(e), .021) * step(p.z, 0.)); float stain = smoothstep(.62, 1.05, g.g * .5 + g.r * .35 + .4 * exp(-pow((p.y - .43) / .06, 2.)) * step(p.z, .03)); c = mix(c, mix(vec3(.05, .038, .017), vec3(.03, .046, .012), g.b), stain * .55); rough = .74 + .1 * stain - .3 * belt; shine = .45;'
        : '    c = mix(c, T, within(-.012, .012, z, wz) * outer); float hem = past(.268, p.y, fwidth(p.y)); c = mix(c, T, within(.262, .27, p.y, fwidth(p.y)) * .9); rough = .8; shine = .4;',
      '    c *= .9 + .2 * g.g;', HIGH ? '    high = .00022 * fine.g + .0001 * fine.b;' : '',
      '  } else if (vPart == 2) {',
      // Arms: skin, or a tight sleeve; tape at the wrist and a band above the elbow for some.
      '    float wl = fwidth(p.y) + 1e-5, on = MARK(7), tape = MARK(5) * within(.198, .262, s, wl) * step(.3, e), band = MARK(6) * within(.335, .358, p.y, wl); vec3 T = COLOUR(2); c = COLOUR(11) * (.84 + .3 * g.r);',
      '    c = mix(c, c * vec3(1.12, .84, .78), .4 * g.g * (1. - on)); c = mix(c, T, on * within(.33, .345, p.y, wl) * .9); c = mix(c, vec3(.74), tape); c = mix(c, T, band); float cloth = max(on, max(tape, band));',
      '    rough = mix(mix(.68, .54, smoothstep(.4, .75, g.g)), .78, cloth); shine = .5; under = vec3(.5, .16, .09) * (1. - cloth);', HIGH ? '    high = (.0002 * fine.g + .0001 * fine.b) * (1. - .4 * cloth) + tape * .0004 * sin(s * 900. + p.x * 60.);' : '',
      '  } else if (vPart == 3) {',
      // Gloves: palm in a second colour, seams on the back, a strap at the wrist. The passer has bare hands.
      '    float palm = 1. - smoothstep(-.006, -.002, p.x), bare = MARK(9), ws = fwidth(p.y) + 1e-5; vec3 T = COLOUR(2); c = mix(COLOUR(4), COLOUR(5), palm);',
      '    if (bare > .5) { c *= .86 + .26 * g.r; c = mix(c, c * vec3(1.14, .82, .74), .4 * smoothstep(.09, .17, p.y)); rough = .64; shine = .5; under = vec3(.5, .16, .09); float cuff = 1. - past(.034, p.y, ws); c = mix(c, vec3(.74), cuff); under *= 1. - cuff; }',
      '    else { float line = (1. - smoothstep(0., .0014 + ws, abs(abs(p.z) - .0135 - .03 * max(0., .06 - p.y)))) * (1. - palm) * step(p.y, .098) * step(.03, p.y); c = mix(c, T * .8, line * .7); float cuff = 1. - past(.034, p.y, ws); c = mix(c, COLOUR(4) * .6 + .004, cuff); c = mix(c, T * .9, within(-.0065, .0185, p.y, ws) * step(p.z, .012)); rough = mix(.66, .74, max(cuff, palm)); shine = .45; }',
      HIGH ? '    high = .0002 * fine.g;' : '',
      '  } else if (vPart == 4) {',
      '    float ws = fwidth(p.y) + 1e-5; vec3 T = COLOUR(2); c = COLOUR(3); ' + (PADS ? 'c = mix(c, COLOUR(0), 1. - past(.17, p.y, ws)); c = mix(c, T, within(.17, .182, p.y, ws));' : 'c = mix(c, COLOUR(0), within(.262, .276, p.y, ws)); c = mix(c, T, within(.284, .292, p.y, ws));') + ' c *= .84 + .26 * g.g; c = mix(c, vec3(.05, .04, .018), .5 * smoothstep(.75, 1.1, g.r * .5 + g.g * .3 + .4 * smoothstep(.2, .42, p.y))); rough = .9; shine = .3;', HIGH ? '    high = .0004 * sin(atan(p.x, p.z) * 95.) * close + .0002 * fine.g;' : '',
      '  } else if (vPart == 5) {',
      // Cleats: two slanted stripes, laces, a light sole.
      '    float h = p.y, w = p.z, q = abs(p.x), wh = fwidth(h) + 1e-5, slant = w + h * .9, ws = fwidth(slant) + 1e-5; vec3 T = COLOUR(2); c = COLOUR(6); float pale = step(.2, c.r); c = mix(c, mix(T, COLOUR(0), pale), max(within(-.075, -.06, slant, ws), within(-.05, -.035, slant, ws)) * step(h, -.018) * step(.018, q));',
      '    float lace = step(q, .017) * step(w, -.028) * step(-.105, w) * step(-.045, h); c = mix(c, vec3(.5), lace * step(.5, fract(w * 95.))); c = mix(c, COLOUR(3), past(.022, h, wh)); c = mix(c, vec3(.55), 1. - past(-.0645, h, wh)); c = mix(c, mix(T * .7, COLOUR(0), pale), 1. - past(-.0745, h, wh)); c = mix(c, vec3(.045, .035, .015), .55 * smoothstep(.6, 1., g.g * .5 + g.r * .4 + .3 * (1. - past(-.05, h, .035)))); rough = .45 + .2 * g.r;',
      '  } else if (vPart == 6) {',
      // The face: mouthguard, eyes, brows, eye black and a short beard, only hinted at.
      '    float ax = abs(p.x), front = step(p.z, -.05), beardy = MARK(10); vec3 S = COLOUR(10); c = S * (.86 + .26 * g.r); c = mix(c, c * vec3(1.2, .74, .68), .4 * front * (1. - smoothstep(.5, 1.3, length(vec2(p.x / .026, (p.y + .072) / .018)))));',
      PADS ? '    float mouth = front * (1. - smoothstep(.8, 1.05, length(vec2(p.x / .0195, (p.y + .0715) / .0062)))) * step(-.104, p.z); c = mix(c, COLOUR(2) * .85, mouth);' : '    float mouth = 0.; c = mix(c, c * vec3(.9, .56, .52), .6 * front * (1. - smoothstep(.7, 1.15, length(vec2(p.x / .0265, (p.y + .0712) / .0078))))); c = mix(c, c * vec3(.4, .26, .24), .75 * front * (1. - smoothstep(.5, 1.3, length(vec2(p.x / .0265, (p.y + .0705 - 2.2 * ax * ax) / .0017)))));',
      '    c *= 1. - .3 * front * (1. - smoothstep(.5, 2., length(vec2((ax - .0315) / .015, (p.y + .003) / .0095)))); float eye = front * (1. - smoothstep(.82, 1.12, length(vec2((ax - .0315) / .0125, (p.y + .0072 - .06 * (ax - .0315)) / .0047)))); c = mix(c, vec3(.4, .38, .36) * (1. - .55 * smoothstep(-.0085, -.0035, p.y)), eye); c = mix(c, vec3(.022, .012, .007), eye * (1. - smoothstep(.75, 1.15, length(vec2(ax - .0312, p.y + .0066) / .0049))));',
      '    c = mix(c, c * .3, .75 * front * (1. - smoothstep(.7, 1.3, length(vec2((ax - .0315) / .0145, (p.y + .0022 + 9. * (ax - .0315) * (ax - .0315)) / .0014)))));',
      '    c = mix(c, vec3(.012, .009, .007), .72 * front * (1. - smoothstep(.45, 1.3, length(vec2((ax - .033) / .0215, (p.y - .0145 + ax * .05 + 7. * (ax - .03) * (ax - .03)) / .0042))))); c = mix(c, vec3(.01), .9 * front * (1. - smoothstep(.75, 1.1, length(vec2((ax - .036) / .017, (p.y + .029) / .0055)))) * ' + (PADS ? '1.' : 'step(.5, 1. - beardy)') + ');',
      '    c = mix(c, c * .42, beardy * .5 * smoothstep(-.048, -.075, p.y) * smoothstep(-.145, -.118, p.y) * step(p.z, .02) * (1. - mouth) * (.6 + g.b)); rough = .68 - .2 * mouth; shine = .45; under = vec3(.5, .16, .09) * (1. - mouth);',
      PADS ? '    c *= .8;' : '    float hair = p.y - .05 - (p.z < -.03 ? (-.03 - p.z) * .1 : (-.03 - p.z) * .72), wf = fwidth(hair) + 1e-5, on = past(.001, hair, wf) * step(ax, .0865); c = mix(c, COLOUR(12) * (.7 + .8 * g.b), on); rough = mix(rough, .95, on); shine = mix(shine, .15, on); under *= 1. - on;' + (kit === 'flag' ? ' float tie = MARK(8) * within(.034, .054, p.y, fwidth(p.y)); c = mix(c, COLOUR(0), tie); rough = mix(rough, .8, tie); under *= 1. - tie;' : ''),
      HIGH ? '    high = .00015 * fine.g;' : '',
      '  } else if (vPart == 7) { c = COLOUR(10) * (.84 + .3 * g.r); float tights = MARK(7); c = mix(c, COLOUR(11), tights); rough = mix(.62, .74, tights); shine = .5; under = vec3(.5, .16, .09) * (1. - tights);', HIGH ? '    high = .0002 * fine.g;' : '',
      '  } else { c = vec3(.7) * (.8 + .3 * g.g); rough = .95; }',
      HIGH ? '  if (close > .01) n = bumped(n, high * close);' : '',
      '  finish(lit(n, c, rough, 0., coat, under, open, shine));', END].join('\n');
    var HELMET = [LIGHTING, 'void main() {',
      '  vec3 p = vA.xyz, n = normalize(vN), c = COLOUR(8), T = COLOUR(2); float ax = abs(p.x), wx = fwidth(p.x) + 1e-5, rough = .36, metal = .35, coat = 1., open = vE.y;',
      PADS ? '  if (vPart == 0) { float top = step(-.07, p.y + max(p.z, 0.) * .3); c = mix(c, T, (1. - past(.0135, ax, wx)) * top); c = mix(c, T, within(.0185, .0225, ax, wx) * top);'
          + (LEVEL === 'high' ? '' : ' float ear = length(p.yz - vec2(-.028, .012)); c = mix(vec3(.01), c, past(.0125, ear, fwidth(ear) + 1e-5));') + (LOW ? '' : ' c *= .82 + .4 * texture2D(grain, p.xy * 11. + p.z * 7.).a;') + ' }'
        : '  if (vPart == 0) { coat = 0.; metal = 0.; rough = .62; c *= .74 + .26 * smoothstep(-.6, .4, cos(p.x * 118.)); }',
      '  else if (vPart == 1) { c = vec3(.012); rough = .85; coat = 0.; metal = 0.; } else if (vPart == 2) { c = vec3(.018); rough = .5; coat = .25; metal = 0.; } else if (vPart == 3) { c = vec3(.6); rough = .4; coat = .4; metal = 0.; }',
      '  else if (vPart == 5) { c = vec3(.6); rough = .55; coat = .3; metal = 0.; }',
      // The dark visor: a hint of blue and violet where it curves away.
      '  else if (vPart == 6) { c = vec3(.006, .007, .01); rough = .12; metal = 0.; } else { c = COLOUR(9); rough = .34; metal = .35; coat = .8; }',
      '  vec3 total = lit(n, c, rough, metal, coat, vec3(0.), open, 1.);',
      LOW ? '' : '  if (vPart == 6) { vec3 v = normalize(cameraPosition - vW); float k = dot(n, v); total += textureLod(room, reflect(-v, n), 1.).rgb * (.1 + .25 * (1. - k)) * (.5 + .5 * cos(6.283 * (k * 1.6 + vec3(.0, .33, .67)))); }',
      '  finish(total);', END].join('\n');
    // A device that refuses the detailed paint still gets team colours, light from above and the same players.
    var PLAIN = ['varying vec4 vA; varying vec3 vN, vW; varying vec2 vE; flat varying int vPart, vLook; uniform highp sampler2D looks;', 'void main() { int i = vPart == 1 ? 1 : vPart == 2 || vPart == 6 || vPart == 7 ? 10 : vPart == 3 ? 4 : vPart == 4 ? 3 : vPart == 5 ? 6 : vPart == 8 ? 2 : 0; vec3 c = texelFetch(looks, ivec2(i, vLook), 0).rgb; gl_FragColor = vec4(sqrt(c * (.45 + .75 * max(0., normalize(vN).y * .6 + .4)) * vE.y), 1.); }'].join('\n');
    function paint(helmet) {
      var m = new THREE.ShaderMaterial({ uniforms: uniforms(), vertexShader: vertex(helmet), fragmentShader: helmet ? HELMET : BODY, lights: true, fog: true });
      m.name = helmet ? 'qb-helmet' : 'qb-body';
      m.userData.simpler = function () { m.fragmentShader = helmet ? PLAIN.replace('int i = vPart == 1 ? 1 : vPart == 2 || vPart == 6 || vPart == 7 ? 10 : vPart == 3 ? 4 : vPart == 4 ? 3 : vPart == 5 ? 6 : vPart == 8 ? 2 : 0;', 'int i = vPart == 0 ? 8 : 9;') : PLAIN; m.needsUpdate = true; };
      return realism.special(m);
    }
    var skinPaint = paint(false), helmetPaint = paint(true);
    var depth = function (helmet) {
      return new THREE.ShaderMaterial({ uniforms: { bones: shared.bones, looks: shared.looks }, vertexShader: [helmet ? CARRY.replace('attribute vec4 weight; attribute vec4 bone; attribute vec4 place; ', '') : CARRY, 'void main() {', helmet ? PLACE_HELMET : PLACE_BODY, 'gl_Position = projectionMatrix * viewMatrix * worldPosition; if (gone) gl_Position = vec4(2., 2., 2., 1.); }'].join('\n').replace(/attribute vec4 place; /, ''),
        fragmentShader: '#include <packing>\nvoid main() { gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }' });
    };

    // One group of things to draw: a shape, and the rows of the players who wear it now.
    var squad = new THREE.Group(), groups = {};
    squad.name = 'players';
    function group(key, mesh, helmet, casts) {
      var g = new THREE.InstancedBufferGeometry(), d = mesh.data, slots = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
      slots.setUsage(THREE.DynamicDrawUsage);
      d.shared = d.shared || { position: new THREE.BufferAttribute(d.position, 4, true), normal: new THREE.BufferAttribute(d.normal, 4, !helmet), index: new THREE.BufferAttribute(d.index, 1), bone: d.bone && new THREE.BufferAttribute(d.bone, 4), weight: d.weight && new THREE.BufferAttribute(d.weight, 4, true), place: d.place && new THREE.BufferAttribute(d.place, 4, true) };
      // (A helmet's fourth normal number says which part it is, so its normals are not scaled to 0 to 1.)
      g.setAttribute('spot', d.shared.position); g.setAttribute('facing', d.shared.normal); g.setIndex(d.shared.index);
      if (!helmet) { g.setAttribute('bone', d.shared.bone); g.setAttribute('weight', d.shared.weight); if (!casts) g.setAttribute('place', d.shared.place); }
      g.setAttribute('slot', slots); g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
      var o = new THREE.Mesh(g, helmet ? helmetPaint : skinPaint);
      // Players first: the ground and the stands behind them then need not be painted.
      o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; o.renderOrder = -3;
      var made = groups[key] = { mesh: o, slots: slots, count: 0 };
      if (casts) {
        // Only in the shadows: counted while the shadows are drawn, nothing in the picture itself.
        o.castShadow = true; o.customDepthMaterial = depth(helmet);
        o.onBeforeShadow = function () { g.instanceCount = made.count; }; o.onAfterShadow = function () { g.instanceCount = 0; };
      } else o.receiveShadow = HIGH;
      squad.add(o);
      return made;
    }
    var inverses = {};
    LEVELS.forEach(function (level) {
      var book = shapes['players-' + FILES + '-' + level];
      if (!book || !book.meshes) throw new Error('qbPlayerFiles first');
      book.meshes.forEach(function (m) {
        if (m.name === 'helmet') { if (kit !== 'flag') group('helmet' + level, m, true); return; }
        group(m.name + level, m, false);
        inverses[m.name] = m.bind.map(function (b) { return new THREE.Matrix4().fromArray(b).invert(); });
      });
    });
    if (HIGH) [3, 4].forEach(function (level) { shapes['players-' + FILES + '-' + level].meshes.forEach(function (m) { if (m.name !== 'helmet' || kit !== 'flag') group('cast-' + m.name + level, m, m.name === 'helmet', true); }); });
    shapes['players-' + FILES + '-own'].meshes.forEach(function (m) { group(m.name, m, false); });

    // Who is on the field: a "ticket" for every body. "ghost" bodies throw a shadow but are not drawn.
    // Up to how many metres away the finest shape is used, for the body and for the helmet, and from where on the
    // simplest one is (there his triangles would be smaller than the dots of the screen).
    var REACH = [HIGH ? 9.5 : 7, HIGH ? 7.5 : 5, HIGH ? 18 : LOW ? 8 : 13];
    var tickets = [], whole = new THREE.Matrix4(), view = new THREE.Matrix4(), frustum = new THREE.Frustum(), ball = new THREE.Sphere(new THREE.Vector3(), 1.3), eye = new THREE.Vector3(), seen = [], byDistance = function (a, b) { return a.away - b.away; };
    // On the field: part of the scene, and nothing above him is hidden.
    var stage = null;
    function shown(o) { for (; o; o = o.parent) { if (!o.visible) return false; if (o === stage) return true; } return false; }
    var GIRTH = [1, 1, 0, 0.9, 0.7, 0, 0.9, 0.7, 0, 1, 0.45, 1, 0.45];
    function write(row, i, bone, inverse, wide) {
      var w = bone.matrixWorld.elements, v = inverse.elements, o = (row * BONES + i) * 12, k = whole.elements;
      // The bone, made a little wider or slimmer, times the way back from the pose he was sculpted in.
      for (var c = 0; c < 4; c++) { var x = v[c * 4] * wide, y = v[c * 4 + 1], z = v[c * 4 + 2] * wide, q = v[c * 4 + 3]; for (var r = 0; r < 3; r++) k[c * 4 + r] = w[r] * x + w[4 + r] * y + w[8 + r] * z + w[12 + r] * q; }
      for (r = 0; r < 3; r++) for (c = 0; c < 4; c++) bonePicture[o + r * 4 + c] = k[c * 4 + r];
    }
    function enter(key, row, look) { var g = groups[key]; if (!g || g.count >= MOST) return; g.slots.array[g.count * 2] = row; g.slots.array[g.count * 2 + 1] = look; g.count++; }
    // Called before every picture.
    function muster(camera) {
      var key, i, k;
      for (key in groups) groups[key].count = 0;
      eye.setFromMatrixPosition(camera.matrixWorld);
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      // Seen from a long way up (top view) or through a narrow lens, what counts is how large he looks.
      var lens = camera.projectionMatrix.elements[5] / 1.3;
      seen.length = 0;
      for (i = 0; i < tickets.length; i++) {
        var t = tickets[i];
        if (!shown(t.body)) continue;
        ball.center.setFromMatrixPosition(t.bones[0].matrixWorld);
        t.inside = frustum.intersectsSphere(ball); t.away = eye.distanceTo(ball.center) / Math.max(0.3, lens);
        if (!t.inside && !HIGH) continue;
        seen.push(t);
      }
      seen.sort(byDistance);
      for (i = 0; i < seen.length && i < MOST; i++) {
        t = seen[i];
        if (t.own !== undefined) { for (k = 0; k < 2; k++) write(i, t.own + k, t.bones[k], inverses.skill[t.own + k], 1); enter(t.key, i, t.look.row); continue; }
        var wide = t.look.line ? t.look.bulk / 1.18 : t.look.bulk;
        for (k = 0; k < BONES; k++) write(i, k, t.bones[k], t.inverse[k], 1 + (wide - 1) * GIRTH[k]);
        var plain = t.away > REACH[2] - (t.level === 4 ? 1 : 0) ? 4 : 3;
        if (HIGH) { enter('cast-' + t.shape + plain, i, t.look.row); if (kit !== 'flag') enter('cast-helmet' + plain, i, t.look.row); }
        if (!t.inside || t.ghost) continue;
        // Near players finer than far ones; the edge is a little further out for a player who is already fine.
        t.level = !LOW && t.away < REACH[0] + (t.level === 2 ? 1 : 0) ? 2 : plain;
        enter(t.shape + t.level, i, t.look.row);
        if (kit !== 'flag') enter('helmet' + (LOW || t.away > REACH[1] ? plain : 2), i, t.look.row);
      }
      bones.needsUpdate = true;
      for (key in groups) { var g = groups[key]; g.mesh.visible = g.count > 0; if (!g.count) continue; g.slots.needsUpdate = true; if (!g.mesh.castShadow) g.mesh.geometry.instanceCount = g.count; }
    }
    function join(scene) {
      var before = scene.onBeforeRender;
      stage = scene;
      scene.add(squad);
      scene.onBeforeRender = function (r, s, camera) { before.apply(this, arguments); shared.room.value = realism.room || null; muster(camera); };
    }
    if (options && options.scene) join(options.scene);

    function ticket(look, body, list) {
      var shape = look.line ? 'line' : 'skill', t = { body: body, bones: list, look: look, shape: shape, inverse: inverses[shape], ghost: false, level: 0 };
      tickets.push(t); body.userData.ticket = t;
      return t;
    }
    // Not drawn, but still throwing a shadow (the quarterback in his own view).
    function ghost(holder, on) { holder.traverse(function (o) { if (o.userData.ticket) o.userData.ticket.ghost = on; }); }

    // ---------------------------------------------------------------- Players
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
    // Where the head sits on a trunk that leans from hip to chest.
    var headOn = function (hip, chest) { var y = chest[1] - hip[1], z = chest[2] - hip[2], l = Math.hypot(y, z); return [chest[0], chest[1] + 0.1 * y / l + 0.13, chest[2] + 0.1 * z / l - 0.045 + 0.03 * z / l]; };
    // Legs and arms that turn on their joints. "low" players (linemen) are built lower, in their stance.
    function running(look, low) {
      var body = new THREE.Group(), b = look.bulk, legs = [], arms = [];
      var hip = low ? [0, 0.78, 0.08] : [0, 0.95, 0], chest = low ? [0, 1.2, -0.19] : [0, 1.44, -0.11], head = headOn(hip, chest);
      var bones = trunkBones(body, hip, chest, head), limbs = [];
      [-1, 1].forEach(function (side) {
        var leg = new THREE.Bone(), knee = new THREE.Bone(), foot = new THREE.Bone();
        leg.position.set(side * HIPS * b, hip[1] - 0.005, hip[2]); knee.position.y = -THIGH; foot.position.y = -SHIN;
        knee.add(foot); leg.add(knee); body.add(leg);
        bones.push(leg, knee, foot); legs.push({ leg: leg, knee: knee, foot: foot, side: side });
      });
      [-1, 1].forEach(function (side) {
        var arm = new THREE.Bone(), elbow = new THREE.Bone();
        arm.position.set(side * SHOULDERS * b, chest[1] - 0.005, chest[2]); elbow.position.y = -UPPER; elbow.rotation.x = 1.25;
        arm.add(elbow); body.add(arm);
        limbs.push(arm, elbow); arms.push({ arm: arm, elbow: elbow, side: side });
      });
      bones = bones.concat(limbs);
      body.scale.setScalar(look.tall || 1);
      ticket(look, body, bones);
      body.rotation.order = 'YXZ';
      // Where each bone starts from, for "ready" and "hold".
      body.userData.base = bones.map(function (bone) { return { position: bone.position.clone(), quaternion: bone.quaternion.clone() }; });
      body.userData.bones = bones;
      return { look: look, body: body, legs: legs, arms: arms, trunk: bones[CHEST], hips: bones[PELVIS], neck: bones[HEAD], chest: chest, head: head };
    }
    // A body holding a stance: { feet, knees, hip, chest, elbows, hands }, pairs are [left, right]. Knees and
    // elbows say which way the joint points; how far follows from the length of the limb.
    function standing(look, pose) {
      var body = new THREE.Group(), b = look.bulk, bones = trunkBones(body, pose.hip, pose.chest, pose.head || headOn(pose.hip, pose.chest)), limbs = [];
      var V = function (p) { return new THREE.Vector3(p[0], p[1], p[2]); };
      var bone = function (a, to) {
        var o = new THREE.Bone(), y = a.clone().sub(to).normalize(), x = new THREE.Vector3(1, 0, 0).addScaledVector(y, -y.x).normalize();
        o.position.copy(a); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))); body.add(o);
        return o;
      };
      var limb = function (from, joint, to, first, second) {
        var d = to.clone().sub(from), L = Math.min(first + second - 0.004, d.length()); d.normalize();
        var along = (first * first - second * second + L * L) / (2 * L), out = Math.sqrt(Math.max(0, first * first - along * along)), hint = joint.clone().sub(from); hint.addScaledVector(d, -hint.dot(d)).normalize();
        var mid = from.clone().addScaledVector(d, along).addScaledVector(hint, out), end = from.clone().addScaledVector(d, L);
        return [bone(from, mid), bone(mid, end), end];
      };
      [0, 1].forEach(function (i) {
        var side = i ? 1 : -1, foot = pose.feet[i], leg = limb(new THREE.Vector3(side * HIPS * b, pose.hip[1] - 0.005, pose.hip[2]), V(pose.knees[i]), new THREE.Vector3(foot[0], foot[1] + 0.02, foot[2]), THIGH, SHIN), flat = bone(leg[2], leg[2].clone().sub(UP));
        // Toes turned out a little; a foot that is back stands on its toes.
        flat.rotation.set(foot[1] > 0.09 ? -(foot[1] - 0.07) * 5.5 : 0, -side * 0.12, 0, 'YXZ');
        bones.push(leg[0], leg[1], flat);
        var arm = limb(new THREE.Vector3(side * SHOULDERS * b, pose.chest[1] - 0.005, pose.chest[2]), V(pose.elbows[i]), V(pose.hands[i]), UPPER, FORE);
        limbs.push(arm[0], arm[1]);
      });
      bones = bones.concat(limbs);
      body.scale.setScalar(look.tall || 1);
      ticket(look, body, bones);
      body.userData.stance = holding(bones);
      return body;
    }
    // Football stances for a player of about 1.88 m, in metres. The body faces -z (negative z is forward).
    // Pairs are [left, right]; each point is [x, y, z].
    var pair = function (p) { return [[-p[0], p[1], p[2]], p]; };
    var STANCES = {
      // Defensive line and tight end: three-point stance, right hand on the ground.
      threePoint: { feet: [[-0.24, 0.07, 0.06], [0.25, 0.12, 0.42]], knees: [[-0.27, 0.46, -0.24], [0.27, 0.36, 0.0]],
        hip: [0, 0.79, 0.2], chest: [0, 0.83, -0.3],
        elbows: [[-0.44, 0.62, -0.2], [0.3, 0.45, -0.3]], hands: [[-0.26, 0.5, -0.16], [0.15, 0.15, -0.5]] },
      // Offensive line in shotgun pass protection: low two-point stance.
      protect: { feet: [[-0.32, 0.07, 0.0], [0.33, 0.07, 0.16]], knees: pair([0.38, 0.45, -0.22]),
        hip: [0, 0.75, 0.16], chest: [0, 1.17, -0.11],
        elbows: pair([0.44, 0.88, -0.1]), hands: pair([0.23, 0.86, -0.44]) },
      // Linebackers: knees bent, chest forward, hands ready.
      linebacker: { feet: pair([0.27, 0.07, 0.02]), knees: pair([0.32, 0.5, -0.2]),
        hip: [0, 0.85, 0.12], chest: [0, 1.3, -0.1],
        elbows: pair([0.46, 1.03, 0.02]), hands: pair([0.27, 0.95, -0.36]) },
      // Receivers: one foot in front, weight on it, arms loose.
      ready: { feet: [[-0.13, 0.07, -0.24], [0.14, 0.13, 0.34]], knees: [[-0.14, 0.52, -0.34], [0.16, 0.5, 0.0]],
        hip: [0, 0.89, 0.06], chest: [0, 1.36, -0.12],
        elbows: [[-0.4, 1.1, 0.04], [0.4, 1.12, 0.02]], hands: [[-0.25, 0.97, -0.24], [0.27, 1.0, -0.3]] },
      // Corners and safeties: square to the line, hips down, on the balls of the feet, arms hanging loose.
      cover: { feet: [[-0.2, 0.09, -0.05], [0.2, 0.09, 0.08]], knees: pair([0.23, 0.5, -0.24]),
        hip: [0, 0.86, 0.12], chest: [0, 1.3, -0.12],
        elbows: pair([0.42, 1.02, 0.0]), hands: pair([0.24, 0.84, -0.3]) },
      // The back beside the passer: hands on his thighs.
      back: { feet: pair([0.24, 0.07, 0.03]), knees: pair([0.28, 0.5, -0.24]),
        hip: [0, 0.83, 0.14], chest: [0, 1.24, -0.14],
        elbows: pair([0.46, 0.92, 0.0]), hands: pair([0.22, 0.64, -0.24]) },
      // The passer waiting for the snap: upright, hands in front of his belt.
      passer: { feet: [[-0.17, 0.07, -0.08], [0.18, 0.07, 0.1]], knees: pair([0.18, 0.52, -0.2]),
        hip: [0, 0.93, 0.02], chest: [0, 1.425, -0.06],
        elbows: pair([0.36, 1.14, 0.02]), hands: pair([0.1, 1.12, -0.36]) },
    };
    for (var name in STANCES) STANCES[name].head = headOn(STANCES[name].hip, STANCES[name].chest);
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
      // (Only his joints are wanted, not another body on the field.)
      if (!held[key]) { held[key] = standing(look, STANCES[name]).userData.stance; tickets.pop(); }
      return held[key];
    }

    // ---------------------------------------------------------------- Moving
    // The page says where everybody is; these work out how a body gets there. "step" follows a player from one
    // moment to the next (how fast he goes, which way, how hard he speeds up or cuts, how far through his
    // stride he is), "move" turns that into a pose. Feet are placed on the ground and the joints follow, so a
    // foot that carries him stays where it landed.
    // ready: before posing. Every joint back to where it starts.
    function ready(r) {
      var base = r.body.userData.base, bones = r.body.userData.bones;
      for (var i = 0; i < bones.length; i++) { bones[i].position.copy(base[i].position); if (CHILD.indexOf(i) < 0 || i === 5 || i === 8) bones[i].quaternion.copy(base[i].quaternion); else bones[i].rotation.set(0, 0, 0); }
      r.down = null; r.flat = 0; r.air = 0;
    }
    // One leg through a sprinter's stride, from the landing: [part of the stride, forward, height of the ankle,
    // how far the toes point down].
    var STRIDE = [[0, 0.33, 0.1, -0.1], [0.1, 0.1, 0.088, 0.02], [0.2, -0.2, 0.125, 0.42], [0.28, -0.46, 0.27, 1.05], [0.4, -0.54, 0.56, 1.62], [0.52, -0.24, 0.68, 1.75], [0.65, 0.18, 0.6, 1.15], [0.78, 0.47, 0.5, 0.55], [0.9, 0.54, 0.28, 0.06]];
    var SAMPLES = 180, table = new Float32Array((SAMPLES + 1) * 3), LIFT = 0.28;
    (function () {
      var n = STRIDE.length, at = function (k) { var w = Math.floor(k / n), s = STRIDE[((k % n) + n) % n]; return [s[0] + w, s[1], s[2], s[3]]; };
      for (var j = 0; j <= SAMPLES; j++) {
        var p = (j / SAMPLES) % 1, i = n - 1;
        while (i > 0 && STRIDE[i][0] > p) i--;
        var a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), t = (p - b[0]) / (c[0] - b[0]), t2 = t * t, t3 = t2 * t;
        for (var k = 1; k < 4; k++) { var m1 = (c[k] - a[k]) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (d[k] - b[k]) / (d[0] - b[0]) * (c[0] - b[0]); table[j * 3 + k - 1] = (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m2; }
      }
    })();
    var sample = function (p, k) { var x = p * SAMPLES, i = Math.min(SAMPLES - 1, Math.floor(x)); return table[i * 3 + k] + (table[i * 3 + 3 + k] - table[i * 3 + k]) * (x - i); };
    // How long a stride (two steps) is at this speed (m/s), and how much of it a foot spends on the ground.
    // Going backwards or sideways the steps are short and quick.
    function strideOf(speed, back, side) { return (0.85 + 0.42 * speed) * (1 - 0.3 * back - 0.38 * side); }
    function contactOf(speed, back, side) { return Math.min(0.83, 0.46 + 0.045 * speed) * smooth(speed / 0.9) * (1 - 0.36 * back - 0.3 * side); }
    var wrap = function (a) { return Math.atan2(Math.sin(a), Math.cos(a)); };
    // The state of a player who has not moved yet. "yaw" is the way he faces (0 is -z, to the left is positive).
    function still(yaw, number) { return { yaw: yaw, turn: 0, vx: 0, vz: 0, ax: 0, az: 0, phase: ((number || 0) * 0.37) % 1, engaged: 0, near: 0.9 }; }
    // vx, vz: how fast he goes (m/s, in the scene). yaw: the way he wants to face. near: metres to the man he
    // blocks or is blocked by, or 0. dt: seconds since the last step.
    function step(s, vx, vz, yaw, near, dt) {
      if (!(dt > 0)) return s;
      var k = 1 - Math.exp(-dt / 0.05), x = s.vx + (vx - s.vx) * k, z = s.vz + (vz - s.vz) * k, q = 1 - Math.exp(-dt / 0.09);
      s.ax += ((x - s.vx) / dt - s.ax) * q; s.az += ((z - s.vz) / dt - s.az) * q; s.vx = x; s.vz = z;
      // Hips and shoulders come round quickly, but not at once.
      for (var left = dt; left > 1e-6; left -= 0.02) { var h = Math.min(left, 0.02), W = 13; s.turn += (W * W * wrap(yaw - s.yaw) - 2 * W * s.turn) * h; s.turn = Math.max(-10, Math.min(10, s.turn)); s.yaw += s.turn * h; }
      s.engaged += ((near ? 1 : 0) - s.engaged) * (1 - Math.exp(-dt / 0.09));
      if (near) s.near += (near - s.near) * (1 - Math.exp(-dt / 0.06));
      var speed = Math.hypot(x, z), c = Math.cos(s.yaw), n = Math.sin(s.yaw), fwd = -x * n - z * c, right = x * c - z * n, l = Math.max(speed, 0.01), back = Math.max(0, -fwd / l), side = Math.abs(right) / l;
      s.phase += dt * Math.max(speed / strideOf(speed, back, side), 1.9 * s.engaged);
      return s;
    }
    var lean = new THREE.Quaternion(), tip3 = new THREE.Vector3(), tip = new THREE.Euler(0, 0, 0, 'YXZ'), spot3 = new THREE.Vector3(), undo = new THREE.Quaternion(), basisA = new THREE.Matrix4(), basisB = new THREE.Matrix4(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), CLOSE = THIGH + SHIN - 0.006;
    // Puts one hand at a point (in the body's space), with the elbow toward "hint". w: how much of the way it goes
    // there from where it is. (The hand travels, not the angles: those can turn either way round, and would flip.)
    var now1 = new THREE.Vector3(), now2 = new THREE.Vector3();
    function handTo(a, x, y, z, hx, hy, hz, w) {
      if (w <= 0) return;
      if (w < 1) {
        now1.set(0, -UPPER, 0).applyQuaternion(a.arm.quaternion);
        now2.set(0, -FORE, 0).applyQuaternion(a.elbow.quaternion); now2.y -= UPPER; now2.applyQuaternion(a.arm.quaternion).add(a.arm.position);
        x = now2.x + (x - now2.x) * w; y = now2.y + (y - now2.y) * w; z = now2.z + (z - now2.z) * w;
        // (In front of the shoulder, not through it.)
        z -= Math.max(0, 0.36 - Math.hypot(x - a.arm.position.x, y - a.arm.position.y, z - a.arm.position.z));
        var hl = Math.hypot(hx, hy, hz) || 1, part = w * w; now1.divideScalar(UPPER);
        hx = now1.x + (hx / hl - now1.x) * part; hy = now1.y + (hy / hl - now1.y) * part; hz = now1.z + (hz / hl - now1.z) * part;
      }
      var d = v1.set(x, y, z).sub(a.arm.position), L = Math.min(UPPER + FORE - 0.006, Math.max(0.16, d.length())); d.normalize();
      var cos = (L * L - UPPER * UPPER - FORE * FORE) / (2 * UPPER * FORE), e = Math.acos(Math.max(-1, Math.min(1, cos)));
      var u = v2.set(0, -(UPPER + FORE * Math.cos(e)), -FORE * Math.sin(e)).normalize(), b = v3.set(0, -1, 0).addScaledVector(u, u.y).normalize();
      var h = v4.set(hx, hy, hz).addScaledVector(d, -(hx * d.x + hy * d.y + hz * d.z)).normalize();
      basisA.makeBasis(u, b, new THREE.Vector3().crossVectors(u, b)).transpose(); basisB.makeBasis(d, h, new THREE.Vector3().crossVectors(d, h)).multiply(basisA);
      undo.setFromRotationMatrix(basisB);
      a.arm.quaternion.copy(undo); a.elbow.rotation.set(e, 0, 0);
    }
    // Puts one ankle at spot3 (in the body's space, measured from the hip), knee in front.
    function legTo(L) {
      var far = spot3.length(); if (far > CLOSE) spot3.multiplyScalar(CLOSE / far), far = CLOSE;
      if (far < 0.2) far = 0.2;
      var bend = -Math.acos(Math.max(-1, Math.min(1, (far * far - THIGH * THIGH - SHIN * SHIN) / (2 * THIGH * SHIN)))), A = THIGH + SHIN * Math.cos(bend), B = -SHIN * Math.sin(bend), z = Math.asin(Math.max(-0.95, Math.min(0.95, spot3.x / A)));
      // (Kept within half a turn: other poses start from this angle, and would swing the leg a full circle otherwise.)
      L.leg.rotation.set(wrap(Math.atan2(spot3.z, spot3.y) - Math.atan2(B, -A * Math.cos(z))), 0, z);
      L.knee.rotation.set(bend, 0, 0);
    }
    // ---- On the ground. Poses that leave the run (a dive, a fall, a tackle, a hard stop) are drawn first and set on
    // the grass afterwards, with these.
    // How thick he is around a joint: [bone, metres]. Hips, chest, head, knees, ankles.
    var THICK = [[0, 0.135], [1, 0.16], [2, 0.135], [4, 0.065], [7, 0.065], [5, 0.085], [8, 0.085]];
    // rest: moves him up or down until the lowest part of him is "lift" metres above the grass, by a part w of the
    // way. over: his hips and chest lie on something this high.
    function rest(r, lift, w, over) {
      if (w <= 0) return;
      r.body.updateWorldMatrix(true, true);
      var low = 9, bones = r.body.userData.bones;
      THICK.forEach(function (p) { low = Math.min(low, bones[p[0]].matrixWorld.elements[13] - p[1] - (p[0] < 2 ? over || 0 : 0)); });
      r.body.position.y += (lift - low) * w;
    }
    // clear: feet and hands that would be in the grass are put on it.
    function clear(r, flat) {
      var k = r.body.scale.y, i;
      r.body.updateWorldMatrix(true, true);
      for (i = 0; i < 2; i++) {
        var L = r.legs[i], least = 0.09 - 0.025 * (flat || 0);
        spot3.setFromMatrixPosition(L.foot.matrixWorld);
        if (spot3.y < least) { spot3.y = least; r.body.worldToLocal(spot3).sub(L.leg.position); legTo(L); }
      }
      for (i = 0; i < 2; i++) {
        var a = r.arms[i];
        spot3.set(0, -FORE, 0).applyMatrix4(a.elbow.matrixWorld);
        if (spot3.y >= 0.045) continue;
        // The elbow stays on the side it is on, and off the grass too.
        var deep = 0.045 - spot3.y;
        tip3.setFromMatrixPosition(a.elbow.matrixWorld); tip3.y += 2 * deep;
        r.body.worldToLocal(tip3).sub(a.arm.position);
        spot3.y = 0.045; r.body.worldToLocal(spot3);
        handTo(a, spot3.x, spot3.y, spot3.z, tip3.x, tip3.y, tip3.z, 1);
      }
    }
    // armTo: an arm part of the way (w) to these angles.
    function armTo(a, x, z, bend, w) {
      if (w <= 0) return;
      undo.setFromEuler(tip.set(x, 0, z));
      tip3.set(0, -UPPER, 0).applyQuaternion(undo); spot3.set(0, -UPPER - FORE * Math.cos(bend), -FORE * Math.sin(bend)).applyQuaternion(undo).add(a.arm.position);
      handTo(a, spot3.x, spot3.y, spot3.z, tip3.x, tip3.y, tip3.z, w);
    }
    // ---- A tackle: the tackler lowers his shoulder into the other one's hips, wraps his arms around him, and the
    // two go down together, on the same fall. since: seconds since they met.
    var FALLING = 0.5, part = function (x, from, to) { return smooth((x - from) / (to - from)); }, drop = function (u) { return u * u * (2.2 - 1.2 * u); };
    function bend(joint, axis, to, w) { joint.rotation[axis] += (to - joint.rotation[axis]) * w; }
    // Legs toward [hip forward, hip out, knee], for the left and the right one.
    function legsTo(r, left, right, w) { for (var i = 0; i < 2; i++) { var l = r.legs[i], g = l.side < 0 ? left : right; bend(l.leg, 'x', g[0], w); bend(l.leg, 'z', l.side * g[1], w); bend(l.knee, 'x', -g[2], w); } }
    // goDown: he is taken down, on his front ("forward") or on his back. ball: his right arm holds the ball.
    function goDown(r, since, forward, ball) {
      if (since < 0) return;
      var u = Math.min(1, since / FALLING), down = drop(u), buckle = Math.sin(Math.PI * u), hit = part(since, 0, 0.18), body = r.body;
      bend(body, 'x', forward ? -1.5 : 1.42, down); bend(body, 'z', 0, hit);
      // His knees give way first. On his front his legs lie behind him; on his back the knees are up.
      if (forward) legsTo(r, [0.02 + 0.45 * buckle, 0.1, 0.2 + 0.75 * buckle], [-0.04 + 0.3 * buckle, 0.16, 0.65 + 0.4 * buckle], hit);
      else legsTo(r, [0.42 + 0.3 * buckle, 0.14, 0.75 + 0.4 * buckle], [0.72 + 0.2 * buckle, 0.18, 1.25], hit);
      // A free arm breaks the fall.
      for (var i = 0; i < (ball ? 1 : 2); i++) { var a = r.arms[i]; if (forward) armTo(a, 1.5 + 0.6 * down, a.side * 0.62, 0.95, hit); else armTo(a, -0.15 * down, a.side * 0.85, 0.45, hit); }
      if (forward) body.rotateY(-0.3 * down);
      r.flat = forward ? down : 0;
      // Hit in the air, he comes down first.
      rest(r, Math.max(0, r.air), part(since, 0, 0.12));
      clear(r, down);
    }
    // wrapUp: the tackler. into: the way he comes in, fall: the way the other one goes down (yaws). him: that other
    // one, who has to be posed first. lead: how long before they meet he gets ready for it.
    var tackle1 = new THREE.Vector3(), tackle2 = new THREE.Vector3(), tackle3 = new THREE.Vector3();
    function wrapUp(r, him, since, into, fall, forward, lead) {
      if (since < -lead) return;
      var ready = part(since, -lead, 0.28 - lead), u = clamp01(since / FALLING), down = drop(u), body = r.body, ix = -Math.sin(into), iz = -Math.cos(into), same = -Math.sin(fall) * ix - Math.cos(fall) * iz, i;
      // Run into from the front by a man who keeps going forward, he has him by the legs, and off to one side.
      var low = same < 0.1, side = Math.sin(fall - into) >= 0 ? 1 : -1, over = low ? 0 : 0.17 * clamp01((same - 0.1) / 0.5) * down;
      body.rotation.y += wrap(into + (low ? side * 0.6 * down : 0) - body.rotation.y) * ready;
      bend(body, 'x', -0.5 - (over ? 0.82 : 0.98) * down - (low ? 0.2 * (1 - down) : 0), ready); bend(body, 'z', 0, ready);
      // Two more driving steps, then the legs trail.
      legsTo(r, [0.02 + 0.25 * (1 - down), 0.12, 0.25 + 0.3 * (1 - down)], [-0.05 - 0.1 * (1 - down), 0.16, 0.5], part(since, -0.06, 0.2));
      for (i = 0; i < 2; i++) { bend(r.arms[i].arm, 'x', 1.25, ready); bend(r.arms[i].arm, 'z', r.arms[i].side * 0.4, ready); bend(r.arms[i].elbow, 'x', 0.75, ready); }
      r.flat = down;
      rest(r, 0, part(since, -0.2, 0.05), over);
      // His shoulder goes to the other one's hips (or knees), wherever those are by now.
      var bones = him.body.userData.bones, hold = tackle1, chest = tackle2, close = part(since, 0.12 - lead, 0.38 - lead);
      him.body.updateWorldMatrix(true, true); body.updateWorldMatrix(true, true);
      hold.setFromMatrixPosition(bones[4].matrixWorld).add(tackle3.setFromMatrixPosition(bones[7].matrixWorld)).multiplyScalar(0.5);
      if (!low) hold.lerp(tackle3.setFromMatrixPosition(bones[0].matrixWorld), 0.85);
      chest.setFromMatrixPosition(r.trunk.matrixWorld);
      var away = 0.3 - 0.06 * down, beside = side * (low ? 0.1 : 0.12 + 0.1 * (1 - Math.max(0, same)) * down);
      body.position.x += (hold.x - ix * away - iz * beside - chest.x) * close;
      body.position.z += (hold.z - iz * away + ix * beside - chest.z) * close;
      body.updateWorldMatrix(true, false);
      for (i = 0; i < 2; i++) {
        var a = r.arms[i], at = tackle3.set(hold.x - iz * a.side * 0.17 + ix * 0.07, Math.max(0.06, hold.y + 0.02), hold.z + ix * a.side * 0.17 + iz * 0.07);
        body.worldToLocal(at);
        handTo(a, at.x, at.y, at.z, a.side, -0.5, 0.2, part(since, 0.2 - lead, 0.4 - lead));
      }
      clear(r, down);
    }
    // s: his state (see step). gaze: where his eyes go, as a yaw in the scene, or nothing. rusher: a defensive lineman.
    // bow: how much further he bends over, if at all.
    function move(r, s, gaze, rusher, bow) {
      var body = r.body, scale = body.scale.y, speed = Math.hypot(s.vx, s.vz), c = Math.cos(s.yaw), n = Math.sin(s.yaw), i;
      var fwd = -s.vx * n - s.vz * c, right = s.vx * c - s.vz * n, l = Math.max(speed, 0.01), ahead = fwd / l, across = right / l, back = Math.max(0, -ahead), side = Math.abs(across), eng = s.engaged;
      var amp = smooth(speed / 8.6) * 0.35 + clamp01(speed / 8.2) * 0.65, going = smooth(speed / 1.4), sway = Math.cos(TAU * (s.phase - 0.85));
      // How hard he speeds up or cuts: he leans into it, as anybody has to who does not want to fall over.
      // (Going backwards he keeps his weight over his toes.)
      var af = -s.ax * n - s.az * c, as = s.ax * c - s.az * n, free = 1 - eng, hard = Math.hypot(af, as);
      // (Forward and sideways share one limit, so that the lean swings round in a sharp turn and does not flip over.)
      if (hard > 7.5) { af *= 7.5 / hard; as *= 7.5 / hard; }
      var pitch = Math.max(-0.26, Math.min(0.42, Math.atan(af / 9.8) * 0.62)) * free * (af < 0 ? 1 - 0.88 * smooth((2.4 - fwd) / 3.1) : 1) + 0.075 * amp * (1 - 1.6 * back) * free + eng * (rusher ? 0.2 : 0.02), roll = Math.max(-0.4, Math.min(0.4, Math.atan(as / 9.8) * 0.8)) * free;
      // How low the hips are, and how far the trunk is bent over them.
      var cut = Math.min(1, hard / 9), low = 0.012 + 0.03 * amp + 0.075 * (back + 0.8 * side) * going * free + 0.055 * cut * free + (1 - going) * 0.05 * free + eng * (rusher ? 0.12 : 0.13) + (rusher ? 0.07 * free : 0), hip = r.hips.position.y;
      var stoop = 0.05 + 0.1 * amp + 0.3 * back * going * free + 0.2 * side * going * free + 0.12 * (1 - going) * free + eng * (rusher ? 0.42 : 0.2) + (rusher ? 0.24 * free : 0) + (bow || 0);
      body.rotation.set(-pitch, s.yaw, -roll);
      body.position.set(0, (0.955 - low + 0.02 * amp * Math.cos(2 * TAU * (s.phase - 0.36))) * scale - hip * scale, 0);
      // Trunk, shoulders and head turn about the hips. (Linemen are built bent over: they start from there.)
      var bent = Math.atan2(r.chest[2] - hipZ(r), r.chest[1] - hip), twist = 0.2 * sway * (0.2 + 0.8 * amp) * (1 - back) * free;
      tip.set(-(stoop + bent), twist, -0.045 * sway * amp); lean.setFromEuler(tip);
      var P = r.hips.position;
      [r.trunk, r.neck, r.arms[0].arm, r.arms[1].arm].forEach(function (b) { spot3.copy(b.position).sub(P).applyQuaternion(lean); b.position.copy(P).add(spot3); });
      r.trunk.quaternion.premultiply(lean);
      r.hips.quaternion.setFromEuler(tip.set(-stoop * 0.55, -twist * 0.65, 0.05 * sway * amp));
      // Eyes level, on whatever he watches.
      var turn = 0;
      if (gaze !== undefined && gaze !== null) { turn = wrap(gaze - s.yaw); var beyond = Math.abs(turn); turn = Math.max(-1.2, Math.min(1.2, turn)) * (1 - smooth((beyond - 2.2) / 0.7)); }
      r.neck.quaternion.setFromEuler(tip.set(pitch * 0.9 - stoop * 0.25, turn, roll * 0.8));
      // Legs.
      var reach = strideOf(speed, back, side), contact = contactOf(speed, back, side) * (1 - 0.5 * eng), down = Math.max(0.16, Math.min(0.62, contact / reach)), lift = Math.max(amp * (1 - 0.45 * back - 0.4 * side), 0.16 * going, 0.2 * eng), wide = 0.095 * (1 - 0.35 * amp) + 0.05 * (1 - going) * free + 0.05 * (back + 1.4 * side) * going * free + 0.1 * eng;
      r.down = r.down || [0, 0];
      undo.setFromEuler(tip.set(-pitch, 0, -roll)).invert();
      for (i = 0; i < 2; i++) {
        var L = r.legs[i], g = L.side, p = (((s.phase + (g > 0 ? 0.5 : 0)) % 1) + 1) % 1, forward, h, dn;
        if (p < down) { var u = p / down; forward = contact * (0.42 - u); h = sample(u * LIFT, 1); dn = sample(u * LIFT, 2); }
        else { u = LIFT + (1 - LIFT) * (p - down) / (1 - down); forward = (sample(u, 0) + 0.46) / 0.79 * contact - 0.58 * contact; h = sample(u, 1); dn = sample(u, 2); }
        h = 0.092 + (h - 0.092) * lift; dn *= Math.min(1, lift * 1.25);
        // Backwards he lands on the ball of the foot and hardly shows his soles.
        dn = dn * (1 - back) + back * going * 0.3;
        // Sideways the feet stay apart instead of crossing.
        spot3.set(g * (wide + 0.1 * r.look.bulk - 0.1) + g * 0.02 + across * forward, h, -ahead * forward + 0.03 + (eng ? eng * g * 0.09 : 0) + (1 - going) * free * g * 0.07);
        spot3.multiplyScalar(1).sub(body.position).applyQuaternion(undo).divideScalar(scale).sub(L.leg.position);
        legTo(L);
        r.down[i] = dn;
      }
      // Arms: each goes with the other leg, elbows bent, hands from the hip pocket to the chin.
      var pump = Math.min(1, 0.12 + speed / 6.8) * (1 - 0.55 * back - 0.5 * side) * (going * 0.9 + 0.1), calm = 1 - going;
      for (i = 0; i < 2; i++) {
        var a = r.arms[i], o = a.side, w = o * sway * pump;
        a.arm.rotation.set(0.12 + stoop * 0.6 + (w > 0 ? 0.95 : 0.88) * w + 0.12 * calm, 0, o * (0.12 + 0.14 * Math.max(0, -w) - 0.2 * Math.max(0, w) + 0.1 * (back + side) * going + 0.05 * calm));
        a.elbow.rotation.set(1.5 + 0.38 * w - 0.35 * calm - 0.1 * (back + side), 0, 0);
        if (eng > 0.01) {
          // Hands inside on his chest, never through him.
          var beat = Math.sin(TAU * s.phase + (o > 0 ? 1.4 : 0)) * 0.018, z2 = -Math.max(0.2, Math.min(0.66, s.near - 0.27)) / scale;
          handTo(a, o * (rusher ? 0.17 : 0.125), P.y + (rusher ? 0.43 : 0.36) + beat, z2 + beat, o * 0.8, -1, 0.25, eng);
        }
      }
    }
    var TAU = Math.PI * 2;
    function hipZ(r) { return r.hips.position.z; }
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
        var l = r.legs[i], flat = -(l.leg.rotation.x + l.knee.rotation.x + r.body.rotation.x), point = r.down ? r.down[i] : 0;
        l.foot.rotation.x = Math.max(-1.1, Math.min(0.55, flat - point));
        // Lying down, the toes point away from him.
        if (r.flat) l.foot.rotation.x += (-0.75 - l.foot.rotation.x) * r.flat;
      }
      var stance = r.stance && r.stance.userData.stance;
      if (!stance || time >= 0.32) return;
      var w = 1 - smooth(time / 0.32), off = r.home - r.body.rotation.y;
      hold(r, stance, w);
      r.body.rotation.x *= 1 - w;
      r.body.rotation.y += Math.atan2(Math.sin(off), Math.cos(off)) * w;
    }

    // ---------------------------------------------------------------- Shadows on the grass
    // High has real ones, and only a dark spot under the feet here. Otherwise drawn shadows: the long one from
    // the main lights, and fainter ones from the other corners of the stadium, as in a night game.
    var spot = null, drawn = null, shadows = [], round = new THREE.PlaneGeometry(1.3, 1.3), broad = new THREE.PlaneGeometry(3.6, 3.6);
    function shadeMap(size, blobs) {
      var canvas = document.createElement('canvas'), c;
      canvas.width = canvas.height = size; c = canvas.getContext('2d');
      blobs.forEach(function (b) {
        c.save(); c.translate(b[0] * size, b[1] * size); c.rotate(b[5] || 0); c.scale(b[2] * size, b[3] * size);
        var fade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        fade.addColorStop(0, 'rgba(0,0,0,' + b[4] + ')'); fade.addColorStop(0.45, 'rgba(0,0,0,' + b[4] * 0.72 + ')'); fade.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = fade; c.fillRect(-1, -1, 2, 2); c.restore();
      });
      return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    }
    function fall(mesh, cast) {
      if (!spot) {
        spot = shadeMap(64, [[0.5, 0.5, 0.5, 0.5, 0.36]]);
        // Seen from above, with downfield at the top. A light at (x, z) throws the shadow the other way.
        var arm = function (x, z, long, dark) {
          var l = Math.hypot(x, z), dx = -x / l, dz = -z / l, turn = Math.atan2(dz, dx) + Math.PI / 2, at = function (d) { return [0.5 + dx * d, 0.5 + dz * d]; };
          return [[0.1, 0.075, 0.11, 0.62], [0.24, 0.1, 0.13, 0.8], [0.36, 0.055, 0.07, 0.7]].map(function (b) { var p = at(b[0] * long); return [p[0], p[1], b[1], b[2] * long, b[3] * dark, turn]; });
        };
        drawn = shadeMap(192, [[0.5, 0.5, 0.13, 0.12, 0.5]].concat(arm(27, 21, 1, 0.62), arm(-46, -52, 1.15, 0.3), arm(46, -56, 1.15, 0.3)));
      }
      mesh.material = cast ? spot : drawn; mesh.geometry = cast ? round : broad;
      mesh.rotation.set(-Math.PI / 2, 0, 0);
      mesh.position.set(0, 0.022, 0);
    }
    function shadow() { var mesh = new THREE.Mesh(round, undefined); fall(mesh, realism.high); shadows.push(mesh); return mesh; }
    function lighten() { shadows.forEach(function (mesh) { fall(mesh, false); }); for (var key in groups) if (groups[key].mesh.castShadow) groups[key].mesh.castShadow = false; }

    // One arm by itself, for the quarterback's view: { upper, lower } are placed by the page.
    function arm(look, side, holder) {
      var i = side < 0 ? 0 : 1, upper = new THREE.Bone(), lower = new THREE.Bone(), body = new THREE.Group();
      holder.add(upper, lower, body);
      var t = ticket(look, body, [upper, lower]);
      t.own = ARM[i]; t.key = i ? 'ownR' : 'ownL';
      return { upper: upper, lower: lower };
    }
    return { look: look, running: running, arm: arm, standing: standing, stances: STANCES, stanceOf: stanceOf, ready: ready, still: still, step: step, move: move, handTo: handTo, armTo: armTo, rest: rest, clear: clear, goDown: goDown, wrapUp: wrapUp, hold: hold, settle: settle, shadow: shadow, ghost: ghost, lighten: lighten, join: join, level: LEVEL, squad: squad, reach: REACH };
  };
})();
