// Call the play: before a snap, three boxes with a different concept on each. The player picks one and that
// play is run; the defense is still the drill's own call, drawn before the boxes show, so a pick cannot give
// it away (the boxes cover the field while they are up). Tap a box, or press 1, 2 or 3.
//   QBPick.choose({ options: [names], labels: {name: 'shown text'}, sub: 'situation line' }, onPick)
// Used by Read & Throw (read-throw.html), the drives (Two-Minute, Game Situations: hooked below) and
// Red-Zone and Progression Reads (hooked below), in 2D and 3D and in every style.
(function () {
  'use strict';
  if (window.QBPick) return;

  var open = null; // { cover, keys }

  function css() {
    if (document.getElementById('qbPickStyle')) return;
    var style = document.createElement('style');
    style.id = 'qbPickStyle';
    // Below plan-gate.js's covers (.qb-lock, z-index 2147483000), so a lock or trial card stays on top.
    style.textContent = '.qb-pick{position:fixed;inset:0;z-index:2147482900;display:grid;place-items:center;padding:16px;background:#0A1628;font-family:system-ui,Arial,sans-serif;color:#fff}'
      + '.qb-pick-in{width:min(760px,100%);text-align:center}'
      + '.qb-pick h2{margin:0 0 4px;font-size:24px;color:#FACC15;text-transform:none;letter-spacing:0}'
      + '.qb-pick p.qb-pick-sub{margin:0 0 18px;color:#CBD5E1;font-size:15px}'
      + '.qb-pick-row{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}'
      + '.qb-pick button{position:relative;min-height:120px;padding:18px 12px 14px;border:2px solid #334155;border-radius:14px;background:#13233d;color:#fff;font:800 19px/1.25 system-ui,Arial,sans-serif;cursor:pointer;text-transform:none;letter-spacing:0}'
      + '.qb-pick button:hover,.qb-pick button:focus-visible{border-color:#FACC15;background:#1b3155;outline:none}'
      + '.qb-pick button b{position:absolute;top:8px;left:10px;font-size:13px;color:#FACC15}'
      + '.qb-pick button svg{display:block;width:100%;height:auto;margin:6px 0 8px;border-radius:8px}'
      + '.qb-pick button span{display:block}'
      + '.qb-pick p.qb-pick-last{margin:0 auto 16px;max-width:620px;padding:10px 14px;border-radius:10px;background:#13233d;color:#E2E8F0;font-size:15px;line-height:1.4}'
      + '.qb-pick p.qb-pick-note{margin:14px 0 0;color:#94A3B8;font-size:13px}'
      + '@media (max-width:560px){.qb-pick{overflow-y:auto;place-items:start center}.qb-pick-row{grid-template-columns:1fr;gap:8px}.qb-pick button{min-height:64px;padding:8px 10px 8px;font-size:17px;display:grid;grid-template-columns:150px 1fr;align-items:center;gap:10px;text-align:left}.qb-pick button svg{margin:0}.qb-pick h2{font-size:21px}.qb-pick p.qb-pick-sub{margin-bottom:12px}}';
    document.head.appendChild(style);
  }

  // The concept as a coach's play card: each receiver's route from where he lines up, with an arrow, in the
  // site's receiver colours (as canvas-skin.js). "lines" are routes, each a list of [x, y] points from the
  // receiver's spot, x across the field and y back from the line of scrimmage (negative = downfield), in any
  // one unit. The card is scaled to the width of the formation; deep routes run off the top, as on a card.
  var COLOURS = ['#38bdf8', '#facc15', '#fb923c', '#f472b6', '#a3e635', '#c4b5fd'];
  var drawn = 0;
  function diagram(lines, ball) {
    var W = 200, H = 112, xs = [], ys = [];
    lines.forEach(function (l) { l.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); });
    var lo = Math.min.apply(null, xs), hi = Math.max.apply(null, xs), mid = (lo + hi) / 2;
    var span = Math.max(hi - lo, 1), s = (W - 24) / span;
    // Depth has its own scale, as on a coach's card: short routes get room to show their shape, and routes
    // deeper than about a third of the formation's width run off the top edge (they still show their way).
    var deep = Math.min(Math.max(0, -Math.min.apply(null, ys)), span * 0.35), back = Math.max(0, Math.max.apply(null, ys));
    var t = Math.max(s * 0.8, Math.min(s * 3, (H - 22) / Math.max(deep + back, 1)));
    var LOS = H - 8 - back * t;
    var X = function (x) { return (W / 2 + (x - mid) * s).toFixed(1); };
    var Y = function (y) { return Math.max(6, Math.min(H - 6, LOS + y * t)).toFixed(1); };
    var id = 'qbpk' + (++drawn), svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><defs>';
    COLOURS.forEach(function (c, i) { svg += '<marker id="' + id + 'm' + i + '" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="' + c + '"/></marker>'; });
    svg += '</defs><rect width="' + W + '" height="' + H + '" fill="#14532d"/>';
    svg += '<line x1="0" x2="' + W + '" y1="' + LOS + '" y2="' + LOS + '" stroke="#60a5fa" stroke-width="2"/>';
    svg += '<circle cx="' + X(typeof ball === 'number' && ball >= lo && ball <= hi ? ball : mid) + '" cy="' + Math.min(H - 5, LOS + 11).toFixed(1) + '" r="4.5" fill="#f59e0b"/>';
    lines.forEach(function (l, i) {
      var c = i % COLOURS.length;
      if (l.length > 1) svg += '<polyline points="' + l.map(function (p) { return X(p[0]) + ',' + Y(p[1]); }).join(' ') + '" fill="none" stroke="' + COLOURS[c] + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" marker-end="url(#' + id + 'm' + c + ')"/>';
      svg += '<circle cx="' + X(l[0][0]) + '" cy="' + Y(l[0][1]) + '" r="4.5" fill="#fff" stroke="' + COLOURS[c] + '" stroke-width="2"/>';
    });
    return svg + '</svg>';
  }
  // A 2D drill play ({ r: [{ x, y, p: [[dx, dy], ...] }] }, as route-layout.js and flag-football.js play2d make)
  // as card lines: y there is pixels back from the line, so it maps straight across.
  function linesOf2d(play) {
    return ((play && play.r) || []).filter(function (r) { return r.c !== 'BLOCK' && r.assignment !== 'block'; }).map(function (r) {
      var x = Number(r.x) || 0, y = Number(r.y) || 0;
      return [[x, y]].concat((r.p || []).map(function (q) { return [x + Number(q[0]), y + Number(q[1])]; }));
    });
  }
  // A 5v5 or 7v7 concept from flag-football.js, the way the drills build it.
  function linesOfFlag(name, coverage, ball) {
    try {
      var F = window.QBFlag, built = F.build(name, coverage || Object.keys(F.COVERAGES)[0], { ball: ball || 20 });
      return { built: built, lines: linesOf2d(F.play2d(built, { x0: 0, sx: 10, py: 10 })) };
    } catch (error) { return null; }
  }

  function close() {
    if (!open) return;
    window.removeEventListener('keydown', open.keys, true);
    document.removeEventListener('fullscreenchange', open.place);
    document.removeEventListener('webkitfullscreenchange', open.place);
    open.cover.remove();
    open = null;
  }

  function choose(o, onPick) {
    close();
    css();
    var options = (o.options || []).slice(0, 3);
    var cover = document.createElement('div');
    cover.className = 'qb-pick';
    cover.setAttribute('role', 'dialog');
    cover.setAttribute('aria-modal', 'true');
    cover.setAttribute('aria-label', 'Call the play');
    var inner = document.createElement('div');
    inner.className = 'qb-pick-in';
    var title = document.createElement('h2');
    title.textContent = 'Call the play';
    var sub = document.createElement('p');
    sub.className = 'qb-pick-sub';
    sub.textContent = o.sub || 'Pick the concept you want to run. The defense is a surprise.';
    var row = document.createElement('div');
    row.className = 'qb-pick-row';
    var pick = function (name) {
      close();
      try { if (typeof window.gtag === 'function') window.gtag('event', 'play_call', { concept: name }); } catch (error) {}
      onPick(name);
    };
    options.forEach(function (name, i) {
      var b = document.createElement('button');
      b.type = 'button';
      var n = document.createElement('b');
      n.textContent = String(i + 1);
      b.append(n);
      var lines = o.draw && o.draw[name];
      if (lines && lines.length) b.insertAdjacentHTML('beforeend', diagram(lines, o.ball));
      var text = document.createElement('span');
      text.textContent = (o.labels && o.labels[name]) || name;
      b.append(text);
      b.addEventListener('click', function () { pick(name); });
      row.append(b);
    });
    var note = document.createElement('p');
    note.className = 'qb-pick-note';
    note.textContent = 'Tap a play, or press 1, 2 or 3.';
    if (o.last) {
      var last = document.createElement('p');
      last.className = 'qb-pick-last';
      last.textContent = o.last;
      inner.append(last);
    }
    inner.append(title, sub, row, note);
    cover.append(inner);
    // In full screen only the full-screen element is shown, so the boxes go inside it, and move with it when
    // the drill goes in or out of full screen while they are up (a 3D drive goes full screen as it starts).
    var place = function () {
      var fs = document.fullscreenElement || document.webkitFullscreenElement;
      var target = fs && fs.tagName !== 'IFRAME' ? fs : document.body;
      if (cover.parentNode !== target) {
        target.append(cover);
        try { cover.focus({ preventScroll: true }); } catch (error) {}
      }
    };
    place();
    document.addEventListener('fullscreenchange', place);
    document.addEventListener('webkitfullscreenchange', place);
    // While the boxes are up the drill takes no keys (Space would snap the play underneath).
    var keys = function (event) {
      if (document.querySelector('.qb-lock')) return; // a plan-gate card is on top and has the keys
      var k = event.key;
      if (k === '1' || k === '2' || k === '3') {
        var name = options[Number(k) - 1];
        if (name) { event.preventDefault(); event.stopImmediatePropagation(); pick(name); return; }
      }
      // Tab and Enter work the boxes. Space does nothing: players press it to snap, and it must not call a play.
      if (k === 'Tab' || k === 'Enter') { event.stopImmediatePropagation(); return; }
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener('keydown', keys, true);
    open = { cover: cover, keys: keys, place: place };
    // Take the focus back from a 3D frame, so its keys cannot snap the play underneath.
    // The focus goes on the cover, not a box, so no key can press a box by accident.
    cover.tabIndex = -1;
    cover.style.outline = 'none';
    try { cover.focus({ preventScroll: true }); } catch (error) { cover.focus(); }
  }

  // Up to three different names from draw(), which may repeat; the pool fills any gap.
  function three(draw, pool, keep) {
    var out = keep ? [keep] : [];
    for (var i = 0; i < 40 && out.length < 3; i++) {
      var name = draw();
      if (name && out.indexOf(name) < 0) out.push(name);
    }
    var rest = (pool || []).filter(function (n) { return out.indexOf(n) < 0; });
    while (out.length < 3 && rest.length) out.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
    // Shuffle, so the drill's own call is not always the first box.
    for (var j = out.length - 1; j > 0; j--) { var r = Math.floor(Math.random() * (j + 1)), t = out[j]; out[j] = out[r]; out[r] = t; }
    return out;
  }

  window.QBPick = { choose: choose, close: close, three: three, linesOf2d: linesOf2d, linesOfFlag: linesOfFlag, isOpen: function () { return Boolean(open); } };

  // ---------------------------------------------------------------- Hooks for the drill pages
  // Loaded last on a drill page, after every script that replaces nextPlay or startRep.
  var page = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  if (window.self !== window.top) return;

  // Two-Minute Drill and Game Situations: nextPlay() sets up each snap, then the drive waits for Snap. The
  // boxes come up after it, and the chosen concept is set up again with the same defense: while "forced" is
  // set, the situational pick (play-calls.js, or flag-football.js in 5v5 and 7v7) returns the call it made
  // before with the chosen concept.
  if ((page === 'twominute-sim' || page === 'game-scenarios') && typeof window.nextPlay === 'function') {
    var forced = null;
    var wrapPick = function (owner) {
      if (!owner || typeof owner.pick !== 'function' || owner.pick.qbPick) return;
      var base = owner.pick;
      owner.pick = function () {
        if (forced) return Object.assign({}, forced.call, { concept: forced.concept });
        return base.apply(this, arguments);
      };
      owner.pick.qbPick = base;
    };
    wrapPick(window.QBCalls);
    wrapPick(window.QBFlag);
    var flagOn = function () { return Boolean(window.QBFlag && window.QBFlag.on); };
    // The user's own plays: no boxes, their playbook is the call (as is a play picked by hand).
    var ownPlay = function () {
      if (flagOn()) return window.QBFlag.isMine(window.st.call && window.st.call.concept);
      return Boolean(window.st.play && window.st.play.own);
    };
    var situation = function () {
      var G = window.G;
      if (!G) return '';
      var down = ['', '1st', '2nd', '3rd', '4th'][G.down] || '';
      if (G.tryPts) return 'Extra point try';
      var spot = G.ball > 50 ? 'own ' + (100 - G.ball) : G.ball === 50 ? 'midfield' : 'opp ' + G.ball;
      return down + ' & ' + (G.toGo >= G.ball ? 'Goal' : G.toGo) + ' at the ' + spot + '. The defense is a surprise.';
    };
    var options = function (call) {
      var base = window.QBCalls && window.QBCalls.pick.qbPick, flagBase = window.QBFlag && window.QBFlag.pick.qbPick, sit = window.st.lastSit;
      var draw = flagOn()
        ? function () { return flagBase.call(window.QBFlag, sit).concept; }
        : function () { return base(sit, window.CONCEPTS ? window.CONCEPTS.map(function (c) { return c.name; }) : null, window.ALLCOV).concept; };
      var pool = flagOn() ? Object.keys(window.QBFlag.CONCEPTS) : (window.CONCEPTS || []).map(function (c) { return c.name; });
      return three(draw, pool, call.concept);
    };
    // Each box's play is built once, drawn on the box, and is the play that runs if it is tapped (buildPlay
    // and QBFlag.build hand it back while "forced" is set), so the card and the snap always match.
    var scale = function () { return Number(window.ROUTE_SIDE_SCALE) || 1; };
    var sides = function (play) {
      var k = scale();
      return linesOf2d(play).map(function (l) { var x = l[0][0]; return l.map(function (p) { return [x + (p[0] - x) * k, p[1]]; }); });
    };
    var cards = function (names, call) {
      var out = { draw: {}, built: {} }, st = window.st, G = window.G || {};
      names.forEach(function (name) {
        try {
          if (flagOn()) {
            if (name === call.concept && st.built) { out.draw[name] = linesOf2d(window.QBFlag.play2d(st.built, { x0: 0, sx: 10, py: 10 })); return; }
            var made = linesOfFlag(name, call.coverage, G.ball);
            if (made) { out.draw[name] = made.lines; out.built[name] = made.built; }
            return;
          }
          if (name === call.concept && st.play && st.play.r && st.play.r.length) { out.draw[name] = sides(st.play); return; }
          var concept = (window.CONCEPTS || []).filter(function (c) { return c.name === name; })[0];
          if (!concept || typeof window.buildPlay !== 'function' || typeof window.formationFor !== 'function') return;
          var play = window.buildPlay(concept, window.formationFor(name));
          out.draw[name] = sides(play);
          out.built[name] = play;
        } catch (error) {}
      });
      return out;
    };
    if (typeof window.buildPlay === 'function') {
      var baseBuild = window.buildPlay;
      window.buildPlay = function (concept) {
        if (forced && forced.built && concept && concept.name === forced.concept) return forced.built;
        return baseBuild.apply(this, arguments);
      };
    }
    if (window.QBFlag && typeof window.QBFlag.build === 'function') {
      var flagBuild = window.QBFlag.build;
      window.QBFlag.build = function (name) {
        if (forced && forced.built && name === forced.concept) return forced.built;
        return flagBuild.apply(this, arguments);
      };
    }
    // Remember the situation the pick was made for, so the other two boxes fit it too.
    ['QBCalls', 'QBFlag'].forEach(function (k) {
      var owner = window[k];
      if (!owner || !owner.pick || !owner.pick.qbPick) return;
      var picker = owner.pick;
      owner.pick = function (sit) { if (!forced && window.st) window.st.lastSit = sit; return picker.apply(this, arguments); };
      owner.pick.qbPick = picker.qbPick;
    });
    // In 3D the last play's result card stays up in the 3D view until the player clicks Next play there; the
    // view then tells this page ("nextplay", also once the first play of a drive is loaded), and only then do
    // the boxes come up. In 2D the next play comes straight away, so the boxes do too, with the result on them.
    var waiting = null;
    window.addEventListener('message', function (e) {
      var d = e.data;
      if (e.origin !== location.origin || !d || d.source !== 'qb3d' || d.type !== 'nextplay' || !waiting) return;
      var openNow = waiting;
      waiting = null;
      setTimeout(openNow, 0);
    });
    var baseNext = window.nextPlay;
    window.nextPlay = function () {
      var out = baseNext.apply(this, arguments);
      if (forced) return out;
      var openBoxes = function () {
        var st = window.st, game = document.getElementById('game');
        if (window.phase !== 'pre' || !st || !st.call || (game && game.classList.contains('hidden')) || ownPlay()) return;
        var call = Object.assign({}, st.call);
        var msg = document.getElementById('msg');
        var names = options(call), card = cards(names, call);
        var last = !window.threeD && msg && window.G && window.G.plays ? 'Last play: ' + msg.textContent : '';
        QBPick.choose({ options: names, draw: card.draw, ball: flagOn() ? 0 : 320, sub: situation(), last: last }, function (concept) {
          if (window.phase !== 'pre') return; // the drive moved on while the boxes were up
          if (concept !== call.concept) {
            forced = { call: call, concept: concept, built: card.built[concept] };
            try { window.nextPlay(); } finally { forced = null; }
            if (window.threeD && typeof window.setup3d === 'function') window.setup3d(false);
            if (typeof window.draw === 'function' && !window.threeD) window.draw();
          }
          if (typeof window.focus3d === 'function') window.focus3d();
        });
      };
      if (window.threeD) waiting = openBoxes;
      else { waiting = null; setTimeout(openBoxes, 0); }
      return out;
    };
    // The game clock stops while the boxes are up: Timeout and Spike are under them, so the call must not cost
    // time. Each frame's tick() (it calls itself by name, so the wrapper is used) sees a stopped clock.
    var baseTick = window.tick;
    if (typeof baseTick === 'function') {
      window.tick = function () {
        if (!QBPick.isOpen() || !window.G) return baseTick.apply(this, arguments);
        var running = window.G.running;
        window.G.running = false;
        try { return baseTick.apply(this, arguments); } finally { window.G.running = running; }
      };
    }
    // A drive that ends takes the boxes with it.
    var baseEnd = window.endDrive;
    if (typeof baseEnd === 'function') window.endDrive = function () { waiting = null; QBPick.close(); return baseEnd.apply(this, arguments); };
    // Snap waits for the call.
    var baseSnap = window.snap;
    if (typeof baseSnap === 'function') window.snap = function () { if (QBPick.isOpen()) return; return baseSnap.apply(this, arguments); };
  }

  // Red-Zone and Progression Reads: with "Random concept each rep", the boxes come up before each rep and the
  // rep runs the chosen concept. The coverage is drawn inside startRep, after the pick.
  if ((page === 'redzone-sim' || page === 'progression-sim') && typeof window.startRep === 'function') {
    var baseStart = window.startRep;
    var mode = document.getElementById('mode');
    // The concept menu starts on Random, so the boxes come up unless a concept is chosen by hand, and says so.
    var randOption = mode && mode.querySelector('option[value="rand"]');
    if (randOption) {
      randOption.textContent = 'Call the play: pick 1 of 3 concepts each rep';
      var baseMode = window.setMode, note = document.getElementById('modeNote');
      if (typeof baseMode === 'function') {
        window.setMode = function (m) {
          var out = baseMode.apply(this, arguments);
          if (m === 'rand' && note) note.textContent = 'Before each rep you pick one of three concepts. The defense is a surprise.';
          return out;
        };
      }
      mode.value = 'rand';
      if (typeof window.setMode === 'function') { try { window.setMode('rand'); } catch (error) {} }
    }
    window.startRep = function () {
      var S = window.S, self = this, args = arguments;
      if (!S || !S.rand || S.mine || !mode) return baseStart.apply(self, args);
      var labels = {}, pool = [];
      Array.prototype.forEach.call(mode.options, function (op) {
        if (op.value === 'rand' || op.value === 'p3' || op.disabled) return;
        pool.push(op.value);
        labels[op.value] = op.textContent;
      });
      // The card shows the routes, so a menu name's "(corner + sit + …)" is left off, unless two names would match.
      var short = {};
      Object.keys(labels).forEach(function (k) { short[k] = labels[k].replace(/\s*\([^)]*\)\s*$/, '').trim() || labels[k]; });
      Object.keys(short).forEach(function (k) {
        var same = Object.keys(short).filter(function (j) { return short[j] === short[k]; });
        if (same.length === 1) labels[k] = short[k];
      });
      var last = S.mode;
      var list = three(function () { var p = pool.filter(function (v) { return v !== last; }); return p[Math.floor(Math.random() * p.length)]; }, pool);
      var go = document.getElementById('go');
      if (go) go.disabled = true;
      // The card for each concept: 5v5 and 7v7 build it from flag-football.js; 11v11 has fixed shapes per concept
      // (Red-Zone's CON, Progression's CFG: spots sx, sy and routes from them). Some reps run it mirrored.
      var draw = {};
      list.forEach(function (id) {
        try {
          if (window.QBFlag && window.QBFlag.on) { var made = linesOfFlag(id, null, page === 'redzone-sim' ? 12 : 30); if (made) draw[id] = made.lines; return; }
          var c = (page === 'redzone-sim' ? window.CON : window.CFG) || {}, cfg = c[id], routes = cfg && (cfg.routes || cfg.fixed);
          if (!cfg || !routes) return;
          draw[id] = routes.map(function (r, i) {
            var x = cfg.sx[i], y = cfg.sy[i] || 0;
            return [[x, y]].concat(r.map(function (q) { return [x + q[0], y + q[1]]; }));
          });
        } catch (error) {}
      });
      QBPick.choose({ options: list, labels: labels, draw: draw, ball: window.QBFlag && window.QBFlag.on ? 0 : 320 }, function (id) {
        // With S.rand off for this one call, every style's startRep builds S.mode.
        S.mode = id;
        S.rand = false;
        try { baseStart.apply(self, args); } finally { S.rand = true; }
        if (typeof window.focus3d === 'function') window.focus3d();
      });
    };
  }
})();
