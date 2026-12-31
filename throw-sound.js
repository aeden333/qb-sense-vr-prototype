// Sounds and phone vibration for the 3D Read & Throw view. Every sound is made here with Web Audio, so
// there is no file to download and nothing to license. Phones that can vibrate also do (iPhones cannot,
// from a web page). One setting turns both off; it is saved in this browser.
// A page adds <script src="throw-sound.js"></script> and an empty element with data-throw-sound where the
// menu goes, calls qbThrowSound.wake() on a key press or tap, then qbThrowSound.play(name).
(function () {
  var KEY = 'qbsense_throw_sound', on = null, context = null, out = null, noise = null;
  function enabled() {
    if (on === null) { on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) {} }
    return on;
  }
  // Starting the sound system takes a moment (over a tenth of a second), so a page does it early, with
  // prepare(). Browsers only let it be heard after a key press or a tap: that is wake().
  function prepare() {
    if (!enabled()) return;
    try {
      if (!context) {
        var Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        context = new Context();
        out = context.createGain();
        out.gain.value = 0.5;
        out.connect(context.destination);
        noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        var data = noise.getChannelData(0);
        for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
    } catch (e) { context = null; }
  }
  function wake() {
    prepare();
    try { if (enabled() && context && context.state !== 'running') context.resume(); } catch (e) {}
  }
  function envelope(volume, start, attack, length) {
    var gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    gain.connect(out);
    return gain;
  }
  // Filtered noise that slides from one pitch to another: wind, leather, crowd.
  function hiss(volume, from, to, q, attack, length, wait) {
    var t = context.currentTime + (wait || 0), source = context.createBufferSource(), filter = context.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + length);
    source.connect(filter);
    filter.connect(envelope(volume, t, attack, length));
    source.start(t, Math.random() * 0.4, length + 0.05);
  }
  // A low knock: the ball in the hands, on the grass, or a tackle.
  function thump(volume, from, to, length, wait) {
    var t = context.currentTime + (wait || 0), tone = context.createOscillator();
    tone.frequency.setValueAtTime(from, t);
    tone.frequency.exponentialRampToValueAtTime(to, t + length);
    tone.connect(envelope(volume, t, 0.004, length));
    tone.start(t);
    tone.stop(t + length + 0.05);
  }
  var SOUNDS = {
    throw: function () { hiss(0.7, 500, 2200, 1.2, 0.05, 0.24); },
    caught: function () { hiss(0.9, 1800, 700, 0.8, 0.003, 0.09); thump(0.7, 170, 80, 0.12); },
    handoff: function () { hiss(0.45, 1100, 500, 0.8, 0.004, 0.1); thump(0.45, 140, 75, 0.1); },
    cheer: function () { hiss(0.3, 700, 1000, 0.6, 0.35, 1.7); },
    deflected: function () { hiss(0.8, 2600, 1200, 0.9, 0.003, 0.07); },
    ground: function () { thump(0.6, 110, 55, 0.14); hiss(0.2, 500, 300, 0.7, 0.004, 0.1); },
    intercepted: function () { hiss(0.9, 1800, 700, 0.8, 0.003, 0.09); thump(0.7, 170, 80, 0.12); hiss(0.3, 600, 260, 0.8, 0.2, 1.2, 0.1); },
    hit: function () { thump(0.9, 130, 45, 0.2); hiss(0.5, 900, 300, 0.7, 0.004, 0.14); }
  };
  var BUZZ = { throw: 18, caught: 35, handoff: 30, deflected: 25, intercepted: [45, 50, 45], hit: 60 };
  function play(name) {
    if (!enabled()) return;
    try { if (BUZZ[name] && navigator.vibrate && matchMedia('(pointer: coarse)').matches) navigator.vibrate(BUZZ[name]); } catch (e) {}
    if (!context || context.state !== 'running' || !SOUNDS[name]) return;
    try { SOUNDS[name](); } catch (e) {}
  }
  window.qbThrowSound = { prepare: prepare, wake: wake, play: play, enabled: enabled, names: Object.keys(SOUNDS), state: function () { return context ? context.state : 'none'; } };

  function mount() {
    var slot = document.querySelector('[data-throw-sound]');
    if (!slot) return;
    slot.innerHTML = '<label for="throwSound">Sound:</label> <select id="throwSound" title="Sounds, and vibration on phones that have it"><option value="on">On</option><option value="off">Off</option></select>';
    var menu = slot.querySelector('select');
    menu.value = enabled() ? 'on' : 'off';
    menu.addEventListener('change', function () {
      on = menu.value === 'on';
      try { localStorage.setItem(KEY, menu.value); } catch (e) {}
      menu.blur();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
