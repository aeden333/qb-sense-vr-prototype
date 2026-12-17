/* QB Sense VR: 11v11 Red-Zone Decisions in 2D, played out before the snap. Load it after redzone-sim.html's own
   script and flag-football.js. In 5v5 and 7v7 it does nothing: those reps are already played out there.

   Until 2026-12-17 each receiver was drawn "covered" or "open" at random by route type and coverage, and one
   red dot per receiver walked toward him if he was covered. Now seven defenders line up for the called
   coverage, each does one job (a man, a zone, or rush), they play the rep with the same rules as the 5v5 and
   7v7 drills (QBFlag.rep2d in flag-football.js), and who is open follows from where they end up. Deep zones
   stop at the back of the end zone. The front four still rush as one "R", as before. */
(function () {
  'use strict';
  if (window.QBFlag && window.QBFlag.on) return;
  if (!/redzone-sim\.html$/.test(location.pathname)) return;
  if (typeof startRep !== 'function' || typeof rpos !== 'function' || !window.QBFlag || !QBFlag.rep2d) return;
  var X0 = 320, SXY = 12, IDS = ['CB1', 'CB2', 'Nickel', 'SS', 'LB2', 'LB1', 'FS'];
  function view() { return { x0: X0, sx: SXY, py: PX }; }

  // Jobs, in the form flag-football.js plays them (yards from the ball, strong side to the left).
  function man(target) { return { type: 'man', target: target, delay: 0.3, speed: 7.3, inside: 1 }; }
  function deep(x, d, half) { return { type: 'zone', x: x, d: d, speed: 7, delay: 0.12, deep: true, half: half, reach: 7 }; }
  function under(x, d, half, carry) { return { type: 'zone', x: x, d: d, speed: 6.3, delay: 0.15, deep: false, half: half, reach: 5, carry: !!carry }; }
  function rush(x) { return { type: 'rush', via: [x * 0.5, 1.2] }; }

  // Each coverage: who plays man (in this order, on the widest receivers first, the back last), the zones of
  // the others ([x, depth, half width, carry]), who rushes, and where the zone players line up. A man defender
  // lines up over his man ("press": how far off).
  var COVER = {
    Man: { men: ['CB1', 'CB2', 'Nickel', 'LB2', 'LB1'], press: 1.5, zones: { FS: ['deep', -9, 14, 13], SS: ['deep', 9, 14, 13] } },
    'Cover 0': { men: ['CB1', 'CB2', 'Nickel', 'SS', 'FS'], press: 2, rush: ['LB1', 'LB2'] },
    'Cover 1': { men: ['CB1', 'CB2', 'Nickel', 'SS', 'LB1'], press: 3, zones: { FS: ['deep', 0, 15, 18], LB2: ['under', 0, 6, 6] } },
    'Cover 1 Robber': { men: ['CB1', 'CB2', 'Nickel', 'LB2', 'LB1'], press: 3, zones: { FS: ['deep', 0, 15, 18], SS: ['under', 0, 9, 7] } },
    'Cover 2 Man': { men: ['CB1', 'CB2', 'Nickel', 'LB2', 'LB1'], press: 2, zones: { FS: ['deep', -9, 14, 13], SS: ['deep', 9, 14, 13] } },
    'Cover 2': { zones: { CB1: ['under', -18, 4, 6], CB2: ['under', 18, 4, 6], FS: ['deep', -9, 14, 13], SS: ['deep', 9, 14, 13], Nickel: ['under', -10, 8, 5], LB1: ['under', -2, 8, 4.5], LB2: ['under', 6, 8, 5] } },
    'Cover 3': { zones: { CB1: ['deep', -16, 14, 9], CB2: ['deep', 16, 14, 9], FS: ['deep', 0, 15, 8], Nickel: ['under', -17, 5, 6], SS: ['under', -7, 8, 5], LB1: ['under', 2, 8, 5], LB2: ['under', 15, 5, 6] } },
    'Cover 3 Match': { zones: { CB1: ['deep', -16, 14, 9], CB2: ['deep', 16, 14, 9], FS: ['deep', 0, 15, 8], Nickel: ['under', -15, 6, 6, true], SS: ['under', -6, 8, 5, true], LB1: ['under', 3, 8, 5], LB2: ['under', 15, 6, 6, true] } },
    'Cover 4': { zones: { CB1: ['deep', -18, 13, 6.5], FS: ['deep', -6, 14, 6], SS: ['deep', 6, 14, 6], CB2: ['deep', 18, 13, 6.5], Nickel: ['under', -15, 5, 6], LB1: ['under', -3, 8, 5], LB2: ['under', 8, 7, 6] } },
    'Cover 4 Palms': { zones: { CB1: ['deep', -18, 12, 6.5], FS: ['deep', -8, 11, 6, true], SS: ['deep', 8, 11, 6, true], CB2: ['deep', 18, 12, 6.5], Nickel: ['under', -16, 5, 6], LB1: ['under', -3, 8, 5], LB2: ['under', 8, 7, 6] } },
    'Fire Zone': { rush: ['LB2'], zones: { CB1: ['deep', -16, 14, 9], FS: ['deep', 0, 15, 8], CB2: ['deep', 16, 14, 9], Nickel: ['under', -17, 5, 6], LB1: ['under', -3, 8, 6], SS: ['under', 13, 6, 7] } },
    'Tampa 2': { zones: { CB1: ['under', -18, 4, 6], CB2: ['under', 18, 4, 6], FS: ['deep', -10, 14, 12], SS: ['deep', 10, 14, 12], Nickel: ['under', -11, 8, 5], LB1: ['under', 5, 8, 5], LB2: ['under', 0, 9, 4.5, true] } },
    // Cloud: the corner to the weak side sits in the flat and the safety behind him takes his deep third.
    'Cover 3 Cloud': { zones: { CB1: ['deep', -16, 14, 9], FS: ['deep', 0, 15, 8], SS: ['deep', 16, 14, 9], CB2: ['under', 18, 4, 6], Nickel: ['under', -17, 5, 6], LB1: ['under', -5, 8, 5], LB2: ['under', 5, 8, 5] } },
    // Cover 6: quarters to the strong side, Cover 2 (corner in the flat, safety deep half) to the weak side.
    'Cover 6': { zones: { CB1: ['deep', -18, 13, 6.5], FS: ['deep', -6, 14, 6], SS: ['deep', 10, 14, 12], CB2: ['under', 18, 4, 6], Nickel: ['under', -15, 6, 6], LB1: ['under', -3, 8, 5], LB2: ['under', 5, 8, 5] } },
    // Simulated pressure: one linebacker rushes, the other drops; four deep behind three under.
    'Simulated Blitz': { rush: ['LB1'], zones: { CB1: ['deep', -18, 13, 7], FS: ['deep', -7, 14, 7], SS: ['deep', 7, 14, 7], CB2: ['deep', 18, 13, 7], Nickel: ['under', -13, 6, 7], LB2: ['under', 4, 7, 6] } },
    // Cover 3 Rotate: two safeties deep before the snap; at the snap one spins down to a curl zone and the other
    // takes the deep middle, as in the 3D drills.
    'Cover 3 Rotate': { start: { FS: [-9, 13], SS: [9, 13] }, zones: { CB1: ['deep', -16, 14, 9], CB2: ['deep', 16, 14, 9], FS: ['deep', 0, 15, 8], SS: ['under', 8, 8, 5], Nickel: ['under', -17, 5, 6], LB1: ['under', -4, 8, 5], LB2: ['under', 3, 8, 4.5] } },
    // Corner Blitz: the strong-side corner comes off the edge (five rush) and the safety on his side takes his deep third.
    'Corner Blitz': { rush: ['CB1'], rushAt: { CB1: [-14, 3] }, zones: { SS: ['deep', -16, 14, 9], FS: ['deep', 0, 15, 8], CB2: ['deep', 16, 14, 9], Nickel: ['under', -15, 6, 6], LB1: ['under', -4, 8, 5], LB2: ['under', 6, 8, 6] } }
  };
  // The 3D drills' other two red-zone coverages, in the menu and in "Random" (Prevent is not played inside the 20).
  function addCoverages() {
    // The drill's own setup still looks the coverage up in its old chance table before the rep is played out here.
    if (typeof PROB !== 'undefined') { PROB['Cover 3 Rotate'] = PROB['Cover 3 Rotate'] || PROB['Cover 3']; PROB['Corner Blitz'] = PROB['Corner Blitz'] || PROB['Fire Zone'] || PROB['Cover 3']; }
    if (typeof ALLCOV !== 'undefined') ['Cover 3 Rotate', 'Corner Blitz'].forEach(function (name) { if (ALLCOV.indexOf(name) < 0) ALLCOV.push(name); }); }
  ['Cover 3 Rotate', 'Corner Blitz'].forEach(function (name) {
    var menu = document.getElementById('cov');
    if (menu && ![].some.call(menu.options, function (o) { return o.text === name; })) { var o = document.createElement('option'); o.textContent = name; menu.appendChild(o); }
  });

  // The receivers in yards: x right of the ball, d past the line (a back is behind it).
  function receivers() { return cfg.sx.map(function (x, i) { return { id: 'R' + i, x: (x - X0) / SXY, d: -cfg.sy[i] / PX }; }); }
  function build() {
    var c = COVER[st.cvg] || COVER['Cover 2'], rec = receivers(), back = {}, jobs = {};
    // The side with more receivers on the line is the strong side; the coverage is drawn strong left.
    var wide = rec.filter(function (r) { return r.d > -2; }), s = wide.filter(function (r) { return r.x > 0; }).length > wide.filter(function (r) { return r.x < 0; }).length ? -1 : 1;
    // Near the goal line every deep zone stops at the back of the end zone.
    var floor = st.d + 8, tight = st.d <= 12 ? Math.max(0.55, Math.min(1, 0.45 + st.d * 0.045)) : 1;
    // The routes here are drawn short for the small field, so a deep defender plays just over the deepest
    // route on this play, not at a full-field depth behind all of them.
    var reach = Math.max.apply(null, cfg.sx.map(function (_, i) { var a = pts(i); return Math.max.apply(null, a.map(function (q) { return (st.los - q[1]) / PX; })); }));
    floor = Math.min(floor, reach + 1.5);
    // Man: the corners take the widest man on their side, then the others go to the rest, the back last.
    var left = (c.men || []).slice(), order = rec.slice().sort(function (a, b) { return (a.d < -2) - (b.d < -2) || Math.abs(b.x) - Math.abs(a.x); });
    order.forEach(function (r) {
      if (!left.length) return;
      var id = null;
      if (r.d > -2 && left.indexOf('CB1') >= 0 && r.x * s < 0 && Math.abs(r.x) > 10) id = 'CB1';
      else if (r.d > -2 && left.indexOf('CB2') >= 0 && r.x * s > 0 && Math.abs(r.x) > 10) id = 'CB2';
      else id = left.filter(function (k) { return k !== 'CB1' && k !== 'CB2'; })[0] || left[0];
      left.splice(left.indexOf(id), 1);
      jobs[id] = man(r.id);
      back[id] = [r.x + (r.x < 0 ? 0.8 : -0.8), Math.max(1, Math.min(c.press || 3, floor)) + (r.d < -2 ? 4 : 0)];
    });
    // Man defenders left over (fewer receivers than men) sit in the middle.
    left.forEach(function (id) { jobs[id] = under(0, 6, 6); back[id] = [0, 5]; });
    Object.keys(c.zones || {}).forEach(function (id) {
      var z = c.zones[id], x = z[1] * s, d = z[0] === 'deep' ? Math.min(Math.max(6, z[2] * tight), floor) : Math.min(z[2], floor - 2);
      jobs[id] = z[0] === 'deep' ? deep(x, d, z[3]) : under(x, d, z[3], z[4]);
      back[id] = [x * 0.85, z[0] === 'deep' ? Math.min(d - 2, floor) : Math.max(3, d - 3)];
    });
    (c.rush || []).forEach(function (id, k) {
      var at = (c.rushAt || {})[id], x = at ? at[0] * s : (k ? 2.5 : -2.5) * s;
      jobs[id] = rush(x); back[id] = at ? [x, at[1]] : [x, 4];
    });
    // Where a disguise lines up before the snap (strong side to the left).
    Object.keys(c.start || {}).forEach(function (id) { back[id] = [c.start[id][0] * s, Math.min(c.start[id][1], floor)]; });
    IDS.forEach(function (id) { if (!jobs[id]) { jobs[id] = under(0, 7, 6); back[id] = [0, 6]; } });
    // Nobody lines up on top of a teammate.
    var ids = Object.keys(back);
    for (var pass = 0; pass < 3; pass++) ids.forEach(function (a, i) {
      ids.slice(i + 1).forEach(function (b) { if (Math.hypot(back[a][0] - back[b][0], back[a][1] - back[b][1]) < 1.4) back[b][1] += 1.4; });
    });
    return { back: back, jobs: jobs, rushers: (c.rush || []).length + 4 };
  }

  // ---------------------------------------------------------------- The rep
  var baseStart = startRep;
  startRep = function () {
    // Another script sets the list after this file loads, so the two are added again before each rep.
    addCoverages();
    var out = baseStart.apply(this, arguments);
    if (threeD || !st.on) return out;
    st.built11 = build();
    var level = S.level || 1;
    st.rep11 = QBFlag.rep2d({ built: st.built11, view: view(), los: st.los, sharp: 0.55 + level * 0.02,
      recvAt: function (p) { return cfg.sx.map(function (_, j) { var q = rpos(j, p); return { id: 'R' + j, x: q.x, y: q.y }; }); } });
    st.cov = st.rep11.cov.slice();
    // A fade, corner or post with a deep defender on top of it (within 4 yards across, up to 6 yards deeper)
    // is covered, however many yards there are between them: the ball has to go over him.
    var F = st.rep11.frames[st.rep11.frames.length - 1];
    cfg.sx.forEach(function (_, j) {
      var kind = cfg.kinds ? cfg.kinds[j] : CLS[cfg.lab[j]];
      if (kind !== 'V' || st.cov[j]) return;
      var q = rpos(j, 1), x = (q.x - X0) / SXY, d = (st.los - q.y) / PX;
      Object.keys(st.built11.jobs).forEach(function (id) {
        var job = st.built11.jobs[id];
        if (job.type === 'zone' && job.deep && Math.abs(F[id][0] - x) <= 4 && F[id][1] >= d - 0.5 && F[id][1] - d <= 6) st.cov[j] = true;
      });
    });
    var has = st.cov.indexOf(false) >= 0;
    st.ans = has ? st.cov.indexOf(false) : (st.lane ? RUN : AWAY);
    st.rep11.for = cfg;
    return out;
  };

  // ---------------------------------------------------------------- Drawing
  function live() { return st.rep11 && st.rep11.for === cfg && (st.on || st.done); }
  function shown() {
    var el = elapsed(), p = cl(el / st.routeMs);
    return QBFlag.defense2d({ rep: st.rep11, view: view(), los: st.los, el: el, press: st.press, p: p, qb: { x: QB.x, y: QY() } });
  }
  // The drill's own per-receiver dots are not drawn; the real defenders are drawn on top.
  var baseDpos = dpos;
  dpos = function (i, p) {
    if (!live()) return baseDpos(i, p);
    var q = rpos(i, p), best = null;
    shown().shown.forEach(function (d) { if (d.rush) return; var g2 = Math.hypot((d.x - q.x) / SXY, (d.y - q.y) / PX); if (!best || g2 < best.g) best = { g: g2, x: d.x, y: d.y }; });
    return best ? { x: best.x, y: best.y } : baseDpos(i, p);
  };
  var baseDraw = draw;
  draw = function () {
    baseDraw.apply(this, arguments);
    if (live() && !threeD) QBFlag.drawDefense2d(g, shown());
  };
})();
