// How a 3D drill works, on a card of its own: it opens once, before the first rep, and again from "How it works" next to
// the drill's settings. So no instructions lie over the field while the defense is being read.
//   QBHowTo.once('blitz-3d', element)   shows a copy of the element, only if this drill's card was never closed here
//   QBHowTo.show('blitz-3d', element)   shows it always
// A list of elements makes a card of several pages, with "Next" in between.
// The card's title is the element's data-title, or "How it works". How to throw on a phone has a card with pictures (throw-lesson.js).
// Read & Throw and the drives have their controls on the Call the play screen (play-pick.js); they use this card when
// that screen does not come up first (a guest's first rep, a concept picked by hand). Below that screen and the free-drill note of plan-gate.js,
// which also leaves a tap on this card out when it counts free drills.
(function () {
  'use strict';
  if (window.QBHowTo) return;
  var KEY = 'qbsense_howto_', open = null;

  function css() {
    if (document.getElementById('qbHowStyle')) return;
    var style = document.createElement('style');
    style.id = 'qbHowStyle';
    style.textContent = '.qb-howto{position:fixed;inset:0;z-index:2147481900;display:grid;place-items:center;padding:20px;overflow-y:auto;outline:none;color:#fff;font-family:system-ui,-apple-system,"Segoe UI",Arial,sans-serif;'
      + 'background:radial-gradient(ellipse 80% 60% at 50% 0%,rgba(250,204,21,.10),transparent 60%),linear-gradient(180deg,#0B1A30 0%,#070F1E 100%)}'
      + '.qb-howto>div{width:min(560px,100%);text-align:center}'
      + '.qb-howto h2{margin:0 0 14px;font-size:30px;line-height:1.2;font-weight:800;letter-spacing:-.01em;text-transform:none;color:#fff}'
      + '.qb-howto .qb-howto-text{margin:0 0 24px;color:#CBD5E1;font-size:17px;line-height:1.6;text-wrap:pretty}'
      + '.qb-howto .qb-howto-text b{color:#FACC15}'
      + '.qb-howto button{min-width:180px;min-height:50px;padding:12px 26px;border:0;border-radius:12px;background:#F59E0B;color:#0A1628;font:800 18px/1.2 system-ui,Arial,sans-serif;text-transform:none;letter-spacing:0;cursor:pointer}'
      + '.qb-howto button:hover{background:#FBBF24}.qb-howto button:focus-visible{outline:3px solid #fff;outline-offset:3px}'
      + '@media (max-height:460px){.qb-howto{padding:12px 20px}.qb-howto>div{width:min(680px,100%)}.qb-howto h2{font-size:22px;margin-bottom:8px}.qb-howto .qb-howto-text{font-size:14.5px;line-height:1.45;margin-bottom:14px}.qb-howto button{min-height:44px;font-size:16px}}';
    document.head.appendChild(style);
  }
  function seen(name) { try { return Boolean(localStorage.getItem(KEY + name)); } catch (error) { return false; } }
  function close() {
    if (!open) return;
    try { localStorage.setItem(KEY + open.name, '1'); } catch (error) {}
    window.removeEventListener('keydown', open.keys, true);
    window.removeEventListener('blur', open.back);
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (type) { document.removeEventListener(type, open.place); });
    open.cover.remove();
    open = null;
  }
  function show(name, element) {
    var pages = [].concat(element || []), page = 0;
    if (!pages.length || open) return;
    css();
    var cover = document.createElement('div'), inner = document.createElement('div'), title = document.createElement('h2');
    var text = document.createElement('div'), ok = document.createElement('button');
    cover.className = 'qb-howto';
    cover.setAttribute('role', 'dialog');
    cover.setAttribute('aria-modal', 'true');
    text.className = 'qb-howto-text';
    var fill = function () {
      title.textContent = pages[page].getAttribute('data-title') || 'How it works';
      cover.setAttribute('aria-label', title.textContent);
      text.textContent = '';
      Array.prototype.forEach.call(pages[page].childNodes, function (node) { text.append(node.cloneNode(true)); });
      Array.prototype.forEach.call(text.querySelectorAll('[id]'), function (part) { part.removeAttribute('id'); });
      ok.textContent = page < pages.length - 1 ? 'Next' : 'Got it';
      cover.scrollTop = 0;
    };
    var next = function () { if (page < pages.length - 1) { page += 1; fill(); } else close(); };
    fill();
    ok.type = 'button';
    ok.addEventListener('click', next);
    inner.append(title, text, ok);
    cover.append(inner);
    // In full screen only the full-screen element is shown, so the card goes inside it and moves with it.
    var focus = function () { try { cover.focus({ preventScroll: true }); } catch (error) { cover.focus(); } };
    var place = function () {
      var full = document.fullscreenElement || document.webkitFullscreenElement, target = full && full.tagName !== 'IFRAME' ? full : document.body;
      if (cover.parentNode !== target) { target.append(cover); focus(); }
    };
    // A 3D view inside the drill takes the keys when it gets the focus: the card takes it back.
    var back = function () { setTimeout(function () { if (open && document.activeElement && document.activeElement.tagName === 'IFRAME') focus(); }, 0); };
    cover.tabIndex = -1;
    place();
    // While the card is up the drill takes no keys: Space would start the rep underneath.
    var keys = function (event) {
      // Another card is on top and has the keys. (The turn-your-phone screen stays in the page, hidden, once the phone is turned.)
      if ([].some.call(document.querySelectorAll('.qb-lock,.qb-rotate,.qb-home'), function (card) { return card.getClientRects().length; })) return;
      if (event.key === 'Tab' || event.ctrlKey || event.metaKey || event.altKey) { event.stopImmediatePropagation(); return; }
      if (event.target instanceof Element && event.target.closest('a')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat && (event.key === ' ' || event.key === 'Enter' || event.key === 'Escape')) next();
    };
    window.addEventListener('keydown', keys, true);
    window.addEventListener('blur', back);
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (type) { document.addEventListener(type, place); });
    open = { name: name, cover: cover, keys: keys, place: place, back: back };
    focus();
  }
  window.QBHowTo = { show: show, once: function (name, element) { if (window.self === window.top && !seen(name)) show(name, element); }, isOpen: function () { return Boolean(open); } };
})();
