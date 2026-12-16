// Light, surfaces, grass and shadows for the 3D Read & Throw view (three.js r170).
//
// Two levels. "High", for computers: real shadows, helmets that mirror the stadium, woven cloth.
// "Light", for phones and slower machines: the same sun, sky and grass, with simpler surfaces and a soft
// round shadow under each player. "Auto" picks one, and moves a computer that cannot keep up to Light.
// The choice is saved in this browser and is the same in every drill that uses this view.
//
//   const look = window.qbRealism(THREE, renderer);
(function () {
  var KEY = 'qbsense_graphics', SLOW = 'qbsense_graphics_slow';
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
  function choice() { var v = read(KEY); return v === 'high' || v === 'light' ? v : 'auto'; }
  function high() {
    var v = choice();
    if (v !== 'auto') return v === 'high';
    return !matchMedia('(pointer: coarse)').matches && !read(SLOW);
  }

  window.qbRealism = function (THREE, renderer) {
    var HIGH = high(), look = { high: HIGH };
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = HIGH;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    function seeded(seed) { return function () { return (seed = (seed * 16807) % 2147483647) / 2147483647; }; }

    // ---- Light: a warm afternoon sun over the quarterback's right shoulder, and the sky's blue and the
    // grass's green filling the shade.
    var SUN = new THREE.Vector3(27, 34, 21);
    var SPAN = 37, SHARP = renderer.capabilities.maxTextureSize >= 8192 ? 4096 : 2048;
    look.lights = function (scene) {
      var sun = new THREE.DirectionalLight(0xffe3b8, HIGH ? 3.1 : 2.8);
      sun.position.copy(SUN);
      scene.add(sun, sun.target, new THREE.HemisphereLight(0xbcd7ff, 0x5c7a45, HIGH ? 0.95 : 1.9));
      if (HIGH) {
        sun.castShadow = true;
        sun.shadow.mapSize.set(SHARP, SHARP);
        Object.assign(sun.shadow.camera, { left: -SPAN, right: SPAN, top: SPAN, bottom: -SPAN, near: 1, far: 150 });
        sun.shadow.bias = -0.0006;
        sun.shadow.normalBias = 0.025;
      }
      look.sun = sun;
    };
    // Keeps the shadows around the play: "z" is the middle of the area, in the scene's metres. It moves in
    // steps, so that the edges of the shadows do not swim.
    look.shadowsAround = function (z) {
      if (!HIGH) return;
      var at = Math.round(z / 4) * 4;
      if (look.sun.target.position.z === at) return;
      look.sun.target.position.set(0, 0, at);
      look.sun.position.copy(SUN).multiplyScalar(1.6);
      look.sun.position.z += at;
    };
    look.castShadows = function (group) {
      if (!HIGH) return;
      group.traverse(function (o) { if (o.isMesh && !o.material.transparent) { o.castShadow = metals.indexOf(o.material) < 0; o.receiveShadow = true; } });
    };

    // ---- What shiny things mirror: the sky and the stadium, photographed once from the ball's spot.
    look.mirror = function (scene, park) {
      var room = new THREE.Scene(), parent = park.stadium.parent, height = park.stadium.position.y;
      room.add(park.sky, park.stadium, new THREE.HemisphereLight(0xbcd7ff, 0x5c7a45, 2), new THREE.DirectionalLight(0xffe6bf, 2));
      park.stadium.position.y = height - 1.6;
      if (HIGH) {
        var maker = new THREE.PMREMGenerator(renderer);
        look.environment = scene.environment = maker.fromScene(room, 0, 0.5, 900).texture;
        scene.environmentIntensity = 0.75;
        maker.dispose();
      } else {
        var target = new THREE.WebGLCubeRenderTarget(128, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
        var eye = new THREE.CubeCamera(0.5, 900, target), mapping = renderer.toneMapping;
        renderer.toneMapping = THREE.NoToneMapping;
        eye.update(renderer, room);
        renderer.toneMapping = mapping;
        look.environment = target.texture;
      }
      park.stadium.position.y = height;
      (parent || scene).add(park.sky, park.stadium);
    };

    // ---- Surfaces. kind: "cloth" (jerseys, pants, socks), "gloss" (helmets), "metal" (face masks), or none.
    var NOISE = [
      'float clothHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}',
      'float clothNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);',
      'return mix(mix(mix(clothHash(i),clothHash(i+vec3(1,0,0)),f.x),mix(clothHash(i+vec3(0,1,0)),clothHash(i+vec3(1,1,0)),f.x),f.y),',
      'mix(mix(clothHash(i+vec3(0,0,1)),clothHash(i+vec3(1,0,1)),f.x),mix(clothHash(i+vec3(0,1,1)),clothHash(i+vec3(1,1,1)),f.x),f.y),f.z);}'
    ].join('\n');
    // Creases across the limb or the trunk, then the weave, which only shows up close.
    // "mixed": how cloth-like it is comes with each part (the "soft" attribute).
    function weave(mat, folds, mixed) {
      mat.onBeforeCompile = function (shader) {
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCloth;\nvarying float vSoft;' + (mixed ? '\nattribute float soft;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloth = position;\nvSoft = ' + (mixed ? 'soft;' : '1.;'));
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCloth;\nvarying float vSoft;\n' + NOISE)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + (mixed ? '\nroughnessFactor = mix(.6, .9, vSoft);' : ''))
          .replace('#include <color_fragment>', [
            '#include <color_fragment>',
            'float crease = clothNoise(vCloth * vec3(9., 26., 9.)) * .65 + clothNoise(vCloth * vec3(21., 48., 21.) + 7.) * .35;',
            'float near = 1. - smoothstep(.15, .6, length(fwidth(vCloth)) * 160.);',
            'float thread = sin(vCloth.x * 900.) * sin(vCloth.y * 900.) * sin(vCloth.z * 900. + 1.57);',
            'diffuseColor.rgb *= mix(1., (.86 + .28 * crease) * (1. + .12 * thread * near), step(.1, vSoft));'
          ].join('\n'))
          .replace('#include <normal_fragment_maps>', [
            '#include <normal_fragment_maps>',
            '{ vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition);',
            'float bump = crease * vSoft * ' + folds.toFixed(4) + ';',
            'vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);',
            'vec3 slope = sign(det) * (dFdx(bump) * r1 + dFdy(bump) * r2);',
            'normal = normalize(abs(det) * normal + slope); }'
          ].join('\n'));
      };
      mat.customProgramCacheKey = function () { return 'qb-cloth-' + folds + (mixed ? '-mixed' : ''); };
      return mat;
    }
    // Colours of the same kind of surface share one material, so that a player's welded parts are drawn
    // together (see weld in read-throw.html). shared: from a coloured material to the one it is drawn with.
    look.shared = new Map();
    // How cloth-like each part is, from 0 (skin, shoes) to 1 (jersey): they are all drawn with one material.
    look.softness = new Map();
    var families = {}, metals = [];
    look.surface = function (color, shine, kind) {
      var mat = plainSurface(color, shine, kind), family = !kind || kind === 'cloth' ? 'body' : kind;
      if (!families[family]) {
        families[family] = family === 'body' ? bodySurface() : plainSurface(0xffffff, shine, kind);
        families[family].vertexColors = true;
        if (kind === 'metal') metals.push(families[family]);
      }
      look.shared.set(mat, families[family]);
      look.softness.set(mat, kind !== 'cloth' ? 0 : shine > 20 ? 0.55 : 1);
      return mat;
    };
    function bodySurface() {
      return HIGH ? weave(new THREE.MeshStandardMaterial({ color: 0xffffff }), 0.011, true)
        : new THREE.MeshPhongMaterial({ color: 0xffffff, shininess: 9, specular: 0x181818 });
    }
    function plainSurface(color, shine, kind) {
      if (!HIGH) {
        var plain = new THREE.MeshPhongMaterial({ color: color, shininess: kind === 'cloth' ? 5 : shine, specular: kind === 'cloth' ? 0x0c0c0c : 0x2a2a2a });
        if (kind === 'gloss' || kind === 'metal') Object.assign(plain, { envMap: look.environment, combine: THREE.MixOperation, reflectivity: kind === 'metal' ? 0.25 : 0.14, specular: new THREE.Color(0x999999) });
        return plain;
      }
      if (kind === 'gloss') return new THREE.MeshPhysicalMaterial({ color: color, roughness: 0.42, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.5 });
      if (kind === 'metal') return new THREE.MeshStandardMaterial({ color: color, roughness: 0.32, metalness: 0.75, envMapIntensity: 1.3 });
      if (kind === 'cloth') return weave(new THREE.MeshStandardMaterial({ color: color, roughness: shine > 20 ? 0.7 : 0.9 }), shine > 20 ? 0.006 : 0.011);
      return new THREE.MeshStandardMaterial({ color: color, roughness: Math.max(0.35, 0.78 - shine / 100) });
    }

    // ---- Grass. The field's picture holds the lines, the mowing stripes and the wear; blades are a small
    // tile laid over it, which melts into an even tone far away.
    // Draws the turf under the lines: "yards" long, mown every five yards.
    look.mow = function (c, w, h, yards) {
      var rnd = seeded(23), step = h / yards * 5, i, x, y, r, fade;
      for (i = 0; i * 5 < yards; i++) {
        c.fillStyle = i % 2 ? '#5a8d48' : '#356330';
        c.fillRect(0, i * step, w, step + 1);
      }
      // Broad, uneven patches, so no two stripes are the same green.
      for (i = 0; i < 260; i++) {
        x = rnd() * w; y = rnd() * h; r = (0.03 + rnd() * 0.1) * w;
        fade = c.createRadialGradient(x, y, 0, x, y, r);
        var tone = i % 3 === 0 ? '150,160,70' : i % 3 === 1 ? '18,60,22' : '70,135,55';
        fade.addColorStop(0, 'rgba(' + tone + ',.16)');
        fade.addColorStop(1, 'rgba(' + tone + ',0)');
        c.fillStyle = fade;
        c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    };
    // Worn turf, drawn over the lines so that they are scuffed too: mostly between the hashes, where the
    // ball is snapped, and in front of each goal line.
    look.wear = function (c, w, h, yards) {
      var rnd = seeded(41), px = w, across, along, i, k;
      for (i = 0; i < 150; i++) {
        var goal = i % 4 === 0;
        across = 0.5 + (rnd() + rnd() + rnd() - 1.5) * 0.24;
        along = goal ? (rnd() < 0.5 ? 10 + rnd() * 7 : yards - 10 - rnd() * 7) : 14 + rnd() * (yards - 28);
        var size = (0.008 + rnd() * 0.022) * px;
        for (k = 0; k < 9; k++) {
          var x = across * w + (rnd() - 0.5) * size * 3.2, y = along / yards * h + (rnd() - 0.5) * size * 2.2, r = size * (0.25 + rnd() * 0.6);
          var fade = c.createRadialGradient(x, y, 0, x, y, r);
          fade.addColorStop(0, rnd() < 0.6 ? 'rgba(124,108,58,.2)' : 'rgba(92,76,44,.17)');
          fade.addColorStop(1, 'rgba(120,100,55,0)');
          c.fillStyle = fade;
          c.fillRect(x - r, y - r, r * 2, r * 2);
        }
      }
      // Cleat marks.
      for (i = 0; i < 2600; i++) {
        across = 0.5 + (rnd() + rnd() - 1) * 0.4; along = 10 + rnd() * (yards - 20);
        c.fillStyle = rnd() < 0.5 ? 'rgba(30,45,18,.3)' : 'rgba(140,130,75,.22)';
        c.fillRect(across * w, along / yards * h, 1 + rnd() * 2.2, 1 + rnd() * 2.2);
      }
    };
    var blades = null, level = 1;
    function bladeMap() {
      if (blades) return blades;
      var N = HIGH ? 512 : 256, canvas = document.createElement('canvas'), rnd = seeded(5);
      canvas.width = canvas.height = N;
      var c = canvas.getContext('2d', { willReadFrequently: true });
      c.fillStyle = '#707070';
      c.fillRect(0, 0, N, N);
      for (var i = 0; i < N * 22; i++) {
        var x = rnd() * N, y = rnd() * N, a = rnd() * Math.PI * 2, l = N * (0.012 + rnd() * 0.03), g = Math.round(40 + rnd() * rnd() * 215);
        c.strokeStyle = 'rgba(' + g + ',' + g + ',' + g + ',.75)';
        c.lineWidth = N / 512 * (0.8 + rnd() * 1.3);
        // Drawn on the far edges as well, so that the tile repeats without a seam.
        for (var dx = -N; dx <= N; dx += N) for (var dy = -N; dy <= N; dy += N) {
          if (x + dx < -l || x + dx > N + l || y + dy < -l || y + dy > N + l) continue;
          c.beginPath(); c.moveTo(x + dx, y + dy); c.lineTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); c.stroke();
        }
      }
      var data = c.getImageData(0, 0, N, N).data, sum = 0;
      for (var p = 0; p < data.length; p += 4) sum += data[p];
      level = 255 / (sum / (N * N));
      blades = new THREE.CanvasTexture(canvas);
      blades.wrapS = blades.wrapT = THREE.RepeatWrapping;
      blades.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return blades;
    }
    look.turf = function (options) {
      var mat = new THREE.MeshLambertMaterial(options), map = bladeMap();
      mat.onBeforeCompile = function (shader) {
        shader.uniforms.blades = { value: map };
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTurf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTurf = position.xy;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vTurf;\nuniform sampler2D blades;')
          .replace('#include <map_fragment>', [
            '#include <map_fragment>',
            // Paint sits on top of the blades and shows less of them.
            'float paint = smoothstep(.35, .75, min(diffuseColor.r, diffuseColor.b));',
            'float fine = texture2D(blades, vTurf * .62).r * ' + level.toFixed(3) + ';',
            'float broad = texture2D(blades, vTurf.yx * .083 + .37).r * ' + level.toFixed(3) + ';',
            'diffuseColor.rgb *= mix(1., fine, mix(.95, .4, paint)) * mix(1., broad, mix(.55, .25, paint));'
          ].join('\n'));
      };
      mat.customProgramCacheKey = function () { return 'qb-turf'; };
      return mat;
    };

    // ---- Keeping up: with Auto, a computer that stays under about 28 pictures a second for two plays in
    // a row loses its shadows, and starts with Light next time. Only counted while the page is in use:
    // browsers slow down pages in the background.
    var frames = 0, spent = 0, slowPlays = 0;
    look.timed = function (ms) { if (HIGH && ms > 0 && ms < 250 && document.hasFocus()) { frames++; spent += ms; } };
    look.rest = function () {
      if (frames < 60 || choice() !== 'auto') { frames = spent = 0; return false; }
      var slow = spent / frames > 36;
      frames = spent = 0;
      slowPlays = slow ? slowPlays + 1 : 0;
      if (slowPlays < 2) return false;
      write(SLOW, '1');
      return true;
    };
    return look;
  };

  function mount() {
    var slot = document.querySelector('[data-graphics]');
    if (!slot) return;
    slot.innerHTML = '<label for="graphics">Graphics:</label> <select id="graphics" title="High has real shadows and reflections; Light is for slower devices">' +
      '<option value="auto">Auto</option><option value="high">High</option><option value="light">Light</option></select> <button type="button" hidden>Restart to apply</button><span hidden>from your next drive</span>';
    var menu = slot.querySelector('select');
    menu.value = choice();
    var running = high();
    menu.addEventListener('change', function () {
      write(KEY, menu.value);
      if (menu.value === 'auto') { try { localStorage.removeItem(SLOW); } catch (e) {} }
      // The view is built for one level, so it has to start again. That is the player's call: a series
      // would be lost. Inside a drive it simply waits for the next one.
      var changed = high() !== running;
      slot.querySelector(window === window.top ? 'button' : 'span').hidden = !changed;
    });
    slot.querySelector('button').addEventListener('click', function () { location.reload(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
