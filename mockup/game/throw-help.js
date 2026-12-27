// Throw help for the 3D Read & Throw view: how much the game helps to place the ball. The player still
// chooses the receiver, the moment and the kind of pass; the help only steadies the hand. It draws the
// landing spot toward the place where the receiver being aimed at will be when the ball comes down, and
// says nothing about whether he is open. Aiming clearly to one side of him is a choice, not a shaky hand:
// the ball then goes to that side of him, inside or outside, as far as the player aimed (SIDE). With the help off, throws work as they did before it existed.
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
  // Yards to the side of a receiver: up to "free" (or "hand" degrees, on a long throw) is still aiming at him, "more" yards
  // further out all of it is meant, and more than "most" is never kept.
  var SIDE = { free: 0.5, hand: 2, more: 0.8, most: 2.5 };
  function meant(yards, distance) {
    var far = Math.abs(yards), free = Math.max(SIDE.free, distance * SIDE.hand * Math.PI / 180), t = clamp01((far - free) / SIDE.more);
    return (yards < 0 ? -1 : 1) * Math.min(SIDE.most, far) * t * t * (3 - 2 * t);
  }
  var clamp01 = function (v) { return Math.max(0, Math.min(1, v)); };

  // heading: where the player looks (radians). distance: the charge so far, in yards.
  // spots: one per receiver, { id, heading, distance, look }: the throw that would reach him if the ball
  // left now, and the direction he is in now. Looking at him or anywhere up to that spot counts as aiming
  // at him; beyond that, the ball is meant to go to that side of him. Returns the throw to make, the receiver
  // it is drawn to (or null), side, how many yards beside his spot it is meant to go (to the left is more than
  // 0, like the heading), and ideal, the distance that reaches the receiver the player is looking at (or null).
  function assist(heading, distance, spots, name) {
    var L = LEVELS[name || get()], best = null, looking = null;
    if (L.reach) spots.forEach(function (s) {
      var lo = Math.min(s.heading, s.look), hi = Math.max(s.heading, s.look);
      var past = heading > hi ? heading - hi : heading < lo ? heading - lo : 0, off = Math.abs(past) * 180 / Math.PI;
      // Beside him, as far as a ball is ever placed, the player is still throwing to him: on a short throw that is a wide angle.
      var full = Math.max(L.full, SIDE.most / s.distance * 180 / Math.PI), facing = clamp01((full + L.none - L.full - off) / (L.none - L.full));
      if (!facing) return;
      var gap = Math.abs(distance - s.distance);
      if (!looking || off + gap * 0.3 < looking.cost) looking = { cost: off + gap * 0.3, ideal: s.distance };
      var near = clamp01(1 - Math.pow(gap / L.reach, 4));
      // Between two receivers, the one looked at more directly counts more.
      var worth = near * facing * (1 - Math.min(30, off) * 0.01);
      if (worth > 0 && (!best || worth > best.worth)) best = { s: s, worth: worth, pull: near * facing, side: meant(past * s.distance, s.distance) };
    });
    var ideal = looking ? looking.ideal : null;
    if (!best) return { heading: heading, distance: distance, id: null, side: 0, ideal: ideal };
    return {
      heading: heading + (best.s.heading + best.side / best.s.distance - heading) * L.steer * best.pull,
      distance: distance + (best.s.distance - distance) * L.hold * best.pull,
      id: best.s.id, side: best.side, ideal: ideal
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
