// Made by build_lang.py from the site's lang.js: do not edit by hand. The app changes its language while it is open (qbLang.use).
// The language of the site. Every page loads this file first (one line in its <head>), before all other scripts.
//
// ENGLISH: nothing is changed. The pages are shown exactly as they are written; this file only fills the language
// menus (elements with data-qb-lang).
//
// ANOTHER LANGUAGE: the files lang/<code>.js (every page), lang/<code>-app.js (index.html) and
// lang/<code>-drills.js (drills and playbook) are loaded before the page is built. They hold pairs
// "English text": "translation". Every text is exchanged as it appears: on the page, also when a script writes it
// later, on drawings (canvas), in browser messages, and in what a player shares.
//   - A text without a pair stays English. So a new or changed text never breaks a page: add a pair for it.
//   - Numbers and prices always come from the English text, whatever number stands in the pair. A # stands for any
//     number (#1, #2 when the order changes). So a price can never differ between two languages.
//   - {name} stands for a part that changes; it is translated on its own ({name!}: left as it is).
//   - {day|days} follows the number before it ({>is|are}: the number after it): one, more. Russian has three: {one|few|many}.
//   - Big and small letters do not matter: "Next play" also stands for "next play" and "NEXT PLAY".
//   - "@pause Play": only for the element with id="pause" (or data-page="pause"), where a word means something else
//     (to play a replay) or has to be shorter ("@live Live Training" is the tab).
//   - <b>, <a>, ... inside a sentence are written without attributes, in the same order in the translation.
//   - The page's own scripts keep reading ENGLISH: textContent, nodeValue, data, option.text and document.title give
//     what the page wrote, not what is shown. Code that compares or searches a text works as before.
//   - An <option> without a value gets its English text as its value first, so saved results stay the same.
//   - Something people typed themselves: put translate="no" on its element, or add it to KEEP.
//   - Not translated: terms.html and privacy.html (only the English text is valid), emails, the video and pictures.
//
// TO ADD A LANGUAGE: one line in LANGS, its three files in lang/, and its texts in offline.html.
// TO FIND MISSING TEXTS: open a page with ?lang-check at the end of its address, use it, then type
// qbLang.missing() in the browser's console.
(function () {
  'use strict';
  if (window.qbLang) return;
  var LANGS = { en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch' };
  var TAG = { pt: 'pt-BR', zh: 'zh-CN' }; // the exact language, where the short code is not enough: Brazil, Simplified Chinese
  var STRIPE = { es: 'es-419', zh: 'zh' }; // Stripe's code for a language where it is another one (the payment page's "locale")
  var KEEP = '[translate="no"],#welcomeName';
  var DRILLS = /^(read-throw|pocket-pressure-3d|blitz-3d|blitz-sim|redzone-sim|progression-sim|game-scenarios|twominute-sim|playbook)$/;
  var KEY = 'qbsense_lang'; // the player's own choice, on this device
  var page = (location.pathname.split('/').pop() || 'index').replace(/\.html$/, '');

  function known(code) {
    code = String(code || '').toLowerCase().split(/[-_]/)[0];
    return Object.prototype.hasOwnProperty.call(LANGS, code) ? code : '';
  }
  // ?lang=es in the address, then the saved choice, then the browser's own languages in their order, then English.
  function choose() {
    var asked = /[?&]lang=([\w-]+)/.exec(location.search), code = asked && known(asked[1]);
    try {
      if (code) { localStorage.setItem(KEY, code); return code; }
      code = known(localStorage.getItem(KEY));
      if (code) return code;
    } catch (e) { if (code) return code; }
    var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (var i = 0; i < list.length; i++) { code = known(list[i]); if (code) return code; }
    return 'en';
  }
  var code = 'en'; // the app says which one

  // A new choice loads the page again in that language. "from" is where the menu stands (for the statistics).
  function set(next, from) {
    next = known(next);
    if (!next || next === code) return;
    var kept = false;
    try { localStorage.setItem(KEY, next); kept = localStorage.getItem(KEY) === next; } catch (e) {}
    try { if (window.qbTrack) window.qbTrack('language_pick', { language: next, from: from || page, transport_type: 'beacon' }); } catch (e) {}
    var url = location.href.replace(/([?&])lang=[\w-]*(&|(?=#|$))/, function (all, a, b) { return b ? a : ''; });
    if (!kept) { var cut = url.split('#'); url = cut[0] + (cut[0].indexOf('?') < 0 ? '?' : '&') + 'lang=' + next + (cut[1] !== undefined ? '#' + cut[1] : ''); }
    if (url === location.href) location.reload(); else location.replace(url);
  }
  // Back to a page the browser had kept as it was, after changing the language on another one.
  window.addEventListener('pageshow', function (event) { if (event.persisted && choose() !== code) location.reload(); });

  // ---------------------------------------------------------------- The menu
  var GLOBE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9.2"/><path d="M2.8 12h18.4M12 2.8c5 5.6 5 12.8 0 18.4M12 2.8c-5 5.6-5 12.8 0 18.4"/></svg>';
  // The browser's own menu lies, unseen, over the globe and the name, so it opens like any menu on every phone.
  function menu(from, short) {
    var box = document.createElement('span'), name = document.createElement('span'), select = document.createElement('select');
    box.className = 'qb-lang' + (short ? ' short' : '');
    box.setAttribute('translate', 'no');
    box.innerHTML = GLOBE;
    name.className = 'qb-lang-name';
    name.textContent = short && !/^(zh|ja|ko)$/.test(code) ? code.toUpperCase() : LANGS[code];
    select.setAttribute('aria-label', code === 'en' ? 'Language' : say('Language') + ' / Language');
    Object.keys(LANGS).forEach(function (c) {
      var option = document.createElement('option');
      option.value = c; option.lang = c; option.textContent = LANGS[c]; option.selected = c === code;
      select.appendChild(option);
    });
    select.addEventListener('change', function () { set(select.value, from); });
    box.appendChild(name); box.appendChild(select);
    return box;
  }
  var styled = false;
  function style() {
    if (styled) return;
    styled = true;
    var css = document.createElement('style');
    css.textContent = '.qb-lang{position:relative;display:inline-flex;align-items:center;gap:.4em;min-height:44px;padding:0 .3em;color:inherit;font-weight:600;font-size:1rem;line-height:1;white-space:nowrap;cursor:pointer}'
      + '.qb-lang svg{flex:none;display:block}.qb-lang-name::after{content:"";display:inline-block;width:.34em;height:.34em;margin:0 .1em .2em .5em;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(45deg)}'
      + '.qb-lang select{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;opacity:0;font-size:16px;color:#0A1628;background:#fff;cursor:pointer;-webkit-appearance:none;appearance:none}'
      + '@media (max-width:440px){[data-icon] .qb-lang-name{display:none}[data-icon] .qb-lang{padding:0 .15em}[data-icon] .qb-lang select{left:-8px;width:calc(100% + 16px)}}.qb-lang:hover .qb-lang-name{text-decoration:underline;text-underline-offset:4px}.qb-lang:focus-within{outline:3px solid #F2A33A;outline-offset:2px;border-radius:6px}';
    document.head.appendChild(css);
  }
  // <span data-qb-lang="landing"></span>, with data-short for "ES" instead of "Español", and data-icon for only the globe on phones.
  function menus() {
    [].forEach.call(document.querySelectorAll('[data-qb-lang]'), function (place) {
      if (place.firstChild) return;
      style();
      place.appendChild(menu(place.getAttribute('data-qb-lang'), place.hasAttribute('data-short')));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', menus); else menus();

  // tag: the language for Firebase's mails and window. stripe: for the payment page. Empty in English: both go by the browser, as before.
  var api = window.qbLang = { code: code, names: LANGS, tag: code === 'en' ? '' : TAG[code] || code, stripe: code === 'en' ? '' : STRIPE[code] || TAG[code] || code, set: set, menu: function (from, short) { style(); return menu(from, short); }, t: say, add: function () {}, missing: function () { return []; } };
  function say(text) { return text; }
  var ready = false, busy = false, next = '', restart, again;
  api.use = function (wanted, then) {
    wanted = known(wanted) || 'en';
    if (busy) { next = wanted; return; }
    if (wanted === code) { if (then) then(); return; }
    code = api.code = wanted;
    api.tag = code === 'en' ? '' : TAG[code] || code;
    api.stripe = code === 'en' ? '' : STRIPE[code] || api.tag;
    if (!ready) { ready = true; install(); }
    restart();
    busy = true;
    var files = code === 'en' ? [] : ['', '-app', '-mock'], left = files.length;
    function loaded() {
      if (left-- > 0) return;
      busy = false;
      again();
      if (then) then();
      if (next) { wanted = next; next = ''; api.use(wanted, then); }
    }
    files.forEach(function (part) {
      var script = document.createElement('script');
      script.async = false; script.src = 'lang/' + code + part + '.js'; script.onload = script.onerror = loaded;
      document.head.appendChild(script);
    });
    loaded();
  };
  function install() {

  // ================================================================ From here on: every language but English

  // ---------------------------------------------------------------- The dictionary
  // For a lookup every number becomes "#". In a finished translation number n is one character, TOKEN + n, until the
  // numbers of the English text are put in.
  // Numbers of a part that stays English are RAW + n: they are not rewritten (see number).
  var NUM = /#\d*|\d+(?:[.,:]\d+)*/g, TOKEN = 0xE100, RAW = 0xE200, TOKENS = /[\uE100-\uE1FF]/g, ALL = /[\uE100-\uE2FF]/g;
  var LETTERS = /[A-Za-z\u00C0-\u024F]/;
  var pairs = new Map(), small = new Map(), templates = [], plans = new Map(), places = {};
  // How the language writes what the pairs do not say. A dictionary file gives its own with add(pairs, ways):
  //   decimal, thousands: "2,5" and "1.338"; marks: signs after a text (":" in Chinese, a space before it in French);
  //   join: what stands between two sentences (nothing in Chinese and Japanese); nouns: capitals stay capitals (German)
  var ways = { decimal: '.', thousands: ',', marks: {}, join: ' ', nouns: false }, plural = window.Intl && Intl.PluralRules ? new Intl.PluralRules(api.tag) : null;
  var check = /[?&]lang-check\b/.test(location.search), gaps = new Map();
  try { if (check) sessionStorage.setItem(KEY + '_check', '1'); else check = sessionStorage.getItem(KEY + '_check') === '1'; } catch (e) {}

  function token(i) { return String.fromCharCode(TOKEN + i); }
  function tidy(s) { return String(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, ' ').trim(); }
  function count(k) { var n = 0; for (var i = k.indexOf('#'); i >= 0; i = k.indexOf('#', i + 1)) n++; return n; }
  // The English text itself, with its numbers as characters.
  function plain(k, base) { return k.replace(/#/g, function () { return String.fromCharCode(RAW + base++); }); }

  api.add = function (list, own) {
    if (own) Object.assign(ways, own);
    Object.keys(list).forEach(function (en) {
      var nums = [], k = tidy(en).replace(NUM, function (n) { nums.push(n); return '#'; }), used = {}, next = 0, place = /^@(\w+) /.exec(k);
      if (place) places[place[1]] = true;
      var to = list[en].replace(/#(\d)?(?!\d)|\d+(?:[.,:]\d+)*/g, function (n, which) {
        var i;
        // "#2": receiver #2 when the English text has it, otherwise the second number.
        if (n.charAt(0) === '#') { if (which) { i = nums.indexOf(n); return token(i >= 0 ? i : which - 1); } while (nums[next] !== '#' && next < nums.length) next++; return token(next++); }
        for (i = 0; i < nums.length; i++) if (nums[i] === n && !used[i]) { used[i] = true; return token(i); }
        i = nums.indexOf(n);
        return i >= 0 ? token(i) : n;
      });
      if (/\{\w+\}/.test(k)) templates.push(template(k, to)); else {
        pairs.set(k, to);
        if (!small.has(k.toLowerCase())) small.set(k.toLowerCase(), to);
      }
    });
    templates.sort(function (a, b) { return b.size - a.size; });
    plans.clear();
  };
  function template(k, to) {
    var cut = k.split(/\{(\w+)\}/), key = '', size = 0;
    var source = cut.map(function (part, i) {
      if (i % 2) return '(.+?)';
      size += part.length;
      if (part.length > key.length) key = part;
      return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }).join('');
    return { re: new RegExp('^' + source + '$'), cut: cut, key: key, size: size, to: to, whole: ends(k) };
  }

  // Where a sentence ends: . ! ? and the next one starts with a capital, a number or a sign.
  var SHORT = /(?:^|[\s(])(?:vs|yds?|no|st|e\.g|i\.e|min|max|approx)$/i;
  function ends(k) { return sentences(k).parts.length > 1; }
  function sentences(k) {
    var parts = [], gapsBetween = [], from = 0, depth = 0, i = 0, j, c;
    while (i < k.length) {
      c = k.charAt(i);
      if (c === '<') {
        j = k.indexOf('>', i);
        if (j < 0) break;
        if (k.slice(i, j + 1) === '<br>') {
          if (!depth) { parts.push(k.slice(from, i).trim()); gapsBetween.push('<br>'); from = j + 1; }
        } else depth += k.charAt(i + 1) === '/' ? -1 : 1;
        // A sentence that stands in a tag: "<span>Wrong read.</span> The defense played coverage."
        if (!depth && /[.!?\u2026]<\/\w+$/.test(k.slice(from, j)) && /^ [A-Z#"'(<{\u2190-\uFFFF]/.test(k.slice(j + 1, j + 3))) { parts.push(k.slice(from, j + 1)); gapsBetween.push(' '); from = j + 2; }
        i = j + 1;
        continue;
      }
      if (!depth && (c === '.' || c === '!' || c === '?' || c === '\u2026')) {
        j = i + 1;
        while (/["')\]]/.test(k.charAt(j))) j++;
        if (k.charAt(j) === ' ' && /[A-Z#"'(<{\u2190-\uFFFF]/.test(k.charAt(j + 1)) && !(c === '.' && SHORT.test(k.slice(from, i)))) {
          parts.push(k.slice(from, j)); gapsBetween.push(' '); from = j + 1; i = from; continue;
        }
      }
      i++;
    }
    parts.push(k.slice(from).trim());
    return { parts: parts, between: gapsBetween };
  }
  function balanced(k) { return (k.match(/<\w+>/g) || []).length - (k.match(/<br>/g) || []).length === (k.match(/<\/\w+>/g) || []).length; }
  // Weaker places to cut, when a sentence as a whole is not known.
  function pieces(k) {
    var signs = [' \u00B7 ', ' | ', ' \u2022 ', ' \u2014 ', ' \u2013 ', '; '], i, cut;
    for (i = 0; i < signs.length; i++) {
      if (k.indexOf(signs[i]) < 0) continue;
      cut = k.split(signs[i]);
      if (cut.every(balanced)) return { parts: cut, between: cut.slice(1).map(function () { return signs[i]; }) };
    }
    i = k.indexOf(': ');
    if (i > 0 && balanced(k.slice(0, i))) return { parts: [k.slice(0, i + 1), k.slice(i + 2)], between: [' '] };
    i = /^\((.+)\)$/.exec(k);
    // "(A (b))" is one pair of brackets around the whole, "(a) and (b)" is not.
    if (i && !/^[^(]*\)/.test(i[1])) return { parts: ['(', i[1], ')'], between: ['', ''] };
    i = /^(.+?) (\(.+\))([.!?:]?)$/.exec(k);
    if (i && balanced(i[1])) return { parts: [i[1], i[2], i[3]], between: [' ', ''] };
    return null;
  }

  // The first letter of a translation, big or small like the English one. Abbreviations (VR, QB) and German nouns stay big.
  function like(text, first) {
    var big = first !== first.toLowerCase();
    return text.replace(/^([^\p{L}\uE100-\uE2FF]*)(\p{L})(?=(\p{Lu}?))/u, function (all, before, letter, next) {
      return big ? before + letter.toUpperCase() : next || ways.nouns ? all : before + letter.toLowerCase();
    });
  }
  function pair(k) {
    var found = pairs.get(k), low, cut, rest;
    if (found !== undefined) return found;
    // The same words with other big and small letters. ALL BIG stays all big.
    low = k.toLowerCase();
    if (k !== k.toUpperCase() || !/[A-Z][^A-Z]*[A-Z]/.test(k)) { if ((found = small.get(low)) !== undefined) return like(found, k.replace(/^[^A-Za-z]*/, '')[0] || 'A'); } else if ((found = small.get(low)) !== undefined) return found.replace(/\{[^{}|]*\}|[^{}]+/g, function (part) { return part.charAt(0) === '{' ? part : part.toUpperCase(); });
    // The same words after a sign, or before one: "\u2190 Drills", "Packages \u2192", "Coverage:".
    cut = /^([^\w#<>{}()"'\u00BF\u00A1\u00C0-\u024F]+)(.+)$/.exec(k);
    if (cut && (rest = pair(cut[2])) !== undefined) return cut[1] + rest;
    cut = /^(.*[\w)"'#%!?])(\s*(?:[.:\u2026]+|[^\w\s)"'#%!?<>{}.,:\u2026]+))$/.exec(k);
    if (cut && (rest = pair(cut[1])) !== undefined) return rest + (ways.marks[cut[2]] || cut[2]);
    // The same words without the dot of the pair.
    if (/[\w)"'%]$/.test(k) && (rest = small.get(low + '.')) !== undefined && /[.\u3002]$/.test(rest)) return like(rest.slice(0, -1), k.replace(/^[^A-Za-z]*/, '')[0] || 'A');
    return undefined;
  }
  function byTemplate(k, base, whole) {
    for (var t = 0; t < templates.length; t++) {
      var one = templates[t];
      if (one.whole !== whole || k.indexOf(one.key) < 0) continue;
      var m = one.re.exec(k);
      if (!m) continue;
      var got = {}, at = base, numbers = [], fine = true;
      for (var i = 0; i < one.cut.length && fine; i++) {
        var part = i % 2 ? m[(i + 1) / 2] : one.cut[i], n = count(part);
        if (i % 2) {
          fine = balanced(part) && !ends(part);
          if (fine) got[one.cut[i]] = { k: part, base: at };
        } else for (var q = 0; q < n; q++) numbers.push(at + q);
        at += n;
      }
      if (!fine) continue;
      return one.to.replace(TOKENS, function (c) { return token(numbers[c.charCodeAt(0) - TOKEN] || 0); }).replace(/\{(\w+)(!?)\}/g, function (all, name, raw) { // {one|more} stays for tr()
        var part = got[name];
        if (!part) return all;
        var done = raw ? null : plan(part.k, part.base);
        if (done === null) { if (!raw) gap(part.k, '{' + name + '} in "' + one.cut.join('|') + '"'); return plain(part.k, part.base); }
        return done;
      });
    }
    return null;
  }
  function byParts(k, base, cut) {
    if (!cut || cut.parts.length < 2) return null;
    var any = false, lost = [], out = '';
    cut.parts.forEach(function (part, i) {
      var done = LETTERS.test(part) ? plan(part, base) : null;
      if (done !== null) any = true; else { if (LETTERS.test(part)) lost.push(part); done = plain(part, base).replace(/ ?[:!?]$/, function (m) { return ways.marks[m] || m; }); }
      if (i < cut.between.length) done += cut.between[i] === ' ' && /[\u3000-\u30FF\uFF00-\uFFEF]$/.test(done) ? ways.join : ways.marks[cut.between[i]] || cut.between[i];
      out += done;
      base += count(part);
    });
    if (!any) return null;
    lost.forEach(function (part) { gap(part, 'part of "' + k + '"'); });
    return out;
  }
  // The translation of one text whose numbers start at number "base", or null.
  function plan(k, base) {
    if (!LETTERS.test(k)) return null;
    var found = pair(k), i;
    if (found !== undefined) return base ? found.replace(TOKENS, function (c) { return token(c.charCodeAt(0) - TOKEN + base); }) : found;
    found = byTemplate(k, base, true);
    if (found === null) found = byParts(k, base, sentences(k));
    if (found === null) found = byTemplate(k, base, false);
    // The same after a sign ("\u2022 ..."), or inside a tag.
    if (found === null && (i = /^([^\w#<>{}()"'\u00BF\u00A1\u00C0-\u024F]+)(.+)$/.exec(k)) && (found = plan(i[2], base)) !== null) found = i[1] + found;
    if (found === null && (i = inside(k)) && (found = plan(i[2], base)) !== null) found = i[1] + found + i[3];
    // A key behind the name of a button: "My eyes<span> (E)</span>".
    if (found === null && (i = /^([^<>]+?)(\s*<(\w+)> *\()([^<>()]{1,12})(\)<\/\3>)$/.exec(k)) && (found = plan(i[1], base)) !== null) { base += count(i[1]); found += i[2] + (plan(i[4], base) || plain(i[4], base)) + i[5]; }
    if (found === null) found = byParts(k, base, pieces(k));
    return found;
  }
  // A text that stands as a whole in one tag: ["", "<span>", "...", "</span>"], or null.
  function inside(k) {
    var m = /^(<(\w+)>)(.*)(<\/\2>)$/.exec(k), depth = 0, re = /<(\/?)(\w+)>/g, t;
    if (!m) return null;
    while ((t = re.exec(m[3]))) { if (t[2] !== 'br') depth += t[1] ? -1 : 1; if (depth < 0) return null; }
    return depth ? null : ['', m[1], m[3], m[4]];
  }
  function gap(k, where) { if (check && LETTERS.test(k) && !gaps.has(k)) gaps.set(k, where || ''); }
  function number(n) {
    if (n === undefined) return '';
    if (/^\d+\.\d+$/.test(n)) return n.replace('.', ways.decimal);
    return /^\d{1,3}(,\d{3})+$/.test(n) ? n.replace(/,/g, ways.thousands) : n;
  }
  // {one|more} or {one|few|many}: the word that fits the number before it, or after it with ">".
  function forms(p, nums) {
    return p.replace(/\{(>?)([^{}]*\|[^{}]*)\}/g, function (all, after, list, at) {
      var near = (after ? p.slice(at) : p.slice(0, at)).match(ALL), c = near && near[after ? 0 : near.length - 1].charCodeAt(0);
      var n = near ? Number(String(nums[c >= RAW ? c - RAW : c - TOKEN]).replace(/,/g, '')) : 2, kind = plural && n === n ? plural.select(n) : n === 1 ? 'one' : 'other';
      list = list.split('|');
      return list[kind === 'one' ? 0 : list.length > 2 && kind === 'many' ? 2 : 1];
    });
  }
  // The translation of a text, or null when it stays as it is.
  function tr(s, where) {
    if (!LETTERS.test(s)) return null;
    var nums = [], k = tidy(s).replace(NUM, function (n) { nums.push(n); return '#'; }), p = plans.get(k);
    if (p === undefined) {
      p = plan(k, 0);
      if (p === null) gap(k, where);
      if (plans.size > 4000) plans.clear();
      plans.set(k, p);
    }
    if (p === null) return null;
    if (p.indexOf('|') >= 0) p = forms(p, nums);
    return p.replace(ALL, function (c) { c = c.charCodeAt(0); return c >= RAW ? nums[c - RAW] : number(nums[c - TOKEN]); });
  }
  // For messages outside the page, line by line: always gives a text back.
  say = function (text) {
    if (typeof text !== 'string' || !text) return text;
    return text.split('\n').map(function (line) { var t = tr(line); return t === null ? line : t; }).join('\n');
  };
  api.t = say;
  api.missing = function (clear) { var all = Array.from(gaps, function (g) { return g[0] + (g[1] ? '   <- ' + g[1] : ''); }); if (clear) { gaps.clear(); plans.clear(); } return all; };

  // ---------------------------------------------------------------- The page
  function own(proto, name) { return proto && Object.getOwnPropertyDescriptor(proto, name); }
  var data = own(CharacterData.prototype, 'data'), content = own(Node.prototype, 'textContent'), nodeValue = own(Node.prototype, 'nodeValue');
  var optionText = own(HTMLOptionElement.prototype, 'text'), title = own(Document.prototype, 'title');
  if (!data || !content || !nodeValue || !window.MutationObserver || !window.WeakMap) return;

  var source = new WeakMap(); // a text on the page -> { en: what the page wrote, out: what is shown instead }
  function shown(node) { return data.get.call(node); }
  function english(node) { var s = source.get(node), now = shown(node); return s && s.out === now ? s.en : now; }
  function show(node, text) {
    var en = english(node);
    if (text === null) text = en;
    if (text === en) source.delete(node); else source.set(node, { en: en, out: text });
    if (shown(node) !== text) data.set.call(node, text);
  }
  function words(node) {
    if (node.nodeType === 3) return english(node);
    var out = '';
    for (var n = node.firstChild; n; n = n.nextSibling) if (n.nodeType === 1 || n.nodeType === 3) out += words(n);
    return out;
  }
  function reading(proto, name, native, read) {
    if (native && native.configurable && native.get) Object.defineProperty(proto, name, { configurable: true, enumerable: native.enumerable, get: read, set: native.set });
  }
  reading(CharacterData.prototype, 'data', data, function () { return this.nodeType === 3 ? english(this) : data.get.call(this); });
  reading(Node.prototype, 'nodeValue', nodeValue, function () { return this.nodeType === 3 ? english(this) : nodeValue.get.call(this); });
  reading(Node.prototype, 'textContent', content, function () { var t = this.nodeType; return t === 1 || t === 3 || t === 11 ? words(this) : content.get.call(this); });
  reading(HTMLOptionElement.prototype, 'text', optionText, function () { return words(this).replace(/\s+/g, ' ').trim(); });
  reading(Document.prototype, 'title', title, function () { var t = this.querySelector('head > title'); return t ? words(t).replace(/\s+/g, ' ').trim() : title.get.call(this); });

  // A sentence with <b>, <a>, ... in it is translated as one. Its element holds a text of its own and nothing but such tags.
  var INLINE = { A: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, SPAN: 1, SMALL: 1, BR: 1, SUP: 1, SUB: 1, MARK: 1, KBD: 1 };
  var OTHER = Object.keys(INLINE).map(function (t) { return ':not(' + t.toLowerCase() + ')'; }).join('');
  var NEVER = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, TEXTAREA: 1, IFRAME: 1 };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'aria-valuetext', 'alt', 'label'], WITH_ATTR = ATTRS.map(function (a) { return '[' + a + ']'; }).join(',');
  function flat(el) { return !el.querySelector(OTHER); }
  function direct(el) { for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(shown(n))) return true; return false; }
  // What a text belongs to: the sentence's element, or the text alone.
  function unit(node) {
    var el = node.parentNode;
    if (!el || el.nodeType !== 1 || NEVER[el.tagName] || el.closest(KEEP)) return null;
    if (!flat(el)) return node;
    var top = el;
    for (var up = el; INLINE[up.tagName] && up.parentNode && up.parentNode.nodeType === 1;) {
      up = up.parentNode;
      if (!flat(up)) break;
      if (direct(up)) top = up;
    }
    return top;
  }
  // For "@id ..." pairs: the element's id, or its data-page (the tabs of the app).
  function place(el) { return el && (el.id || el.getAttribute && el.getAttribute('data-page')); }
  // The translation with the spaces that stand around the English text. id: see place().
  function spaced(en, id) {
    var here = id && places[id] ? '@' + id + ' ' + tidy(en) : '', t = tr(here && pairs.has(here.replace(NUM, '#')) ? here : en);
    return t === null ? null : /^\s*/.exec(en)[0].replace(/\s+/, ' ') + t + /\s*$/.exec(en)[0].replace(/\s+/, ' ');
  }
  function one(node) {
    var en = english(node), t;
    // Where line breaks are kept (the result cards of the 3D drills): line by line.
    if (/\S *\n[^]*\S/.test(en) && /^(pre|break)/.test(getComputedStyle(node.parentNode).whiteSpace)) { t = say(en); if (t === en) t = null; } else t = spaced(en, place(node.parentNode));
    show(node, t);
    return t !== null;
  }
  function sentence(el) {
    var texts = [[]], key = '', tags = 0;
    (function walk(e) {
      for (var n = e.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) { key += english(n); texts[texts.length - 1].push(n); } else if (n.nodeType === 1) {
          var tag = n.tagName.toLowerCase();
          tags++;
          key += '<' + tag + '>'; texts.push([]);
          if (tag !== 'br') { walk(n); key += '</' + tag + '>'; texts.push([]); }
        }
      }
    })(el);
    if (!LETTERS.test(key.replace(/<[^>]*>/g, ''))) return;
    // The English text becomes the value of a choice that had none (see the top).
    if (el.tagName === 'OPTION' && !el.hasAttribute('value')) el.setAttribute('value', key.replace(/\s+/g, ' ').trim());
    if (!tags && texts[0].length === 1) { one(texts[0][0]); return; }
    var before = check ? new Map(gaps) : null, whole = tr(key), cut = whole === null ? null : whole.split(/<[^>]*>/);
    if (cut && cut.length === texts.length && cut.every(function (part, i) { return texts[i].length || !/\S/.test(part); })) {
      var last = cut.length - 1;
      cut.forEach(function (part, i) {
        if (!i && /^\s/.test(key)) part = ' ' + part;
        if (i === last && /\s$/.test(key)) part += ' ';
        texts[i].forEach(function (node, n) { show(node, n ? '' : part); });
      });
      return;
    }
    // Not known as one sentence: each part on its own, as far as it is known.
    var all = true;
    texts.forEach(function (list) { list.forEach(function (node) { if (LETTERS.test(english(node)) && !one(node)) all = false; }); });
    if (before) { if (all) { gaps = before; } else if (whole !== null) gap(tidy(key).replace(NUM, '#'), 'the tags of the translation do not fit'); }
  }
  function attributes(el, name) {
    var now = el.getAttribute(name), kept = source.get(el);
    if (!now || (kept && kept[name] === now) || el.closest(KEEP)) return;
    var t = tr(now);
    if (t === null || t === now) return;
    if (!kept) source.set(el, kept = {});
    kept[name] = t; kept['en ' + name] = now;
    el.setAttribute(name, t);
  }

  // Words in style rules, content:"...": exchanged in the rule itself.
  var read = new WeakSet();
  function rules(list) {
    [].forEach.call(list, function (rule) {
      if (rule.cssRules && rule.cssRules.length) rules(rule.cssRules);
      var now = rule.style && rule.style.content, next;
      if (!now || !LETTERS.test(now)) return;
      next = now.replace(/"((?:[^"\\]|\\.)*)"/g, function (all, text) { var t = spaced(text); return t === null ? all : '"' + t.replace(/["\\]/g, '\\$&') + '"'; });
      if (next !== now) rule.style.setProperty('content', next, rule.style.getPropertyPriority('content'));
    });
  }
  function styles() {
    [].forEach.call(document.styleSheets, function (sheet) {
      if (read.has(sheet) || sheet.href) return;
      read.add(sheet);
      try { rules(sheet.cssRules); } catch (e) {}
    });
  }

  // While the page is still loading, the last element is not complete yet: it waits for the next round.
  var waiting = new Set();
  function unfinished(node) {
    if (document.readyState !== 'loading') return false;
    for (var n = node; n && n !== document.body && n !== document.head; n = n.parentNode) if (n.nextSibling) return false;
    return true;
  }
  function gather(node, into) {
    var u;
    if (node.nodeType === 3) { if (/\S/.test(shown(node)) && (u = unit(node))) into.add(u); return; }
    if (node.nodeType !== 1 || NEVER[node.tagName]) return;
    for (var walk = document.createTreeWalker(node, 4, null, false), t = walk.nextNode(); t; t = walk.nextNode()) gather(t, into);
    if (node.matches(WITH_ATTR)) ATTRS.forEach(function (a) { attributes(node, a); });
    [].forEach.call(node.querySelectorAll(WITH_ATTR), function (el) { ATTRS.forEach(function (a) { attributes(el, a); }); });
  }
  function work(units) {
    units.forEach(function (u) {
      if (!u.isConnected) return;
      if (unfinished(u)) { waiting.add(u); return; }
      if (u.nodeType === 3) one(u); else sentence(u);
    });
    observer.takeRecords(); // these are only the changes made here
  }
  function round(records) {
    var units = waiting, styled = document.readyState !== 'complete', changed = new Set();
    waiting = new Set();
    records.forEach(function (r) {
      if (r.type === 'childList' && (r.target.nodeName === 'STYLE' || [].some.call(r.addedNodes, function (n) { return n.nodeName === 'STYLE'; }))) styled = true;
      if (r.type === 'attributes') attributes(r.target, r.attributeName);
      else if (r.type === 'characterData') { var s = source.get(r.target); if (!s || s.out !== shown(r.target)) gather(r.target, units); } else {
        [].forEach.call(r.addedNodes, function (n) { if (n.isConnected) gather(n, units); });
        changed.add(r.target);
      }
    });
    // A word taken out of a sentence, or a tag put in: the sentence as a whole again.
    changed.forEach(function (el) {
      if (el.firstElementChild) for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 && /\S/.test(shown(n))) { gather(n, units); break; }
    });
    if (styled) styles();
    work(units);
  }
  var observer = new MutationObserver(round);
  observer.observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  document.addEventListener('readystatechange', function () { round(observer.takeRecords()); });

  // ---------------------------------------------------------------- Dates, drawings, browser messages, sharing
  // A date without a language of its own: in the site's language, the way it is written where the browser is from (es-MX).
  var region;
  ['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString'].forEach(function (name) {
    var native = Date.prototype[name];
    Date.prototype[name] = function (where, how) { return native.call(this, where === undefined || (Array.isArray(where) && !where.length) ? region : where, how); };
  });
  function firstArgument(proto, name, change) {
    var native = proto && proto[name];
    if (typeof native !== 'function') return;
    try { proto[name] = function (first) { var all = [].slice.call(arguments); if (all.length) all[0] = change(first); return native.apply(this, all); }; } catch (e) {}
  }
  function drawn(text) { var t = typeof text === 'string' && text.length > 1 ? tr(text, 'drawing') : null; return t === null ? text : t; }
  [window.CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D].forEach(function (kind) {
    if (kind) ['fillText', 'strokeText', 'measureText'].forEach(function (name) { firstArgument(kind.prototype, name, drawn); });
  });
  ['alert', 'confirm', 'prompt'].forEach(function (name) { firstArgument(window, name, say); });
  if (window.Clipboard) firstArgument(Clipboard.prototype, 'writeText', say);
  if (window.Navigator) firstArgument(Navigator.prototype, 'share', function (what) { return what && Object.assign({}, what, { title: say(what.title), text: say(what.text) }); });

  // ---------------------------------------------------------------- Another language while the page is open
  restart = function () {
    document.documentElement.lang = api.tag || 'en';
    pairs = new Map(); small = new Map(); templates = []; plans = new Map(); places = {};
    ways = { decimal: '.', thousands: ',', marks: {}, join: ' ', nouns: false }; plural = window.Intl && Intl.PluralRules ? new Intl.PluralRules(api.tag || 'en') : null;
    region = TAG[code] || (navigator.languages || []).filter(function (l) { return known(l) === code; })[0] || code;
  };
  again = function () {
    [].forEach.call(document.querySelectorAll(WITH_ATTR), function (el) {
      var kept = source.get(el);
      if (!kept) return;
      source.delete(el);
      ATTRS.forEach(function (name) { if (kept[name] && kept[name] === el.getAttribute(name)) el.setAttribute(name, kept['en ' + name]); });
    });
    var units = new Set();
    gather(document.body, units);
    work(units);
  };
  }
})();
