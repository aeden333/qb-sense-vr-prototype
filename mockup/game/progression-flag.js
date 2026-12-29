/* QB Sense VR: 7v7 and 5v5 in Progression Reads. Load it after the drill's own script (and after
   seven-football.js and flag-football.js). With the 11v11 style it only binds the Style menu.

   In 7v7 and 5v5 the drill uses that style's plays and defenses (seven-football.js, flag-football.js), the same
   ones as the other drills and the 3D view. Each rep is played out before the snap, every defender doing his
   job (QBFlag.rep2d), and the first open receiver in the read order follows from where they end up. Nobody may
   rush in some defenses: then the pass clock (7 seconds in 5v5, 4 in 7v7 at level 10) is what you beat. */
(function () {
  'use strict';
  var F = window.QBFlag;
  if (!F) return;
  F.bindSelect(document.getElementById('stylePick'));
  if (!F.on) return;
  var SEVEN = F.seven, RULES = F.RULES, NAME = SEVEN ? '7v7' : '5v5';
  var V = { x0: 320, sx: SEVEN ? 11 : 16, py: SEVEN ? 10 : 12 }, BALL = RULES.start;
  var LOOK = 1300;
  QB.y = LOS + 5 * V.py;

  // ---------------------------------------------------------------- Menus
  var concepts = Object.keys(F.CONCEPTS), covers = Object.keys(F.COVERAGES);
  function fill(select, names, first) {
    select.innerHTML = '';
    if (first) { var o0 = document.createElement('option'); o0.value = first[0]; o0.textContent = first[1]; select.appendChild(o0); }
    names.forEach(function (n) { var o = document.createElement('option'); o.value = n; o.textContent = n; select.appendChild(o); });
  }
  fill($('mode'), concepts, null);
  var r = document.createElement('option'); r.value = 'rand'; r.textContent = 'Random concept (new each rep)'; $('mode').appendChild(r);
  fill($('cov'), covers, ['Random', 'Random']);
  // The defense decides who rushes, so there is no pass-rush switch.
  var rush = $('rush'); if (rush && rush.parentNode) rush.parentNode.style.display = 'none';
  RANDIDS = concepts.slice();

  // ---------------------------------------------------------------- A play, in this drill's form
  function make(concept, coverage) {
    var b = F.build(concept, coverage, { ball: BALL }), p = F.play2d(b, V);
    return { n: p.r.length, name: NAME + ': ' + b.concept, built: b, ids: p.r.map(function (q) { return q.id; }),
      sx: p.r.map(function (q) { return q.x; }), sy: p.r.map(function (q) { return q.y; }), lab: p.r.map(function (q) { return q.n; }),
      fixed: p.r.map(function (q) { return q.p; }), note: b.read };
  }
  setMode = function (m) {
    if (m === 'rand') { S.rand = true; cfg = make(concepts[0], 'Cover 2'); S.mode = concepts[0]; $('modeNote').textContent = 'A new ' + NAME + ' concept is picked at random on every rep.'; return; }
    S.rand = false; S.mode = m; cfg = make(m, 'Cover 2'); $('modeNote').textContent = cfg.note;
  };

  // ---------------------------------------------------------------- The rep
  startRep = function () {
    S.rep++;
    if (S.rand) { var cur = S.mode, nx = cur; while (nx === cur && concepts.length > 1) nx = concepts[Math.floor(Math.random() * concepts.length)]; S.mode = nx; }
    st.cvg = S.cvSel === 'Random' ? covers[Math.floor(Math.random() * covers.length)] : S.cvSel;
    cfg = make(S.mode, st.cvg);
    st.routes = cfg.fixed; st.rn = cfg.lab.slice();
    var level = S.level || 1;
    // A rep where somebody gets open: this drill asks for the first open receiver.
    for (var tries = 0, began = performance.now(); tries < 12 && (tries < 4 || performance.now() - began < 250); tries++) {
      // "Random": another defense when this one takes everybody away.
      if (tries && tries % 3 === 0 && S.cvSel === 'Random') { st.cvg = covers[Math.floor(Math.random() * covers.length)]; cfg = make(S.mode, st.cvg); st.routes = cfg.fixed; st.rn = cfg.lab.slice(); }
      st.rushOn = cfg.built.rushers > 0;
      st.press = st.rushOn ? (cfg.built.rushers > 1 ? 2600 : 3150) + (10 - level) * 150 : RULES.passClock * 1000 + (SEVEN ? (10 - level) * 150 : 0);
      st.dur = (st.press + 2000) / 0.55;
      // Each new try lets a few more defenders be late.
      st.rep = F.rep2d({ built: cfg.built, view: V, los: LOS, order: true, none: false, ms: 60, sharp: 0.55 + level * 0.02 - (S.cvSel === 'Random' ? tries % 3 : tries) * 0.25, press: st.press / 1000, ball: BALL,
        lines: F.lines2d(cfg.n, pts, cfg.lab, cfg.ids, V, LOS) });
      if (st.rep.cov.indexOf(false) >= 0) break;
    }
    st.view = V; st.after = st.ver = null;
    st.cov = st.rep.cov;
    st.ans = st.cov.indexOf(false);
    // A moment to look at the defense before the snap.
    st.t0 = Date.now() + LOOK; st.on = true; st.done = false;
    $('repN').textContent = S.rep; $('go').disabled = true; $('clk').style.width = '100%';
    $('msg').style.color = '#F4F1EA'; $('covNote').textContent = '';
    $('msg').textContent = cfg.name + ' vs ' + st.cvg + '. Read ' + seq(cfg.n) + '. Who is the first open receiver?';
  };
  var baseFinish = finish;
  finish = function (p) {
    var was = st.on;
    baseFinish(p);
    if (!was || st.on) return;
    $('covNote').textContent = QBFlag.brief(cfg.built.note, cfg.ids, st.ver && st.ver.first);
    if (p === -2) $('msg').textContent = $('msg').textContent.replace('Out of time.', SEVEN ? 'The throw clock ran out.' : 'The ' + RULES.passClock + '-second pass clock ran out.');
  };
  // Where a receiver is: p is the share of the rep that is over (the page works in shares, the rep in seconds).
  rpos = function (i, p) {
    if (st.rep && (st.on || st.done)) return st.rep.at(i, p * st.dur * 0.55 / 1000);
    var a = pts(i)[0]; return { x: a[0], y: a[1] };
  };

  // ---------------------------------------------------------------- Drawing
  draw = function () {
    F.field2d(g, { W: W, H: H, x0: V.x0, sx: V.sx, py: V.py, los: LOS, ball: BALL, toGo: F.toGo(BALL) });
    var n = cfg.n, live = st.on || st.done, el = live ? elapsed() : 0, p = live ? cl(el / (st.dur * 0.55)) : 0, i, k;
    if (cfg.built) {
      g.strokeStyle = live ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.5)'; g.setLineDash([6, 6]); g.lineWidth = 2;
      for (i = 0; i < n; i++) { var a = pts(i); g.beginPath(); g.moveTo(a[0][0], a[0][1]); for (k = 1; k < a.length; k++) g.lineTo(a[k][0], a[k][1]); g.stroke(); }
      g.setLineDash([]);
    }
    var scan = st.rep && live ? st.rep.scan(el / 1000) : 0;
    for (var j = 0; j < n; j++) {
      var q = rpos(j, p);
      g.fillStyle = (st.on && scan === j) ? '#F59E0B' : '#fff'; g.beginPath(); g.arc(q.x, q.y, 15, 0, 7); g.fill();
      g.fillStyle = '#0A1628'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('' + (j + 1), q.x, q.y + 5);
      g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(cfg.lab[j], q.x, q.y + 30);
      if (st.done && ringed(j)) F.ring2d(g, q.x, q.y, '#4ADE80');
    }
    // The defense goes on top of the receivers: a covered man must look covered.
    if (cfg.built) {
      if (live && st.rep && st.rep.built === cfg.built) { st.def = F.defense2d({ rep: st.rep, view: V, los: LOS, el: el, press: st.press, qb: { x: QB.x, y: QB.y } }); F.drawDefense2d(g, st.def, st.done && st.ver && st.ver.by); }
      else F.lineup2d(cfg.built, V, LOS).forEach(function (d) { F.dot(g, d.x, d.y, '#DC2626', F.position(d.id)); });
    }
    if (st.done) F.ball2d(g, { after: st.after, rep: st.rep, el: el, qb: QB });
    g.fillStyle = '#F59E0B'; g.beginPath(); g.arc(QB.x, QB.y, 15, 0, 7); g.fill();
    g.fillStyle = '#0A1628'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('QB', QB.x, QB.y + 4);
  };
  // "Train again" asks for an 11v11 concept by its key; here it keeps one of this style's.
  applyCfg = function (m) { if (F.CONCEPTS[m]) { S.mode = m; cfg = make(m, 'Cover 2'); } };
  // The page has already set the 11v11 mode: show this style's first concept instead.
  setMode(concepts[0]);
})();
