/* QB Sense VR: the 2D diagram of Blitz Recognition, 11v11 and 5v5. Load it after flag-rush.js, blitz-looks.js and
   front-2d.js, before the drill's own script.

   Until 2026-12-28 the defense stood still, a gold arrow gave the blitzer away, bluffs could not be told from
   blitzes, and nothing followed the answer. Now it shows the same looks as the 3D drill: the blitzer walks up while
   the clock runs and a safety moves to cover for him (the tells), others bluff and back off, and after the answer the
   play runs at real speed: called right, he is picked up and the ball is out to the man he left; called wrong, he
   comes free. All in yards from the ball. */
window.QBBlitz2D = (function () {
  'use strict';
  var rush = window.QBRush, FIVE = rush.five, W = 700, H = 420;
  var V = FIVE ? { x0: 350, sx: 26, py: 14, los: 285 } : { x0: 350, sx: 13, py: 14.5, los: 285 };
  var BASE = FIVE ? rush.BASE : QBBlitzLooks.BASE, LOOKS = FIVE ? rush.LOOKS : QBBlitzLooks.LOOKS.concat(QBBlitzLooks.MORE_2D), IDS = Object.keys(BASE);
  var MEN = FIVE ? { X: [-10, -0.5], Y: [-5.5, -1], Z: [9.5, -0.5], C: [0, -0.4] } : { X: [-19, -0.5], Slot: [-11, -1.2], Z: [19, -0.5], TE: [5.4, -0.5], RB: [-2.6, -5.2] };
  var MAN = FIVE ? { CB1: 'X', S1: 'Y', CB2: 'Z', LB: 'C', S2: [0, 14] } : { CB1: 'X', Nickel: 'Slot', CB2: 'Z', LB1: [-2.6, 7], LB2: 'TE', FS: [-11, 17], SS: [11, 17] };
  // Who is left open when this man blitzes: the receiver he had, or the one next to the hole he leaves.
  var LEFT = { LB2: 'TE', SS: 'TE', Nickel: 'Slot', LB1: 'Slot', FS: 'Slot', CB1: 'X', CB2: 'Z' };
  var LETTER = { Slot: 'Y', Nickel: 'N' };
  // On the diagram two men in the A gaps need a bit more room than on the real field.
  if (!FIVE) LOOKS = LOOKS.map(function (l) { var c = {}; Object.keys(l.creep).forEach(function (id) { var s = l.creep[id]; c[id] = Math.abs(s[0]) < 1 && s[1] < 2 ? [s[0] < 0 ? -0.95 : 0.95, s[1]] : s; }); return Object.assign({}, l, { creep: c }); });
  // On the diagram the safety who slid over for the blitzing linebacker really takes his man or his spot, and the other
  // one gets to the deep middle.
  if (!FIVE) LOOKS = LOOKS.map(function (l) {
    var after = { willLeft: { FS: [-1.6, 9], SS: [2, 17] }, lateWill: { FS: [-1.6, 9], SS: [2, 17] }, mikeRight: { SS: 'TE', FS: [-2, 17] }, mikeMiddle: { SS: 'TE', FS: [-2, 17] } }[l.id];
    return after ? Object.assign({}, l, { after: after }) : l;
  });
  function letter(id) { return LETTER[id] || (/^(CB|S|FS|SS|LB)\d?$/.test(id) ? id.replace(/\d$/, '').replace(/^[FS]S$/, 'S') : id); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function one(list) { return list[Math.floor(Math.random() * list.length)]; }
  function ease(u) { return u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u); }
  function px(x) { return V.x0 + x * V.sx; }
  function py(d) { return V.los - d * V.py; }

  // ---------------------------------------------------------------- Before the snap
  var last = null;
  function rep(level, limit) {
    var pool = LOOKS.filter(function (l) { return l.min <= level && l.id !== last; }), quiet = Math.random() < 0.25;
    var look = one(pool.filter(function (l) { return (l.answer === 'none') === quiet; })) || one(pool);
    last = look.id;
    // The clock shows the tells early on the low levels, late on the high ones.
    var far = Math.max.apply(null, [2].concat(Object.keys(look.creep).map(function (id) { var s = spot(look, id); return Math.hypot(look.creep[id][0] - s[0], look.creep[id][1] - s[1]); })));
    var walk = Math.max(0.8, Math.min(2.2, far / (3.2 + 0.2 * level))), from = look.late ? limit - walk - 0.35 : Math.min(limit - walk - 0.35, limit * (0.06 + 0.045 * level));
    var R = { look: look, level: level, limit: limit, from: Math.max(0.3, from), walk: walk, bluff: null, side: look.answer.charAt(0).toUpperCase() + look.answer.slice(1), f: FIVE ? '5v5 flag' : '4-2-5 Nickel', snapped: false, over: false };
    if (level >= 4 && Math.random() < 0.5) {
      var idle = IDS.filter(function (id) { return !look.creep[id] && !look.blitz[id] && /LB|SS|FS|S1/.test(id); });
      if (idle.length) { var id = one(idle), s = spot(look, id); R.bluff = { id: id, to: FIVE ? [s[0] * 0.85, s[1] < 7 ? 6.4 : s[1] - 2] : [s[0] * 0.85, Math.max(2.4, s[1] - 2.4)], at: rand(0.12, 0.4) * limit }; }
    }
    return R;
  }
  function spot(look, id) { return (look.show && look.show[id]) || BASE[id]; }
  function before(R, t) {
    var P = {}, L = R.look, u = ease((t - R.from) / R.walk);
    IDS.forEach(function (id, k) {
      var s = spot(L, id), c = L.creep[id], x = s[0], d = s[1];
      if (c) { x += (c[0] - x) * u; d += (c[1] - d) * u; }
      if (R.bluff && R.bluff.id === id) { var w = ease((t - R.bluff.at) / 0.8) * (1 - ease((t - R.bluff.at - 1.6) / 0.8)); x += (R.bluff.to[0] - x) * w; d += (R.bluff.to[1] - d) * w; }
      // Nobody stands like a statue.
      P[id] = { x: x + Math.sin(t * 1.3 + k * 2) * 0.12, d: d + Math.sin(t * 0.9 + k) * 0.08, vx: 0, vd: 0 };
    });
    return P;
  }

  // ---------------------------------------------------------------- After the answer
  // "late": the clock ran out without an answer.
  function snap(R, t, right, late) {
    var L = R.look, coming = Object.keys(L.blitz), h = R.hot = !coming.length ? '' : L.hot || (L.id === 'cover0' ? 'Slot' : LEFT[coming[coming.length - 1]]);
    R.snapped = true; R.t = 0; R.P = before(R, t); R.right = right; R.coming = coming;
    // What the defenders do at the snap: a man, or a spot.
    R.jobs = Object.assign({}, MAN, L.after, L.cover);
    if (!FIVE) {
      if (L.blitz.SS) R.jobs.LB2 = [1.5, 7.5];
      if (L.id === 'cover0') R.jobs.SS = 'TE';
      // A linebacker who bluffed gets back to his job.
      (L.drop || []).forEach(function (id) { R.jobs[id] = MAN[id]; });
    }
    R.men = {}; Object.keys(MEN).forEach(function (id) { R.men[id] = { x: MEN[id][0], d: MEN[id][1], vx: 0, vd: 0 }; });
    R.qb = { x: 0, d: -5 };
    R.kind = coming.length ? (right ? 'hot' : 'sack') : right || late ? 'onTime' : 'hurried';
    R.to = R.kind === 'hot' ? h : R.kind === 'hurried' ? (FIVE ? 'C' : 'Slot') : 'Z';
    R.from0 = {}; IDS.forEach(function (id) { R.from0[id] = R.P[id].d; });
    R.at = R.kind === 'hot' || R.kind === 'hurried' ? 0.9 : 2.2;
    // The center goes past the rusher, not through him.
    var side = coming.length && coming.reduce(function (n, id) { return n + R.P[id].x; }, 0) > 0 ? -1 : 1;
    R.routes = FIVE ? {
      X: h === 'X' ? [[-10, -0.5], [-10, 1.6], [-3, 8], [4, 12]] : [[-10, -0.5], [-9.6, 24]], Y: h === 'X' ? [[-5.5, -1], [-6.5, 1], [-12.5, 3]] : [[-5.5, -1], [-6, 3], [-12, 9]],
      Z: h === 'Z' ? [[9.5, -0.5], [9.5, 1.6], [3, 8], [-3, 12]] : [[9.5, -0.5], [9.5, 10], [8.8, 8.8]], C: [[0, -0.4], [side * 2.4, 3], [side * 2.7, 5], [side * 2.7, 4.6]]
    } : {
      X: h === 'X' ? [[-19, -0.5], [-19, 1.6], [-10, 10], [-3, 17]] : [[-19, -0.5], [-18.6, 42]], Slot: h === 'X' ? [[-11, -1.2], [-12, 1], [-22, 3.5]] : [[-11, -1.2], [-11, 1.6], [-2, 10], [5, 17]],
      Z: h === 'Z' ? [[19, -0.5], [19, 1.6], [10, 10], [3, 17]] : [[19, -0.5], [19, 12], [17.8, 10.8]], TE: [[5.4, -0.5], [5.6, 5], [4.8, 4.4]]
    };
    if (!FIVE) R.front = QBFront.plan({ missing: 0 });
    // The back takes a blitzer: the right one if you called it, the wrong side if you did not.
    R.held = {};
    R.helps = FIVE ? null : right ? coming[coming.length > 1 ? 1 : 0] : coming[1] || null;
    // With two up the middle the center takes the first one when you called it.
    R.center = !FIVE && right && coming.length > 1 ? coming[0] : null;
  }
  function steer(p, tx, td, top, accel, dt) {
    var dx = tx - p.x, dd = td - p.d, far = Math.hypot(dx, dd), want = Math.min(top, Math.sqrt(1.4 * accel * far)), gx = far > 1e-6 ? dx / far * want : 0, gd = far > 1e-6 ? dd / far * want : 0;
    var cx = gx - p.vx, cd = gd - p.vd, ch = Math.hypot(cx, cd), k = ch > accel * dt ? accel * dt / ch : 1;
    p.vx += cx * k; p.vd += cd * k; p.x += p.vx * dt; p.d += p.vd * dt;
  }
  function along(points, s) {
    for (var i = 1; i < points.length; i++) {
      var a = points[i - 1], b = points[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (s <= len) { var u = len ? s / len : 0; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
      s -= len;
    }
    return points[points.length - 1].slice();
  }
  function ran(id, s) { var u = Math.max(0, s - (id === 'C' ? 0.35 : 0.12)); return 7.4 * (u - 0.3 * (1 - Math.exp(-u / 0.3))); }
  function step(R, dt) {
    var L = R.look, s = R.t += dt, P = R.P, q = R.qb;
    q.d = -5 - 2 * ease(s / 0.65);
    Object.keys(R.routes).forEach(function (id) { var m = R.men[id], at = along(R.routes[id], ran(id, s)); m.vx = (at[0] - m.x) / dt; m.vd = (at[1] - m.d) / dt; m.x = at[0]; m.d = at[1]; });
    IDS.forEach(function (id) {
      var p = P[id], job = R.jobs[id];
      if (L.blitz[id]) {
        if (R.held[id]) { p.d -= 0.3 * dt; return; }
        // Through his lane first, then at the quarterback.
        var lane = FIVE ? null : L.blitz[id];
        if (lane && !p.through && p.d > lane[1] + 0.3) steer(p, lane[0], lane[1], 6.6, 14, dt); else { p.through = true; steer(p, q.x, q.d, 6.6, 14, dt); }
        return;
      }
      if (typeof job !== 'string') { steer(p, job[0], job[1], 6, 9, dt); return; }
      // With his man, a step inside and over the top (he keeps his depth until the man gets to him); off and outside the
      // hot receiver: that is the space the ball goes to.
      var r = R.men[job], inside = r.x < 0 ? 1 : -1, loose = R.hot === job || R.kind === 'onTime' && R.to === job, late = /^(FS|SS|S2)$/.test(id);
      steer(p, r.x + inside * (loose ? -2.6 : 0.8), late ? Math.max(Math.min(p.d, 9), r.d + 4) : Math.max(r.d + (loose ? 2.6 : 1.1), Math.min(R.from0[id], 6.5)), 7.8, 15, dt);
    });
    if (!FIVE) {
      var b = R.men.RB, foe = R.helps && P[R.helps], c = R.center && P[R.center];
      if (R.held.RB) { b.d = foe.d - 0.95; b.x = foe.x; }
      else if (foe) {
        var ux = q.x - foe.x, ud = q.d - foe.d, g = Math.hypot(ux, ud) || 1;
        steer(b, foe.x + ux / g * 2, Math.max(q.d + 1.2, Math.min(-1.6, foe.d + ud / g * 2)), 5.6, 14, dt);
        if (Math.hypot(b.x - foe.x, b.d - foe.d) < 1.25) { R.held[R.helps] = R.held.RB = true; }
      } else steer(b, R.kind === 'sack' && L.answer === 'left' ? 2.4 : -2.4, -4.4, 4.5, 10, dt);
      if (c && c.d < 0.1) R.held[R.center] = true;
    }
    if (R.kind === 'sack') R.coming.forEach(function (id) { if (!R.ended && !R.held[id] && Math.hypot(P[id].x - q.x, P[id].d - q.d) < (FIVE ? 1.05 : 1.5)) end(R); });
    else if (!R.ball && s >= R.at) {
      var to = R.men[R.to], fly = 0.15 + Math.hypot(to.x - q.x, to.d - q.d) / 21;
      R.ball = { from: [q.x, q.d], to: along(R.routes[R.to], ran(R.to, s + fly)), at: s, fly: fly };
    } else if (R.ball && s >= R.ball.at + R.ball.fly) end(R);
    if (s > 4.5) end(R);
  }
  function end(R) { R.ended = true; R.over = true; }

  // ---------------------------------------------------------------- Words
  function why(R) {
    var L = R.look, from = { left: FIVE ? 'The rush came from the left.' : 'The blitz came from the left.', middle: FIVE ? 'The rush came up the middle.' : 'The blitz came up the middle.', right: FIVE ? 'The rush came from the right.' : 'The blitz came from the right.', none: FIVE ? 'Nobody rushed.' : 'Nobody blitzed.' }[L.answer];
    // A dot does not lean or look: only what the diagram shows.
    return from + ' ' + L.tells[0].replace(/, (?:weight forward|with his eyes on you|looking at you)[^.]*(?=\.)/, '');
  }
  function result(R) {
    var to = letter(R.to), hot = letter(R.hot);
    // Is somebody still on him man to man? Then nobody left him: he is only the fastest throw.
    var taken = IDS.some(function (id) { return !R.look.blitz[id] && R.jobs[id] === R.hot; });
    var man = taken ? ', the quickest throw' : FIVE ? ', the man the rush left open' : ', the man the blitz left open';
    return R.kind === 'hot' ? 'Hot throw to ' + to + man + ': complete.' : R.kind === 'onTime' ? 'You had time: complete to ' + to + '.'
      : R.kind === 'hurried' ? 'You hurried the throw into coverage: incomplete.' : (FIVE ? 'Your flag was pulled. ' : 'Sacked: nobody picked him up. ') + 'The hot throw was ' + hot + man + '.';
  }

  // ---------------------------------------------------------------- Drawing
  function dot(g, x, y, r, fill, text, ink) {
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill();
    if (text) { g.fillStyle = ink || '#fff'; g.font = 'bold ' + (text.length > 1 ? 10 : 11) + 'px sans-serif'; g.textAlign = 'center'; g.fillText(text, x, y + 4); }
  }
  function ring(g, x, y, r, colour) { g.strokeStyle = colour; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
  // t: seconds of the read; after the answer the rep keeps its own clock.
  function draw(g, R, t) {
    var i, y;
    g.fillStyle = '#14532D'; g.fillRect(0, 0, W, H);
    for (i = -10; i < 25; i += 5) {
      g.fillStyle = i % 10 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.fillRect(0, py(i + 5), W, 5 * V.py);
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, py(i)); g.lineTo(W, py(i)); g.stroke();
    }
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, V.los); g.lineTo(W, V.los); g.stroke();
    if (FIVE) { y = py(7); g.setLineDash([12, 9]); g.strokeStyle = '#FB923C'; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); g.setLineDash([]); g.fillStyle = '#FDBA74'; g.font = '10px sans-serif'; g.textAlign = 'left'; g.fillText('RUSH MARKER, 7 YARDS', 8, y - 6); }
    if (!R) return;
    var s0 = t, s = R.snapped ? R.t : 0, P = R.snapped ? R.P : before(R, t), men = R.snapped ? R.men : null, q = R.snapped ? R.qb : { x: 0, d: -5 };
    if (!FIVE) {
      var F = QBFront.at(R.front || (R.front = QBFront.plan({ missing: 0 })), s, 9, false, [q.x, q.d]);
      // The lineman nearest the lane turns to the blitzer he picks up.
      if (R.center && R.held[R.center]) { F.ol[2].x = P[R.center].x; F.ol[2].d = P[R.center].d - 0.95; }
      F.ol.forEach(function (m) { dot(g, px(m.x), py(m.d), 9, '#94A3B8', m.l, '#0A1628'); });
      F.rush.forEach(function (m) { dot(g, px(m.x), py(m.d), 9, '#7F1D1D', 'DL'); });
    }
    Object.keys(MEN).forEach(function (id) { var m = men ? men[id] : { x: MEN[id][0], d: MEN[id][1] }; dot(g, px(m.x), py(m.d), 10, '#E5E7EB', letter(id), '#0A1628'); });
    dot(g, px(q.x), py(q.d), 11, '#F59E0B', 'QB', '#0A1628');
    IDS.forEach(function (id) {
      var p = P[id], x = px(p.x), yy = py(p.d), comes = R.look.blitz[id];
      if (comes && !R.snapped && R.level <= 2) {
        // The first two levels show the man to watch, and where he comes from once he has walked there.
        ring(g, x, yy, 17, '#F59E0B');
      }
      if (comes && !R.snapped && R.level <= 2 && s0 >= (R.look.creep[id] ? R.from + R.walk - 0.1 : 0)) {
        var ex = px(0) - x, ey = py(-5) - yy, L = Math.hypot(ex, ey); ex /= L; ey /= L;
        g.strokeStyle = '#FDE68A'; g.fillStyle = '#FDE68A'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + ex * 19, yy + ey * 19); g.lineTo(x + ex * 38, yy + ey * 38); g.stroke();
        g.beginPath(); g.moveTo(x + ex * 46, yy + ey * 46); g.lineTo(x + ex * 36 - ey * 5, yy + ey * 36 + ex * 5); g.lineTo(x + ex * 36 + ey * 5, yy + ey * 36 - ex * 5); g.fill();
      }
      dot(g, x, yy, 11, '#DC2626', letter(id));
      if (comes && R.snapped) ring(g, x, yy, 16, '#F87171');
    });
    // The man the blitz left open.
    if (R.snapped && R.hot) { var h = men[R.hot]; ring(g, px(h.x), py(h.d), 16, '#4ADE80'); }
    if (R.ball) {
      var u = Math.min(1, (s - R.ball.at) / R.ball.fly), bx = R.ball.from[0] + (R.ball.to[0] - R.ball.from[0]) * u, bd = R.ball.from[1] + (R.ball.to[1] - R.ball.from[1]) * u;
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.setLineDash([3, 5]); g.beginPath(); g.moveTo(px(R.ball.from[0]), py(R.ball.from[1])); g.lineTo(px(bx), py(bd)); g.stroke(); g.setLineDash([]);
      dot(g, px(bx), py(bd), 5.5, '#8B4A1F'); ring(g, px(bx), py(bd), 6, '#fff');
    }
  }
  return { rep: rep, before: before, snap: snap, step: step, draw: draw, why: why, result: result, IDS: IDS, V: V };
})();
