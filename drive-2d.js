/* QB Sense VR: what happens after the throw in the 2D diagrams of the Two-Minute Drill and Game Situations, in every
   style. Load it after play-pick.js and line-calls.js, the last scripts that wrap these functions. In 3D it does nothing.

   Until 2026-12-28 a throw was judged by a result fixed before the snap, whatever the clock said; an interception was
   a coin flip; the runner ran 20 yards a second from three defenders, two of them made up; and the next play covered
   the field at once, so nobody saw why a throw worked or not. Now:
     - the throw is judged by the picture at the moment it leaves (QBFlag.judge2d, as in the other 2D drills);
     - the rep runs on while the ball flies, and the real defenders chase the runner from where they stand;
     - the picture then stays until "Next play": green ring = the man to throw to, red ring = who covered him or
       who tackled him. The game clock waits, as on the result card in 3D. */
(function () {
  'use strict';
  if (!/(?:twominute-sim|game-scenarios)\.html$/.test(location.pathname) || typeof nextPlay !== 'function' || typeof after !== 'function' || !window.QBFlag || !QBFlag.rate2d) return;
  var flag = window.QBFlag, SMALL = flag.on, TWO = /twominute-sim/.test(location.pathname);
  var VIEW = SMALL ? { x0: 320, sx: flag.seven ? 11 : 16, py: 8 } : { x0: 320, sx: (SR - SL) / (160 / 3), py: PX };
  var GREEN = '#6EE7A0', AMBER = '#FCD34D', RED = '#FCA5A5', HALF = (SR - SL) / 2 / VIEW.sx;
  function say(text, colour) { $('msg').style.color = colour; $('msg').textContent = text; }
  function px(x, d) { return { x: VIEW.x0 + x * VIEW.sx, y: LOSY - d * VIEW.py }; }
  function yd(p) { return [(p.x - VIEW.x0) / VIEW.sx, (LOSY - p.y) / VIEW.py]; }
  // The defenders in coverage where the picture shows them now, on the canvas.
  function shown() {
    if (SMALL) return (st.def && st.def.shown || []).filter(function (d) { return !d.rush; }).map(function (d) { return { id: d.id, l: flag.position(d.id), x: d.x, y: d.y }; });
    return (st._def ? st._def.defs : []).filter(function (d) { return d.job.type !== 'rush'; }).map(function (d) { return { id: d.id, l: st.rep.label(d.id), x: d.x, y: d.y }; });
  }

  // ---------------------------------------------------------------- The throw
  function judge(p, el) { return flag.judge2d({ rep: st.rep, p: p, el: el, names: st.play.r.map(function (r) { return r.n; }) }); }
  function count(sec) { G.times.push(sec); G.plays++; G.att++; if (st.extra > 0) G.pressureAtt++; st.dec = sec; $('rt').textContent = sec.toFixed(1) + 's'; }
  function fly(p, el, ver) {
    st.ver = ver;
    st.over = flag.after2d({ rep: st.rep, p: p, el: el, ver: ver, qb: { x: QBX, y: QBY }, view: VIEW });
    st.over.p = p; st.over.tick = performance.now();
    setPhase('fly');
  }
  var baseThrow = throwTo, baseAway = throwAway, baseSack = sack;
  throwTo = function (i) {
    if (threeD || !st.rep) return baseThrow(i);
    if (phase !== 'read' || !st.play.r[i] || st.play.r[i].c === 'BLOCK') return;
    var el = Date.now() - st.t0, ver = judge(i, el);
    count(el / 1000);
    if (ver.right) { G.correct++; if (st.extra > 0) G.pressureComp++; } else if (!ver.early) G.forced++;
    say(ver.text, ver.right ? GREEN : ver.early ? AMBER : RED);
    fly(i, el, ver);
  };
  throwAway = function () {
    if (threeD || !st.rep) return baseAway();
    if (phase !== 'read') return;
    var el = Date.now() - st.t0, ver = judge('away', el);
    count(el / 1000);
    if (ver.right) { G.correct++; if (TWO && st.extra > 0) G.pressureComp++; }
    say(ver.right ? 'Smart. Nobody was open, so you threw it away.' : 'You threw it away. ' + ver.text, ver.right ? GREEN : AMBER);
    fly('away', el, ver);
  };
  sack = function () {
    if (threeD || phase !== 'read' || !st.rep) return baseSack();
    var ver = st.ver = judge('sack', st.press);
    st.ans = ver.ans < 0 ? st.play.r.length : ver.ans;
    // The picture goes back to the moment somebody was open.
    st.over = flag.after2d({ rep: st.rep, p: null, el: st.press, ver: ver, qb: { x: QBX, y: QBY }, view: VIEW });
    // The drill's own words, with what was open and when in place of "Best play".
    finish(function () { baseSack(); }, (SMALL && !st.built.rushers ? 'The pass clock ran out. ' : 'Sacked. ') + ver.text, st.press);
    $('msg').textContent = $('msg').textContent.replace(/ Best play: [^.]*\./, ' ' + ver.text);
  };
  // A covered ball is picked off when a defender who watches the quarterback is right there, or stands in its way.
  function picked(v) {
    var job = SMALL ? st.built.jobs[v.by] : st._def.defs.filter(function (d) { return d.id === v.by; })[0].job;
    if (v.how === 'lane') return true;
    return !!job && job.type !== 'man' && v.gap < (v.how === 'top' ? 3.2 : 1.3);
  }
  // The ball is there.
  function land() {
    var o = st.over, v = st.ver;
    if (typeof o.p === 'number' && v.right) { startYac(o.p); return; }
    if (typeof o.p === 'number' && !v.early && picked(v)) { G.ints++; finish(function () { after({ t: 'int' }); }, 'Intercepted. ' + v.text.replace(/^Covered\. /, ''), o.last); return; }
    if (typeof o.p === 'number') $('msg').textContent += ' Incomplete.';
    finish(function () { after({ t: 'inc', dec: st.dec }); }, $('msg').textContent, o.last);
  }

  // ---------------------------------------------------------------- After the catch
  // In yards and seconds. He looks for room upfield (to the sideline on a route that is meant to go out of bounds);
  // the defenders need a moment to turn, then take an angle to where he is going.
  startYac = function (i) {
    var t = (st.over.el + st.over.flight.ms) / 1000, a = yd(st.rep.at(i, t)), b = yd(st.rep.at(i, t - 0.1)), v = [(a[0] - b[0]) * 10, (a[1] - b[1]) * 10];
    st.y = { i: i, x: a[0], d: a[1], vx: v[0], vd: v[1], t: 0, last: performance.now(), oob: !!st.play.r[i].oob, by: null,
      defs: shown().map(function (d) { var q = yd(d); return { id: d.id, l: d.l, x: q[0], d: q[1], v: 0 }; }),
      men: st.play.r.map(function (r, j) { return j === i ? null : { j: j, at: yd(st.rep.at(j, t)) }; }).filter(Boolean) };
    $('msg').textContent += SMALL && !flag.seven ? ' He runs until a defender pulls his flag.' : ' He runs until a defender touches him.';
    setPhase('yac');
    if (a[1] >= G.ball) finishYac('td');
  };
  function heading(Y) {
    if (Y.oob) return [Y.x < 0 ? -0.93 : 0.93, 0.37];
    var best = null;
    [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].forEach(function (turn) {
      var x = Y.x + Math.sin(turn) * 4, d = Y.d + Math.cos(turn) * 4, room = 9;
      Y.defs.forEach(function (q) { if (q.d > Y.d - 2) room = Math.min(room, Math.hypot(q.x - x, q.d - d)); });
      var worth = Math.cos(turn) * 1.6 + room * 0.45 - (Math.abs(x) > HALF - 1.5 ? 2 : 0);
      if (!best || worth > best.worth) best = { worth: worth, go: [Math.sin(turn), Math.cos(turn)] };
    });
    return best.go;
  }
  stepYac = function () {
    var Y = st.y, now = performance.now(), left = Math.min(0.1, (now - Y.last) / 1000);
    Y.last = now;
    while (left > 0 && st.y) { var dt = Math.min(left, 1 / 60); left -= dt; move(Y, dt); }
  };
  function move(Y, dt) {
    Y.t += dt;
    var go = heading(Y), most = 14 * dt, ax = go[0] * 7.6 - Y.vx, ad = go[1] * 7.6 - Y.vd, jump = Math.hypot(ax, ad);
    if (jump > most) { ax *= most / jump; ad *= most / jump; }
    Y.vx += ax; Y.vd += ad; Y.x += Y.vx * dt; Y.d += Y.vd * dt;
    Y.defs.forEach(function (q) {
      if (Y.t < 0.2) return;
      q.v = Math.min(7.7, q.v + 11 * dt);
      var far = Math.hypot(Y.x - q.x, Y.d - q.d), soon = Math.min(1.1, far / 9), dx = Y.x + Y.vx * soon - q.x, dd = Y.d + Y.vd * soon - q.d, L = Math.hypot(dx, dd) || 1, go = Math.min(q.v * dt, L);
      q.x += dx / L * go; q.d += dd / L * go;
      if (Math.hypot(Y.x - q.x, Y.d - q.d) < 1.15 && !Y.by) Y.by = q.id;
    });
    if (Y.d >= G.ball) finishYac('td');
    else if (Y.by || Y.t > 12) finishYac('tackle');
    else if (Math.abs(Y.x) >= HALF - 0.3) finishYac('oob');
  }
  finishYac = function (kind) {
    // Not behind his own goal line.
    var Y = st.y, gain = kind === 'td' ? G.ball : Math.max(Math.min(Math.round(Y.d), Math.max(0, G.ball - 1)), G.ball - (SMALL ? 49 : 99));
    finish(function () { after({ t: 'catch', gain: gain, oob: kind === 'oob', dec: st.dec, yt: Y.t, kind: kind }); }, '', 0, Y);
    st.y = null;
  };

  // ---------------------------------------------------------------- The picture stays until "Next play"
  // after() sets up the next play at once. While a 2D play is ending that waits for the player.
  var ending = false, waits = false, lock = 0, baseNext = nextPlay, basePhase = setPhase, baseSnap = snap, baseEnd = endDrive;
  function finish(run, why, el, Y) {
    st.shot = { el: el, ball: G.ball, toGo: G.toGo, run: Y || null, why: why };
    ending = true; waits = false;
    try { run(); } finally { ending = false; }
  }
  nextPlay = function () {
    if (ending && !threeD) { waits = true; return; }
    st.shot = st.over = st.ver = null;
    return baseNext.apply(this, arguments);
  };
  setPhase = function (p) {
    if (p !== 'pre' || !waits) return basePhase(p);
    waits = false;
    basePhase('hold');
    $('go').disabled = false; $('go').textContent = 'Next play';
  };
  snap = function () {
    // A second press right after "Next play" is not the snap: first the play is called.
    if (performance.now() < lock) return;
    if (phase !== 'hold') return baseSnap.apply(this, arguments);
    lock = performance.now() + 400;
    nextPlay(); setPhase('pre');
  };
  endDrive = function () {
    var why = ending && !threeD && st.shot && st.shot.why, out = baseEnd.apply(this, arguments);
    // Why the last play went wrong stays with how the drive ended.
    if (why) $('msg').textContent = why + ' ' + $('msg').textContent;
    return out;
  };

  // ---------------------------------------------------------------- Drawing
  var baseDraw = draw;
  // The drill's own picture at a moment of the rep, with the field as it was on that play.
  function paint(as, el) {
    var ph = phase, t0 = st.t0, ball = G.ball, toGo = G.toGo;
    phase = as; st.t0 = Date.now() - el;
    if (st.shot) { G.ball = st.shot.ball; G.toGo = st.shot.toGo; }
    try { baseDraw(); } finally { phase = ph; st.t0 = t0; G.ball = ball; G.toGo = toGo; }
  }
  function look(y) { if (window.QBLens) QBLens.follow(y); }
  function rep(el) {
    // A deep ball: the picture goes with the man it is thrown to.
    var to = st.over && st.over.flight;
    look(to ? st.rep.at(to.p, el / 1000).y : undefined);
    paint('read', el);
    var v = st.ver, by = v && v.by && shown().filter(function (d) { return d.id === v.by; })[0];
    if (by) flag.ring2d(g, by.x, by.y, '#F87171', 17);
    if (v && v.ans >= 0 && el >= v.when * 1000 - 60) { var q = st.rep.at(v.ans, el / 1000); flag.ring2d(g, q.x, q.y, '#4ADE80', 21); }
    if (st.over) flag.ball2d(g, { rep: st.rep, after: st.over, el: el, qb: { x: QBX, y: QBY }, view: VIEW });
  }
  function man(q, j, faded) {
    g.globalAlpha = faded ? 0.45 : 1;
    g.fillStyle = '#fff'; g.beginPath(); g.arc(q.x, q.y, 14, 0, 7); g.fill();
    g.fillStyle = '#0A1628'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText(st.play.r[j].c === 'BLOCK' ? 'B' : String(j + 1), q.x, q.y + 5);
    g.globalAlpha = 1;
  }
  function chase(Y) {
    look(px(Y.x, Y.d).y);
    paint('chase', 0);
    Y.men.forEach(function (m) { man(px(m.at[0], m.at[1]), m.j, true); });
    Y.defs.forEach(function (d) { var q = px(d.x, d.d); flag.dot(g, q.x, q.y, '#DC2626', d.l); if (d.id === Y.by) flag.ring2d(g, q.x, q.y, '#F87171', 17); });
    var at = px(Y.x, Y.d);
    man(at, Y.i);
    g.save(); g.translate(at.x + 11, at.y + 8); g.scale(1, 0.62); g.fillStyle = '#8B4A1F'; g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); g.stroke(); g.restore();
  }
  draw = function () {
    if (threeD) return baseDraw.apply(this, arguments);
    look();
    if (phase === 'fly' && st.over) {
      var now = performance.now(), el = flag.later2d(st.over);
      // The game clock runs while the ball is in the air, and stops when it is caught or down.
      var dead = Math.min(now, st.over.t0 + (st.over.flight ? st.over.flight.ms : 0));
      if (!G.tryPts && dead > st.over.tick) { G.clock = Math.max(0, G.clock - (dead - st.over.tick) / 1000); st.over.tick = dead; $('clkT').textContent = fmt(G.clock); }
      rep(el);
      if (el >= st.over.last - 1) land();
      return;
    }
    if (phase === 'yac' && st.y) { chase(st.y); return; }
    if ((phase === 'hold' || phase === 'end') && st.shot) { if (st.shot.run) chase(st.shot.run); else rep(st.over ? flag.later2d(st.over) : st.shot.el); return; }
    return baseDraw.apply(this, arguments);
  };
})();
