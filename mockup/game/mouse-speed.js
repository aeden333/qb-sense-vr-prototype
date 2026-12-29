// Mouse speed for the 3D drills: how far the view turns as the mouse moves. 1 is the normal speed;
// higher reaches the sidelines with a smaller mouse movement, lower turns more gently. Saved in this
// browser, so it is the same in every 3D drill. Only shown on computers with a mouse (touch screens
// drag to look and keep their own speed).
// A page adds <script src="mouse-speed.js"></script> and an empty element with
// data-mouse-speed style="display:none" where the slider goes, and multiplies its mouse aiming by qbMouseSpeed().
(function () {
  var KEY = 'qbsense_mouse_speed', MIN = 0.5, MAX = 2.5;
  function get() {
    var v = parseFloat(localStorage.getItem(KEY));
    return v >= MIN && v <= MAX ? v : 1;
  }
  window.qbMouseSpeed = get;
  function label(v) { return v.toFixed(1) + '×' + (v < 0.85 ? ' slow' : v > 1.25 ? ' fast' : ' normal'); }
  function mount() {
    var slot = document.querySelector('[data-mouse-speed]');
    if (!slot || window.qbApp || !window.matchMedia || !matchMedia('(pointer: fine)').matches) return;
    var v = get();
    slot.innerHTML = '<label for="mouseSpeed">Mouse speed:</label> <input id="mouseSpeed" type="range" min="' + MIN +
      '" max="' + MAX + '" step="0.1" value="' + v + '"> <span id="mouseSpeedText">' + label(v) + '</span>';
    slot.style.display = '';
    var input = slot.querySelector('input'), text = slot.querySelector('span');
    input.addEventListener('input', function () {
      var n = Number(input.value);
      text.textContent = label(n);
      try { localStorage.setItem(KEY, String(n)); } catch (e) {}
    });
    input.addEventListener('change', function () {
      if (window.qbTrack) window.qbTrack('mouse_speed_set', { value: Number(input.value) });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
