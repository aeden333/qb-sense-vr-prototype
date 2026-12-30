// The top view of a replay in Read & Throw (also inside the drives). The real field stays, with the lights down, and the play is
// drawn on it like in a playbook: a dot for every player, the path he ran, and the line of the throw. The snow, the bodies and the
// name tags made the moves hard to follow. The usual replay view and the top view during a rep stay as they are.
//
//   const board = window.qbReplayBoard();
//   board.show(play): draws one moment and returns { scale, d, x }: how many pixels a yard is, and the spot in the middle of the
//                     screen. The page puts its camera there, so that the drawing lies on the real field.
//   board.hide()
//
// play: { key, t, end, at, line, offence, name, qb, sides, toGo, covered, release, arrive, ball, target, by }
//   Positions are in yards from the ball: [x, d], d past the line of scrimmage. at(seconds) gives everybody's by id; line, offence:
//   whether this id is on the line, on offence; name(id): the letters on his dot ('' for none); toGo: null without a line to reach;
//   covered: pixels at the bottom under the controls; ball(seconds): where the throw is, null without one; arrive: seconds in the
//   air; by: who has it afterwards. key: anything that is another object once the play is another one.
// Texts are written in English: lang.js translates what is drawn.
(function () {
  'use strict';
  var FONT = 'system-ui,-apple-system,"Segoe UI",Arial,sans-serif';
  var NAVY = '#111D35', CHALK = '#F4F1EA', BLUE = '#2B7BFF', RED = '#E0474C', BLUE_PATH = '#74B0FF', RED_PATH = '#C9686E', TARGET_PATH = '#CFE3FF';
  var CASING = 'rgba(6,12,26,.6)';

  window.qbReplayBoard = function () {
    var css = document.createElement('style');
    css.textContent = '#replayBoard{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;--notch:env(safe-area-inset-left,0px)}#replayBoard[hidden],#throwMark[hidden]{display:none}'
      + '#seekRow{position:relative}#seekRow.marked{padding-top:12px}'
      + '#throwMark{position:absolute;width:3px;height:22px;margin:-11px 0 0 -1.5px;border-radius:2px;background:' + CHALK + ';pointer-events:none}'
      + '#throwMark b{position:absolute;left:50%;bottom:100%;transform:translateX(-50%);white-space:nowrap;font-size:13px;line-height:1.3;color:' + CHALK + '}';
    document.head.appendChild(css);
    var canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    canvas.id = 'replayBoard';
    canvas.hidden = true;
    canvas.setAttribute('aria-hidden', 'true');
    // First on the page, so that every panel stays above it. (The 3D picture has no position of its own and stays below.)
    document.body.insertBefore(canvas, document.body.firstChild);
    // The moment of the throw, on the time bar.
    var row = document.getElementById('seekRow'), seek = document.getElementById('seek'), mark = document.createElement('span');
    mark.id = 'throwMark';
    mark.hidden = true;
    mark.innerHTML = '<b>Throw</b>';
    row.appendChild(mark);
    function placeMark(o) {
      var on = o.release !== null, thumb = 16;
      mark.hidden = !on;
      row.classList.toggle('marked', on);
      if (!on) return;
      mark.style.left = seek.offsetLeft + thumb / 2 + (seek.offsetWidth - thumb) * o.release / o.end + 'px';
      mark.style.top = seek.offsetTop + seek.offsetHeight / 2 + 'px';
    }

    // How far downfield the whole play goes: worked out once, so that nothing moves but the players.
    var seen = { key: null };
    function reach(o, ids) {
      if (seen.key === o.key && seen.end === o.end) return seen;
      var low = -7.5, high = 14, k;
      var take = function (p) { low = Math.min(low, p[1]); high = Math.max(high, p[1]); };
      for (k = 0; k <= 60; k++) { var spots = o.at(o.end * k / 60); ids.forEach(function (id) { if (!o.line(id)) take(spots[id]); }); }
      if (o.ball) for (k = 0; k <= 20; k++) take(o.ball(o.release + o.arrive * k / 20));
      seen = { key: o.key, end: o.end, low: low - 1.5, high: high + 2.5 };
      return seen;
    }

    function show(o) {
      canvas.hidden = false;
      placeMark(o);
      var W = innerWidth, H = innerHeight, dpr = Math.min(3, window.devicePixelRatio || 1), w = Math.round(W * dpr), h = Math.round(H * dpr);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      var small = H < 520 || W < 600, start = o.at(0), ids = Object.keys(start).filter(function (id) { return id !== 'QB'; });
      var frame = reach(o, ids), high = frame.high, wide = o.sides[1] - o.sides[0], middle = (o.sides[0] + o.sides[1]) / 2;
      var bottom = H - o.covered - (small ? 4 : 14), top = small ? 8 : 18;
      var S = Math.min((W - (small ? 16 : 80)) / wide, (bottom - top) / (high - frame.low));
      // A tall window has height to spare: it goes downfield.
      top = bottom - (high - frame.low) * S;
      var X = function (x) { return W / 2 + (x - middle) * S; }, Y = function (d) { return top + (high - d) * S; };
      var left = X(o.sides[0]), right = X(o.sides[1]);
      g.lineJoin = g.lineCap = 'round';
      g.textBaseline = 'middle';
      var path = function (points, color, width, dash) {
        g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash || []);
        g.beginPath();
        points.forEach(function (p, i) { if (i) g.lineTo(X(p[0]), Y(p[1])); else g.moveTo(X(p[0]), Y(p[1])); });
        g.stroke();
        g.setLineDash([]);
      };
      var dot = function (x, y, r, fill, edge, width) {
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill();
        g.lineWidth = width; g.strokeStyle = edge; g.stroke();
      };
      var ball = function (x, y, size, angle) {
        g.save(); g.translate(x, y); g.rotate(angle);
        g.beginPath(); g.ellipse(0, 0, 11 * size, 7 * size, 0, 0, 7);
        g.fillStyle = '#C7722E'; g.fill(); g.lineWidth = 2 * size; g.strokeStyle = '#fff'; g.stroke();
        g.restore();
      };

      // The lights go down: more on the stands and sidelines than on the field.
      g.fillStyle = 'rgba(8,20,48,.44)'; g.fillRect(left, 0, right - left, H);
      g.fillStyle = 'rgba(6,12,26,.72)'; g.fillRect(0, 0, left, H); g.fillRect(right, 0, W - right, H);
      [[0, 'Line of scrimmage', '#8FB8FF'], [o.toGo, 'First-down line', '#E8C547']].forEach(function (l) {
        if (l[0] === null) return;
        path([[o.sides[0], l[0]], [o.sides[1], l[0]]], l[2], 2);
        // Beside the field, smaller where the room or a longer language asks for it, clear of the notch; left out where it cannot be read.
        var size = small ? 13 : 15, room = left - 20 - (parseFloat(getComputedStyle(canvas).getPropertyValue('--notch')) || 0);
        g.textAlign = 'right'; g.font = '600 ' + size + 'px ' + FONT;
        size = Math.min(size, Math.floor(size * room / g.measureText(l[1]).width));
        if (size < 9) return;
        g.font = '600 ' + size + 'px ' + FONT;
        g.lineWidth = 4; g.strokeStyle = 'rgba(6,12,26,.85)'; g.strokeText(l[1], left - 12, Y(l[0]));
        g.fillStyle = l[2]; g.fillText(l[1], left - 12, Y(l[0]));
      });

      // The paths, each from a small ring where he started.
      var now = o.at(o.t), steps = Math.max(1, Math.ceil(o.t * 30)), track = [];
      for (var k = 0; k <= steps; k++) track.push(o.at(o.t * k / steps));
      var skill = ids.filter(function (id) { return !o.line(id); });
      var off = skill.filter(function (id) { return o.offence(id); }), def = skill.filter(function (id) { return !o.offence(id); });
      var ran = function (id, color, width) {
        var points = track.map(function (spots) { return spots[id]; });
        path(points, CASING, width + (small ? 2 : 3.5));
        path(points, color, width);
      };
      def.forEach(function (id) { ran(id, RED_PATH, small ? 1.5 : 2.5); });
      off.forEach(function (id) { ran(id, id === o.target ? TARGET_PATH : BLUE_PATH, small ? 2.5 : id === o.target ? 5 : 4); });
      def.concat(off).forEach(function (id) { dot(X(start[id][0]), Y(start[id][1]), small ? 3 : 5, NAVY, o.offence(id) ? BLUE_PATH : RED_PATH, small ? 1.5 : 2); });
      // The two lines: small, without letters, so the eye stays on the receivers.
      ids.forEach(function (id) { if (o.line(id)) dot(X(now[id][0]), Y(now[id][1]), small ? 3.5 : 6.5, o.offence(id) ? BLUE : RED, NAVY, 1); });

      // The dots. A defender in tight coverage is moved just until the two touch, so nobody is hidden.
      var r = small ? 9 : Math.max(12, Math.min(16, S * 0.72));
      var dots = [{ id: 'QB', off: true, x: X(o.qb[0]), y: Y(o.qb[1]) }].concat(off.concat(def).map(function (id) { return { id: id, off: o.offence(id), x: X(now[id][0]), y: Y(now[id][1]) }; }));
      for (var round = 0; round < 30; round++) {
        var moved = false;
        for (var a = 0; a < dots.length; a++) for (var b = a + 1; b < dots.length; b++) {
          var A = dots[a], B = dots[b], dx = B.x - A.x, dy = B.y - A.y, q = Math.hypot(dx, dy);
          if (q < 0.1) { dx = 0; dy = -1; q = 1; }
          var need = 2 * r + 2 - q;
          if (need <= 0.01) continue;
          moved = true;
          var share = A.off === B.off ? 0.5 : 0;
          A.x -= dx / q * need * share; A.y -= dy / q * need * share;
          B.x += dx / q * need * (1 - share); B.y += dy / q * need * (1 - share);
        }
        if (!moved) break;
      }

      // The throw: dashed to where it comes down, solid as far as the ball has gone.
      var thrown = o.ball && o.t >= o.release - 0.001, down = thrown && o.t >= o.release + o.arrive, from, to, here;
      if (thrown) {
        from = o.ball(o.release); to = o.ball(o.release + o.arrive); here = down ? to : o.ball(o.t);
        path([from, to], CASING, small ? 4 : 6.5);
        path([from, to], CHALK, small ? 2 : 3, small ? [5, 5] : [9, 9]);
        path([from, here], CHALK, small ? 3 : 5);
        dot(X(to[0]), Y(to[1]), r * 0.5, NAVY, CHALK, small ? 2 : 3);
      }
      dots.sort(function (p, q) { return (p.off ? 1 : 0) - (q.off ? 1 : 0); });
      g.textAlign = 'center';
      dots.forEach(function (p) {
        var aimed = p.id === o.target, name = o.name(p.id);
        dot(p.x, p.y, r, p.off ? BLUE : RED, aimed ? CHALK : NAVY, aimed ? (small ? 2 : 3.5) : 1.5);
        g.fillStyle = '#fff'; g.font = '800 ' + Math.round(r * (name.length > 1 ? 0.92 : 1.15)) + 'px ' + FONT;
        g.fillText(name, p.x, p.y + 1);
      });
      if (thrown && !down) ball(X(here[0]), Y(here[1]), small ? 0.65 : 1, Math.atan2(Y(to[1]) - Y(from[1]), X(to[0]) - X(from[0])));
      // After the catch the ball stays with whoever has it.
      if (down) dots.forEach(function (p) { if (p.id === o.by) ball(p.x + r * 0.95, p.y - r * 0.95, small ? 0.5 : 0.7, -0.6); });
      return { scale: S, d: high - (H / 2 - top) / S, x: middle };
    }

    function hide() {
      if (canvas.hidden) return;
      canvas.hidden = true;
      mark.hidden = true;
      row.classList.remove('marked');
    }
    return { show: show, hide: hide };
  };
})();
