/* QB Sense VR: the look of the 2D diagrams. Load it on a drill page before the drill's own script.

   The drills draw their 2D field on <canvas id="c"> with a small vocabulary: a full-size green rectangle for the
   grass, lines, and players as filled circles with a centred label. This file restyles that canvas as it is drawn,
   so every 2D drill gets the same look without changing how any drill works or where anything is:
   - grass: mowing stripes, a fine texture and a soft vignette;
   - players: a shaded token with a rim and a drop shadow, in the drill's own colour (white receivers, gold
     quarterback, red defenders, dark red rushers, blue linemen);
   - a ring around a player (the open receiver at the end of a rep) glows;
   - route lines get round ends, and small white labels get a shadow so they read on the grass.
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
  // Routes are the dashed lines with a bend or a slope (a straight dashed line across the field is a marker).
  function arrowHead(ctx) {
    var p = ctx.__qbPts;
    if (!p || p.length < 2 || !ctx.getLineDash().length) return;
    var a = p[p.length - 2], b = p[p.length - 1], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 4 || (p.length === 2 && Math.abs(dy) < 2 && Math.abs(dx) > 150)) return;
    var ux = dx / len, uy = dy / len, s = 7 + ctx.lineWidth;
    ctx.save(); ctx.setLineDash([]); ctx.fillStyle = ctx.strokeStyle;
    native.beginPath.call(ctx);
    native.moveTo.call(ctx, b[0] + ux * 2, b[1] + uy * 2);
    native.lineTo.call(ctx, b[0] - ux * s - uy * s * 0.55, b[1] - uy * s + ux * s * 0.55);
    native.lineTo.call(ctx, b[0] - ux * s + uy * s * 0.55, b[1] - uy * s - ux * s * 0.55);
    ctx.closePath(); native.fill.call(ctx);
    ctx.restore();
  }
  P.fill = function () {
    var d = mine(this) && this.__qbDot, c = d && rgb(this.fillStyle);
    if (!d || !c || this.globalAlpha < 0.99) return native.fill.apply(this, arguments);
    var ctx = this, x = d.x, y = d.y, r = d.r, pale = light(c);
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
    ctx.strokeStyle = pale ? 'rgba(10,22,40,0.55)' : 'rgba(255,255,255,0.85)';
    native.beginPath.call(ctx); native.arc.call(ctx, x, y, r - ctx.lineWidth / 2, 0, Math.PI * 2); native.stroke.call(ctx);
    // A small shine at the top.
    ctx.fillStyle = 'rgba(255,255,255,' + (pale ? 0.5 : 0.28) + ')';
    native.beginPath.call(ctx); ctx.ellipse(x - r * 0.25, y - r * 0.5, r * 0.42, r * 0.2, -0.35, 0, Math.PI * 2); native.fill.call(ctx);
    ctx.restore();
    // Put the path back, in case the drill fills or strokes it again.
    native.beginPath.call(ctx); native.arc.call(ctx, x, y, r, 0, Math.PI * 2);
  };
  P.stroke = function () {
    var d = mine(this) && this.__qbDot;
    if (d) {
      // A ring around a player glows in its own colour.
      this.save(); this.shadowColor = this.strokeStyle; this.shadowBlur = 12;
      var out = native.stroke.apply(this, arguments);
      this.restore();
      return out;
    }
    if (!mine(this)) return native.stroke.apply(this, arguments);
    this.lineCap = 'round'; this.lineJoin = 'round';
    var res = native.stroke.apply(this, arguments);
    arrowHead(this);
    return res;
  };

  // ---------------------------------------------------------------- Labels
  P.fillText = function (text, x, y) {
    if (mine(this)) {
      var c = rgb(this.fillStyle), size = parseFloat((/(\d+(?:\.\d+)?)px/.exec(this.font) || [0, 12])[1]);
      // Light text on the grass (names, routes, the play call) gets a shadow so it reads on any stripe.
      if (c && light(c) && size <= 16) {
        this.save(); this.shadowColor = 'rgba(0,0,0,0.75)'; this.shadowBlur = 3; this.shadowOffsetY = 1;
        var out = native.fillText.apply(this, arguments);
        this.restore();
        return out;
      }
    }
    return native.fillText.apply(this, arguments);
  };
})();
