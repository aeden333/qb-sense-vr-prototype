// The stadium crowd in the background of every drill. Like throw-sound.js it is made here with Web Audio: there
// is no sound file to download and nothing to license.
//
// How: a few hundred short made-up voices are mixed into a murmur, nine copies of that are spread left and right,
// and the roar of a full stadium goes underneath. The browser's sound engine works that out once (OfflineAudioContext),
// in small steps, so the drill does not stutter meanwhile: keep loops over sound samples out of this file. Then two
// loops of different length play, so it never repeats in the same way.
//
// The player chooses how loud in Settings (settings-panel.js): qbsense_crowd = off | low | mid | high, "mid" at first.
// "Sound: Off" (qbsense_throw_sound) switches the crowd off as well.
// Browsers only let sound start after a tap or a key press, so it comes in softly with the first one.
// A drill page only needs <script src="crowd-sound.js" defer></script>.
(function () {
  'use strict';
  var KEY = 'qbsense_crowd', SOUND = 'qbsense_throw_sound';
  var LEVELS = { off: 0, low: 0.0125, mid: 0.028, high: 0.056 }; // loudness (RMS); each step is about twice as much
  var TAPS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
  var RATE = 24000, MURMUR = 8, LOOP = 17, FADE = 2; // samples a second, then seconds
  var WHOLE = 5.1; // brings the finished loop to a loudness (RMS) of 1; measured, it is within 5% each time it is made
  var Live = window.AudioContext || window.webkitAudioContext, Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;

  function onTap(run) { TAPS.forEach(function (name) { window.addEventListener(name, run, { capture: true, passive: true }); }); }

  // The 3D view inside another drill (a frame): that drill has the crowd. Taps in here only start it there.
  if (window !== window.top) {
    onTap(function () { try { window.parent.qbCrowd.wake(); } catch (e) {} });
    return;
  }
  if (!Live || !Offline) return;

  var context = null, master = null, loop = null, making = false, aim = 0;

  function level() {
    var chosen = null;
    try {
      if (localStorage.getItem(SOUND) === 'off') return 0;
      chosen = localStorage.getItem(KEY);
    } catch (e) {}
    return LEVELS.hasOwnProperty(chosen) ? LEVELS[chosen] : LEVELS.mid;
  }
  function between(low, high) { return low + Math.random() * (high - low); }
  // Each step starts on its own, so the page can draw in between.
  function render(work, done) { work.oncomplete = function (event) { setTimeout(function () { done(event.renderedBuffer); }, 30); }; work.startRendering(); }
  // Plain hiss; "dying" fades it out, like an echo.
  function noise(work, channels, seconds, dying) {
    var buffer = work.createBuffer(channels, Math.round(seconds * RATE), RATE);
    for (var c = 0; c < channels; c++) {
      var data = buffer.getChannelData(c), size = data.length;
      for (var i = 0; i < size; i++) { var left = dying ? 1 - i / size : 1; data[i] = (Math.random() * 2 - 1) * left * left * left; }
    }
    return buffer;
  }
  function filter(work, type, frequency, q, volume, from, to) {
    var node = work.createBiquadFilter(), gain = work.createGain();
    node.type = type; node.frequency.value = frequency; node.Q.value = q; gain.gain.value = volume;
    from.connect(node); node.connect(gain); gain.connect(to);
  }
  // A volume that drifts up and down, the way a crowd does.
  function drift(work, middle, amount, seconds) {
    var gain = work.createGain(), curve = new Float32Array(Math.ceil(seconds / 1.3) + 1);
    for (var i = 0; i < curve.length; i++) curve[i] = middle * between(1 - amount, 1 + amount);
    gain.gain.setValueCurveAtTime(curve, 0, seconds);
    return gain;
  }
  // Many people talking and calling at once. A voice is a buzz whose pitch slides, sent through the shape of a vowel.
  function murmur(done) {
    var work = new Offline(1, RATE * MURMUR, RATE);
    var vowels = [[730, 1090, 2440], [570, 840, 2410], [530, 1840, 2480], [440, 1020, 2240], [660, 1720, 2410]].map(function (tones) {
      var mouth = work.createGain();
      tones.forEach(function (tone, i) { filter(work, 'bandpass', tone, 5 + i, [1, 0.55, 0.16][i], mouth, work.destination); });
      return mouth;
    });
    for (var n = 0; n < 340; n++) {
      var length = between(0.12, 0.5), start = between(0, MURMUR - length), pitch = Math.random() < 0.45 ? between(180, 310) : between(95, 175);
      var volume = 0.12 + 0.6 * Math.pow(Math.random(), 3), voice = work.createOscillator(), gain = work.createGain();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(pitch * between(0.9, 1.15), start);
      voice.frequency.linearRampToValueAtTime(pitch * between(0.95, 1.3), start + length * 0.4);
      voice.frequency.linearRampToValueAtTime(pitch * between(0.75, 1), start + length);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + length * between(0.15, 0.4));
      gain.gain.linearRampToValueAtTime(volume * between(0.4, 0.9), start + length * 0.7);
      gain.gain.linearRampToValueAtTime(0, start + length);
      voice.connect(gain);
      gain.connect(vowels[n % vowels.length]);
      voice.start(start);
      voice.stop(start + length);
    }
    render(work, done);
  }
  function stadium(voices, done) {
    var seconds = LOOP + FADE, work = new Offline(2, RATE * seconds, RATE), i;
    // Heard from the field: high tones get lost on the way. Without this it sounds like rain, not like people.
    var out = work.createGain(), air = work.createGain();
    filter(work, 'lowpass', 1900, 0.6, 1, out, air);
    filter(work, 'lowpass', 3200, 0.6, 1, air, work.destination);
    var far = work.createGain(), sides = work.createChannelMerger(2), echo = work.createConvolver(), wet = work.createGain();
    // Some of it straight, more of it thrown back by the stands.
    var straight = work.createGain();
    straight.gain.value = 0.85;
    far.connect(straight); straight.connect(out);
    echo.buffer = noise(work, 2, 1.5, true);
    wet.gain.value = 0.75;
    far.connect(echo); echo.connect(wet); wet.connect(out);
    for (i = 0; i < 9; i++) {
      var copy = work.createBufferSource(), gain = drift(work, between(0.6, 1), 0.5, seconds), place = work.createStereoPanner ? work.createStereoPanner() : null;
      copy.buffer = voices; copy.loop = true;
      copy.playbackRate.value = 0.8 + i * 0.052;
      copy.connect(gain);
      if (place) { place.pan.value = -0.9 + i * 0.225; gain.connect(place); place.connect(far); } else gain.connect(far);
      copy.start(0, between(0, MURMUR - 0.1));
    }
    // The roar: the same hiss at another place and speed on each side.
    var hissing = noise(work, 1, 4, false);
    for (i = 0; i < 2; i++) {
      var hiss = work.createBufferSource(), wave = drift(work, 0.5, 0.3, seconds), side = work.createGain();
      hiss.buffer = hissing; hiss.loop = true; hiss.playbackRate.value = 0.94 + i * 0.13;
      hiss.connect(wave);
      filter(work, 'bandpass', 450, 0.6, 0.9, wave, side);
      filter(work, 'bandpass', 1050, 0.8, 0.3, wave, side);
      filter(work, 'lowpass', 170, 0.5, 0.35, wave, side);
      side.connect(sides, 0, i);
      hiss.start(0, i * 1.7);
    }
    sides.connect(out);
    render(work, function (long) { seamless(long, done); });
  }
  // The end fades into the beginning, so the loop has no seam.
  function seamless(long, done) {
    var work = new Offline(2, RATE * LOOP, RATE), rise = new Float32Array(33), fall = new Float32Array(33);
    for (var i = 0; i < 33; i++) { rise[i] = WHOLE * Math.sin(i / 32 * Math.PI / 2); fall[i] = WHOLE * Math.cos(i / 32 * Math.PI / 2); }
    [[rise, 0], [fall, LOOP]].forEach(function (part) {
      var player = work.createBufferSource(), gain = work.createGain();
      player.buffer = long;
      gain.gain.setValueCurveAtTime(part[0], 0, FADE);
      player.connect(gain); gain.connect(work.destination);
      player.start(0, part[1]);
    });
    render(work, done);
  }

  function fadeTo(volume, seconds) {
    aim = volume;
    var now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(volume, now + seconds);
  }
  // Starting the sound system can hold up a slow phone for half a second, so that happens while the drill still opens.
  function open() { if (!context) context = new Live({ latencyHint: 'playback' }); }
  function begin() {
    open();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    var swell = context.createGain();
    swell.gain.value = 0.78; // two loops together are a little louder than one
    swell.connect(master);
    // The crowd slowly gets louder and calmer again; two speeds, so there is no beat to it.
    [[0.047, 0.13], [0.081, 0.09]].forEach(function (wave) {
      var slow = context.createOscillator(), depth = context.createGain();
      slow.frequency.value = wave[0]; depth.gain.value = wave[1];
      slow.connect(depth); depth.connect(swell.gain); slow.start();
    });
    [[1, 0, 1], [0.93, LOOP / 2, 0.8]].forEach(function (part) {
      var player = context.createBufferSource(), gain = context.createGain();
      player.buffer = loop; player.loop = true; player.playbackRate.value = part[0]; gain.gain.value = part[2];
      player.connect(gain); gain.connect(swell); player.start(0, part[1]);
    });
    fadeTo(level(), 2.5);
  }
  // Brings the crowd to what is chosen now: made if it is missing, resumed after a pause, silent when it is off.
  function update() {
    try {
      var on = level() > 0 && !document.hidden;
      if (!on) { if (context && context.state === 'running') context.suspend(); return; }
      if (!loop) {
        if (making) return;
        making = true;
        murmur(function (voices) { stadium(voices, function (made) { loop = made; update(); }); });
        return;
      }
      if (!master) begin();
      else if (aim !== level()) fadeTo(level(), 0.6); // changed in Settings meanwhile (another tab, or back to this page)
      if (context.state !== 'running') context.resume();
    } catch (e) { /* no crowd: the drill does not need it */ }
  }
  function wake() { if (!context || context.state !== 'running') update(); }

  onTap(wake);
  document.addEventListener('visibilitychange', update);
  window.addEventListener('pagehide', function () { try { if (context) context.suspend(); } catch (e) {} });
  window.addEventListener('pageshow', function (event) { if (event.persisted) update(); });
  // Changed in Settings in another tab.
  window.addEventListener('storage', function (event) {
    if (event.key === KEY || event.key === SOUND) update();
  });
  window.qbCrowd = { wake: wake, level: level, state: function () { return master ? context.state : making ? 'making' : 'none'; } };

  // The crowd itself is made a moment after the drill is there.
  function soon() {
    setTimeout(function () { try { if (level() > 0) open(); } catch (e) {} }, 50);
    setTimeout(function () { if (!loop) update(); }, 1500);
  }
  if (document.readyState === 'complete') soon(); else window.addEventListener('load', soon);
})();
