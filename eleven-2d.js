/* QB Sense VR: 11v11 2D diagrams of the Two-Minute Drill and Game Situations, played out before the snap.
   Load it after offensive-line.js. In 5v5 and 7v7 it does nothing (flag-drive.js plays those reps out).

   Until 2026-12-17 the drill drew "covered" or "open" for each receiver at random, by route type and coverage,
   and the defense engine in offensive-line.js then pulled a defender onto each covered receiver and pushed
   defenders off the open ones, so the picture matched the draw. Now the rep is played first: the receivers
   run at a real speed, every defender does his job in that engine (man, zone, match, rotation, rush, the line's
   protection), and who is open follows from where they end up. What you see in the read is that same rep.

   Speeds are in yards a second: a receiver reaches 7 to 8 after a short start; a man defender about the same as the receiver, a
   deep zone defender 7.0, an underneath one 6.4, each a little faster or slower and a little quicker or later to
   react from rep to rep, and sharper on the higher levels. */
(function () {
  'use strict';
  if (window.QBFlag && window.QBFlag.on) return;
  if (!/(?:twominute-sim|game-scenarios)\.html$/.test(location.pathname)) return;
  if (!window.QBFlag || !QBFlag.rate2d || typeof nextPlay !== 'function' || typeof rpos !== 'function' || typeof pts !== 'function' || typeof window.drawDefense !== 'function') return;
  var SX = (SR - SL) / (160 / 3), FPS = 60;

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
  var VIEW = { x0: 320, sx: SX, py: PX };
  function cl1(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function seconds() { return st.dur * 0.75 / 1000; }

  // ---------------------------------------------------------------- Receivers at a real speed
  // Near the goal line a route that would run out the back of the end zone is squeezed, breaks and all.
  var basePts = pts;
  pts = function (i) {
    var a = basePts(i), room = Math.min((LOSY - 14) / PX, G.ball + 8.5), high = Math.max.apply(null, a.map(function (p) { return (LOSY - p[1]) / PX; }));
    return high <= room ? a : a.map(function (p) { var d = (LOSY - p[1]) / PX; return [p[0], d > 0 ? LOSY - d * room / high * PX : p[1]]; });
  };
  // They run as in the other 2D drills (QBFlag.run2d in flag-football.js): 7 to 8 yards a second, slower into a cut.
  function runs() {
    if (!st.run || st.run.play !== st.play) {
      var lines = QBFlag.lines2d(st.play.r.length, pts, st.play.r.map(function (r) { return r.n; }), null, VIEW, LOSY);
      st.run = { play: st.play, lines: lines, men: QBFlag.run2d({ view: VIEW, los: LOSY, lines: lines, ball: G.ball, quick: st.extra > 0 }) };
    }
    return st.run;
  }
  rpos = function (i, p) {
    var q = runs().men[i].at(cl1(p) * seconds());
    return { x: VIEW.x0 + q[0] * SX, y: LOSY - q[1] * PX };
  };

  // ---------------------------------------------------------------- The defenders' speeds
  function tune(S) {
    if (S._tuned) return;
    S._tuned = true;
    var level = typeof G !== 'undefined' && G.level ? G.level : 5, sharp = 0.94 + level * 0.01, plays = 0.55 + level * 0.02;
    S.defs.forEach(function (d) {
      var j = d.job;
      if (j.type === 'rush') return;
      var base = j.type === 'man' ? 7.8 : j.type === 'match' ? 7.6 : j.deep ? 7.2 : 6.5;
      // As in the other 2D drills: a man defender who does not win his rep reacts later and stays a step behind.
      if (j.type === 'man' || j.type === 'match') { d.beaten = Math.random() > plays; d.lag = j.type === 'man' ? d.beaten ? 0.43 : 0.16 : 0; if (d.beaten) base = 7.3; }
      d.speed = base * sharp * (0.95 + Math.random() * 0.09);
      // Some defenders read it a moment late (an underneath one more often).
      var late = Math.random() < (j.type === 'man' || j.type === 'match' ? 0.2 : j.deep ? 0.3 : 0.45) ? 0.1 + Math.random() * (0.35 - level * 0.02) : 0;
      j.late = Math.max(j.late || 0, late);
    });
  }

  // ---------------------------------------------------------------- The rep, played out before the snap
  var engine = window.drawDefense, scratch = document.createElement('canvas').getContext('2d');
  function playOut() {
    var frames = [], yards = [], S = null, real = window.g;
    st._def = null; st._rec = null; st._pressFor = null; st.run = null;
    // While playing it out nothing is known yet, so the engine does not steer anybody toward a result.
    st.cov = st.play.r.map(function () { return null; });
    window.g = scratch;
    try {
      for (var f = 0; f / FPS <= st.press / 1000 + 2; f++) {
        var el = f * 1000 / FPS, pos = {}, at = {};
        engine(el, cl1(el / (st.dur * 0.75)));
        S = st._def;
        if (S && !S._tuned) tune(S);
        S.defs.forEach(function (d) { pos[d.id] = [d.x, d.y]; at[d.id] = [(d.x - VIEW.x0) / SX, (LOSY - d.y) / PX]; });
        frames.push(pos);
        if (f % 2 === 0) yards.push(at);
      }
    } finally { window.g = real; }
    var labels = {}, jobs = {};
    [].concat.apply([], (function (r) { return [r.cd || [], r.sf || [], r.lb || []]; })(align(true))).forEach(function (d) { labels[d.id] = labelOf(d); });
    S.defs.forEach(function (d) { jobs[d.id] = d.job; if (d.job.type !== 'rush' && !labels[d.id]) labels[d.id] = /^DL/.test(d.id) ? 'DE' : 'LB'; });
    // Who is open is judged by the same rules as in the other 2D drills.
    st.rep = QBFlag.rate2d({ built: { jobs: jobs }, view: VIEW, los: LOSY, press: st.press / 1000, lines: st.run.lines, run: st.run.men, frames: yards,
      qb: [(QBX - VIEW.x0) / SX, (LOSY - QBY) / PX], label: function (id) { return labels[id] || 'LB'; } });
    st.cov = st.rep.cov;
    st.ans = st.cov.indexOf(false) >= 0 ? st.cov.indexOf(false) : st.play.r.length;
    st._rec = { play: st.play, S: S, frames: frames, labels: labels };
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
    if (!threeD && st.press) st.dur = Math.round((st.press + 2000) / 0.75);
    // The slot already runs to the flat on the back's side: the back checks down over the ball instead of into him.
    if (!threeD && st.play && st.play.r && !st.play.own) {
      var end = function (r) { return r.x + r.p[r.p.length - 1][0] < 320 ? -1 : 1; };
      st.play.r = st.play.r.map(function (r) {
        return (r.y || 0) > 20 && /^(Swing|Flat)$/.test(r.n) && st.play.r.some(function (q) { return q !== r && q.n === 'Flat' && (q.y || 0) <= 20 && end(q) === end(r); })
          ? Object.assign({}, r, { n: 'Checkdown', p: rbPath({ n: 'Checkdown' }).map(function (p) { return [p[0] * (r.x < 320 ? -1 : 1), p[1]]; }) }) : r;
      });
    }
    if (!threeD && st.play && st.play.r && st.play.r.length) {
      // playbook.js sets the depth of a shallow, a drag and an out from the line, not from where the man stands. It does
      // so after this step, so it is done here first: he runs the route that is drawn.
      if (!st.play.own) st.play.r.forEach(function (r) {
        if (!Array.isArray(r.p)) return;
        if (isShallowRoute(r)) shallowRouteDepth(r, PX);
        else if (/^out$/i.test(r.n)) r.p = r.p.map(function (p) { return [p[0], -10 * PX - (r.y || 0)]; });
      });
      playOut();
      // Some plays nobody gets open, but not too many of them: now and then the defenders play it once more.
      if (st.cov.indexOf(false) < 0 && Math.random() < 0.4) playOut();
    }
    return out;
  };

  // ---------------------------------------------------------------- A taller picture
  // The drill works at 5 pixels a yard upfield and nearly 12 across, so an open man looked covered. The picture is
  // stretched as it is drawn: 9 pixels a yard upfield, the players still round and their labels next to them. Nothing
  // else knows about it, only the taps (QBLens.y). It moves up the field with a deep ball or a long run.
  var TALL = 9 / PX, LINE = 330, up = 0, P2 = CanvasRenderingContext2D.prototype;
  function lens(y) { return LINE + (y - LOSY) * TALL + up; }
  (function () {
    var free = 0, kept = [], man = null, put = function (name, fn) { g[name] = fn; };
    put('save', function () { kept.push(free); return P2.save.call(this); });
    put('restore', function () { free = kept.length ? kept.pop() : 0; return P2.restore.call(this); });
    put('translate', function (x, y) { var out = P2.translate.call(this, x, free ? y : lens(y)); free = 1; return out; });
    put('arc', function (x, y, r, a, b, c) { if (!free) man = { x: x, y: y }; return P2.arc.call(this, x, free ? y : lens(y), r, a, b, !!c); });
    ['moveTo', 'lineTo'].forEach(function (name) { put(name, function (x, y) { return P2[name].call(this, x, free ? y : y === 0 ? -20 : y === H ? H + 20 : lens(y)); }); });
    put('fillRect', function (x, y, w, h) { return free || h >= H ? P2.fillRect.call(this, x, y, w, h) : P2.fillRect.call(this, x, lens(y), w, h * TALL); });
    put('drawImage', function (pic, x, y, w, h) { return free || arguments.length !== 5 ? P2.drawImage.apply(this, arguments) : P2.drawImage.call(this, pic, x, lens(y), w, h * TALL); });
    // A label stays next to its player; the play's name stays at the bottom.
    put('fillText', function (text, x, y) {
      var own = man && Math.abs(x - man.x) < 1 && y - man.y > -1 && y - man.y < 36;
      return P2.fillText.call(this, text, x, free || y === H - 12 ? y : own ? lens(man.y) + y - man.y : lens(y));
    });
    if (QBFlag.endZone2d) { var zone = QBFlag.endZone2d; QBFlag.endZone2d = function (ctx, x, y, w, h) { if (ctx !== g) return zone(ctx, x, y, w, h); free++; try { zone(ctx, x, lens(y), w, h * TALL); } finally { free--; } }; }
  })();
  // follow(y): keep this spot of the field in the picture; nothing: back to the line.
  window.QBLens = { y: lens, follow: function (y) { up = y === undefined ? 0 : Math.max(0, 80 - (LINE + (y - LOSY) * TALL)); } };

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
      g.fillStyle = rush ? '#7F1D1D' : '#DC2626'; g.beginPath(); g.arc(d.x, d.y, rush ? 9 : 11, 0, 7); g.fill();
      var label = rush ? 'R' : R.labels[d.id] || '';
      if (label) { g.fillStyle = '#fff'; g.font = 'bold ' + (label.length > 1 ? 10 : 11) + 'px sans-serif'; g.textAlign = 'center'; g.fillText(label, d.x, d.y + 4); }
    });
  };
})();
