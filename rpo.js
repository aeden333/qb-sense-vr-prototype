// The RPO drill (run-pass option), 11v11: read-throw.html?rpo
// One defender has two jobs, the run and the pass. The offense leaves him unblocked and the quarterback reads him: when he goes
// for the run the ball is pulled and thrown behind him, when he stays with the pass the running back keeps it.
//
// This file has what is only for that drill: the plays, what the read defender does, how the line blocks for the run, and the
// score of a rep. read-throw.html draws and plays it. Everything is in yards, as there: x to the right, d past the line.
(function () {
  'use strict';
  var gap = function (a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  var ease = function (t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  var unit = function (a, b) { var l = gap(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  var towards = function (a, b, step) { var l = gap(a, b); return l <= step ? b.slice() : [a[0] + (b[0] - a[0]) * step / l, a[1] + (b[1] - a[1]) * step / l]; };
  var zone = function (x, d, speed, delay) { return { type: 'zone', x: x, d: d, speed: speed || 5.5, delay: delay || 0.15 }; };
  var man = function (target, delay, speed, inside) { return { type: 'man', target: target, delay: delay, speed: speed, inside: inside }; };
  var pick = function (list) { return list[Math.floor(Math.random() * list.length)]; };

  // wait, jog, ride: how the back comes to the mesh. see: when the read defender makes his first step. fake: how often he first
  // steps the wrong way. mark: the ring under him stays on during the play.
  var LEVELS = {
    easy: { name: 'Easy', wait: 0.42, jog: 4.2, ride: 2.6, see: 0.28, fake: 0, mark: true },
    normal: { name: 'Normal', wait: 0.24, jog: 4.4, ride: 2.9, see: 0.34, fake: 0, mark: false },
    hard: { name: 'Hard', wait: 0.15, jog: 4.8, ride: 3.3, see: 0.36, fake: 0.4, mark: false },
  };
  // A false step takes this long (seconds). The back then comes a little later, so there is time to see the second step.
  var FAKE = 0.2;
  // The mesh, measured so that the quarterback sees the ball go in below, and his read above the back's helmet. near, far: how far
  // off the line the back comes into it and leaves it. bow: how far he is bent over (radians). low: how much his hips go down (metres).
  // down, wide: how far the eyes drop meanwhile (radians), and how much wider the view gets (degrees).
  var MESH = { near: -4.86, far: -4.26, bow: 0.54, low: 0.1, down: 0.19, wide: 9 };
  var LEVEL_KEY = 'qbsense_rpo_level';
  function level() { try { var v = localStorage.getItem(LEVEL_KEY); return LEVELS[v] ? v : 'easy'; } catch (e) { return 'easy'; } }
  function setLevel(v) { try { localStorage.setItem(LEVEL_KEY, v); } catch (e) { /* not kept */ } }

  // Every play is drawn with the read on the right; half the time it is turned around (mirrorPlay). The run goes away from the
  // read, so nobody has to block him. The back lines up beside the quarterback, on the side of the read, and crosses right in front
  // of him: the quarterback sees the ball go in low in front of him and reads his man over the back's helmet, as in a game.
  // box: the other defenders near the line, each blocked by a lineman. stalk: who the receivers block.
  var FRONT_TE = { DE1: [-5.6, 0.8], DT1: [-1.5, 0.8], DT2: [1.5, 0.8], DE2: [4.5, 0.8] };
  var FRONT_4 = { DE1: [-4.5, 0.8], DT1: [-1.5, 0.8], DT2: [1.5, 0.8], DE2: [4.5, 0.8] };
  var flow = { type: 'rush', via: [-1, 1] };
  var PLAYS = {
    'RPO Slant': {
      short: 'slant', target: 'Z', key: 'LB2', keyName: 'linebacker',
      align: { X: [-19, -0.5], Slot: [-12, -1.4], TE: [-4.9, -0.6], Z: [13.5, -0.5], RB: [1.75, -5.45] },
      route: [[13.5, 2], [4, 11.5], [-3, 18.5]], stalk: { X: 'CB1', Slot: 'Nickel' }, box: ['LB1'],
      spot: [7, 5.4], wall: [0.4, 2.4], air: [0.33, 0.6],
      fit: 'stepped up to stop the run, so the slant behind him was open', stay: 'dropped into the slant, so there was one man fewer against the run',
      looks: {
        'Cover 3': { back: { CB1: [-19, 7], CB2: [14.5, 6.5], Nickel: [-11.5, 5], SS: [-7, 8], FS: [1, 13.5], LB1: [-2.6, 4.5], LB2: [3.2, 4.6] },
          plan: function () { return { CB1: zone(-19, 17), CB2: zone(17, 17), FS: zone(2, 15.5), SS: zone(-8, 8), Nickel: zone(-16, 5, 6.2, 0.3), LB1: flow, LB2: zone(5, 7) }; } },
        'Cover 4': { back: { CB1: [-19, 7], CB2: [15, 6.5], Nickel: [-11, 5], SS: [8.5, 11.5], FS: [-7, 11.5], LB1: [-2.6, 4.5], LB2: [3.4, 4.6] },
          plan: function () { return { CB1: zone(-19, 20), CB2: zone(17, 19), FS: zone(-8, 15), SS: zone(8.5, 13), Nickel: zone(-15, 6), LB1: flow, LB2: zone(5, 7) }; } },
        'Cover 1': { back: { CB1: [-19, 5], CB2: [14.8, 5], Nickel: [-12, 4.5], SS: [-7.5, 9.5], FS: [1, 13.5], LB1: [-2.6, 4.5], LB2: [3.2, 4.6] },
          plan: function () { return { CB1: man('X', 0.35, 7.2, -0.8), CB2: man('Z', 0.42, 7, -0.9), Nickel: man('Slot', 0.3, 7, 1), SS: zone(-8, 9), FS: zone(2, 15.5), LB1: flow, LB2: zone(5, 7) }; } },
      } },
    'RPO Bubble': {
      short: 'bubble', target: 'Slot', key: 'Nickel', keyName: 'nickel',
      align: { X: [-19, -0.5], Slot: [11.5, -1.6], TE: [-4.9, -0.6], Z: [18.5, -0.5], RB: [1.75, -5.45] },
      route: [[12.8, -2.9], [15, -2.7], [16.8, -1.5], [18.4, 1], [19.6, 5.5], [20.5, 14]], stalk: { X: 'CB1', Z: 'CB2' }, box: ['LB1', 'LB2'],
      under: [-0.4, 0.8],
      fit: 'came in to stop the run, so nobody was left on the bubble', stay: 'stayed wide on the bubble, so he could not help against the run',
      looks: {
        'Cover 3': { back: { CB1: [-19, 7], CB2: [18.5, 7], Nickel: [9, 4.1], SS: [-8, 9], FS: [2, 13.5], LB1: [-2.7, 4.5], LB2: [2.3, 4.5] },
          plan: function () { return { CB1: zone(-19, 17), CB2: zone(19, 15), FS: zone(2, 18), SS: zone(-9, 8), Nickel: zone(12, 4), LB1: flow, LB2: flow }; } },
        'Cover 4': { back: { CB1: [-19, 7], CB2: [18.5, 7], Nickel: [9, 4.1], SS: [9, 12.5], FS: [-7, 11.5], LB1: [-2.7, 4.5], LB2: [2.3, 4.5] },
          plan: function () { return { CB1: zone(-19, 20), CB2: zone(19, 18), FS: zone(-9, 18), SS: zone(11, 17), Nickel: zone(12, 4), LB1: flow, LB2: flow }; } },
      } },
    'RPO Stick': {
      short: 'stick', target: 'TE', key: 'LB2', keyName: 'outside linebacker',
      align: { X: [-19, -0.5], Slot: [-11, -1.4], TE: [7.6, -1.2], Z: [19, -0.5], RB: [1.75, -5.45] },
      route: [[7.6, 4.6], [8.8, 5], [9.6, 4.9]], stalk: { X: 'CB1', Slot: 'Nickel', Z: 'CB2' }, box: ['LB1'],
      spot: [8.5, 4.5],
      fit: 'chased the run, so the stick was open where he came from', stay: 'sat on the stick, so there was one man fewer against the run',
      looks: {
        'Cover 4': { back: { CB1: [-19, 7], CB2: [19, 7], Nickel: [-10, 5], SS: [9, 12], FS: [-7, 11.5], LB1: [-2.2, 4.5], LB2: [4.9, 4.4] },
          plan: function () { return { CB1: zone(-19, 20), CB2: zone(19, 20), FS: zone(-9, 18), SS: zone(11, 17), Nickel: zone(-14, 6), LB1: flow, LB2: zone(8, 6) }; } },
        'Cover 2': { back: { CB1: [-18.5, 5.5], CB2: [18.5, 5.5], Nickel: [-10, 5], SS: [10, 13], FS: [-10, 13], LB1: [-2.2, 4.5], LB2: [4.9, 4.4] },
          plan: function () { return { CB1: zone(-20, 5, 6, 0.2), CB2: zone(20, 5, 6, 0.2), FS: zone(-10, 16), SS: zone(10.5, 15), Nickel: zone(-11, 9), LB1: flow, LB2: zone(8, 6) }; } },
      } },
  };
  var SPEED = { X: 7.6, Slot: 7.5, Z: 7.8, TE: 6.8, RB: 7.4 };
  var SLOWER = { 'RPO Bubble': { Slot: 6.4 } }; // he drifts back and lets the ball come

  // One rep: a play against a look, with what the read defender will do. Not the same answer more than three times in a row.
  var last = [];
  function build(name, asked) {
    asked = asked || {};
    var p = PLAYS[name] || PLAYS[pick(Object.keys(PLAYS))], look = p.looks[asked.look] ? asked.look : pick(Object.keys(p.looks)), L = LEVELS[asked.level || level()];
    var act = asked.act || (Math.random() < 0.5 ? 'fit' : 'stay');
    if (!asked.act && last.length >= 3 && last.every(function (a) { return a === act; })) act = act === 'fit' ? 'stay' : 'fit';
    last = last.concat(act).slice(-3);
    var hasTE = Math.abs(p.align.TE[0]) < 5.7, title = Object.keys(PLAYS).find(function (k) { return PLAYS[k] === p; });
    var copy = function (o) { return Object.fromEntries(Object.entries(o).map(function (e) { return [e[0], e[1].slice()]; })); };
    var routes = {}, names = {};
    routes[p.target] = p.route.map(function (q) { return q.slice(); });
    names[p.target] = p.short;
    routes.RB = [[-0.45, -4.3], [-1, 0], [-1.4, 4]];
    names.RB = 'inside run';
    return { classic: null, concept: title, coverage: look, name: title + ' vs ' + look, formation: null, align: copy(p.align),
      back: Object.assign(copy(hasTE ? FRONT_TE : FRONT_4), copy(p.looks[look].back)), routes: routes, routeNames: names, speed: Object.assign({}, SPEED, SLOWER[title]), delays: {}, order: [p.target],
      blockers: Object.keys(p.stalk).concat(hasTE && p.target !== 'TE' ? ['TE'] : []), plan: p.looks[look].plan, field: null, depthLimit: Infinity, sackBonus: 0, note: '', front: 'four',
      rpo: { play: title, target: p.target, key: p.key, keyName: p.keyName, act: act, side: 1, level: asked.level || level(), see: L.see, wrong: asked.wrong != null ? asked.wrong : Math.random() < L.fake,
        under: p.under ? p.under.slice() : null, spot: p.spot ? p.spot.slice() : null, wall: p.wall ? p.wall.slice() : null, air: p.air ? p.air.slice() : null, stalk: Object.assign({}, p.stalk), box: p.box.slice(), te: hasTE && p.target !== 'TE' },
      best: { id: p.target, when: 1.2, top: 9 }, answer: '' };
  }
  // The play to the other side (after read-throw.html has turned the players and routes around).
  function turn(play) { play.rpo.side = -play.rpo.side; return play; }

  // Where the read defender has to be when he stays with the pass. tgt, lead: where the receiver is and how fast he runs.
  // Slant (wall): he keeps himself between the quarterback and the place where the ball would be caught if it was thrown right
  // now, a step or two in front of the receiver, and slides inside with him. Before the receiver has turned in he waits in the window.
  // Bubble (under): he gets out in front of him, so that a caught ball is a tackle at once and not a race he has lost.
  // Stick (only spot): the receiver sits down, so he does too.
  // luck, late (0 to 1, others every rep): how close to the receiver he plays it and how far he is behind, so that not every ball ends up in his hands.
  function cover(R, tgt, lead, side, luck, late) {
    if (R.under) return { aim: [tgt[0] + lead[0] * 0.8 + side * R.under[0], tgt[1] + lead[1] * 0.8 + R.under[1]], go: [lead[0] * 0.8, lead[1] * 0.8], top: 8 };
    var spot = [R.spot[0] * side, R.spot[1]];
    if (!R.wall) return { aim: spot, go: [0, 0], top: 7 };
    var air = R.air[0] + (R.air[1] - R.air[0]) * late;
    var there = [tgt[0] + lead[0] * air, tgt[1] + lead[1] * air], far = gap(there, [0, -5]), k = 1 - (R.wall[0] + (R.wall[1] - R.wall[0]) * luck) / far, lane = [there[0] * k, -5 + (there[1] + 5) * k];
    return lane[0] * side > R.spot[0] ? { aim: spot, go: [0, 0], top: 7.4 } : { aim: lane, go: [lead[0] * k, lead[1] * k], top: 7.4 };
  }

  // Who blocks whom: every lineman gets a man, so that together they have the shortest way. A spare one helps next to him.
  function assign(blockers, men, start) {
    var best = null, low = Infinity;
    (function go(i, used, sum, map) {
      if (sum >= low) return;
      if (i === men.length) { low = sum; best = Object.assign({}, map); return; }
      blockers.forEach(function (b) {
        if (used.indexOf(b) >= 0) return;
        map[men[i]] = b;
        var dx = Math.abs(start[b][0] - start[men[i]][0]);
        go(i + 1, used.concat(b), sum + dx * dx, map);
        delete map[men[i]];
      });
    }(0, [], 0, {}));
    return best || {};
  }

  // The part of a play that is not a pass play: the back, the line, the receivers who block and the read defender. simulate() in
  // read-throw.html asks for it at every step, after it has moved everybody as on a pass, and before nobody runs through
  // anybody. meta: what the drill needs to know afterwards.
  var OL = ['LT', 'LG', 'C', 'RG', 'RT'], DL = ['DE1', 'DT1', 'DT2', 'DE2'];
  function stepper(setup, start, vary, STEP) {
    var R = setup.rpo, L = LEVELS[R.level] || LEVELS.easy, side = R.side, run = -side, hole = [run * 0.95, 0.6], vel = {};
    var blockers = OL.concat(R.te ? ['TE'] : []), men = DL.concat(R.box), map = assign(blockers, men, start);
    var pairs = men.map(function (d, i) { return { b: map[d], d: d, k: i, out: start[d][0] >= hole[0] ? 1 : -1 }; });
    var free = blockers.filter(function (b) { return !pairs.some(function (p) { return p.b === b; }); });
    var stalk = Object.keys(R.stalk).map(function (b, i) { return { b: b, d: R.stalk[b], k: 10 + i, wide: true }; });
    var late = DL.slice().sort(function (a, b) { return (start[b][0] - start[a][0]) * side; })[0]; // the end on the read's side
    var steer = function (id, from, aim, top, lead, grip) {
      grip = grip || 11; lead = lead || [0, 0];
      var v = vel[id] || [0, 0], dx = aim[0] - from[0], dd = aim[1] - from[1], far = Math.hypot(dx, dd), closing = Math.min(top, Math.sqrt(2 * grip * 0.6 * far));
      var goal = far > 1e-6 ? [lead[0] + dx / far * closing, lead[1] + dd / far * closing] : lead.slice(), size = Math.hypot(goal[0], goal[1]);
      if (size > top) goal = [goal[0] * top / size, goal[1] * top / size];
      var cx = goal[0] - v[0], cd = goal[1] - v[1], change = Math.hypot(cx, cd), room = grip * STEP, k = change > room ? room / change : 1;
      v = vel[id] = [v[0] + cx * k, v[1] + cd * k];
      return [from[0] + v[0] * STEP, from[1] + v[1] * STEP];
    };
    // The back: up to the mesh, through it at a controlled pace, then downhill to his hole.
    var way = [start.RB, [side * 0.55, MESH.near], [run * 0.45, MESH.far], [hole[0], 0.2], [hole[0] + run * 0.3, 3]], gone = 0, pace = 0;
    var reach = gap(way[0], way[1]) - 0.12, past = gap(way[0], way[1]) + gap(way[1], way[2]);
    var spotOn = function (s) {
      for (var i = 1; i < way.length; i++) { var l = gap(way[i - 1], way[i]); if (s <= l) return [way[i - 1][0] + (way[i][0] - way[i - 1][0]) * s / l, way[i - 1][1] + (way[i][1] - way[i - 1][1]) * s / l]; s -= l; }
      return way[way.length - 1].slice();
    };
    var luck = vary(905), late = vary(906);
    var meta = { seed: vary(901), t0: null, t1: null, flagAt: null, sack: 3, tell: R.see + (R.wrong ? FAKE : 0) + 0.12, pairs: pairs.concat(stalk), hole: hole };
    function step(t, prev, now, before) {
      var rb = prev.RB, want = t < L.wait + (R.wrong ? 0.2 : 0) ? 0 : gone < reach - 0.2 ? L.jog : gone < past ? L.ride : rb[1] < -0.4 ? 6.8 : 1.2;
      pace += Math.max(-10 * STEP, Math.min(9 * STEP, want - pace));
      gone += pace * STEP;
      now.RB = spotOn(gone);
      if (meta.t0 === null && gone >= reach) meta.t0 = t;
      if (meta.t1 === null && gone >= past) { meta.t1 = t; meta.climb = t + 0.12; }
      var climb = meta.climb || Infinity;

      // The line fires off the ball. Each block turns its man away from the hole.
      pairs.forEach(function (p) {
        var s0 = start[p.d], out = s0[0] >= hole[0] ? 1 : -1, u = ease(t / 0.38);
        if (DL.indexOf(p.d) >= 0) {
          var push = Math.min(0.9, Math.max(0, t - 0.4) * (0.45 + vary(p.k + 60) * 0.45)) + Math.max(0, t - climb) * 0.35;
          var at = [s0[0] + out * ease(t / 1.3) * (0.35 + vary(p.k + 70) * 0.5), s0[1] - 0.35 * u + push];
          if (p.d === late && t > climb + 0.22) { now[p.d] = steer(p.d, prev[p.d], [side * 0.4, -4.7], 6.4); now[p.b] = steer(p.b, prev[p.b], [prev[p.d][0] - side * 0.7, prev[p.d][1] - 0.6], 4.4); return; }
          vel[p.d] = [0, 0];
          now[p.d] = at;
          var hold = [at[0] - out * 0.42, at[1] - 0.86], b0 = start[p.b];
          now[p.b] = [b0[0] + (hold[0] - b0[0]) * u, b0[1] + (hold[1] - b0[1]) * u];
          vel[p.b] = [0, 0];
          return;
        }
        // A linebacker: he comes up to fill, a lineman first helps next to him and then climbs to him.
        var fill = [hole[0] + out * (R.box.length > 1 ? 2 : 1.3), 2.8];
        if (gap(prev[p.b], prev[p.d]) < 1.25 && t > climb) {
          var away = [out * 0.95, 0.3];
          now[p.d] = [prev[p.d][0] + away[0] * 1.1 * STEP, prev[p.d][1] + away[1] * 1.1 * STEP];
          now[p.b] = towards(prev[p.b], [now[p.d][0] - out * 0.5, now[p.d][1] - 0.75], 5 * STEP);
        } else {
          now[p.d] = t < R.see ? prev[p.d].slice() : steer(p.d, prev[p.d], fill, 4.6, [0, 0], 9);
          var help = [start[p.b][0] + (s0[0] - start[p.b][0]) * 0.25, 0.35];
          now[p.b] = steer(p.b, prev[p.b], t < climb ? help : prev[p.d], t < climb ? 2.6 : 6);
        }
      });
      free.forEach(function (b) {
        var near = DL.slice().sort(function (a, c) { return Math.abs(prev[a][0] - prev[b][0]) - Math.abs(prev[c][0] - prev[b][0]); })[0];
        now[b] = steer(b, prev[b], [prev[near][0] - Math.sign(prev[near][0] - start[b][0]) * 0.8, prev[near][1] - 0.6], 3);
      });
      // Receivers who block get in front of their man, between him and the ball.
      stalk.forEach(function (p) {
        var d = prev[p.d], u = unit(d, [R.target === 'Slot' && start[p.b][0] * side > 0 ? d[0] - side * 1 : 0, 0]);
        now[p.b] = steer(p.b, prev[p.b], [d[0] + u[0] * 1.05, Math.min(d[1] + u[1] * 1.05, 11)], t < 1.4 ? 5.4 : 6.2);
      });

      // The read. "fit": downhill to the back, behind the block nobody makes on him. "stay": into the throw.
      var key = R.key, at0 = prev[key], act = R.act, first = R.see + (R.wrong ? FAKE : 0);
      if (t < R.see) now[key] = at0.slice();
      else {
        if (R.wrong && t < first) act = act === 'fit' ? 'stay' : 'fit';
        var tgt = prev[R.target], old = before[R.target], lead = [(tgt[0] - old[0]) / (6 * STEP), (tgt[1] - old[1]) / (6 * STEP)];
        if (act === 'fit') {
          var deep = Math.abs(at0[0] - hole[0]) > 1.6;
          now[key] = steer(key, at0, deep ? [hole[0] + side * 0.7, 2.1] : [hole[0] + side * 0.25, 1.1], R.wrong && t < first ? 2.6 : key === 'Nickel' ? 8 : 6.8, [0, 0], 13);
        } else {
          // (Under a slant, onto the spot of a stick, and out in front of a bubble.)
          var c = cover(R, tgt, lead, side, luck, late);
          // (After a false step he is quicker: he planned it, his weight is already on the way back.)
          now[key] = steer(key, at0, c.aim, R.wrong && t < first ? 2.6 : c.top + (R.wrong ? 1 : 0), c.go, R.wrong ? 20 : 13);
        }
      }
      // A lineman more than two yards downfield before the pass: a flag (the high school rule).
      if (meta.flagAt === null && OL.some(function (o) { return now[o][1] > 2; })) meta.flagAt = t;
    }
    function done() {
      if (meta.t0 === null) meta.t0 = 0.9;
      if (meta.t1 === null) meta.t1 = 1.3;
      if (meta.flagAt === null) meta.flagAt = meta.t1 + 0.8;
      meta.sack = Math.max(meta.flagAt + 0.55, meta.t1 + 1.05);
      return meta;
    }
    return { step: step, done: done };
  }

  // Blocks while somebody runs with the ball (runToTackle in read-throw.html). Each lasts a while, then the defender is free.
  function blocks(meta, frames, first, STEP, roll) {
    var list = (meta.pairs || []).map(function (p) { return { b: p.b, d: p.d, wide: p.wide, k: p.k, out: p.out || 0, until: first * STEP + (p.wide ? 1 + roll(p.k + 300) * 1.1 : /^D/.test(p.d) ? 0.9 + roll(p.k + 300) * 1.3 : 0.75 + roll(p.k + 300) * 1.1), v: [0, 0] }; });
    var by = Object.fromEntries(list.map(function (p) { return [p.d, p]; }));
    // Held right now: nobody the runner has to be afraid of.
    var on = function (id, k, frame) { var p = by[id]; return Boolean(p && k * STEP < p.until && frame && gap(frame[p.b], frame[p.d]) < 1.6); };
    function step(k, prev, now, carrier) {
      list.forEach(function (p) {
        var c = prev[carrier], d = prev[p.d], b = prev[p.b];
        if (p.b === carrier) return;
        p.hold = null;
        if (on(p.d, k, prev) && c[1] < d[1] + 0.6) {
          var away = unit(c, d);
          if (p.out && Math.abs(c[0] - d[0]) < 2.2) away = unit([0, 0], [away[0] * 0.4 + p.out, away[1] * 0.3]);
          p.hold = [d[0] + away[0] * 0.9 * STEP, d[1] + away[1] * 0.9 * STEP];
          now[p.b] = towards(b, [p.hold[0] - away[0] * 0.95, p.hold[1] - away[1] * 0.95], 5.5 * STEP);
          p.v = [away[0] * 0.9, away[1] * 0.9];
        } else if (k * STEP < p.until && c[1] < d[1]) {
          var u = unit(d, c), goal = [d[0] + u[0] * 1.1, d[1] + u[1] * 1.1], v = unit(b, goal), top = (p.wide ? 6.4 : 5.2) * Math.min(1, gap(b, goal));
          p.v = [p.v[0] + (v[0] * top - p.v[0]) * 0.12, p.v[1] + (v[1] * top - p.v[1]) * 0.12];
          now[p.b] = [b[0] + p.v[0] * STEP, b[1] + p.v[1] * STEP];
        } else {
          p.v = [p.v[0] * 0.95, p.v[1] * 0.95];
          now[p.b] = [b[0] + p.v[0] * STEP, b[1] + p.v[1] * STEP];
        }
      });
    }
    return { on: on, step: step, hold: function (id) { return by[id] ? by[id].hold : null; }, ids: list.map(function (p) { return p.b; }) };
  }

  // In a drive the defense is called by the drive (play-calls.js), which knows more coverages than the looks here: the nearest one this play has.
  // The call never decides whether an RPO is offered, so an RPO on the Call the play screen gives nothing away.
  var NEAR = { one: ['Cover 1', 'Cover 3', 'Cover 4', 'Cover 2'], three: ['Cover 3', 'Cover 1', 'Cover 4', 'Cover 2'], two: ['Cover 2', 'Cover 4', 'Cover 3', 'Cover 1'], four: ['Cover 4', 'Cover 2', 'Cover 3', 'Cover 1'] };
  function lookFor(name, coverage) {
    var c = String(coverage || ''), kind = /^(Man|Cover 0|Cover 1|Corner Blitz)/.test(c) ? 'one' : /^(Cover 3|Fire Zone)/.test(c) ? 'three' : /^(Cover 2|Tampa 2|Simulated Blitz)/.test(c) ? 'two' : 'four', looks = PLAYS[name].looks;
    return NEAR[kind].find(function (l) { return looks[l]; });
  }

  // How the quarterback's body moves, as it is taught: a drop step opens his hips to the back and clears his path, the ball rides
  // with him from the back hip to the front one while the weight goes along, and the eyes stay on the read. Pulled: he plants, turns his shoulders to
  // the throw and steps into it. Given: two hard steps the other way, as if he still had the ball. He never drifts.
  // o: { pull: when he pulls it, release: when the ball leaves him, give, to: which way he throws }. Headings as everywhere: more
  // than 0 is left. x, d: yards from his spot. y: metres his eyes go down. turn: which way his chest points.
  function body(m, side, t, o) {
    var bump = function (at, wide) { var u = (t - at) / wide; return Math.abs(u) < 1 ? Math.pow(Math.cos(u * Math.PI / 2), 2) : 0; };
    var open = ease((t - 0.32) / 0.32), ride = ease((t - m.t0 + 0.05) / Math.max(0.2, m.t1 - m.t0 + 0.05)), gone = o.release != null;
    var given = o.give && gone ? ease((t - o.release - 0.1) / 0.75) : 0, pulled = o.give ? 0 : ease((t - o.pull) / 0.27);
    var step = gone && !o.give ? ease((t - o.release + 0.18) / 0.32) : 0, to = o.to || 0;
    var turn = side * (-0.85 + 1.15 * ride) * open;
    turn += (to - turn) * pulled;
    turn += (-side * 0.45 - turn) * given;
    var x = side * 0.05 * open * (1 - pulled) - side * 0.16 * ride * (1 - pulled) - Math.sin(to) * 0.3 * step + side * 0.8 * given;
    var d = -0.27 * open + 0.1 * ride * (1 - pulled) + 0.06 * pulled + Math.cos(to) * 0.3 * step + 0.1 * given;
    var low = 0.06 * open * (1 - 0.75 * pulled) * (1 - 0.8 * given);
    // (The last one is the back brushing past.)
    var feet = 0.016 * (0.9 * bump((m.t0 + m.t1) / 2, 0.1) + bump(0.46, 0.09) + bump(0.64, 0.09) + (o.give ? 0 : bump(o.pull + 0.14, 0.09)) + (gone && !o.give ? 1.3 * bump(o.release + 0.1, 0.1) : 0) + (o.give && gone ? bump(o.release + 0.32, 0.11) + bump(o.release + 0.62, 0.11) : 0));
    return { x: x, d: d, y: -low - feet, turn: turn };
  }

  // ---- The score of a rep: the read 50, the timing 25, the result 25.
  // t: when the quarterback decided. A decision before the read defender has shown anything is a guess.
  var clamp = function (v) { return Math.max(0, Math.min(1, v)); };
  function score(sit, play) {
    var R = sit.rpo, m = play.rpo, thrown = play.throw, give = Boolean(thrown && thrown.give), right = R.act === 'fit' ? 'throw' : 'give';
    if (!thrown) return { score: 10, grade: 'sack', correct: false, right: false, parts: [['Read', 0, 50, 'no decision'], ['Timing', 0, 25, 'too late'], ['Result', 10, 25, 'the ball never came out']], off: 'late' };
    if (thrown.away) return { score: 30, grade: 'away', correct: false, right: false, parts: [['Read', 10, 50, 'thrown away'], ['Timing', 10, 25, ''], ['Result', 10, 25, 'no gain']], off: '' };
    var chose = give ? 'give' : 'throw', good = chose === right, t = thrown.chosen, guess = t < m.tell - 0.02, gain = thrown.gain || 0;
    var timing = thrown.flag ? 0 : guess ? 0.35 : give ? 1 : 1 - 0.6 * clamp((thrown.release - m.t1 - 0.05) / Math.max(0.1, m.flagAt - m.t1));
    var result = thrown.flag || thrown.outcome === 'intercepted' ? 0 : thrown.drop ? 1 : thrown.outcome !== 'complete' ? 0.2 : thrown.td ? 1 : gain <= 0 ? 0.1 : 0.3 + 0.7 * clamp(gain / (give ? 4 : 5));
    var parts = [['Read', good ? 50 : 0, 50, good ? (give ? 'right: give it' : 'right: throw it') : (give ? 'you gave it into the extra man' : 'you threw to the covered man')],
      ['Timing', Math.round(25 * timing), 25, thrown.flag ? 'too late: lineman downfield' : guess ? 'before he moved: a guess' : timing < 0.75 ? 'a little late' : 'on time'],
      ['Result', Math.round(25 * result), 25, thrown.flag && thrown.outcome !== 'intercepted' ? '5-yard penalty' : thrown.drop ? 'dropped' : thrown.outcome === 'complete' ? (thrown.td ? 'touchdown' : gain < 0 ? -gain + ' yd loss' : gain + ' yd gain') : thrown.outcome === 'intercepted' ? 'intercepted' : 'incomplete']];
    var sum = parts.reduce(function (n, p) { return n + p[1]; }, 0), caught = thrown.outcome === 'complete' || thrown.drop;
    if (thrown.outcome === 'intercepted') sum = Math.min(sum, 20);
    var grade = !good || thrown.flag || thrown.outcome === 'intercepted' ? 'bad' : !caught ? 'nocatch' : guess ? 'acceptable' : sum >= 90 ? 'good' : sum >= 75 ? 'open' : 'acceptable';
    return { score: sum, grade: grade, correct: good && !guess && !thrown.flag, right: good, guess: guess, parts: parts, off: thrown.flag ? 'late' : guess ? 'early' : '' };
  }
  // What the card says under the score.
  function talk(sit, play, rep) {
    var R = sit.rpo, p = PLAYS[R.play], thrown = play.throw, lines = [], tips = [], The = 'The ' + R.keyName + ' ';
    var why = The + (R.act === 'fit' ? p.fit : p.stay) + '.';
    if (!thrown) { lines.push('You kept the ball too long and the defense got to you.'); tips.push(why, 'Give it or throw it: decide as soon as he takes his first steps.'); return { lines: lines, tips: tips }; }
    if (thrown.away) { lines.push('Thrown away.'); tips.push(why); return { lines: lines, tips: tips }; }
    var gain = thrown.gain || 0;
    if (thrown.flag && thrown.outcome !== 'intercepted') lines.push('Flag: a lineman was more than two yards downfield before the pass. The play does not count, 5 yards back.');
    else if (thrown.give) lines.push(thrown.td ? 'You gave it. Touchdown!' : 'You gave it: ' + (gain > 0 ? 'gain of ' + gain + ' yd.' : gain < 0 ? 'loss of ' + -gain + ' yd.' : 'no gain.'));
    else lines.push('You threw the ' + p.short + ': ' + (thrown.outcome === 'complete' ? (thrown.td ? 'touchdown!' : gain > 0 ? 'gain of ' + gain + ' yd.' : gain < 0 ? 'loss of ' + -gain + ' yd.' : 'no gain.') : thrown.drop ? 'dropped.' : thrown.outcome === 'intercepted' ? 'intercepted.' : 'incomplete.'));
    tips.push(why);
    if (!rep.right) tips.push(R.act === 'fit' ? 'He goes for the run: pull it and throw.' : 'He stays with the pass: give it.');
    if (rep.guess) tips.push('You decided before he moved. Wait for his first steps, then go.');
    if (R.wrong) tips.push('He stepped the other way first. Watch where his second step goes.');
    if (thrown.flag) tips.push('Throw while the back is still next to you, not after.');
    else if (rep.right && !rep.guess && thrown.drop) tips.push('Right read and a good ball. The drop is on the receiver.');
    else if (rep.right && !rep.guess) tips.push(rep.parts[1][1] < 19 ? 'Right read, a little late. Go with his first steps.' : 'Right read, on time. Keep your eyes on him.');
    return { lines: lines, tips: tips };
  }

  var asked = new URLSearchParams(location.search);
  window.QBRpo = { asked: function () { return asked.has('rpo') && !asked.has('drive') && !asked.has('replay') && !asked.has('challenge') && !asked.has('daily'); },
    PLAYS: PLAYS, LEVELS: LEVELS, level: level, setLevel: setLevel, build: build, lookFor: lookFor, turn: turn, stepper: stepper, blocks: blocks, score: score, talk: talk, body: body, MESH: MESH };
})();
