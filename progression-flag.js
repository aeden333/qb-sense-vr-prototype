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
    for (var tries = 0; tries < 4; tries++) {
      st.rep = F.rep2d({ built: cfg.built, view: V, los: LOS, none: false, sharp: 0.55 + level * 0.02,
        recvAt: function (p) { return cfg.ids.map(function (id, j) { var q = rpos(j, p); return { id: id, x: q.x, y: q.y }; }); } });
      if (st.rep.cov.indexOf(false) >= 0) break;
    }
    st.cov = st.rep.cov;
    st.ans = st.cov.indexOf(false);
    if (st.ans < 0) { st.cov[0] = false; st.ans = 0; }
    st.rushOn = cfg.built.rushers > 0;
    st.dur = 3000;
    st.press = st.rushOn ? (cfg.built.rushers > 1 ? 2600 : 3150) + (10 - level) * 150 : RULES.passClock * 1000 + (SEVEN ? (10 - level) * 150 : 0);
    st.t0 = Date.now(); st.on = true; st.done = false;
    $('repN').textContent = S.rep; $('go').disabled = true; $('clk').style.width = '100%';
    $('msg').style.color = '#F4F1EA'; $('covNote').textContent = '';
    $('msg').textContent = cfg.name + ' vs ' + st.cvg + '. Read ' + seq(cfg.n) + '. Who is the first open receiver?';
  };
  var baseFinish = finish;
  finish = function (p) {
    var was = st.on;
    baseFinish(p);
    if (!was) return;
    $('covNote').textContent = cfg.built.note;
    if (p === -2) $('msg').textContent = $('msg').textContent.replace('Read timeout. No rush, but you ran out of time.', SEVEN ? 'The throw clock ran out.' : 'The ' + RULES.passClock + '-second pass clock ran out.');
  };

  // ---------------------------------------------------------------- Drawing
  draw = function () {
    F.field2d(g, { W: W, H: H, x0: V.x0, sx: V.sx, py: V.py, los: LOS, ball: BALL, toGo: F.toGo(BALL) });
    var n = cfg.n, live = st.on || st.done, el = live ? elapsed() : 0, p = live ? cl(el / (st.dur * 0.55)) : 0, i, k;
    if (cfg.built) {
      g.strokeStyle = live ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.5)'; g.setLineDash([6, 6]); g.lineWidth = 2;
      for (i = 0; i < n; i++) { var a = pts(i); g.beginPath(); g.moveTo(a[0][0], a[0][1]); for (k = 1; k < a.length; k++) g.lineTo(a[k][0], a[k][1]); g.stroke(); }
      g.setLineDash([]);
      if (live && st.rep && st.rep.built === cfg.built) { st.def = F.defense2d({ rep: st.rep, view: V, los: LOS, el: el, press: st.press, p: p, qb: { x: QB.x, y: QB.y } }); F.drawDefense2d(g, st.def); }
      else F.lineup2d(cfg.built, V, LOS).forEach(function (d) { F.dot(g, d.x, d.y, '#DC2626', F.position(d.id)); });
      g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.textAlign = 'left'; g.fillText(cfg.name + (live ? ' | ' + st.cvg : ''), 10, 22);
    }
    var scan = Math.min(n - 1, Math.floor((el / (st.dur * 0.5)) * n));
    for (var j = 0; j < n; j++) {
      var q = rpos(j, p);
      g.fillStyle = (st.on && scan === j) ? '#F59E0B' : '#fff'; g.beginPath(); g.arc(q.x, q.y, 15, 0, 7); g.fill();
      g.fillStyle = '#0A1628'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('' + (j + 1), q.x, q.y + 5);
      g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(cfg.lab[j], q.x, q.y + 30);
      if (st.done && !st.cov[j]) { g.strokeStyle = '#4ADE80'; g.lineWidth = 3; g.beginPath(); g.arc(q.x, q.y, 22, 0, 7); g.stroke(); }
    }
    g.fillStyle = '#F59E0B'; g.beginPath(); g.arc(QB.x, QB.y, 15, 0, 7); g.fill();
    g.fillStyle = '#0A1628'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('QB', QB.x, QB.y + 4);
  };
  // "Train again" asks for an 11v11 concept by its key; here it keeps one of this style's.
  applyCfg = function (m) { if (F.CONCEPTS[m]) { S.mode = m; cfg = make(m, 'Cover 2'); } };
  // The page has already set the 11v11 mode: show this style's first concept instead.
  setMode(concepts[0]);
})();
