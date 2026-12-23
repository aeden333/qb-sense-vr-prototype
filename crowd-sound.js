// The stadium crowd in the background of every drill: people talking and shouting in the stands, a full stadium
// behind them, and an answer to what happens on the field: a cheer, a roar after a touchdown, an "ohhh" after a sack.
//
// The sounds in crowd/ are mixed from real recordings, all four "Creative Commons 0" (free for any use, no credit
// needed): a college football game (freesound.org/s/328623, by timmyg62), a high school football game
// (freesound.org/s/648448, by cpark12), a stadium's "ohhh" (freesound.org/s/494362, by Sandermotions) and a cheering
// crowd (freesound.org/s/397434, by FoolBoyMedia).
//
// The player chooses how loud in Settings (settings-panel.js): qbsense_crowd = off | low | mid | high, "mid" at first.
// "Sound: Off" (qbsense_throw_sound) switches the crowd off as well.
// Browsers only let sound start after a tap or a key press, so it comes in softly with the first one.
// A drill page needs <script src="crowd-sound.js" defer></script> and calls qbCrowd.react('cheer' | 'roar' | 'groan').
(function () {
  'use strict';
  var KEY = 'qbsense_crowd', SOUND = 'qbsense_throw_sound';
  var LEVELS = { off: 0, low: 0.0125, mid: 0.028, high: 0.05 }; // loudness of the murmur (RMS)
  var TAPS = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
  var MURMUR = 0.1; // the loudness of murmur.mp3 itself; the loudest second of each reaction is twice that
  var LOOP = [0.5, 38.5]; // seconds: murmur.mp3 runs on for half a second at both ends, so these two places sound the same
  // How loud each reaction is next to its file, and how much livelier the stands stay for a while.
  var REACTIONS = {
    cheer: { files: ['cheer-1', 'cheer-2', 'cheer-3'], volume: 1.15, after: 1.3, weight: 1 },
    groan: { files: ['groan'], volume: 1.15, after: 0.85, weight: 1 },
    roar: { files: ['roar'], volume: 1.7, after: 1.6, weight: 2 }
  };
  var Live = window.AudioContext || window.webkitAudioContext, Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  var FOLDER = new URL('crowd/', document.currentScript ? document.currentScript.src : location.href).href;

  function onTap(run) { TAPS.forEach(function (name) { window.addEventListener(name, run, { capture: true, passive: true }); }); }
  function level() {
    var chosen = null;
    try {
      if (localStorage.getItem(SOUND) === 'off') return 0;
      chosen = localStorage.getItem(KEY);
    } catch (e) {}
    return LEVELS.hasOwnProperty(chosen) ? LEVELS[chosen] : LEVELS.mid;
  }

  // The 3D view inside another drill (a frame): that drill has the crowd. Taps and plays in here are passed on to it.
  if (window !== window.top) {
    onTap(function () { try { window.parent.qbCrowd.wake(); } catch (e) {} });
    window.qbCrowd = { level: level, react: function (kind) { try { return window.parent.qbCrowd.react(kind); } catch (e) { return false; } } };
    return;
  }
  if (!Live || !window.fetch) return;

  var context = null, master = null, mood = null, sounds = {}, loading = false, tries = 0, aim = 0, last = null, playing = null;

  // Turned into sound once, at 32 kHz: a crowd has nothing above that, and it takes a third less memory.
  function decode(data, done, failed) {
    var work = context;
    try { work = new Offline(2, 1, 32000); } catch (e) {}
    work.decodeAudioData(data, done, failed);
  }
  function load(name, done, failed) {
    fetch(FOLDER + name + '.mp3').then(function (answer) {
      if (!answer.ok) throw new Error(name + ': ' + answer.status);
      return answer.arrayBuffer();
    }).then(function (data) { decode(data, function (sound) { sounds[name] = sound; done(); }, failed); }).catch(failed);
  }
  // The murmur first; the reactions one after the other once it is there.
  function loadAll() {
    if (loading || tries >= 3) return;
    loading = true; tries++;
    var names = ['murmur'].concat(REACTIONS.cheer.files, REACTIONS.groan.files, REACTIONS.roar.files).filter(function (name) { return !sounds[name]; });
    (function next() {
      var name = names.shift();
      if (!name) { loading = false; return; }
      load(name, function () { if (name === 'murmur') update(); next(); }, function () { loading = false; });
    })();
  }

  function glide(gain, to, seconds, wait) {
    var now = context.currentTime + (wait || 0);
    if (!wait) { gain.cancelScheduledValues(now); gain.setValueAtTime(gain.value, now); }
    gain.setTargetAtTime(to, now, seconds / 4);
  }
  function fadeTo(volume, seconds) { aim = volume; glide(master.gain, volume / MURMUR, seconds); }
  // Starting the sound system can hold up a slow phone for half a second, so that happens while the drill still opens.
  function open() { if (!context) context = new Live({ latencyHint: 'interactive' }); }
  function begin() {
    open();
    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    mood = context.createGain();
    mood.connect(master);
    var swell = context.createGain();
    swell.gain.value = 0.78; // two loops together are a little louder than one
    swell.connect(mood);
    // The crowd slowly gets louder and calmer again; two speeds, so there is no beat to it.
    [[0.047, 0.13], [0.081, 0.09]].forEach(function (wave) {
      var slow = context.createOscillator(), depth = context.createGain();
      slow.frequency.value = wave[0]; depth.gain.value = wave[1];
      slow.connect(depth); depth.connect(swell.gain); slow.start();
    });
    // Two loops of different length, so it does not repeat in the same way for a long time.
    [[1, 0, 1], [0.93, 19, 0.8]].forEach(function (part) {
      var player = context.createBufferSource(), gain = context.createGain();
      player.buffer = sounds.murmur; player.loop = true; player.loopStart = LOOP[0]; player.loopEnd = LOOP[1];
      player.playbackRate.value = part[0]; gain.gain.value = part[2];
      player.connect(gain); gain.connect(swell); player.start(0, LOOP[0] + part[1]);
    });
    fadeTo(level(), 2.5);
  }
  // Brings the crowd to what is chosen now: loaded if it is missing, resumed after a pause, silent when it is off.
  function update() {
    try {
      var on = level() > 0 && !document.hidden;
      if (!on) { if (context && context.state === 'running') context.suspend(); return; }
      open();
      if (!sounds.murmur) { loadAll(); if (context.state !== 'running') context.resume(); return; }
      if (!master) begin();
      else if (aim !== level()) fadeTo(level(), 0.6); // changed in Settings meanwhile (another tab, or back to this page)
      if (context.state !== 'running') context.resume();
    } catch (e) { /* no crowd: the drill does not need it */ }
  }
  function wake() { if (!master || context.state !== 'running') update(); }

  // The stands answer to a play. Returns whether that can be heard.
  function react(kind) {
    var reaction = REACTIONS[kind];
    if (!reaction || !master || context.state !== 'running' || level() === 0) return false;
    try {
      var choice = reaction.files.filter(function (name) { return sounds[name] && (name !== last || reaction.files.length === 1); });
      if (!choice.length) return false;
      var now = context.currentTime;
      // A touchdown is not cut short by a smaller cheer, and the same play is not answered twice.
      if (playing && now < playing.began + (playing.kind === kind ? 2.5 : playing.weight > reaction.weight ? 5 : 0)) return true;
      if (playing) glide(playing.gain.gain, 0, 0.8);
      var name = choice[Math.floor(Math.random() * choice.length)], player = context.createBufferSource(), gain = context.createGain();
      player.buffer = sounds[name];
      player.playbackRate.value = 0.95 + Math.random() * 0.1; // never twice exactly the same
      gain.gain.value = reaction.volume;
      player.connect(gain); gain.connect(master); player.start();
      last = name;
      playing = { kind: kind, gain: gain, weight: reaction.weight, began: now };
      glide(mood.gain, reaction.after, 2);
      glide(mood.gain, 1, 10, 6);
      return true;
    } catch (e) { return false; }
  }

  onTap(wake);
  document.addEventListener('visibilitychange', update);
  window.addEventListener('pagehide', function () { try { if (context) context.suspend(); } catch (e) {} });
  window.addEventListener('pageshow', function (event) { if (event.persisted) update(); });
  // Changed in Settings in another tab.
  window.addEventListener('storage', function (event) {
    if (event.key === KEY || event.key === SOUND) update();
  });
  window.qbCrowd = { wake: wake, react: react, level: level, state: function () { return master ? context.state : loading ? 'loading' : 'none'; } };

  // The files are fetched a moment after the drill is there, so they do not slow it down.
  function soon() {
    setTimeout(function () { try { if (level() > 0) open(); } catch (e) {} }, 50);
    setTimeout(function () { if (level() > 0) loadAll(); }, 800);
  }
  if (document.readyState === 'complete') soon(); else window.addEventListener('load', soon);
})();
