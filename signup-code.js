// The "Referral code" box on the sign-up form (index.html): a code from an ambassador or a friend. It may stay empty.
// The code is kept where a link with ?ref=CODE keeps it (qbsense_ref); referral.js sends it to the server as soon as the
// account is made, with Google too. A code that was typed is checked first, so that a typing mistake is not lost.
(function () {
  'use strict';
  var KEY = 'qbsense_ref', box = document.getElementById('signupCode'), note = document.getElementById('signupCodeNote');
  if (!box || !note) return;
  var WRONG = 'That code is not right. Check it, or leave it empty.';
  var clean = function (text) { return String(text || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  function say(text, good) { note.textContent = text; note.style.color = good ? '#86EFAC' : '#FCA5A5'; note.hidden = !text; }
  function keep(code) { try { if (code) localStorage.setItem(KEY, JSON.stringify({ code: code, at: Date.now() })); else localStorage.removeItem(KEY); } catch (e) { /* storage blocked */ } }
  function kept() { try { var s = JSON.parse(localStorage.getItem(KEY)); return s && Date.now() - s.at < 30 * 864e5 ? clean(s.code) : ''; } catch (e) { return ''; } }

  // From a link: shown, not asked about again.
  function fill() { if (!typed) box.value = kept(); }
  var typed = false, asked = {}, last = '';
  fill();
  window.addEventListener('pageshow', fill);

  // true: go on (right, empty, or the server did not answer: it checks again after the sign-up). false: wrong.
  function check(code) {
    if (!code) return Promise.resolve(true);
    if (code.length < 3 || code.length > 20) return Promise.resolve(false);
    if (!asked[code]) {
      var stop = window.AbortController ? new AbortController() : null;
      if (stop) setTimeout(function () { stop.abort(); }, 5000);
      asked[code] = fetch('/api/referral', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'check', code: code }), signal: stop ? stop.signal : undefined })
        .then(function (answer) { if (answer.ok) return true; if (answer.status === 404) return false; throw new Error(answer.status); })
        .catch(function () { delete asked[code]; return null; });
    }
    return asked[code];
  }
  function take() {
    var code = last = clean(box.value);
    keep(code);
    return check(code).then(function (right) {
      if (code !== last) return right !== false; // typed on meanwhile
      if (right === false) keep('');
      say(right === false ? WRONG : right && code ? 'Code added.' : '', right !== false);
      window.dispatchEvent(new Event('qbref')); // the yellow line above the form: an ambassador's code has its own discount (plan-gate.js)
      return right !== false;
    });
  }
  box.addEventListener('input', function () { typed = true; say(''); last = clean(box.value); keep(last); });
  box.addEventListener('change', take);

  // Asked by the sign-up button: may the account be made?
  window.qbCodeFine = function () {
    if (!typed) return Promise.resolve(true);
    return take().then(function (fine) { if (!fine) box.focus(); return fine; });
  };
  // Asked by the Google button, whose window must open at once: is it known to be wrong?
  window.qbCodeWrong = function () { return typed && !note.hidden && note.textContent === WRONG; };
})();
