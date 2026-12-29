// Made by build_shop.py from the site's own files: do not edit by hand. Prices, texts and rules are the site's.
// The number of spots left and the invite code are examples: the mock-up asks no server, sends nothing and sells nothing.
(function () {
'use strict';
// What the site keeps in the browser goes where the mock-up keeps it (qbStore in index.html).
const shopStore = { getItem: (k) => (k in window.qbStore.local ? window.qbStore.local[k] : null), setItem: (k, v) => { window.qbStore.local[k] = String(v); }, removeItem: (k) => { delete window.qbStore.local[k]; } };
const shop = window.qbShop = { offer: { code: 'EXAMPLE', percent: 50, limit: 10, left: 7 }, toast: () => {}, open: () => {}, played: () => true };
window.qbAccount = { uid: 'mockup', email: '', plan: 'none' };
const PAGE = document.createElement('template');
PAGE.innerHTML = "<div class=\"pricing-hero pr-hero\">\n<div class=\"pr-hero-main\">\n<span class=\"badge\">Pricing<\/span>\n<h2>Choose your training plan.<\/h2>\n<p>Rookie has the 2D drills, playbook uploads, and progress tracking. Varsity adds the 3D drills. New here? Your first 3 drills are free: 5 reps of Read &amp; Throw, then any 2 drills, 3D included. Packages renew automatically until you cancel. New subscribers can get a full refund within 14 days of their first payment: email hello@qbsense.com. See the Terms of Use. Only an adult can buy a package.<\/p>\n<div class=\"pr-chips\"><span>✓ 3 free drills<\/span><span>✓ Full refund within 14 days for new subscribers<\/span><span>✓ Monthly, or yearly with 2 months free<\/span><\/div>\n<\/div>\n<\/div>\n\n<div class=\"pricing-grid\">\n<div class=\"price-card\">\n<div class=\"price-head\"><span class=\"price-icon\" aria-hidden=\"true\">📋<\/span><div class=\"price-tier\">Rookie<\/div><\/div>\n<div class=\"price-amount\">$20<span>/mo<\/span><\/div>\n<div class=\"price-sub\"><b style=\"color:#6ee7a0\">3 days free<\/b> · Software only<\/div>\n<ul class=\"price-features\">\n<li class=\"yes\">All 2D drills: Blitz Recognition, Progression Reads, and the 2D views of Red-Zone, Two-Minute Drill and Game Situations<\/li>\n<li class=\"yes\">Playbook uploads<\/li>\n<li class=\"yes\">Results and progress tracking<\/li>\n<li class=\"no\">3D drills<\/li>\n<\/ul>\n<div class=\"price-total\"><b>3 days free<\/b>, then <b>$20/month<\/b><br><b>$200/year<\/b> on the annual plan (2 months free)<\/div>\n<button class=\"btn primary\" style=\"width:100%;margin-top:auto;\">Try Rookie free for 3 days<\/button>\n<\/div>\n\n<div class=\"price-card featured\">\n<div class=\"price-tag\">Most popular<\/div>\n<div class=\"price-head\"><span class=\"price-icon\" aria-hidden=\"true\">🎮<\/span><div class=\"price-tier\">Varsity<\/div><\/div>\n<div class=\"price-amount\">$30<span>/mo<\/span><\/div>\n<div class=\"price-sub\"><b style=\"color:#6EE7A0\">3 days free<\/b> · Software only<\/div>\n<ul class=\"price-features\">\n<li class=\"yes\">Everything in Rookie<\/li>\n<li class=\"yes\">3D drills: Read &amp; Throw, 3D Pocket Pressure, and the 3D views of Red-Zone, Two-Minute Drill and Game Situations<\/li>\n<\/ul>\n<div class=\"price-total\"><b>3 days free<\/b>, then <b>$30/month<\/b><br><b>$300/year<\/b> on the annual plan (2 months free)<\/div>\n<button class=\"btn primary\" style=\"width:100%;margin-top:auto;\">Try Varsity free for 3 days<\/button>\n<\/div>\n\n<\/div>";
// ---------------- sale.js
// The look of the first-month offer (api/offer.js), the same on every page: landing.html, index.html (through
// plan-gate.js and pricing-checkout.js), parents.html and the cards after a free drill.
//
// This file never asks for the offer itself and never decides who sees it. The page does, and hands over what
// /api/offer answered: { percent, limit, left }. So the number of spots is always the real one from Stripe, and
// without an offer nothing is shown.
//
//   qbSale.bar(offer, { href, click })   the bar at the top of a page
//   qbSale.line(offer)                   a yellow box for a card
//   qbSale.price(element, plan, offer)   "$30 $15 first month" in place of a price; offer null puts the old price back
//   qbSale.popup(offer, { go, extra })   the pop-up on the Home tab
//   qbSale.balls(offer)                  one football per spot: the ones left are filled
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
    '@keyframes qbs-shine{0%{transform:translateX(-120px)}22%,100%{transform:translateX(calc(100% + 120px))}}' +
    '.qbs-bar.qbs-round{border-radius:14px;margin:0 0 16px}.qbs-bar.qbs-stick{position:sticky;top:0;z-index:40;box-shadow:0 6px 22px rgba(0,0,0,.28)}' +
    '.qbs-bar{justify-content:space-between;gap:10px;padding:9px 12px 9px 14px;font-size:14.5px}.qbs-bar .qbs-big{font-size:clamp(18px,5.4vw,26px);width:100%}.qbs-go{padding:10px 12px}' +
    // On a phone: two lines, so that "Play a drill now" stays on the first screen of the landing page. The prices are on the cards.
    '.qbs-bar .qbs-balls,.qbs-bar .qbs-deal{display:none}.qbs-bar .qbs-spots{white-space:normal}' +
    // A phone held sideways has no height to give away: there the bar scrolls off with the page.
    '@media (max-height:480px){.qbs-bar.qbs-stick{position:relative;z-index:6}}' +
    '.qbs-line{display:block;margin:14px 0 16px;padding:12px 14px;border-radius:12px;background:linear-gradient(100deg,#FFDF5E,#FACC15 45%,#F7A92B);color:#0A1628;text-align:center;font:600 15px/1.35 Barlow,"Segoe UI",Arial,sans-serif}' +
    '.qbs-line .qbs-big{display:block;margin-bottom:3px;font-size:23px}.qbs-line .qbs-info{justify-content:center}.qbs-line .qbs-spots{flex-wrap:wrap;justify-content:center;gap:2px 8px;margin-top:3px;white-space:normal}' +
    '@media (max-height:480px){.qbs-line{margin:6px 0 8px;padding:6px 10px}.qbs-line .qbs-big{display:inline;margin:0 10px 0 0;font-size:20px}.qbs-line .qbs-info{display:inline-flex}.qbs-line .qbs-balls,.qbs-line .qbs-deal{display:none}}' +
    '.qbs-was{opacity:.6;font-size:.6em;font-weight:700;text-decoration-thickness:.09em;margin-right:.08em}.qbs-unit{display:inline-block;margin-left:.45em;line-height:1.3;white-space:nowrap}' +
    // The tab or link that leads to the prices.
    '[data-sale]::after{content:attr(data-sale);display:inline-block;margin-left:7px;padding:2px 7px;border-radius:999px;background:#FACC15;color:#0A1628;font-size:.8em;font-weight:800;line-height:1.3;letter-spacing:0}' +
    // The pop-up.
    '.qbs-veil{position:absolute;inset:0;z-index:2147482400;display:flex;overflow:auto;padding:16px;background:rgba(4,9,18,.78);animation:qbs-in .25s ease-out}' +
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
    '' +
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
  function cut(plan, offer) { return PRICE[plan] * (100 - offer.percent) / 100; }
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
    box.append(balls(offer), el('span', '', offer.left + ' of ' + offer.limit + ' spots left'));
    return box;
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
    document.getElementById('app').append(veil);
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
    return veil;
  }

  window.qbSale = { bar: bar, line: line, price: price, popup: popup, balls: balls, style: style, title: title };
})();

// ---------------- pricing-checkout.js
(function(){
'use strict';
// The Stripe customer portal login link (Stripe dashboard: Settings > Billing > Customer portal).
// Players sign in there with their email to switch or cancel their package.
var PORTAL_LINK='https://billing.stripe.com/mock-up';
// The pause switch for checkout. false = checkout is paused: plans can be browsed but not bought, and
// everything on the site is open while packages are paused (see PACKAGES_ON in plan-gate.js).
var PAYMENTS_ON=true;
var PAUSED_TEXT='Checkout is paused for now. Every drill and feature is free to use while packages are paused.';
// Shown to admin accounts (ADMIN_UIDS in plan-gate.js), which have full access without paying.
var ADMIN_TEXT='Admin account: you have full access to everything (All-Pro). No package or payment needed.';
// parents.html has its own copy of these payment links and of PAYMENTS_ON: change both together.
function inject(){
var pricing=document.getElementById('pricing');
if(!pricing||document.getElementById('checkoutCard'))return;
var plans={starter:{name:'Rookie',trial:3,price:20,link:'https://buy.stripe.com/mock-up',yearPrice:200,yearLink:'https://buy.stripe.com/mock-up'},pro:{name:'Varsity',trial:3,price:30,link:'https://buy.stripe.com/mock-up',yearPrice:300,yearLink:'https://buy.stripe.com/mock-up'},team:{name:'All-Pro',price:75,link:'',comingSoon:true}};
// Packages that cannot be bought yet. All-Pro includes VR headset training and rental, which have not
// launched: it stays visible with "Coming soon" and no way to buy it. Remove comingSoon when VR launches
// (and reactivate its Stripe payment link, which stays deactivated until then), and add it to the packages below.
var card=document.createElement('div');
card.id='checkoutCard';card.className='card';card.style.scrollMarginTop='calc(88px + env(safe-area-inset-top,0px))';
// Kept short on purpose: package, monthly or yearly, price, button. What each package holds is on the cards above.
function option(group,value,name,note,on){return '<label><input type="radio" name="'+group+'" value="'+value+'"'+(on?' checked':'')+'><span><b>'+name+'</b><small>'+note+'</small></span></label>';}
// The first paragraph is replaced in the iPhone app (app-mode.js).
card.innerHTML='<h2></h2><p class="ck-intro">Pick a package, then monthly or yearly.</p>'+
'<fieldset class="ck-pick" id="checkoutPlan"><legend>Package</legend>'+option('checkoutPlan','starter','Rookie','All 2D drills')+option('checkoutPlan','pro','Varsity','2D and 3D drills')+'</fieldset>'+
'<fieldset class="ck-pick" id="checkoutBilling"><legend>Billing period</legend>'+option('checkoutBilling','monthly','Monthly','Cancel anytime',true)+option('checkoutBilling','annual','Yearly','2 months free')+'</fieldset>'+
'<div id="checkoutTotal" class="ck-total" aria-live="polite"></div><p id="checkoutStatus" role="status"></p><button type="button" class="btn primary" id="checkoutButton" disabled>Continue to secure checkout</button>'+
'<p class="ck-fine">Renews automatically until you cancel. New subscribers can get a full refund within 14 days of their first payment. Tax may be added at checkout.</p>';
pricing.appendChild(card);
// A group of choices, used like a menu: value, "change", focus.
function group(id){
var box=card.querySelector('#'+id);
return {
get value(){var on=box.querySelector('input:checked');return on?on.value:'';},
set value(v){box.querySelectorAll('input').forEach(function(input){input.checked=input.value===v;});},
note:function(v,words){box.querySelector('input[value="'+v+'"]').parentNode.querySelector('small').textContent=words;},
addEventListener:function(type,run){box.addEventListener(type,run);},
show:function(on){box.hidden=!on;},
focus:function(options){(box.querySelector('input:checked')||box.querySelector('input')).focus(options);}
};
}
var billing=group('checkoutBilling');
// The price and Stripe payment link for the chosen billing period (yearly when the plan has one).
function choice(selected){var yearly=billing.value==='annual'&&selected.yearLink;return yearly?{price:selected.yearPrice,link:selected.yearLink,period:'year',note:' (2 months free)',trial:selected.trial}:{price:selected.price,link:selected.link,period:'month',note:'',trial:selected.trial,first:offer?selected.price*(100-offer.percent)/100:null};}
// The limited offer (api/offer.js): a share off the first month for the first buyers, monthly packages
// only. Null when there is none, it is used up, or the server cannot say.
// asking: the question to the server that is still open. answered: false until the server has said whether there is an offer.
var offer=null,asking=null,answered=false;
function loadOffer(){
var stop=typeof AbortController==='function'?new AbortController():null;
var timer=setTimeout(function(){if(stop)stop.abort();},5000);
return asking=Promise.resolve({offer:window.qbShop.offer}).catch(function(){return null;}).then(function(data){
clearTimeout(timer);
asking=null;answered=Boolean(data&&!data.unavailable);
var o=data&&data.offer;
offer=PAYMENTS_ON&&o&&o.left>0&&o.percent>0&&/^[A-Z0-9]+$/.test(o.code)?o:null;
showOffer();update();
// A press is still waiting for the account: update() has just cleared what it says.
if(waiting&&waiting===plan.value+billing.value)showWaiting();
});
}
function showOffer(){
var account=window.qbAccount;
var has=account&&(account.admin||(account.plan&&account.plan!=='none'));
var on=Boolean(offer&&!has&&!failed());
var banner=pricing.querySelector('#offerBanner');
if(!on){if(banner)banner.remove();}
else{
if(!banner){banner=document.createElement('div');banner.id='offerBanner';banner.setAttribute('role','status');banner.style.cssText='margin:16px 0 22px;padding:14px 18px;border-radius:14px;background:#FACC15;color:#0A1628;font-size:15px;line-height:1.45;font-weight:700';pricing.insertBefore(banner,pricing.querySelector('.pricing-grid'));}
banner.innerHTML='<b style="font-size:18px;font-weight:900">'+Number(offer.percent)+'% off your first month</b><br>For '+Number(offer.limit)+' buyers only, '+Number(offer.left)+(offer.left===1?' spot':' spots')+' left. Monthly Rookie or Varsity. The discount is added for you at checkout, then the normal monthly price applies.';
}
Object.keys(sources).forEach(function(key){
if(plans[key].comingSoon)return;
var line=sources[key].querySelector('.offer-price');
// sale.js crosses out the normal price and shows the first month's.
var amount=sources[key].querySelector('.price-amount');
if(window.qbSale)window.qbSale.price(amount,key,on?offer:null);
if(!on){if(line)line.remove();return;}
if(!line){line=document.createElement('div');line.className='offer-price';line.style.cssText='align-self:flex-start;background:#FACC15;color:#0A1628;border-radius:8px;padding:6px 10px;font-size:13px;font-weight:900';amount.after(line);}
line.textContent=window.qbSale?'Then $'+plans[key].price+'/month, cancel anytime.':'$'+plans[key].price*(100-offer.percent)/100+' for your first month';
});
}
var plan=group('checkoutPlan'),total=card.querySelector('#checkoutTotal'),button=card.querySelector('#checkoutButton'),status=card.querySelector('#checkoutStatus');
var sources={};
pricing.querySelectorAll('.price-card').forEach(function(source){
var tier=source.querySelector('.price-tier');
var name=tier?tier.textContent.trim().toLowerCase():'';
var key=name==='rookie'?'starter':name==='varsity'?'pro':name==='all-pro'?'team':null;
if(!key)return;
sources[key]=source;
var choose=source.querySelector('button');
if(choose&&plans[key].comingSoon){choose.disabled=true;choose.textContent='Coming soon';choose.title='All-Pro launches with VR training. Rookie and Varsity are available now.';return;}
if(choose)choose.addEventListener('click',function(event){event.preventDefault();plan.value=key;update();card.scrollIntoView({behavior:'smooth',block:'start'});(subscriber()||failed()?button:plan).focus({preventScroll:true});});
});
// One line of the price box: when, how much, and what comes after.
function line(when,amount,note){
var row=document.createElement('div'),label=document.createElement('span'),value=document.createElement('span'),sum=document.createElement('b');
label.textContent=when;sum.textContent=amount;value.appendChild(sum);
if(note)value.appendChild(document.createTextNode(' '+note));
row.appendChild(label);row.appendChild(value);total.appendChild(row);
}
// Someone who already has a package and is not an admin: the button leads to Stripe's page for changing or
// cancelling it, instead of a second payment, also while checkout is paused. Only with a package of their own: one from a team is the coach's.
function subscriber(){var account=window.qbAccount;return account&&account.uid&&!account.admin&&account.plan&&account.plan!=='none'?account:null;}
// The last payment of their package failed (plan-gate.js): they change the card, and do not start a second subscription.
function failed(){var account=window.qbAccount;return Boolean(account&&account.failed);}
function update(){
var member=subscriber();
plan.show(!member&&!failed());billing.show(!member&&!failed());
button.hidden=Boolean(member&&member.team);button.textContent=member?'Manage subscription':'Continue to secure checkout';
card.querySelector('.ck-fine').hidden=button.hidden||failed();
if(failed()){
card.querySelector('h2').textContent='Your last payment did not work';card.querySelector('.ck-intro').hidden=true;
total.textContent='Change your card. Your package comes back when the payment works. Did a parent pay? Use their email.';
status.textContent='';button.textContent='Change card';button.disabled=false;return;
}
if(member){
card.querySelector('h2').textContent=member.team?'Your package':'Your subscription';card.querySelector('.ck-intro').hidden=true;
total.textContent='You have '+(plans[member.plan]?plans[member.plan].name:'a package')+(member.team?' through your team.':'.');
status.textContent=member.team?'There is nothing for you to pay or cancel here. Players can ask their coach. Coaches can write to hello@qbsense.com.':'To change or cancel it, press the button. Stripe then emails a login link to the address that was used to pay. If a parent paid, enter their email there.';
button.disabled=false;return;
}
var selected=plans[plan.value],account=window.qbAccount,admin=Boolean(account&&account.admin);
total.replaceChildren();
card.querySelector('h2').textContent=admin?'Your subscription':'Start your '+plans.starter.trial+' free days';
card.querySelector('.ck-intro').hidden=admin;
billing.note('monthly',selected?'$'+selected.price+'/month':'Cancel anytime');
billing.note('annual',selected?'$'+selected.yearPrice+'/year, 2 months free':'2 months free');
if(admin&&PAYMENTS_ON){total.textContent='Nothing to pay with this account.';status.textContent='';button.disabled=!selected||!selected.link;return;}
if(!selected){total.textContent='Pick a package to see your price.';status.textContent=PAYMENTS_ON?'':PAUSED_TEXT;button.disabled=true;return;}
var pick=choice(selected);
if(pick.trial)line('Today','$0');
if(pick.first!=null)line(pick.trial?'After '+pick.trial+' free days':'Today','$'+pick.first,'for your first month, then $'+pick.price+'/'+pick.period);
else line(pick.trial?'After '+pick.trial+' free days':'Today','$'+pick.price+'/'+pick.period);
if(!PAYMENTS_ON){button.disabled=true;status.textContent=PAUSED_TEXT;return;}
button.disabled=!pick.link;
status.textContent=pick.link?(pick.trial?'You enter your card on Stripe’s secure page. Cancel before the '+pick.trial+' days end and you pay nothing.':'You will go to Stripe’s secure checkout to pay.'):'Checkout is not connected yet. A Stripe Payment Link is required before payments can be accepted.';
}
plan.addEventListener('change',update);billing.addEventListener('change',update);
// The checkout carries the player's account id, so the webhook (api/stripe-webhook.js) can put the
// package on the right account. A player who already has a package changes or cancels it in the
// Stripe customer portal instead of starting a second subscription.
// Analytics (analytics.js): checkout_click only when the player is sent to Stripe, checkout_blocked {reason} when a press stops first,
// manage_click when someone with a package goes to Stripe's page to change or cancel it.
function track(name,extra){try{if(window.qbTrack)window.qbTrack(name,Object.assign({plan_name:plan.value,transport_type:'beacon'},extra||{}));}catch(e){}}
// plan-gate.js reads the account and its package a moment after the page opens or the player logs in. Until then
// window.qbAccount is empty, which does not mean signed out: wait for its "qbplan" event. Null when it takes too long.
function knownAccount(){
if(window.qbAccount)return Promise.resolve(window.qbAccount);
return new Promise(function(done){
var timer=setTimeout(finish,15000);
function finish(){clearTimeout(timer);window.removeEventListener('qbplan',finish);done(window.qbAccount||null);}
window.addEventListener('qbplan',finish);
});
}
var presses=0,waiting='';
function showWaiting(){button.disabled=true;status.textContent='Opening checkout…';}
button.addEventListener('click',async function(){
var member=subscriber();
if(member||failed()){
if(member&&member.team)return;
var manage=new URL(PORTAL_LINK),email=window.qbAccount.email;
if(email)manage.searchParams.set('prefilled_email',email);
track('manage_click',member?{plan_name:member.plan}:{plan_name:'none',from:'failed_checkout'});
return;
}
var selected=plans[plan.value];if(!selected||!selected.link||selected.comingSoon)return;
if(!PAYMENTS_ON){status.textContent=PAUSED_TEXT;track('checkout_blocked',{reason:'paused'});return;}
var press=++presses,picked=plan.value+billing.value,account=window.qbAccount;
// False once the player pressed again, chose something else or left this tab: then do not take them to the payment.
function wanted(){return press===presses&&picked===plan.value+billing.value&&!pricing.hidden;}
if(!account){
waiting=picked;showWaiting();
account=await knownAccount();
waiting='';update();showManage();
if(!wanted())return;
if(!account){status.textContent='Your account is still loading. Check your internet connection, then press the button again.';track('checkout_blocked',{reason:'loading'});return;}
}
if(!account.uid){status.textContent='Sign in before choosing a package.';track('checkout_blocked',{reason:'signed_out'});return;}
if(account.admin){status.textContent=ADMIN_TEXT;track('checkout_blocked',{reason:'admin'});return;}
// They pressed "checkout" before their package was known. The card now says what they have: do not send them on to
// Stripe's login page, which is not what they asked for.
if(subscriber()){track('checkout_blocked',{reason:'has_package'});return;}
// They have bought before: wait until it is known whether that payment failed.
if(account.failing){
waiting=picked;showWaiting();
var bad=await account.failing;
waiting='';update();
if(bad||!wanted()){if(bad)track('checkout_blocked',{reason:'payment_failed'});return;}
}
// The last spots can go while this page is open: check again, and show the normal price before paying.
// A quick press comes before the server has said whether there is an offer: wait for it, and ask once more if it could
// not say. Without this the player went to the payment at the full price.
var promised=choice(selected).first!=null;
if(promised||(!answered&&choice(selected).period==='month')){
waiting=picked;showWaiting();
await (asking||loadOffer());
if(!promised&&!answered)await loadOffer();
waiting='';update();
if(!wanted())return;
if(promised&&!offer){track('checkout_blocked',{reason:'offer_gone'});status.textContent='The first-month discount is no longer available. The normal price is shown above. Press the button again to continue.';return;}
}
try{
var url=new URL(choice(selected).link);
if(url.protocol!=='https:'||url.hostname!=='buy.stripe.com')throw new Error('bad link');
url.searchParams.set('client_reference_id',account.uid);
if(account.email)url.searchParams.set('prefilled_email',account.email);
if(choice(selected).first!=null)url.searchParams.set('prefilled_promo_code',offer.code);
// The payment page in the player's language (lang.js). Empty in English.
if(window.qbLang&&window.qbLang.stripe)url.searchParams.set('locale',window.qbLang.stripe);
// Remembered for the purchase event that plan-gate.js sends once the payment is confirmed.
try{var pick=choice(selected);shopStore.setItem('qbsense_checkout',JSON.stringify({plan:plan.value,name:selected.name,price:pick.first!=null?pick.first:pick.price,period:pick.period,trial:pick.trial||0,at:Date.now()}));}catch(e){}
track('checkout_click',{checkout_environment:'live',billing_period:choice(selected).period,trial_days:choice(selected).trial||0});
status.textContent='Mock-up: in the app, Stripe’s secure payment page opens here. Nothing is charged.';
}catch(error){status.textContent='The checkout link is invalid.';}
});
// Admin accounts have full access without a subscription: say so above the button.
function showManage(){
var account=window.qbAccount;
var manage=card.querySelector('#manageSubscription');
var admin=Boolean(account&&account.admin);
if(manage)manage.remove();
if(!admin)return;
manage=document.createElement('p');manage.id='manageSubscription';
manage.textContent=ADMIN_TEXT;manage.style.fontWeight='700';button.disabled=true;
card.insertBefore(manage,button);
}
// Also when another player logs in on the open page: update() clears the previous player's message and button.
window.addEventListener('qbplan',function(){update();showManage();showOffer();});
window.addEventListener('qbfailed',function(){update();showOffer();});
showManage();
update();
// "Buy it myself" (plan-gate.js; from a drill index.html?buy=pro#pricing): straight to this card, with that package picked.
window.qbBuy=function(key,opening){
if(plans[key]&&!plans[key].comingSoon){plan.value=key;update();}
if(window.qbPackages)window.qbPackages(opening,card);
};
var buy=location.hash==='#pricing'&&/[?&]buy(?:=(\w+))?(?:&|$)/.exec(location.search),visit=performance.getEntriesByType('navigation')[0];
// Not after a reload or "Back": the browser returns to the place the player had left.
if(buy&&(!visit||visit.type==='navigate'))window.qbBuy(buy[1],true);
if(PAYMENTS_ON)loadOffer();
}
window.qbShop.checkout=inject;
})();
// ---------------- invite.js
const invite = (function () {
// Invite a friend, on index.html: where a signed-in player sees it, and how the link is sent. referral.js loads this
// file and hands over what the server answered (api/referral.js, action "status").
//
//   A button at the top of every tab ("Invite a friend, 25% off"; on phones and tablets the tab "Invite", which is in
//   index.html), and a card on Home. Both open the pop-up with the player's link. The card with every rule stays on the Pricing tab.
//   The pop-up also opens by itself on Home, for players who have not sent their link yet: with a package of their own
//   at most once every 30 days; without one a single time, after their first free drill. Never on the day the offer
//   pop-up (plan-gate.js) was shown, and never on top of another card.
//   index.html#invite opens it too (a link for a post or a story).
//
// Keep it true: the reward needs a friend who signs up with the link AND buys a package. New texts need a pair in
// lang/es-app.js, fr-app.js and de-app.js. Events: invite_open, invite_copy, invite_share {from}, invite_popup_view,
// invite_popup_close {by}. from: top, tab, home, link, popup, pricing.
const REMIND_DAYS = 30;
// Just back from the payment page: the address the page was opened with (plan-gate.js tidies it at once).
const PAID = /[?&]checkout=/.test((performance.getEntriesByType('navigation')[0] || location).name || location.href);
const read = (key) => { try { return shopStore.getItem(key); } catch (error) { return null; } };
const write = (key, value) => { try { shopStore.setItem(key, value); } catch (error) { /* storage blocked */ } };
const track = (name, params) => { if (window.qbTrack) window.qbTrack(name, params); };
const dollars = (cents) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
const GIFT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8.2h16V12M2.8 7.6h18.4V12H2.8zM12 7.6v12.6M12 7.6S10.8 3 8 3a2.3 2.3 0 0 0 0 4.6zm0 0S13.2 3 16 3a2.3 2.3 0 0 1 0 4.6z"/></svg>';

const CSS = `
#inviteTop{display:inline-flex;align-items:center;gap:7px;padding:7px 8px 7px 12px;border:0;border-radius:6px;background:#2EC4E6;color:#0A1628;font-weight:800;font-size:12.5px;line-height:1.2;white-space:nowrap;cursor:pointer}
#inviteTop:hover{background:#7FE3F7}
#inviteTop b{padding:3px 7px;border-radius:4px;background:#0A1628;color:#7FE3F7;font-size:11.5px}
#inviteTop svg{flex:none;display:block}
.qbi-card{position:relative;display:flex;align-items:center;justify-content:space-between;gap:20px;margin:0 0 14px;padding:20px 24px;border-radius:18px;border:1px solid rgba(46,196,230,.5);background:radial-gradient(circle at 92% 0%,rgba(46,196,230,.24),transparent 46%),linear-gradient(135deg,#0A1628,#123049);overflow:hidden;color:#D5DEEA}
.qbi-card:before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:#2EC4E6}
.qbi-card>div{min-width:0}
.qbi-card .rs-kicker{display:flex;align-items:center;gap:8px;margin-bottom:6px;color:#7FE3F7}
.qbi-card h3{margin:0;font-size:24px;line-height:1.15;color:#fff;text-wrap:balance}
.qbi-card p{margin:6px 0 0;font-size:14.5px;line-height:1.45}
.qbi-card small{display:block;margin-top:10px;color:#B9C7DB;font-size:12.5px;font-weight:700}
body .qbi-card .btn.primary{flex:none;min-height:48px;padding:14px 20px;background:#2EC4E6!important;border-color:#2EC4E6!important;color:#0A1628!important;box-shadow:none!important}
body .qbi-card .btn.primary:hover{background:#7FE3F7!important;border-color:#7FE3F7!important}
.qbi-veil{position:absolute;inset:0;z-index:2147482300;display:flex;overflow:auto;padding:16px;background:rgba(4,9,18,.78);animation:qbi-in .25s ease-out}
.qbi-pop,.qbi-pop *{box-sizing:border-box}
.qbi-pop{position:relative;margin:auto;width:100%;max-width:410px;overflow:hidden;padding:28px 24px 20px;border-radius:24px;border:2px solid #2EC4E6;text-align:center;color:#F4F1EA;background:radial-gradient(ellipse 100% 60% at 50% 0,rgba(46,196,230,.3),transparent 72%),linear-gradient(180deg,#16233F,#0A1628);box-shadow:0 30px 80px rgba(0,0,0,.6);font:500 16px/1.45 Barlow,"Segoe UI",Arial,sans-serif;animation:qbi-up .35s cubic-bezier(.2,.9,.3,1.2)}
.qbi-pop:focus{outline:0}
.qbi-pop h2{margin:0;padding:0 34px;color:#7FE3F7;font:800 74px/.86 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:-.01em;text-transform:uppercase}
.qbi-pop h2+p{margin:10px 0 0;color:#fff;font:800 25px/1.08 "Barlow Condensed","Arial Narrow",Arial,sans-serif;text-transform:uppercase;text-wrap:balance}
.qbi-pop .qbi-how{margin:14px 0 16px;color:#D5DEEA;font-size:16px;line-height:1.45;text-wrap:pretty}
.qbi-pop input{display:block;width:100%;max-width:none;margin:0 0 10px;padding:12px;border-radius:10px;border:1px solid #3A4D72;background:#0F1930;color:#D5DEEA;font:500 14px/1.2 Barlow,"Segoe UI",Arial,sans-serif;text-align:center;text-overflow:ellipsis}
.qbi-pop .qbi-main,.qbi-pop .qbi-second{display:block;width:100%;min-height:54px;margin:0 0 8px;padding:8px 14px;border-radius:14px;font:700 19px/1.2 Barlow,"Segoe UI",Arial,sans-serif;cursor:pointer}
.qbi-pop .qbi-main{border:0;background:#2EC4E6;color:#0A1628}
.qbi-pop .qbi-second{min-height:46px;border:1px solid #4A5F88;background:transparent;color:#fff;font-size:16px}
.qbi-pop .qbi-said{min-height:22px;margin:0;color:#BBF7D0;font-size:15px;font-weight:600}
.qbi-pop .qbi-stats{display:flex;justify-content:center;flex-wrap:wrap;gap:4px 22px;margin:2px 0 8px;color:#D5DEEA;font-size:15px}
.qbi-pop .qbi-stats b{margin-right:5px;color:#fff;font-size:20px}
.qbi-pop .qbi-fine{margin:6px 0 0;color:#A9B8CE;font-size:13px;line-height:1.45;text-wrap:pretty}
.qbi-pop .qbi-later{margin-top:4px;padding:10px;border:0;background:none;color:#B9C6D9;font:600 15px/1.2 Barlow,"Segoe UI",Arial,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.qbi-pop .qbi-x{position:absolute;top:8px;right:8px;width:44px;height:44px;border:0;border-radius:50%;background:none;color:#B9C6D9;font:400 28px/1 Arial,sans-serif;cursor:pointer}
#inviteTop:focus-visible,#inviteTab:focus-visible,.qbi-card button:focus-visible,.qbi-pop button:focus-visible{outline:3px solid #fff;outline-offset:2px}
#inviteTop{display:none}
.qbi-card{flex-direction:column;align-items:stretch;gap:14px;padding:18px}body .qbi-card .btn.primary{width:100%}

@media (max-height:480px){.qbi-pop{max-width:640px;padding:16px 20px 12px}.qbi-pop h2,.qbi-pop h2+p{display:inline;padding:0;font-size:30px;line-height:1.1}.qbi-pop h2+p{margin-left:9px;font-size:22px}.qbi-pop .qbi-how{margin:8px 0 10px}.qbi-pop .qbi-main{min-height:46px}}
@keyframes qbi-in{from{opacity:0}}@keyframes qbi-up{from{transform:translateY(26px) scale(.96);opacity:0}}
@media (prefers-reduced-motion:reduce){.qbi-veil,.qbi-pop{animation:none}}`;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}
const usedKey = (uid) => `qbsense_invite_used_${uid}`; // the link was sent or copied
const seenKey = (uid) => `qbsense_invite_popup_${uid}`;

// The two ways to send the link, the same in the pop-up and on the Pricing tab. said(text) tells the player what happened.
async function copyLink(link, input, uid, from, said) {
  let copied = false;
  try { await navigator.clipboard.writeText(link); copied = true; } catch (error) { input.select(); copied = document.execCommand('copy'); }
  if (!copied) return; // the link stays selected
  write(usedKey(uid), String(Date.now()));
  track('invite_copy', { from });
  said('Copied!');
}
async function shareLink(link, uid, from) {
  window.qbShop.toast('Mock-up: your phone’s share menu opens here.');
  write(usedKey(uid), String(Date.now()));
  track('invite_share', { from });
}

// What one friend is worth to this player. s: the server's answer.
function deal(s) {
  const start = 'When a friend signs up with your link and buys a package, ';
  if (s.yearly && s.rewardCents) return `${start}you get ${dollars(s.rewardCents)} off your next yearly bill.`;
  if (s.rewardCents) return `${start}your next month is ${dollars(s.rewardCents * 3)} instead of ${dollars(s.rewardCents * 4)}.`;
  return `${start}you get 25% off a month of your package.`;
}
const adds = (s) => (s.rewardCents ? 'Every friend who buys takes another 25% off a month.' : 'No package of your own yet? Your rewards wait for you.');
function stats(s) {
  const one = (n, label) => el('span', {}, el('b', { textContent: String(n) }), label);
  return el('div', { className: 'qbi-stats' }, one(s.joined, 'signed up'), one(s.bought, 'bought a package'));
}

// The tab "Invite" is there before the server has answered: a tap that comes too early opens the pop-up a moment later.
const tab = document.getElementById('inviteTab');
let ready = null, waiting = false;
if (tab) tab.addEventListener('click', () => { if (ready) ready('tab'); else waiting = true; });

// Nobody is signed in, or somebody else.
function remove() {
  ready = null;
  waiting = false;
  if (tab) tab.style.display = '';
  document.querySelectorAll('.qbi').forEach((part) => part.remove());
}
// No answer from the server: there is no link to send, so no tab either.
function unavailable() { if (tab) tab.style.display = 'none'; }

// Everything on the page for this player. Called again for the next one; remove() clears it when nobody is signed in.
function show(s, link, uid) {
  const early = waiting;
  remove();
  if (!document.getElementById('qbInviteStyle')) document.head.append(el('style', { id: 'qbInviteStyle', textContent: CSS }));
  const open = (from) => { track('invite_open', { from }); popup(s, link, uid, from); };
  ready = open;

  const settings = document.getElementById('settingsButton') || document.getElementById('logoutButton');
  if (settings) {
    const top = el('button', { type: 'button', id: 'inviteTop', className: 'qbi', innerHTML: GIFT }, el('span', { textContent: 'Invite a friend' }), el('b', { textContent: '25% off' }));
    top.setAttribute('aria-haspopup', 'dialog');
    top.addEventListener('click', () => open('top'));
    settings.before(top);
  }

  const weekly = null; // Rron, 29 December 2026: no invite card on Home, the button at the top is enough
  if (weekly) {
    const go = el('button', { type: 'button', className: 'btn primary', textContent: 'Invite a friend' });
    go.addEventListener('click', () => open('home'));
    const kicker = el('div', { className: 'rs-kicker', innerHTML: GIFT }, el('span', { textContent: 'Invite a friend' }));
    weekly.after(el('div', { id: 'inviteHome', className: 'qbi qbi-card' },
      el('div', {}, kicker, el('h3', { textContent: 'Get 25% off a month' }), el('p', { textContent: deal(s) }), el('small', { textContent: adds(s) })), go));
  }

  if (early) open('tab');
  else if (false) open('link');
  else setTimeout(() => { if (ready === open) byItself(s, link, uid); }, 4000); // still the same player
}

function byItself(s, link, uid) {
  const seen = Number(read(seenKey(uid)) || 0), ago = (key) => Date.now() - Number(read(key) || 0), DAY = 24 * 3600 * 1000;
  if (read(usedKey(uid)) || PAID) return;
  if (s.rewardCents ? ago(seenKey(uid)) < REMIND_DAYS * DAY : seen || !Number(read(`qbsense_free_sessions_v2_${uid}`) || 0)) return;
  if (ago(`qbsense_sale_popup_${uid}`) < DAY || !document.querySelector('#home:not([hidden]) ~ #play[hidden]')) return;
  const overlay = document.getElementById('authOverlay');
  if ((overlay && getComputedStyle(overlay).display !== 'none') || document.querySelector('.qb-home, .qb-lock')
    || [...document.querySelectorAll('[role="dialog"],dialog[open]')].some((box) => box.id !== 'qbCookie' && box.getClientRects().length)) return;
  if (!popup(s, link, uid, 'popup')) return;
  write(seenKey(uid), String(Date.now()));
  track('invite_popup_view');
}

function popup(s, link, uid, from) {
  if (document.querySelector('.qbi-veil')) return null;
  const alone = from === 'popup', before = document.activeElement;
  const title = el('h2', { id: 'qbInviteTitle', textContent: '25% off' });
  const input = el('input', { type: 'text', value: link, readOnly: true, ariaLabel: 'Your invite link' });
  input.addEventListener('focus', () => input.select());
  const said = el('p', { className: 'qbi-said' });
  said.setAttribute('role', 'status');
  const copy = el('button', { type: 'button', textContent: 'Copy link' });
  copy.addEventListener('click', () => copyLink(link, input, uid, from, (text) => { said.textContent = text; setTimeout(() => { said.textContent = ''; }, 2500); }));
  const ways = [copy];
  if (true) {
    const share = el('button', { type: 'button', textContent: 'Share my link' });
    share.addEventListener('click', () => shareLink(link, uid, from));
    if (matchMedia('(pointer: coarse)').matches) ways.unshift(share); else ways.push(share); // a phone shares, a computer copies
  }
  ways.forEach((way, i) => { way.className = i ? 'qbi-second' : 'qbi-main'; });
  const x = el('button', { type: 'button', className: 'qbi-x', textContent: '×', ariaLabel: 'Close' });
  const card = el('div', { className: 'qbi-pop', tabIndex: -1 }, x, title,
    el('p', { textContent: 'a month for every friend who buys a package' }),
    el('p', { className: 'qbi-how', textContent: deal(s) }), input, ...ways, said);
  if (s.joined) card.append(stats(s));
  card.append(el('p', { className: 'qbi-fine', textContent: adds(s) }),
    el('p', { className: 'qbi-fine', textContent: 'The friend needs a new account made with your link. The reward is a credit on your QB Sense subscription, not cash.' }));
  const veil = el('div', { className: 'qbi qbi-veil' }, card);
  veil.setAttribute('role', 'dialog');
  veil.setAttribute('aria-modal', 'true');
  veil.setAttribute('aria-labelledby', title.id);

  function close(by) {
    document.removeEventListener('keydown', keys, true);
    veil.remove();
    if (before && before.focus) before.focus({ preventScroll: true });
    if (alone) track('invite_popup_close', { by });
  }
  function keys(event) {
    if (!veil.isConnected) { document.removeEventListener('keydown', keys, true); return; } // logged out meanwhile
    if (event.key === 'Escape') { event.preventDefault(); close('key'); return; }
    if (event.key !== 'Tab') return;
    // The keyboard stays on the card while it is open.
    const all = [...card.querySelectorAll('button,input')], first = all[0], last = all[all.length - 1], at = document.activeElement;
    if (event.shiftKey && (at === first || at === card)) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && at === last) { event.preventDefault(); first.focus(); }
  }
  x.addEventListener('click', () => close('x'));
  if (alone) {
    const later = el('button', { type: 'button', className: 'qbi-later', textContent: 'Not now' });
    later.addEventListener('click', () => close('later'));
    card.append(later);
  }
  veil.addEventListener('click', (event) => { if (event.target === veil) close('outside'); });
  document.addEventListener('keydown', keys, true);
  document.getElementById('app').append(veil);
  card.focus({ preventScroll: true });
  return veil;
}

return { show, remove, copyLink, shareLink, open: (from) => { if (ready) ready(from); } };
})();
// ---------------- referral.js
const inviteCard = (function () {
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  children.flat().forEach((c) => node.append(c instanceof Node ? c : document.createTextNode(String(c))));
  return node;
}
const dollars = (cents) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

function card(s, link, uid, invite) {
  const pricing = document.getElementById('pricing');
  if (!pricing || document.getElementById('inviteCard')) return;

  const style = el('style', { textContent: `
#inviteCard{margin:0 0 18px;padding:18px 20px;border-radius:12px;background:linear-gradient(135deg,#0A1628,#0C4660);color:#fff}
#inviteCard h2{margin:0 0 6px;color:#FACC15;font-size:22px}
#inviteCard p{margin:0 0 12px;color:#E5E7EB;line-height:1.45}
#inviteCard .invite-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#inviteCard input{flex:1 1 260px;min-width:0;padding:10px 12px;border-radius:8px;border:1px solid #334155;background:#0F172A;color:#fff;font-size:14px}
#inviteCard button{padding:10px 16px;border:0;border-radius:8px;font-weight:800;cursor:pointer;background:#FACC15;color:#0A1628}
#inviteCard button.ghost{background:transparent;color:#fff;border:1px solid #4A5F88}
#inviteCard .invite-stats{display:flex;gap:18px;flex-wrap:wrap;margin-top:12px;font-size:14px;color:#D1D5DB}
#inviteCard .invite-stats b{color:#fff;font-size:18px;margin-right:4px}
#inviteCard .invite-note{margin:10px 0 0;font-size:13px;color:#CBD5E1}` });

  const input = el('input', { type: 'text', value: link, readOnly: true, ariaLabel: 'Your invite link' });
  input.addEventListener('focus', () => input.select());
  const status = el('span', { role: 'status', style: 'font-size:13px;color:#BBF7D0' });
  const copy = el('button', { type: 'button', textContent: 'Copy link' });
  copy.addEventListener('click', () => invite.copyLink(link, input, uid, 'pricing', (text) => {
    status.textContent = text;
    setTimeout(() => { status.textContent = ''; }, 2500);
  }));
  const row = el('div', { className: 'invite-row' }, input, copy);
  if (true) {
    const share = el('button', { type: 'button', className: 'ghost', textContent: 'Share' });
    share.addEventListener('click', () => invite.shareLink(link, uid, 'pricing'));
    row.append(share);
  }
  row.append(status);

  // A quarter of the player's own package: Rookie $20 -> $15, Varsity $30 -> $22.50, All-Pro $75 -> $56.25.
  // Yearly players: the rewards add up and come off the next yearly bill (Varsity, 3 friends: $300 - $22.50 = $277.50).
  const yearlyBill = s.yearly && s.rewardCents && s.billPriceCents;
  const reward = yearlyBill
    ? `: ${dollars(s.rewardCents)} off your next yearly bill for each friend. Rewards add up: 3 friends who buy take ${dollars(s.rewardCents * 3)} off, so you pay ${dollars(Math.max(0, s.billPriceCents - s.rewardCents * 3))} instead of ${dollars(s.billPriceCents)}`
    : s.rewardCents
      ? `: your next month is ${dollars(s.rewardCents * 3)} instead of ${dollars(s.rewardCents * 4)}`
      : ' (Rookie $15 instead of $20, Varsity $22.50 instead of $30, All-Pro $56.25 instead of $75)';
  const stat = (n, label) => el('span', {}, el('b', { textContent: String(n) }), label);
  const notes = [];
  if (s.waiting) notes.push(s.rewardCents
    ? `${s.waiting} reward${s.waiting > 1 ? 's are' : ' is'} being added to your account.`
    : `${s.waiting} reward${s.waiting > 1 ? 's are' : ' is'} saved for you: ${s.waiting > 1 ? 'they go' : 'it goes'} on as soon as you choose a package.`);
  if (s.credited) notes.push(`${dollars(s.creditCents)} in credit has gone on your account so far. It comes off your next bills.`);

  const box = el('div', { id: 'inviteCard' },
    style,
    el('h2', { textContent: 'Invite a friend, get 25% off a month' }),
    el('p', { textContent: `Share your link. When a friend signs up with it and buys a package, you get 25% off a month of your package${reward}.${yearlyBill ? '' : ' Every friend who buys takes another 25% off a month.'}` }),
    row,
    el('div', { className: 'invite-stats' }, stat(s.joined, 'signed up'), stat(s.bought, 'bought a package')),
    ...notes.map((text) => el('p', { className: 'invite-note', textContent: text })),
    el('p', { className: 'invite-note', textContent: 'The friend needs a new account made with your link. The reward is a credit on your QB Sense subscription, not cash.' }),
  );
  const grid = pricing.querySelector('.pricing-grid');
  if (grid) grid.before(box); else pricing.prepend(box);
}

return card;
})();
// ---------------- plan-gate.js
const FREE_SESSIONS = 3, NAMES = { starter: 'Rookie', pro: 'Varsity' }, MONTHLY = { starter: 20, pro: 30 }, teaserSeen = new Set();
const TEASER_CLOSED = (uid) => `qbsense_teaser_closed_${uid}`, POPUP_SEEN = (uid) => `qbsense_sale_popup_${uid}`, POPUP_DAYS = 3, homePlan = 'none';
let popupAsked = false;
const css = () => {}, track = () => {}, trackClick = () => {}, myStats = () => shop.played(), inFirst = () => false;
const getOffer = () => Promise.resolve(shop.offer), sale = () => Promise.resolve(window.qbSale);
const sampleUsed = (uid) => Number(shopStore.getItem(`qbsense_free_sessions_v2_${uid}`) || 0);
const openPricing = () => shop.open(), openPackages = (i) => { shop.open(); window.qbPackages(true, document.querySelectorAll('#pricing .price-card')[i]); };
const spotsLeft = (offer) => `${offer.left} ${offer.left === 1 ? 'spot' : 'spots'} left`;
async function lockOffer(card, need) {
  const offer = await getOffer();
  if (!offer || !MONTHLY[need]) return;
  const line = document.createElement('p');
  line.className = 'qb-offer';
  line.textContent = `${offer.percent}% off your first month: ${NAMES[need]} is $${MONTHLY[need] * (100 - offer.percent) / 100}, then $${MONTHLY[need]}/month. Only ${spotsLeft(offer)}.`;
  (card.querySelector('.qb-two') || card.querySelector('a')).before(line);
}
function buyOrParent(from, need, pressed) {
  const row = document.createElement('div'), buy = document.createElement('a'), [button, note] = parentButton(from, true);
  row.className = 'qb-two';
  buy.className = 'qb-buy';
  buy.href = `index.html?buy${need ? `=${need}` : ''}#pricing`;
  buy.target = '_top'; // the whole page, also when the card is inside a drill's 3D frame
  buy.textContent = 'Buy it myself';
  buy.addEventListener('click', pressed);
  row.append(buy, button);
  return [row, note];
}
function parentButton(from, main) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'qb-parent';
  button.textContent = '👋 Show my parent';
  const note = document.createElement('p');
  note.className = 'qb-parent-note';
  note.setAttribute('role', 'status');
  note.textContent = !main ? 'Under 18? Only an adult can buy. Send them a link.'
    : myStats() ? 'Only an adult can buy. Your results go with the link.' : 'Only an adult can buy.';
  button.addEventListener('click', () => { note.textContent = 'Mock-up: the app sends your parent a link here.'; });
  return [button, note];
}
function pricingParent(show) {
  const old = document.getElementById('qbParentBox');
  if (!show) { if (old) old.remove(); return; }
  const grid = document.querySelector('#pricing .pricing-grid');
  if (old || !grid) return;
  css();
  const box = document.createElement('div');
  box.id = 'qbParentBox';
  box.className = 'qb-parent-box';
  const title = document.createElement('p');
  title.textContent = 'Who is paying?';
  box.append(title, ...buyOrParent('pricing', '', (event) => {
    event.preventDefault();
    trackClick('packages_click_pricing', { from: 'box_buy' });
    if (window.qbBuy) window.qbBuy('', false);
  }));
  grid.before(box);
}
function varsityTeaser(from, uid) {
  css();
  const box = document.createElement('div');
  box.className = 'qb-teaser';
  const head = document.createElement('b');
  head.className = 'qb-teaser-head';
  head.textContent = 'Varsity: 3 days free';
  const text = document.createElement('p');
  text.textContent = 'Every drill, 2D and 3D, with no free-drill limit. Then $30/month, cancel anytime.';
  box.append(head, text, ...buyOrParent(`teaser_${from}`, from === 'home' ? '' : 'pro', (event) => {
    if (from !== 'home') { trackClick('packages_click_teaser', { from }); return; }
    event.preventDefault();
    trackClick('packages_click_home', { from: 'box_buy' });
    openPricing();
    if (window.qbBuy) window.qbBuy('', true);
  }));
  if (from === 'home') {
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'qb-teaser-close';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '×';
    close.addEventListener('click', () => {
      try { shopStore.setItem(TEASER_CLOSED(uid), String(Date.now())); } catch (error) {}
      track('teaser_close', { from });
      box.remove();
    });
    box.append(close);
  }
  getOffer().then((offer) => {
    if (!offer) return;
    text.textContent = `${offer.percent}% off your first month: $${MONTHLY.pro * (100 - offer.percent) / 100}, then $30/month. Every drill, 2D and 3D. Cancel anytime.`;
  });
  if (!teaserSeen.has(from)) track('teaser_view', { from });
  teaserSeen.add(from);
  return box;
}
function homeTeaser(plan, uid) {
  ['qbTeaser', 'qbHomePackages', 'qbFreeLine', 'qbFailed'].forEach((id) => { const old = document.getElementById(id); if (old) old.remove(); });
  const home = document.getElementById('home');
  let closed = null;
  try { closed = shopStore.getItem(TEASER_CLOSED(uid)); } catch (error) {}
  if (!home || plan !== 'none' || !uid) return;
  if (window.qbAccount && window.qbAccount.failing && window.qbAccount.failed !== false) return; // lastPayment comes back here
  freeLine(home, uid);
  if (closed || sampleUsed(uid) < 1 || inFirst(uid)) { ownPackages(home, uid); return; }
  const box = varsityTeaser('home', uid);
  box.id = 'qbTeaser';
  box.querySelector('.qb-teaser-head').remove();
  box.querySelector('p').replaceWith(...packagesIntro(uid), packageTiles('box'));
  box.querySelector('.qb-teaser-close').addEventListener('click', () => ownPackages(home, uid));
  home.querySelector('.bar').after(box);
}
function ownPackages(home, uid) {
  const box = document.createElement('div');
  box.id = 'qbHomePackages';
  box.className = 'qb-teaser qb-own';
  box.append(...packagesIntro(uid), packageTiles('card'));
  const hero = home.querySelector('.hero');
  if (hero) hero.after(box); else home.prepend(box);
}
function packagesIntro(uid) {
  const head = document.createElement('b'), used = document.createElement('p'), note = document.createElement('p'), days = freeDays();
  head.className = 'qb-teaser-head';
  head.textContent = 'Two packages: Rookie and Varsity';
  getOffer().then((offer) => { if (offer) head.textContent = `Two packages, first month ${offer.percent}% off`; });
  used.textContent = 'Your free drills are used up.';
  // What a parent asks first, said once for both.
  note.className = 'qb-packs-note';
  const add = (tag, words) => { const part = document.createElement(tag); part.textContent = words; note.append(part); };
  if (days) add('b', days === 1 ? 'First day free' : `First ${days} days free`);
  add('span', 'Cancel anytime');
  return sampleUsed(uid) < FREE_SESSIONS ? [head, note] : [head, used, note];
}
function freeLine(home, uid) {
  const line = home.querySelector('#homeLine'), left = FREE_SESSIONS - sampleUsed(uid);
  if (!line || left < 1) return;
  const free = document.createElement('p');
  free.id = 'qbFreeLine';
  if (left === FREE_SESSIONS && !myStats()) free.className = 'qb-new';
  free.textContent = left === FREE_SESSIONS ? `Your first ${FREE_SESSIONS} drills are free.` : `You have ${left} free ${left === 1 ? 'drill' : 'drills'} left.`;
  line.after(free);
}
function freeDays() {
  const words = PAGE.content.querySelector('.price-sub b');
  return Number((/\d+/.exec(words ? words.textContent : '') || [0])[0]);
}
function packageTiles(from) {
  const row = document.createElement('div');
  row.className = 'qb-packs';
  [['starter', '2D drills'], ['pro', '2D + 3D drills']].forEach(([key, inside], i) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = i ? 'qb-pack qb-top' : 'qb-pack';
    const part = (name, words) => { const e = document.createElement('span'); e.className = `qb-pack-${name}`; e.textContent = words; tile.append(e); return e; };
    part('name', NAMES[key]);
    part('in', inside);
    const price = part('price', '');
    price.innerHTML = `$${MONTHLY[key]}<span>/mo</span>`;
    tile.addEventListener('click', () => {
      trackClick('packages_click_home', { from: `${from}_${NAMES[key].toLowerCase()}` });
      openPackages(i);
    });
    getOffer().then(async (offer) => {
      const look = offer && await sale();
      if (!look) return;
      look.price(price, key, offer);
      const unit = price.querySelector('.qbs-unit'); // the heading says "first month"; other languages get the currency
      if (unit) { unit.textContent = ' USD'; unit.classList.add('qb-usd'); }
      const then = document.createElement('span');
      then.className = 'qb-pack-then';
      then.textContent = `then $${MONTHLY[key]}/month`;
      tile.append(then);
    });
    row.append(tile);
  });
  return row;
}
function salePopup(offer, look, uid) {
  if (popupAsked || !uid || sampleUsed(uid) < 1 || inFirst(uid) || false) return;
  popupAsked = true;
  setTimeout(() => {
    let seen = 0;
    try { seen = Number(shopStore.getItem(POPUP_SEEN(uid)) || 0); } catch (error) { return; }
    if (Date.now() - seen < POPUP_DAYS * 24 * 3600 * 1000 || homePlan !== 'none' || !document.querySelector('#home:not([hidden]) ~ #play[hidden]')) return;
    const overlay = document.getElementById('authOverlay');
    const covered = (overlay && getComputedStyle(overlay).display !== 'none') || document.querySelector('.qb-home, .qb-lock')
      || [...document.querySelectorAll('[role="dialog"],dialog[open]')].some((box) => box.id !== 'qbCookie' && box.getClientRects().length);
    if (covered) return;
    try { shopStore.setItem(POPUP_SEEN(uid), String(Date.now())); } catch (error) {}
    look.popup(offer, {
      go: () => { trackClick('packages_click_home', { from: 'popup' }); openPackages(); },
      extra: parentButton('sale_popup'),
      closed: (by) => { if (by !== 'go') track('sale_popup_close', { by }); },
    });
    track('sale_popup_view', { spots_left: offer.left });
  }, 1800);
}
function signupOffer(offer, look) {
  const form = document.getElementById('signupNameWrap');
  if (!form || document.getElementById('qbSignupSale')) return;
  look.style();
  const line = document.createElement('p');
  line.id = 'qbSignupSale';
  line.style.cssText = 'margin:0 0 16px;padding:10px 12px;border-radius:12px;background:linear-gradient(100deg,#FFDF5E,#FACC15 45%,#F7A92B);color:#0A1628;font-size:15px;font-weight:700;line-height:1.35;text-align:center';
  line.textContent = `Packages: ${offer.percent}% off your first month. ${offer.left} of ${offer.limit} spots left.`;
  form.prepend(line);
}

// ---------------- the mock-up
const UID = 'mockup', LINK = 'https://qbsense.com/landing.html?ref=DEMO-2026';
const STATUS = { code: 'DEMO-2026', joined: 0, bought: 0, waiting: 0, credited: 0, rewardCents: null, yearly: false };
window.qbPackages = function (opening, card) {
  const page = document.getElementById('pricing'), to = card || page.querySelector('.pricing-grid');
  page.scrollTo({ top: to.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop - 34, behavior: opening ? 'auto' : 'smooth' });
};
shop.left = () => Math.max(0, FREE_SESSIONS - sampleUsed(UID));
// The two choices once the free drills are used up, with the offer above them. need: the package this drill is in.
shop.lock = (card, need) => {
  card.append(...buyOrParent('lock', need, (event) => { event.preventDefault(); openPricing(); if (window.qbBuy) window.qbBuy(need, true); }));
  lockOffer(card, need);
};
shop.bar = (from) => { const bar = window.qbSale.bar(shop.offer, { click: () => openPackages() }); bar.classList.add('qbs-round'); return bar; };
shop.home = () => { homeTeaser('none', UID); invite.show(STATUS, LINK, UID); salePopup(shop.offer, window.qbSale, UID); };
shop.friend = () => invite.show(STATUS, LINK, UID); // a player with a package: the invite, without the sale
shop.pricing = (page) => {
  page.append(PAGE.content.cloneNode(true));
  shop.checkout();
  pricingParent(true);
  inviteCard(STATUS, LINK, UID, invite);
};
shop.packages = () => openPackages();
shop.invite = () => { if (document.getElementById('home').hidden) invite.show(STATUS, LINK, UID); invite.open('tab'); };
shop.signup = () => signupOffer(shop.offer, window.qbSale);
shop.close = () => document.querySelectorAll('.qbs-veil,.qbi-veil').forEach((veil) => { const x = veil.querySelector('.qbs-x,.qbi-x'); if (x) x.click(); });
shop.fresh = () => { popupAsked = false; };
window.qbSale.style();
})();
