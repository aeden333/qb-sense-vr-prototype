// Settings: a button next to Log out on the home screen (index.html) opens every drill setting in one place.
// The drills no longer have a settings box of their own (user's request, 2026-12-19); they read what is saved
// here, in this browser:
//   qbsense_height       eye height in the 3D view, 160-205 cm (read-throw.html)
//   qbsense_fov          field of view, 40-75 (read-throw.html)
//   qbsense_mouse_speed  0.5-2.5 (mouse-speed.js)
//   qbsense_throw_help_level  strong | normal | off (throw-help.js)
//   qbsense_throw_camera on | off (throw-camera.js)
//   qbsense_throw_sound  on | off (throw-sound.js)
//   qbsense_graphics     auto | high | light (realism.js; Auto and Light also forget the "too slow" marks)
//   qbsense_winter       on | off (winter.js; the row is only here while there is snow)
//   qbsense_lang         the language of the site (lang.js); "Reset to defaults" leaves it as it is
(function () {
  'use strict';
  var button = document.getElementById('logoutButton');
  if (!button || document.getElementById('settingsButton')) return;

  function read(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }
  function num(key, min, max, fallback) { var v = parseFloat(read(key)); return v >= min && v <= max ? v : fallback; }
  function reduced() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

  var style = document.createElement('style');
  style.textContent = '#settingsButton{background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.25);padding:8px 12px;border-radius:6px;font-weight:800;font-size:11px;letter-spacing:.06em;text-transform:uppercase;cursor:pointer}'
    + '.qb-head-btns{display:flex;align-items:center;gap:8px;flex:none}'
    + '#settingsButton:hover,#logoutButton:hover{background:rgba(255,255,255,.18)}'
    + '.qb-set{position:fixed;inset:0;z-index:2147482950;display:grid;place-items:center;padding:16px;background:rgba(3,8,18,.72);font-family:system-ui,-apple-system,"Segoe UI",Arial,sans-serif}'
    + '.qb-set[hidden]{display:none}'
    + '.qb-set-box{width:min(460px,100%);max-height:calc(100dvh - 32px);overflow:auto;padding:20px 20px 16px;border:1px solid rgba(148,163,184,.25);border-radius:16px;background:linear-gradient(180deg,#0F1F38,#0A1628);color:#E2E8F0;box-shadow:0 20px 60px rgba(0,0,0,.5)}'
    + '.qb-set h2{margin:0 0 4px;font-size:22px;color:#fff;text-transform:none;letter-spacing:0}'
    + '.qb-set p.qb-set-sub{margin:0 0 14px;color:#94A3B8;font-size:13px;line-height:1.4}'
    + '.qb-set h3{margin:14px 0 6px;color:#FACC15;font-size:11px;letter-spacing:.14em;text-transform:uppercase}'
    + '.qb-set-row{display:grid;grid-template-columns:120px 1fr auto;align-items:center;gap:10px;padding:8px 0;border-top:1px solid rgba(148,163,184,.12);font-size:14px}'
    + '.qb-set-row label{font-weight:700;color:#fff}'
    + '.qb-set-row input[type=range]{width:100%;accent-color:#FACC15}'
    + '.qb-set-row select{grid-column:2/4;padding:7px 9px;border:1px solid rgba(148,163,184,.35);border-radius:8px;background:#13233D;color:#fff;font:600 14px system-ui,Arial,sans-serif}'
    + '.qb-set-row output{min-width:86px;text-align:right;color:#CBD5E1;font-size:13px}'
    + '.qb-set-row small{grid-column:1/4;margin-top:-4px;color:#94A3B8;font-size:12px;line-height:1.35}'
    + '.qb-set-admin{display:block;margin-bottom:10px;padding:11px 14px;border:1px solid rgba(250,204,21,.5);border-radius:10px;color:#FACC15;font-weight:800;text-decoration:none}.qb-set-admin[hidden]{display:none}'
    + '.qb-set-legal{display:inline-block;margin-top:8px;padding:8px 0;color:#94A3B8;font-size:13px}'
    + '.qb-set-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px}'
    + '.qb-set-foot button{padding:10px 16px;border-radius:10px;font:800 14px system-ui,Arial,sans-serif;cursor:pointer;text-transform:none;letter-spacing:0}'
    + '.qb-set-done{background:#FACC15;color:#0A1628;border:0}'
    + '.qb-set-reset{background:transparent;color:#94A3B8;border:1px solid rgba(148,163,184,.3)}'
    + '@media (max-width:520px){.qb-set-row{grid-template-columns:96px 1fr auto;font-size:13px}.qb-set-row output{min-width:70px}}';
  document.head.append(style);

  var open = document.createElement('button');
  open.id = 'settingsButton';
  open.type = 'button';
  open.textContent = 'Settings';
  open.setAttribute('aria-haspopup', 'dialog');
  // Side by side with Log out, also where the header stacks on a phone.
  var pair = document.createElement('div');
  pair.className = 'qb-head-btns';
  button.before(pair);
  pair.append(open, button);

  var heightText = function (v) { return v + ' cm'; };
  var fovText = function (v) { return v < 50 ? 'zoomed' : v > 62 ? 'wide' : 'natural'; };
  var speedText = function (v) { return v.toFixed(1) + '×' + (v < 0.85 ? ' slow' : v > 1.25 ? ' fast' : ' normal'); };

  var SETTINGS = [
    { language: true, label: '🌐 Language' },
    { group: '3D view' },
    { key: 'qbsense_height', label: 'Your height', type: 'range', min: 160, max: 205, step: 1, def: 185, text: heightText, note: 'Sets your eye level in the 3D quarterback view.' },
    { key: 'qbsense_fov', label: 'Field of view', type: 'range', min: 40, max: 75, step: 1, def: 55, text: fovText, note: 'Lower zooms in, higher shows more of the field.' },
    { key: 'qbsense_mouse_speed', label: 'Mouse speed', type: 'range', min: 0.5, max: 2.5, step: 0.1, def: 1, text: speedText, note: 'How fast the view turns with the mouse on a computer.' },
    { group: 'Throwing' },
    { key: 'qbsense_throw_help_level', label: 'Throw help', type: 'select', def: 'strong', options: [['strong', 'Strong'], ['normal', 'Normal'], ['off', 'Off (expert)']], note: 'How much the game steadies your throw. You still pick the receiver and the moment.' },
    { key: 'qbsense_throw_camera', label: 'After the throw', type: 'select', def: reduced() ? 'off' : 'on', options: [['on', 'Follow the ball'], ['off', 'Stay in QB view']] },
    { group: 'Sound and graphics' },
    { key: 'qbsense_throw_sound', label: 'Sound', type: 'select', def: 'on', options: [['on', 'On'], ['off', 'Off']], note: 'Sounds, and vibration on phones that have it.' },
    { key: 'qbsense_graphics', label: 'Graphics', type: 'select', def: 'auto', options: [['auto', 'Auto'], ['high', 'High'], ['light', 'Light']], note: window.qbApp ? 'High has real shadows and reflections; Light runs smoother on older phones.' : 'High has real shadows and reflections; Light is for phones and slower computers.' }
  ];
  // On phones and tablets a pass goes to the receiver who is tapped (read-throw.html, "Tap to throw"): there is nothing to steady.
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) SETTINGS = SETTINGS.filter(function (s) { return s.key !== 'qbsense_throw_help_level'; });
  // The iPhone app has no mouse.
  if (window.qbApp) SETTINGS = SETTINGS.filter(function (s) { return s.key !== 'qbsense_mouse_speed'; });
  // Until March 1, 2027, the same day as in winter.js.
  if (Date.now() < Date.UTC(2027, 2, 1)) SETTINGS.push({ key: 'qbsense_winter', label: 'Winter field', type: 'select', def: 'on', options: [['on', 'On'], ['off', 'Off']], note: 'Snow on the 3D field until the end of February. It shows the next time you open a drill.' });

  // A choice here loads the page again in that language.
  function languageRow(s) {
    var row = document.createElement('div'), label = document.createElement('label'), select = document.createElement('select');
    row.className = 'qb-set-row';
    label.htmlFor = select.id = 'set_qbsense_lang';
    label.textContent = s.label;
    select.setAttribute('translate', 'no');
    Object.keys(window.qbLang.names).forEach(function (code) { var op = document.createElement('option'); op.value = op.lang = code; op.textContent = window.qbLang.names[code]; select.append(op); });
    select.value = window.qbLang.code;
    select.addEventListener('change', function () { window.qbLang.set(select.value, 'settings'); });
    row.append(label, select);
    return row;
  }

  var dialog = document.createElement('div');
  dialog.className = 'qb-set';
  dialog.hidden = true;
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'qbSetTitle');
  var box = document.createElement('div');
  box.className = 'qb-set-box';
  box.innerHTML = '<h2 id="qbSetTitle">Settings</h2><p class="qb-set-sub">Saved on this device and used in every drill.</p>';
  // Admin accounts only: the list of every account and its package. The server checks it again (api/accounts.js).
  var accounts = document.createElement('a');
  accounts.href = 'accounts.html';
  accounts.className = 'qb-set-admin';
  accounts.textContent = 'All accounts →';
  function forAdmin() { accounts.hidden = !(window.qbAccount && window.qbAccount.admin) || Boolean(window.qbApp); }
  forAdmin();
  window.addEventListener('qbplan', forAdmin);
  box.append(accounts);
  var controls = [];
  SETTINGS.forEach(function (s) {
    if (s.group) { var h = document.createElement('h3'); h.textContent = s.group; box.append(h); return; }
    if (s.language) { if (window.qbLang) box.append(languageRow(s)); return; }
    var row = document.createElement('div');
    row.className = 'qb-set-row';
    var id = 'set_' + s.key;
    var label = document.createElement('label');
    label.htmlFor = id;
    label.textContent = s.label;
    row.append(label);
    var input;
    if (s.type === 'range') {
      input = document.createElement('input');
      input.type = 'range'; input.min = s.min; input.max = s.max; input.step = s.step;
      var out = document.createElement('output');
      out.htmlFor = id;
      row.append(input, out);
      s.load = function () { input.value = num(s.key, s.min, s.max, s.def); out.textContent = s.text(Number(input.value)); };
      input.addEventListener('input', function () { out.textContent = s.text(Number(input.value)); write(s.key, String(Number(input.value))); });
    } else {
      input = document.createElement('select');
      s.options.forEach(function (o) { var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; input.append(op); });
      row.append(input);
      s.load = function () { var v = read(s.key); input.value = s.options.some(function (o) { return o[0] === v; }) ? v : s.def; };
      input.addEventListener('change', function () {
        write(s.key, input.value);
        if (s.key === 'qbsense_graphics' && input.value !== 'high') { try { localStorage.removeItem('qbsense_graphics_slow'); localStorage.removeItem('qbsense_graphics_low'); } catch (e) {} }
      });
    }
    input.id = id;
    input.addEventListener('change', function () { if (window.qbTrack) window.qbTrack('setting_changed', { setting: s.key.replace('qbsense_', ''), value: String(input.value) }); });
    if (s.note) { var small = document.createElement('small'); small.textContent = s.note; row.append(small); }
    controls.push(s);
    box.append(row);
  });
  var legal = document.createElement('a');
  legal.href = 'withdraw.html?do=cancel';
  legal.className = 'qb-set-legal';
  legal.textContent = 'How to cancel';
  box.append(legal);
  var foot = document.createElement('div');
  foot.className = 'qb-set-foot';
  var reset = document.createElement('button');
  reset.type = 'button'; reset.className = 'qb-set-reset'; reset.textContent = 'Reset to defaults';
  var done = document.createElement('button');
  done.type = 'button'; done.className = 'qb-set-done'; done.textContent = 'Done';
  foot.append(reset, done);
  box.append(foot);
  dialog.append(box);
  document.body.append(dialog);

  function show() { controls.forEach(function (s) { s.load(); }); dialog.hidden = false; done.focus({ preventScroll: true }); box.scrollTop = 0; if (window.qbTrack) window.qbTrack('settings_open', {}); }
  function hide() { dialog.hidden = true; open.focus(); }
  open.addEventListener('click', show);
  done.addEventListener('click', hide);
  dialog.addEventListener('click', function (e) { if (e.target === dialog) hide(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !dialog.hidden) hide(); });
  reset.addEventListener('click', function () {
    controls.forEach(function (s) { try { localStorage.removeItem(s.key); } catch (e) {} });
    try { localStorage.removeItem('qbsense_graphics_slow'); localStorage.removeItem('qbsense_graphics_low'); } catch (e) {}
    controls.forEach(function (s) { s.load(); });
  });
})();
