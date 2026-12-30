// The weekly challenge: everybody gets the same five Read & Throw plays, once a week, for one score from 0 to 100 and a
// picture to share (window.QBWeekly). This file holds the weeks and their plays, the unfinished try, the card on the Home tab
// and the picture. The plays themselves run in read-throw.html?challenge.
//   - The same for everybody: a play below fixes the concept, coverage, formation, side and "draw", the one number that decides
//     how the rush, the blocks and the defenders move. read-throw.html also gives everybody the same throw help and the line's own
//     protection, and has no slow motion or top view while the play runs.
//   - One try a week. A play counts from the snap: leaving during it is a sack (LEFT points), and a reload goes on with the next.
//   - The result is saved like every Read & Throw series (qbsense_readthrow_results), with "challenge": the week. So it is on the
//     player's account, counts for badges and Progress, and another device knows that this week is played.
//   - No names: a player shares the picture and the link. The link carries only the score to beat.
// Load it after grades.js, and before plan-gate.js.
(function () {
  'use strict';
  if (window.QBWeekly) return;

  // true: every signed-in player, with or without a package, and it uses no free drill (plan-gate.js reads this).
  // false: only a package that has Read & Throw, or a free drill.
  var FREE = true;
  // A week starts on Monday, 08:00 UTC (1 AM in Arizona, 9 AM in Switzerland): the same moment everywhere. Week 1 started on
  // December 21, 2026, so week 2 starts on Monday, December 28.
  var START = Date.UTC(2026, 11, 21, 8), WEEK = 7 * 864e5;
  var LEFT = 20, HOLD = 12 * 36e5; // a try can be finished up to 12 hours after its first snap, also when the new week starts meanwhile
  // [concept, coverage, formation, side, draw]. Every play here was tried out: at least one throw scores 90 or more, and most
  // receivers are the wrong answer. A week that players have started must not change.
  // 52 weeks, one year of Mondays: after December 20, 2027 they start again.
  var PLAYS = [
    [['Stick', 'Cover 6', 'bunch', 'right', 0.48], ['Mesh', 'Cover 3 Cloud', '2x2', 'right', 0.56], ['Spacing', 'Cover 0', 'trips', 'left', 0.69], ['Shallow Cross', 'Cover 1', 'stack', 'right', 0.65], ['Slants', 'Cover 2 Man', '2x2', 'right', 0.08]],
    [['Flood', 'Cover 6', 'quads', 'right', 0.23], ['Y-Cross', 'Cover 1 Robber', 'trips', 'left', 0.12], ['Smash', 'Cover 3 Cloud', 'stack', 'left', 0.94], ['Bunch Rub', 'Cover 0', 'bunch', 'right', 0.69], ['China', 'Man', '2x2', 'left', 0.78]],
    [['Dagger', 'Cover 6', 'empty', 'left', 0.45], ['Drive', 'Cover 1 Robber', 'trips', 'left', 0.55], ['Post-Wheel', 'Man', 'stack', 'left', 0.48], ['Levels', 'Cover 0', 'empty', 'right', 0.03], ['Stick', 'Cover 3 Match', '2x2', 'right', 0.46]],
    [['Four Verticals', 'Cover 4', 'quads', 'left', 0.38], ['Post-Dig', 'Cover 6', 'trips', 'left', 0.5], ['Slant-Flat', 'Cover 3 Cloud', 'stack', 'right', 0.78], ['Dagger', 'Fire Zone', '2x2', 'right', 0.68], ['Fade-Out', 'Cover 1 Robber', '2x2', 'right', 0.98]],
    [['Spacing', 'Cover 3 Cloud', 'bunch', 'left', 0.91], ['Mesh', 'Man', 'empty', 'right', 0.7], ['China', 'Cover 0', 'trips', 'right', 0.71], ['Flood', 'Cover 3 Match', '2x2', 'left', 0.64], ['Smash', 'Cover 2 Man', 'trips', 'right', 0.89]],
    [['Bunch Rub', 'Cover 3 Match', 'bunch', 'right', 0.28], ['Dagger', 'Cover 2 Man', 'stack', 'left', 0.86], ['Y-Option', 'Simulated Blitz', '2x2', 'right', 0.53], ['Four Verticals', 'Man', 'quads', 'left', 0.94], ['Shallow Cross', 'Cover 1 Robber', 'empty', 'right', 0.23]],
    [['Drive', 'Fire Zone', 'trips', 'left', 0.36], ['Slant-Flat', 'Cover 3 Match', 'stack', 'right', 0.1], ['Mesh', 'Cover 3', 'empty', 'right', 0.4], ['Spacing', 'Cover 2', 'empty', 'right', 0.7], ['Smash', 'Man', 'bunch', 'left', 0.7]],
    [['Post-Dig', 'Tampa 2', 'trips', 'right', 0.53], ['Shallow Cross', 'Cover 4 Palms', 'empty', 'left', 0.23], ['Dagger', 'Cover 0', '2x2', 'left', 0.57], ['Slants', 'Cover 3 Match', 'trips', 'right', 0.74], ['Stick', 'Cover 2 Man', '2x2', 'right', 0.14]],
    [['Four Verticals', 'Cover 6', 'quads', 'left', 0.62], ['Mesh', 'Cover 2', '2x2', 'right', 0.91], ['Levels', 'Cover 1 Robber', 'empty', 'left', 0.85], ['Flood', 'Cover 2 Man', '2x2', 'right', 0.67], ['Snag', 'Cover 0', 'trips', 'right', 0.03]],
    [['Slant-Flat', 'Tampa 2', 'trips', 'left', 0.2], ['Drive', 'Cover 3 Match', 'empty', 'left', 0.78], ['Post-Wheel', 'Cover 2 Man', '2x2', 'left', 0.39], ['Smash', 'Cover 0', 'trips', 'right', 0.54], ['Stick', 'Man', '2x2', 'right', 0.16]],
    [['China', 'Cover 3', 'trips', 'left', 0.3], ['Four Verticals', 'Corner Blitz', 'empty', 'right', 0.35], ['Bunch Rub', 'Cover 1', 'bunch', 'right', 0.99], ['Spacing', 'Cover 1 Robber', 'bunch', 'right', 0.47], ['Slants', 'Cover 0', 'trips', 'right', 0.72]],
    [['Fade-Out', 'Cover 3 Rotate', '2x2', 'right', 0.77], ['Stick', 'Cover 0', 'bunch', 'right', 0.49], ['Y-Cross', 'Cover 1', 'trips', 'right', 0.82], ['Post-Dig', 'Cover 2', 'trips', 'right', 0.04], ['Flood', 'Man', 'quads', 'right', 0.02]],
    [['Y-Option', 'Cover 3 Rotate', '2x2', 'left', 0.1], ['Shallow Cross', 'Corner Blitz', 'empty', 'right', 0.05], ['Dagger', 'Cover 1', '2x2', 'left', 0.12], ['Bunch Rub', 'Cover 2 Man', 'bunch', 'right', 0.84], ['Smash', 'Cover 1 Robber', 'stack', 'right', 0.04]],
    [['Four Verticals', 'Cover 4 Palms', 'quads', 'right', 0.09], ['Mesh', 'Cover 6', 'empty', 'right', 0.01], ['Drive', 'Cover 0', 'stack', 'left', 0.52], ['Spacing', 'Cover 2 Man', 'trips', 'left', 0.66], ['China', 'Cover 1 Robber', '2x2', 'right', 0.92]],
    [['Smash', 'Corner Blitz', 'empty', 'right', 0.69], ['Dagger', 'Cover 3 Match', 'trips', 'left', 0.21], ['Stick', 'Cover 1 Robber', 'quads', 'right', 0.25], ['Levels', 'Cover 2 Man', 'trips', 'left', 0.39], ['Shallow Cross', 'Man', 'stack', 'right', 0.26]],
    [['China', 'Corner Blitz', 'trips', 'left', 0.5], ['Post-Dig', 'Cover 3', 'trips', 'right', 0.87], ['Mesh', 'Cover 2 Man', '2x2', 'right', 0.29], ['Flood', 'Cover 1 Robber', 'quads', 'right', 0.55], ['Spacing', 'Man', 'trips', 'left', 0.48]],
    [['Post-Wheel', 'Cover 3 Match', '2x2', 'left', 0.26], ['Slant-Flat', 'Cover 2', 'stack', 'right', 0.79], ['Smash', 'Cover 2 Man', 'bunch', 'left', 0.7], ['Shallow Cross', 'Cover 1', 'trips', 'left', 0.79], ['Levels', 'Cover 0', '2x2', 'left', 0.71]],
    [['Drive', 'Cover 2', 'empty', 'right', 0.59], ['Stick', 'Fire Zone', '2x2', 'right', 0.82], ['China', 'Cover 2 Man', 'trips', 'right', 0.11], ['Fade-Out', 'Cover 1', '2x2', 'left', 0.39], ['Four Verticals', 'Man', '2x2', 'left', 0.97]],
    [['Spacing', 'Cover 3 Cloud', '2x2', 'left', 0.87], ['Y-Cross', 'Cover 0', 'bunch', 'left', 0.88], ['Smash', 'Cover 4 Palms', 'empty', 'right', 0.64], ['Dagger', 'Cover 6', 'stack', 'right', 0.07], ['Flood', 'Cover 1', 'trips', 'left', 0.8]],
    [['Bunch Rub', 'Man', 'bunch', 'left', 0.94], ['Shallow Cross', 'Cover 0', '2x2', 'right', 0.48], ['Four Verticals', 'Cover 4', 'empty', 'left', 0.14], ['Stick', 'Cover 3 Match', 'quads', 'right', 0.56], ['Slants', 'Cover 1 Robber', '2x2', 'right', 0.93]],
    [['Flood', 'Cover 3 Match', 'bunch', 'right', 0.46], ['Spacing', 'Cover 1', 'quads', 'right', 0.58], ['Dagger', 'Cover 0', 'trips', 'right', 0.66], ['Smash', 'Cover 4', 'trips', 'right', 0.98], ['Mesh', 'Cover 1 Robber', '2x2', 'left', 0.2]],
    [['Flood', 'Cover 4 Palms', 'quads', 'right', 0.44], ['China', 'Cover 0', '2x2', 'left', 0.22], ['Slant-Flat', 'Cover 1 Robber', 'stack', 'left', 0.61], ['Drive', 'Cover 3 Match', 'trips', 'left', 0.23], ['Slants', 'Man', '2x2', 'right', 0.84]],
    [['Dagger', 'Cover 4 Palms', '2x2', 'right', 0.1], ['Shallow Cross', 'Cover 3', 'empty', 'right', 0.85], ['Four Verticals', 'Cover 0', 'quads', 'right', 1], ['Post-Wheel', 'Cover 1', 'trips', 'left', 0.35], ['Spacing', 'Cover 1 Robber', 'trips', 'left', 0.52]],
    [['Mesh', 'Cover 3 Rotate', '2x2', 'right', 0.97], ['Drive', 'Cover 3', 'stack', 'left', 0.29], ['Stick', 'Cover 0', 'empty', 'left', 0.53], ['Flood', 'Man', 'bunch', 'left', 0.66], ['Levels', 'Cover 1', 'trips', 'right', 0.59]],
    [['Dagger', 'Corner Blitz', 'trips', 'right', 0.09], ['Spacing', 'Cover 2', '2x2', 'right', 0.67], ['Shallow Cross', 'Cover 2 Man', 'empty', 'right', 0.38], ['Four Verticals', 'Cover 1', 'quads', 'right', 0.54], ['Smash', 'Man', 'trips', 'right', 0.54]],
    [['Post-Wheel', 'Cover 0', '2x2', 'left', 0.36], ['Drive', 'Cover 1', 'bunch', 'left', 0.65], ['Dagger', 'Cover 3 Rotate', 'stack', 'right', 0.35], ['Mesh', 'Cover 3 Cloud', 'empty', 'right', 0.75], ['Slants', 'Cover 2 Man', 'trips', 'left', 0.22]],
    [['Stick', 'Cover 4', 'bunch', 'left', 0.93], ['Four Verticals', 'Cover 6', 'trips', 'left', 0.44], ['Post-Dig', 'Cover 0', '2x2', 'right', 0.03], ['Smash', 'Cover 1 Robber', '2x2', 'left', 0.58], ['Shallow Cross', 'Man', 'empty', 'right', 0.91]],
    [['Y-Option', 'Fire Zone', '2x2', 'right', 0.89], ['Spacing', 'Tampa 2', 'quads', 'left', 0.87], ['Dagger', 'Cover 1 Robber', 'stack', 'left', 0.78], ['Post-Wheel', 'Cover 2 Man', 'trips', 'right', 0.17], ['Drive', 'Man', '2x2', 'right', 0.83]],
    [['Levels', 'Cover 3 Match', 'trips', 'right', 0.85], ['Four Verticals', 'Cover 4 Palms', 'trips', 'left', 0.54], ['Slant-Flat', 'Cover 2', '2x2', 'right', 0.72], ['Flood', 'Cover 1 Robber', 'bunch', 'left', 1], ['Slants', 'Cover 0', 'empty', 'right', 0.89]],
    [['Post-Dig', 'Cover 6', 'stack', 'left', 0.8], ['Spacing', 'Cover 0', 'empty', 'left', 0.74], ['China', 'Cover 4 Palms', 'trips', 'left', 0.25], ['Smash', 'Cover 2 Man', '2x2', 'left', 0.14], ['Drive', 'Cover 1 Robber', 'stack', 'right', 0.87]],
    [['Slant-Flat', 'Cover 2 Man', 'empty', 'right', 0.83], ['Mesh', 'Cover 3 Match', 'empty', 'left', 0.97], ['Dagger', 'Cover 1', 'stack', 'right', 0.26], ['Stick', 'Simulated Blitz', '2x2', 'right', 0.5], ['Spacing', 'Man', 'bunch', 'left', 0.09]],
    [['Four Verticals', 'Cover 3', 'empty', 'left', 0.6], ['Smash', 'Cover 3 Cloud', '2x2', 'right', 0.85], ['Y-Cross', 'Cover 1 Robber', 'bunch', 'right', 0.15], ['Shallow Cross', 'Cover 0', 'stack', 'right', 0.04], ['Levels', 'Man', 'trips', 'right', 0.25]],
    [['Slant-Flat', 'Cover 3', 'stack', 'left', 0.47], ['Drive', 'Cover 0', '2x2', 'left', 0.13], ['Spacing', 'Cover 3 Cloud', 'empty', 'left', 0.66], ['Smash', 'Cover 4 Palms', 'bunch', 'left', 0.92], ['Slants', 'Cover 1 Robber', 'trips', 'right', 0.25]],
    [['Four Verticals', 'Cover 4', 'trips', 'left', 0.55], ['Smash', 'Cover 6', 'empty', 'right', 0.11], ['Flood', 'Cover 2 Man', 'bunch', 'right', 0.07], ['China', 'Cover 1 Robber', 'trips', 'right', 0.36], ['Fade-Out', 'Cover 0', '2x2', 'right', 0.08]],
    [['Curl-Flat', 'Cover 3', 'trips', 'left', 0.92], ['Mesh', 'Cover 1 Robber', 'trips', 'left', 0.62], ['Stick', 'Cover 3 Match', 'empty', 'left', 0.75], ['Smash', 'Cover 0', 'bunch', 'right', 0.05], ['Slants', 'Man', 'trips', 'right', 0.12]],
    [['Curl-Flat', 'Fire Zone', 'stack', 'right', 0.58], ['Four Verticals', 'Man', 'empty', 'left', 0.84], ['Spacing', 'Cover 2 Man', 'bunch', 'right', 0.64], ['Drive', 'Cover 3 Match', '2x2', 'right', 0.51], ['Flood', 'Cover 1', 'quads', 'right', 0.44]],
    [['Mesh', 'Cover 4 Palms', 'empty', 'right', 0.21], ['Y-Cross', 'Cover 0', '2x2', 'left', 0.77], ['Spacing', 'Cover 3 Match', 'quads', 'right', 0.63], ['Smash', 'Cover 4', 'bunch', 'right', 0.3], ['China', 'Man', 'trips', 'right', 0.83]],
    [['Shallow Cross', 'Cover 4', 'empty', 'right', 0.67], ['Dagger', 'Cover 0', 'stack', 'left', 0.85], ['Drive', 'Cover 1', '2x2', 'left', 0.87], ['Post-Dig', 'Cover 3 Match', 'trips', 'left', 0.1], ['Flood', 'Man', '2x2', 'right', 0.04]],
    [['Four Verticals', 'Cover 3 Rotate', 'trips', 'right', 0.49], ['Slant-Flat', 'Cover 0', 'stack', 'left', 0.87], ['Stick', 'Cover 2 Man', 'bunch', 'right', 0.41], ['Spacing', 'Cover 1 Robber', 'empty', 'right', 0.46], ['Smash', 'Cover 3 Match', '2x2', 'left', 0.28]],
    [['China', 'Cover 6', 'trips', 'left', 0.28], ['Post-Dig', 'Cover 2', '2x2', 'right', 0.19], ['Flood', 'Cover 0', '2x2', 'right', 0.69], ['Smash', 'Cover 1 Robber', 'bunch', 'left', 0.73], ['Post-Wheel', 'Man', '2x2', 'left', 0.89]],
    [['Y-Cross', 'Cover 2 Man', 'bunch', 'left', 0.43], ['Four Verticals', 'Cover 0', 'empty', 'left', 0.61], ['Dagger', 'Cover 4 Palms', 'trips', 'right', 0.32], ['Stick', 'Cover 1', 'empty', 'right', 0.59], ['Slant-Flat', 'Cover 3 Match', '2x2', 'left', 0.25]],
    [['Flood', 'Cover 3 Match', 'quads', 'left', 0.26], ['Shallow Cross', 'Cover 2 Man', 'stack', 'right', 0.66], ['Smash', 'Cover 3', 'stack', 'right', 0.49], ['Spacing', 'Cover 0', 'bunch', 'left', 0.23], ['Drive', 'Cover 1 Robber', '2x2', 'right', 0.62]],
    [['Four Verticals', 'Cover 4 Palms', 'empty', 'left', 0.94], ['Slant-Flat', 'Cover 1', '2x2', 'left', 0.3], ['Mesh', 'Cover 3', '2x2', 'right', 0.88], ['Spacing', 'Man', 'quads', 'right', 0.75], ['Stick', 'Cover 0', 'trips', 'left', 0.51]],
    [['Spacing', 'Cover 2', 'bunch', 'left', 0.42], ['Fade-Out', 'Cover 3 Match', '2x2', 'left', 0.08], ['Post-Wheel', 'Cover 0', 'trips', 'left', 0.66], ['Levels', 'Cover 1', 'empty', 'left', 0.01], ['Smash', 'Cover 2 Man', 'stack', 'left', 0.07]],
    [['Drive', 'Corner Blitz', 'bunch', 'right', 0.39], ['Y-Cross', 'Cover 3 Match', '2x2', 'left', 0.99], ['Dagger', 'Man', 'trips', 'right', 0.76], ['Four Verticals', 'Cover 6', 'empty', 'right', 0.21], ['Shallow Cross', 'Cover 1', '2x2', 'left', 0.87]],
    [['Four Verticals', 'Cover 1 Robber', 'quads', 'left', 0.22], ['Slants', 'Cover 3 Match', '2x2', 'right', 0.62], ['Smash', 'Cover 3 Cloud', 'empty', 'left', 0.19], ['Levels', 'Cover 0', 'trips', 'left', 0.36], ['Post-Wheel', 'Cover 2 Man', 'stack', 'left', 0.33]],
    [['Drive', 'Man', 'bunch', 'left', 0.55], ['Curl-Flat', 'Cover 3 Match', 'empty', 'left', 0.03], ['Dagger', 'Corner Blitz', 'stack', 'left', 0.84], ['Flood', 'Cover 1 Robber', 'trips', 'left', 0.78], ['Fade-Out', 'Cover 2 Man', '2x2', 'left', 0.48]],
    [['Mesh', 'Tampa 2', 'empty', 'right', 0.11], ['Spacing', 'Cover 3 Cloud', 'quads', 'left', 0.83], ['Smash', 'Cover 0', 'stack', 'left', 0.78], ['Y-Option', 'Cover 3 Match', '2x2', 'right', 0.17], ['Four Verticals', 'Man', 'trips', 'left', 0.6]],
    [['Smash', 'Cover 2', '2x2', 'right', 0.12], ['Flood', 'Cover 2 Man', 'quads', 'right', 0.87], ['Stick', 'Cover 3 Match', 'bunch', 'left', 0.63], ['Y-Cross', 'Cover 0', 'trips', 'right', 0.3], ['Fade-Out', 'Man', '2x2', 'left', 0.89]],
    [['Post-Dig', 'Cover 3 Cloud', 'trips', 'right', 0.42], ['Drive', 'Cover 0', 'empty', 'right', 0.83], ['Curl-Flat', 'Cover 6', 'trips', 'left', 0.13], ['Shallow Cross', 'Cover 1 Robber', 'trips', 'left', 0.07], ['Spacing', 'Cover 2 Man', '2x2', 'right', 0.2]],
    [['Four Verticals', 'Corner Blitz', 'trips', 'left', 0.15], ['Y-Cross', 'Cover 1 Robber', '2x2', 'left', 0.75], ['Smash', 'Cover 6', 'bunch', 'left', 0.48], ['Dagger', 'Cover 1', 'empty', 'left', 0.22], ['Flood', 'Man', 'trips', 'right', 0.02]],
    [['Fade-Out', 'Simulated Blitz', '2x2', 'left', 0.07], ['Mesh', 'Cover 2 Man', 'trips', 'right', 0.57], ['Spacing', 'Tampa 2', 'bunch', 'right', 0.5], ['Levels', 'Cover 1 Robber', '2x2', 'left', 0.46], ['Post-Wheel', 'Man', 'trips', 'right', 0.44]]
  ];
  var TRY = 'qbsense_challenge_try', BEAT = 'qbsense_challenge_beat', RESULTS = 'qbsense_readthrow_results', REPS = 5;

  function read(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function write(key, value) { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* no storage: only for this visit */ } }
  function me() { try { return localStorage.getItem('qbsense_user') || 'guest'; } catch (e) { return 'guest'; } }

  // ---------------------------------------------------------------- Weeks
  function week(at) { return Math.max(1, Math.floor(((at || Date.now()) - START) / WEEK) + 1); }
  function ends(n) { return START + n * WEEK; }
  function plays(n) { return PLAYS[(n - 1) % PLAYS.length]; }
  // "New plays in 3 days"
  function left(n) {
    var h = Math.max(1, Math.ceil((ends(n) - Date.now()) / 36e5)), d = Math.round(h / 24);
    return h < 36 ? 'New plays in ' + h + ' hour' + (h === 1 ? '' : 's') : 'New plays in ' + d + ' days';
  }
  // Is this page the challenge? Not inside a drive, for a saved replay or for a guest.
  function asked() {
    var p = new URLSearchParams(location.search);
    return /read-throw(\.html)?$/.test(location.pathname) && p.has('challenge') && !p.has('drive') && !p.has('replay') && !p.has('guest') && window.self === window.top;
  }

  // ---------------------------------------------------------------- The try and the result
  // The finished challenge of a week: the first one, if two devices each saved one.
  function result(n) {
    var list = read(RESULTS), who = me();
    list = Array.isArray(list) ? list.filter(function (r) { return r && r.challenge === n && (r.email || 'guest') === who; }) : [];
    return list.sort(function (a, b) { return new Date(a.date) - new Date(b.date); })[0] || null;
  }
  // The five scores of a saved result.
  function scores(r) { return r && Array.isArray(r.scores) ? r.scores.map(Number).filter(isFinite) : []; }
  function unfinished() {
    var t = read(TRY);
    if (!t || t.email !== me() || !Array.isArray(t.reps)) return null;
    if (t.week !== week() && !(Date.now() - t.at < HOLD)) return null;
    return result(t.week) ? null : t;
  }
  // What the drill starts with: the week and the reps already played. A play left during the rep is a sack.
  function begin() {
    var t = unfinished() || { email: me(), week: week(), at: 0, reps: [], live: false };
    if (t.live) {
      var p = plays(t.week)[t.reps.length] || [];
      t.reps.push({ situation: p[0] + ' vs ' + p[1], concept: p[0], coverage: p[1], blitz: false, grade: 'sack', score: LEFT, parts: null, off: '', correct: false, outcome: 'sack', release: null, left: true });
      t.live = false;
      write(TRY, t);
    }
    return t;
  }
  function snapped(t) { if (!t.at) t.at = Date.now(); t.live = true; write(TRY, t); }
  function played(t, reps) { t.reps = reps.slice(); t.live = false; write(TRY, t); }
  function done() { write(TRY, null); }

  // ---------------------------------------------------------------- The score a friend sent (index.html?beat=87&week=3#challenge)
  (function () {
    var p = new URLSearchParams(location.search), s = p.get('beat'), n = Number(p.get('week'));
    if (/^\d{1,3}$/.test(s || '') && Number(s) <= 100 && n === week()) write(BEAT, { week: n, score: Number(s) });
  })();
  function beat() { var b = read(BEAT); return b && b.week === week() && b.score >= 0 && b.score <= 100 ? b.score : null; }
  function link(n, score) { return 'https://qbsense.com/index.html?beat=' + score + '&week=' + n + '#challenge'; }

  // ---------------------------------------------------------------- The picture (1080 x 1350)
  var FONT = '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
  function fonts() {
    var there = document.querySelector('link[href*="Barlow+Condensed"]'), ready = Promise.resolve();
    if (!there || there.dataset.wait) {
      ready = there ? there.ready : new Promise(function (ok) {
        there = document.createElement('link');
        there.rel = 'stylesheet';
        there.dataset.wait = '1';
        there.onload = there.onerror = function () { delete there.dataset.wait; ok(); };
        there.href = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Barlow:wght@400;500;600;700;800&display=swap';
        document.head.appendChild(there);
      });
      there.ready = ready;
    }
    if (!document.fonts || !document.fonts.load) return ready;
    // The browser knows the font only once the style sheet is in. Without it (no connection) the picture takes the next font.
    var got = ready.then(function () { return Promise.all(['600', '700', '800'].map(function (w) { return document.fonts.load(w + ' 60px "Barlow Condensed"'); })); }).catch(function () {});
    return Promise.race([got, new Promise(function (r) { setTimeout(r, 3000); })]);
  }
  function image(src) {
    return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; });
  }
  function letter(score) { return window.QBGrades ? window.QBGrades.letter(score) : ['', '#F59E0B']; }
  // Brighter on the dark picture than the letters' own colours.
  function tint(score) { return score >= 90 ? '#22C55E' : score >= 75 ? '#4ADE80' : score >= 60 ? '#FBBF24' : score >= 40 ? '#FB923C' : '#F87171'; }
  function rounded(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  // The largest size up to "size" at which the text fits.
  function fit(c, text, x, y, weight, size, width) {
    do { c.font = weight + ' ' + size + 'px ' + FONT; size -= 2; } while (c.measureText(text).width > width && size > 20);
    c.fillText(text, x, y);
  }
  // score null: the picture that announces a week.
  function draw(n, score, list) {
    return Promise.all([fonts(), image('/images/night-hero.jpg'), image('/images/logo-mark.png')]).then(function (got) {
      var W = 1080, H = 1350, k = document.createElement('canvas'), c, g, i, stadium = got[1], logo = got[2], has = score !== null && score !== undefined;
      k.width = W; k.height = H; c = k.getContext('2d');
      c.fillStyle = '#070F1E'; c.fillRect(0, 0, W, H);
      if (stadium) { var s = 760 / stadium.height; c.drawImage(stadium, (W - stadium.width * s) / 2 - 60, 0, stadium.width * s, 760); }
      g = c.createLinearGradient(0, 0, 0, 800);
      g.addColorStop(0, 'rgba(7,15,30,.72)'); g.addColorStop(0.5, 'rgba(7,15,30,.80)'); g.addColorStop(0.95, '#070F1E');
      c.fillStyle = g; c.fillRect(0, 0, W, 800);
      g = c.createRadialGradient(W / 2, 640, 40, W / 2, 640, 640);
      g.addColorStop(0, 'rgba(46,196,230,.30)'); g.addColorStop(1, 'rgba(46,196,230,0)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = '#F59E0B'; c.fillRect(0, 0, W, 12);

      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      if (logo) c.drawImage(logo, W / 2 - 92, 62, 184, 184 * logo.height / logo.width);
      c.fillStyle = '#F59E0B'; fit(c, 'WEEK ' + n, W / 2, 212, 800, 46, 900);
      c.fillStyle = '#FFFFFF'; fit(c, 'WEEKLY CHALLENGE', W / 2, 304, 800, 100, 960);

      // The ring with the score.
      var cx = W / 2, cy = 590, r = 212, tone = has ? tint(score) : '#2EC4E6';
      c.lineWidth = 30; c.lineCap = 'round';
      c.strokeStyle = 'rgba(255,255,255,.13)'; c.beginPath(); c.arc(cx, cy, r, 0, 2 * Math.PI); c.stroke();
      if (!has || score > 0) {
        c.save(); c.shadowColor = tone; c.shadowBlur = 34; c.strokeStyle = tone;
        c.beginPath(); c.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * (has ? Math.min(score, 99.99) / 100 : 0.9999)); c.stroke(); c.restore();
      }
      c.fillStyle = '#FFFFFF';
      if (has) {
        c.font = '800 250px ' + FONT; c.fillText(String(score), cx, cy + 66);
        c.fillStyle = '#B9C7DB'; c.font = '700 48px ' + FONT; c.fillText('out of 100', cx, cy + 130);
      } else {
        c.font = '800 250px ' + FONT; c.fillText('5', cx, cy + 46);
        c.fillStyle = '#B9C7DB'; fit(c, 'plays. One try.', cx, cy + 118, 700, 54, 320);
      }

      // Five plays, one tile each.
      var w = 168, gap = 24, x0 = (W - 5 * w - 4 * gap) / 2, y = 868;
      for (i = 0; i < REPS; i++) {
        var x = x0 + i * (w + gap), v = list && list[i];
        rounded(c, x, y, w, 152, 22);
        c.fillStyle = has ? tint(v || 0) : 'rgba(255,255,255,.08)'; c.fill();
        if (!has) { c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 3; c.stroke(); }
        c.fillStyle = has ? 'rgba(7,15,30,.72)' : '#B9C7DB'; fit(c, 'PLAY ' + (i + 1), x + w / 2, y + 44, 800, 30, w - 24);
        c.fillStyle = has ? '#070F1E' : '#FFFFFF'; c.font = '800 80px ' + FONT; c.fillText(has ? String(v || 0) : '?', x + w / 2, y + 122);
      }

      c.fillStyle = '#FFFFFF'; fit(c, has ? 'CAN YOU BEAT IT?' : 'WHAT IS YOUR SCORE?', W / 2, 1136, 800, 88, 960);
      c.fillStyle = '#CBD5E1'; fit(c, 'Same five plays for everyone. One try.', W / 2, 1194, 600, 44, 960);
      rounded(c, W / 2 - 200, 1232, 400, 80, 40); c.fillStyle = '#F59E0B'; c.fill();
      c.fillStyle = '#0A1628'; c.font = '800 50px ' + FONT; c.fillText('qbsense.com', W / 2, 1288);
      return k;
    });
  }

  // ---------------------------------------------------------------- The card with the picture, after the last play and from Home
  function track(name, more) { try { if (window.qbTrack) window.qbTrack(name, more || {}); } catch (e) {} }
  function css() {
    if (document.getElementById('qbWeeklyStyle')) return;
    var s = document.createElement('style');
    s.id = 'qbWeeklyStyle';
    s.textContent = '.qb-wk{position:fixed;inset:0;z-index:2147481900;display:grid;place-items:center;padding:max(14px,env(safe-area-inset-top)) 16px max(14px,env(safe-area-inset-bottom));overflow-y:auto;background:rgba(4,9,18,.9);font-family:"Barlow",system-ui,-apple-system,"Segoe UI",Arial,sans-serif;color:#fff}'
      + '.qb-wk>div{position:relative;width:min(400px,100%);box-sizing:border-box;padding:16px;border-radius:22px;background:linear-gradient(180deg,#14233F,#0A1628);border:1px solid rgba(245,158,11,.55);box-shadow:0 24px 70px rgba(0,0,0,.6);text-align:center}'
      + '.qb-wk h2{margin:2px 34px 12px;font:800 25px/1.15 "Barlow Condensed","Arial Narrow",Arial,sans-serif;text-transform:none;letter-spacing:.01em;color:#fff}'
      + '.qb-wk img{display:block;width:100%;height:auto;max-height:calc(100dvh - 318px);object-fit:contain;aspect-ratio:4/5;border-radius:14px;background:#070F1E}'
      + '.qb-wk p{margin:10px 0 0;color:#CBD5E1;font-size:14px;line-height:1.4}'
      + '.qb-wk .wk-tag{display:grid;grid-template-columns:30px minmax(0,1fr);align-items:center;gap:0 12px;margin-top:12px;padding:9px 14px;border-radius:12px;background:rgba(46,196,230,.13);text-align:left;font-size:14px;line-height:1.35;color:#D8E2F0;text-wrap:balance}.qb-wk .wk-tag svg{grid-row:1/3;width:30px;height:30px;color:#6ADAF2}.qb-wk .wk-tag b{font-size:16px;color:#fff}'
      + '.qb-wk .wk-row{display:flex;gap:10px;margin-top:12px}'
      + '.qb-wk .wk-row>*{flex:1;display:grid;place-items:center;box-sizing:border-box;min-height:48px;padding:8px 10px;border-radius:12px;border:1px solid #3A4D72;background:transparent;color:#fff;font:800 17px/1.2 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.02em;text-transform:none;text-decoration:none;cursor:pointer}'
      + '.qb-wk .wk-row>.main{border-color:#F59E0B;background:#F59E0B;color:#0A1628}'
      + '.qb-wk .wk-row>*:focus-visible,.qb-wk .wk-x:focus-visible{outline:3px solid #fff;outline-offset:2px}.qb-wk [hidden]{display:none!important}'
      + '.qb-wk .wk-x{position:absolute;top:8px;right:8px;width:44px;height:44px;border:0;background:none;color:#B9C7DB;font:400 28px/1 Arial,sans-serif;cursor:pointer}'
      // A phone held sideways: the picture on the left, the buttons beside it.
      + '@media (orientation:landscape) and (max-height:520px){.qb-wk>div{width:min(640px,100%);display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:18px;align-content:center;text-align:left}.qb-wk img{grid-row:1/7;width:auto;height:calc(100dvh - 62px);max-height:none}.qb-wk h2{margin:4px 40px 4px 0}.qb-wk .wk-row,.qb-wk .wk-tag{margin-top:8px}.qb-wk .wk-row>*{min-height:44px}.qb-wk p{margin:2px 0}}';
    document.head.appendChild(s);
  }
  function el(tag, props) { var e = document.createElement(tag); Object.keys(props || {}).forEach(function (k) { e[k] = props[k]; }); return e; }
  var open = null;
  // from: "drill" (right after the last play) or "home". watch: this visit's plays can be watched again.
  function card(r, from, watch) {
    var list = scores(r), n = r && r.challenge;
    if (!r || open) return;
    css();
    var cover = el('div', { className: 'qb-wk' }), box = el('div'), back = document.activeElement, friend = n === week() ? beat() : null;
    cover.setAttribute('role', 'dialog'); cover.setAttribute('aria-modal', 'true'); cover.setAttribute('aria-label', 'Your challenge score');
    var head = el('h2', { textContent: friend === null ? 'Your score: ' + r.score : r.score > friend ? 'You win! ' + r.score + ' beats ' + friend : r.score === friend ? 'A tie at ' + r.score : 'Your score: ' + r.score + '. Your friend has ' + friend });
    var pic = el('img', { alt: 'Weekly Challenge ' + n + ': ' + r.score + ' out of 100' });
    var row = el('div', { className: 'wk-row' }), share = el('button', { type: 'button', className: 'main', textContent: 'Share my score', disabled: true });
    var save = el('a', { textContent: 'Save picture', download: 'qb-sense-challenge-' + n + '.png' });
    var row2 = el('div', { className: 'wk-row' }), note = el('p', { textContent: left(week()) + '. Your score counts for this week.' });
    // The story only shows up in our Instagram when the player tags the account.
    var tag = el('div', { className: 'wk-tag', hidden: n !== week(), innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/></svg>' });
    tag.append(el('b', { textContent: 'Tag @qbsense_ on Instagram' }), el('span', { textContent: 'Post your score on your story and we will repost it. Under 18? Ask a parent first.' }));
    if (n !== week()) note.textContent = 'This challenge is over. New plays are ready on Home.';
    note.setAttribute('role', 'status');
    row.append(share, save);
    if (from === 'drill') {
      var again = el('button', { type: 'button', textContent: 'Watch my plays' }), home = el('a', { textContent: 'Back to Home', href: 'index.html#challenge' });
      again.addEventListener('click', close);
      if (watch) row2.append(again);
      row2.append(home);
    } else row2.hidden = true;
    var x = el('button', { type: 'button', className: 'wk-x', textContent: '×' });
    x.setAttribute('aria-label', 'Close');
    x.addEventListener('click', close);
    box.append(head, pic, tag, row, row2, note, x);
    cover.append(box);
    cover.addEventListener('click', function (e) { if (e.target === cover && from !== 'drill') close(); });
    document.body.append(cover);
    // Keys belong to the card while it is open, not to the drill under it.
    function keys(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') {
        var all = [].filter.call(box.querySelectorAll('button:not([disabled]),a[href]'), function (b) { return b.offsetParent; }), at = all.indexOf(document.activeElement);
        e.preventDefault();
        if (all.length) all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
      }
      e.stopImmediatePropagation();
    }
    function up(e) { e.stopImmediatePropagation(); }
    window.addEventListener('keydown', keys, true); window.addEventListener('keyup', up, true);
    var url = null, file = null;
    function close() {
      if (!open) return;
      open = null;
      cover.remove();
      window.removeEventListener('keydown', keys, true); window.removeEventListener('keyup', up, true);
      if (url) setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      if (back && back.focus && document.contains(back)) back.focus({ preventScroll: true });
    }
    open = { close: close };
    // The picture is ready before the button can be pressed: iPhones refuse to share something that is still being made.
    draw(n, r.score, list).then(function (k) {
      k.toBlob(function (blob) {
        if (!blob) return;
        url = URL.createObjectURL(blob);
        pic.src = url; save.href = url;
        try { file = new File([blob], 'qb-sense-challenge-' + n + '.png', { type: 'image/png' }); } catch (e) { file = null; }
        share.disabled = false;
        if (open) share.focus({ preventScroll: true });
      }, 'image/png');
    });
    var text = 'I scored ' + r.score + ' out of 100 in the QB Sense Weekly Challenge. Same five plays for everyone. Can you beat it?';
    share.addEventListener('click', function () {
      track('challenge_share', { week: n, from: from });
      var all = file ? { files: [file], text: text + '\n' + link(n, r.score) } : null;
      try {
        if (all && navigator.canShare && navigator.canShare(all)) { navigator.share(all).catch(function () {}); return; }
        if (navigator.share) { navigator.share({ text: text, url: link(n, r.score) }).catch(function () {}); return; }
      } catch (e) { /* not allowed here: copy the link instead */ }
      var say = window.qbLang && qbLang.t ? qbLang.t : function (t) { return t; };
      navigator.clipboard.writeText(say(text) + '\n' + link(n, r.score)).then(function () { note.textContent = 'Link copied. Save the picture and send both to a friend.'; },
        function () { note.textContent = 'Save the picture and send it to a friend.'; });
    });
    save.addEventListener('click', function (e) { if (!url) e.preventDefault(); else track('challenge_save', { week: n, from: from }); });
  }

  // ---------------------------------------------------------------- The Home tab (<div id="weeklyCard">)
  // On a computer a card with one picture, one sentence and one button. On a phone or a tablet one quiet line under Today's 5
  // minutes, which is the only big invitation to play there. The rules are on the challenge's own page.
  function picture(at) {
    var n = week(), r = result(n), t = r ? null : unfinished(), friend = beat(), head = el('h2'), row = el('div'), go, foot = left(n);
    if (r) {
      if (friend === null) head.innerHTML = 'You scored<br>' + Number(r.score) + ' of 100.';
      else head.textContent = r.score > friend ? 'You win! ' + r.score + ' beats ' + friend : r.score === friend ? 'A tie at ' + r.score : 'You scored ' + r.score + '. Your friend has ' + friend;
      go = el('button', { type: 'button', textContent: 'Share my score' });
      go.addEventListener('click', function () { card(r, 'home'); });
    } else {
      var count = t ? t.reps.length + (t.live ? 1 : 0) : 0, all = count >= REPS; // all: left before the summary
      if (t) head.innerHTML = all ? 'All five plays<br>are done.' : count + ' of 5 plays<br>played.';
      else if (friend !== null) head.textContent = 'A friend scored ' + friend + '. Can you beat it?';
      else head.innerHTML = 'Five plays.<br>One try.';
      go = el('a', { id: 'weeklyPlay', href: 'read-throw.html?challenge', textContent: all ? 'See my score' : t ? 'Finish my try' : 'Play' });
      go.addEventListener('click', function () { track('challenge_open', { week: n, friend: friend !== null }); });
      foot = foot.replace('New plays in ', '') + ' left';
    }
    head.classList.toggle('long', friend !== null && !t);
    row.append(go, el('small', { textContent: foot }));
    at.replaceChildren(el('img', { src: 'images/home-two.jpg', alt: '' }), el('small', { textContent: 'Weekly challenge' }), head, row);
  }
  function line(at) {
    var n = week(), r = result(n), t = r ? null : unfinished(), friend = beat(), foot = left(n), text = el('span'), go, say, end;
    if (r) {
      say = friend === null ? foot : r.score > friend ? 'You win! ' + r.score + ' beats ' + friend : r.score === friend ? 'A tie at ' + r.score : 'You scored ' + r.score + '. Your friend has ' + friend;
      end = el('b', { textContent: String(Number(r.score)) });
      go = el('button', { type: 'button', title: 'Share my score' });
      go.addEventListener('click', function () { card(r, 'home'); });
    } else {
      var count = t ? t.reps.length + (t.live ? 1 : 0) : 0;
      say = count >= REPS ? 'See my score' /* left before the summary */ : t ? count + ' of 5 plays done.' : friend !== null ? 'A friend scored ' + friend + '. Can you beat it?' : 'Beat your friends. One try.';
      end = el('small', { textContent: foot.replace('New plays in ', '') + ' left' });
      go = el('a', { href: 'read-throw.html?challenge' });
      go.addEventListener('click', function () { track('challenge_open', { week: n, friend: friend !== null }); });
    }
    go.innerHTML = '<svg class="ht-cup" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v5.500a5 5 0 0 1-10 0zM7 5.500H3.800c0 3.200 1.300 5 3.700 5.300M17 5.500h3.200c0 3.200-1.300 5-3.700 5.300M12 14.500V18M8.500 20h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    text.append(el('b', { textContent: 'Weekly challenge' }), el('small', { textContent: say }));
    go.append(text, end);
    go.insertAdjacentHTML('beforeend', '<svg class="ht-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    at.replaceChildren(go);
  }
  var wide = window.matchMedia ? window.matchMedia('(min-width:960px)') : { matches: true }; // as in home-today.css
  function home() {
    var at = document.getElementById('weeklyCard');
    if (!at) return;
    at.classList.toggle('big', wide.matches);
    (wide.matches ? picture : line)(at);
    at.hidden = false;
  }
  if (wide.addEventListener) wide.addEventListener('change', home);
  function start() {
    if (!document.getElementById('weeklyCard')) return;
    home();
    window.addEventListener('storage', home);
    window.addEventListener('pageshow', home);
    setInterval(home, 60000);
    if (location.hash === '#challenge') {
      // Also after signing in, when the sign-in screen makes way for the page.
      var cover = document.getElementById('authOverlay'), tries = 0;
      (function look() {
        var c = document.getElementById('weeklyCard');
        if (cover && cover.style.display !== 'none') { if (tries++ < 1200) setTimeout(look, 500); return; }
        home();
        c.scrollIntoView({ block: 'center' });
        c.classList.add('wk-here');
      })();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.QBWeekly = { FREE: FREE, REPS: REPS, PLAYS: PLAYS, week: week, ends: ends, plays: plays, asked: asked, result: result, scores: scores, unfinished: unfinished, begin: begin, snapped: snapped, played: played, done: done, card: card, draw: draw, link: link, home: home };
})();
