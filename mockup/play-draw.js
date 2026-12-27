/* QB Sense VR: drawing plays on the Playbook page with a finger or the mouse. Both editors use it: 11v11
   (playbook.js) and 7v7 / 5v5 (flag-playbook.js). It makes a clean route out of a stroke and says which route it is,
   handles touch and mouse on the field, draws players and routes, makes the small pictures to tap, and keeps Undo.
   It never saves anything: each editor keeps its own plays.
   A field is always 640 wide here, whatever its size on the screen. "Yards" are [across from the middle of the field
   (right is positive), depth past the line of scrimmage]. */
(function () {
  'use strict';
  var COLOUR = ['#38BDF8', '#FACC15', '#FB923C', '#A3E635', '#F472B6'], BLOCK = '#94A3B8';
  function gap(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  // The direction of a leg, in degrees: 0 is straight up the field, 90 to the right, 180 back to the quarterback.
  function angle(a, b) { return Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI; }

  // ---------------------------------------------------------------- From a stroke to a route
  // How far a point is from the line through a and b (or from its ends).
  function off(p, a, b) {
    var x = b[0] - a[0], y = b[1] - a[1], n = x * x + y * y, t = n ? Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / n)) : 0;
    return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t);
  }
  // Where the stroke turns around and comes back along the same line: the top of a hook, or a stop before he goes on.
  // It counts even if it is short, because it changes the route. 0 if there is no such place.
  function back(pts, least) {
    var n = pts.length - 1, a = pts[0], b = pts[n], long = gap(a, b) || 1, x = (b[0] - a[0]) / long, y = (b[1] - a[1]) / long, high = 0, top = 0, most = 0, from = 0, to = 0;
    for (var k = 1; k <= n; k++) {
      var s = (pts[k][0] - a[0]) * x + (pts[k][1] - a[1]) * y;
      if (s > high) { high = s; top = k; }
      if (high - s > most) { most = high - s; from = top; to = k; }
    }
    return most < least ? 0 : from || (to < n ? to : 0);
  }
  // The corners of a hand-drawn line. What stays within "slack" of a straight leg is a wobble, not a break.
  function corners(pts, slack) {
    var far = 0, at = 0, n = pts.length - 1;
    for (var k = 1; k < n; k++) { var d = off(pts[k], pts[0], pts[n]); if (d > far) { far = d; at = k; } }
    if (far <= slack) at = back(pts, slack * 0.85);
    return at ? corners(pts.slice(0, at + 1), slack).concat(corners(pts.slice(at), slack).slice(1)) : [pts[0], pts[n]];
  }
  // Nearly straight up the field, or nearly straight across, was meant to be just that.
  function straighten(p) {
    for (var k = 1; k < p.length; k++) {
      var x = Math.abs(p[k][0] - p[k - 1][0]), d = Math.abs(p[k][1] - p[k - 1][1]);
      if (x < 0.16 * d || (x < 0.8 && d > x)) p[k][0] = p[k - 1][0];
      else if (d < 0.16 * x || (d < 0.8 && x > 2)) p[k][1] = p[k - 1][1];
    }
  }
  function turn(a, b) { var t = Math.abs(a - b); return t > 180 ? 360 - t : t; }
  // A finger rounds its corners: a short leg between two long ones that turn the same way becomes one sharp break.
  function sharpen(p) {
    for (var k = 1; k < p.length - 2; k++) {
      var a = p[k - 1], b = p[k], c = p[k + 1], e = p[k + 2], mid = gap(b, c), one = angle(a, b), two = angle(c, e);
      if (mid > 4 || gap(a, b) < mid || gap(c, e) < mid || turn(one, two) > 140 || turn(one, angle(b, c)) + turn(angle(b, c), two) > turn(one, two) + 1) continue;
      var ux = b[0] - a[0], uy = b[1] - a[1], vx = e[0] - c[0], vy = e[1] - c[1], w = ux * vy - uy * vx;
      if (Math.abs(w) < 1e-6) continue;
      var t = ((c[0] - a[0]) * vy - (c[1] - a[1]) * vx) / w, x = [a[0] + ux * t, a[1] + uy * t];
      if (gap(x, b) < 4 && gap(x, c) < 4) p.splice(k, 2, x);
    }
  }
  // A corner of less than 15 degrees, or a leg shorter than a step, is no break.
  function join(p) {
    for (var k = p.length - 2; k > 0; k--) if (turn(angle(p[k - 1], p[k]), angle(p[k], p[k + 1])) < 15 || gap(p[k - 1], p[k]) < 0.7) p.splice(k, 1);
  }
  // Whole steps, as a coach says it: 12 yards up, 10 across. Across counts from the player, up from the line.
  function snap(p, step) {
    var out = [p[0]];
    for (var k = 1; k < p.length; k++) {
      var was = out[out.length - 1], q = [p[0][0] + Math.round((p[k][0] - p[0][0]) / step) * step, Math.round(p[k][1] / step) * step];
      // Small as it is, a hook stays a hook.
      if (k === p.length - 1 && k > 1 && p[k][1] < p[k - 1][1] - 0.3 && q[1] > was[1] - 1 && Math.abs(angle(p[k - 1], p[k])) > 110) q[1] = was[1] - 1;
      if (gap(was, q) > 0.01) out.push(q);
    }
    return out;
  }
  // The stroke is in field pixels and begins at the player. "size" is how many pixels of the screen one of them is:
  // how much a hand wobbles depends on the screen, not on the field. Gives the route in yards without the player's own
  // spot, in steps of "step" yards and with at most six legs, or null if it is too short to be one. The drills slow a
  // receiver down at every corner, so the fewer there are, the better he runs.
  function clean(stroke, size, yards, step) {
    var pts = stroke.map(function (p) { return [p[0] * size, p[1] * size]; }), slack = 7, out;
    do { out = corners(pts, slack); slack *= 1.3; } while (out.length > 7);
    out = out.map(function (p) { return yards([p[0] / size, p[1] / size]); });
    straighten(out); sharpen(out); straighten(out); join(out);
    if (out.length === 2 && gap(out[0], out[1]) < 1.5) return null;
    out = snap(out, step); join(out);
    return out.length > 1 ? out.slice(1).map(function (p) { return [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]; }) : null;
  }

  // ---------------------------------------------------------------- Which route is it?
  // Only gives the name; the route stays exactly as drawn. '' when it is not clearly one of them. The name matters in
  // the 3D drills: a receiver on a hitch, curl, sit or comeback stops at the end, on any other route he keeps running.
  // "man": { x, d (his spot in yards), center, back, wide (nobody lines up outside him), style }.
  function routeName(path, man) {
    var way = man.x < 0 ? 1 : -1, small = man.style !== '11v11', five = man.style === '5v5';
    // From here on: [toward the middle, depth].
    var p = [[0, man.d]].concat(path.map(function (q) { return [(q[0] - man.x) * way, q[1]]; })), n = p.length - 1, legs = [], top = p[0], k;
    if (n < 1) return '';
    for (k = 1; k <= n; k++) { legs.push({ a: angle(p[k - 1], p[k]), len: gap(p[k - 1], p[k]), up: p[k][1] - p[k - 1][1] }); if (p[k][1] > top[1]) top = p[k]; }
    var end = p[n], last = legs[n - 1], s = 0;
    while (s < n && Math.abs(legs[s].a) <= 14) s++;
    // The break: where he leaves the straight stem. "bend" is the direction from there to the end.
    var cut = p[s], rest = legs.slice(s), bend = s < n ? angle(cut, end) : 0, c = Math.abs(bend);
    // He comes back toward the quarterback at the end, and was not far across before.
    var stops = n > 1 && last.up < -0.4 && last.len < 6 && Math.abs(last.a) > 100 && Math.abs(top[0]) <= Math.max(3, 0.4 * top[1]);

    if (man.back) {
      var most = 0, least = 0, right = (end[0] * way) > 0 ? ' Right' : ' Left', side = small ? '' : right, wide = Math.abs(end[0]);
      p.forEach(function (q) { most = Math.max(most, q[0]); least = Math.min(least, q[0]); });
      if ((most >= 1.5 && most - end[0] >= 4) || (least <= -1.5 && end[0] - least >= 4)) return 'Angle';
      if (wide < 3.5) return end[1] >= -1.5 && end[1] <= 9 ? (small ? 'Sit' : 'Checkdown') : '';
      if (Math.abs(last.a) <= 22 && end[1] >= 7) return 'Wheel' + side;
      if (n > 1 && p[n - 1][1] >= 3.5 && Math.abs(p[n - 1][0]) < 2.5) return 'Out';
      // A swing goes sideways first and stays low, a flat goes up to the line at once.
      if (end[1] < -0.3 || (end[1] <= 1.5 && Math.abs(legs[0].a) > 78)) return 'Swing' + side;
      return end[1] <= 6.5 && !stops ? 'Flat' + side : '';
    }
    if (man.center) {
      if (stops) return top[1] <= 6.5 ? 'Sit' : 'Curl';
      if (Math.abs(end[0]) < 2.5) return end[1] >= 6 ? 'Seam' : end[1] >= 3 ? 'Sit' : 'Checkdown';
      if (top[1] <= 4.2) return 'Flat';
      return cut[1] >= 3.5 ? (c > 58 ? 'Out' : 'Corner') : '';
    }
    if (stops) return end[0] <= top[0] - 0.99 && top[1] >= 8.5 ? 'Comeback' : top[1] < 8 ? 'Hitch' : 'Curl';
    if (!rest.length || (end[1] >= 8 && p.every(function (q) { return Math.abs(q[0]) <= 2.2; }))) return man.wide ? 'Go' : 'Seam';
    // A last step or two, up the sideline for example, does not make it another route.
    if (n > 1 && last.len < 3.5 && rest.length > 1 && turn(last.a, legs[n - 2].a) < 75) return routeName(path.slice(0, -1), man);
    // Flat to the outside first and then up the field.
    if (rest.length > 1 && cut[1] <= 4.5 && rest[0].a < -48 && Math.abs(last.a) <= 25 && last.len >= 4) return 'Wheel';
    var inside = rest.every(function (l) { return l.a > 5 && l.a < 130; }), outside = rest.every(function (l) { return l.a < -5 && l.a > -130; });
    if (inside) {
      // Low all the way across. In 11v11 a drag always runs at a yard and a half, so only one at a yard or two gets that name.
      if (end[0] >= 4 && top[1] <= (small ? 5 : 2.2) && (n === 1 ? last.a > 68 : p[1][1] <= (small ? 3.2 : 2.2))) return 'Drag';
      var across = end[1] > (five ? 11.5 : 16.4) ? 'Deep Cross' : 'Cross';
      // Bending flatter and flatter on the way across is a cross, also when it began like a slant.
      if (c <= 58) return cut[1] > 5.5 ? 'Post' : rest.length > 1 && last.a - rest[0].a > 15 && end[0] >= 13 ? across : c < 22 ? (end[1] >= 15 ? 'Post' : '') : 'Slant';
      if (end[0] < 4) return cut[1] >= 2.5 ? 'In' : '';
      if (end[1] - cut[1] > 3 || cut[1] < 3.5) return across;
      return cut[1] >= (five ? 7 : 8.5) ? 'Dig' : 'In';
    }
    if (outside) {
      if (cut[1] <= 3.5 && end[1] <= 6 && c > 45) return 'Flat';
      if (c <= 58) return cut[1] >= 4.5 ? (!small && c > 48 ? 'Sail' : 'Corner') : end[1] >= 10 && c <= 35 ? 'Fade' : '';
      return cut[1] <= 3.5 ? '' : !small && end[1] - cut[1] > 4 ? 'Sail' : 'Out';
    }
    // Two breaks.
    var first = rest[0].a, low = Math.max.apply(null, p.map(function (q) { return q[0]; }));
    if (top[1] <= 7.5 && low >= 1 && last.a < -55 && last.a > -125 && low - end[0] >= 3) return 'Whip';
    // At the end straight up: a double move, or a corner that has reached the sideline.
    if (Math.abs(last.a) <= 20) return first < -62 ? 'Out and Up' : first < -25 && cut[1] > 4.5 ? 'Corner' : first < 0 ? (end[1] >= 10 ? 'Fade' : '') : first > 20 && cut[1] <= 5.5 ? 'Sluggo' : end[1] >= 15 ? 'Post' : '';
    if (cut[1] > 5.5 && first > 10 && first < 70 && last.a < -12 && last.a > -80) return 'Post-Corner';
    if (cut[1] > 5.5 && first < -10 && first > -70 && last.a > 12 && last.a < 80) return 'Corner-Post';
    return '';
  }

  // ---------------------------------------------------------------- The field
  // Fits the drawing to its size on the screen, sharp on every display. "u" is one pixel of the screen, so names, players
  // and dots are as easy to read and to hit on a phone as on a computer.
  function pen(canvas, high) {
    var wide = canvas.clientWidth || 640, sharp = Math.min(3, Math.max(1, window.devicePixelRatio || 1)), w = Math.round(wide * sharp), h = Math.round(wide * high / 640 * sharp);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    var g = canvas.getContext('2d');
    g.setTransform(w / 640, 0, 0, h / high, 0, 0); g.setLineDash([]); g.lineJoin = g.lineCap = 'round';
    return { g: g, u: 640 / wide };
  }
  // f: { high, line (its height in pixels), deep (pixels a yard), left, right, hashes, goal (yards to the goal line, if near), plain (no text) }.
  function grass(g, u, f) {
    var y = function (d) { return f.line - d * f.deep; }, up = Math.ceil(f.line / f.deep), down = Math.floor((f.high - f.line) / f.deep), d, k;
    g.fillStyle = '#0A2415'; g.fillRect(0, 0, 640, f.high);
    for (d = Math.floor(-down / 5) * 5; d < up; d += 5) { g.fillStyle = (d / 5) % 2 ? '#15502A' : '#185A30'; g.fillRect(f.left, y(d + 5), f.right - f.left, 5 * f.deep); }
    if (f.goal < up) { g.fillStyle = 'rgba(11,42,74,.8)'; g.fillRect(f.left, y(f.goal + 10), f.right - f.left, 10 * f.deep); if (f.goal + 10 < up) { g.fillStyle = '#0A2415'; g.fillRect(f.left, 0, f.right - f.left, y(f.goal + 10)); } }
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1.1 * u; g.beginPath();
    (f.hashes || []).forEach(function (x) { for (k = -down; k < up; k++) { g.moveTo(x - 3 * u, y(k)); g.lineTo(x + 3 * u, y(k)); } });
    g.stroke();
    g.textAlign = 'left'; g.font = 'bold ' + 10.5 * u + 'px Barlow, sans-serif';
    for (d = Math.ceil(-down / 5) * 5; d < up; d += 5) {
      if (d > f.goal) break;
      g.strokeStyle = d === 0 ? '#60A5FA' : 'rgba(255,255,255,.3)'; g.lineWidth = (d === 0 ? 2.6 : 1) * u; g.beginPath(); g.moveTo(f.left, y(d)); g.lineTo(f.right, y(d)); g.stroke();
      if (d > 0 && y(d) > 16 * u && !f.plain) { g.fillStyle = 'rgba(255,255,255,.66)'; g.fillText(d + ' yd', f.left + 5 * u, y(d) - 4 * u); }
    }
    if (f.goal < up) { g.strokeStyle = '#fff'; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(f.left, y(f.goal)); g.lineTo(f.right, y(f.goal)); g.stroke(); if (!f.plain) { g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText('GOAL LINE', 320, y(f.goal) - 6 * u); } }
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2.4 * u; g.strokeRect(f.left, -9, f.right - f.left, f.high + 18);
  }
  // A way back along the same line (a hitch, a stop-and-go) would lie on top of it: it is drawn next to it, to the inside.
  function seen(pts, u) {
    var out = [], way = pts[0][0] < 320 ? 7 * u : -7 * u, moved = false;
    pts.forEach(function (p, k) {
      var again = k > 1 && !moved && turn(angle(pts[k - 2], pts[k - 1]), angle(pts[k - 1], p)) > 168;
      if (again) out.push([pts[k - 1][0] + way, pts[k - 1][1]]);
      out.push(again ? [p[0] + way, p[1]] : p); moved = again;
    });
    return out;
  }
  // What runs out of the picture at the top is cut there, so its arrow can be seen.
  function clip(pts, top) {
    for (var k = 1; k < pts.length; k++) if (pts[k][1] < top) {
      var a = pts[k - 1], f = (a[1] - top) / ((a[1] - pts[k][1]) || 1);
      return pts.slice(0, k).concat([[a[0] + (pts[k][0] - a[0]) * f, top]]);
    }
    return pts;
  }
  // A route, the player's spot first, in field pixels. "on": the chosen player's, with a dot at every point he can pull.
  function route(g, u, path, colour, on, dots) {
    if (path.length < 2) return;
    var pts = seen(path, u), w = on ? 4.4 : 2.8, a = pts[pts.length - 2], b = pts[pts.length - 1], t = Math.atan2(b[1] - a[1], b[0] - a[0]), s = (on ? 9 : 7) * u;
    [['rgba(3,14,8,.5)', w + 2.4], [colour, w]].forEach(function (l) {
      g.strokeStyle = l[0]; g.lineWidth = l[1] * u; g.beginPath();
      pts.forEach(function (p, k) { g[k ? 'lineTo' : 'moveTo'](p[0], p[1]); }); g.stroke();
    });
    // The arrow stands in front of the last dot, so both can be seen.
    if (dots) b = [b[0] + 11 * u * Math.cos(t), b[1] + 11 * u * Math.sin(t)];
    g.fillStyle = colour; g.beginPath(); g.moveTo(b[0] + s * Math.cos(t), b[1] + s * Math.sin(t)); g.lineTo(b[0] + s * Math.cos(t + 2.3), b[1] + s * Math.sin(t + 2.3)); g.lineTo(b[0] + s * Math.cos(t - 2.3), b[1] + s * Math.sin(t - 2.3)); g.closePath(); g.fill();
    if (dots) path.slice(1).forEach(function (p, k) { var q = k === path.length - 2 ? pts[pts.length - 1] : p; g.beginPath(); g.arc(q[0], q[1], 6 * u, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.4 * u; g.strokeStyle = colour; g.stroke(); });
  }
  function man(g, u, p, colour, text, on) {
    g.beginPath(); g.arc(p[0], p[1], 12.5 * u, 0, 7); g.fillStyle = colour; g.fill();
    g.lineWidth = (on ? 3 : 1.4) * u; g.strokeStyle = on ? '#fff' : 'rgba(3,14,8,.6)'; g.stroke();
    g.fillStyle = '#0A1628'; g.textAlign = 'center'; g.font = 'bold ' + 13.5 * u + 'px Barlow, sans-serif'; g.fillText(text, p[0], p[1] + 4.8 * u);
  }
  // The quarterback, the center and the line: there, but not to be touched.
  function other(g, u, p, r, colour, text, ink) {
    g.beginPath(); g.arc(p[0], p[1], r * u, 0, 7); g.fillStyle = colour; g.fill();
    if (text) { g.fillStyle = ink || '#fff'; g.textAlign = 'center'; g.font = 'bold ' + 10 * u + 'px Barlow, sans-serif'; g.fillText(text, p[0], p[1] + 3.6 * u); }
  }
  // The line while the finger is still drawing it, with the depth next to it (above the finger, where it can be seen).
  function live(g, u, pts, colour, depth) {
    var b = pts[pts.length - 1];
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1 * u; g.setLineDash([5 * u, 5 * u]); g.beginPath(); g.moveTo(0, b[1]); g.lineTo(640, b[1]); g.stroke(); g.setLineDash([]);
    g.strokeStyle = colour; g.lineWidth = 5 * u; g.beginPath(); pts.forEach(function (p, k) { g[k ? 'lineTo' : 'moveTo'](p[0], p[1]); }); g.stroke();
    tag(g, u, b, depth + ' yd');
  }
  function tag(g, u, p, text) {
    g.font = 'bold ' + 14 * u + 'px Barlow, sans-serif';
    var w = g.measureText(text).width + 16 * u, h = 24 * u, x = Math.max(4, Math.min(636 - w, p[0] - w / 2)), y = p[1] - 58 * u < 4 ? p[1] + 34 * u : p[1] - 58 * u;
    g.fillStyle = '#0A1628'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.2 * u; g.strokeRect(x, y, w, h);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(text, x + w / 2, y + 17 * u);
  }
  // Shows how it works on an empty play: a fingertip that pulls a route out of a player. "t" goes from 0 to 1.
  function hint(g, u, pts, t) {
    var long = 0, k, walk; for (k = 1; k < pts.length; k++) long += gap(pts[k - 1], pts[k]);
    walk = long * Math.min(1, t * 1.35); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3 * u; g.setLineDash([7 * u, 7 * u]); g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    var at = pts[0];
    for (k = 1; k < pts.length && walk > 0; k++) { var d = gap(pts[k - 1], pts[k]), f = Math.min(1, walk / d); at = [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f]; g.lineTo(at[0], at[1]); walk -= d; }
    g.stroke(); g.setLineDash([]);
    g.beginPath(); g.arc(at[0], at[1], 15 * u, 0, 7); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); g.lineWidth = 2 * u; g.strokeStyle = '#fff'; g.stroke();
    g.beginPath(); g.arc(at[0], at[1], 5 * u, 0, 7); g.fillStyle = '#fff'; g.fill();
  }

  // What is said about a route after it was drawn, pulled or named: what it is called and how deep it goes.
  function says(name, path) {
    if (!path.length) return '';
    var deep = Math.max.apply(null, [0].concat(path.map(function (p) { return Math.round(p[1] * 2) / 2; })));
    return name + ', ' + deep + (deep === 1 ? ' yard' : ' yards') + ' deep. Pull a dot to change it.';
  }

  // Where a player stands who was let go at p: there, or on the nearest free spot. Everything in yards. Nobody comes closer than
  // "least" to one of the others (men), and fits(q) says where the rules let somebody stand. Rather behind a teammate than beside him.
  function free(p, men, least, fits) {
    function ok(q) { return fits(q) && men.every(function (m) { return gap(q, m) > least - 0.05; }); }
    if (ok(p)) return p;
    var best = p, far = Infinity;
    for (var x = -6; x <= 6; x += 0.5) for (var d = -6; d <= 6; d += 0.5) {
      var q = [p[0] + x, p[1] + d], cost = Math.hypot(x * 1.1, d);
      if (cost < far && ok(q)) { far = cost; best = q; }
    }
    return best;
  }

  // The players to tap, in the order they are read. The buttons stay the same ones and only their text changes: a tap on one
  // of them first ends the name that is being typed, and a new button under the finger would swallow that tap.
  function people(box, list) {
    while (box.children.length > list.length) box.lastElementChild.remove();
    list.forEach(function (m, k) {
      var b = box.children[k];
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<b></b><span></span>'; box.appendChild(b); }
      b.className = 'chip man' + (m.on ? ' on' : ''); b.dataset.man = m.man; b.style.setProperty('--c', m.colour); b.setAttribute('aria-pressed', m.on);
      b.firstChild.textContent = m.number; b.lastChild.textContent = m.name || '?';
    });
  }
  // The name of a route is finished before anything else is tapped, also where a button leaves the cursor in the field (iPhone).
  document.addEventListener('click', function (e) {
    var a = document.activeElement;
    if (a && a !== e.target && /^(routeEditorName|flagRouteName)$/.test(a.id)) a.blur();
  }, true);

  // ---------------------------------------------------------------- Finger and mouse
  // "ed" is the editor: high (its height), mode() ('draw', 'move' or 'read'), men() and dots() (places in field pixels, dots
  // of the chosen player's route), chosen(), and what to do: pick(i), stroke(i, points), drawn(i, points, size),
  // pull(k, point), move(i, point), done(), cancel().
  // A finger that lands on empty grass scrolls the page. Only one that lands on a player or a dot belongs to the drawing.
  function gestures(canvas, ed) {
    var act = null;
    function box() { return canvas.getBoundingClientRect(); }
    function at(e, r) { return [(e.clientX - r.left) * 640 / (r.width || 640), (e.clientY - r.top) * ed.high / (r.height || ed.high)]; }
    // The nearest thing within reach; the chosen player wins when two stand almost on the same spot.
    function near(p, size, finger) {
      var best = null, mode = ed.mode();
      function look(q, reach, less, what) { var d = gap(p, q) * size; if (d <= reach && (!best || d - less < best.d)) best = { d: d - less, what: what, at: q }; }
      ed.men().forEach(function (q, i) { look(q, finger ? 27 : 18, i === ed.chosen() ? 4 : 0, { man: i }); });
      if (mode === 'draw') ed.dots().forEach(function (q, k) { look(q, finger ? 22 : 13, 0, { dot: k }); });
      return best;
    }
    canvas.addEventListener('pointerdown', function (e) {
      if (act || !e.isPrimary || e.button > 0) return;
      var r = box(), p = at(e, r), size = (r.width || 640) / 640, hit = near(p, size, e.pointerType !== 'mouse');
      if (!hit) return;
      // A name that is being typed is finished first, and the keyboard of a phone goes away.
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      // The line starts at the player even if the finger landed beside him, and keeps that distance.
      act = { id: e.pointerId, what: hit.what, from: p, by: [hit.at[0] - p[0], hit.at[1] - p[1]], start: hit.at, size: size, line: null, mode: ed.mode() };
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (error) { /* it still works inside the field */ }
      if (hit.what.man !== undefined) ed.pick(hit.what.man);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!act || e.pointerId !== act.id) return;
      e.preventDefault();
      var r = box(), p = at(e, r), to = function (q) { return [q[0] + act.by[0], q[1] + act.by[1]]; }, w = act.what;
      if (!act.moved && gap(p, act.from) * act.size < (e.pointerType === 'mouse' ? 4 : 8)) return;
      act.moved = true;
      if (w.dot !== undefined) ed.pull(w.dot, to(p));
      else if (act.mode === 'move') ed.move(w.man, to(p));
      else if (act.mode === 'draw') {
        if (!act.line) act.line = [act.start];
        var all = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
        (all.length ? all : [e]).forEach(function (o) { var q = to(at(o, r)); if (gap(q, act.line[act.line.length - 1]) * act.size >= 2) act.line.push(q); });
        ed.stroke(w.man, act.line);
      }
    });
    function stop(e, good) {
      if (!act || e.pointerId !== act.id) return;
      var was = act; act = null;
      if (!was.moved) { if (good) ed.done(); return; }
      if (!good) ed.cancel(); else if (was.line) ed.drawn(was.what.man, was.line, was.size); else ed.done();
    }
    canvas.addEventListener('pointerup', function (e) { stop(e, true); });
    canvas.addEventListener('pointercancel', function (e) { stop(e, false); });
    // Keeps the page still while something is being drawn, and lets it scroll everywhere else.
    ['touchstart', 'touchmove'].forEach(function (type) { canvas.addEventListener(type, function (e) { if (act && e.cancelable) e.preventDefault(); }, { passive: false }); });
    canvas.addEventListener('contextmenu', function (e) { if (act) e.preventDefault(); });
  }

  // ---------------------------------------------------------------- Undo
  // snap() gives the whole play as data and back(data) puts it back. note() is called after every finished change; for the
  // read order with the number of the tap, because all taps of one round are one step. It says whether anything changed.
  function history(button, snap, back) {
    var past = [], now = '', joined = false;
    function show() { button.disabled = !past.length; }
    var h = {
      note: function (tap) {
        if (!(tap > 1)) joined = false;
        var next = JSON.stringify(snap()); if (next === now) return false;
        if (!joined) { past.push(now); if (past.length > 80) past.shift(); }
        joined = tap > 0; now = next; show(); return true;
      },
      undo: function () { if (!past.length) return; now = past.pop(); back(JSON.parse(now)); show(); },
      // Something was typed that belongs to the play, but is no step of its own.
      same: function () { now = JSON.stringify(snap()); },
      // A play that was just opened or saved: there is nothing to go back to.
      start: function () { past = []; now = JSON.stringify(snap()); show(); },
      last: function () { return JSON.parse(now); }
    };
    button.addEventListener('click', h.undo);
    return h;
  }

  // ---------------------------------------------------------------- Small pictures to tap
  function arrow(a, b, s) {
    var t = Math.atan2(b[1] - a[1], b[0] - a[0]), q = function (r, w) { return (b[0] + r * Math.cos(t + w)).toFixed(1) + ',' + (b[1] + r * Math.sin(t + w)).toFixed(1); };
    return q(s, 0) + ' ' + q(s, 2.3) + ' ' + q(s, -2.3);
  }
  function text(pts) { return pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
  // One route: the dot is the player. "path" in yards from his own spot. Long routes are cut, so the break stays big.
  function icon(path) {
    if (!path || !path.length) return '<svg viewBox="0 0 56 50" aria-hidden="true"><circle cx="28" cy="40" r="4.5" fill="currentColor"/><path d="M28 34V20M18 20h20" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" fill="none"/></svg>';
    var pts = [[0, 0]], left = 19, k, n = path.length - 1, end = path[n], top = path[n - 1];
    // A yard back to the quarterback cannot be seen at this size: a hook is drawn bigger than it is.
    if (n > 0 && end[1] < top[1] && Math.hypot(end[0] - top[0], end[1] - top[1]) < 4.5) {
      var side = Math.sign(end[0] - top[0]) || Math.sign(-top[0]) || 1;
      path = path.slice(0, n).concat([[top[0] + side * Math.max(2.2, Math.abs(end[0] - top[0])), top[1] - 3]]);
    }
    for (k = 0; k < path.length && left > 0.01; k++) {
      var a = k ? path[k - 1] : [0, 0], d = gap(a, path[k]), f = d ? Math.min(1, left / d) : 1;
      pts.push([a[0] + (path[k][0] - a[0]) * f, a[1] + (path[k][1] - a[1]) * f]); left -= d;
    }
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var z = Math.min(40 / Math.max(1, x1 - x0), 35 / Math.max(1, y1 - y0), 3.4), at = pts.map(function (p) { return [28 + (p[0] - (x0 + x1) / 2) * z, 43 - (p[1] - y0) * z]; });
    return '<svg viewBox="0 0 56 50" aria-hidden="true"><polyline points="' + text(at) + '" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><polygon points="' + arrow(at[at.length - 2], at[at.length - 1], 5) + '" fill="currentColor"/><circle cx="' + at[0][0].toFixed(1) + '" cy="' + at[0][1].toFixed(1) + '" r="4.5" fill="currentColor"/></svg>';
  }
  // A whole play: men = [{ at: [x, d], path: [[x, d], ...], colour }] in yards from the middle of the field.
  function card(men, wide) {
    var X = 118 / wide, Y = 2.75, at = function (p) { return [60 + p[0] * X, 61 - p[1] * Y]; }, svg = '<svg viewBox="0 0 120 80" aria-hidden="true"><rect width="120" height="80" fill="#14532D"/><path d="M0 47.2H120M0 33.5H120M0 19.8H120M0 6H120" stroke="#fff" stroke-opacity=".14"/><path d="M0 61H120" stroke="#60A5FA" stroke-width="1.4"/><circle cx="60" cy="74" r="3.2" fill="#F59E0B"/>';
    men.forEach(function (m) {
      var pts = clip([at(m.at)].concat(m.path.map(at)), 5);
      if (pts.length > 1) svg += '<polyline points="' + text(pts) + '" fill="none" stroke="' + m.colour + '" stroke-width="2" stroke-linejoin="round"/><polygon points="' + arrow(pts[pts.length - 2], pts[pts.length - 1], 3.6) + '" fill="' + m.colour + '"/>';
      svg += '<circle cx="' + pts[0][0].toFixed(1) + '" cy="' + pts[0][1].toFixed(1) + '" r="3.4" fill="' + m.colour + '"/>';
    });
    return svg + '</svg>';
  }
  // The picture of an empty play.
  var BLANK = '<button type="button" class="tile play" data-start=""><svg viewBox="0 0 120 80" aria-hidden="true"><rect width="120" height="80" fill="#14532D"/><path d="M0 61H120" stroke="#60A5FA" stroke-width="1.4"/><path d="M38 61V32H66" fill="none" stroke="#fff" stroke-width="2.4" stroke-dasharray="5 5"/><circle cx="66" cy="32" r="6" fill="#fff"/><circle cx="38" cy="61" r="4" fill="#38BDF8"/></svg><span>Blank play</span></button>';
  // On a phone the pictures of the plays are above the field: after a tap on one, the field comes into view.
  function into(canvas, strip) {
    var r = canvas.getBoundingClientRect(), low = r.bottom - window.innerHeight;
    if (low > 0 && r.top >= strip.getBoundingClientRect().bottom) window.scrollBy({ top: low + 10, behavior: 'smooth' });
  }
  // The first free name in the player's language: "My Smash", "My Smash 2", ... or "My play" without a concept.
  function freeName(concept, plays) {
    var say = window.qbLang ? window.qbLang.t : String, name = concept ? say('My') + ' ' + concept : say('My play');
    var taken = plays.map(function (p) { return String(p && p.name || '').trim().toLowerCase(); }), n = 1, out = name;
    while (taken.indexOf(out.toLowerCase()) >= 0) out = name + ' ' + (++n);
    return out;
  }

  window.QBDraw = { COLOUR: COLOUR, BLOCK: BLOCK, clean: clean, name: routeName, pen: pen, grass: grass, clip: clip, route: route, man: man, other: other, live: live, hint: hint, says: says, free: free, people: people, gestures: gestures, history: history, icon: icon, card: card, BLANK: BLANK, into: into, freeName: freeName };
})();
