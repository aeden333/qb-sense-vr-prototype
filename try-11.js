/* QB Sense VR: the try after a touchdown in 11v11, for the Two-Minute Drill and Game Situations. Load it last of
   the drill's scripts. In 5v5 and 7v7 it does nothing: flag-drive.js has their tries.

   When the touchdown alone does not settle the game (you are tied, or 1 or 2 points behind), the drive goes on
   with one untimed play: kick the extra point, or go for two from the 2. Ahead after the touchdown, or still more
   than 2 behind, the drive ends there and the extra point is counted as made. */
(function () {
  'use strict';
  if (window.QBFlag && window.QBFlag.on) return;
  if (typeof nextPlay !== 'function' || typeof after !== 'function' || typeof G === 'undefined') return;
  var SPOT = 2, GREEN = '#14532D', RED = '#DC2626', fg = $('fg'), fgText = fg.textContent;
  function margin() { return G.us - G.them; }
  // Touchdowns of this drive: thrown, or run in on an RPO (rpo-drive.js).
  function scored() { return G.td + (G.runTd || 0); }
  function mayKick() { return phase === 'pre' && !!G.tryPts && scored() > 0 && margin() >= -1; }
  function say(text, colour) { $('msg').style.color = colour; $('msg').textContent = text; }

  // The "Two-point conversion" scenario is a try from the start.
  window.flagStart = function () {
    G.tryPts = 0;
    if ($('scenario') && $('scenario').value === 'twoPoint') startTry();
  };
  function startTry() { G.tryPts = 2; G.ball = SPOT; G.down = 1; G.toGo = SPOT; G.running = false; }

  var baseUpd = upd;
  upd = function () {
    baseUpd();
    if (!G.tryPts) return;
    var m = margin();
    $('dn').textContent = '2-point try';
    $('bs').textContent = 'opp ' + G.ball;
    $('situation').textContent = (m === 0 ? 'Tied game. ' : 'You are down ' + -m + '. ') + (mayKick()
      ? 'Press Kick for the extra point (1), or Snap to go for two. One play, no clock.'
      : m === -2 ? 'Two points tie it. One play, no clock.' : 'Two points win it. One play, no clock.');
  };
  var baseSB = renderSB;
  renderSB = function () {
    baseSB();
    if (G.tryPts && phase !== 'end' && !$('scoreboard').classList.contains('hidden')) setText('sbDown', '2-point try');
  };
  var basePhase = setPhase;
  setPhase = function (p) {
    basePhase(p);
    var label = G.tryPts ? 'Kick the extra point' : fgText;
    if (fg.textContent !== label) fg.textContent = label;
    if (G.tryPts) { $('to').disabled = $('sp').disabled = true; fg.disabled = !mayKick(); }
  };
  var baseTimeout = useTimeout, baseSpike = spike, baseKick = kick;
  useTimeout = function () { if (!G.tryPts) baseTimeout(); };
  spike = function () { if (!G.tryPts) baseSpike(); };
  // An extra point is a short kick: 94 in 100 go in.
  kick = function () { if (!G.tryPts) baseKick(); else if (mayKick()) finish('Extra point', Math.random() < 0.94, 1); };
  // The button was wired to the drill's own kick: during a try this one answers instead.
  fg.addEventListener('click', function (e) { if (G.tryPts) { e.stopImmediatePropagation(); kick(); } }, true);

  var baseAfter = after;
  after = function (o) {
    if (G.tryPts) { tryOver(o); return; }
    if ((o.t !== 'catch' && o.t !== 'run') || G.ball - o.gain > 0 || margin() + 6 > 0 || margin() + 6 < -2) { baseAfter(o); return; }
    if (o.t === 'run') { G.runs = (G.runs || 0) + 1; G.runYds = (G.runYds || 0) + o.gain; G.runTd = (G.runTd || 0) + 1; } else { G.comp++; G.yds += o.gain; G.td++; }
    sbScore(6); startTry();
    var m = margin();
    say('TOUCHDOWN! ' + (m === 0 ? 'The game is tied. Kick the extra point or go for two to win it.'
      : m === -1 ? 'You still trail by 1. Kick to tie, or go for two to win.' : 'You still trail by 2. Go for two to tie it.'), GREEN);
    sbFlag('Touchdown');
    nextPlay(); if (threeD) setup3d(false); setPhase('pre');
  };
  // The throw on a try does not count in the passing stats.
  function tryOver(o) {
    // A flag on an RPO: 5 yards back, and the try again.
    if (o.t === 'flag') { G.ball += 5; G.toGo = G.ball; sbFlag('Flag', 'bad'); nextPlay(); if (threeD) setup3d(false); setPhase('pre'); return; }
    if (o.t === 'catch' || o.t === 'inc' || o.t === 'int') G.att = Math.max(0, G.att - 1);
    if (o.t === 'int') G.ints = Math.max(0, G.ints - 1);
    if (o.t === 'sack') G.sacks = Math.max(0, G.sacks - 1);
    $('covNote').textContent = 'The defense was in ' + st.cvg + '. ' + (threeD ? st.note3d || '' : COVNOTE[st.cvg] || '');
    finish('2-point try', (o.t === 'catch' || o.t === 'run') && G.ball - o.gain <= 0, 2);
  }
  function finish(name, good, points) {
    if (good) sbScore(points);
    var m = margin(), why = !good && !threeD && st.shot && st.shot.why ? st.shot.why + ' ' : '';
    endDrive((scored() ? 'Touchdown, ' : '') + name + (good ? ' good' : ' failed') + ' (' + (m > 0 ? 'win' : m === 0 ? 'tie' : 'loss') + ')', m > 0 || (m === 0 && (good || scored() > 0)));
    say(why + (good ? 'The ' + name.toLowerCase() + ' is good. ' : 'The ' + name.toLowerCase() + ' failed. ') + (m > 0 ? 'You win.' : m === 0 ? 'The game is tied.' : 'You come up ' + -m + ' short.'), good ? GREEN : RED);
    sbFlag(good ? 'Try is good' : 'No good', good ? '' : 'bad', true);
  }
})();
