// The first drill of a visitor without an account (read-throw.html?guest=1, in all three styles): five plays, like the "pick a throw"
// reels, but he makes the throws himself. Nothing to read first, and it works on a phone held upright (Instagram's own browser cannot
// turn), so rotate-hint.js, the throwing lesson and the Call the play boxes stay away.
//   - Everything is seen through the quarterback's eyes, as in the drill: that is what QB Sense is (the user, Jan 1, 2027). His eyes go
//     with the receivers by themselves; dragging the field looks around. A receiver out of the picture has his button at the side.
//   - Plays 1 to 3 stop just before the ball would leave. Every receiver has his button, with the letter and colour he has in the
//     drill. One tap throws to him, and the play goes on. Plays 4 and 5 do not stop: he taps while they run, before the rush is there.
//   - The plays are always the same: PLAYS. Each one was tried out with every receiver (first-drill/README.md in the project folder).
//   - plan-gate.js counts the plays and brings the sign-up card after the fifth. What he played is kept (keep) and goes to his
//     account when he signs up (claim), and the play he missed says what his next free drill is (next).
// read-throw.html holds the play, the camera's place in the scene and the throw; this file the plays, the buttons and the words.
// New texts need a pair in lang/es-drills.js, fr-drills.js and de-drills.js.
(function () {
  'use strict';
  if (window.QBFirst) return;
  var q = new URLSearchParams(location.search), KEPT = 'qbsense_first_drill', COUNT = 5;
  var page = /(^|\/)read-throw(\.html)?$/.test(location.pathname) && window === window.top && q.has('guest') &&
    !['rpo', 'daily', 'challenge', 'replay', 'drive', 'concept', 'coverage'].some(function (k) { return q.has(k); });
  // play: [concept, coverage, formation, side, draw], as in weekly-challenge.js. stop: seconds after the snap (none: the play is live).
  // The stop comes just after the last route has broken. man: who is open. why: one short sentence about the defense, shown after every throw.
  // Five different defenses in each style. Chosen as he sees them: the open man is near, nobody stands in the way, and on a phone held upright at
  // least two others are in the picture with him.
  var PLAYS = {
    '11v11': [
      { play: ['Slants', 'Cover 4', 'trips', 'left', 0.55], stop: 2.65, man: 'TE', why: 'Cover 4: four men play deep. The stick route stops in front of them.' },
      { play: ['Four Verticals', 'Cover 3 Cloud', 'empty', 'left', 0.92], stop: 1.65, man: 'Slot', why: 'Cover 3 Cloud: three men play deep. The bender runs between them.' },
      { play: ['Smash', 'Cover 3 Match', 'bunch', 'left', 0.77], stop: 2.1, man: 'X', why: 'Cover 3 Match: the defenders run with the deep routes. The hitch stays open.' },
      { play: ['Stick', 'Cover 6', 'trips', 'right', 0.87], man: 'Slot', why: 'Cover 6: the defenders drop back. The stick route stops in front of them.' },
      { play: ['Snag', 'Cover 2', 'bunch', 'right', 0.66], man: 'X', why: 'Cover 2: two men play deep. The snag route stops in front of them.' },
    ],
    '5v5': [
      { play: ['Four Verticals', 'Cover 2 Man', 'bunch', 'right', 0.05], stop: 1.65, man: 'C', why: 'Nobody covers the center. Always look for him.' },
      { play: ['Drive', 'Cover 3', 'stack', 'right', 0.51], stop: 2.15, man: 'X', why: 'Cover 3: three men play deep. The drag runs free in front of them.' },
      { play: ['Angle', 'Cover 6', 'quads', 'right', 0.17], stop: 2, man: 'Y', why: 'Cover 6: the defenders drop back. The angle route turns inside in front of them.' },
      { play: ['Drive', 'Double Rush', 'trips', 'right', 0.19], man: 'C', why: 'Two men rush, so somebody is free. Throw to the center quickly.' },
      { play: ['Stack Switch', 'Cover 2', 'stack', 'left', 0.4], man: 'Z', why: 'Cover 2: two men play deep. The slant opens in front of them.' },
    ],
    '7v7': [
      { play: ['Shallow Cross', 'Cover 3', 'trips', 'left', 0.54], stop: 2.6, man: 'H', why: 'Cover 3: three men play deep. The drag runs free in front of them.' },
      { play: ['Post-Wheel', 'Cover 4', 'quads', 'right', 0.94], stop: 2.35, man: 'Y', why: 'Cover 4: four men play deep. The drag runs free in front of them.' },
      { play: ['Levels', 'Cover 3 Cloud', 'empty', 'left', 0.87], stop: 2.45, man: 'X', why: 'Cover 3 Cloud: three men play deep. The in route is open in front of them.' },
      { play: ['Texas', 'Cover 6', 'trips', 'right', 0.97], man: 'H', why: 'Cover 6: the running back pulls the linebacker away. The dig opens behind him.' },
      { play: ['Levels', 'Cover 2', 'stack', 'left', 0.25], man: 'X', why: 'Cover 2: two men play deep. The in route is open in front of them.' },
    ],
  };
  function read(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }

  // ---------------------------------------------------------------- The buttons and the words
  var box = null, ask = null, count = null, picks = {}, order = [], pick = null;
  function css() {
    if (document.getElementById('qbFirstStyle')) return;
    var s = document.createElement('style');
    s.id = 'qbFirstStyle';
    s.textContent =
      // Only the way out, the field and one button.
      '.first #info,.first #playcard,.first #clock,.first #callout,.first #cross,.first #power,.first #protect,.first #coach,.first #coachBox,.first #replay,.first #analyze,.first #reel,' +
      '.first #bar>:not(#back):not(#snap),.first.live #bar{display:none!important}.first #bar:has(#snap:disabled),.first:has(#result:not([hidden])) #bar{display:none!important}' +
      // (The ids twice: these have to win over the layouts for phones in read-throw.html.)
      '.first #bar#bar#bar{left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));width:auto;max-width:none;justify-content:center;background:none;padding:0;flex-wrap:nowrap}' +
      '.first #back#back{position:absolute;left:0;padding:12px 6px;text-shadow:0 1px 4px #000}' +
      '.first #snap#snap#snap{min-width:170px;min-height:54px;border-radius:14px;font-size:20px;font-weight:800;box-shadow:0 4px 18px rgba(0,0,0,.45)}' +
      '#firstCount,#firstAsk{position:fixed;left:50%;transform:translateX(-50%);z-index:1;box-sizing:border-box;color:#fff;text-align:center;pointer-events:none;font-family:system-ui,-apple-system,Arial,sans-serif}' +
      '#firstCount{top:max(12px,env(safe-area-inset-top));display:flex;gap:7px;padding:8px 12px;border-radius:999px;background:rgba(10,22,40,.72)}' +
      '#firstCount i{width:10px;height:10px;border-radius:50%;background:rgba(255,255,255,.28)}#firstCount i.now{background:#fff}#firstCount i.good{background:#22C55E}#firstCount i.ok{background:#FACC15}#firstCount i.bad{background:#EF4444}' +
      '.first #result{text-align:center;padding:16px 18px;border-radius:16px}.first #resultTitle{display:block;font-size:24px;line-height:1.2}.first #resultText{margin:6px 0 14px;text-align:center;white-space:normal;font-size:17px;line-height:1.4}' +
      '.first #resultText p{margin:0 0 6px;text-wrap:balance}.first #scoreBox .total b{font-size:40px}.first #result #next{min-width:190px;min-height:52px;border:0;border-radius:14px;background:#F59E0B;color:#0A1628;font-size:19px;font-weight:800}' +
      '.first-man{display:inline-grid;place-items:center;min-width:30px;height:30px;padding:0 4px;box-sizing:border-box;border:2px solid #fff;border-radius:999px;background:var(--his);color:#0A1628;font-size:14px;line-height:1;vertical-align:middle}' +
      '#firstAsk{bottom:calc(max(12px,env(safe-area-inset-bottom)) + 12px);width:max-content;max-width:min(92vw,460px);padding:10px 20px;border-radius:14px;background:rgba(10,22,40,.9);font-size:22px;font-weight:800;line-height:1.25;text-wrap:balance}' +
      '#firstAsk small{display:block;color:#CBD5E1;font-size:15px;font-weight:600}' +
      // While the play stands still: in the sky, so that the ball in his hands stays in sight.
      '#firstAsk:not(.before){top:calc(max(12px,env(safe-area-inset-top)) + 46px);bottom:auto}' +
      // Before the snap it stands above the Snap button, below the line of scrimmage.
      '#firstAsk.before{bottom:calc(max(12px,env(safe-area-inset-bottom)) + 76px)}' +
      '@media (max-height:500px){#firstAsk{font-size:18px;padding:7px 16px;border-radius:12px}#firstAsk small{display:inline;margin-left:8px;font-size:14px}#firstAsk:not(.before) small{display:none}#firstAsk:not(.before){top:calc(max(12px,env(safe-area-inset-top)) + 34px)}#firstAsk.before{bottom:calc(max(12px,env(safe-area-inset-bottom)) + 62px)}}' +
      '#firstCount[hidden],#firstAsk[hidden]{display:none}' +
      '.first-pick{position:fixed;left:0;top:0;z-index:2;width:50px;height:50px;margin:-25px 0 0 -25px;padding:0;display:grid;place-items:center;border:3px solid #fff;border-radius:50%;background:var(--his);color:#0A1628;' +
      'font:800 18px/1 system-ui,-apple-system,Arial,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.5);touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
      // The finger may come down a little beside it.
      '.first-pick::before{content:"";position:absolute;inset:-9px;border-radius:50%}' +
      '.first-pick:focus-visible{outline:4px solid #fff;outline-offset:3px}' +
      '.first-pick.aside{width:58px;height:42px;margin:-21px 0 0 -29px;border-radius:12px;border-width:2px;opacity:.92;font-size:17px}.first-pick.aside::after{display:none!important}' +
      '.first-pick s{position:absolute;left:50%;top:50%;height:3px;margin-top:-1.5px;border-radius:2px;background:var(--his);box-shadow:0 0 0 1px rgba(10,22,40,.55);transform-origin:0 50%;z-index:-1}' +
      '@media (prefers-reduced-motion:no-preference){.first-stopped .first-pick::after{content:"";position:absolute;inset:-3px;border-radius:50%;border:3px solid #fff;animation:firstPulse 1.5s ease-out infinite}}' +
      '@keyframes firstPulse{from{transform:scale(1);opacity:.9}to{transform:scale(1.7);opacity:0}}';
    document.head.appendChild(s);
  }
  function build() {
    if (ask) return;
    css();
    count = document.createElement('div'); count.id = 'firstCount'; count.setAttribute('role', 'img');
    for (var i = 0; i < COUNT; i++) count.appendChild(document.createElement('i'));
    ask = document.createElement('div'); ask.id = 'firstAsk'; ask.hidden = true; ask.setAttribute('role', 'status');
    document.body.append(count, ask);
  }
  function say(text, more, before) {
    build();
    ask.hidden = !text;
    ask.classList.toggle('before', Boolean(before));
    if (!text) return;
    ask.textContent = text;
    if (more) { var s = document.createElement('small'); s.textContent = more; ask.append(s); }
  }
  function clear() {
    Object.keys(picks).forEach(function (id) { picks[id].remove(); });
    picks = {}; order = [];
    document.documentElement.classList.remove('first-stopped');
  }
  // list: { id, name, full, colour, x, y } in pixels, the place over his head; others: [x, y] of everybody else on the field. Who is open has to
  // be seen, so every button takes the spot near its man that covers nobody, and a line shows whose it is where that is further away.
  // runs: the play is live, so the buttons glide from picture to picture, and do not change their spot for little.
  var SIZE = 54, BODY = 16;
  var SPOTS = [[0, -26], [-36, -14], [36, -14], [-46, 18], [46, 18], [-34, -48], [34, -48], [0, -64], [-66, -8], [66, -8], [-62, 44], [62, 44], [0, 60], [-70, -50], [70, -50], [0, -100]];
  function place(all, runs, others) {
    build();
    aside(all.filter(function (o) { return o.aside; }));
    var list = all.filter(function (o) { return !o.aside; });
    var W = innerWidth, H = innerHeight, low = H - 88, top = W < H ? 160 : 112, men = list.map(function (o) { return [o.x, o.y + BODY]; });
    Object.keys(picks).forEach(function (id) { var o = all.find(function (x) { return x.id === id; }); if (!o || Boolean(o.aside) !== picks[id].classList.contains('aside')) { picks[id].remove(); delete picks[id]; } });
    function spot(o, i) { return { o: o, i: i, x: Math.max(30, Math.min(W - 30, o.x + SPOTS[i][0])), y: Math.max(top, Math.min(low, o.y + SPOTS[i][1])) }; }
    function near(x, y, p, room) { var d = room - Math.hypot(x - p[0], y - p[1]); return d > 0 ? d * d : 0; }
    var at = list.map(function (o) { var el = picks[o.id]; return spot(o, runs && el && el.spot || 0); });
    for (var turn = 0; turn < 4; turn++) {
      at.forEach(function (b, n) {
        var best = null, least = Infinity;
        SPOTS.forEach(function (s, i) {
          var c = spot(b.o, i), cost = Math.hypot(c.x - b.o.x, c.y - b.o.y) * 1.2 + (runs && i !== b.i ? 60 : 0);
          men.forEach(function (p) { cost += 3 * near(c.x, c.y, p, 41); });
          (others || []).forEach(function (p) { cost += near(c.x, c.y, [p[0], p[1] + BODY], 36); });
          at.forEach(function (x, k) { if (k !== n) cost += 4 * near(c.x, c.y, [x.x, x.y], SIZE); });
          if (cost < least) { least = cost; best = c; }
        });
        at[n] = best;
      });
    }
    at.forEach(function (p) {
      var o = p.o, el = picks[o.id];
      if (!el) {
        el = picks[o.id] = document.createElement('button');
        el.type = 'button'; el.className = 'first-pick'; el.style.setProperty('--his', o.colour);
        el.append(document.createElement('s'), document.createElement('b'));
        el.lastChild.textContent = o.name; el.setAttribute('aria-label', 'Throw to ' + o.full);
        // The press itself throws: a receiver who runs would be gone when the finger is lifted.
        el.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); if (pick) pick(o.id); });
        el.addEventListener('click', function (e) { e.stopPropagation(); if (pick) pick(o.id); });
        document.body.append(el);
      }
      if (runs && el.was) { p.x = el.was[0] + (p.x - el.was[0]) * 0.3; p.y = el.was[1] + (p.y - el.was[1]) * 0.3; }
      el.was = [p.x, p.y]; el.spot = p.i;
      el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
      var lx = o.x - p.x, ly = o.y + 12 - p.y, off = Math.hypot(lx, ly), line = el.firstChild;
      line.style.display = off < 36 ? 'none' : '';
      // From the edge of the button, so that it does not cross the letter.
      line.style.width = Math.max(0, off - 24).toFixed(1) + 'px'; line.style.transform = 'rotate(' + Math.atan2(ly, lx).toFixed(3) + 'rad) translateX(24px)';
    });
  }
  // Receivers who are not in the picture: a small button at the side where they are. A tap turns his head there.
  function aside(list) {
    [-1, 1].forEach(function (side) {
      list.filter(function (o) { return o.aside === side; }).forEach(function (o, i) {
        var el = picks[o.id];
        if (el && !el.classList.contains('aside')) { el.remove(); el = null; }
        if (!el) {
          el = picks[o.id] = document.createElement('button');
          el.type = 'button'; el.className = 'first-pick aside'; el.style.setProperty('--his', o.colour);
          el.textContent = side < 0 ? '\u2039 ' + o.name : o.name + ' \u203a';
          el.setAttribute('aria-label', 'Look at ' + o.full);
          ['pointerdown', 'click'].forEach(function (type) { el.addEventListener(type, function (e) { e.preventDefault(); e.stopPropagation(); if (pick) pick(o.id, true); }); });
          document.body.append(el);
        }
        el.style.transform = 'translate(' + (side < 0 ? 34 : innerWidth - 34) + 'px,' + (innerHeight * (innerWidth < innerHeight ? 0.6 : 0.5) + i * 50).toFixed(1) + 'px)';
      });
    });
  }
  // The five dots: what he has done so far.
  function dots(list, now) {
    build();
    [].forEach.call(count.children, function (el, i) { el.className = i < list.length ? (list[i].good ? 'good' : list[i].caught ? 'ok' : 'bad') : i === now ? 'now' : ''; });
    count.setAttribute('aria-label', 'Play ' + Math.min(now + 1, COUNT) + ' of ' + COUNT);
  }

  // ---------------------------------------------------------------- What he played
  function kept() { var k = memory || read(KEPT); return k && Array.isArray(k.reps) ? k : { style: '', date: '', reps: [] }; }
  function keep(style, rep) {
    var k = kept();
    if (k.style !== style) k = { style: style, reps: [] };
    k.date = new Date().toISOString();
    k.reps.push(rep);
    k.reps = k.reps.slice(-COUNT);
    save(k);
    return k;
  }
  // Private mode: it lasts as long as the page.
  var memory = null;
  function save(k) { memory = k; try { localStorage.setItem(KEPT, JSON.stringify(k)); } catch (e) { /* see above */ } }
  // When the page opens (before plan-gate.js counts): plays kept from another style, or counted in the drill as it was before, start
  // the five again. Not once he is through: then the score waits for his account.
  var begun = false;
  function begin(style) {
    if (begun) return;
    begun = true;
    try {
      if (localStorage.getItem('qbsense_guest_done')) return;
      var k = kept(), c = read('qbsense_guest_reps');
      if (k.style === style && k.reps.length && c && c.reps === k.reps.length) return;
      forget();
      localStorage.removeItem('qbsense_guest_reps');
    } catch (e) { /* private mode: nothing is kept */ }
  }
  // What he has played so far as a saved series, also if he signs up before the end. plan-gate.js puts it on the account of whoever
  // signs up next in this browser (claimFirst).
  function record(r) { var k = kept(), m = miss(); k.record = r; k.miss = m && { concept: m.concept, coverage: m.coverage }; save(k); }
  // The play that went worst: his next free drill is against the same defense (home-today.js).
  function miss() { return kept().reps.filter(function (r) { return !r.good; }).sort(function (a, b) { return a.score - b.score; })[0] || null; }
  function score() { var l = kept().reps; return l.length ? Math.round(l.reduce(function (s, r) { return s + r.score; }, 0) / l.length) : 0; }
  function forget() { save({ style: '', date: '', reps: [] }); }
  function end() {
    clear();
    [count, ask].forEach(function (el) { if (el) el.remove(); });
    count = ask = null;
  }

  window.QBFirst = {
    page: page, COUNT: COUNT, PLAYS: PLAYS,
    play: function (style, i) { var list = PLAYS[style] || PLAYS['11v11']; return list[Math.max(0, Math.min(list.length - 1, i))]; },

    PACE: 0.8, // plays that stop run a little slower, so that the routes can be seen
    onPick: function (f) { pick = f; },
    stopped: function () { document.documentElement.classList.add('first-stopped'); },
    css: css, say: say, place: place, clear: clear, dots: dots, end: end, kept: kept, keep: keep, record: record, miss: miss, score: score, begin: begin,
  };
})();
