/* QB Sense VR: the 18 coverages of the 3D drills as seven defenders with one job each, for the 11v11 2D drills
   that play their reps out with QBFlag.rep2d (flag-football.js): Red-Zone Decisions and Progression Reads.
   Load it before redzone-eleven.js or progression-eleven.js.

   QBEleven.build(coverage, receivers, options) lines the defense up against the receivers ([{ id, x, d }] in
   yards: x right of the ball, d past the line; a back is behind it) and returns { back, jobs, rushers }.
   options: floor (the deepest a defender plays, e.g. the back of the end zone) and tight (0-1, how much the
   deep zones are pulled up near the goal line). QBEleven.overTop marks a vertical route covered when a deep
   defender is on top of it. */
(function () {
  'use strict';
  var IDS = ['CB1', 'CB2', 'Nickel', 'SS', 'LB2', 'LB1', 'FS'];
  // Jobs, in the form flag-football.js plays them (yards from the ball, strong side to the left).
  function man(target) { return { type: 'man', target: target, delay: 0.3, speed: 7.3, inside: 1 }; }
  function deep(x, d, half) { return { type: 'zone', x: x, d: d, speed: 7, delay: 0.12, deep: true, half: half, reach: 7 }; }
  function under(x, d, half, carry) { return { type: 'zone', x: x, d: d, speed: 6.3, delay: 0.15, deep: false, half: half, reach: 5, carry: !!carry }; }
  function rush(x) { return { type: 'rush', via: [x * 0.5, 1.2] }; }

  // Each coverage: who plays man (in this order, on the widest receivers first, the back last), the zones of
  // the others ([deep or under, x, depth, half width, carry]), who rushes (and from where), where a disguise
  // lines up before the snap, and how far off a man defender presses.
  var COVER = {
    Man: { men: ['CB1', 'CB2', 'Nickel', 'LB2', 'LB1'], press: 1.5, zones: { FS: ['deep', -11, 14, 14], SS: ['deep', 11, 14, 14] } },
    'Cover 0': { men: ['CB1', 'CB2', 'Nickel', 'SS', 'FS'], press: 2, rush: ['LB1', 'LB2'] },
    'Cover 1': { men: ['CB1', 'CB2', 'Nickel', 'SS', 'LB1'], press: 3, zones: { FS: ['deep', 0, 15, 18], LB2: ['under', 0, 6, 6] } },
    'Cover 1 Robber': { men: ['CB1', 'CB2', 'Nickel', 'LB2', 'LB1'], press: 3, zones: { FS: ['deep', 0, 15, 18], SS: ['under', 0, 9, 7] } },
    'Cover 2 Man': { men: ['CB1', 'CB2', 'Nickel', 'LB2', 'LB1'], press: 2, zones: { FS: ['deep', -11, 14, 14], SS: ['deep', 11, 14, 14] } },
    'Cover 2': { zones: { CB1: ['under', -18, 4, 6], CB2: ['under', 18, 4, 6], FS: ['deep', -11, 14, 14], SS: ['deep', 11, 14, 14], Nickel: ['under', -10, 8, 5], LB1: ['under', -2, 8, 4.5], LB2: ['under', 6, 8, 5] } },
    'Tampa 2': { zones: { CB1: ['under', -18, 4, 6], CB2: ['under', 18, 4, 6], FS: ['deep', -11, 14, 14], SS: ['deep', 11, 14, 14], Nickel: ['under', -11, 8, 5], LB1: ['under', 5, 8, 5], LB2: ['deep', 0, 15, 5] }, start: { LB2: [0, 6] } },
    'Cover 3': { zones: { CB1: ['deep', -16, 14, 9], CB2: ['deep', 16, 14, 9], FS: ['deep', 0, 15, 8], Nickel: ['under', -17, 5, 6], SS: ['under', -7, 8, 5], LB1: ['under', 2, 8, 5], LB2: ['under', 15, 5, 6] } },
    // Cloud: the corner to the weak side sits in the flat and the safety behind him takes his deep third.
    'Cover 3 Cloud': { zones: { CB1: ['deep', -16, 14, 9], FS: ['deep', 0, 15, 8], SS: ['deep', 16, 14, 9], CB2: ['under', 18, 4, 6], Nickel: ['under', -17, 5, 6], LB1: ['under', -5, 8, 5], LB2: ['under', 5, 8, 5] } },
    'Cover 3 Match': { zones: { CB1: ['deep', -16, 14, 9], CB2: ['deep', 16, 14, 9], FS: ['deep', 0, 15, 8], Nickel: ['under', -15, 6, 6, true], SS: ['under', -6, 8, 5, true], LB1: ['under', 3, 8, 5], LB2: ['under', 15, 6, 6, true] } },
    // Cover 3 Rotate: two safeties deep before the snap; at the snap one comes down to the curl and flat on his side
    // and the other takes the deep middle.
    'Cover 3 Rotate': { start: { FS: [-9, 13], SS: [9, 13] }, zones: { CB1: ['deep', -16, 14, 9], CB2: ['deep', 16, 14, 9], FS: ['deep', 0, 15, 8], SS: ['under', 14, 5, 7], Nickel: ['under', -17, 5, 6], LB1: ['under', -5, 8, 5], LB2: ['under', 4, 8, 5] } },
    'Cover 4': { zones: { CB1: ['deep', -18, 13, 6.5], FS: ['deep', -6, 14, 6], SS: ['deep', 6, 14, 6], CB2: ['deep', 18, 13, 6.5], Nickel: ['under', -15, 5, 6], LB1: ['under', -3, 8, 5], LB2: ['under', 8, 7, 6] } },
    'Cover 4 Palms': { zones: { CB1: ['deep', -18, 12, 6.5], FS: ['deep', -8, 11, 6, true], SS: ['deep', 8, 11, 6, true], CB2: ['deep', 18, 12, 6.5], Nickel: ['under', -16, 5, 6], LB1: ['under', -3, 8, 5], LB2: ['under', 8, 7, 6] } },
    // Cover 6: quarters to the strong side, Cover 2 (corner in the flat, safety deep half) to the weak side.
    'Cover 6': { zones: { CB1: ['deep', -18, 13, 6.5], FS: ['deep', -6, 14, 6], SS: ['deep', 11, 14, 14], CB2: ['under', 18, 4, 6], Nickel: ['under', -15, 6, 6], LB1: ['under', -3, 8, 5], LB2: ['under', 5, 8, 5] } },
    // Prevent: four very deep, three keeping everything in front of them.
    Prevent: { zones: { CB1: ['deep', -19, 22, 7], CB2: ['deep', 19, 22, 7], FS: ['deep', -7, 25, 7], SS: ['deep', 7, 25, 7], Nickel: ['under', -15, 11, 8], LB1: ['under', -2, 12, 7], LB2: ['under', 11, 11, 7] } },
    'Fire Zone': { rush: ['LB2'], rushAt: { LB2: [2.5, 4] }, zones: { CB1: ['deep', -16, 14, 9], FS: ['deep', 0, 15, 8], CB2: ['deep', 16, 14, 9], Nickel: ['under', -17, 5, 6], LB1: ['under', -3, 8, 6], SS: ['under', 13, 6, 7] } },
    // Simulated pressure: a linebacker rushes and the end on his side drops for him, so only four rush; four deep
    // behind three under.
    'Simulated Blitz': { rush: ['LB1'], drop: true, start: { DE: [-3.6, 1] }, zones: { CB1: ['deep', -18, 13, 7], FS: ['deep', -7, 14, 7], SS: ['deep', 7, 14, 7], CB2: ['deep', 18, 13, 7], Nickel: ['under', -14, 6, 6], DE: ['under', -4, 5, 5], LB2: ['under', 6, 7, 6] } },
    // Corner Blitz: the strong-side corner comes off the edge (five rush) and the safety on his side takes his deep third.
    'Corner Blitz': { rush: ['CB1'], rushAt: { CB1: [-14, 3] }, zones: { SS: ['deep', -16, 14, 9], FS: ['deep', 0, 15, 8], CB2: ['deep', 16, 14, 9], Nickel: ['under', -15, 6, 6], LB1: ['under', -4, 8, 5], LB2: ['under', 6, 8, 6] } }
  };
  var NAMES = ['Man', 'Cover 0', 'Cover 1', 'Cover 2', 'Tampa 2', 'Cover 3', 'Cover 3 Cloud', 'Cover 4', 'Cover 2 Man', 'Cover 3 Match',
    'Cover 6', 'Cover 4 Palms', 'Fire Zone', 'Simulated Blitz', 'Cover 3 Rotate', 'Cover 1 Robber', 'Corner Blitz', 'Prevent'];

  function build(coverage, rec, options) {
    options = options || {};
    var c = COVER[coverage] || COVER['Cover 2'], back = {}, jobs = {}, floor = options.floor || 40, tight = options.tight || 1;
    // The side with more receivers on the line is the strong side; the coverage is drawn strong left.
    var wide = rec.filter(function (r) { return r.d > -2; }), s = wide.filter(function (r) { return r.x > 0; }).length > wide.filter(function (r) { return r.x < 0; }).length ? -1 : 1;
    // Man: the corners take the widest man on their side, then the others go to the rest, the back last.
    var left = (c.men || []).slice(), order = rec.slice().sort(function (a, b) { return (a.d < -2) - (b.d < -2) || Math.abs(b.x) - Math.abs(a.x); });
    order.forEach(function (r) {
      if (!left.length) return;
      var id = null;
      if (r.d > -2 && left.indexOf('CB1') >= 0 && r.x * s < 0 && Math.abs(r.x) > 6) id = 'CB1';
      else if (r.d > -2 && left.indexOf('CB2') >= 0 && r.x * s > 0 && Math.abs(r.x) > 6) id = 'CB2';
      else id = left.filter(function (k) { return k !== 'CB1' && k !== 'CB2'; })[0] || left[0];
      left.splice(left.indexOf(id), 1);
      jobs[id] = man(r.id);
      back[id] = [r.x + (r.x < 0 ? 0.8 : -0.8), Math.max(1, Math.min(c.press || 3, floor)) + (r.d < -2 ? 4 : 0)];
    });
    // Man defenders left over (fewer receivers than men) sit in the middle.
    left.forEach(function (id, k) { var x = left.length < 2 ? 4 * s : [-5, 5, 0][k] || 0; jobs[id] = under(x, 5, 6); back[id] = [x * 0.8, 4.5]; });
    Object.keys(c.zones || {}).forEach(function (id) {
      var z = c.zones[id], x = z[1] * s, d = z[0] === 'deep' ? Math.min(Math.max(6, z[2] * tight), floor) : Math.min(z[2], floor - 2);
      jobs[id] = z[0] === 'deep' ? deep(x, d, z[3]) : under(x, d, z[3], z[4]);
      back[id] = [x * 0.85, z[0] === 'deep' ? Math.min(d - 2, floor) : Math.max(3, d - 3)];
      // A corner lines up across from the widest man on his side: 5 yards off when he has the flat, 7 when he has a deep
      // third or quarter (12 in Prevent), and gets to his zone from there.
      var out = /^CB/.test(id) && wide.filter(function (r) { return r.x * x > 0 && Math.abs(r.x) > 7; }).sort(function (a, b) { return Math.abs(b.x) - Math.abs(a.x); })[0];
      if (out) back[id] = [out.x + (z[0] === 'deep' ? -0.8 : 0.8) * (x < 0 ? -1 : 1), Math.min(floor, coverage === 'Prevent' ? 12 : z[0] === 'deep' ? 7 : 5)];
    });
    (c.rush || []).forEach(function (id, k) {
      var at = (c.rushAt || {})[id], x = at ? at[0] * s : (k ? 2.5 : -2.5) * s;
      jobs[id] = rush(x); back[id] = at ? [x, at[1]] : [x, 4];
    });
    // Where a disguise lines up before the snap.
    Object.keys(c.start || {}).forEach(function (id) { back[id] = [c.start[id][0] * s, Math.min(c.start[id][1], floor)]; });
    IDS.forEach(function (id) { if (!jobs[id]) { jobs[id] = under(0, 7, 6); back[id] = [0, 6]; } });
    // Nobody lines up on top of a teammate.
    var ids = Object.keys(back);
    for (var pass = 0; pass < 3; pass++) ids.forEach(function (a, i) {
      ids.slice(i + 1).forEach(function (b) { if (Math.hypot(back[a][0] - back[b][0], back[a][1] - back[b][1]) < 1.4) back[b][1] += 1.4; });
    });
    // drop: the side (-1 left, 1 right) whose defensive end does not rush.
    var blitzers = (c.rush || []).length - (c.drop ? 1 : 0);
    // Palms: on each side the corner reads the second man. If he breaks out short, the corner jumps him and the safety
    // takes the widest one (played out in flag-football.js).
    var palms = coverage !== 'Cover 4 Palms' ? null : [-1, 1].map(function (n) {
      var men = wide.filter(function (r) { return r.x * n > 0; }).sort(function (a, b) { return Math.abs(b.x) - Math.abs(a.x); });
      return men.length > 1 ? { side: n, one: men[0].id, two: men[1].id, cb: n * s < 0 ? 'CB1' : 'CB2', safety: n * s < 0 ? 'FS' : 'SS' } : null;
    }).filter(Boolean);
    return { back: back, jobs: jobs, palms: palms, rushers: blitzers + 4, blitzers: blitzers, drop: c.drop ? -s : 0 };
  }
  // A fade, go, corner, post or seam with a deep defender on top of it (within 4 yards across, up to 6 yards
  // deeper) is covered, however many yards there are between them: the ball has to go over him.
  // ends: [{ x, d, vertical }] in yards, where each receiver ends up; frame: the defenders there, in yards.
  function overTop(built, frame, ends, cov) {
    ends.forEach(function (e, j) {
      if (!e.vertical || cov[j]) return;
      Object.keys(built.jobs).forEach(function (id) {
        var job = built.jobs[id];
        if (job.type === 'zone' && job.deep && Math.abs(frame[id][0] - e.x) <= 4 && frame[id][1] >= e.d - 0.5 && frame[id][1] - e.d <= 6) cov[j] = true;
      });
    });
    return cov;
  }
  window.QBEleven = { COVER: COVER, NAMES: NAMES, build: build, overTop: overTop };
})();
