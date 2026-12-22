/* QB Sense VR: 5v5 flag football and 7v7 in the two drives, Two-Minute Drill and Game Situations. Load it after the
   drill's own script (and before offensive-line.js). With the 11v11 style it does nothing at all.

   The drill keeps its clock, scoreboard, stats, coaching report and saving. This file replaces what flag
   football plays differently: the field, the plays and defenses (flag-football.js), the downs (midfield, then
   the goal line), the 7-second pass clock, flag pulls, safeties, no kicking, and the try after a touchdown.
   7v7 differs again (SEVEN below): first downs at the 25 and the 10, three downs, a 4-second throw clock, a hand
   on the ball carrier instead of a flag, a game clock that never stops, one blitz a game and its own overtime. */
(function () {
  'use strict';
  var flag = window.QBFlag;
  if (!flag || !flag.on || typeof nextPlay !== 'function' || typeof G === 'undefined') return;
  var RULES = flag.RULES, SEVEN = flag.seven, TWO = /twominute-sim/.test(location.pathname);
  var VIEW = { x0: 320, sx: SEVEN ? 11 : 16, py: 8 };
  // The canvas, for the code in the drill that measures with these: 8 pixels a yard deep, 16 across (11 in 7v7).
  PX = VIEW.py; SL = VIEW.x0 - RULES.width / 2 * VIEW.sx; SR = VIEW.x0 + RULES.width / 2 * VIEW.sx; QBY = LOSY + 5 * VIEW.py;

  // The Two-Minute Drill stores how far you trail; Game Situations stores the score difference (minus = trailing).
  function lead() { return TWO ? -G.deficit : G.deficit; }
  // How far ahead you are now, with the points scored on this drive.
  function margin() { return G.us - G.them; }
  function one(list) { return list[Math.floor(Math.random() * list.length)]; }
  function say(text, colour) { $('msg').style.color = colour; $('msg').textContent = text; }
  var GREEN = '#6EE7A0', AMBER = '#FCD34D', RED = '#FCA5A5';

  // ---------------------------------------------------------------- Downs and score
  // The line to gain, in yards to the goal line: midfield, and past it the goal line itself.
  function downText() {
    if (G.ot) return 'OT: beat ' + G.ot + ' yd';
    if (G.tryPts) return 'Try: ' + G.tryPts + ' pt' + (G.tryPts > 1 ? 's' : '');
    return ordn(G.down) + ' & ' + flag.toGoText(G.ball, G.toGo);
  }
  function need() {
    if (G.ot) return 'Overtime: one snap each from the 40, and the longest completion wins. They completed one for ' + G.ot + ' yards. Beat it.';
    if (G.tryPts) return G.tryPts === 1 ? '1-point try from the 5. One play, no clock.' : '2-point try from the 10. One play, no clock.';
    var d = lead();
    if (/first half/i.test(G.scenario || '')) return 'Tied game, end of the half. Score before time runs out.';
    if (d > 0) return 'You are up ' + d + '. Protect the lead and keep the clock moving.';
    if (d === 0) return 'Tied game. A touchdown wins it.';
    return 'You are down ' + -d + '. ' + (d > -6 ? 'A touchdown wins.' : d === -6 ? 'A touchdown ties it, then a 1-point try from the 5 wins.'
      : d === -7 ? 'You need a touchdown and a 2-point try from the 10.' : d === -8 ? 'A touchdown and a 2-point try from the 10 tie it.' : 'You need more than one score.');
  }
  spot = flag.spot;
  var baseUpd = upd;
  upd = function () {
    baseUpd();
    $('dn').textContent = downText();
    $('situation').textContent = need() + (!G.tryPts && G.ball <= RULES.noRun && G.ball > 0 ? ' No-run zone: pass plays only.' : '');
  };
  var baseSB = renderSB;
  renderSB = function () {
    baseSB();
    if (!$('scoreboard').classList.contains('hidden') && phase !== 'end') setText('sbDown', downText());
  };
  var basePhase = setPhase;
  setPhase = function (p) {
    basePhase(p);
    $('fg').disabled = true;
    // Spiking is allowed in the last two minutes, and there is no clock on a try.
    if (G.tryPts || G.clock > RULES.spikeInside) $('sp').disabled = true;
    if (G.tryPts || SEVEN) $('to').disabled = true;
  };
  var baseTimeout = useTimeout, baseSpike = spike;
  useTimeout = function () { if (!G.tryPts && !SEVEN) baseTimeout(); };
  spike = function () { if (!G.tryPts && G.clock <= RULES.spikeInside) baseSpike(); };
  kick = function () {};

  // ---------------------------------------------------------------- The next play
  // The Two-Minute Drill follows the switch on the Playbook page; Game Situations has its own menu.
  function useMine() { return TWO ? flag.mineActive() : $('playbookSource').value === 'saved'; }
  nextPlay = function () {
    var menu = $('coverageChoice'), before = st.built && st.built.concept, call, tries = 0, own = useMine() ? flag.randomMine(before) : null;
    do { call = flag.pick({ ball: G.ball, down: G.down, toGo: G.toGo, clock: G.tryPts || G.ot ? 600 : G.clock, deficit: lead(), blitzLeft: G.blitzLeft }); } while (!own && call.concept === before && ++tries < 8);
    // One of the user's own plays for this style instead of a built-in one. The defense is still called for the situation.
    if (own) call.concept = own;
    if (menu && flag.COVERAGES[menu.value]) { call.coverage = menu.value; call.blitz = Math.max(0, flag.COVERAGES[menu.value].rushers - 1); }
    if (flag.COVERAGES[call.coverage].once) G.blitzLeft = false;
    st.call = call; st.built = flag.build(call.concept, call.coverage, { ball: G.ball });
    st.play = flag.play2d(st.built, VIEW); st.def = null; st.pv = true;
    // "Extra" rushers are the ones beyond the usual single rusher: a double rush counts as a blitz.
    st.cvg = call.coverage; st.extra = call.blitz;
    var none = Math.random() < 0.25, has, n = st.play.r.length;
    // The rep is played out first: who is open follows from how each defender does his job (flag-football.js).
    st.rep = flag.rep2d({ built: st.built, view: VIEW, los: LOSY, none: none, sharp: 0.6 + (TWO ? 0 : (G.level - 1) * 0.02),
      recvAt: function (p) { return st.play.r.map(function (r, j) { var q = rpos(j, p); return { id: r.id, x: q.x, y: q.y }; }); } });
    st.cov = st.rep.cov; has = st.cov.indexOf(false) >= 0;
    st.ans = has ? st.cov.indexOf(false) : n;
    st.dur = 3000;
    // Nobody rushes in some defenses: then the 7-second pass clock is all you have to beat. In 7v7 that is every
    // play: 4 seconds at level 10, a little more on the easier levels.
    st.press = st.built.rushers ? (st.built.rushers > 1 ? 2600 : 3150) + (10 - G.level) * 150 : RULES.passClock * 1000 + (SEVEN ? (10 - G.level) * 150 : 0);
  };
  // The routes are already drawn for this field.
  pts = function (i) {
    var R = st.play.r[i], y = LOSY + R.y;
    return [[R.x, y]].concat(R.p.map(function (p) { return [R.x + p[0], Math.max(10, y + p[1])]; }));
  };
  align = function () { return { cd: flag.lineup2d(st.built, VIEW, LOSY), sf: [], lb: [] }; };

  // ---------------------------------------------------------------- The 2D diagram
  function receiver(x, y, label, name, hot) {
    g.fillStyle = hot ? '#F59E0B' : '#fff'; g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill();
    g.fillStyle = '#0A1628'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText(label, x, y + 5);
    if (name) { g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(name, x, y + 28); }
  }
  function routeLines(colour) {
    g.strokeStyle = colour; g.setLineDash([6, 6]); g.lineWidth = 2;
    st.play.r.forEach(function (r, i) {
      var a = pts(i);
      g.beginPath(); g.moveTo(a[0][0], a[0][1]);
      for (var k = 1; k < a.length; k++) g.lineTo(a[k][0], a[k][1]);
      g.stroke();
    });
    g.setLineDash([]);
  }
  function caption(lines) {
    g.fillStyle = '#fff'; g.font = 'bold 12px sans-serif'; g.textAlign = 'left';
    lines.forEach(function (t, i) { g.fillText(t, 8, H - 12 - 16 * (lines.length - 1 - i)); });
  }
  draw = function () {
    flag.field2d(g, { W: W, H: H, x0: VIEW.x0, sx: VIEW.sx, py: VIEW.py, los: LOSY, ball: G.ball, toGo: Math.min(G.toGo, G.ball) });
    if (!st.built) return;
    if (phase === 'pre' && st.pv) {
      flag.lineup2d(st.built, VIEW, LOSY).forEach(function (d) { flag.dot(g, d.x, d.y, '#DC2626', flag.position(d.id)); });
      routeLines('rgba(255,255,255,.5)');
      st.play.r.forEach(function (r, j) { var a = pts(j)[0]; receiver(a[0], a[1], String(j + 1), r.n); });
      caption([st.built.concept, st.built.formationName]);
    }
    if (phase === 'read') {
      var el = Date.now() - st.t0, p = cl(el / (st.dur * 0.75)), n = st.play.r.length, scan = Math.min(n - 1, Math.floor(el / (st.dur * 0.5) * n));
      $('clk').style.width = Math.max(0, 1 - el / st.press) * 100 + '%';
      routeLines('rgba(255,255,255,.2)');
      var recv = st.play.r.map(function (r, j) { var q = rpos(j, p); return { id: r.id, x: q.x, y: q.y }; });
      st.def = flag.defense2d({ rep: st.rep, view: VIEW, los: LOSY, el: el, press: st.press, p: p, qb: { x: QBX, y: QBY } });
      flag.drawDefense2d(g, st.def);
      recv.forEach(function (q, j) { receiver(q.x, q.y, String(j + 1), st.play.r[j].n, scan === j); });
      caption([st.built.concept, st.built.formationName]);
    }
    if (phase === 'yac' && st.y) {
      st.y.defs.forEach(function (d) { flag.dot(g, d.x, d.y, '#DC2626', 'D'); });
      receiver(st.y.x, st.y.y, 'WR');
    } else { g.fillStyle = '#F59E0B'; g.beginPath(); g.arc(QBX, QBY, 14, 0, 7); g.fill(); g.fillStyle = '#0A1628'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('QB', QBX, QBY + 4); }
  };
  // After the catch he runs until a defender pulls his flag. The defenders start from where they really are.
  startYac = function (i, p) {
    var at = rpos(i, p), defs = (st.def && st.def.shown || []).filter(function (d) { return !d.rush; }).map(function (d) { return { x: d.x, y: d.y, l: 'D' }; });
    st.y = { x: at.x, y: at.y, t: 0, last: Date.now(), oob: !!st.play.r[i].oob, defs: defs };
    $('msg').textContent = $('msg').textContent.replace(/ He runs until.*$/, SEVEN ? ' He runs until a defender touches him.' : ' He runs until a defender pulls his flag.');
    setPhase('yac');
  };
  // The rusher got there, or nobody rushed and the pass clock ran out.
  sack = function () {
    if (phase !== 'read' || threeD) return;
    var rushed = st.built.rushers > 0;
    G.plays++; G.times.push(st.press / 1000); st.dec = st.press / 1000;
    if (rushed) { G.sacks++; if (TWO && st.extra > 0) G.pressureAtt++; }
    after({ t: rushed ? 'sack' : 'passclock', dec: st.dec, best: ' Best play: ' + nameOf(st.ans) + '.' });
  };

  // ---------------------------------------------------------------- What a play leads to
  after = function (o) {
    $('covNote').textContent = 'The defense was in ' + (threeD ? st.cvg + '. ' + (st.note3d || '') : st.built.note);
    if (G.tryPts) { tryOver(o); return; }
    if (G.ot) { overtimeOver(o); return; }
    if (o.t === 'int') { endDrive('Interception', false); return; }
    var stop = false, best = o.best || '', line = Math.max(0, G.ball - G.toGo);
    if (o.t === 'sack') {
      // In 7v7 nothing is ever spotted behind the 40.
      var lost = SEVEN ? Math.min(RULES.sackLoss, RULES.start - G.ball) : RULES.sackLoss;
      say((SEVEN ? 'The blitz got home: you were touched behind the line for a ' : 'Flag pulled behind the line for a ') + lost + '-yard loss.' + best, RED);
      G.ball += lost; G.down++; sbFlag('Sack', 'bad');
    } else if (o.t === 'passclock') {
      if (SEVEN) say('The throw clock ran out with the ball still in your hand: loss of down.' + best, RED);
      else say('The 7-second pass clock ran out: dead ball and loss of down. Nobody rushed, so you had time to work through every read.' + best, RED);
      G.down++; sbFlag(SEVEN ? 'Throw clock' : 'Pass clock', 'bad');
    } else if (o.t === 'inc') { G.down++; stop = true; }
    else if (o.t === 'catch') {
      G.ball -= o.gain; G.comp++; G.yds += o.gain;
      if (G.ball <= 0) { touchdown(); return; }
      // Nothing is ever spotted behind the 40, where a 7v7 drive starts.
      if (SEVEN) G.ball = Math.min(G.ball, RULES.start);
      stop = o.oob;
      var extra = '';
      if (line > 0 && G.ball <= line) {
        G.down = 1; line = G.ball - flag.toGo(G.ball); sbFlag('First down');
        extra = !SEVEN ? ' Past midfield: first down, four downs to score.' : line ? ' First down: three downs to reach the 10.' : ' First down inside the 10: three downs to score.';
      } else G.down++;
      $('msg').textContent = $('msg').textContent.replace(/ He runs until.*$/, '') + ' ' + (o.kind === 'oob' ? 'He ran out of bounds' : SEVEN ? 'He was touched down' : 'His flag was pulled')
        + (o.gain > 0 ? ' after a ' + o.gain + '-yard gain.' : o.gain < 0 ? ' for a loss of ' + -o.gain + '.' : ' for no gain.') + extra;
    }
    G.toGo = G.ball - line;
    if (!SEVEN && G.ball >= RULES.length) {
      G.them += RULES.safety; G.ball = RULES.length;
      upd(); endDrive('Safety', false); return;
    }
    if (G.down > RULES.downs) { upd(); endDrive('Turnover on downs', false); return; }
    if (G.clock <= 0) { upd(); endDrive('Time expired', false); return; }
    if (SEVEN) stop = false;
    G.running = !stop;
    $('msg').textContent += ' ' + (stop ? 'Clock stopped.' : SEVEN ? 'The clock keeps running.' : 'Clock is running.');
    nextPlay(); if (threeD) setup3d(false); setPhase('pre');
  };
  function touchdown() {
    G.td++; sbScore(RULES.touchdown);
    var m = margin();
    // Ahead after the touchdown, or too far behind for a try to matter: the drive is over.
    if (m > 0 || m < -2) { upd(); endDrive('Touchdown', true); return; }
    startTry(m === 0 ? 1 : 2);
    say('TOUCHDOWN! ' + (m === 0 ? 'The game is tied. A 1-point try from the 5 wins it.' : m === -1 ? 'You still trail by 1. A 2-point try from the 10 wins it.' : 'You still trail by 2. A 2-point try from the 10 ties it.'), GREEN);
    sbFlag('Touchdown');
    nextPlay(); if (threeD) setup3d(false); setPhase('pre');
  }
  function startTry(points) {
    G.tryPts = points; G.ball = points === 1 ? 5 : 10; G.down = 1; G.toGo = G.ball; G.running = false;
  }
  // 7v7 overtime: one snap from the 40 against the yards the other team gained on theirs.
  function overtimeOver(o) {
    var got = o.t === 'catch' ? Math.max(0, o.gain) : 0;
    if (o.t === 'catch') { G.comp++; G.yds += got; }
    if (got === G.ot) {
      G.ot = one(MARKS); G.ball = RULES.start; G.toGo = G.ot + 1; G.down = 1; G.running = false;
      say('Both completions went ' + got + ' yards, so overtime is played again. This time they gained ' + G.ot + '.', AMBER);
      nextPlay(); if (threeD) setup3d(false); setPhase('pre');
      return;
    }
    var won = got > G.ot, text = got + ' yards to ' + G.ot;
    if (won) sbScore(1); else G.them++;
    G.otText = (won ? 'You win overtime, ' : 'You lose overtime, ') + text + '.'; upd();
    endDrive('Overtime, ' + text + (won ? ' (win)' : ' (loss)'), won);
  }
  // One untimed play. Its throw does not count in the passing stats, as in the rule books.
  function tryOver(o) {
    var points = G.tryPts, good = o.t === 'catch' && G.ball - o.gain <= 0;
    if (o.t === 'catch' || o.t === 'inc' || o.t === 'int') G.att = Math.max(0, G.att - 1);
    if (o.t === 'int') G.ints = Math.max(0, G.ints - 1);
    if (good) sbScore(points);
    var m = margin(), name = points + '-point try', end = m > 0 ? 'win' : m === 0 ? 'tie' : 'loss';
    upd();
    endDrive((G.td ? 'Touchdown, ' : '') + name + (good ? ' good' : ' failed') + ' (' + end + ')', m > 0 || (m === 0 && (good || G.td > 0)));
  }
  var baseEnd = endDrive;
  endDrive = function (res, win) {
    baseEnd(res, win);
    var scored = /^Touchdown$/.test(res), tried = /-point try/.test(res), good = / good/.test(res), m = margin();
    if (/^Overtime, /.test(res)) { say(G.otText, win ? GREEN : RED); sbFlag(win ? 'You win' : 'Final', win ? '' : 'bad', true); }
    else if (scored) say('TOUCHDOWN! ' + (m > 0 ? 'You lead by ' + m + '.' : 'You still trail by ' + -m + '.'), GREEN);
    else if (tried) {
      say((good ? 'The ' + G.tryPts + '-point try is good. ' : 'The try failed. ') + (m > 0 ? 'You win.' : m === 0 ? 'The game is tied.' : 'You come up ' + -m + ' short.'), good ? GREEN : RED);
      sbFlag(good ? 'Try is good' : 'No good', good ? '' : 'bad', true);
    } else if (res === 'Safety') {
      say('Safety: your flag was pulled in your own end zone. Two points for the defense, and they get the ball.', RED);
      sbFlag('Safety', 'bad', true);
    }
  };

  // ---------------------------------------------------------------- The 3D view
  // Read & Throw plays the same call, from the same side, with the same defense.
  setup3d = function (fresh) {
    // In 7v7 the offense puts the ball on a hash to start; after that the 3D view spots it where the play ended.
    if (fresh) spot3d = SEVEN ? one([-1, 1]) * 6.67 : 0;
    to3d({ type: 'setup', fresh: fresh, concept: st.built.concept, side: st.built.side, coverage: st.built.coverage, customPlay: null, ball: G.ball, toGo: Math.min(G.toGo, G.ball), x: SEVEN ? spot3d : 0, sackBonus: (10 - G.level) * 0.15 });
  };
  var base3d = result3d;
  result3d = function (m) {
    if (m.outcome !== 'passclock') { base3d(m); return; }
    hold3d = true;
    G.times.push(m.time); G.plays++; st.dec = m.time; $('rt').textContent = m.time.toFixed(1) + 's';
    st.cvg = m.coverage; st.note3d = m.note;
    after({ t: 'passclock', dec: m.time });
  };

  // ---------------------------------------------------------------- Scenarios (Game Situations)
  // What the other team gained on its overtime snap.
  var MARKS = [6, 8, 10, 12, 15, 18, 23];
  var LIST = SEVEN ? {
    start: ['Start of a drive (the 40)', { ball: 40, down: 1, toGo: 15, clock: 240, deficit: 0, timeouts: 0 }],
    thirdLong: ['Third-and-15 from the 40', { ball: 40, down: 3, toGo: 15, clock: 120, deficit: -6, timeouts: 0 }],
    secondTen: ['Second-and-10, at the 35', { ball: 35, down: 2, toGo: 10, clock: 150, deficit: 0, timeouts: 0 }],
    thirdShort: ['Third-and-3, at the 28', { ball: 28, down: 3, toGo: 3, clock: 90, deficit: -4, timeouts: 0 }],
    atTwentyFive: ['First down at the 25', { ball: 25, down: 1, toGo: 15, clock: 100, deficit: 0, timeouts: 0 }],
    thirdTen: ['Third-and-5, at the 15', { ball: 15, down: 3, toGo: 5, clock: 60, deficit: -4, timeouts: 0 }],
    goalTen: ['First-and-goal from the 10', { ball: 10, down: 1, toGo: 10, clock: 60, deficit: 0, timeouts: 0 }],
    thirdGoal: ['Third-and-goal from the 5', { ball: 5, down: 3, toGo: 5, clock: 30, deficit: -4, timeouts: 0 }],
    tryOne: ['1-point try from the 5', { ball: 5, down: 1, toGo: 5, clock: 30, deficit: 0, timeouts: 0, tryPts: 1 }],
    tryTwo: ['2-point try from the 10', { ball: 10, down: 1, toGo: 10, clock: 30, deficit: -1, timeouts: 0, tryPts: 2 }],
    twominute: ['Two-minute drive', { ball: 40, down: 1, toGo: 15, clock: 120, deficit: -4, timeouts: 0 }],
    oneMinute: ['One minute left', { ball: 40, down: 1, toGo: 15, clock: 60, deficit: -6, timeouts: 0 }],
    hurryUp: ['20 seconds left, at the 25', { ball: 25, down: 1, toGo: 15, clock: 20, deficit: -4, timeouts: 0 }],
    overtime: ['Overtime: one throw from the 40', { ball: 40, down: 1, toGo: 15, clock: 60, deficit: 0, timeouts: 0, ot: true }],
    lastPlay: ['Last play of the game', { ball: 22, down: 2, toGo: 12, clock: 4, deficit: -4, timeouts: 0 }],
    comeback: ['Comeback drive, down 8', { ball: 40, down: 1, toGo: 15, clock: 90, deficit: -8, timeouts: 0 }],
    suddenChange: ['After an interception, ball on the 40', { ball: 40, down: 1, toGo: 15, clock: 75, deficit: -6, timeouts: 0 }],
    protectLead: ['Protect the lead', { ball: 40, down: 1, toGo: 15, clock: 75, deficit: 6, timeouts: 0 }]
  } : {
    ownFive: ['Start of a drive (own 5)', { ball: 45, down: 1, toGo: 20, clock: 240, deficit: 0, timeouts: 2 }],
    thirdLong: ['Third-and-12, own 13', { ball: 37, down: 3, toGo: 12, clock: 90, deficit: -6, timeouts: 2 }],
    fourthMid: ['Fourth-and-4 for midfield', { ball: 29, down: 4, toGo: 4, clock: 80, deficit: -4, timeouts: 2 }],
    thirdMid: ['Third-and-2 for midfield', { ball: 27, down: 3, toGo: 2, clock: 100, deficit: 0, timeouts: 1 }],
    backedUp: ['Backed up at your own 2', { ball: 48, down: 2, toGo: 23, clock: 120, deficit: 0, timeouts: 2 }],
    redzone: ['Third-and-goal from the 15', { ball: 15, down: 3, toGo: 15, clock: 45, deficit: 0, timeouts: 2 }],
    noRun: ['No-run zone: first-and-goal from the 5', { ball: 5, down: 1, toGo: 5, clock: 60, deficit: -4, timeouts: 1 }],
    fourthGoal: ['Fourth-and-goal from the 4', { ball: 4, down: 4, toGo: 4, clock: 20, deficit: -4, timeouts: 1 }],
    tryOne: ['1-point try from the 5', { ball: 5, down: 1, toGo: 5, clock: 30, deficit: 0, timeouts: 0, tryPts: 1 }],
    tryTwo: ['2-point try from the 10', { ball: 10, down: 1, toGo: 10, clock: 30, deficit: -1, timeouts: 0, tryPts: 2 }],
    twominute: ['Two-minute drive', { ball: 45, down: 1, toGo: 20, clock: 120, deficit: -4, timeouts: 2 }],
    twominuteNoTOs: ['Two-minute drive, no timeouts', { ball: 45, down: 1, toGo: 20, clock: 120, deficit: -6, timeouts: 0 }],
    winningDrive: ['Winning drive from midfield', { ball: 25, down: 1, toGo: 25, clock: 35, deficit: -4, timeouts: 1 }],
    lastPlay: ['Last play of the game', { ball: 28, down: 3, toGo: 3, clock: 4, deficit: -4, timeouts: 0 }],
    endHalf: ['End of the first half', { ball: 33, down: 1, toGo: 8, clock: 25, deficit: 0, timeouts: 1 }],
    overtime: ['Overtime series from midfield', { ball: 25, down: 1, toGo: 25, clock: 180, deficit: 0, timeouts: 1 }],
    comeback: ['Comeback drive, down 8', { ball: 45, down: 1, toGo: 20, clock: 90, deficit: -8, timeouts: 2 }],
    suddenChange: ['After an interception, at their 18', { ball: 18, down: 1, toGo: 18, clock: 75, deficit: -6, timeouts: 2 }],
    protectLead: ['Protect the lead', { ball: 40, down: 1, toGo: 15, clock: 75, deficit: 6, timeouts: 2 }]
  };
  function options(id, list) { $(id).innerHTML = list.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join(''); }
  if (!TWO) {
    SCENARIOS = {};
    Object.keys(LIST).forEach(function (k) { SCENARIOS[k] = LIST[k][1]; });
    options('scenario', [['random', 'Random scenario']].concat(Object.keys(LIST).map(function (k) { return [k, LIST[k][0]]; })));
    options('def', [['rand', 'Random'], ['-4', 'Down 4: a touchdown wins'], ['-6', 'Down 6: touchdown and a 1-point try'], ['-7', 'Down 7: touchdown and a 2-point try'], ['0', 'Tied game'], ['6', 'Up 6: protect the lead']]);
    // The menu offers the player's own plays for this style, if there are any.
    var saved = $('playbookSource').querySelector('[value="saved"]');
    if (!flag.myKeys().length) { saved.disabled = true; saved.textContent = 'Saved ' + flag.kind + ' plays (none yet)'; } else saved.textContent = 'Saved ' + flag.kind + ' plays';
    $('playbookSource').value = flag.mineActive() ? 'saved' : 'auto';
  } else {
    options('def', [['rand', 'Random'], ['4', 'Down 4 (a touchdown wins)'], ['6', 'Down 6 (touchdown and a 1-point try)'], ['7', 'Down 7 (touchdown and a 2-point try)']]);
    updPlaybookStatus = function () { var n = flag.myKeys().length; $('pbStatus').textContent = flag.mineActive() ? 'Your saved ' + flag.kind + ' plays (' + n + ')' : Object.keys(flag.CONCEPTS).length + ' built-in ' + flag.kind + ' plays, chosen for the situation' + (n ? '. Turn on My plays on the Playbook page to run your own' : ''); };
    updPlaybookStatus();
  }
  // Called by the drill's Start button once it has set up a drive: the spot, downs, timeouts and score of this style.
  window.flagStart = function () {
    var scenario = TWO ? null : SCENARIOS[$('scenario').value];
    G.tryPts = scenario && scenario.tryPts || 0;
    G.ot = scenario && scenario.ot ? one(MARKS) : 0; if (G.ot) G.toGo = G.ot + 1;
    // The defense may still have its one blitz, or it has used it already. There is none in overtime.
    G.blitzLeft = SEVEN && !G.ot && Math.random() < 0.6;
    if (!scenario) {
      G.ball = RULES.start; G.down = 1; G.toGo = flag.toGo(G.ball); G.timeouts = SEVEN ? 0 : one([1, 2]);
      if ($('def').value === 'rand') G.deficit = TWO ? one([4, 6, 7]) : one([-4, -6, -7, 0, 6]);
    }
    if (TWO) G.startTimeouts = G.timeouts;
    G.them = one([13, 19, 20, 25, 26, 27, 32]); G.us = G.them + lead();
    st.built = null; st.y = null;
    var name = G.scenario || '', half = /first half/i.test(name) ? '1H' : /overtime/i.test(name) ? 'OT' : '2H';
    document.querySelector('.sb-qtr').textContent = half;
  };

  // ---------------------------------------------------------------- Menus and wording
  var coach = document.querySelector('#setup .coach');
  if (coach && !$('coverageChoice')) {
    var label = document.createElement('label'), select = document.createElement('select');
    label.textContent = 'Defense '; select.id = 'coverageChoice'; label.appendChild(select);
    coach.insertBefore(label, coach.children[1] || null);
    options('coverageChoice', [['rand', 'Random']].concat(Object.keys(flag.COVERAGES).map(function (c) { return [c, c]; })));
  }
  $('fg').style.display = 'none';
  // No timeouts and no spike in 7v7: the clock never stops.
  if (SEVEN) { $('to').style.display = $('sp').style.display = 'none'; document.querySelectorAll('.sb-to').forEach(function (el) { el.style.visibility = 'hidden'; }); }
  ['.sb-us', '.sb-them'].forEach(function (team) { var last = document.querySelector(team + ' .sb-to i:nth-child(3)'); if (last) last.style.display = 'none'; });
  $('help3d').textContent = $('help3d').textContent.replace('M, P and K call a timeout, spike or kick.', SEVEN ? 'The ball has to be out before the throw clock runs out: 4 seconds at level 10.' : 'M and P call a timeout or a spike. If nobody rushes, you have 7 seconds before the pass clock runs out.');
  var RULE_TEXT = 'The field is 50 yards long and 25 wide. A drive starts on your own 5: four downs to cross midfield, then four downs to score. There is no kicking. Everybody can catch a pass, the center too. You may not run past the line. A rusher starts 7 yards off the line and nobody may block him. If nobody rushes, the 7-second pass clock ends the play: the down is lost and the ball comes back to the same spot. A pulled flag ends the run. Inside the 5 is the no-run zone, where only pass plays are allowed. A touchdown is 6 points, then a try for 1 point from the 5 or 2 points from the 10. Leagues differ in small ways, so check your own rule book.';
  var LEVELS7 = 'The plays and defenses change with the down, the spot and the clock. At level 10 you have the real 4 seconds of a 7v7 tournament to throw, and each easier level adds 0.15 seconds. The game clock counts down in real time and never stops, not even for an incompletion, so get to the line and snap it.' + (TWO ? ' Each drive starts with a random clock (0:10 to 2:00).' : '') + ' Your score is saved to the Progress tab.';
  var CUES7 = ['Nobody rushes but for one blitz a game, so the clock is your pass rush. Know your first two reads before the snap.', 'Find the safeties: one deep means Cover 1 or Cover 3, two deep Cover 2, Tampa 2 or Cover 2 Man, four across Cover 4, nobody deep Cover 0. Then check again after the snap: Cover 3 Rotate and Inverted Cover 2 change the picture.', 'See who runs with your receivers. Defenders who follow them are in man: use crossers and rubs. Defenders who stay home are in zone: throw into the space between two of them.', 'Know your line: the 25, then the 10, then the goal line. You only have three downs.', 'The running back is your last read. Two deep safeties often leave him open underneath.', 'The clock never stops. Late in the game, do not waste time on a throw that does not help you.', 'A throwaway costs a down but no yards. An interception ends the drive.'];
  if (SEVEN) RULE_TEXT = 'Half a football field at full width. A drive starts on the 40: three downs to reach the 25, three to reach the 10, then three to score. Five receivers against seven defenders. Nobody rushes, but the ball has to be out of your hand before the throw clock runs out, or the down is lost. The defense has one blitz a game, never on a snap from the 40: then the clock is off and nobody may block. Overtime is one throw each from the 40, and the longest completion wins. The center only snaps the ball, and you may not run. One hand on the ball carrier ends the play. The game clock never stops and there are no timeouts and no kicks. A touchdown is 6 points, then a try for 1 point from the 5 or 2 points from the 10. Tournaments write their own rules, so check yours: some allow one blitz a game, or four downs inside the 10.';
  document.querySelectorAll('[data-flag-text]').forEach(function (el) {
    var key = el.getAttribute('data-flag-text');
    if (key === 'rules') el.textContent = RULE_TEXT;
    if (key === 'levels') el.textContent = SEVEN ? LEVELS7 : 'The plays and defenses change with the down, the spot and the clock. At level 10 one rusher reaches you in 3.15 seconds in the 2D diagram, and each easier level adds 0.15 seconds. Two rushers get there sooner. The game clock counts down in real time. An incompletion, a throwaway or a run out of bounds stops it; a catch in bounds does not. A timeout stops it for free, and a spike (last two minutes) costs a down.' + (TWO ? ' Each drive starts with a random clock (0:10 to 2:00) and 1 or 2 timeouts.' : '') + ' Your score is saved to the Progress tab.';
    if (key === 'cues') el.innerHTML = (SEVEN ? CUES7 : ['Count the rushers first. Nobody 7 yards off and coming means you have 7 seconds.', 'Find the safeties: one deep often means man with a free safety, two deep Cover 2 or a 2-1-2, three deep Cover 3 or a 3-1, four across Cover 4, nobody deep Cover 0 or a blitz.', 'The center is a receiver. Nobody is on him in Cover 1, Cover 2 Man and Double Rush.', 'Know your line: midfield first, then the goal line. Fourth down before midfield needs a throw past the line, not short of it.', 'Sidelines and incompletions stop the clock. Catches in the middle do not.', 'A throwaway costs a down but no yards. An interception ends the drive.', 'Inside the 5 you have to pass, so the defense sits on it. Use rubs, slants and quick outs.']).map(function (t) { return '<li>' + t + '</li>'; }).join('');
  });
  if (typeof showView === 'function') showView();
})();
