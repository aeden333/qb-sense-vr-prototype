/* QB Sense VR: 11v11 Progression Reads, played out before the snap. Load it after the drill's own script,
   flag-football.js and eleven-cover.js. In 7v7 and 5v5 it does nothing (progression-flag.js has those).

   Until 2026-12-17 each receiver was drawn "covered" or "open" at random, with chances by route and coverage,
   and one red dot per receiver walked toward him if he was covered. Now seven defenders line up for the called
   coverage (eleven-cover.js: all 18 coverages of the 3D drills, the same as Red-Zone), each does one job, they
   play the rep with the same rules as the other 2D drills (QBFlag.rep2d), and the first open receiver in the
   read order follows from where they end up. A go, seam, post, corner or wheel with a deep defender on top of
   it is covered. Blitzers in the coverage (Cover 0, Fire Zone, Simulated Blitz, Corner Blitz) rush on top of
   the front, and the rush gets home a little sooner. The drill's field is 12 pixels a yard both ways. */
(function () {
  'use strict';
  if (!window.QBFlag || QBFlag.on || !window.QBEleven) return;
  if (!/progression-sim\.html$/.test(location.pathname) || typeof startRep !== 'function') return;
  var V = { x0: 320, sx: 12, py: 12 };

  // ---------------------------------------------------------------- Every 3D coverage in the menu
  ALLCOV = QBEleven.NAMES.slice();
  var menu = document.getElementById('cov');
  if (menu) {
    menu.innerHTML = '<option>Random</option>';
    [['Man', ['Man', 'Cover 0', 'Cover 1', 'Cover 1 Robber', 'Cover 2 Man']],
      ['Zone', ['Cover 2', 'Tampa 2', 'Cover 3', 'Cover 3 Cloud', 'Cover 3 Match', 'Cover 3 Rotate', 'Cover 4', 'Cover 4 Palms', 'Cover 6', 'Prevent']],
      ['Pressure', ['Fire Zone', 'Simulated Blitz', 'Corner Blitz']]].forEach(function (grp) {
      var og = document.createElement('optgroup'); og.label = grp[0];
      grp[1].forEach(function (n) { var o = document.createElement('option'); o.textContent = n; og.appendChild(o); });
      menu.appendChild(og);
    });
  }
  var NOTES = {
    'Cover 2 Man': 'Cover 2 Man: man underneath with two deep safeties. Crossers and quick separation beat it.',
    'Cover 1 Robber': 'Cover 1 Robber: man with a deep safety and a robber sitting in the middle. Throw away from the robber.',
    'Cover 3 Match': 'Cover 3 Match: three deep, and the underneath defenders carry routes that go vertical. Work the middle and the flats.',
    'Cover 3 Rotate': 'Cover 3 Rotate: two safeties deep before the snap, then one spins down. Read the safeties after the snap.',
    'Cover 4 Palms': 'Cover 4 Palms: the safeties carry the inside receivers deep and the corners sit deep. Throw underneath.',
    Prevent: 'Prevent: four very deep. Take the easy throw underneath; do not throw over their heads.',
    'Fire Zone': 'Fire Zone: five rush, three deep, three under. Get it out fast, hot to where the blitz came from.',
    'Simulated Blitz': 'Simulated Blitz: pressure shown, one linebacker rushes and the other drops. Read the real rush.',
    'Corner Blitz': 'Corner Blitz: a corner comes off the edge and a safety takes his deep third. Throw to where he left.'
  };
  Object.keys(NOTES).forEach(function (k) { if (!COVNOTE[k]) COVNOTE[k] = NOTES[k]; });

  // ---------------------------------------------------------------- The rep
  function vertical(i) { return S.mode === 'p3' ? i === 2 : CL[st.rn[i]] === 'D'; }
  startRep = function () {
    S.rep++;
    if (S.rand) { var cur = S.mode, nx = cur; while (nx === cur) nx = RANDIDS[Math.floor(Math.random() * RANDIDS.length)]; applyCfg(nx); }
    cfg = CFG[S.mode].fixed && !/^scissorsT/.test(S.mode) && Math.random() < 0.5 ? flipCfg(CFG[S.mode]) : CFG[S.mode];
    var n = cfg.n, level = S.level || 1;
    st.cvg = S.cvSel === 'Random' ? ALLCOV[Math.floor(Math.random() * ALLCOV.length)] : S.cvSel;
    st.routes = []; st.rn = [];
    for (var i = 0; i < n; i++) {
      if (S.mode === 'p3') { var nm = pick(RT3[i]); st.rn.push(nm); st.routes.push(RT3[i][nm]); }
      else { st.rn.push(cfg.lab[i]); st.routes.push(cfg.fixed[i]); }
    }
    var rec = cfg.sx.map(function (x, j) { return { id: 'R' + j, x: (x - V.x0) / V.sx, d: -cfg.sy[j] / V.py }; });
    st.built11 = QBEleven.build(st.cvg, rec, {});
    // This drill asks for the first open receiver, so it looks for a rep where somebody gets open.
    var cov = null;
    for (var tries = 0; tries < 6; tries++) {
      st.rep11 = QBFlag.rep2d({ built: st.built11, view: V, los: LOS, none: false, sharp: 0.55 + level * 0.02,
        recvAt: function (p) { return cfg.sx.map(function (_, j) { var q = rpos(j, p); return { id: 'R' + j, x: q.x, y: q.y }; }); } });
      var ends = cfg.sx.map(function (_, j) { var q = rpos(j, 1); return { x: (q.x - V.x0) / V.sx, d: (LOS - q.y) / V.py, vertical: vertical(j) }; });
      cov = QBEleven.overTop(st.built11, st.rep11.frames[st.rep11.frames.length - 1], ends, st.rep11.cov.slice());
      if (cov.indexOf(false) >= 0) break;
    }
    if (cov.indexOf(false) < 0) {
      // Nobody got clear: the one with the most room at the end is the answer.
      var F = st.rep11.frames[st.rep11.frames.length - 1], best = 0, room = -1;
      cfg.sx.forEach(function (_, j) {
        var q = rpos(j, 1), x = (q.x - V.x0) / V.sx, d = (LOS - q.y) / V.py;
        var m = Math.min.apply(null, Object.keys(st.built11.jobs).filter(function (id) { return st.built11.jobs[id].type !== 'rush'; }).map(function (id) { return Math.hypot(F[id][0] - x, F[id][1] - d); }));
        if (m > room) { room = m; best = j; }
      });
      cov[best] = false;
    }
    st.cov = cov;
    st.ans = st.cov.indexOf(false);
    st.rep11.for = cfg;
    var blitz = st.built11.blitzers || 0;
    st.rushOn = st.rush || blitz > 0;
    st.rx = [200, 320, 440][Math.floor(Math.random() * 3)];
    st.dur = 3000;
    st.press = st.rushOn ? Math.max(1500, 2700 + (10 - level) * 150 - blitz * 250) : 5000;
    st.t0 = Date.now(); st.on = true; st.done = false;
    $('repN').textContent = S.rep; $('go').disabled = true; $('clk').style.width = '100%';
    $('msg').style.color = '#F4F1EA'; $('covNote').textContent = '';
    $('msg').textContent = cfg.name + ' vs ' + st.cvg + '. Read ' + seq(n) + '. Who is the first open receiver?';
  };

  // ---------------------------------------------------------------- Drawing
  function live() { return st.rep11 && st.rep11.for === cfg && (st.on || st.done); }
  function shown() {
    var el = elapsed(), p = cl(el / (st.dur * 0.55));
    return QBFlag.defense2d({ rep: st.rep11, view: V, los: LOS, el: el, press: st.press, p: p, qb: { x: QB.x, y: QB.y } });
  }
  // The drill's own per-receiver dots go to the nearest real defender, and the real defenders are drawn on top.
  var baseDpos = dpos;
  dpos = function (i, p) {
    if (!live()) return baseDpos(i, p);
    var q = rpos(i, p), best = null;
    shown().shown.forEach(function (d) { if (d.rush) return; var g2 = Math.hypot((d.x - q.x) / V.sx, (d.y - q.y) / V.py); if (!best || g2 < best.g) best = { g: g2, x: d.x, y: d.y }; });
    return best ? { x: best.x, y: best.y } : baseDpos(i, p);
  };
  var baseDraw = draw;
  draw = function () {
    baseDraw.apply(this, arguments);
    if (live()) QBFlag.drawDefense2d(g, shown());
  };
})();
