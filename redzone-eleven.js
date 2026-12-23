/* QB Sense VR: 11v11 Red-Zone Decisions in 2D, played out before the snap. Load it after redzone-sim.html's own
   script, flag-football.js and eleven-cover.js. In 5v5 and 7v7 it does nothing: those reps are already played out.

   Until 2026-12-17 each receiver was drawn "covered" or "open" at random by route type and coverage, and one
   red dot per receiver walked toward him if he was covered. Now seven defenders line up for the called
   coverage (eleven-cover.js, shared with Progression Reads), each does one job (a man, a zone, or rush), they
   play the rep with the same rules as the 5v5 and 7v7 drills (QBFlag.rep2d in flag-football.js), and who is
   open follows from where they end up. Deep zones stop at the back of the end zone. The front four still rush
   as one "R", as before. */
(function () {
  'use strict';
  if (window.QBFlag && window.QBFlag.on) return;
  if (!/redzone-sim\.html$/.test(location.pathname)) return;
  if (typeof startRep !== 'function' || typeof rpos !== 'function' || !window.QBFlag || !QBFlag.rep2d || !window.QBEleven) return;
  var X0 = 320, SXY = 12;
  function view() { return { x0: X0, sx: SXY, py: PX }; }

  // The 3D drills' other two red-zone coverages, in the menu and in "Random" (Prevent is not played inside the 20).
  function addCoverages() {
    // The drill's own setup still looks the coverage up in its old chance table before the rep is played out here.
    if (typeof PROB !== 'undefined') { PROB['Cover 3 Rotate'] = PROB['Cover 3 Rotate'] || PROB['Cover 3']; PROB['Corner Blitz'] = PROB['Corner Blitz'] || PROB['Fire Zone'] || PROB['Cover 3']; }
    if (typeof ALLCOV !== 'undefined') ['Cover 3 Rotate', 'Corner Blitz'].forEach(function (name) { if (ALLCOV.indexOf(name) < 0) ALLCOV.push(name); });
  }
  ['Cover 3 Rotate', 'Corner Blitz'].forEach(function (name) {
    var menu = document.getElementById('cov');
    if (menu && ![].some.call(menu.options, function (o) { return o.text === name; })) { var o = document.createElement('option'); o.textContent = name; menu.appendChild(o); }
  });

  // The receivers in yards: x right of the ball, d past the line (a back is behind it). In the user's own plays they are not
  // always drawn where they stand, so those say it themselves (cfg.off).
  function receivers() { return cfg.sx.map(function (x, i) { return { id: 'R' + i, x: (x - X0) / SXY, d: -(cfg.off ? cfg.off[i] : cfg.sy[i] / PX) }; }); }
  function build() {
    // Near the goal line every deep zone stops at the back of the end zone.
    var floor = st.d + 8, tight = st.d <= 12 ? Math.max(0.55, Math.min(1, 0.45 + st.d * 0.045)) : 1;
    // The routes here are drawn short for the small field, so a deep defender plays just over the deepest
    // route on this play, not at a full-field depth behind all of them.
    var reach = Math.max.apply(null, cfg.sx.map(function (_, i) { var a = pts(i); return Math.max.apply(null, a.map(function (q) { return (st.los - q[1]) / PX; })); }));
    floor = Math.min(floor, reach + 1.5);
    return QBEleven.build(st.cvg, receivers(), { floor: floor, tight: tight });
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
    // A fade, corner or post with a deep defender over the top is covered (eleven-cover.js).
    var ends = cfg.sx.map(function (_, j) { var q = rpos(j, 1); return { x: (q.x - X0) / SXY, d: (st.los - q.y) / PX, vertical: (cfg.kinds ? cfg.kinds[j] : CLS[cfg.lab[j]]) === 'V' }; });
    QBEleven.overTop(st.built11, st.rep11.frames[st.rep11.frames.length - 1], ends, st.cov);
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
