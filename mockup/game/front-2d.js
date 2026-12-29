/* QB Sense VR: the offensive line and the front four in the 11v11 2D diagrams of Progression Reads and Red-Zone
   Decisions. Load it after flag-football.js.

   Until 2026-12-28 these two drills showed the whole pass rush as one "R" that ran straight at the quarterback.
   Now five linemen set up a pocket against four rushers, and the rush in the picture is the clock: one of the
   four beats his man in the last second, or, when the coverage blitzes, the extra man nobody blocks gets there, exactly when
   the clock runs out. All in yards from the ball, like the rest of the rep.

   QBFront.plan({ blitz: [[x, d], ...] (where the blitzers start), missing (how many of the five eligible men have
   no route on this play: they stay in and block), backs (true = a back is already in the play), side (-1 or 1, the
   side for the back and the tight end), drop (-1 or 1: the end on that side drops into coverage) }) makes the front for one rep; QBFront.at(plan, t, press, rush, qb) says where
   everybody is t seconds after the snap; QBFront.draw paints it. */
(function () {
  'use strict';
  function cl(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(v) { v = cl(v); return v * v * (3 - 2 * v); }
  function mix(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
  var OL = [['T', -2.7], ['G', -1.35], ['C', 0], ['G', 1.35], ['T', 2.7]], DL = [[-3.6, 0], [-1, 1], [1.2, 3], [3.7, 4]];

  function plan(o) {
    var side = o.side || 1, extra = [], missing = o.missing || 0;
    if (missing > 0 && !o.backs) { extra.push({ l: 'RB', at: [side * 2.4, -6.4], to: [side * 1.7, -4.2] }); missing--; }
    if (missing > 0) { extra.push({ l: 'TE', at: [-side * 4.2, -0.3], to: [-side * 4.3, -2.3] }); missing--; }
    if (missing > 0) extra.push({ l: 'TE', at: [side * 4.2, -0.3], to: [side * 4.3, -2.3] });
    return { win: Math.floor(Math.random() * 4), blitz: (o.blitz || []).slice(), extra: extra, drop: o.drop || 0 };
  }
  function at(p, t, press, rush, qb) {
    t = Math.max(0, t);
    // A blitz: the free man runs to the line at full speed, is picked up there and gets loose in the last moment. The
    // back takes him, or the center when he comes up the middle; off the edge the line slides over and the tackle has him.
    var B = p.blitz[0], B2 = p.blitz.length > 1, edge = B && Math.abs(B[0]) > 3.4 ? (B[0] < 0 ? -1 : 1) : 0, back = B && !B2 && p.extra.length > 0, slide = B && !back && edge;
    var on = slide < 0 ? [1, 2, 3, 4] : slide > 0 ? [0, 1, 2, 3] : [0, 1, 3, 4];
    var set = ease(t / 1.4), sag = rush ? 0.8 * cl((t - 1.4) / Math.max(0.5, press - 1.4)) : 0;
    var ol = OL.map(function (o, i) {
      var x = o[1], out = Math.abs(i - 2);
      return { l: o[0], x: x * (1 + (out === 2 ? 0.25 : 0.12) * set), d: -0.3 - (out === 2 ? 2.7 : out === 1 ? 1.7 : 1.5) * set - sag };
    });
    var extra = p.extra.map(function (e) { var q = mix(e.at, e.to, ease(t / 1.1)); return { l: e.l, x: q[0], d: q[1] - sag * 0.5 }; });
    var free = p.blitz.length > 0, men = [];
    DL.forEach(function (d, i) {
      // A simulated blitz: this end drops into coverage instead (he is one of the coverage men).
      if (p.drop && i === (p.drop < 0 ? 0 : 3)) return;
      var b = ol[on[i]], hold = [b.x + (d[0] < 0 ? -0.35 : 0.35), b.d + 0.95], q = mix([d[0], 1], hold, ease(t / 0.55));
      // The one who wins leaves his blocker behind him in the last second.
      if (rush && !free && i === p.win) { var u = cl((t - (press - 0.95)) / 0.95), s = d[0] < 0 ? -1 : 1, corner = [b.x + s * 0.9, b.d - 0.6]; q = u < 0.4 ? mix(q, corner, u / 0.4) : mix(corner, [qb[0] + s * 0.7, qb[1] + 0.7], (u - 0.4) / 0.6); }
      men.push({ x: q[0], d: q[1] });
    });
    p.blitz.forEach(function (from, k) {
      var s = from[0] < 0 ? -1 : 1, last = k === 0 && [qb[0] + s * 0.8, qb[1] + 0.8], meet = edge ? [s * (back ? 3.5 : 4.4), back ? -2.7 : -1.7] : [from[0] * 0.45, -2.9];
      if (last) {
        var t1 = 0.15 + Math.hypot(meet[0] - from[0], meet[1] - from[1]) / 6, loose = Math.max(0.55, Math.hypot(last[0] - meet[0], last[1] - meet[1]) / 5), t2 = press - loose;
        if (t2 > t1 + 0.25 || !rush) {
          var who = back ? extra[0] : slide ? ol[slide < 0 ? 0 : 4] : ol[2], go = ease(t / t1), push = rush ? 0.5 * cl((t - t1) / (t2 - t1)) : 0, block = [meet[0] - s * (edge ? 0.6 : 0), meet[1] - 0.9 - push];
          who.x += (block[0] - who.x) * go; who.d += (block[1] - who.d) * go;
          var now = t < t1 ? mix(from, meet, cl((t - 0.15) / (t1 - 0.15))) : t < t2 || !rush ? [meet[0], meet[1] - push] : mix([meet[0], meet[1] - push], last, cl((t - t2) / loose));
          men.push({ x: now[0], d: now[1], blitz: true });
          return;
        }
      }
      var end = k === 0 ? [qb[0] + s * 0.8, qb[1] + 0.8] : [from[0] * 0.5 || 0.8, -3.2], far = Math.hypot(end[0] - from[0], end[1] - from[1]);
      // The free man reads the snap and comes at a steady speed; the second one is picked up by the back.
      var wait = k === 0 ? Math.min(1, Math.max(0.15, press - far / 5.6)) : 0.2, u = cl((t - wait) / (k === 0 ? press - wait : Math.max(0.8, far / 5.6)));
      var q = mix(from, end, u);
      if (k === 1 && extra.length) { var m = ease(t / 1.2); extra[0].x += (end[0] - extra[0].x) * m; extra[0].d += (end[1] - 0.9 - extra[0].d) * m; }
      men.push({ x: q[0], d: q[1], blitz: true });
    });
    return { ol: ol, extra: extra, rush: men };
  }
  // o: { view: { x0, sx, py }, los, t (s), press (s), rush (true = the clock is a pass rush), qb: { x, y } }
  function draw(g, p, o) {
    var v = o.view, qb = [(o.qb.x - v.x0) / v.sx, (o.los - o.qb.y) / v.py], F = at(p, o.t, o.press, o.rush, qb);
    var man = function (m, fill, label, r) {
      var x = v.x0 + m.x * v.sx, y = o.los - m.d * v.py;
      g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.font = 'bold ' + (label.length > 1 ? 9 : 10) + 'px sans-serif'; g.textAlign = 'center'; g.fillText(label, x, y + 3.5);
    };
    F.ol.forEach(function (m) { man(m, '#2563EB', m.l, 9); });
    F.extra.forEach(function (m) { man(m, '#2563EB', m.l, 10); });
    F.rush.forEach(function (m) { man(m, '#7F1D1D', 'R', m.blitz ? 11 : 9); });
  }
  window.QBFront = { plan: plan, at: at, draw: draw };
})();
