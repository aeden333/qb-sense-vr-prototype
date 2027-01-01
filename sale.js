// The look of the first-month offer (api/offer.js), the same on every page: landing.html, index.html (through
// plan-gate.js and pricing-checkout.js), parents.html and the cards after a free drill.
//
// This file never asks for the offer itself and never decides who sees it. The page does, and hands over what
// /api/offer answered: { percent, limit, left }. So the number of spots is always the real one from Stripe, and
// without an offer nothing is shown. The discount that comes with an ambassador's code has no limit and no spots.
//
//   qbSale.bar(offer, { href, click })   the bar at the top of a page
//   qbSale.line(offer)                   a yellow box for a card
//   qbSale.price(element, plan, offer)   "$30 $15 first month" in place of a price; offer null puts the old price back
//   qbSale.popup(offer, { go, extra })   the pop-up on the Home tab
//   qbSale.balls(offer)                  one football per spot: the ones left are filled
//   qbSale.from()                        the address to ask for a visitor without an account (landing.html, parents.html)
//
// Keep it true: "first month" and "monthly" stay in the texts, no countdown (the offer has no end date), and no
// number of trial days (it changes). New texts need a pair in lang/es.js, fr.js and de.js.
(function () {
  'use strict';
  if (window.qbSale) return;
  var PRICE = { starter: 20, pro: 30 }, NAME = { starter: 'Rookie', pro: 'Varsity' };

  var CSS = '.qbs-bar{position:relative;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:8px 22px;width:100%;overflow:hidden;' +
      'padding:11px 18px;background:linear-gradient(100deg,#FFDF5E,#FACC15 45%,#F7A92B);color:#0A1628;text-decoration:none;text-align:left;cursor:pointer;' +
      'font:600 16px/1.25 Barlow,"Segoe UI",Arial,sans-serif;border:0;letter-spacing:0;text-transform:none}' +
    '.qbs-bar *,.qbs-line *,.qbs-pop *{box-sizing:border-box}' +
    '.qbs-big{font:800 27px/1 "Barlow Condensed","Arial Narrow",Arial,sans-serif;text-transform:uppercase;letter-spacing:.01em}' +
    '.qbs-text{display:flex;flex-wrap:wrap;align-items:center;gap:3px 22px;min-width:0}' +
    '.qbs-info{display:flex;flex-wrap:wrap;align-items:center;gap:2px 14px}' +
    '.qbs-spots{display:inline-flex;align-items:center;gap:8px;font-weight:700;white-space:nowrap}' +
    '.qbs-balls{display:inline-flex;gap:3px}.qbs-balls svg{display:block;width:15px;height:15px}' +
    '.qbs-go{flex:none;padding:10px 17px;border-radius:10px;background:#0A1628;color:#FACC15;font-weight:700;white-space:nowrap;transition:transform .15s}' +
    '.qbs-bar:hover .qbs-go{transform:scale(1.04)}.qbs-bar:focus-visible{outline:3px solid #0A1628;outline-offset:-5px}' +
    // A slow shine across the bar, now and then.
    '.qbs-bar::after,.qbs-shine::after{content:"";position:absolute;top:0;bottom:0;left:0;width:90px;background:linear-gradient(100deg,transparent,rgba(255,255,255,.5),transparent);transform:translateX(-120px);animation:qbs-shine 7s ease-in-out 1.2s infinite;pointer-events:none}' +
    '@keyframes qbs-shine{0%{transform:translateX(-120px)}22%,100%{transform:translateX(calc(100vw + 120px))}}' +
    '.qbs-bar.qbs-round{border-radius:14px;margin:0 0 16px}.qbs-bar.qbs-stick{position:sticky;top:0;z-index:40;box-shadow:0 6px 22px rgba(0,0,0,.28)}' +
    '@media (max-width:760px){.qbs-bar{justify-content:space-between;gap:10px;padding:9px 12px 9px 14px;font-size:14.5px}.qbs-bar .qbs-big{font-size:clamp(18px,5.4vw,26px);width:100%}.qbs-go{padding:10px 12px}}' +
    // On a phone: two lines, so that "Play a drill now" stays on the first screen of the landing page. The prices are on the cards.
    '@media (max-width:560px){.qbs-bar .qbs-balls,.qbs-bar .qbs-deal{display:none}.qbs-bar .qbs-spots{white-space:normal}}' +
    // A phone held sideways has no height to give away: there the bar scrolls off with the page.
    '@media (max-height:480px){.qbs-bar.qbs-stick{position:relative;z-index:6}}' +
    '.qbs-line{display:block;margin:14px 0 16px;padding:12px 14px;border-radius:12px;background:linear-gradient(100deg,#FFDF5E,#FACC15 45%,#F7A92B);color:#0A1628;text-align:center;font:600 15px/1.35 Barlow,"Segoe UI",Arial,sans-serif}' +
    '.qbs-line .qbs-big{display:block;margin-bottom:3px;font-size:23px}.qbs-line .qbs-info{justify-content:center}.qbs-line .qbs-spots{flex-wrap:wrap;justify-content:center;gap:2px 8px;margin-top:3px;white-space:normal}' +
    '@media (max-height:480px){.qbs-line{margin:6px 0 8px;padding:6px 10px}.qbs-line .qbs-big{display:inline;margin:0 10px 0 0;font-size:20px}.qbs-line .qbs-info{display:inline-flex}.qbs-line .qbs-balls,.qbs-line .qbs-deal{display:none}}' +
    '.qbs-was{opacity:.6;font-size:.6em;font-weight:700;text-decoration-thickness:.09em;margin-right:.08em}.qbs-unit{display:inline-block;margin-left:.45em;line-height:1.3;white-space:nowrap}' +
    // The tab or link that leads to the prices.
    '[data-sale]::after{content:attr(data-sale);display:inline-block;margin-left:7px;padding:2px 7px;border-radius:999px;background:#FACC15;color:#0A1628;font-size:.8em;font-weight:800;line-height:1.3;letter-spacing:0}' +
    // The pop-up.
    '.qbs-veil{position:fixed;inset:0;z-index:2147482400;display:flex;overflow:auto;padding:16px;background:rgba(4,9,18,.78);animation:qbs-in .25s ease-out}' +
    '.qbs-pop{position:relative;margin:auto;width:100%;max-width:400px;overflow:hidden;padding:30px 24px 20px;border-radius:24px;border:2px solid #FACC15;text-align:center;color:#F4F1EA;' +
      'background:radial-gradient(ellipse 100% 60% at 50% 0,rgba(250,204,21,.3),transparent 72%),linear-gradient(180deg,#16233F,#0A1628);box-shadow:0 30px 80px rgba(0,0,0,.6);font:500 16px/1.45 Barlow,"Segoe UI",Arial,sans-serif;animation:qbs-up .35s cubic-bezier(.2,.9,.3,1.2)}' +
    '.qbs-pop h2{margin:0;color:#FACC15;font:800 88px/.82 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:-.01em;text-transform:uppercase}' +
    '.qbs-pop h2 small{display:block;margin-top:12px;color:#F4F1EA;font-size:30px;line-height:1;letter-spacing:.01em}' +
    '.qbs-deals{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:20px 0 16px}' +
    '.qbs-deals div{padding:12px 6px 11px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14)}' +
    '.qbs-deals b{display:block;font-size:15px;color:#B9C6D9;font-weight:600}.qbs-deals span{display:block;font:800 40px/1.05 "Barlow Condensed","Arial Narrow",Arial,sans-serif;color:#fff}' +
    '.qbs-deals i{display:block;font-style:normal;font-size:13px;color:#B9C6D9}' +
    '.qbs-pop .qbs-spots{flex-direction:column;gap:7px;margin-bottom:16px;color:#FACC15;font-size:17px}.qbs-pop .qbs-balls{gap:5px}.qbs-pop .qbs-balls svg{width:23px;height:23px}' +
    '.qbs-pop .qbs-main{display:block;width:100%;min-height:54px;border:0;border-radius:14px;background:#FACC15;color:#0A1628;font:700 19px/1.2 Barlow,"Segoe UI",Arial,sans-serif;cursor:pointer}' +
    '.qbs-pop p{margin:12px 0 0;color:#A9B8CE;font-size:13px;line-height:1.45}' +
    '.qbs-pop .qbs-later{margin-top:6px;padding:10px;border:0;background:none;color:#B9C6D9;font:600 15px/1.2 Barlow,"Segoe UI",Arial,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}' +
    '.qbs-pop .qbs-x{position:absolute;top:8px;right:8px;width:44px;height:44px;border:0;border-radius:50%;background:none;color:#B9C6D9;font:400 28px/1 Arial,sans-serif;cursor:pointer}' +
    '.qbs-pop:focus{outline:0}.qbs-pop button:focus-visible{outline:3px solid #fff;outline-offset:2px}' +
    '@media (max-height:480px){.qbs-pop{max-width:640px;padding:16px 20px 12px}.qbs-pop h2{font-size:46px}.qbs-pop h2 small{display:inline;margin:0 0 0 10px;font-size:28px}.qbs-deals{margin:10px 0}.qbs-pop .qbs-spots{flex-direction:row;margin-bottom:10px}.qbs-pop .qbs-main{min-height:46px}}' +
    '@media (max-width:360px){.qbs-go{padding:9px 10px;font-size:13px}.qbs-pop{padding:28px 16px 18px}.qbs-pop .qbs-balls svg{width:20px;height:20px}}' +
    '@keyframes qbs-in{from{opacity:0}}@keyframes qbs-up{from{transform:translateY(26px) scale(.96);opacity:0}}' +
    '@media (prefers-reduced-motion:reduce){.qbs-bar::after,.qbs-shine::after{display:none}.qbs-veil,.qbs-pop{animation:none}.qbs-go{transition:none}}';
  var styled = false;
  function style() {
    if (styled) return;
    styled = true;
    var sheet = document.createElement('style');
    sheet.textContent = CSS;
    document.head.appendChild(sheet);
  }

  function el(tag, name, text) {
    var e = document.createElement(tag);
    if (name) e.className = name;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function cut(plan, offer) { var n = PRICE[plan] * (100 - offer.percent) / 100; return n % 1 ? n.toFixed(2) : String(n); }
  function title(offer) { return offer.percent + '% off your first month'; }
  function was(plan) { var s = el('s', 'qbs-was', '$' + PRICE[plan]); return s; }

  function balls(offer) {
    style();
    var row = el('span', 'qbs-balls'), svg = '';
    row.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < Math.min(offer.limit, 20); i++) {
      var left = i < offer.left;
      svg += '<svg viewBox="0 0 24 24"><g transform="rotate(-40 12 12)"><path d="M1.5 12C5 5.6 8.6 4.6 12 4.6S19 5.6 22.5 12C19 18.4 15.4 19.4 12 19.4S5 18.4 1.5 12Z" ' +
        (left ? 'fill="#8A3F16" stroke="#fff" stroke-width="1.6"/><path d="M8 12h8M9.6 10.3v3.4M12 10.3v3.4M14.4 10.3v3.4" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>'
          : 'fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="1.6" stroke-dasharray="3 2.4"/>') + '</g></svg>';
    }
    row.innerHTML = svg;
    return row;
  }
  function spots(offer) {
    var box = el('span', 'qbs-spots');
    if (!offer.limit) { box.append(el('span', '', 'With your referral code')); return box; }
    box.append(balls(offer), el('span', '', offer.left + ' of ' + offer.limit + ' spots left'));
    return box;
  }
  // With the code of the link (?ref=CODE), or the one referral.js kept from an earlier visit (30 days).
  function from() {
    var code = new URLSearchParams(location.search).get('ref') || '';
    try {
      var kept = JSON.parse(localStorage.getItem('qbsense_ref') || 'null');
      if (!code && kept && Date.now() - (kept.at || 0) < 30 * 24 * 3600 * 1000) code = String(kept.code || '');
    } catch (error) {}
    code = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return '/api/offer' + (code ? '?ref=' + code : '');
  }
  function info(offer) {
    var box = el('span', 'qbs-info');
    box.append(el('span', 'qbs-deal', 'Varsity for $' + cut('pro', offer) + ' instead of $' + PRICE.pro), spots(offer));
    return box;
  }

  function bar(offer, how) {
    style();
    var link = el(how.href ? 'a' : 'button', 'qbs-bar'), text = el('span', 'qbs-text');
    if (how.href) link.href = how.href; else link.type = 'button';
    text.append(el('span', 'qbs-big', title(offer)), info(offer));
    link.append(text, el('span', 'qbs-go', 'Get the deal'));
    if (how.click) link.addEventListener('click', how.click);
    return link;
  }

  function line(offer) {
    style();
    var box = el('div', 'qbs-line');
    box.append(el('span', 'qbs-big', title(offer)), info(offer));
    return box;
  }

  function price(element, plan, offer) {
    if (!element || !PRICE[plan]) return;
    if (element.qbSaleWas === undefined) element.qbSaleWas = element.innerHTML;
    if (!offer) { if (element.innerHTML !== element.qbSaleWas) element.innerHTML = element.qbSaleWas; return; }
    style();
    var unit = element.querySelector('small') ? 'small' : 'span';
    element.textContent = '';
    element.append(was(plan), ' $' + cut(plan, offer), el(unit, 'qbs-unit', ' first month'));
  }

  // go: the main button. extra: more elements under it (plan-gate.js: "Show my parent"). closed: called with how it was closed.
  function popup(offer, how) {
    style();
    if (document.querySelector('.qbs-veil')) return null;
    var veil = el('div', 'qbs-veil'), card = el('div', 'qbs-pop'), head = el('h2', '', offer.percent + '%'), deals = el('div', 'qbs-deals');
    var x = el('button', 'qbs-x', '×'), main = el('button', 'qbs-main', 'Get the deal'), later = el('button', 'qbs-later', 'Not now'), before = document.activeElement;
    veil.setAttribute('role', 'dialog');
    veil.setAttribute('aria-modal', 'true');
    head.id = 'qbSaleTitle';
    veil.setAttribute('aria-labelledby', head.id);
    x.setAttribute('aria-label', 'Close');
    [x, main, later].forEach(function (b) { b.type = 'button'; });
    head.append(el('small', '', 'off your first month'));
    ['starter', 'pro'].forEach(function (plan) {
      var box = el('div'), amount = el('span');
      amount.append(was(plan), ' $' + cut(plan, offer));
      box.append(el('b', '', NAME[plan]), amount, el('i', '', 'then $' + PRICE[plan] + '/month'));
      deals.append(box);
    });
    card.append(x, head, deals, spots(offer), main);
    (how.extra || []).forEach(function (part) { card.append(part); });
    card.append(el('p', '', 'For monthly packages. The normal price applies after the first month, until you cancel.'), later);
    veil.append(card);
    function close(by) {
      document.removeEventListener('keydown', keys, true);
      veil.remove();
      if (before && before.focus) before.focus({ preventScroll: true });
      if (how.closed) how.closed(by);
    }
    function keys(event) {
      if (event.key === 'Escape') { event.preventDefault(); close('key'); return; }
      if (event.key !== 'Tab') return;
      // The keyboard stays on the card while it is open.
      var all = [].slice.call(card.querySelectorAll('button,a[href],input')), first = all[0], last = all[all.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === card)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    x.addEventListener('click', function () { close('x'); });
    later.addEventListener('click', function () { close('later'); });
    veil.addEventListener('click', function (event) { if (event.target === veil) close('outside'); });
    main.addEventListener('click', function () { close('go'); how.go(); });
    document.addEventListener('keydown', keys, true);
    document.body.append(veil);
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
    return veil;
  }

  window.qbSale = { from: from, bar: bar, line: line, price: price, popup: popup, balls: balls, style: style, title: title };
})();
