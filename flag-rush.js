/* QB Sense VR: 5v5 flag football in the two rush drills, Blitz Recognition (2D and 3D) and 3D Pocket Pressure.
   Load it before the drill's own script; the drill asks QBRush.five which game it is and takes its players, looks
   and words from here. 7v7 has no pass rush to speak of, so these drills are 11v11 or 5v5.

   5v5 rules used here, the same as in flag-football.js: five against five, no blocking; a defender may only
   rush if he starts at least 7 yards off the line; the quarterback may not run past the line; a pulled flag is
   a sack; and a 7-second pass clock. Positions are in yards: x across, d past the line. */
window.QBRush = (function () {
  'use strict';
  // ---------------------------------------------------------------- Style (the same setting as the other drills)
  var KEY = 'qbsense_style', params = new URLSearchParams(location.search), asked = params.get('style'), five;
  if (asked) five = asked === '5v5';
  else if (params.has('replay')) five = false;
  else { try { five = localStorage.getItem(KEY) === '5v5'; } catch (e) { five = false; } }
  function urlFor(next) { var p = new URLSearchParams(location.search); p.set('style', next); return location.pathname + '?' + p.toString() + location.hash; }
  function bindSelect(select) {
    if (!select) return;
    var now = five ? '5v5' : '11v11';
    select.value = now;
    select.addEventListener('change', function () {
      if (select.value === now) return;
      try { localStorage.setItem(KEY, select.value); } catch (e) { /* private window: the address still carries it */ }
      // The free-session counter (plan-gate.js) sees this as the same visit.
      try { sessionStorage.setItem('qbsense_style_switch', location.pathname); } catch (e) { /* counts as a new visit */ }
      location.replace(urlFor(select.value));
    });
    window.addEventListener('pageshow', function () { select.value = now; });
  }
  // Links between the 2D and the 3D drill keep the style.
  function keepStyle() {
    if (!asked && !five) return;
    document.querySelectorAll('a[href="blitz-3d.html"],a[href="blitz-sim.html"]').forEach(function (a) { a.href = a.getAttribute('href') + '?style=' + (five ? '5v5' : '11v11'); });
  }

  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (list) { return list[Math.floor(Math.random() * list.length)]; };
  var num = function (v) { return v.toFixed(1); };
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  var low = function (s) { return s.charAt(0).toLowerCase() + s.slice(1); };

  // ---------------------------------------------------------------- Field and players (3D)
  var WIDTH = 25, LENGTH = 70, FROM_BACK = 30; // the ball is on your own 20
  // "look" (realism.js) adds the mown grass, the QB SENSE end zones and the wear of the other 3D drills.
  function paint(c, w, h, look) {
    var px = w / WIDTH, py = h / LENGTH, i, y;
    if (look) { look.mow(c, w, h, LENGTH); look.endZone(c, w, 0, 10 * py, 0); look.endZone(c, w, 60 * py, h, Math.PI); }
    else for (i = 0; i < 14; i++) { c.fillStyle = i % 2 ? '#2f7d3a' : '#2a7234'; c.fillRect(0, i * 5 * py, w, 5 * py + 1); }
    if (!look) { c.fillStyle = '#14532d'; c.fillRect(0, 0, w, 10 * py); c.fillRect(0, 60 * py, w, 10 * py); }
    c.fillStyle = '#fff';
    for (y = 10; y <= 60; y += 5) { var thick = y === 10 || y === 60 || y === 35 ? 9 : 4; c.fillRect(0, y * py - thick / 2, w, thick); }
    c.fillRect(0, 0, 8, h); c.fillRect(w - 8, 0, 8, h); c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 60px Arial';
    [[20, '10'], [30, '20'], [35, 'MID'], [40, '20'], [50, '10']].forEach(function (n) {
      [[2.6, Math.PI / 2], [WIDTH - 2.6, -Math.PI / 2]].forEach(function (s) { c.save(); c.translate(s[0] * px, n[0] * py); c.rotate(s[1]); c.fillText(n[1], 0, 0); c.restore(); });
    });
    if (look) look.wear(c, w, h, LENGTH);
  }
  // The rush marker, 7 yards off the line: a dashed line, and a cone on each sideline.
  function marker(THREE, scene, at) {
    var line = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xfb923c }), orange = new THREE.MeshLambertMaterial({ color: 0xf97316 });
    for (var x = -12; x <= 12; x += 1.5) { var dash = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.12), mat); dash.rotation.x = -Math.PI / 2; dash.position.copy(at(x, 7, 0.018)); line.add(dash); }
    [-12.9, 12.9].forEach(function (side) { var c = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.5, 16), orange); c.position.copy(at(side, 7, 0.25)); scene.add(c); });
    scene.add(line);
    return line;
  }
  var ROSTER = [
    ['C', 1, 15, 0.95, 0, 0, -0.4], ['QB', 1, 12, 0.95, 0, 0, -5], ['X', 1, 11, 0.95, 0, -10, -0.5], ['Y', 1, 7, 0.95, 0, -5.5, -1], ['Z', 1, 80, 0.95, 0, 9.5, -0.5],
    ['CB1', 0, 21, 0.95, 0, -9.2, 5], ['S1', 0, 32, 0.95, 0, -4.8, 5], ['LB', 0, 5, 0.95, 0, 0.6, 5], ['S2', 0, 36, 0.95, 0, 0, 11], ['CB2', 0, 24, 0.95, 0, 8.7, 5]];
  var DEFENCE = ['CB1', 'S1', 'LB', 'S2', 'CB2'];
  var NAMES = { CB1: 'the left corner', CB2: 'the right corner', S1: 'the left safety', S2: 'the deep safety', LB: 'the linebacker' };
  var TO = { X: 'X', Y: 'Y', Z: 'Z', C: 'the center' };

  // ---------------------------------------------------------------- The looks (3D Blitz Recognition)
  // As in blitz-3d.html: "show" is another start, "creep" the walk before the snap (here usually BACK to the
  // 7-yard marker, the tell), "blitz" who rushes, "cover" who has whom (a receiver, or a spot on the field),
  // and "hot" the receiver the rush leaves open.
  var BASE = { CB1: [-9.2, 5], S1: [-4.8, 5], LB: [0.6, 5], S2: [0, 11], CB2: [8.7, 5] };
  var LOOKS = [
    { id: 'five-manFree', name: 'Man Free, no rush', answer: 'none', min: 1, creep: {}, blitz: {},
      what: 'nobody rushed: four men in man coverage and one safety deep',
      tells: ['Everybody near the line stood about 5 yards off it. Closer than 7 yards, a defender may not rush.', 'The deep safety stayed deep, in the middle.', 'With no rush you have the full 7-second pass clock.'] },
    { id: 'five-zone', name: '2-1-2 Zone, no rush', answer: 'none', min: 1, show: { S1: [-6, 11], S2: [6, 11], CB1: [-8.4, 5], CB2: [8.4, 5], LB: [0, 5.5] }, creep: {}, blitz: {},
      cover: { CB1: [-8.2, 5], CB2: [8.2, 5], S1: [-6, 13], S2: [6, 13], LB: [0, 6] },
      what: 'nobody rushed: two corners short, two safeties deep and the linebacker in the middle',
      tells: ['Nobody set up at the 7-yard marker.', 'The corners and the linebacker were closer than 7 yards, so they may not rush.', 'Both safeties were 11 yards off: that is coverage depth.'] },
    { id: 'five-middle', name: 'Cover 1, rush up the middle', answer: 'middle', min: 1, creep: { LB: [0.5, 7.3] }, blitz: { LB: 1 }, hot: 'C',
      what: 'the linebacker rushed straight up the middle',
      tells: ['The linebacker walked back to the 7-yard marker, in front of your center, weight forward. From there he may rush.', 'Nobody took his place, so your center was open right away.'] },
    { id: 'five-left', name: 'Cover 1, rush from the left', answer: 'left', min: 1, creep: { LB: [-3.6, 7.3] }, blitz: { LB: 1 }, hot: 'C',
      what: 'the linebacker rushed from the left',
      tells: ['The linebacker walked back to the 7-yard marker and over to your left, weight forward.', 'He left the middle empty: your center was open right away.'] },
    { id: 'five-right', name: 'Cover 1, rush from the right', answer: 'right', min: 1, creep: { LB: [4.4, 7.3] }, blitz: { LB: 1 }, hot: 'C',
      what: 'the linebacker rushed from the right',
      tells: ['The linebacker walked back to the 7-yard marker and over to your right, weight forward.', 'He left the middle empty: your center was open right away.'] },
    { id: 'five-bluff', name: 'Bluff at 6 yards, no rush', answer: 'none', min: 3, creep: { LB: [0.4, 6.1] }, blitz: {},
      what: 'nobody rushed: the linebacker showed it but stood inside the 7-yard marker',
      tells: ['The linebacker leaned in over your center, but his feet were at 6 yards, inside the marker: he may not rush from there.', 'The deep safety never moved up to replace him.'] },
    { id: 'five-cornerRight', name: 'Corner rush, right', answer: 'right', min: 3, creep: { CB2: [6.2, 7.3], S2: [7.4, 10] }, blitz: { CB2: 1 }, cover: { S2: 'Z' }, hot: 'Z',
      what: 'the right corner rushed off the edge',
      tells: ['The right corner backed up to the 7-yard marker and moved inside, looking at you, not at Z.', 'The deep safety slid over to Z, to take the corner\'s man, so nobody was left in the middle.'] },
    { id: 'five-cornerLeft', name: 'Corner rush, left', answer: 'left', min: 3, creep: { CB1: [-7, 7.3], S2: [-8.2, 10] }, blitz: { CB1: 1 }, cover: { S2: 'X' }, hot: 'X',
      what: 'the left corner rushed off the edge',
      tells: ['The left corner backed up to the 7-yard marker and moved inside, looking at you, not at X.', 'The deep safety slid over to X, to take the corner\'s man, so nobody was left in the middle.'] },
    { id: 'five-doubleMiddle', name: 'Double rush, middle', answer: 'middle', min: 4, creep: { LB: [-1.5, 7.3], S2: [1.5, 7.4] }, blitz: { LB: 1, S2: 1 }, hot: 'C',
      what: 'the linebacker and the safety both rushed up the middle',
      tells: ['The deep safety came down to the 7-yard marker, next to the linebacker.', 'Nobody stayed deep, and nobody had your center: the ball must come out now.'] },
    { id: 'five-doubleRight', name: 'Double rush, right', answer: 'right', min: 5, creep: { LB: [3, 7.3], CB2: [6.4, 7.3], S2: [7.6, 9.6] }, blitz: { LB: 1, CB2: 1 }, cover: { S2: 'Z' }, hot: 'C',
      what: 'the linebacker and the right corner both rushed from the right',
      tells: ['Two defenders lined up at the 7-yard marker on your right: the linebacker and the corner.', 'The deep safety slid over to Z. Nobody had your center.'] },
    { id: 'five-swapRight', name: 'Linebacker bluff, corner rush', answer: 'right', min: 6, show: { LB: [0.4, 7.2] }, creep: { CB2: [6.2, 7.3], S2: [7.4, 10] }, blitz: { CB2: 1 }, cover: { S2: 'Z', LB: 'C' }, hot: 'Z',
      what: 'the right corner rushed, and the linebacker who showed rush took your center',
      tells: ['The deep safety slid over to Z. That tells you the corner is not covering him: the corner is coming.', 'The linebacker stood at the marker from the start, flat on his feet: a bluff.'] },
    { id: 'five-lateLeft', name: 'Late rush from the left', answer: 'left', min: 7, late: true, show: { LB: [-1.8, 5.2] }, creep: { LB: [-3.4, 7.3] }, blitz: { LB: 1 }, hot: 'C',
      what: 'the linebacker rushed from the left, after backing up to the marker late',
      tells: ['The linebacker stood at 5 yards, then dropped back to the 7-yard marker on your left in the last second.', 'He only backs up that far to rush: your center was open.'] },
    { id: 'five-lateRight', name: 'Late corner rush, right', answer: 'right', min: 8, late: true, show: { CB2: [7.8, 6] }, creep: { CB2: [6.4, 7.3], S2: [6.8, 10.2] }, blitz: { CB2: 1 }, cover: { S2: 'Z' }, hot: 'Z',
      what: 'the right corner rushed off the edge, after backing up late',
      tells: ['The right corner backed up to the 7-yard marker in the last second, with his eyes on you.', 'The deep safety ran over toward Z at the same moment, to take his man.'] }
  ];
  var MAN = { CB1: 'X', S1: 'Y', CB2: 'Z', LB: 'C', S2: [0, 14] };

  // ---------------------------------------------------------------- Movement both 3D drills share
  // These use the drill page's own names: cast, qb, steer, separate, dist, level.
  function along(points, s) {
    for (var i = 1; i < points.length; i++) {
      var a = points[i - 1], b = points[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (s <= len) { var u = len ? s / len : 0; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
      s -= len;
    }
    return points[points.length - 1].slice();
  }
  // How far along his route a receiver is (the center first has to snap the ball).
  var ran = function (id, s) { return Math.max(0, s - (id === 'C' ? 0.35 : 0.15)) * 7 * Math.min(1, (s + 0.1) / 0.8); };
  function runRoutes(routes, s, dt) {
    ['X', 'Y', 'Z', 'C'].forEach(function (id) {
      var p = cast[id], at = along(routes[id], ran(id, s));
      p.vx = (at[0] - p.x) / Math.max(dt, 1e-3); p.vd = (at[1] - p.d) / Math.max(dt, 1e-3); p.x = at[0]; p.d = at[1];
    });
  }
  // A defender in coverage: with his receiver, a step inside and over the top, or at his spot.
  function cover(id, job, loose, dt) {
    var p = cast[id];
    if (typeof job !== 'string') { steer(p, job[0], job[1], 5.5, 8, dt); return; }
    var r = cast[job], inside = r.x < 0 ? 1 : -1;
    steer(p, r.x + inside * 0.8, r.d + (loose ? 3.4 : 1.1), 7.4, 14, dt);
  }
  // A rusher after the quarterback. From a distance he follows every move; over the last 5 yards he is committed at
  // full speed and can hardly turn ("grip", in yards a second squared sideways). Once he has been dodged he has to
  // brake before he can come back.
  function chase(p, top, grip, dt) {
    var v = Math.hypot(p.vx, p.vd), dx = qb.x + qb.vx * 0.25 - p.x, dd = qb.d + qb.vd * 0.25 - p.d, want = Math.atan2(dx, dd);
    var now = v < 0.3 ? want : Math.atan2(p.vx, p.vd), off = Math.atan2(Math.sin(want - now), Math.cos(want - now)), committed = Math.abs(off) < 0.7 && Math.hypot(dx, dd) < 5, most = (committed ? grip : 10) / Math.max(v, 1.2) * dt;
    now += Math.max(-most, Math.min(most, off));
    var speed = Math.abs(off) < 0.7 ? top : 1.6;
    v += Math.max(-8.5 * dt, Math.min(8 * dt, speed - v));
    p.vx = Math.sin(now) * v; p.vd = Math.cos(now) * v; p.x += p.vx * dt; p.d += p.vd * dt;
  }
  // A pulled flag leaves the quarterback's belt.
  function flags(p, gone) { if (p && p.flags) p.flags[0].visible = !gone; }

  // ---------------------------------------------------------------- 3D Blitz Recognition
  function blitzWords() {
    Object.assign(ANSWERS, { left: 'a rush from the left', middle: 'a rush up the middle', right: 'a rush from the right', none: 'no rush' });
    CALL_NAMES.none = 'No rush';
    TITLES.sack = '❌ Flag pulled: missed the rusher';
    Object.assign(SUMMARY, { good: 'You found the rusher before the snap and called it in time: the ball came out on time.', sack: 'You missed the rusher, so the ball did not come out in time and he pulled your flag.' });
    window.snap = function (R) {
      R.phase = 'play'; R.snapAt = R.t; enableCalls(false);
      var L = R.look, rushers = Object.keys(L.blitz), hot = L.hot || 'C', s = R.snapAt;
      R.blitzers = rushers; R.right = R.call === L.answer; R.pickup = null; R.help = null;
      // X runs deep, Y crosses and the center sits down; Z curls. The hot receiver runs a slant instead.
      R.routes = {
        X: hot === 'X' ? [[-10, -0.5], [-10, 1.6], [-3, 8], [4, 12]] : [[-10, -0.5], [-9.6, 24]], Y: [[-5.5, -1], [-5, 6], [6, 7.5]],
        Z: hot === 'Z' ? [[9.5, -0.5], [9.5, 1.6], [3, 8], [-3, 12]] : [[9.5, -0.5], [9.5, 10], [8.8, 8.8]], C: [[0, -0.4], [0.4, 5], [0.5, 4.6]]
      };
      if (R.right && rushers.length) R.plan = { at: s + 1.1, to: hot, kind: 'hot' };
      else if (R.right || (!rushers.length && R.call === null)) R.plan = { at: s + 2.2, to: 'Z', kind: 'onTime' };
      else if (!rushers.length) R.plan = { at: s + 1.0, to: R.call === 'right' ? 'Z' : R.call === 'left' ? 'X' : 'C', kind: 'falseHot' };
      else R.plan = { at: s + 3.4, to: 'Z', kind: 'late' };
      document.getElementById('msg').textContent = R.call ? 'You called ' + CALL_NAMES[R.call] + '. Hike!' : 'No call: the ball is snapped.';
    };
    window.outcomeText = function (R) {
      var T = R.thrown;
      if (R.sack) return 'Flag pulled ' + num(R.sack.at - R.snapAt) + ' s after the snap: a sack.';
      if (!T) return 'No throw.';
      return {
        hot: 'Ball out hot to ' + TO[T.target] + ' ' + num(T.at - R.snapAt) + ' s after the snap: complete.', onTime: 'Ball out on time to Z ' + num(T.at - R.snapAt) + ' s after the snap: complete.',
        falseHot: 'You hurried the throw to ' + TO[T.target] + ' into coverage: ' + T.outcome + '.', late: 'Ball out late, under pressure: incomplete.'
      }[T.kind];
    };
    window.coachingTips = function (R, grade) {
      var L = R.look, tips = [];
      if (R.right) tips.push(L.answer === 'none' ? 'Right: nobody rushed. You stayed calm, and you had 7 seconds to let a route come open.' : 'Right: ' + L.what + '. You knew it before the snap, so the ball was out to ' + TO[L.hot] + ' before the rush got there.');
      else if (R.call === null) tips.push('You did not make a call before the snap clock ran out. Make the call early: the snap does not wait.');
      else if (L.answer === 'none') tips.push('You called ' + CALL_NAMES[R.call] + ', but ' + L.what + '. Without a rusher there is no hurry: you have 7 seconds.');
      else tips.push('You called ' + CALL_NAMES[R.call] + ', but ' + L.what + '.');
      tips.push('The tell: ' + low(L.tells[0]));
      if (R.right && grade === 'acceptable') tips.push('You called it at ' + num(R.callAt) + ' s of a ' + num(R.clock) + ' s snap clock. Make the call as soon as the tell shows.');
      if (!R.right && L.answer !== 'none') tips.push('Nobody blocks in flag football. The answer to a rusher is a quick throw, here to ' + TO[L.hot] + '.');
      return tips.slice(0, 3).map(cap);
    };
    window.coachReview = function (R, grade) {
      var L = R.look, wrong = [], better = [];
      if (!R.right) {
        wrong.push(R.call === null ? 'No call before the snap clock ran out.' : 'You called ' + CALL_NAMES[R.call] + '; it was ' + ANSWERS[L.answer] + '.');
        better.push('Before the snap, look at the 7-yard marker first: who is standing on it or just behind it, with his weight forward? He is the one who can rush.');
        better.push(L.answer !== 'none' ? 'Watch for: ' + low(L.tells[0]) : 'If nobody sets up at the marker, nobody is coming: take your time.');
      }
      if (R.right && grade === 'acceptable') { wrong.push('The call came late: ' + num(R.callAt) + ' s of a ' + num(R.clock) + ' s snap clock.'); better.push('Call it the moment the tell shows; there is not always time to wait.'); }
      if (!better.length) better.push('Same eyes, same call next time.');
      return { summary: SUMMARY[grade], wrong: wrong.map(cap), better: better.map(cap), outcomes: ['The look: ' + L.name + '.'].concat(L.tells, ['The answer: ' + ANSWERS[L.answer] + '.']).map(cap) };
    };
  }
  // After the snap. s: seconds since the snap; t: since the rep began.
  function blitzPlay(R, s, t, dt) {
    var L = R.look, u = Math.min(1, s / 0.65), jobs = Object.assign({}, MAN, L.cover), rushers = Object.keys(L.blitz);
    qb.d = -5 - 2 * (u * u * (3 - 2 * u)); qb.vd = u < 1 ? -2.5 * (1 - u) : 0; qb.vx = 0;
    runRoutes(R.routes, s, dt);
    DEFENCE.forEach(function (id) {
      var p = cast[id];
      if (p.state === 'sack') return;
      if (!L.blitz[id]) { cover(id, jobs[id], R.plan.kind === 'hot' && jobs[id] === R.plan.to, dt); return; }
      p.state = 'free'; chase(p, 6.8, 14, dt);
      if (!R.pressure) R.pressure = { id: id, at: t };
    });
    separate(rushers.concat('QB'));
    if (R.sack || R.thrown) return;
    rushers.forEach(function (id) { if (!R.sack && dist(cast[id], qb) < 1.02) { R.sack = { by: id, at: t }; cast[id].state = 'sack'; } });
    if (R.sack || t < R.plan.at) return;
    var to = R.plan.to, r = cast[to], flight = 0.15 + Math.hypot(r.x - qb.x, r.d - qb.d) / 20, k = R.plan.kind, spot = along(R.routes[to], ran(to, s + flight));
    R.thrown = { at: t, target: to, kind: k, outcome: k === 'hot' || k === 'onTime' ? 'complete' : k === 'falseHot' && Math.random() < 0.3 ? 'intercepted' : 'incomplete', flight: flight, from: { x: qb.x + 0.3, d: qb.d }, to: { x: spot[0], d: spot[1] } };
  }

  // ---------------------------------------------------------------- 3D Pocket Pressure
  // No blockers: one or two rushers come from the 7-yard marker, and the quarterback has to make them miss. A
  // rusher at full speed cannot turn quickly, so a late step to the side lets him run past; an early one only
  // gives him a new angle. "n" is how often a rush comes up, "help" who takes the rusher's man.
  var RUSH = [
    { kind: 'front', min: 1, n: 3, spots: { LB: [0.5, 7.2] } },
    { kind: 'left', min: 1, n: 2, spots: { LB: [-3.8, 7.2] } },
    { kind: 'right', min: 1, n: 2, spots: { LB: [4.4, 7.2] } },
    { kind: 'none', min: 1, n: 1, spots: {} },
    { kind: 'left', min: 3, n: 1, spots: { CB1: [-7.2, 7.2] }, help: { S2: 'X' } },
    { kind: 'right', min: 3, n: 1, spots: { CB2: [6.8, 7.2] }, help: { S2: 'Z' } },
    { kind: 'late', min: 4, n: 2, spots: { LB: [0.5, 7.2] }, wait: [0.6, 1] },
    { kind: 'two', min: 5, n: 3, spots: { S1: [-3.2, 7.2], LB: [3.2, 7.2] }, help: { S2: 'Y' } },
    { kind: 'two', min: 8, n: 2, spots: { CB1: [-6.4, 7.2], CB2: [6.2, 7.2] }, help: { S2: 'Z', LB: [0, 5] } }
  ];
  var ROUTES = { X: [[-10, -0.5], [-9.6, 24]], Y: [[-5.5, -1], [-5, 6], [6, 7.5], [10, 8]], Z: [[9.5, -0.5], [9.5, 12], [8.4, 10.4]], C: [[0, -0.4], [0.4, 5], [5.5, 6], [9, 6.2]] };
  var PRESSURE = { front: 'a rusher straight at you', left: 'a rusher from the left', right: 'a rusher from the right', late: 'a delayed rush', two: 'two rushers, one from each side' };
  var MOVE = {
    front: 'wait until he is about 5 yards away, then step to one side', left: 'wait until he is about 5 yards away, then slide to your right, away from him', right: 'wait until he is about 5 yards away, then slide to your left, away from him',
    late: 'keep your eyes up, and step to one side when he is about 5 yards away', two: 'get outside one of them, so the other one is behind him'
  };
  // The calls on screen when the rusher gets close (the page adds these to its own).
  var CALLS = { front: 'He is close! Step to the side.', left: 'Rusher from the left! Slide right.', right: 'Rusher from the right! Slide left.', late: 'Delayed rush! Step to the side.', two: 'Two rushers! Get outside one of them.' };
  function pocketWords() {
    Object.assign(WHO, NAMES);
    TITLES.good = '✅ Ball out on time'; TITLES.sack = '❌ Flag pulled (sack)';
    Object.assign(SUMMARY, { good: 'Good rep: you made the rush miss, or stayed calm without one, and got the ball out on time.', acceptable: 'You got the ball out, but you did not step away from the rusher, drifted too far back, or threw with a rusher within reach.', sack: 'Your flag was pulled before the ball could come out: you moved too early, too late, or not at all.' });
    Object.assign(ANSWER, MOVE);
    window.newRep = function () {
      var pool = [];
      RUSH.forEach(function (r) { if (r.min <= level) for (var i = 0; i < r.n; i++) pool.push(r); });
      var look = pick(pool), ids = Object.keys(look.spots), start = Object.assign({}, BASE, look.spots), hold = {};
      DEFENCE.forEach(function (id) { cast[id].home = start[id]; });
      ids.forEach(function (id) { hold[id] = look.wait ? rand(look.wait[0], look.wait[1]) : rand(0.05, 0.2); });
      // The ball comes out a moment after a rusher would reach a quarterback who does not move: later at higher
      // levels. With nobody coming, a route opens up well inside the 7-second clock.
      var out = ids.length ? 2.95 + 0.07 * level + rand(-0.1, 0.15) + (look.wait ? 0.7 : 0) : 3.4 + 0.2 * level + rand(-0.3, 0.3);
      return {
        t: 0, rush: look, plans: {}, assign: {}, helps: {}, stunt: null, blitz: ids, free: [], hold: hold, hot: false, ballOut: Math.round(out * 10) / 10, windows: {}, setD: -7, phase: 'drop',
        pressure: null, events: [], thrown: null, sack: null, ended: false, qbPath: [], minD: 0, maxD: -99, startX: 0
      };
    };
    window.movement = function (R) {
      var P = R.pressure, end = R.qbEnd || { x: qb.x, d: qb.d };
      return { climbed: P ? end.d - P.d : 0, slid: P ? Math.abs(end.x - P.x) : 0, drift: R.setD - R.minD };
    };
    window.rightMove = function (R) { return R.pressure ? movement(R).slid >= 1.2 : null; };
    window.gradeOf = function (R) { if (R.sack) return 'sack'; return R.thrown.hit || movement(R).drift > 3 || rightMove(R) === false ? 'acceptable' : 'good'; };
    window.pressureText = function (P) {
      if (!P) return null;
      return PRESSURE[P.kind] + ': ' + (P.kind === 'two' ? 'the first one' : NAMES[P.id]) + ' was close at ' + num(P.at) + ' s';
    };
    window.coachingTips = function (R, grade) {
      var P = R.pressure, m = movement(R), right = rightMove(R), tips = [];
      if (!P) tips.push(R.blitz.length ? 'The ball was out before the rusher got close.' : 'Nobody rushed, so there was nothing to run from. With no rusher you have the full 7-second pass clock: stay put and let a route come open.');
      else if (grade === 'sack') tips.push(right ? 'You moved, but he still had an angle on you. Wait until he is about 5 yards away, then step hard to the side: at full speed he cannot turn with you.' : 'Standing still does not work: nobody blocks in flag football. ' + cap(MOVE[P.kind]) + '.');
      else tips.push(right ? 'You stepped to the side and the rush went past you. Right move.' : 'You got away with it this time. Next time, ' + MOVE[P.kind] + '.');
      if (m.drift > 3) tips.push('You drifted back ' + num(m.drift) + ' yards. If your flag is pulled back there, the ball goes there too: move sideways instead.');
      if (grade !== 'sack' && R.thrown.hit) tips.push('A rusher was within reach as the ball came out. Step away sooner so you can throw clean.');
      if (grade === 'sack') tips.push('The ball comes out at ' + num(R.ballOut) + ' s on this rep: you needed ' + num(Math.max(0, R.ballOut - R.sack.at)) + ' s more.');
      return tips.slice(0, 3).map(cap);
    };
    window.coachReview = function (R, grade) {
      var P = R.pressure, m = movement(R), wrong = [], better = [], outcomes = [];
      if (P && rightMove(R) === false) { wrong.push('You did not step away from the rusher (you moved ' + num(m.slid) + ' yd sideways after he got close).'); better.push(MOVE[P.kind] + '.'); }
      else if (R.sack) { wrong.push('You moved, but he still reached your flags.'); better.push('Wait until he is about 5 yards away, then make one hard step to the side.'); }
      if (m.drift > 3) { wrong.push('You drifted ' + num(m.drift) + ' yd back.'); better.push('Move sideways, not back.'); }
      if (R.thrown && R.thrown.hit) { wrong.push('A rusher was within reach as the ball came out.'); better.push('Step away a beat earlier.'); }
      if (!better.length) better.push('Same feet, same timing next time.');
      outcomes.push(R.thrown ? 'What you did: got the ball out at ' + num(R.thrown.at) + ' s.' : 'What you did: your flag was pulled at ' + num(R.sack.at) + ' s; the ball comes out at ' + num(R.ballOut) + ' s.');
      outcomes.push(P ? 'The pressure: ' + pressureText(P) + '. The answer: ' + MOVE[P.kind] + '.' : R.blitz.length ? 'The rusher did not get close before the ball was out.' : 'Nobody rushed on this snap.');
      outcomes.push('Nobody may block in 5v5, a rusher has to start 7 yards off the line, and you may not run past the line.');
      return { summary: SUMMARY[grade], wrong: wrong.slice(0, 3).map(cap), better: better.slice(0, 3).map(cap), outcomes: outcomes.map(cap) };
    };
  }
  // Everybody but the quarterback, whose feet the page moves.
  function pocketPlay(R, t, dt) {
    var jobs = Object.assign({}, MAN, R.rush.help);
    runRoutes(ROUTES, t, dt);
    DEFENCE.forEach(function (id) {
      var p = cast[id];
      if (p.state === 'sack') return;
      if (R.blitz.indexOf(id) < 0) { cover(id, jobs[id], false, dt); return; }
      if (t < R.hold[id]) return;
      p.state = 'free';
      chase(p, 6 + 0.07 * level, 1.8 + 0.17 * level, dt);
      if (!R.pressure && !R.thrown && dist(p, qb) < 6.5) R.pressure = { id: id, kind: R.rush.kind, at: t, x: qb.x, d: qb.d };
    });
    separate(R.blitz.concat('QB'));
    qb.d = Math.min(LINE_OF_SCRIMMAGE, qb.d); qb.x = Math.max(-11.8, Math.min(11.8, qb.x));
    if (R.sack || R.thrown) return;
    R.blitz.forEach(function (id) { var p = cast[id]; if (!R.sack && p.state === 'free' && dist(p, qb) < 0.95) { R.sack = { by: id, at: t }; p.state = 'sack'; R.events.push('sack'); } });
  }

  // ---------------------------------------------------------------- 2D Blitz Recognition
  // Pixels on its 700 by 420 board: 25 a yard across (the field is as wide as the board) and 10 a yard deep.
  function rep2d(lvl) {
    var defs = [['CB', 110, 200], ['S', 215, 205], ['LB', 350, 200], ['S', 365, 140], ['CB', 590, 200]].map(function (d) { return { role: d[0], x: d[1], y: d[2], x0: d[1], y0: d[2] }; });
    var side = Math.random() < 0.25 ? 'None' : pick(['Left', 'Middle', 'Right']), two = lvl >= 5 && Math.random() < 0.5, lb = Math.random() < 0.5, bl = [];
    var come = function (i, x) { var d = defs[i]; d.x = x; d.y = 178; d.blitz = true; bl.push(d); };
    if (side === 'Middle') { come(2, two ? 325 : pick([335, 350, 365])); if (two) come(3, 378); }
    // When a corner rushes, the deep safety slides over to take his receiver.
    if (side === 'Left') { if (two || lb) come(2, two ? 272 : pick([245, 270])); if (two || !lb) { come(0, 190); defs[3].x = 130; } }
    if (side === 'Right') { if (two || lb) come(2, two ? 430 : pick([430, 455])); if (two || !lb) { come(4, 510); defs[3].x = 575; } }
    // Bluffs: a defender leans in, but short of the 7-yard marker, so he may not rush.
    if (lvl >= 4) defs.filter(function (d) { return !d.blitz && d.y0 > 180; }).sort(function () { return Math.random() - 0.5; }).slice(0, lvl >= 7 ? 2 : 1).forEach(function (d) { d.decoy = true; d.y = 191; });
    return { f: '5v5 flag', defs: defs, side: side, bl: bl };
  }
  var OFFENCE_2D = [[100, 258], [212, 262], [587, 258], [350, 262]];
  function why2d(c) { return c.side === 'None' ? 'Nobody set up at the 7-yard marker to rush, so you have the full 7-second pass clock.' : 'Rush from the ' + c.side.toLowerCase() + ': ' + c.bl.map(function (d) { return d.role; }).join(' + ') + ', starting 7 yards off the line.'; }
  function intro2d() {
    var card = document.getElementById('setup');
    card.querySelector('h2').textContent = 'Find the rusher';
    card.querySelector('[data-intro]').textContent = '5v5 flag: a defender may only rush if he starts at least 7 yards off the line (the dashed line). Study the defense before the snap. A rusher shows a gold arrow pointing at the QB. Pick where the rush is coming from, or choose No rush, before time runs out. You get 10 reps per session.';
    card.querySelector('small').textContent = 'Level 1 = longest timer, rushers circled, clear arrows. Level 10 = shortest timer, faint arrows, and defenders who bluff just short of the 7-yard marker.';
    document.querySelector('[data-a="None"]').textContent = 'No rush';
  }

  return {
    five: five, style: five ? '5v5' : '11v11', bindSelect: bindSelect, keepStyle: keepStyle, WIDTH: WIDTH, LENGTH: LENGTH, FROM_BACK: FROM_BACK, paint: paint, marker: marker, flags: flags,
    ROSTER: ROSTER, DEFENCE: DEFENCE, BASE: BASE, LOOKS: LOOKS, RUSH: RUSH, blitzWords: blitzWords, blitzPlay: blitzPlay, pocketWords: pocketWords, pocketPlay: pocketPlay, CALLS: CALLS,
    rep2d: rep2d, OFFENCE_2D: OFFENCE_2D, why2d: why2d, intro2d: intro2d
  };
})();
