// Light, surfaces, grass and shadows for the 3D drills (three.js r170): a night game under floodlights.
//
// Three levels. "High", for computers: real shadows, finer players, woven cloth.
// "Light", for phones and slower machines: the same players, floodlights and grass, with simpler surfaces and
// drawn shadows under each player. "Low", for weak phones: as Light, with simpler shapes and fewer pixels.
// "Auto" picks one, and moves a device that cannot keep up down a level. The choice is saved in this browser
// and is the same in every 3D drill.
//
//   window.qbGraphicsLevel();   // 'high', 'light' or 'low'
//   const look = window.qbRealism(THREE, renderer);
(function () {
  var KEY = 'qbsense_graphics', SLOW = 'qbsense_graphics_slow', LOW = 'qbsense_graphics_low';
  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
  function choice() { var v = read(KEY); return v === 'high' || v === 'light' ? v : 'auto'; }
  // Phones and tablets with little memory or few processor cores, and those that were too slow before.
  function weak() { return read(LOW) === '1' || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2; }
  function level() {
    var v = choice();
    if (v === 'high') return 'high';
    if (v === 'auto' && !matchMedia('(pointer: coarse)').matches && !read(SLOW)) return 'high';
    return weak() ? 'low' : 'light';
  }
  function high() { return level() === 'high'; }
  window.qbGraphicsLevel = level;
  // How many pixels are drawn for each point of the screen, at most.
  window.qbPixelRatio = function (most) { return Math.min(window.devicePixelRatio || 1, level() === 'low' ? 1.25 : most || 2); };

  window.qbRealism = function (THREE, renderer) {
    var LEVEL = level(), HIGH = LEVEL === 'high', look = { high: HIGH, level: LEVEL };
    // How sharp surfaces stay when seen at a low angle: costly on phones.
    var SLANT = Math.min(HIGH ? 16 : LEVEL === 'light' ? 8 : 4, renderer.capabilities.getMaxAnisotropy());
    look.anisotropy = SLANT;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = HIGH;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    function seeded(seed) { return function () { return (seed = (seed * 16807) % 2147483647) / 2147483647; }; }

    // ---- Shadows with soft edges for less: where the four corners of the soft edge agree, that is the answer.
    // Only the edges themselves are worked out in full.
    if (HIGH && !THREE.ShaderChunk.qbShadow) {
      try {
        THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)[\s\S]*?(?=#elif defined\( SHADOWMAP_TYPE_VSM \))/, [
          '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )',
          'vec2 step_ = shadowRadius / shadowMapSize; vec4 corners = vec4( texture2DCompare( shadowMap, shadowCoord.xy + vec2( -1., -1. ) * step_, shadowCoord.z ), texture2DCompare( shadowMap, shadowCoord.xy + vec2( 1., -1. ) * step_, shadowCoord.z ), texture2DCompare( shadowMap, shadowCoord.xy + vec2( -1., 1. ) * step_, shadowCoord.z ), texture2DCompare( shadowMap, shadowCoord.xy + vec2( 1., 1. ) * step_, shadowCoord.z ) );',
          'float sum_ = dot( corners, vec4( 1. ) );',
          'if ( sum_ == 0. || sum_ == 4. ) shadow = sum_ * .25;',
          'else { vec2 cell_ = shadowCoord.xy * shadowMapSize / shadowRadius, part_ = fract( cell_ ), base_ = ( floor( cell_ ) + .5 ) * step_; float rows_[ 3 ];',
          'for ( int j = 0; j < 3; j ++ ) { float y_ = float( j ) - 1.; float a_ = texture2DCompare( shadowMap, base_ + vec2( -1., y_ ) * step_, shadowCoord.z ), b_ = texture2DCompare( shadowMap, base_ + vec2( 0., y_ ) * step_, shadowCoord.z ), c_ = texture2DCompare( shadowMap, base_ + vec2( 1., y_ ) * step_, shadowCoord.z ); rows_[ j ] = ( a_ * ( 1. - part_.x ) + b_ + c_ * part_.x ) * .5; }',
          'shadow = ( rows_[ 0 ] * ( 1. - part_.y ) + rows_[ 1 ] + rows_[ 2 ] * part_.y ) * .5; }',
          '',
        ].join('\n'));
        THREE.ShaderChunk.qbShadow = '// cheaper soft shadows';
      } catch (e) {}
    }

    // ---- Light: a night game. The main floodlights stand behind the quarterback, over his right shoulder, so
    // that he sees faces and numbers; banks at the far corners draw a bright edge around every player.
    var SUN = new THREE.Vector3(27, 34, 21);
    var SPAN = 37, SHARP = renderer.capabilities.maxTextureSize >= 8192 ? 4096 : 2048;
    look.lights = function (scene) {
      var sun = new THREE.DirectionalLight(0xfff6ea, 2.9);
      sun.position.copy(SUN);
      scene.add(sun, sun.target);
      [[-46, 34, -52, 0xcfe4ff, 2.3], [46, 34, -56, 0xd8e8ff, 1.6]].forEach(function (b) { var bank = new THREE.DirectionalLight(b[3], b[4]); bank.position.set(b[0], b[1], b[2]); scene.add(bank); });
      scene.add(new THREE.HemisphereLight(0xa9bde0, 0x3c5540, 1.15));
      if (HIGH) {
        sun.castShadow = true;
        sun.shadow.mapSize.set(SHARP, SHARP);
        Object.assign(sun.shadow.camera, { left: -SPAN, right: SPAN, top: SPAN, bottom: -SPAN, near: 1, far: 150 });
        sun.shadow.bias = -0.0008;
        sun.shadow.normalBias = 0.034;
        sun.shadow.radius = 2.2;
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
      group.traverse(function (o) { if (o.isMesh && !o.material.transparent) { o.castShadow = o.receiveShadow = true; } });
    };

    // ---- What shiny things mirror: the sky and the stadium with its lamps, photographed once from the ball's
    // spot. "room" is that picture, blurrier in its smaller sizes.
    var mirrored = null;
    look.mirror = function (scene, park) {
      mirrored = [scene, park];
      var room = new THREE.Scene(), parent = park.stadium.parent, height = park.stadium.position.y, mapping = renderer.toneMapping;
      if (!look.room) look.target = new THREE.WebGLCubeRenderTarget(LEVEL === 'low' ? 64 : HIGH ? 256 : 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      look.room = look.target.texture;
      room.add(park.sky, park.stadium, new THREE.HemisphereLight(0x9fb8e6, 0x3f5a3c, 1.5));
      park.stadium.position.y = height - 1.6;
      if (park.bright) park.bright(true);
      renderer.toneMapping = THREE.NoToneMapping;
      new THREE.CubeCamera(0.5, 900, look.target).update(renderer, room);
      renderer.toneMapping = mapping;
      if (park.bright) park.bright(false);
      park.stadium.position.y = height;
      (parent || scene).add(park.sky, park.stadium);
    };

    // ---- Grass. The field's picture holds the lines, the mowing stripes and the wear; blades are a small
    // tile laid over it, which melts into an even tone far away.
    // Draws the turf under the lines: "yards" long, mown every five yards.
    look.mow = function (c, w, h, yards) {
      var rnd = seeded(23), step = h / yards * 5, i, x, y, r, fade;
      for (i = 0; i * 5 < yards; i++) {
        c.fillStyle = i % 2 ? '#3d6d44' : '#285236';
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
    // An end zone painted in the QB Sense colours: navy over the grass with thin diagonal stripes, a gold
    // border inside the lines, and QB SENSE across it. The far end zone (top of the picture) reads from the
    // quarterback's side; the near one (turn = Math.PI) from the other side, like a real field.
    look.endZone = function (c, w, top, bottom, turn) {
      const h = bottom - top;
      c.save();
      c.beginPath(); c.rect(0, top, w, h); c.clip();
      c.fillStyle = 'rgba(10,22,52,.86)'; c.fillRect(0, top, w, h);
      // Diagonal stripes.
      c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = h / 9;
      for (let x = -h; x < w + h; x += h / 3.2) { c.beginPath(); c.moveTo(x, bottom); c.lineTo(x + h, top); c.stroke(); }
      // A gold frame a little inside the lines.
      const inset = h * 0.09;
      c.strokeStyle = 'rgba(250,204,21,.85)'; c.lineWidth = Math.max(4, h * 0.022);
      c.strokeRect(inset, top + inset, w - inset * 2, h - inset * 2);
      // QB SENSE, as wide as the zone allows.
      c.translate(w / 2, top + h / 2); c.rotate(turn);
      let size = h * 0.5;
      c.font = `900 ${size}px Arial Black, Arial, sans-serif`;
      const gap = size * 0.35, qbW = c.measureText('QB').width, senseW = c.measureText('SENSE').width;
      const fit = Math.min(1, (w - inset * 4) / (qbW + gap + senseW));
      size *= fit; c.font = `900 ${size}px Arial Black, Arial, sans-serif`;
      const a = qbW * fit, b = senseW * fit, start = -(a + gap * fit + b) / 2;
      c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round';
      c.lineWidth = size * 0.09; c.strokeStyle = 'rgba(10,22,40,.95)';
      c.strokeText('QB', start, size * 0.04); c.fillStyle = '#fff'; c.fillText('QB', start, size * 0.04);
      c.strokeText('SENSE', start + a + gap * fit, size * 0.04);
      c.fillStyle = '#FACC15'; c.fillText('SENSE', start + a + gap * fit, size * 0.04);
      c.restore();
    };
    // The whole 11v11 field, 53 1/3 by 120 yards.
    look.paintField = function (c, w, h) {
      const WIDTH = 160 / 3;
      const px = w / WIDTH, py = h / 120;
      look.mow(c, w, h, 120);
      look.endZone(c, w, 0, 10 * py, 0);
      look.endZone(c, w, 110 * py, 120 * py, Math.PI);
      c.fillStyle = '#fff';
      for (let y = 10; y <= 110; y += 5) c.fillRect(0, y * py - 2, w, 4);
      // Sidelines and end lines: a solid white border around the whole field.
      c.fillRect(0, 0, 12, h); c.fillRect(w - 12, 0, 12, h); c.fillRect(0, 0, w, 12); c.fillRect(0, h - 12, w, 12);
      // College hash marks are 20 yards from each sideline.
      for (let y = 11; y < 110; y++) for (const x of [0.5, 20, WIDTH - 20, WIDTH - 0.5]) c.fillRect(x * px - 8, y * py - 1, 16, 3);
      c.font = 'bold 44px Arial';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let y = 20; y <= 100; y += 10) {
        const n = String(50 - Math.abs(60 - y));
        for (const [x, turn] of [[8, Math.PI / 2], [WIDTH - 8, -Math.PI / 2]]) {
          c.save(); c.translate(x * px, y * py); c.rotate(turn); c.fillText(n, 0, 0); c.restore();
        }
      }
    };
    var blades = null, evenness = 1;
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
      evenness = 255 / (sum / (N * N));
      blades = new THREE.CanvasTexture(canvas);
      blades.wrapS = blades.wrapT = THREE.RepeatWrapping;
      blades.anisotropy = Math.min(4, SLANT);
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
            'float fine = texture2D(blades, vTurf * .62).r * ' + evenness.toFixed(3) + ';',
            'float broad = texture2D(blades, vTurf.yx * .083 + .37).r * ' + evenness.toFixed(3) + ';',
            'diffuseColor.rgb *= mix(1., fine, mix(.95, .4, paint)) * mix(1., broad, mix(.55, .25, paint));'
          ].join('\n'));
      };
      mat.customProgramCacheKey = function () { return 'qb-turf'; };
      return look.special(mat);
    };

    // ---- Keeping up: with Auto, a device that stays under about 28 pictures a second for two plays in a row
    // goes down a level: a computer loses its shadows at once and starts with Light next time, a phone starts
    // with Low next time (smooth.js has already lowered its sharpness). Only counted while the page is in use:
    // browsers slow down pages in the background.
    var frames = 0, spent = 0, slowPlays = 0;
    look.timed = function (ms) { if (LEVEL !== 'low' && ms > 0 && ms < 250 && document.hasFocus()) { frames++; spent += ms; } };
    look.rest = function () {
      if (frames < 60 || choice() !== 'auto') { frames = spent = 0; return false; }
      var slow = spent / frames > 36;
      frames = spent = 0;
      slowPlays = slow ? slowPlays + 1 : 0;
      if (slowPlays < 2) return false;
      write(HIGH ? SLOW : LOW, '1');
      return HIGH;
    };

    // Paint made by our own graphics code. Should a phone refuse that code, everything painted that way
    // falls back to a plain colour, so the drill can still be played.
    var special = [];
    look.special = function (material, plain) { special.push([material, plain]); return material; };
    renderer.debug.onShaderError = function (gl, program) {
      if (!special.length) return;
      console.warn('3D: simple colours, this device refused the detailed paint.', gl.getProgramInfoLog(program) || '');
      special.splice(0).forEach(function (s) {
        if (s[0].userData.simpler) { s[0].userData.simpler(); return; }
        s[0].onBeforeCompile = function () {};
        s[0].customProgramCacheKey = function () { return 'qb-plain'; };
        if (s[1]) s[0].color.copy(s[1]);
        s[0].needsUpdate = true;
      });
    };

    // ---- When the graphics card gives up (a phone short of memory, or too many tabs), the browser takes the
    // picture away. three.js builds everything again when it comes back; only the mirrored stadium has to be
    // photographed again. The next visit starts a level lower. If it does not come back, there is a button.
    //   look.guard(function () { draw once more });
    look.guard = function (redraw) {
      var canvas = renderer.domElement, note = null, timer = null;
      function say(text, button) {
        if (!note) {
          note = document.createElement('div');
          note.setAttribute('role', 'status');
          note.style.cssText = 'position:fixed;left:50%;top:42%;transform:translate(-50%,-50%);z-index:60;max-width:300px;padding:14px 18px;border-radius:12px;background:rgba(10,16,28,.94);color:#fff;font:600 15px/1.4 system-ui,Arial,sans-serif;text-align:center';
          document.body.appendChild(note);
        }
        note.textContent = text;
        if (!button) return;
        var again = document.createElement('button');
        again.type = 'button';
        again.textContent = 'Reload the drill';
        again.style.cssText = 'display:block;margin:10px auto 0;padding:10px 16px;border:0;border-radius:9px;background:#facc15;color:#111827;font:700 15px system-ui,Arial,sans-serif;cursor:pointer';
        again.addEventListener('click', function () { location.reload(); });
        note.appendChild(again);
      }
      canvas.addEventListener('webglcontextlost', function (e) {
        e.preventDefault();
        if (choice() === 'auto') write(HIGH ? SLOW : LOW, '1');
        clearTimeout(timer);
        timer = setTimeout(function () { say('The 3D view stopped. Your results are saved.', true); }, 4000);
      });
      canvas.addEventListener('webglcontextrestored', function () {
        clearTimeout(timer);
        if (note) { note.remove(); note = null; }
        // After three.js has set itself up again.
        setTimeout(function () {
          try { if (mirrored) look.mirror(mirrored[0], mirrored[1]); } catch (e) {}
          if (redraw) redraw();
        }, 0);
      });
    };

    // The graphics card prepares its paint in the background, so the page does not freeze meanwhile. "done" is
    // called once, when it is finished or after 6 seconds. (three.js has compileAsync for this, but that one never
    // finishes when something is taken off the field in the meantime, such as the labels of a changed play.)
    look.whenReady = function (scene, camera, done) {
      var over = false;
      function end() { if (!over) { over = true; done(); } }
      function check() {
        if (over) return;
        var list = renderer.info.programs || [];
        for (var i = 0; i < list.length; i++) if (list[i] && list[i].isReady && !list[i].isReady()) { setTimeout(check, 15); return; }
        end();
      }
      setTimeout(end, 6000);
      try { renderer.compile(scene, camera); } catch (e) { setTimeout(end, 0); return; }
      setTimeout(check, 0);
    };
    return look;
  };

  function mount() {
    var slot = document.querySelector('[data-graphics]');
    if (!slot) return;
    slot.innerHTML = '<label for="graphics">Graphics:</label> <select id="graphics" title="High has real shadows and finer players; Light is for slower devices">' +
      '<option value="auto">Auto</option><option value="high">High</option><option value="light">Light</option></select> <button type="button" hidden>Restart to apply</button><span hidden>from your next drive</span>';
    var menu = slot.querySelector('select');
    menu.value = choice();
    var running = high();
    menu.addEventListener('change', function () {
      write(KEY, menu.value);
      if (menu.value === 'auto') { try { localStorage.removeItem(SLOW); localStorage.removeItem(LOW); } catch (e) {} }
      // The view is built for one level, so it has to start again. That is the player's call: a series
      // would be lost. Inside a drive it simply waits for the next one.
      var changed = high() !== running;
      slot.querySelector(window === window.top ? 'button' : 'span').hidden = !changed;
    });
    slot.querySelector('button').addEventListener('click', function () { location.reload(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
