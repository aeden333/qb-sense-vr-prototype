(function () {
  'use strict';
  // Never in the iPhone app (app-mode.js): no Google Analytics, no cookies, no question. Every page that counts something
  // asks first whether qbTrack or gtag exists. The joystick at the end of this file still loads there.
  if (/\bQBSenseApp\//.test(navigator.userAgent)) return;
  if (window.qbSenseAnalyticsLoaded) return;
  window.qbSenseAnalyticsLoaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  var id = 'G-5CQ3TV52V4';
  window.gtag('js', new Date());
  window.gtag('config', id, {send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false});

  // ---------------------------------------------------------------- Cookie consent
  // Visitors in Europe (EU, EEA, UK and Switzerland, with their islands and overseas regions, judged from the device's time
  // zone) are asked
  // before Google Analytics loads; until they accept, nothing is sent to Google and no analytics
  // cookies are set. Everyone else gets analytics as before and can turn it off in Cookie settings.
  // The choice is kept in this browser under "qbsense_cookie_consent" ("granted" or "denied").
  // A browser that says "do not follow me" (Global Privacy Control, Do Not Track) gets no analytics and no question, unless
  // the visitor accepts in Cookie settings. privacy.html promises this.
  var KEY = 'qbsense_cookie_consent';
  function choice() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function inEurope() {
    try {
      var zone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      return /^Europe\//.test(zone) || /^Atlantic\/(Canary|Madeira|Azores|Reykjavik|Faroe|Jan_Mayen)$/.test(zone)
        || /^(Asia\/(Nicosia|Famagusta)|Africa\/Ceuta|Arctic\/Longyearbyen|Iceland|GB|GB-Eire|Eire|Portugal|Poland)$/.test(zone)
        || /^(America\/(Guadeloupe|Martinique|Cayenne|Marigot|St_Barthelemy|Miquelon)|Indian\/(Reunion|Mayotte))$/.test(zone);
    } catch (e) { return true; }
  }
  function saysNo() { return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1'; }
  var loaded = false;
  function loadAnalytics() {
    if (loaded) return;
    loaded = true;
    window['ga-disable-' + id] = false;
    var tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(tag);
  }
  function clearAnalyticsCookies() {
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (!/^_ga/.test(name)) return;
      var host = location.hostname, parts = host.split('.');
      var domains = ['', host, '.' + host, '.' + parts.slice(-2).join('.')];
      domains.forEach(function (d) { document.cookie = name + '=; Max-Age=0; path=/' + (d ? '; domain=' + d : ''); });
    });
  }
  function setChoice(value) {
    try { localStorage.setItem(KEY, value); } catch (e) {}
    if (value === 'granted') loadAnalytics();
    else { window['ga-disable-' + id] = true; clearAnalyticsCookies(); }
    hideBanner();
  }
  var current = choice();
  var needsAsking = current === null && !saysNo() && inEurope();
  if (current === 'denied' || (current === null && saysNo())) window['ga-disable-' + id] = true;
  else if (!needsAsking) loadAnalytics();

  var banner = null;
  function hideBanner() { if (banner) { banner.remove(); banner = null; } }
  function showBanner() {
    // Never inside a frame (the 3D view inside a drill): the page around it asks.
    if (banner || window.top !== window || !document.body) return;
    var style = document.createElement('style');
    style.textContent = '#qbCookie{position:fixed;left:50%;bottom:max(16px,env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:10000;'
      + 'width:min(680px,calc(100% - 24px));box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;gap:12px 16px;padding:14px 16px;'
      + 'background:#0E1626;color:#F4F1EA;border:1px solid #2A3A58;border-radius:12px;box-shadow:0 14px 40px rgba(0,0,0,.45);'
      + 'font:500 14px/1.45 system-ui,-apple-system,"Segoe UI",Arial,sans-serif}'
      + '#qbCookie p{flex:1 1 300px;margin:0}#qbCookie a{color:#2EC4E6}'
      + '#qbCookie .acts{display:flex;gap:8px;flex:none}'
      + '#qbCookie button{font:800 13px/1 system-ui,-apple-system,"Segoe UI",Arial,sans-serif;letter-spacing:.04em;text-transform:uppercase;'
      // The same look for both, on purpose: "no" has to be as easy as "yes".
      + 'padding:12px 18px;border-radius:8px;cursor:pointer;border:1px solid #F4F1EA;background:#F4F1EA;color:#0E1626}'
      + '#qbCookie button:focus-visible{outline:2px solid #2EC4E6;outline-offset:2px}';
    banner = document.createElement('div');
    banner.id = 'qbCookie';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Cookie settings');
    var text = document.createElement('p');
    text.innerHTML = 'We use Google Analytics cookies to see how QB Sense is used and make it better. No ads, and the site works either way. '
      + '<a href="privacy.html#cookies">Privacy Policy</a>';
    var acts = document.createElement('div');
    acts.className = 'acts';
    var no = document.createElement('button');
    no.type = 'button'; no.textContent = 'Decline';
    no.addEventListener('click', function () { setChoice('denied'); });
    var yes = document.createElement('button');
    yes.type = 'button'; yes.textContent = 'Accept';
    yes.addEventListener('click', function () { setChoice('granted'); });
    acts.appendChild(no); acts.appendChild(yes);
    banner.appendChild(style); banner.appendChild(text); banner.appendChild(acts);
    document.body.appendChild(banner);
  }
  // "Cookie settings" links (class "qb-cookie-settings") reopen the banner.
  window.qbCookieSettings = showBanner;
  // From signup-age.js: no statistics about a child.
  window.qbNoAnalytics = function () { setChoice('denied'); };
  document.addEventListener('click', function (e) {
    var link = e.target instanceof Element && e.target.closest('.qb-cookie-settings');
    if (!link) return;
    e.preventDefault();
    showBanner();
  });
  // Not by itself in a drill: on a phone held sideways the bar lies over the Snap button. The pages around the drills ask,
  // and until there is an answer nothing is loaded.
  var DRILL = /^(blitz-sim|blitz-3d|pocket-pressure-3d|redzone-sim|twominute-sim|twominute-fix|game-scenarios|progression-sim|read-throw)(\.html)?$/;
  if (needsAsking && !DRILL.test(location.pathname.split('/').pop())) {
    if (document.body) showBanner();
    else document.addEventListener('DOMContentLoaded', showBanner);
  }

  function event(name, params) {
    window.gtag('event', name, Object.assign({send_to: id}, params));
  }
  // Campaign tags (utm_...) stay on the address, so Analytics counts the visits an email or a post brings. Nothing else of
  // the query is sent.
  function campaign() {
    var tags = [];
    new URLSearchParams(location.search).forEach(function (value, key) {
      if (/^utm_(source|medium|campaign|content|term)$/.test(key) && /^[\w.-]{1,60}$/.test(value)) tags.push(key + '=' + value);
    });
    return tags.length ? '?' + tags.join('&') : '';
  }
  event('page_view', {page_location: location.origin + location.pathname + campaign(), page_title: document.title, page_referrer: document.referrer ? new URL(document.referrer).origin : ''});

  // ---------------------------------------------------------------- Sign-ups and purchases
  // The sign-up forms (login.html, index.html) note a new account in localStorage under
  // "qbsense_signup" ("email" or "google"). It is sent here, on this page or the next one after the
  // redirect, so the event is not lost when the sign-in page navigates away.
  function sendPending() {
    try {
      var method = localStorage.getItem('qbsense_signup');
      if (!method) return;
      localStorage.removeItem('qbsense_signup');
      event('sign_up', {method: method, transport_type: 'beacon'});
    } catch (e) {}
  }
  window.qbSendPending = sendPending;
  // Used by plan-gate.js for the purchase event once a payment is confirmed.
  window.qbTrack = function (name, params) { event(name, params || {}); };
  sendPending();
  document.addEventListener('click', function (e) {
    if (!(e.target instanceof Element)) return;
    var tab = e.target.closest('[data-page], [data-goto]');
    if (tab) {
      var name = tab.dataset.page || tab.dataset.goto;
      if (/^(home|drills|live|coach|players|playbook|results|progress|pricing)$/.test(name)) event('tab_view', {tab_name: name});
    }
    var link = e.target.closest('a[href]');
    if (link) {
      var url = new URL(link.href, location.href);
      var drill = url.pathname.split('/').pop();
      if (url.origin === location.origin && DRILL.test(drill)) event('drill_open', {drill_name: drill.replace('.html', '')});
    }
    // checkout_click is sent by pricing-checkout.js (and parents.html) only when the player is really sent to
    // Stripe (since 2026-12-18); a press that stops first is checkout_blocked {reason}.
  }, true);
})();
/* Pocket-only optional control: existing buttons remain usable if loading fails. */
(function(){
if(!/pocket-pressure-3d\.html$/.test(location.pathname))return;
var script=document.createElement('script');script.src='pocket-joystick.js';
script.onerror=function(){var msg=document.getElementById('msg');if(msg)msg.textContent='Joystick could not load. Use the movement buttons or keyboard.'};
document.head.appendChild(script);
})();
