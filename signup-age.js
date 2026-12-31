// "Birth month and year" on the sign-up form (index.html), once after a first sign-in with Google from the "Log in" tab, and
// once for every account made before the question existed.
// US law (COPPA) does not allow accounts for children under 13 without a checked parent; from 13 to 17 a parent has to say
// yes first (terms.html, section 2).
//  - The question does not say which age is needed, and after a "too young" answer this browser cannot try again for a day.
//  - Only the month is known, not the day, so the birthday month still counts as the younger age.
//  - The birth month stays on this page: it is not saved and not sent anywhere. Of an older account only "13 or older",
//    "13 to 17, a parent said yes" or "under 13" is sent (api/legal.js).
(function () {
  'use strict';
  var spot = document.getElementById('signupAge');
  if (!spot) return;
  var WAIT = 'qbsense_signup_wait', DAY = 864e5;
  var NO = 'Sorry, you can’t make an account right now. Questions? Write to hello@qbsense.com.';
  var css = document.createElement('style');
  css.textContent = '.qb-age{border:0;margin:0 0 14px;padding:0;min-width:0}'
    + '.qb-age legend{padding:0;margin-bottom:7px;font-size:11px;font-weight:900;letter-spacing:.09em;text-transform:uppercase;color:var(--muted)}'
    + '.qb-age-row{display:grid;grid-template-columns:3fr 2fr;gap:10px}'
    + '.qb-age select{width:100%;min-width:0;padding:14px 12px;border:1px solid var(--border);border-radius:12px;font:inherit;font-size:16px;background:var(--panel);color:var(--chalk);box-sizing:border-box}'
    + '.qb-age-ok{display:flex;gap:10px;align-items:flex-start;margin-top:12px;font-size:14px;line-height:1.4;font-weight:700;color:var(--chalk);text-align:left;cursor:pointer}'
    + '.qb-age-ok[hidden]{display:none}.qb-age-ok input{flex:none;width:22px;height:22px;margin:0;accent-color:#2EC4E6}'
    + '.qb-age-note{margin:8px 0 0;font-size:13px;font-weight:800;color:#FCA5A5}'
    + '#qbAgeWin{width:min(400px,calc(100% - 32px));box-sizing:border-box;padding:24px 22px;border:1px solid var(--border);border-radius:18px;background:var(--panel);color:var(--chalk)}'
    + '#qbAgeWin [hidden]{display:none}#qbAgeWin .qb-age-why{margin:-6px 0 16px;font-size:14px;line-height:1.45;color:var(--muted)}#qbAgeWin .qb-age-gone{margin:0 0 16px;font-size:16px;line-height:1.5;font-weight:600}#qbAgeWin .qb-age-chosen{margin:0 0 14px;font-size:24px;font-weight:900}#qbAgeWin button.quiet{width:100%;margin-top:10px;padding:14px;border-radius:12px;font-size:15px;font-weight:800;cursor:pointer;background:transparent;border:1px solid var(--border);color:var(--chalk)}'
    + '#qbAgeWin::backdrop{background:rgba(4,9,18,.88)}#qbAgeWin h2{margin:0 0 16px;font-size:22px;font-weight:900}'
    + '#qbAgeWin button:not(.quiet){width:100%;margin-top:6px;padding:15px;border:0;border-radius:12px;background:linear-gradient(135deg,#0C4660,#166534);color:#fff;font-size:15px;font-weight:900;letter-spacing:.05em;text-transform:uppercase;cursor:pointer}';
  document.head.append(css);

  function el(tag, props) { return Object.assign(document.createElement(tag), props || {}); }
  function waiting() { try { return Date.now() - Number(localStorage.getItem(WAIT) || 0) < DAY; } catch (e) { return false; } }
  function tooYoung() {
    try { localStorage.setItem(WAIT, String(Date.now())); } catch (e) { /* storage blocked */ }
    if (window.qbNoAnalytics) window.qbNoAnalytics(); // analytics.js: no statistics about a child
  }
  // Full months since the birth month. More than 156: surely 13. More than 216: surely 18.
  function months(year, month) { var now = new Date(); return (now.getFullYear() - year) * 12 + now.getMonth() - month; }

  // The question. check(): 'ok', 'young', or '' (something is missing, and the player is told what).
  // older: the account exists already. A "too young" from somebody else on this device does not count for it, and the
  // player first sees the chosen month again, because the wrong one would delete everything.
  function question(older) {
    var box = el('fieldset', { className: 'qb-age' }), row = el('div', { className: 'qb-age-row' });
    var month = el('select'), year = el('select'), names, now = new Date().getFullYear();
    month.setAttribute('aria-label', 'Birth month'); year.setAttribute('aria-label', 'Birth year');
    month.append(el('option', { value: '', textContent: 'Month' })); year.append(el('option', { value: '', textContent: 'Year' }));
    try { names = new Intl.DateTimeFormat((window.qbLang && window.qbLang.tag) || 'en', { month: 'long', timeZone: 'UTC' }); } catch (e) { names = null; }
    for (var m = 0; m < 12; m++) {
      var o = el('option', { value: String(m), textContent: names ? names.format(new Date(Date.UTC(2020, m, 15))) : String(m + 1) });
      o.setAttribute('translate', 'no'); month.append(o);
    }
    for (var y = now; y > now - 100; y--) year.append(el('option', { value: String(y), textContent: String(y) }));
    var ok = el('label', { className: 'qb-age-ok', hidden: true }), tick = el('input', { type: 'checkbox' });
    ok.append(tick, el('span', { textContent: 'My parent or guardian said I can use QB Sense.' }));
    var note = el('p', { className: 'qb-age-note', hidden: true }); note.setAttribute('role', 'status');
    function say(text) { note.textContent = text; note.hidden = !text; }
    function age() { return month.value && year.value ? months(+year.value, +month.value) : null; }
    function changed() { var a = age(); say(''); ok.hidden = !(a !== null && a > 156 && a <= 216); if (ok.hidden) tick.checked = false; }
    month.addEventListener('change', changed); year.addEventListener('change', changed); tick.addEventListener('change', function () { say(''); });
    row.append(month, year); box.append(el('legend', { textContent: 'Birth month and year' }), row, ok, note);
    return {
      box: box,
      chosen: function () { return month.selectedOptions[0].textContent + ' ' + year.value; },
      teen: function () { return !ok.hidden; },
      check: function (hint) {
        if (!older && waiting()) { say(NO); return 'young'; }
        var a = age();
        if (a === null) { say(hint || 'Choose your birth month and year.'); (month.value ? year : month).focus(); return ''; }
        if (a <= 156) { if (!older) { tooYoung(); say(NO); } return 'young'; }
        if (a <= 216 && !tick.checked) { say('Ask your parent or guardian first, then tick the box.'); tick.focus(); return ''; }
        return 'ok';
      },
    };
  }

  var form = question();
  spot.replaceWith(form.box);
  // Asked by the sign-up button and by the Google button on the "Sign up" tab: may an account be made?
  window.qbAgeFine = function (google) { return form.check(google && 'Choose your birth month and year. Already have an account? Tap Log in.') === 'ok'; };
  // A new account made with Google from the "Log in" tab: asked right after. Ends with 'ok' or 'young'.
  window.qbAgeAsk = function () {
    return new Promise(function (done) {
      if (waiting()) return done('young');
      var ask = question(), go = el('button', { type: 'button', textContent: 'Continue' }), win = el('dialog', { id: 'qbAgeWin' });
      win.setAttribute('aria-label', 'One last question');
      win.append(el('h2', { textContent: 'One last question' }), ask.box, go);
      win.addEventListener('cancel', function (e) { e.preventDefault(); });
      win.addEventListener('close', function () { if (win.isConnected) win.showModal(); }); // Escape twice does not skip it
      go.addEventListener('click', function () { var answer = ask.check(); if (!answer) return; win.remove(); done(answer); });
      document.body.append(win); win.showModal();
    });
  };
  // An older account. Ends with 'ok', 'parent' (13 to 17, and a parent said yes) or 'young'.
  window.qbAgeAskOlder = function () {
    return new Promise(function (done) {
      var ask = question(true), win = el('dialog', { id: 'qbAgeWin' }), answer = '';
      var why = el('p', { className: 'qb-age-why', textContent: 'We ask every player once. We do not save your birthday.' });
      var go = el('button', { type: 'button', textContent: 'Continue' }), back = el('button', { type: 'button', className: 'quiet', textContent: 'Change it', hidden: true });
      var head = el('h2', { textContent: 'When were you born?' }), chosen = el('p', { className: 'qb-age-chosen', hidden: true });
      chosen.setAttribute('translate', 'no');
      win.setAttribute('aria-label', 'When were you born?');
      win.append(head, why, ask.box, chosen, go, back);
      function step(sure) {
        head.textContent = sure ? 'Is this right?' : 'When were you born?';
        go.textContent = sure ? 'Yes, that is right' : 'Continue';
        why.hidden = ask.box.hidden = sure; chosen.hidden = back.hidden = !sure;
      }
      win.addEventListener('cancel', function (e) { e.preventDefault(); });
      win.addEventListener('close', function () { if (win.isConnected) win.showModal(); });
      back.addEventListener('click', function () { answer = ''; step(false); });
      go.addEventListener('click', function () {
        if (!answer) { answer = ask.check(); if (answer) { chosen.textContent = ask.chosen(); step(true); } return; }
        if (answer === 'young') tooYoung();
        win.remove(); done(answer === 'ok' && ask.teen() ? 'parent' : answer);
      });
      document.body.append(win); win.showModal();
    });
  };
  window.qbAgeNo = NO;
  // Said in a window of its own: on a phone the message on the log-in form lies far down, or behind another window.
  window.qbAgeSorry = function () {
    document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); });
    var win = el('dialog', { id: 'qbAgeWin' }), ok = el('button', { type: 'button', textContent: 'OK' });
    win.setAttribute('aria-label', 'Your account');
    win.append(el('p', { className: 'qb-age-gone', textContent: GONE }), ok);
    ok.addEventListener('click', function () { win.remove(); });
    document.body.append(win); win.showModal();
  };
  var GONE = 'Sorry, you can’t use QB Sense right now. We delete this account and everything saved in it. If a package was paid for, we give the money back. Questions? Write to hello@qbsense.com.';
})();
