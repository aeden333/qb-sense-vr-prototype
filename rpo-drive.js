// RPOs in the drives (Two-Minute Drill, Game Situations), 3D view, 11v11: when one of the three "Call the play" boxes is an RPO,
// and what the 3D view needs to play it. rpo.js has the plays, read-throw.html plays them, play-pick.js shows the boxes.
// The situation alone decides whether there is an RPO box, never the defense that was called: a box must not give it away.
(function () {
  'use strict';
  var R = window.QBRpo, C = window.QBCalls;
  if (!R || !C) return;
  // How often a box is an RPO, and which one. Short yardage, the red zone and a lead to protect are where it is called most.
  // Trailing late the clock is in the way: a run ends in bounds.
  var OFTEN = { short: 0.7, goalLine: 0.6, protect: 0.7, redZone: 0.5, backedUp: 0.35, hurry: 0.4 }, NORMAL = 0.45;
  var NEVER = ['long', 'lastChance', 'hailMary'];
  var WHICH = {
    short: { 'RPO Slant': 1.2, 'RPO Stick': 1.5, 'RPO Bubble': 0.8 },
    goalLine: { 'RPO Slant': 1.2, 'RPO Stick': 1.2, 'RPO Bubble': 0.3 },
    backedUp: { 'RPO Slant': 1, 'RPO Stick': 1, 'RPO Bubble': 0.4 },
    hurry: { 'RPO Slant': 0.8, 'RPO Stick': 1, 'RPO Bubble': 1.5 },
  };
  var last = '';
  function chance(sit) {
    var keys = C.situations(sit), late = sit.clock !== undefined && sit.clock <= 12 && !(sit.deficit > 0);
    if (keys.some(function (k) { return NEVER.indexOf(k) >= 0; }) || (sit.down === 4 && sit.toGo > 3)) return 0;
    // With only seconds left a run that stops short ends the game: only from the 5 in, where it is the last play anyway.
    if (late && sit.ball > 5) return 0;
    var known = keys.filter(function (k) { return OFTEN[k] !== undefined; }).map(function (k) { return OFTEN[k]; });
    return known.length ? Math.max.apply(null, known) : NORMAL;
  }
  function name(sit) {
    var keys = C.situations(sit), names = Object.keys(R.PLAYS), sum = 0;
    var w = names.map(function (n) { var x = n === last ? 0.4 : 1; keys.forEach(function (k) { if (WHICH[k]) x *= WHICH[k][n] || 1; }); sum += x; return x; });
    var r = Math.random() * sum, i = 0;
    while (i < names.length - 1 && (r -= w[i]) > 0) i++;
    return names[i];
  }
  // The play as a card, in the units of the 2D diagrams (the ball at 320). The throw comes first and the back fifth, so the card
  // draws them in the colours of the two buttons: Throw blue, Give green.
  function card(play, side) {
    var p = R.PLAYS[play], way = side === 'left' ? -1 : 1, at = function (q) { return [320 + q[0] * way * 9.4, -q[1] * 9.4]; };
    var others = Object.keys(p.align).filter(function (id) { return id !== p.target && id !== 'RB'; });
    return [[p.align[p.target]].concat(p.route).map(at)].concat(others.map(function (id) { return [at(p.align[id])]; }), [[p.align.RB, [0.2, -4.4], [-0.95, 0.2], [-1.4, 6]].map(at)]);
  }
  window.QBRpoDrive = {
    chance: chance,
    // An RPO for this situation, or null. x: where the ball is across the field (0 the middle, more than 0 the right hash): the
    // read and the throw go to the wide side.
    offer: function (sit, x, level) {
      if (!sit || Math.random() >= chance(sit)) return null;
      var play = name(sit), side = x > 0 ? 'left' : x < 0 ? 'right' : Math.random() < 0.5 ? 'left' : 'right';
      return { name: play, lines: card(play, side), setup: { play: play, side: side, level: level <= 3 ? 'easy' : level <= 7 ? 'normal' : 'hard' } };
    },
    picked: function (offer) { last = offer.name; },
    // The two buttons once, before the first RPO: the same card as in the RPO drill, so whoever knows it does not see it again.
    teach: function () {
      if (!window.QBHowTo) return;
      var keys = matchMedia('(hover: hover) and (pointer: fine)').matches, how = document.createElement('div');
      how.setAttribute('data-title', 'RPO: give it or throw it');
      how.innerHTML = 'Read the defender with the <b>yellow ring</b> after the snap.<br><br>He goes for the <b>run</b>: press <b>Throw</b>' + (keys ? ' (Space)' : '') + '.<br>He stays with the <b>pass</b>: press <b>Give</b>' + (keys ? ' (G)' : '') + '.<br><br>Wait for his first steps, then decide fast.';
      window.QBHowTo.once('rpo-3d', how);
    },
  };
})();
