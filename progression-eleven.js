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
  var V = { x0: 320, sx: 12, py: 12 }, LOOK = 1300;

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
    'Cover 2 Man': 'Cover 2 Man: man underneath, two safeties deep. Look short, for the one who shakes his man off.',
    'Cover 1 Robber': 'Cover 1 Robber: man, one safety deep, and a second one waiting in the middle. Throw outside, quick.',
    'Cover 3 Match': 'Cover 3 Match: zone that turns into man when a receiver runs deep. Throw quick, or to a crosser.',
    'Cover 3 Rotate': 'Cover 3 Rotate: two safeties deep before the snap, then one comes down. Watch the safeties after the snap.',
    'Cover 4 Palms': 'Cover 4 Palms: four deep, but the corner jumps a quick out by the inside man. Throw inside.',
    Prevent: 'Prevent: everybody is deep. Take the easy throw and get out of bounds.',
    'Fire Zone': 'Fire Zone: five rush, three deep, three under. Throw quick, to where the blitz came from.',
    'Simulated Blitz': 'Simulated Blitz: it looks like a blitz, but only four rush. Find the man who dropped.',
    'Corner Blitz': 'Corner Blitz: a corner rushes and a safety takes his place deep. Throw to where he left.'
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
    for (var tries = 0, began = performance.now(); tries < 12 && (tries < 4 || performance.now() - began < 250); tries++) {
      // "Random": another coverage when this one takes everybody away.
      if (tries && tries % 3 === 0 && S.cvSel === 'Random') { st.cvg = ALLCOV[Math.floor(Math.random() * ALLCOV.length)]; st.built11 = QBEleven.build(st.cvg, rec, {}); }
      var blitz = st.built11.blitzers || 0;
      st.rushOn = st.rush || blitz > 0;
      st.press = st.rushOn ? Math.max(1500, 2700 + (10 - level) * 150 - blitz * 250) : 5000;
      st.dur = (st.press + 2000) / 0.55;
      // Each new try lets a few more defenders be late.
      st.rep = st.rep11 = QBFlag.rep2d({ built: st.built11, view: V, los: LOS, order: true, none: false, ms: 60, sharp: 0.55 + level * 0.02 - (S.cvSel === 'Random' ? tries % 3 : tries) * 0.25, press: st.press / 1000,
        lines: QBFlag.lines2d(n, pts, st.rn, null, V, LOS) });
      if (st.rep.cov.indexOf(false) >= 0) break;
    }
    st.cov = st.rep.cov;
    st.ans = st.cov.indexOf(false);
    st.rep11.for = cfg; st.view = V; st.after = st.ver = null;
    // The five linemen and the front four; men without a route on this play stay in and block.
    st.front = QBFront.plan({ blitz: Object.keys(st.built11.jobs).filter(function (id) { return st.built11.jobs[id].type === 'rush'; }).map(function (id) { return st.built11.back[id]; }),
      drop: st.built11.drop, missing: 5 - n, backs: cfg.sy.some(function (y) { return y >= 30; }), side: cfg.sx.filter(function (x) { return x > 320; }).length > n / 2 ? -1 : 1 });
    // A moment to look at the defense before the snap.
    st.t0 = Date.now() + LOOK; st.on = true; st.done = false;
    $('repN').textContent = S.rep; $('go').disabled = true; $('clk').style.width = '100%';
    $('msg').style.color = '#F4F1EA'; $('covNote').textContent = '';
    $('msg').textContent = cfg.name + ' vs ' + st.cvg + '. Read ' + seq(n) + '. Who is the first open receiver?';
  };

  // ---------------------------------------------------------------- Drawing
  function live() { return st.rep11 && st.rep11.for === cfg && (st.on || st.done); }
  function shown() {
    return QBFlag.defense2d({ rep: st.rep11, view: V, los: LOS, el: elapsed(), press: st.press, qb: { x: QB.x, y: QB.y } });
  }
  // Where a receiver is: p is the share of the rep that is over (the page works in shares, the rep in seconds).
  rpos = function (i, p) {
    if (live()) return st.rep11.at(i, p * st.dur * 0.55 / 1000);
    var a = pts(i)[0]; return { x: a[0], y: a[1] };
  };
  // The page draws the field, the routes and the receivers; the line comes under them, the seven defenders over them.
  under = function (el) {
    if (!live()) return false;
    QBFront.draw(g, st.front, { view: V, los: LOS, t: el / 1000, press: st.press / 1000, rush: st.rushOn, qb: QB });
    return true;
  };
  // The coverage goes on top of the receivers: a covered man must look covered.
  over = function () { QBFlag.drawDefense2d(g, { shown: shown().shown.filter(function (d) { return !d.rush; }) }, st.done && st.ver && st.ver.by); };
})();
