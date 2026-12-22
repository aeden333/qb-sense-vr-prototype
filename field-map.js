// The live field map for the 3D view on a phone held upright. Upright, the quarterback's view is only about
// 50 degrees wide, so most receivers are outside the picture and the top of it is sky. The map fills that
// part: every receiver and defender from above, where the 3D view has them at that moment. A tap on a
// receiver turns the view to him (read-throw.html keeps following him), a tap or a drag anywhere else looks
// at that spot. Before the snap it also shows the play's routes, in place of the play card.
// It never marks who is open or what the coverage is: the white ring only means "the receiver you tapped".
// Not on computers or tablets, and not sideways, where the whole field fits.
(function () {
  'use strict';
  var computer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var phone = !computer && (matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 560) &&
    Math.min(screen.width, screen.height) < 600;
  var THUMB = 34;           // how far from a receiver a tap still means him, in pixels
  var BACK = 7.5, NEAR = 23, FAR = 42; // yards shown behind the line, and past it (more once a route goes deep)

  // options: width of the field in yards; look(id) for a tapped receiver; aim(x, d) for a spot in yards from the ball.
  window.qbFieldMap = function (options) {
    if (!phone) return null;
    var upright = matchMedia('(orientation: portrait)');
    var css = document.createElement('style');
    css.textContent =
      '#fieldMapBox{position:fixed;z-index:3;left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));pointer-events:none}' +
      '#fieldMapBox[hidden]{display:none}' +
      '#fieldMap{height:31vh;height:31dvh;min-height:150px;max-height:270px;pointer-events:auto;' +
      'display:flex;flex-direction:column;overflow:hidden;box-sizing:border-box;border:1px solid rgba(255,255,255,.28);border-radius:14px;background:#0A1628;color:#fff;box-shadow:0 10px 26px rgba(0,0,0,.45);' +
      'touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}' +
      // Inside a drive the drill's Back button sits in the top left corner.
      '.hud #fieldMapBox{top:calc(max(8px,env(safe-area-inset-top)) + 46px)}.hud #fieldMap{height:29vh;height:29dvh}' +
      '#fieldMap .fm-head{flex:none;display:flex;align-items:center;justify-content:space-between;gap:10px;height:26px;padding:0 10px;font:700 13px/1 system-ui,-apple-system,Arial,sans-serif}' +
      '#fieldMap .fm-head b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '#fieldMap .fm-head span{flex:none;color:#FDE68A;font-weight:700;font-variant-numeric:tabular-nums}' +
      '#fieldMap canvas{flex:1 1 0;min-height:0;display:block;width:100%;border-radius:0;background:#14532d}' +
      '#fieldMapTip{margin-top:6px;padding:7px 11px;border-radius:10px;background:rgba(10,22,40,.88);color:#E2E8F0;' +
      'font:500 13px/1.35 system-ui,-apple-system,Arial,sans-serif}' +
      '#fieldMapTip[hidden]{display:none}' +
      // The map has the title, the clock and the play's routes; the look-around text is in the tip under it.
      '.mapped #playcard,.mapped #clock,.mapped #info:not(:has(#answer:not([hidden]))){display:none!important}' +
      '.mapped #info{top:calc(max(8px,env(safe-area-inset-top)) + 31dvh + 8px)!important;max-width:calc(100vw - 16px)!important}' +
      '.mapped #info > :not(#answer){display:none!important}' +
      // plan-gate.js's short messages (guest mode, free drills left) go above the buttons, clear of the map.
      '.mapped .qb-plan-banner{top:auto!important;bottom:calc(190px + env(safe-area-inset-bottom))!important;left:50%!important;transform:translateX(-50%)!important;width:max-content;max-width:calc(100vw - 32px)!important}';
    document.head.appendChild(css);

    var box = document.createElement('div'), card = document.createElement('div'), last = null;
    box.id = 'fieldMapBox';
    box.hidden = true;
    card.id = 'fieldMap';
    card.setAttribute('role', 'group');
    card.setAttribute('aria-label', 'Map of the field. Tap a receiver to look at him.');
    card.innerHTML = '<div class="fm-head"><b></b><span></span></div><canvas></canvas>';
    var tip = document.createElement('div');
    tip.id = 'fieldMapTip';
    tip.hidden = true;
    box.append(card, tip);
    document.body.append(box);
    var title = card.querySelector('b'), clock = card.querySelector('span'), canvas = card.querySelector('canvas'), g = canvas.getContext('2d');
    var half = options.width / 2, w = 0, h = 0, ratio = 1, deep = NEAR, spots = [], ballX = 0;
    function text(el, value) { if (el.textContent !== value) el.textContent = value; }

    function measure() {
      w = canvas.clientWidth; h = canvas.clientHeight; ratio = Math.min(3, window.devicePixelRatio || 1);
      if (!w || !h) return;
      var cw = Math.round(w * ratio), ch = Math.round(h * ratio);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    }
    // x: yards from the middle of the field, d: yards past the line. The sidelines are just inside the edges.
    function px(x) { return w / 2 + x / half * (w / 2 - 5); }
    function py(d) { return h - (d + BACK) / (deep + BACK) * h; }
    function line(d, colour, thick) {
      var y = py(d);
      if (y < 0 || y > h) return;
      g.strokeStyle = colour; g.lineWidth = thick;
      g.beginPath(); g.moveTo(px(-half), y); g.lineTo(px(half), y); g.stroke();
    }
    function dot(x, y, r, fill, edge, thick) {
      g.beginPath(); g.arc(x, y, r, 0, 7);
      g.fillStyle = fill; g.fill();
      if (edge) { g.strokeStyle = edge; g.lineWidth = thick || 1.5; g.stroke(); }
    }
    // Players past the top of the map stay on its edge.
    function place(p, r) { return [Math.max(r, Math.min(w - r, px(p.x + ballX))), Math.max(r + 1, Math.min(h - r - 1, py(p.d)))]; }

    // state: { title, clock, tip, ballX, toGo, goal, eye: {x, d}, yaw, wide, locked, others: [{x, d}], defence: [{x, d}],
    //          receivers: [{id, name, colour, x, d, route: [[x, d], ...] or null}], fresh }
    function draw(state) {
      last = state;
      if (box.hidden) { box.hidden = false; measure(); }
      if (state.fresh) deep = NEAR;
      text(title, state.title); text(clock, state.clock);
      if (tip.hidden !== !state.tip) tip.hidden = !state.tip;
      if (state.tip) text(tip, state.tip);
      if (canvas.clientHeight !== h || canvas.clientWidth !== w) measure();
      if (!w || !h) return;
      ballX = state.ballX;
      // The map opens up as a route goes deep, and does not close again during the play.
      state.receivers.forEach(function (r) {
        deep = Math.max(deep, Math.min(FAR, r.d + 3));
        if (r.route) r.route.forEach(function (p) { deep = Math.max(deep, Math.min(30, p[1] + 2.5)); });
      });
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.fillStyle = '#17663a'; g.fillRect(0, 0, w, h);
      if (state.goal < deep) { g.fillStyle = '#0f3d5c'; g.fillRect(0, 0, w, Math.max(0, py(state.goal))); }
      for (var d = -5; d <= deep; d += 5) line(d, 'rgba(255,255,255,.2)', 1);
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5;
      [-half, half].forEach(function (x) { g.beginPath(); g.moveTo(px(x), 0); g.lineTo(px(x), h); g.stroke(); });
      line(state.goal, '#fff', 2.5);
      if (state.toGo !== null) line(state.toGo, '#EAB308', 2);
      line(0, '#60A5FA', 2.5);
      // What the quarterback sees right now.
      var ex = px(state.eye.x + ballX), ey = py(state.eye.d);
      g.save();
      g.beginPath(); g.rect(0, 0, w, h); g.clip();
      g.fillStyle = 'rgba(255,255,255,.13)';
      g.beginPath(); g.moveTo(ex, ey);
      for (var i = 0; i <= 6; i++) {
        var a = state.yaw - state.wide / 2 + state.wide * i / 6;
        g.lineTo(px(state.eye.x + ballX - Math.sin(a) * 90), py(state.eye.d + Math.cos(a) * 90));
      }
      g.closePath(); g.fill();
      g.restore();
      state.receivers.forEach(function (r) {
        if (!r.route || r.route.length < 2) return;
        var pts = r.route.map(function (p) { return [px(p[0] + ballX), Math.max(6, py(p[1]))]; }), e = pts[pts.length - 1], b = pts[pts.length - 2];
        g.strokeStyle = r.colour; g.lineWidth = 2.5; g.lineJoin = 'round';
        g.beginPath(); pts.forEach(function (p, n) { if (n) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke();
        var t = Math.atan2(e[1] - b[1], e[0] - b[0]);
        g.fillStyle = r.colour;
        g.beginPath(); g.moveTo(e[0] + Math.cos(t) * 5, e[1] + Math.sin(t) * 5);
        g.lineTo(e[0] + Math.cos(t + 2.4) * 6, e[1] + Math.sin(t + 2.4) * 6); g.lineTo(e[0] + Math.cos(t - 2.4) * 6, e[1] + Math.sin(t - 2.4) * 6); g.fill();
      });
      state.others.forEach(function (p) { var at = place(p, 4); dot(at[0], at[1], 4, '#93C5FD'); });
      dot(ex, ey, 5, '#F59E0B', '#0A1628', 1);
      state.defence.forEach(function (p) { var at = place(p, 6); dot(at[0], at[1], 6, '#DC2626', '#fff', 1.5); });
      spots = state.receivers.map(function (r) { var at = place(r, 10); return { id: r.id, x: at[0], y: at[1], r: r }; });
      g.textAlign = 'center'; g.textBaseline = 'middle';
      spots.slice().sort(function (a, b) { return (a.id === state.locked) - (b.id === state.locked); }).forEach(function (s) {
        var on = s.id === state.locked;
        if (on) dot(s.x, s.y, 15, 'rgba(255,255,255,.3)', '#fff', 3);
        dot(s.x, s.y, 10, s.r.colour, '#fff', 1.5);
        g.fillStyle = '#0A1628';
        g.font = '800 ' + (s.r.name.length > 1 ? 9.5 : 11.5) + 'px system-ui,-apple-system,Arial,sans-serif';
        g.fillText(s.r.name, s.x, s.y + 0.5);
      });
    }

    // The nearest receiver under a thumb, or null.
    function hit(x, y) {
      var best = null, near = THUMB;
      spots.forEach(function (s) { var gap = Math.hypot(s.x - x, s.y - y); if (gap < near) { near = gap; best = s.id; } });
      return best;
    }
    var finger = null, from = null, dragging = false;
    function spotAt(event) { var on = canvas.getBoundingClientRect(); return [event.clientX - on.left, event.clientY - on.top]; }
    function aimAt(at) { options.aim((at[0] - w / 2) / (w / 2 - 5) * half - ballX, (h - at[1]) / h * (deep + BACK) - BACK); }
    card.addEventListener('pointerdown', function (event) {
      if (finger !== null) return;
      event.preventDefault();
      finger = event.pointerId; from = spotAt(event); dragging = false;
      try { card.setPointerCapture(finger); } catch (error) { /* the finger is already gone */ }
      var id = hit(from[0], from[1]);
      if (id !== null) options.look(id); else aimAt(from);
    });
    card.addEventListener('pointermove', function (event) {
      if (event.pointerId !== finger) return;
      var at = spotAt(event);
      if (!dragging && Math.hypot(at[0] - from[0], at[1] - from[1]) < 12) return;
      dragging = true;
      aimAt(at);
    });
    ['pointerup', 'pointercancel'].forEach(function (name) { card.addEventListener(name, function (event) { if (event.pointerId === finger) finger = null; }); });
    card.addEventListener('contextmenu', function (event) { event.preventDefault(); });
    // Another size (the drive goes full screen, the browser's bars fold away): the same picture again.
    if (window.ResizeObserver) new ResizeObserver(function () { if (!box.hidden && last) draw(last); }).observe(canvas);

    return {
      // Is the phone upright right now?
      fits: function () { return upright.matches; },
      draw: draw,
      hide: function () { if (box.hidden) return; box.hidden = true; finger = null; last = null; spots = []; }
    };
  };
})();
