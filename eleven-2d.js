/* QB Sense VR: 11v11 2D diagrams of the Two-Minute Drill and Game Situations, played out before the snap.
   Load it after offensive-line.js. In 5v5 and 7v7 it does nothing (flag-drive.js plays those reps out).

   Until 2026-12-17 the drill drew "covered" or "open" for each receiver at random, by route type and coverage,
   and the defense engine in offensive-line.js then pulled a defender onto each covered receiver and pushed
   defenders off the open ones, so the picture matched the draw. Now the rep is played first: the receivers
   run at a real speed, every defender does his job in that engine (man, zone, match, rotation, rush, the line's
   protection), and who is open follows from where they end up. What you see in the read is that same rep.

   Speeds are in yards a second: a receiver reaches about 7.6 after a short start; a man defender about the same as the receiver, a
   deep zone defender 7.0, an underneath one 6.4, each a little faster or slower and a little quicker or later to
   react from rep to rep, and sharper on the higher levels. */
(function () {
  'use strict';
  if (window.QBFlag && window.QBFlag.on) return;
  if (!/(?:twominute-sim|game-scenarios)\.html$/.test(location.pathname)) return;
  if (typeof nextPlay !== 'function' || typeof rpos !== 'function' || typeof pts !== 'function' || typeof window.drawDefense !== 'function') return;
  var SX = (SR - SL) / (160 / 3), FPS = 60, OPEN = 3;

  // ---------------------------------------------------------------- The 3D drills' other concepts
  // Slant-Flat, Snag, Bunch Rub, Y-Option and Fade-Out are in the 3D drills and in the play calls (play-calls.js)
  // but were missing here, so a call for one of them got a random concept instead. Their routes and read orders
  // are in route-layout.js; the back does what he does in 3D (blocks, checks down, or runs to the flat).
  if (typeof CONCEPTS !== 'undefined' && Array.isArray(CONCEPTS)) {
    var PRO = { n: 'Pass Pro', p: [[0, 0]], c: 'BLOCK' }, FLAT = { n: 'Flat', p: [[0, -20], [90, -40]], c: 'Q' }, CHECK = { n: 'Checkdown', p: [[0, -10], [-3, -30]], c: 'Q' };
    [['Slant-Flat', [PRO]], ['Snag', [CHECK, PRO]], ['Bunch Rub', [CHECK, PRO]], ['Y-Option', [CHECK, PRO]], ['Fade-Out', [FLAT, PRO]]].forEach(function (c) {
      if (!CONCEPTS.some(function (k) { return k.name === c[0]; })) CONCEPTS.push({ name: c[0], rb: c[1] });
    });
  }
  var WR_SPEED = 7.6, START = 0.35, REACT = 0.05;
  function cl1(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function seconds() { return st.dur * 0.75 / 1000; }

  // ---------------------------------------------------------------- Receivers at a real speed
  // The drill moves a receiver by how much of his route is done, so every route took the same time and a
  // 40-yard seam was run at 18 yards a second. Here he covers the yards a receiver really covers in that time.
  function path(i) {
    var a = pts(i), seg = [], L = 0;
    for (var k = 1; k < a.length; k++) { var d = Math.hypot((a[k][0] - a[k - 1][0]) / SX, (a[k][1] - a[k - 1][1]) / PX); seg.push(d); L += d; }
    return { a: a, seg: seg, L: L };
  }
  function ran(t) { t -= REACT; if (t <= 0) return 0; return t < START ? 0.5 * WR_SPEED / START * t * t : WR_SPEED * (t - START / 2); }
  rpos = function (i, p) {
    var P = path(i), r = st.play.r[i];
    if (!P.L || (r && r.c === 'BLOCK')) return { x: P.a[0][0], y: P.a[0][1] };
    var left = Math.min(P.L, ran(cl1(p) * seconds()));
    for (var k = 0; k < P.seg.length; k++) {
      if (left <= P.seg[k] || k === P.seg.length - 1) {
        var q = P.seg[k] ? Math.min(1, left / P.seg[k]) : 1;
        return { x: P.a[k][0] + (P.a[k + 1][0] - P.a[k][0]) * q, y: P.a[k][1] + (P.a[k + 1][1] - P.a[k][1]) * q };
      }
      left -= P.seg[k];
    }
    return { x: P.a[0][0], y: P.a[0][1] };
  };
  // When he gets to the end of his route (or the end of the read, whichever is first).
  // Who is open is judged in the first JUDGE seconds, around each route's break (the read the open/covered
  // rates were tuned on); the receivers keep running after that until the rush gets home.
  var JUDGE = 2.25;
  function routeDone(i) { var L = path(i).L, t = REACT; while (ran(t) < L && t < JUDGE) t += 0.02; return t; }

  // ---------------------------------------------------------------- The defenders' speeds
  function tune(S) {
    if (S._tuned) return;
    S._tuned = true;
    var level = typeof G !== 'undefined' && G.level ? G.level : 5, sharp = 0.94 + level * 0.01;
    S.defs.forEach(function (d) {
      var j = d.job;
      if (j.type === 'rush') return;
      var base = j.type === 'man' ? 7.6 : j.type === 'match' ? 7.45 : j.deep ? 7.0 : 6.4;
      d.speed = base * sharp * (0.95 + Math.random() * 0.09);
      // Some defenders read it a moment late (an underneath one more often).
      var late = Math.random() < (j.type === 'man' || j.type === 'match' ? 0.2 : j.deep ? 0.3 : 0.45) ? 0.1 + Math.random() * (0.35 - level * 0.02) : 0;
      j.late = Math.max(j.late || 0, late);
    });
  }

  // ---------------------------------------------------------------- The rep, played out before the snap
  var engine = window.drawDefense, scratch = document.createElement('canvas').getContext('2d');
  function playOut() {
    var n = st.play.r.length, end = Math.max(st.press + 700, 4200), frames = [], S = null, real = window.g;
    st._def = null; st._rec = null; st._pressFor = null;
    var saved = st.cov;
    // While playing it out nothing is known yet, so the engine does not steer anybody toward a result.
    st.cov = st.play.r.map(function () { return null; });
    window.g = scratch;
    try {
      for (var f = 0; f * 1000 / FPS <= end; f++) {
        var el = f * 1000 / FPS;
        engine(el, cl1(el / (st.dur * 0.75)));
        S = st._def;
        if (S && !S._tuned) tune(S);
        var pos = {};
        S.defs.forEach(function (d) { pos[d.id] = [d.x, d.y]; });
        frames.push(pos);
      }
    } finally { window.g = real; }
    // Who is open: measured around the moment each receiver finishes his route (a deep route that is still
    // running at the end of the read, over its last stretch), and only before the rush gets there.
    var cover = S.defs.filter(function (d) { return d.job.type !== 'rush'; }).map(function (d) { return d.id; });
    var stop = Math.min(st.press / 1000 - 0.15, JUDGE);
    var cov = st.play.r.map(function (r, i) {
      if (r.c === 'BLOCK') return true;
      var done = routeDone(i), from = Math.max(0.8, Math.min(done, stop) - 0.45), to = Math.min(done + 0.45, stop);
      if (to <= from) return true;
      var sum = 0, low = 99, count = 0, last = 0;
      for (var t = from; t <= to + 1e-6; t += 1 / FPS) {
        var q = rpos(i, t / seconds()), fr = frames[Math.min(frames.length - 1, Math.round(t * FPS))];
        var space = Math.min.apply(null, cover.map(function (id) { return Math.hypot((fr[id][0] - q.x) / SX, (fr[id][1] - q.y) / PX); }));
        sum += space; count++; low = Math.min(low, space); last = space;
      }
      return !(sum / count >= OPEN && low >= OPEN - 1);
    });
    st.cov = cov;
    var has = cov.indexOf(false) >= 0;
    st.ans = has ? cov.indexOf(false) : n;
    var labels = {};
    [].concat.apply([], (function (r) { return [r.cd || [], r.sf || [], r.lb || []]; })(align(true))).forEach(function (d) { labels[d.id] = labelOf(d); });
    st._rec = { play: st.play, S: S, frames: frames, prev: saved, labels: labels };
    st._def = S;
  }

  // ---------------------------------------------------------------- The next play
  var baseNext = nextPlay;
  nextPlay = function () {
    var out = baseNext.apply(this, arguments);
    // Cover 0 brings six, as in the 3D drills: two blitzers on top of the front four, and less time to throw.
    if (st.cvg === 'Cover 0' && st.extra < 2) {
      st.extra = 2;
      st.press = Math.max(1500, 2400 + (10 - (G.level || 1)) * 150);
    }
    // The read's timeline (st.dur * 0.75) was a fixed 2.25 s while the rep lasts until the rush gets home
    // (st.press, up to about 5 s), so the receivers stopped halfway up their routes and stood still while the
    // defenders kept moving. It now runs to just past the rush, so every route is run in full.
    if (!threeD && st.press) st.dur = Math.max(3000, Math.round((st.press + 600) / 0.75));
    if (!threeD && st.play && st.play.r && st.play.r.length) playOut();
    return out;
  };

  // ---------------------------------------------------------------- Position labels
  // CB, S, LB on each defender, as in the other drills. A man defender is named by where he lines up: wide is a
  // corner, in the slot the nickel (N), inside a linebacker.
  function labelOf(d) {
    var r = d.role;
    if (r === 'CB' || r === 'S' || r === 'LB') return r;
    if (r === 'MAN') { var ax = Math.abs(d.x - QBX) / SX; return ax > 14 ? 'CB' : ax > 6 ? 'N' : 'LB'; }
    return '';
  }
  var lastLine = [], baseAlign = align;
  align = function () { var r = baseAlign.apply(this, arguments); lastLine = [].concat(r.cd || [], r.sf || [], r.lb || []); return r; };
  if (typeof dot === 'function') {
    var baseDot = dot;
    dot = function (x, y, l) {
      if (!l) { var d = lastLine.filter(function (o) { return o.x === x && o.y === y; })[0]; if (d) l = labelOf(d); }
      return baseDot(x, y, l);
    };
  }

  // ---------------------------------------------------------------- Drawing the read
  // The defenders are drawn where they were in the rep that was played out, so the picture is the result.
  window.drawDefense = function (el, p) {
    var R = st._rec;
    if (!R || R.play !== st.play) { engine(el, p); return; }
    var S = R.S, F = R.frames[Math.min(R.frames.length - 1, Math.max(0, Math.round(el / 1000 * FPS)))];
    S.defs.forEach(function (d) { d.x = F[d.id][0]; d.y = F[d.id][1]; });
    S.last = el; st._def = S; window.qbDefenseState = S;
    S.defs.forEach(function (d) {
      var rush = d.job.type === 'rush';
      g.fillStyle = rush ? '#7F1D1D' : '#DC2626'; g.beginPath(); g.arc(d.x, d.y, rush ? 12 : 11, 0, 7); g.fill();
      var label = rush ? 'R' : R.labels[d.id] || '';
      if (label) { g.fillStyle = '#fff'; g.font = 'bold ' + (label.length > 1 ? 10 : 11) + 'px sans-serif'; g.textAlign = 'center'; g.fillText(label, d.x, d.y + 4); }
    });
  };
  // After the catch the nearest real defender chases, not a made-up one.
  if (typeof dpos === 'function') {
    var baseDpos = dpos;
    dpos = function (i, p) {
      var R = st._rec;
      if (!R || R.play !== st.play) return baseDpos(i, p);
      var q = rpos(i, p), F = R.frames[Math.min(R.frames.length - 1, Math.round(cl1(p) * seconds() * FPS))], best = null;
      R.S.defs.forEach(function (d) {
        if (d.job.type === 'rush') return;
        var gap = Math.hypot((F[d.id][0] - q.x) / SX, (F[d.id][1] - q.y) / PX);
        if (!best || gap < best.gap) best = { gap: gap, x: F[d.id][0], y: F[d.id][1] };
      });
      return best ? { x: best.x, y: best.y } : baseDpos(i, p);
    };
  }
})();
