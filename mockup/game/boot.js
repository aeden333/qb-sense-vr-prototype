// Added for the app mockup: what the site's pages find in the address bar and in the browser, given by the app.
// The page is one of the site's drills; its settings come after the #, and its links open screens of the app.
var qbSearch = '?' + location.hash.slice(1), qbPath = '/' + qbPage + '.html';
var qbTop = !/[?&]drive=/.test(qbSearch);
var qbGuest = /[?&]guest=/.test(qbSearch);
var qbDaily = /[?&]daily=/.test(qbSearch); // Today's 5 minutes: the plays change by themselves (read-throw.html, play-pick.js)
window.qbApp = true; // as inside the site's own app: no "add to home screen", the page already fills the screen
// Beside the notes, on a computer, the app is still a phone: in the drills with a throw the mouse is its finger (drag to look,
// click a receiver to throw to him). The weekly challenge, Blitz and Pocket Pressure stay as the site has them on a computer.
(function () {
  var media = window.matchMedia.bind(window), computer = '(hover: hover) and (pointer: fine)';
  if (!media(computer).matches || /[?&]challenge=/.test(qbSearch) || !/^(read-throw|twominute-sim|game-scenarios|redzone-sim)$/.test(qbPage)) return;
  // The 3D view knows a phone by its size; it keeps the picture quality of the computer (realism.js).
  window.matchMedia = function (query) { return media(query === computer ? 'not all' : qbPage !== 'read-throw' && /^\(pointer: ?coarse\)$/.test(query) ? 'all' : query); };
  var kind = Object.getOwnPropertyDescriptor(PointerEvent.prototype, 'pointerType').get;
  Object.defineProperty(PointerEvent.prototype, 'pointerType', { configurable: true, get: function () { var type = kind.call(this); return type === 'mouse' ? 'touch' : type; } });
  // A finger that does not press is not there.
  addEventListener('pointermove', function (event) { if (!event.buttons && kind.call(event) === 'mouse') event.stopImmediatePropagation(); }, true);
})();
// The results, settings and plays the drills share. The app holds them, so they last while it is open. A guest starts afresh.
(function () {
  var kept = null, lang;
  try { for (var w = window; w !== w.parent && !kept; w = w.parent) kept = w.parent.qbStore || null; } catch (error) { /* not reachable: this page only */ }
  lang = kept && kept.local.qbsense_lang || 'en';
  if (qbGuest || !kept) kept = { local: {}, session: {} };
  kept.local.qbsense_lang = lang; // the language of the app, not the one of the browser (lang.js)
  window.qbStore = kept;
  function store(m) {
    return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; },
      clear: function () { Object.keys(m).forEach(function (k) { delete m[k]; }); }, key: function (i) { return Object.keys(m)[i] || null; }, get length() { return Object.keys(m).length; } };
  }
  [['localStorage', kept.local], ['sessionStorage', kept.session]].forEach(function (pair) {
    try { Object.defineProperty(window, pair[0], { value: store(pair[1]), configurable: true }); } catch (error) { /* the browser's own */ }
  });
})();
// Signed in, with every drill open. The guest mode sets its own (guest.js).
if (!qbGuest) window.qbAccount = { uid: 'mockup', email: '', plan: 'team' };
// A link to another drill opens it; any other page of the site is a screen of the app.
function qbGo(address) {
  var url = String(address).replace(/^\/+/, ''), hash = url.split('#')[1] || '', drill = /^([a-z0-9-]+)\.html(?:\?([^#]*))?/.exec(url);
  if (drill && !/^(index|landing|login|playbook)$/.test(drill[1])) parent.postMessage({ qbGame: 'open', page: drill[1], params: drill[2] || '' }, '*');
  else parent.postMessage({ qbGame: hash === 'signup' ? 'signup' : 'leave', tab: drill && drill[1] === 'playbook' ? 'playbook' : hash }, '*');
}
document.addEventListener('click', function (event) {
  var link = event.target instanceof Element && event.target.closest('a[href]');
  if (!link || event.defaultPrevented || link.hasAttribute('download')) return;
  var to = link.getAttribute('href');
  if (to.charAt(0) === '#' || /^(blob|https?|mailto|sms):/.test(to)) return;
  event.preventDefault();
  qbGo(to);
});
addEventListener('qbrepdone', function () { parent.postMessage({ qbGame: 'rep' }, '*'); });
// A drill is started with the first tap or key in it, or with the first snap of its 3D view: then it is one of the free drills.
// The same rule as on the site (plan-gate.js, countOnFirstPlay). Looking at a drill costs nothing.
(function () {
  if (!qbTop || qbGuest) return;
  var told = false;
  function tell() { if (!told) { told = true; parent.postMessage({ qbGame: 'start' }, '*'); } }
  function input(event) {
    if (event.target instanceof Element && event.target.closest('a, .qb-howto, #howTo')) return;
    if (event.type === 'keydown' && ['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape'].indexOf(event.key) >= 0) return;
    tell();
  }
  addEventListener('pointerdown', input, true);
  addEventListener('keydown', input, true);
  addEventListener('message', function (event) { if (event.source !== parent && event.data && event.data.source === 'qb3d' && event.data.type === 'snapped') tell(); });
})();
// One of the player's own plays, asked for on its page of the app (mine=0 is the first).
addEventListener('qbready', function () {
  var k = new URLSearchParams(qbSearch).get('mine'), menu = document.getElementById('conceptPick');
  if (k === null || !menu) return;
  menu.value = 'mine:' + Number(k);
  menu.dispatchEvent(new Event('change'));
});
