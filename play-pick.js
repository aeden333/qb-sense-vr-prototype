// Call the play: before a snap, three boxes with a different concept on each. The player picks one and that
// play is run; the defense is still the drill's own call, drawn before the boxes show, so a pick cannot give
// it away (the boxes cover the field while they are up). Tap a box, or press 1, 2 or 3.
//   QBPick.choose({ options: [names], labels: {name: 'shown text'}, sub: 'situation line' }, onPick)
// Before a play in 3D the controls stand under the boxes, so that they do not lie over the defense at the line.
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
    style.textContent = '.qb-pick{position:fixed;inset:0;z-index:2147482900;display:grid;place-items:center;padding:20px;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Arial,sans-serif;'
      + 'background:radial-gradient(ellipse 80% 60% at 50% 0%,rgba(250,204,21,.10),transparent 60%),radial-gradient(ellipse 70% 50% at 50% 100%,rgba(56,189,248,.08),transparent 60%),linear-gradient(180deg,#0B1A30 0%,#070F1E 100%)}'
      + '.qb-pick-in{width:min(820px,100%);text-align:center;animation:qbPickIn .28s ease-out both}'
      + '.qb-pick-eye{display:inline-block;margin:0 0 10px;padding:4px 10px;border:1px solid rgba(250,204,21,.35);border-radius:999px;color:#FACC15;font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;background:rgba(250,204,21,.06)}'
      + '.qb-pick h2{margin:0 0 6px;font-size:30px;font-weight:800;letter-spacing:-.01em;text-transform:none;color:#fff}'
      + '.qb-pick p.qb-pick-sub{margin:0 0 22px;color:#94A3B8;font-size:15px}'
      + '.qb-pick-row{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}'
      + '.qb-pick button{position:relative;display:flex;flex-direction:column;align-items:stretch;padding:10px 10px 14px;border:1px solid rgba(148,163,184,.18);border-radius:18px;cursor:pointer;color:#fff;text-transform:none;letter-spacing:0;font:inherit;'
      + 'background:linear-gradient(180deg,rgba(30,48,80,.9),rgba(15,27,48,.95));box-shadow:0 10px 30px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.06);transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease;animation:qbPickUp .34s ease-out both}'
      + '.qb-pick button:nth-child(2){animation-delay:.06s}.qb-pick button:nth-child(3){animation-delay:.12s}'
      + '.qb-pick button:hover,.qb-pick button:focus-visible{transform:translateY(-4px);border-color:rgba(250,204,21,.8);outline:none;box-shadow:0 16px 40px rgba(0,0,0,.45),0 0 0 3px rgba(250,204,21,.18),inset 0 1px 0 rgba(255,255,255,.08)}'
      + '.qb-pick button:active{transform:translateY(-1px) scale(.99)}'
      + '.qb-pick button b{display:inline-grid;place-items:center;flex:none;width:24px;height:24px;margin-right:9px;vertical-align:middle;border-radius:50%;background:#FACC15;color:#0A1628;font-size:13px;font-weight:800;box-shadow:0 2px 8px rgba(0,0,0,.4)}'
      + '.qb-pick button svg{display:block;width:100%;height:auto;border-radius:12px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}'
      + '.qb-pick button span{display:flex;align-items:center;justify-content:center;margin-top:12px;font-size:19px;line-height:1.2;font-weight:800;letter-spacing:.01em}'
      + '.qb-pick-tag{position:absolute;top:16px;right:16px;padding:2px 7px;border:1px solid rgba(125,211,252,.5);border-radius:999px;background:rgba(8,20,38,.82);font-style:normal;color:#7DD3FC;font:700 10px/1.4 system-ui,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase}'
      + '.qb-pick p.qb-pick-last{display:block;width:fit-content;margin:0 auto 18px;max-width:640px;padding:9px 16px;border:1px solid rgba(148,163,184,.18);border-radius:12px;background:rgba(19,35,61,.7);color:#E2E8F0;font-size:14px;line-height:1.45}'
      + '.qb-pick p.qb-pick-note{margin:18px 0 0;color:#64748B;font-size:13px}'
      + '.qb-pick p.qb-pick-how{max-width:640px;margin:14px auto 0;color:#94A3B8;font-size:14px;line-height:1.5;text-wrap:pretty}.qb-pick p.qb-pick-how b{color:#E2E8F0}'
      + '.qb-pick p.qb-pick-how:has(.qb-how-open) b{white-space:nowrap}.qb-pick p.qb-pick-how button.qb-how-open{display:inline-block;margin:6px 0 0 6px;padding:9px 16px;border:1px solid rgba(250,204,21,.55);border-radius:999px;background:none;box-shadow:none;color:#FACC15;font-size:14px;font-weight:700;line-height:1.2;animation:none}@media (orientation:portrait) and (max-width:600px){.qb-pick p.qb-pick-how button.qb-how-open{display:block;margin:12px auto 0}}'
      + '.qb-pick p.qb-pick-how+p.qb-pick-how{margin-top:4px}'
      + '.qb-pick p.qb-pick-how b.qb-how-far{color:#FACC15}.qb-pick p.qb-pick-how .qb-how-eyes{display:block;color:#FACC15;font-weight:700}.qb-howto .qb-how-far{display:block;margin:6px 0}@media (min-height:600px){.qb-pick .qb-how-far{display:block;margin:4px 0}}'
      + '.qb-pick kbd{display:inline-block;min-width:18px;margin:0 2px;padding:1px 6px;border:1px solid #334155;border-bottom-width:2px;border-radius:6px;background:#0F1B30;color:#CBD5E1;font:600 12px/1.5 system-ui,Arial,sans-serif}'
      + '@keyframes qbPickIn{from{opacity:0}to{opacity:1}}@keyframes qbPickUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}'
      + '@media (prefers-reduced-motion:reduce){.qb-pick-in,.qb-pick button{animation:none;transition:none}}'
      + '@media (max-width:560px){.qb-pick{overflow-y:auto;place-items:start center;padding:14px}.qb-pick h2{font-size:24px}.qb-pick p.qb-pick-sub{margin-bottom:14px;font-size:14px}.qb-pick-row{grid-template-columns:1fr;gap:10px}'
      + '.qb-pick button{display:grid;grid-template-columns:148px 1fr;align-items:center;gap:12px;padding:8px;text-align:left;border-radius:14px}.qb-pick button:hover{transform:none}.qb-pick button b{width:22px;height:22px;font-size:12px}.qb-pick button svg{border-radius:9px}.qb-pick button span{margin:0;justify-content:flex-start;font-size:17px}.qb-pick-tag{top:12px;right:12px;left:auto}.qb-pick p.qb-pick-note{display:none}}'
      // A phone held sideways (rotate-hint.js asks for it): a short header, so the three cards fit.
      + '@media (orientation:landscape) and (max-height:460px){.qb-pick{overflow-y:auto;padding:10px 14px}.qb-pick-eye{display:none}.qb-pick h2{font-size:22px;margin-bottom:2px}'
      + '.qb-pick p.qb-pick-sub{margin-bottom:10px;font-size:13px}.qb-pick p.qb-pick-last{margin-bottom:10px;padding:6px 12px;font-size:13px}.qb-pick-row{gap:10px}.qb-pick button{padding:8px 8px 10px}.qb-pick button span{margin-top:8px;font-size:16px}.qb-pick p.qb-pick-note{display:none}}';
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
    // Turf with mowed stripes, faint yard lines with hash marks, and a soft glow on the routes. The glow covers the whole
    // card: with a size of its own for each route, one that runs perfectly straight up the field would not be drawn at all.
    svg += '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a5c34"/><stop offset="1" stop-color="#0f3d22"/></linearGradient>';
    svg += '<filter id="' + id + 'f" filterUnits="userSpaceOnUse" x="0" y="0" width="' + W + '" height="' + H + '"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
    svg += '</defs><rect width="' + W + '" height="' + H + '" fill="url(#' + id + 'g)"/>';
    for (var k = 0; k < W; k += 40) svg += '<rect x="' + k + '" width="20" height="' + H + '" fill="#fff" opacity=".025"/>';
    for (var yl = LOS - 22; yl > 0; yl -= 22) {
      svg += '<line x1="0" x2="' + W + '" y1="' + yl.toFixed(1) + '" y2="' + yl.toFixed(1) + '" stroke="#fff" stroke-opacity=".12" stroke-width="1"/>';
      [W * 0.38, W * 0.62].forEach(function (hx) { svg += '<line x1="' + (hx - 3).toFixed(1) + '" x2="' + (hx + 3).toFixed(1) + '" y1="' + yl.toFixed(1) + '" y2="' + yl.toFixed(1) + '" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>'; });
    }
    svg += '<line x1="0" x2="' + W + '" y1="' + LOS + '" y2="' + LOS + '" stroke="#93c5fd" stroke-opacity=".85" stroke-width="1.6"/>';
    var bx = X(typeof ball === 'number' && ball >= lo && ball <= hi ? ball : mid), by = Math.min(H - 6, LOS + 11).toFixed(1);
    svg += '<ellipse cx="' + bx + '" cy="' + by + '" rx="5" ry="3.4" fill="#a0522d" stroke="#fde68a" stroke-width=".8"/>';
    lines.forEach(function (l, i) {
      var c = i % COLOURS.length;
      if (l.length > 1) svg += '<polyline points="' + l.map(function (p) { return X(p[0]) + ',' + Y(p[1]); }).join(' ') + '" fill="none" stroke="' + COLOURS[c] + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" filter="url(#' + id + 'f)" marker-end="url(#' + id + 'm' + c + ')"/>';
      svg += '<circle cx="' + X(l[0][0]) + '" cy="' + Y(l[0][1]) + '" r="4.2" fill="#0B1A30" stroke="' + COLOURS[c] + '" stroke-width="2.2"/>';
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
  // One of the user's own 11v11 plays: a route counts from the line as it was drawn (yardsBehind in playbook.js, and in
  // redzone-sim.html, which does not load that file).
  function linesOfOwn(play) {
    return linesOf2d({ r: ((play && play.r) || []).map(function (r) { return Object.assign({}, r, { y: window.yardsBehind(r.y) * 5 }); }) });
  }
  // A 5v5 or 7v7 concept from flag-football.js, the way the drills build it.
  function linesOfFlag(name, coverage, ball) {
    try {
      var F = window.QBFlag, built = F.build(name, coverage || Object.keys(F.COVERAGES)[0], { ball: ball || 20 });
      return { built: built, lines: linesOf2d(F.play2d(built, { x0: 0, sx: 10, py: 10 })) };
    } catch (error) { return null; }
  }

  function tapThrow() { return Boolean(window.QBThrowLesson && window.QBThrowLesson.on()); }
  // The controls once, on a card of their own (how-to.js), where the Call the play screen has not shown them.
  function teach() {
    if (tapThrow()) window.QBThrowLesson.teach();
    else if (window.QBHowTo) window.QBHowTo.once('throwing', controls());
  }
  // The controls of the 3D view, for a phone or a computer: under the boxes, and on the how-to card (how-to.js).
  function controls() {
    css();
    var line = document.createElement('p'), far = ' <b class="qb-how-far">The longer you hold, the farther the ball goes.</b> ', go = "Let go to throw: the ring turns green on your receiver's spot.",
      drag = '<span>Drag to look around. After the snap, hold <b>Bullet</b>, <b>Touch</b> or <b>Lob</b>.</span>' + far + '<span>' + go + '</span>';
    line.className = 'qb-pick-how';
    // Phones where the receiver himself is tapped (throw-lesson.js): the throws in one line, and the card that shows them.
    if (tapThrow()) {
      line.innerHTML = '<span class="qb-how-eyes">Keep looking at your receiver. Look away and the pass is cancelled.</span> <span><b>Tap</b> his button: lob.</span> <span><b>Tap twice</b>: touch.</span> <span><b>Hold, let go</b>: bullet.</span> ';
      var how = document.createElement('button');
      how.type = 'button';
      how.className = 'qb-how-open';
      how.textContent = 'How to throw';
      how.addEventListener('click', window.QBThrowLesson.show);
      line.append(how);
      return line;
    }
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) line.innerHTML = '<span>Move the mouse to look around. After the snap, hold <b>Space</b> (bullet), <b>F</b> (touch) or <b>L</b> (lob).</span>' + far + '<span>' + go + '</span> <span><b>T</b> throws it away.</span>';
    else line.innerHTML = drag;
    return line;
  }

  function close() {
    if (!open) return;
    window.removeEventListener('keydown', open.keys, true);
    document.removeEventListener('fullscreenchange', open.place);
    document.removeEventListener('webkitfullscreenchange', open.place);
    open.cover.remove();
    open = null;
  }

  // Today's 5 minutes, from Home (home-today.js): the drill draws the concept of each rep itself, without the boxes.
  var daily = /[?&]daily=/.test(location.search), dailyDone = [];
  function choose(o, onPick) {
    close();
    if (daily) {
      var own = (o.options || []).slice(0, 3), next = own.filter(function (n) { return dailyDone.indexOf(n) < 0; })[0] || own[0];
      dailyDone.push(next);
      onPick(next);
      if (window.threeD === true && window.QBHowTo) setTimeout(teach, 0);
      return;
    }
    css();
    var options = (o.options || []).slice(0, 3);
    var cover = document.createElement('div');
    cover.className = 'qb-pick';
    cover.setAttribute('role', 'dialog');
    cover.setAttribute('aria-modal', 'true');
    cover.setAttribute('aria-label', 'Call the play');
    var inner = document.createElement('div');
    inner.className = 'qb-pick-in';
    var eye = document.createElement('div');
    eye.className = 'qb-pick-eye';
    eye.textContent = 'Pre-snap';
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
      // The number goes before the name (added below).
      var lines = o.draw && o.draw[name];
      if (lines && lines.length) b.insertAdjacentHTML('beforeend', diagram(lines, o.ball));
      var text = document.createElement('span');
      text.textContent = (o.labels && o.labels[name]) || name;
      text.prepend(n);
      // The user's own plays are tagged, so one named like a built-in concept is told apart.
      if (o.mine && o.mine[name]) { var tag = document.createElement('i'); tag.className = 'qb-pick-tag'; tag.textContent = 'My play'; text.append(tag); }
      b.append(text);
      b.addEventListener('click', function () { pick(name); });
      row.append(b);
    });
    var note = document.createElement('p');
    note.className = 'qb-pick-note';
    note.append('Tap a play, or press ');
    ['1', '2', '3'].forEach(function (k) { var kb = document.createElement('kbd'); kb.textContent = k; note.append(kb); });
    if (o.last) {
      var last = document.createElement('p');
      last.className = 'qb-pick-last';
      last.textContent = o.last;
      inner.append(last);
    }
    inner.append(eye, title, sub, row, note);
    if (o.controls || window.threeD === true) inner.append(controls());
    // The drives' other keys (they stood over the field before).
    if (window.threeD === true && /^(twominute-sim|game-scenarios)$/.test(page) && matchMedia('(hover: hover) and (pointer: fine)').matches) {
      var more = document.createElement('p');
      more.className = 'qb-pick-how';
      more.textContent = 'Space: snap   ·   V: top view of the play   ·   W: watch your last rep';
      inner.append(more);
    }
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
      if (document.querySelector('.qb-lock') || (window.QBHowTo && window.QBHowTo.isOpen())) return; // a card is on top and has the keys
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
    // The first time on a phone, how to throw comes on top of the boxes: they wait under it.
    if ((o.controls || window.threeD === true) && tapThrow()) teach();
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

  window.QBPick = { choose: choose, close: close, controls: controls, teach: teach, three: three, linesOf2d: linesOf2d, linesOfFlag: linesOfFlag, isOpen: function () { return Boolean(open); } };

  // ---------------------------------------------------------------- Hooks for the drill pages
  // Loaded last on a drill page, after every script that replaces nextPlay or startRep.
  var page = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  if (window.self !== window.top) return;

  // Beside the 3D view of a drive, outside full screen: what a phone does, not the keys of a computer.
  var help = document.getElementById('help3d');
  if (help && tapThrow()) help.textContent = 'Tap Snap to start the play. Drag the field to look at a receiver: his button appears. Keep looking at him: look away and the pass is cancelled. Tap his button for a lob, tap twice for a touch pass, or hold and let go for a bullet.';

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
    var sides = function (play, own) {
      var k = scale();
      return (own ? linesOfOwn : linesOf2d)(play).map(function (l) { var x = l[0][0]; return l.map(function (p) { return [x + (p[0] - x) * k, p[1]]; }); });
    };
    // The user's own plays (drawn or uploaded on the Playbook page): when the drive is running them, the boxes are
    // three of them, and built-in concepts fill in when there are fewer than three.
    // 5v5 and 7v7 keep them in flag-football.js under keys like "Bunch go (my play)"; 11v11 in the team playbook.
    var ownBoxes = function (call) {
      var st = window.st, G = window.G || {}, out = { options: [], labels: {}, draw: {}, built: {}, team: {} };
      var low = function (s) { return String(s || '').replace(/ \(my play( \d+)?\)$/, '').trim().toLowerCase(); };
      out.mine = {};
      var ownNames = flagOn() ? window.QBFlag.myKeys().map(low) : ((typeof window.getTeamPlaybook === 'function' && window.getTeamPlaybook()) || { plays: [] }).plays.map(function (p) { return low(p && p.name); });
      var fill = options(call).filter(function (n) { return n !== call.concept && ownNames.indexOf(low(n)) < 0; });
      if (flagOn()) {
        var keys = window.QBFlag.myKeys();
        out.options = three(function () { return keys[Math.floor(Math.random() * keys.length)]; }, fill, call.concept);
        out.options.forEach(function (name) {
          if (window.QBFlag.isMine(name)) { out.labels[name] = name.replace(/ \(my play( \d+)?\)$/, '$1'); out.mine[name] = true; }
        });
        var c2 = cards(out.options, call);
        out.draw = c2.draw; out.built = c2.built;
        return out;
      }
      var team = typeof window.getTeamPlaybook === 'function' ? window.getTeamPlaybook() : null;
      var plays = (team && Array.isArray(team.plays) ? team.plays : []).filter(function (p) {
        return p && Array.isArray(p.r) && p.r.some(function (r) { return Array.isArray(r.p) && r.p.length && r.assignment !== 'block'; });
      });
      var nowName = String((st.play && st.play.name) || 'My play');
      out.labels['own:now'] = nowName;
      out.draw['own:now'] = sides(st.play, true);
      var others = plays.filter(function (p) { return p.name !== st.play.name; });
      var ids = others.map(function (p, i) { return 'own:' + i; });
      others.forEach(function (p, i) { out.team['own:' + i] = p; out.labels['own:' + i] = String(p.name || 'My play ' + (i + 1)); out.draw['own:' + i] = sides(p, true); });
      out.options = three(function () { return ids[Math.floor(Math.random() * ids.length)]; }, fill, 'own:now');
      out.options.forEach(function (n) { if (n.indexOf('own:') === 0) out.mine[n] = true; });
      var c3 = cards(out.options.filter(function (n) { return n.indexOf('own:') !== 0; }), call);
      Object.keys(c3.draw).forEach(function (n) { out.draw[n] = c3.draw[n]; out.built[n] = c3.built[n]; });
      return out;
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
    // While a pick is set up again: 11v11 sees only the chosen own play in the team playbook (or none, for a
    // built-in concept), and 5v5 and 7v7 get the chosen play as "one of your plays".
    if (typeof window.getTeamPlaybook === 'function') {
      var baseTeam = window.getTeamPlaybook;
      window.getTeamPlaybook = function () {
        var team = baseTeam.apply(this, arguments);
        if (!forced || !forced.ownMode) return team;
        if (!forced.team) return null;
        return Object.assign({}, team || {}, { plays: [forced.team] });
      };
    }
    if (window.QBFlag && typeof window.QBFlag.randomMine === 'function') {
      var baseMine = window.QBFlag.randomMine;
      window.QBFlag.randomMine = function () { return forced && forced.ownMode ? forced.concept : baseMine.apply(this, arguments); };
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
    // ---- Audibles: on automatically for signed-in players, never for guests. The bar's Off button (or ?audible=0)
    // turns them off for this visit only: they are back on the next time a drill is opened (user's request).
    try { localStorage.removeItem('qbsense_audible'); } catch (e) {} // an Off saved by the 12-19 version
    // After the call the defense lines up and a bar offers the other two plays. One switch per snap; in the
    // Two-Minute Drill the clock keeps running at the line and a switch costs AUDIBLE_COST seconds more.
    // The verdict uses the drill's own odds (PROB[coverage][route type], as openP does), so it matches what the
    // rep can produce: the chance that at least one route comes open against this coverage.
    var AUDIBLE_COST = 3;
    var audible = {
      bar: null, plan: null, note: '',
      on: function () {
        if (/[?&]guest=/.test(location.search) || !window.qbAccount || window.qbAccount.guest || !window.qbAccount.uid) return false;
        return !audible.offNow && !/[?&]audible=0/.test(location.search);
      },
      odds: function (play, cov) {
        var P = window.PROB && window.PROB[cov];
        if (!P || !play || !Array.isArray(play.r)) return null;
        var extra = (window.st && window.st.extra) || 0, none = 1, any = false;
        play.r.forEach(function (r) {
          var p = P[r.c];
          if (typeof p !== 'number' || r.c === 'BLOCK') return;
          any = true;
          none *= 1 - Math.max(0.05, Math.min(0.85, p + 0.04 * extra));
        });
        // No route types to go by (5v5/7v7 plays, some own plays): no verdict rather than a made-up one.
        return any ? 1 - none : null;
      },
      css: function () {
        if (document.getElementById('qbAudStyle')) return;
        var s = document.createElement('style');
        s.id = 'qbAudStyle';
        // A row of small play cards right above Snap (over the linemen's backs, the least useful part of the
        // view before the snap), styled like the Call the play boxes.
        s.textContent = '.qb-aud{position:relative;display:flex;align-items:stretch;gap:8px;width:max-content;max-width:calc(100vw - 16px);margin:0 auto 8px;padding:8px 30px 8px 10px;border:1px solid rgba(250,204,21,.38);border-radius:16px;'
          + 'background:linear-gradient(180deg,rgba(17,34,61,.94),rgba(7,15,30,.95));box-shadow:0 12px 32px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.06);color:#fff;font:600 13px system-ui,-apple-system,"Segoe UI",Arial,sans-serif;text-transform:none;letter-spacing:0;animation:qbAudIn .22s ease-out both;box-sizing:border-box}'
          + '.qb-aud.qb-aud-float{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:2147482800;margin:0}'
          + '.qb-aud-head{display:flex;flex-direction:column;justify-content:center;gap:3px;padding:0 4px;min-width:74px}'
          + '.qb-aud-head em{font-style:normal;color:#FACC15;font-weight:800;font-size:10px;letter-spacing:.16em;text-transform:uppercase}'
          + '.qb-aud-head b{font-size:16px;line-height:1.1;font-weight:800}'
          + '.qb-aud-head i{font-style:normal;align-self:flex-start;padding:1px 7px;border-radius:999px;background:rgba(220,38,38,.18);border:1px solid rgba(248,113,113,.45);color:#FCA5A5;font-size:11px;font-weight:700}'
          + '.qb-aud-card{position:relative;display:flex;flex-direction:column;align-items:stretch;gap:4px;width:104px;padding:5px 5px 6px;border:1px solid rgba(148,163,184,.22);border-radius:12px;background:linear-gradient(180deg,rgba(30,48,80,.92),rgba(15,27,48,.96));color:#fff;cursor:pointer;font:inherit;text-transform:none;letter-spacing:0;transition:transform .15s ease,border-color .15s ease,box-shadow .15s ease}'
          + '.qb-aud-card:hover,.qb-aud-card:focus-visible{transform:translateY(-3px);border-color:rgba(250,204,21,.85);box-shadow:0 0 0 3px rgba(250,204,21,.18);outline:none}'
          + '.qb-aud-card svg{display:block;width:100%;height:auto;border-radius:8px}'
          + '.qb-aud-card span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:12px;font-weight:800;line-height:1.15;text-align:center;overflow-wrap:anywhere}'
          + '.qb-aud-card small{position:absolute;top:8px;left:8px;padding:1px 6px;border-radius:999px;background:rgba(8,20,38,.85);color:#7DD3FC;border:1px solid rgba(125,211,252,.5);font-size:9px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}'
          + '.qb-aud-card.qb-aud-keep{border:2px solid #FACC15;background:linear-gradient(180deg,rgba(66,56,14,.55),rgba(15,27,48,.96))}'
          + '.qb-aud-card.qb-aud-keep small{color:#0A1628;background:#FACC15;border-color:#FACC15}'
          + '.qb-aud-x{position:absolute;top:5px;right:5px;width:22px;height:22px;padding:0;border:0;border-radius:50%;background:transparent;color:#94A3B8;font:700 15px/22px system-ui,Arial,sans-serif;cursor:pointer}'
          + '.qb-aud-x:hover,.qb-aud-x:focus-visible{background:rgba(148,163,184,.18);color:#fff;outline:none}'
          + '@keyframes qbAudIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}'
          + '.qb-aud.qb-aud-float{animation:none}'
          + '@media (prefers-reduced-motion:reduce){.qb-aud{animation:none}.qb-aud-card{transition:none}}'
          + '@media (max-width:560px){.qb-aud{gap:6px;padding:6px 26px 6px 8px}.qb-aud-head{min-width:0}.qb-aud-head em{display:none}.qb-aud-head b{font-size:13px}.qb-aud-card{width:84px}}'
          + '@media (orientation:landscape) and (max-height:460px){.qb-aud{gap:6px;padding:5px 26px 5px 8px;margin-bottom:6px;border-radius:12px}.qb-aud-head em{display:none}.qb-aud-head b{font-size:13px}.qb-aud-card{width:78px;padding:3px 3px 4px;gap:2px}.qb-aud-card span{font-size:11px}.qb-aud-card small{top:5px;left:5px;font-size:8px}}';
        document.head.append(s);
      },
      hide: function () { if (audible.bar) { audible.bar.remove(); audible.bar = null; } },
      // Right above the Snap row (in 3D it sits in the drill's bottom bar, in 2D under the field). Without that
      // row it floats at the bottom, inside the full-screen element when there is one (only it is drawn then).
      place: function () {
        var bar = audible.bar;
        if (!bar) return;
        var row = document.getElementById('actsRow');
        if (row && row.parentNode) {
          bar.classList.remove('qb-aud-float');
          if (bar.nextSibling !== row) row.before(bar);
          return;
        }
        bar.classList.add('qb-aud-float');
        var fs = document.fullscreenElement || document.webkitFullscreenElement;
        var target = fs && fs.tagName !== 'IFRAME' ? fs : document.body;
        if (bar.parentNode !== target) target.append(bar);
      },
      label: function (plan, n) { return (plan.labels && plan.labels[n]) || n; },
      card: function (plan, n, keep) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'qb-aud-card' + (keep ? ' qb-aud-keep' : '');
        var lines = plan.card && plan.card.draw && plan.card.draw[n];
        if (lines && lines.length) { try { b.insertAdjacentHTML('beforeend', diagram(lines, flagOn() ? 0 : 320)); } catch (e) {} }
        var tag = document.createElement('small');
        tag.textContent = keep ? 'Keep' : 'Audible';
        var name = document.createElement('span');
        name.textContent = audible.label(plan, n);
        b.append(tag, name);
        b.title = (keep ? 'Keep ' : 'Audible to ') + audible.label(plan, n) + (keep ? '. Snap with Snap or Space.' : '');
        return b;
      },
      show: function (plan) {
        audible.hide();
        audible.css();
        plan.used = false;
        audible.plan = plan;
        var bar = document.createElement('div');
        bar.className = 'qb-aud';
        bar.setAttribute('role', 'group');
        bar.setAttribute('aria-label', 'Audible at the line');
        var head = document.createElement('div');
        head.className = 'qb-aud-head';
        head.innerHTML = '<em>At the line</em><b>Audible?</b>';
        if (window.G && window.G.running && page === 'twominute-sim') {
          var cost = document.createElement('i');
          cost.textContent = '−' + AUDIBLE_COST + ' s';
          cost.title = 'The clock is running. An audible costs ' + AUDIBLE_COST + ' seconds.';
          head.append(cost);
        }
        bar.append(head);
        // Keep first, in yellow, then the other two plays.
        var keepBtn = audible.card(plan, plan.called, true);
        // Keep only closes the bar: the ball is snapped with Snap or Space, as always (user's request). The call
        // is still judged at the snap.
        keepBtn.addEventListener('click', function () {
          audible.hide();
          var msg = document.getElementById('msg');
          if (msg && !window.threeD) msg.textContent = 'Keeping ' + audible.label(plan, plan.called) + '. Snap when ready.';
          if (typeof window.focus3d === 'function') window.focus3d();
        });
        bar.append(keepBtn);
        plan.names.filter(function (n) { return n !== plan.called; }).forEach(function (n) {
          var b = audible.card(plan, n, false);
          b.addEventListener('click', function () { audible.switchTo(n); });
          bar.append(b);
        });
        var off = document.createElement('button');
        off.type = 'button';
        off.className = 'qb-aud-x';
        off.textContent = '×';
        off.title = 'Turn audibles off for this drive. They are back on the next time you open a drill.';
        off.setAttribute('aria-label', 'Turn audibles off for this drive');
        off.addEventListener('click', function () {
          audible.offNow = true;
          audible.plan = null;
          audible.hide();
          if (typeof window.qbTrack === 'function') window.qbTrack('audible_off', { drill_name: page });
          if (typeof window.focus3d === 'function') window.focus3d();
        });
        bar.append(off);
        audible.bar = bar;
        audible.place();
        if (typeof window.qbTrack === 'function') window.qbTrack('audible_shown', { drill_name: page });
      },
      switchTo: function (name) {
        var plan = audible.plan;
        if (!plan || plan.used || window.phase !== 'pre') return;
        plan.used = true;
        plan.from = plan.called;
        plan.called = name;
        // Same set-up as a pick from the boxes: an own 11v11 play keeps the drill's call and comes from the team
        // playbook ('own:now' is the play the drill dealt); 5v5/7v7 and built-in plays go by name.
        var team = null;
        if (plan.mine && !flagOn()) team = name === 'own:now' ? plan.orig : (plan.card.team && plan.card.team[name]) || null;
        forced = { call: plan.call, concept: team ? plan.call.concept : name, built: plan.card.built && plan.card.built[name], ownMode: Boolean(plan.mine), team: team };
        try { window.nextPlay(); } finally { forced = null; }
        if (window.threeD && typeof window.setup3d === 'function') window.setup3d(false);
        if (typeof window.draw === 'function' && !window.threeD) window.draw();
        if (page === 'twominute-sim' && window.G && window.G.running) window.G.clock = Math.max(0, window.G.clock - AUDIBLE_COST);
        if (typeof window.focus3d === 'function') window.focus3d();
        audible.hide();
        var msg = document.getElementById('msg');
        if (msg && !window.threeD) msg.textContent = 'Audible: ' + audible.label(plan, plan.from) + ' to ' + audible.label(plan, name) + '. Snap when ready.';
        if (typeof window.qbTrack === 'function') window.qbTrack('audible_used', { drill_name: page });
      },
      // At the snap: judge the decision against the coverage that is really there, shown before the next call.
      judge: function () {
        var plan = audible.plan;
        audible.plan = null;
        audible.hide();
        if (!plan) return;
        var cov = (window.st && window.st.cvg) || (plan.call && plan.call.coverage);
        var built = function (n) {
          if (n === plan.called && window.st && window.st.play) return window.st.play;
          if (n === 'own:now') return plan.orig;
          return (plan.card.built && plan.card.built[n]) || (plan.card.team && plan.card.team[n]) || null;
        };
        var score = {};
        plan.names.forEach(function (n) { score[n] = audible.odds(built(n), cov); });
        var now = score[plan.called];
        if (now == null) return;
        var best = plan.names.reduce(function (a, n) { return score[n] != null && score[n] > score[a] ? n : a; }, plan.called);
        var L = function (n) { return audible.label(plan, n); }, GAP = 0.06;
        if (plan.used) {
          var before = score[plan.from];
          if (before != null && now - before > GAP) audible.note = 'Good audible: ' + L(plan.called) + ' was a better answer than ' + L(plan.from) + ' against ' + cov + '.';
          else if (before != null && before - now > GAP) audible.note = 'That audible hurt: ' + L(plan.from) + ' was the better call against ' + cov + '.';
          else if (before != null) audible.note = 'Audible to ' + L(plan.called) + ': either play works against ' + cov + '.';
          else audible.note = 'You audibled to ' + L(plan.called) + ' against ' + cov + '.';
        } else if (best !== plan.called && score[best] - now > GAP + 0.02) {
          audible.note = 'Missed audible: ' + L(best) + ' was the better call against ' + cov + '.';
        } else if (plan.names.some(function (n) { return n !== plan.called && score[n] != null; })) {
          audible.note = 'Good keep: ' + L(plan.called) + ' already fit ' + cov + '.';
        }
      }
    };
    window.addEventListener('message', function (e) {
      var d = e.data;
      if (e.origin === location.origin && d && d.source === 'qb3d' && d.type === 'snapped' && audible.plan) audible.judge();
    });
    document.addEventListener('fullscreenchange', function () { audible.place(); });
    document.addEventListener('webkitfullscreenchange', function () { audible.place(); });
    var baseNext = window.nextPlay;
    window.nextPlay = function () {
      if (!forced) { audible.hide(); audible.plan = null; }
      var out = baseNext.apply(this, arguments);
      if (forced) return out;
      var openBoxes = function () {
        var st = window.st, game = document.getElementById('game');
        if (window.phase !== 'pre' || !st || !st.call || (game && game.classList.contains('hidden'))) return;
        var call = Object.assign({}, st.call), mine = ownPlay(), origPlay = st.play;
        var names, card, labels = null, keep = call.concept;
        if (mine) {
          var own = ownBoxes(call);
          names = own.options; labels = own.labels; card = own;
          if (!flagOn()) keep = 'own:now';
        } else {
          names = options(call); card = cards(names, call);
          // The drill's own play for its call, so an audible can be judged against it (and switched back to).
          if (!card.built[call.concept] && st.play && st.play.r) card.built[call.concept] = st.play;
        }
        // An RPO in place of one of the other two (rpo-drive.js), where the situation fits. The drill's own call stays.
        var rpo = !mine && !flagOn() && window.threeD && window.QBRpoDrive && window.G ? window.QBRpoDrive.offer(st.lastSit, window.spot3d || 0, window.G.level) : null;
        if (rpo) {
          var spare = names.filter(function (n) { return n !== call.concept; });
          names[names.indexOf(spare[Math.floor(Math.random() * spare.length)])] = rpo.name;
          card.draw[rpo.name] = rpo.lines;
          window.QBRpoDrive.picked(rpo);
        }
        var last = '';
        if (audible.note) { last = audible.note; audible.note = ''; }
        QBPick.choose({ options: names, labels: labels, mine: mine ? card.mine : null, draw: card.draw, ball: flagOn() ? 0 : 320, sub: situation(), last: last }, function (concept) {
          if (window.phase !== 'pre') return; // the drive moved on while the boxes were up
          if (rpo && concept === rpo.name) {
            // The same defense, played as the nearest look the RPO has. No audibles: the answer to the defense comes after the snap.
            st.rpo = rpo.setup;
            st.extra = 0;
            window.setup3d(false);
            window.QBRpoDrive.teach();
            if (typeof window.focus3d === 'function' && !(window.QBHowTo && window.QBHowTo.isOpen())) window.focus3d();
            return;
          }
          if (concept !== keep) {
            // An own 11v11 play keeps the drill's call (its defense); the play comes from the team playbook.
            var team = mine && card.team ? card.team[concept] : null;
            forced = { call: call, concept: team ? call.concept : concept, built: card.built[concept], ownMode: Boolean(mine), team: team };
            try { window.nextPlay(); } finally { forced = null; }
            if (window.threeD && typeof window.setup3d === 'function') window.setup3d(false);
            if (typeof window.draw === 'function' && !window.threeD) window.draw();
          }
          if (typeof window.focus3d === 'function') window.focus3d();
          // Every style and playbook: built-in 11v11, own plays, 5v5 and 7v7 (verdicts only where odds exist).
          if (audible.on()) audible.show({ call: call, names: names.filter(function (n) { return !rpo || n !== rpo.name; }), card: card, labels: labels, called: concept, mine: mine, orig: origPlay });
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
        if ((!QBPick.isOpen() && !(window.QBHowTo && window.QBHowTo.isOpen())) || !window.G) return baseTick.apply(this, arguments);
        var running = window.G.running;
        window.G.running = false;
        try { return baseTick.apply(this, arguments); } finally { window.G.running = running; }
      };
    }
    // A drive that ends takes the boxes with it.
    var baseEnd = window.endDrive;
    if (typeof baseEnd === 'function') window.endDrive = function () { waiting = null; QBPick.close(); audible.hide(); audible.plan = null; return baseEnd.apply(this, arguments); };
    // Snap waits for the call. In 2D the snap is judged here; in 3D when the view reports "snapped".
    var baseSnap = window.snap;
    if (typeof baseSnap === 'function') window.snap = function () {
      if (QBPick.isOpen()) return;
      var out = baseSnap.apply(this, arguments);
      if (!window.threeD && audible.plan && window.phase !== 'pre') audible.judge();
      else audible.hide();
      return out;
    };
  }

  // Red-Zone and Progression Reads: with "Random concept each rep", the boxes come up before each rep and the
  // rep runs the chosen concept. The coverage is drawn inside startRep, after the pick.
  if ((page === 'redzone-sim' || page === 'progression-sim') && typeof window.startRep === 'function') {
    var baseStart = window.startRep;
    var mode = document.getElementById('mode');
    // The concept menu starts on Random, so the boxes come up unless a concept is chosen by hand, and says so.
    var randOption = mode && mode.querySelector('option[value="rand"]');
    if (randOption && daily) {
      mode.value = 'rand';
      if (typeof window.setMode === 'function') { try { window.setMode('rand'); } catch (error) {} }
    } else if (randOption) {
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
    // A rep without the boxes: in 3D the controls come once, on a card of their own, after the drill has gone full screen.
    var plain = function (self, args) {
      var out = baseStart.apply(self, args);
      if (window.threeD === true && window.QBHowTo) setTimeout(teach, 0);
      return out;
    };
    window.startRep = function () {
      var S = window.S, self = this, args = arguments;
      if (S && S.mine && mode) return ownRep(S, self, args);
      if (!S || !S.rand || S.mine || !mode) return plain(self, args);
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
    // "My playbook" (Red-Zone): the boxes are three of the user's own plays, and built-in concepts fill in when
    // there are fewer than three. The rep is set up as the drill does for an own play, with only the chosen
    // one offered (5v5/7v7: flag-football.js's randomMine; 11v11: savedPlays); a built-in one as "Call the play".
    var ownRep = function (S, self, args) {
      var flag = Boolean(window.QBFlag && window.QBFlag.on);
      var plays = flag ? window.QBFlag.myKeys() : (typeof window.savedPlays === 'function' ? window.savedPlays() : []);
      if (!plays.length) return plain(self, args);
      var ids = plays.map(function (p, i) { return flag ? p : 'own:' + i; });
      var labels = {}, draw = {}, fill = [];
      Array.prototype.forEach.call(mode.options, function (op) {
        if (op.value === 'rand' || op.value === 'p3' || op.disabled) return;
        fill.push(op.value);
        labels[op.value] = op.textContent.replace(/\s*\([^)]*\)\s*$/, '').trim() || op.textContent;
      });
      ids.forEach(function (id, i) {
        labels[id] = flag ? id.replace(/ \(my play( \d+)?\)$/, '$1') : String(plays[i].name || 'My play ' + (i + 1));
      });
      var lastOwn = flag ? S.mode : S.lastOwn;
      var fresh = ids.length > 3 ? ids.filter(function (id, i) { return flag ? id !== lastOwn : plays[i].name !== lastOwn; }) : ids;
      var ownLow = ids.map(function (id) { return String(labels[id]).trim().toLowerCase(); });
      fill = fill.filter(function (v) { return ownLow.indexOf(String(labels[v]).trim().toLowerCase()) < 0; });
      var list = three(function () { return fresh[Math.floor(Math.random() * fresh.length)]; }, fill);
      var mineMap = {};
      list.forEach(function (id) { if (ids.indexOf(id) >= 0) mineMap[id] = true; });
      list.forEach(function (id) {
        try {
          var i = ids.indexOf(id);
          if (flag) { var made = linesOfFlag(id, null, 12); if (made) draw[id] = made.lines; return; }
          if (i >= 0) { draw[id] = linesOfOwn(plays[i]); return; }
          var cfg = (window.CON || {})[id], routes = cfg && (cfg.routes || cfg.fixed);
          if (cfg && routes) draw[id] = routes.map(function (r, k) { var x = cfg.sx[k], y = cfg.sy[k] || 0; return [[x, y]].concat(r.map(function (q) { return [x + q[0], y + q[1]]; })); });
        } catch (error) {}
      });
      var go = document.getElementById('go');
      if (go) go.disabled = true;
      QBPick.choose({ options: list, labels: labels, mine: mineMap, draw: draw, ball: flag ? 0 : 320 }, function (id) {
        var i = ids.indexOf(id);
        if (i >= 0) {
          // One of theirs: the drill picks "at random" from just this one.
          var mineFn = flag ? window.QBFlag.randomMine : window.savedPlays;
          if (flag) window.QBFlag.randomMine = function () { return id; };
          else window.savedPlays = function () { return [plays[i]]; };
          try { baseStart.apply(self, args); } finally { if (flag) window.QBFlag.randomMine = mineFn; else window.savedPlays = mineFn; }
        } else {
          var rand = S.rand;
          S.mode = id; S.mine = false; S.rand = false;
          try { baseStart.apply(self, args); } finally { S.mine = true; S.rand = rand; }
        }
        if (typeof window.focus3d === 'function') window.focus3d();
      });
    };
  }
})();
