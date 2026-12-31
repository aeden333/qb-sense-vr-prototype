/* QB Sense VR: the 0 to 100 score of a 3D rep (read-throw.html) as letters and averages. Used by the coaching report
   after a drive (Two-Minute Drill, Game Situations), Read & Throw, Red-Zone Decisions, and the Home, Results, Progress and Players tabs.
   Load it before them.

   A rep here is { score, parts, blitz, correct, outcome, away, off }. parts holds the points for decision, timing,
   placement and result; it is null for a play without a throw to a receiver (a sack, a throwaway).
   Plays of the 2D diagrams, and sessions saved before the score existed, have no score: they keep their accuracy, and
   the two are never averaged together. */
(function () {
  'use strict';
  // The most points per part. The same numbers as SCORE in read-throw.html.
  var OF = { decision: 40, timing: 20, placement: 20, result: 20 }, NAMES = { decision: 'Decision', timing: 'Timing', placement: 'Placement', result: 'Result' };
  // A is a Great rep on the rep's card, B a Good rep.
  var BANDS = [[90, 'A', '#14532D'], [75, 'B', '#16A34A'], [60, 'C', '#F59E0B'], [40, 'D', '#EA580C'], [0, 'F', '#DC2626']];
  var NONE = ['–', '#3A4D72'];
  // [letter, colour] for a score out of 100; without a score there is no letter.
  function letter(score) {
    if (score == null || !isFinite(score)) return NONE;
    var band = BANDS.filter(function (b) { return Math.round(score) >= b[0]; })[0] || BANDS[BANDS.length - 1];
    return [band[1], band[2]];
  }
  function mean(list) { return list.length ? list.reduce(function (a, b) { return a + b; }, 0) / list.length : null; }
  function hasScore(r) { return !!r && typeof r.score === 'number' && isFinite(r.score); }

  // One rep from what the 3D view reports about it (reportToDrive in read-throw.html).
  function rep(m) {
    return { score: m.score, parts: m.parts || null, blitz: !!m.blitz, correct: !!m.correct, outcome: m.outcome, away: !!m.away, off: m.off || '', rpo: !!m.rpo };
  }
  // Sacked, or out of time with the ball in hand.
  function held(r) { return r.outcome === 'sack' || r.outcome === 'passclock'; }
  // What a saved session keeps, as fields of its record: the average score, and as "parts" the average points per part over
  // its throws and the points lost without a throw (held: sacks and the clock; tossed: thrown away too soon, or to nobody).
  // Nothing when no rep has a score.
  function saved(reps) {
    var scored = (reps || []).filter(hasScore);
    if (!scored.length) return {};
    var thrown = scored.filter(function (r) { return r.parts; }), others = scored.filter(function (r) { return !r.parts && !r.rpo; });
    function lost(list) { return list.reduce(function (s, r) { return s + 100 - r.score; }, 0); }
    var parts = { reps: scored.length, throws: thrown.length, held: lost(others.filter(held)), tossed: lost(others.filter(function (r) { return !held(r) && !r.correct; })) };
    Object.keys(OF).forEach(function (k) { parts[k] = thrown.length ? Number(mean(thrown.map(function (r) { return r.parts[k]; })).toFixed(1)) : null; });
    ['late', 'early'].forEach(function (w) { parts[w] = thrown.filter(function (r) { return r.off === w; }).length; });
    return { score: Math.round(mean(scored.map(function (r) { return r.score; }))), parts: parts };
  }
  // The same score for a session saved to a player on the coach's device (Players tab). "graded" says it is this score:
  // without it, "score" is the accuracy, as the drills saved it before.
  function forPlayer(reps) {
    var score = saved(reps).score;
    return score == null ? {} : { score: score, graded: true };
  }
  function share(parts, k) { return parts[k] / OF[k] * 100; }

  // What to say about each part. The letter decides: A and B are good, F is poor.
  function advice(k, parts) {
    var v = share(parts, k), good = Math.round(v) >= 75;
    if (k === 'decision') return good ? 'Good choices. You threw to men with space.' : v >= 40 ? 'Some throws went to men without much space. Look for the man with the most space.' : 'Most throws went to covered men. Go to your next read, or throw it away when nobody is open.';
    if (k === 'timing') return good ? 'The ball came out on time.' : parts.late > parts.early ? 'You threw late. Let it go as he comes open, before the window closes.' : parts.early > parts.late ? 'You threw early. Wait until he makes his break.' : 'Throw as he comes open: after his break, before the window closes.';
    if (k === 'placement') return good ? 'Your throws were on target.' : 'Put the ball on him, or a little in front of him.';
    return good ? 'Your throws got the yards you needed.' : 'Look for catches that get you to the first down.';
  }
  // The one thing to work on: what cost the most points, of the three parts the player controls (the result follows from
  // them), the sacks and the throwaways. Less than 3 points a rep is nothing to work on.
  function focus(parts) {
    if (!parts || !parts.reps) return '';
    var cost = { held: parts.held || 0, tossed: parts.tossed || 0 };
    if (parts.throws) ['decision', 'timing', 'placement'].forEach(function (k) { cost[k] = (OF[k] - parts[k]) * parts.throws; });
    var worst = Object.keys(cost).sort(function (a, b) { return cost[b] - cost[a]; })[0];
    if (cost[worst] < 3 * parts.reps) return 'Strong reads, timing and throws. Keep it up.';
    if (worst === 'held') return SOONER;
    if (worst === 'tossed') return LOOK;
    return NAMES[worst] + ': ' + (Math.round(share(parts, worst)) >= 75 ? FINE[worst] : advice(worst, parts));
  }
  var SOONER = 'Get the ball out sooner, or throw it away.', LOOK = 'Look for the open man before you throw it away.';
  var FINE = {
    decision: 'Look for the man with the most space.',
    timing: 'Throw as he comes open: after his break, before the window closes.',
    placement: 'Put the ball on him, or a little in front of him.'
  };
  // The parts of several saved sessions together; a session with more throws counts for more.
  function partsOf(sessions) {
    var list = sessions.map(function (s) { return s.parts; }).filter(function (p) { return p && p.reps; }), out = {};
    if (!list.length) return null;
    ['reps', 'throws', 'held', 'tossed', 'late', 'early'].forEach(function (k) { out[k] = list.reduce(function (s, p) { return s + (p[k] || 0); }, 0); });
    Object.keys(OF).forEach(function (k) { out[k] = out.throws ? list.reduce(function (s, p) { return s + (p[k] || 0) * p.throws; }, 0) / out.throws : null; });
    return out;
  }

  // ---------------------------------------------------------------- The coaching report after a drive in 3D
  // rows of the drive itself (the clock) come from the page: [name, value, [letter, colour], tip].
  function report(box, reps, drive, win) {
    var scored = reps.filter(hasScore), sum = saved(reps), parts = sum.parts, all = letter(sum.score), rows = [];
    if (parts && parts.throws) Object.keys(OF).forEach(function (k) {
      var tip = k === 'result' && scored.some(function (r) { return r.outcome === 'intercepted'; }) ? 'An interception costs the most: that play gets 20 points at most.' : advice(k, parts);
      rows.push([NAMES[k], Math.round(parts[k]) + ' / ' + OF[k], letter(share(parts, k)), tip]);
    });
    // An RPO is judged on its read, not on the parts of a pass.
    var options = scored.filter(function (r) { return r.rpo; });
    if (options.length) {
      var read = Math.round(mean(options.map(function (r) { return r.score; })));
      rows.push(['RPO', options.length + ' play' + (options.length === 1 ? '' : 's') + ', ' + read + ' / 100', letter(read), read >= 75 ? 'You read your man well.' : 'Watch the man with the yellow ring. He goes for the run: throw. He stays with the pass: give.']);
    }
    var other = scored.filter(function (r) { return !r.parts && !r.rpo; });
    if (other.length) {
      var avg = Math.round(mean(other.map(function (r) { return r.score; })));
      rows.push(['No throw to a receiver', other.length + ' play' + (other.length === 1 ? '' : 's') + ', ' + avg + ' / 100', letter(avg),
        avg >= 75 ? 'You threw it away at the right time.' : other.some(held) ? SOONER : LOOK]);
    }
    rows = rows.concat(drive || []);
    var hot = scored.filter(function (r) { return r.blitz; }), five = window.QBFlag && window.QBFlag.on && !window.QBFlag.seven;
    var hotAvg = hot.length ? Math.round(mean(hot.map(function (r) { return r.score; }))) : null;
    rows.push([five ? 'Against the rusher' : 'Against the blitz', hot.length ? hot.length + ' play' + (hot.length === 1 ? '' : 's') + ', ' + hotAvg + ' / 100' : five ? 'No rusher' : 'No blitzes', letter(hotAvg),
      !hot.length ? (five ? 'Nobody rushed this drive.' : 'No blitzes this drive.') : hotAvg >= 75 ? (five ? 'You handled the rusher well.' : 'You handled the blitz well.') : five ? 'Find the rusher early and get the ball out sooner.' : 'Against the blitz, look for the hot read sooner.']);
    var short = 'You played well, but the drive came up short.';
    var say = { A: win ? 'Excellent drive. Move up a level.' : short, B: win ? 'Good drive. Clean up the lowest grade below.' : short + ' Clean up the lowest grade below.', C: 'Average drive. Clean up the lowest grade below.', D: 'Rough drive. Focus on one area at a time.', F: 'Tough drive. Focus on one area at a time.' }[all[0]];
    var html = '<h2>Coaching report</h2>' + (scored.length
      ? '<div class="overall"><span class="big" style="background:' + all[1] + '">' + all[0] + '</span><div><b>Drive grade: ' + all[0] + ' (' + sum.score + ' of 100)</b><span>' + say + '</span></div></div>'
      : '<p class="key">No plays this drive.</p>');
    rows.forEach(function (r) { html += '<div class="row"><span>' + r[0] + ': <b>' + r[1] + '</b><br><span class="tip">' + r[3] + '</span></span><span class="grade" style="background:' + r[2][1] + '">' + r[2][0] + '</span></div>'; });
    html += '<p class="key">The drive grade is the average score of your plays: A 90 and up, B 75, C 60, D 40, F below 40. The clock does not change it.</p>';
    box.innerHTML = html;
  }
  // The line under the report when the drive ended on an interception, from the score of that throw.
  // Empty when the read was the mistake: the page has its own words for a forced throw.
  function pickTip(reps) {
    var last = reps[reps.length - 1], p = last && last.outcome === 'intercepted' && last.parts;
    if (!p || p.decision < 26) return '';
    var t = share(p, 'timing'), pl = share(p, 'placement');
    return 'The read was right on the interception.' + (Math.min(t, pl) >= 90 ? '' : pl <= t ? ' ' + FINE.placement : last.off === 'early' ? ' Wait until he makes his break.' : ' Let it go as he comes open, before the window closes.');
  }
  // The first two numbers of the results: in 3D the average score and the good reps, in 2D the accuracy as before.
  function headline(on, reps, acc, good) {
    var score = saved(reps).score, name = function (el, text) { el.parentNode.firstChild.textContent = text + ' '; };
    name(acc, on ? 'Average score' : 'Accuracy'); name(good, on ? 'Good reps' : 'Correct');
    if (on) acc.textContent = score == null ? '–' : score + ' / 100';
  }

  window.QBGrades = { OF: OF, letter: letter, rep: rep, saved: saved, forPlayer: forPlayer, hasScore: hasScore, focus: focus, partsOf: partsOf, report: report, pickTip: pickTip, headline: headline };
})();
