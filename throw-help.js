// Throw help for the 3D Read & Throw view: how much the game helps to place the ball. The player still
// chooses the receiver, the moment and the kind of pass; the help only steadies the hand. It draws the
// landing spot toward the place where the receiver being aimed at will be when the ball comes down, and
// says nothing about whether he is open. With the help off, throws work as they did before it existed.
// It starts on Strong; a player changes it in Settings on the home screen (settings-panel.js), which saves
// it in this browser (qbsense_throw_help_level). The drills have no menu for it any more.
// A page adds <script src="throw-help.js"></script> and an empty element with data-throw-help where the
// menu goes.
(function () {
  // The choice used to be saved under this key; it is no longer read, so clear it.
  try { localStorage.removeItem('qbsense_throw_help'); } catch (e) {}
  // seconds: a full charge, from the shortest throw to the longest. reach: how close the landing spot
  // has to be to the receiver's, in yards, for the help to act. hold: how much of the distance error it
  // takes away there. steer: the same for the direction. full / none: how far off the receiver the player
  // may look, in degrees, with all of the help and before it is gone.
  var LEVELS = {
    strong: { label: 'Strong', seconds: 1.4, reach: 11, hold: 0.95, steer: 0.95, full: 4, none: 10 },
    normal: { label: 'Normal', seconds: 1.4, reach: 8.5, hold: 0.78, steer: 0.7, full: 2.5, none: 7 },
    off: { label: 'Off (expert)', seconds: 1.5 * (60 - 5) / (45 - 5), reach: 0, hold: 0, steer: 0, full: 0, none: 0 }
  };
  // Set in Settings on the home screen (settings-panel.js) since 2026-12-19; Strong until the player picks.
  var level = 'strong';
  try { var saved = localStorage.getItem('qbsense_throw_help_level'); if (saved === 'normal' || saved === 'off') level = saved; } catch (e) {}
  function get() { return level; }
  function set(v) {
    if (!Object.prototype.hasOwnProperty.call(LEVELS, v)) return;
    level = v;
  }
  var clamp01 = function (v) { return Math.max(0, Math.min(1, v)); };

  // heading: where the player looks (radians). distance: the charge so far, in yards.
  // spots: one per receiver, { id, heading, distance, look }: the throw that would reach him if the ball
  // left now, and the direction he is in now. Looking at him or anywhere up to that spot counts as aiming
  // at him. Returns the throw to make, the receiver it is drawn to (or null), and ideal, the distance
  // that reaches the receiver the player is looking at (or null).
  function assist(heading, distance, spots, name) {
    var L = LEVELS[name || get()], best = null, looking = null;
    if (L.reach) spots.forEach(function (s) {
      var lo = Math.min(s.heading, s.look), hi = Math.max(s.heading, s.look);
      var off = Math.max(0, lo - heading, heading - hi) * 180 / Math.PI;
      var facing = clamp01((L.none - off) / (L.none - L.full));
      if (!facing) return;
      var gap = Math.abs(distance - s.distance);
      if (!looking || off + gap * 0.3 < looking.cost) looking = { cost: off + gap * 0.3, ideal: s.distance };
      var near = clamp01(1 - Math.pow(gap / L.reach, 4));
      if (near * facing > 0 && (!best || near * facing > best.pull)) best = { s: s, pull: near * facing };
    });
    var ideal = looking ? looking.ideal : null;
    if (!best) return { heading: heading, distance: distance, id: null, ideal: ideal };
    return {
      heading: heading + (best.s.heading - heading) * L.steer * best.pull,
      distance: distance + (best.s.distance - distance) * L.hold * best.pull,
      id: best.s.id, ideal: ideal
    };
  }

  window.qbThrowHelp = { LEVELS: LEVELS, get: get, set: set, assist: assist, seconds: function () { return LEVELS[get()].seconds; } };

  function mount() {
    var slot = document.querySelector('[data-throw-help]');
    if (!slot) return;
    slot.innerHTML = '<label for="throwHelp">Throw help:</label> <select id="throwHelp" title="How much the game helps to place the ball">' +
      Object.keys(LEVELS).map(function (k) { return '<option value="' + k + '">' + LEVELS[k].label + '</option>'; }).join('') + '</select>';
    var menu = slot.querySelector('select');
    menu.value = get();
    menu.addEventListener('change', function () {
      set(menu.value);
      menu.blur(); // so that Space snaps the ball instead of opening the menu again
      if (window.qbTrack) window.qbTrack('throw_help_set', { value: menu.value });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
