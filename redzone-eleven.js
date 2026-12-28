/* QB Sense VR: 11v11 Red-Zone Decisions in 2D, played out before the snap. Load it after redzone-sim.html's own
   script, flag-football.js and eleven-cover.js. In 5v5 and 7v7 it does nothing: those reps are already played out.

   Seven defenders line up for the called coverage (eleven-cover.js, shared with Progression Reads), each does one
   job (a man, a zone, or rush), they play the rep with the same rules as the 5v5 and 7v7 drills (QBFlag.rep2d in
   flag-football.js), and who is open follows from where they are when the ball leaves. Deep zones stop at the back
   of the end zone. The linemen and the front four are in front-2d.js. */
(function () {
  'use strict';
  if (window.QBFlag && window.QBFlag.on) return;
  if (!/redzone-sim\.html$/.test(location.pathname)) return;
  if (typeof startRep !== 'function' || typeof rpos !== 'function' || !window.QBFlag || !QBFlag.rep2d || !window.QBEleven || !window.QBFront) return;
  var X0 = 320, SXY = 12;
  function view() { return { x0: X0, sx: SXY, py: PX }; }

  // The 3D drills' other two red-zone coverages, in the menu and in "Random" (Prevent is not played inside the 20).
  function addCoverages() {
    if (typeof ALLCOV !== 'undefined') ['Cover 3 Rotate', 'Corner Blitz'].forEach(function (name) { if (ALLCOV.indexOf(name) < 0) ALLCOV.push(name); });
  }
  ['Cover 3 Rotate', 'Corner Blitz'].forEach(function (name) {
    var menu = document.getElementById('cov');
    if (menu && ![].some.call(menu.options, function (o) { return o.text === name; })) { var o = document.createElement('option'); o.textContent = name; menu.appendChild(o); }
  });

  // The receivers in yards: x right of the ball, d past the line (a back is behind it). In the user's own plays they are not
  // always drawn where they stand, so those say it themselves (cfg.off).
  function receivers() { return cfg.sx.map(function (x, i) { return { id: 'R' + i, x: (x - X0) / SXY, d: -(cfg.off ? cfg.off[i] : cfg.sy[i] / PX) }; }); }
  // Near the goal line every deep zone stops at the back of the end zone.
  function build() {
    var tight = st.d <= 12 ? Math.max(0.55, Math.min(1, 0.45 + st.d * 0.045)) : 1;
    return QBEleven.build(st.cvg, receivers(), { floor: Math.min(st.d + 8.5, (st.los - 14) / PX), tight: tight });
  }

  // ---------------------------------------------------------------- The rep
  // Is there room to run? The quarterback leaves the pocket around a tackle: the side is free when no defender is
  // within reach of that spot from the moment the lane shows until the rush closes in. Otherwise the nearest one is waiting for him.
  function lane() {
    var at = [0.4, 0.55, 0.7, 0.85].map(function (u) { return st.rep.frames[Math.min(st.rep.frames.length - 1, Math.round(st.press * u / 1000 * 30))]; }), best = null;
    var blitz = st.front.blitz.filter(function (b) { return Math.abs(b[0]) > 2.2; }).map(function (b) { return b[0] < 0 ? -1 : 1; });
    [-1, 1].forEach(function (side) {
      var near = null;
      // Not around the end who gets loose, nor past a blitzer off the edge.
      if (blitz.length ? blitz[0] === side : !st.front.blitz.length && st.rushOn && st.front.win === (side < 0 ? 0 : 3)) return;
      Object.keys(st.built11.jobs).forEach(function (id) {
        if (st.built11.jobs[id].type === 'rush') return;
        var gap = Math.min.apply(null, at.map(function (F) { return Math.hypot(F[id][0] - side * 6.5, F[id][1] - 1.5); }));
        if (!near || gap < near.gap) near = { gap: gap, id: id, side: side };
      });
      if (!best || near.gap > best.gap) best = near;
    });
    st.lane = best.gap > 4.2; st.side = best.side; st.spy = st.lane ? null : best.id;
  }
  // Called by the page's startRep: the rep is played out before the snap.
  playOut = function (none) {
    var level = S.level || 1, held = cfg.held || [];
    st.built11 = build();
    st.rep = st.rep11 = QBFlag.rep2d({ built: st.built11, view: view(), los: st.los, sharp: 0.55 + level * 0.02, none: none, press: st.press / 1000, ball: st.d,
      lines: QBFlag.lines2d(RECV, pts, cfg.lab, null, view(), st.los) });
    st.rep11.for = cfg;
    st.front = QBFront.plan({ blitz: Object.keys(st.built11.jobs).filter(function (id) { return st.built11.jobs[id].type === 'rush'; }).map(function (id) { return st.built11.back[id]; }),
      drop: st.built11.drop, missing: 5 - RECV - held.length, backs: cfg.sy.some(function (y) { return y >= 30; }) || held.some(function (b) { return b[2]; }), side: cfg.sx.filter(function (x) { return x > 320; }).length > RECV / 2 ? -1 : 1 });
    lane();
  };
  // The two coverages the list on the page does not have are added again before each rep (another script sets it).
  var baseStart = startRep;
  startRep = function () { addCoverages(); return baseStart.apply(this, arguments); };

  // ---------------------------------------------------------------- Drawing
  function live() { return st.rep11 && st.rep11.for === cfg && (st.on || st.done || st.redPre); }
  // The page draws the field, the routes and the receivers; the line comes under them, the seven defenders over them, in
  // the same places before the snap and after it.
  under = function () {
    if (!live() || threeD) return false;
    var el = st.redPre ? 0 : elapsed(), qb = { x: QB.x, y: QY() };
    QBFront.draw(g, st.front, { view: view(), los: st.los, t: el / 1000, press: st.press / 1000, rush: st.rushOn, qb: qb });
    if (st.lane && el > 1000) {
      var x = QB.x + st.side * 6.5 * SXY, y = st.los - 1.5 * PX;
      g.strokeStyle = '#4ADE80'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(qb.x, qb.y); g.lineTo(QB.x + st.side * 5 * SXY, st.los + 25); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#4ADE80'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText('LANE', x, y - 6);
    }
    return true;
  };
  // The coverage goes on top of the receivers: a covered man must look covered.
  over = function () {
    QBFlag.drawDefense2d(g, { shown: QBFlag.defense2d({ rep: st.rep11, view: view(), los: st.los, el: st.redPre ? 0 : elapsed(), press: st.press, qb: { x: QB.x, y: QY() } }).shown.filter(function (d) { return !d.rush; }) }, st.done && st.ver && st.ver.by);
  };
})();
