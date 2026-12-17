/* QB Sense VR: the look of the 2D diagrams. Load it on a drill page before the drill's own script.

   The drills draw their 2D field on <canvas id="c"> with a small vocabulary: a full-size green rectangle for the
   grass, lines, and players as filled circles with a centred label. This file restyles that canvas as it is drawn,
   so every 2D drill gets the same look without changing how any drill works or where anything is:
   - grass: mowing stripes, a fine texture and a soft vignette;
   - players: a shaded token with a rim and a drop shadow (gold quarterback, red defenders, dark red rushers,
     blue linemen);
   - receivers as in the reels: each in his own colour (sky blue, yellow, orange, pink, lime, in read order), his
     route a solid line in that colour with a dark edge and an arrowhead, his route name in a pill of that colour,
     and a gold halo on the one being read;
   - a ring around a player (the open receiver at the end of a rep) glows, and small light labels get a shadow.
   Only <canvas id="c"> is touched. Other canvases on the page, and the 3D views, are not. */
(function () {
  'use strict';
  var P = CanvasRenderingContext2D.prototype;
  if (P.__qbSkin) return;
  P.__qbSkin = true;
  var native = { beginPath: P.beginPath, arc: P.arc, moveTo: P.moveTo, lineTo: P.lineTo, fill: P.fill, stroke: P.stroke, fillRect: P.fillRect, fillText: P.fillText, setLineDash: P.setLineDash };
  function mine(ctx) { return ctx.canvas && ctx.canvas.id === 'c'; }

  // ---------------------------------------------------------------- Colours
  function rgb(c) {
    if (typeof c !== 'string') return null;
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim());
    if (m) { var h = m[1]; if (h.length === 3) h = h.replace(/./g, '$&$&'); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
    m = /^rgba?\(([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(c);
    return m ? [+m[1], +m[2], +m[3]] : c.trim().toLowerCase() === 'white' ? [255, 255, 255] : null;
  }
  function mix(c, t, k) { return 'rgb(' + c.map(function (v, i) { return Math.round(v + (t[i] - v) * k); }).join(',') + ')'; }
  function light(c) { return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000 > 170; }

  // ---------------------------------------------------------------- Grass
  var grain = null;
  function texture() {
    if (grain) return grain;
    var t = document.createElement('canvas'); t.width = t.height = 96;
    var x = t.getContext('2d');
    for (var i = 0; i < 900; i++) {
      x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,' + (0.015 + Math.random() * 0.03) + ')' : 'rgba(0,0,0,' + (0.02 + Math.random() * 0.04) + ')';
      native.fillRect.call(x, Math.random() * 96, Math.random() * 96, 1, 1 + Math.random() * 2);
    }
    return (grain = t);
  }
  function grass(ctx, x, y, w, h, base) {
    native.fillRect.call(ctx, x, y, w, h);
    ctx.save();
    native.beginPath.call(ctx); ctx.rect(x, y, w, h); ctx.clip();
    // Mowing stripes, 40 pixels each, alternately lighter.
    var band = 40;
    for (var s = Math.floor(y / band) * band, k = Math.floor(y / band); s < y + h; s += band, k++) {
      if (k % 2) continue;
      ctx.fillStyle = mix(base, [255, 255, 255], 0.05);
      native.fillRect.call(ctx, x, s, w, band);
    }
    ctx.fillStyle = ctx.createPattern(texture(), 'repeat');
    native.fillRect.call(ctx, x, y, w, h);
    // A soft vignette toward the edges.
    var cx = x + w / 2, cy = y + h / 2, v = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.25, cx, cy, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = v; native.fillRect.call(ctx, x, y, w, h);
    ctx.restore();
  }
  P.fillRect = function (x, y, w, h) {
    if (mine(this)) {
      var c = rgb(this.fillStyle);
      // The grass: a large rectangle in a mid green.
      if (c && w * h > 40000 && c[1] > c[0] + 30 && c[1] > c[2] + 20 && c[1] > 70) { grass(this, x, y, w, h, c); return; }
    }
    return native.fillRect.call(this, x, y, w, h);
  };

  // ---------------------------------------------------------------- Players
  // A path that is a single full circle is a player (or a ring): remember it until it is filled or stroked.
  P.beginPath = function () { if (mine(this)) { this.__qbDot = null; this.__qbPts = null; } return native.beginPath.call(this); };
  P.arc = function (x, y, r, a, b, ccw) {
    if (mine(this)) this.__qbDot = this.__qbDot === null && Math.abs(b - a) >= 6.2 && r >= 6 && r <= 24 ? { x: x, y: y, r: r } : false;
    return native.arc.apply(this, arguments);
  };
  // The points of a drawn line, for the arrowhead at the end of a route.
  P.moveTo = function (x, y) { if (mine(this)) { this.__qbDot = false; this.__qbPts = [[x, y]]; } return native.moveTo.apply(this, arguments); };
  P.lineTo = function (x, y) { if (mine(this)) { this.__qbDot = false; (this.__qbPts = this.__qbPts || []).push([x, y]); } return native.lineTo.apply(this, arguments); };
  // ---------------------------------------------------------------- Receivers and routes, as in the reels
  // Each receiver has his own colour, in read order: sky blue, yellow, orange, pink, lime (the reels' X, Slot,
  // Z, TE and RB). His route is a solid line in that colour with a dark edge and an arrowhead, and his route
  // name sits in a pill of the same colour. The drills draw the routes, then the receivers, both in the same
  // order, so the n-th route and the n-th receiver of a frame are the same man. A frame starts with the grass.
  var PAL = ['#38BDF8', '#FACC15', '#FB923C', '#F472B6', '#A3E635'], NAVY = '#0A1628';
  function frameStart(ctx) { ctx.__qbRoute = 0; ctx.__qbRecv = 0; ctx.__qbPend = null; ctx.__qbLast = null; }
  function amber(c) { return c[0] > 200 && c[1] > 120 && c[1] < 190 && c[2] < 70; }
  function token(ctx, x, y, r, c) {
    var pale = light(c);
    ctx.save();
    // Shadow on the grass.
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = r * 0.55; ctx.shadowOffsetY = r * 0.18;
    var body = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    body.addColorStop(0, mix(c, [255, 255, 255], pale ? 0.6 : 0.35));
    body.addColorStop(0.55, mix(c, [255, 255, 255], pale ? 0 : 0.05));
    body.addColorStop(1, mix(c, [0, 0, 0], pale ? 0.18 : 0.3));
    ctx.fillStyle = body;
    native.beginPath.call(ctx); native.arc.call(ctx, x, y, r, 0, Math.PI * 2); native.fill.call(ctx);
    ctx.shadowColor = 'transparent';
    // Rim: dark on a pale token, white on a dark one.
    ctx.lineWidth = Math.max(1.5, r * 0.13);
    ctx.strokeStyle = pale ? 'rgba(10,22,40,0.6)' : 'rgba(255,255,255,0.85)';
    native.beginPath.call(ctx); native.arc.call(ctx, x, y, r - ctx.lineWidth / 2, 0, Math.PI * 2); native.stroke.call(ctx);
    // A small shine at the top.
    ctx.fillStyle = 'rgba(255,255,255,' + (pale ? 0.5 : 0.28) + ')';
    native.beginPath.call(ctx); ctx.ellipse(x - r * 0.25, y - r * 0.5, r * 0.42, r * 0.2, -0.35, 0, Math.PI * 2); native.fill.call(ctx);
    ctx.restore();
  }
  // A white or gold player token of receiver size waits for its label: "QB" stays gold, a receiver gets his colour.
  function flush(ctx) {
    var p = ctx.__qbPend;
    if (!p) return;
    ctx.__qbPend = null;
    token(ctx, p.x, p.y, p.r, p.c);
  }
  function receiverToken(ctx, p, col) {
    // The receiver being read right now (the drill colours him gold) gets a gold halo around his own colour.
    if (amber(p.c)) {
      ctx.save(); ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 4; ctx.shadowColor = 'rgba(245,158,11,.9)'; ctx.shadowBlur = 14;
      native.beginPath.call(ctx); native.arc.call(ctx, p.x, p.y, p.r + 4, 0, Math.PI * 2); native.stroke.call(ctx); ctx.restore();
    }
    token(ctx, p.x, p.y, p.r, rgb(col));
  }
  function pill(ctx, text, x, y, col) {
    ctx.save();
    ctx.font = 'bold 11px sans-serif';
    var w = ctx.measureText(text).width + 12, h = 16, top = y - 12;
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1;
    ctx.fillStyle = col;
    native.beginPath.call(ctx);
    if (ctx.roundRect) ctx.roundRect(x - w / 2, top, w, h, h / 2); else ctx.rect(x - w / 2, top, w, h);
    native.fill.call(ctx);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = NAVY; ctx.textAlign = 'center';
    native.fillText.call(ctx, text, x, top + 12);
    ctx.restore();
  }
  function arrowHead(ctx, col, alpha) {
    var p = ctx.__qbPts;
    if (!p || p.length < 2) return;
    var b = p[p.length - 1], a = p[p.length - 2];
    for (var i = p.length - 2; i >= 0 && Math.hypot(b[0] - p[i][0], b[1] - p[i][1]) < 8; i--) a = p[i];
    var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 3) return;
    var ux = dx / len, uy = dy / len, s = 10;
    ctx.save(); ctx.setLineDash([]); ctx.globalAlpha = alpha;
    native.beginPath.call(ctx);
    native.moveTo.call(ctx, b[0] + ux * 4, b[1] + uy * 4);
    native.lineTo.call(ctx, b[0] - ux * s - uy * s * 0.6, b[1] - uy * s + ux * s * 0.6);
    native.lineTo.call(ctx, b[0] - ux * s + uy * s * 0.6, b[1] - uy * s - ux * s * 0.6);
    ctx.closePath();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,8,15,.7)'; native.stroke.call(ctx);
    ctx.fillStyle = col; native.fill.call(ctx);
    ctx.restore();
  }

  P.fill = function () {
    var d = mine(this) && this.__qbDot, c = d && rgb(this.fillStyle);
    if (!d || !c || this.globalAlpha < 0.99) { if (mine(this)) flush(this); return native.fill.apply(this, arguments); }
    flush(this);
    if (d.r >= 13 && d.r <= 16.5 && ((c[0] > 240 && c[1] > 240 && c[2] > 240) || amber(c))) { this.__qbPend = { x: d.x, y: d.y, r: d.r, c: c }; return; }
    token(this, d.x, d.y, d.r, c);
    // Put the path back, in case the drill fills or strokes it again.
    native.beginPath.call(this); native.arc.call(this, d.x, d.y, d.r, 0, Math.PI * 2);
  };
  P.stroke = function () {
    if (!mine(this)) return native.stroke.apply(this, arguments);
    flush(this);
    var d = this.__qbDot;
    if (d) {
      // A ring around a player glows in its own colour.
      this.save(); this.shadowColor = this.strokeStyle; this.shadowBlur = 12;
      var out = native.stroke.apply(this, arguments);
      this.restore();
      return out;
    }
    var c = rgb(this.strokeStyle), dashed = this.getLineDash().length > 0, p = this.__qbPts || [];
    var marker = p.length === 2 && Math.abs(p[1][1] - p[0][1]) < 2 && Math.abs(p[1][0] - p[0][0]) > 150;
    if (dashed && c && c[0] > 240 && c[1] > 240 && c[2] > 240 && !marker) {
      // A route: in its receiver's colour, solid, with a dark edge. Faint routes (during the read) stay fainter.
      var m = /rgba\([^)]*,\s*([\d.]+)\s*\)/.exec(String(this.strokeStyle)), a0 = m ? +m[1] : 1, alpha = Math.min(0.95, a0 * (a0 < 0.3 ? 2.6 : 1.9));
      var col = PAL[(this.__qbRoute || 0) % PAL.length], lw = this.lineWidth;
      this.__qbRoute = (this.__qbRoute || 0) + 1;
      this.save();
      this.setLineDash([]); this.lineCap = 'round'; this.lineJoin = 'round'; this.globalAlpha = alpha;
      this.strokeStyle = 'rgba(5,8,15,.6)'; this.lineWidth = lw + 4; native.stroke.call(this);
      this.strokeStyle = col; this.lineWidth = lw + 1.5; native.stroke.call(this);
      this.restore();
      arrowHead(this, col, alpha);
      return;
    }
    this.lineCap = 'round'; this.lineJoin = 'round';
    return native.stroke.apply(this, arguments);
  };
  var baseBegin = P.beginPath;
  P.beginPath = function () { if (mine(this)) flush(this); return baseBegin.apply(this, arguments); };
  var skinRect = P.fillRect;
  P.fillRect = function (x, y, w, h) {
    if (mine(this)) {
      flush(this);
      var c = rgb(this.fillStyle);
      if (c && w * h > 40000 && c[1] > c[0] + 30 && c[1] > c[2] + 20 && c[1] > 70) frameStart(this);
    }
    return skinRect.apply(this, arguments);
  };

  // ---------------------------------------------------------------- Labels
  P.fillText = function (text, x, y) {
    if (!mine(this)) return native.fillText.apply(this, arguments);
    var p = this.__qbPend, out;
    if (p && Math.abs(x - p.x) < 2 && Math.abs(y - p.y - 4.5) < 5) {
      this.__qbPend = null;
      if (String(text) === 'QB') token(this, p.x, p.y, p.r, p.c);
      else {
        var col = PAL[(this.__qbRecv || 0) % PAL.length];
        this.__qbRecv = (this.__qbRecv || 0) + 1;
        receiverToken(this, p, col);
        this.__qbLast = { x: p.x, y: p.y, col: col };
      }
      this.save(); this.fillStyle = NAVY; out = native.fillText.apply(this, arguments); this.restore();
      return out;
    }
    flush(this);
    var L = this.__qbLast;
    // The route name under a receiver: a pill in his colour.
    if (L && Math.abs(x - L.x) < 2 && y - L.y > 18 && y - L.y < 38 && String(text).length) { this.__qbLast = null; pill(this, String(text), x, y, L.col); return; }
    var c = rgb(this.fillStyle), size = parseFloat((/(\d+(?:\.\d+)?)px/.exec(this.font) || [0, 12])[1]);
    // Light text on the grass (names, routes, the play call) gets a shadow so it reads on any stripe.
    if (c && light(c) && size <= 16) {
      this.save(); this.shadowColor = 'rgba(0,0,0,0.75)'; this.shadowBlur = 3; this.shadowOffsetY = 1;
      out = native.fillText.apply(this, arguments);
      this.restore();
      return out;
    }
    return native.fillText.apply(this, arguments);
  };
})();
