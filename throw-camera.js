// The camera after a throw in Read & Throw: it leaves the quarterback's eyes with the ball, follows it
// from behind, then frames the receiver with the defenders around him and the run that follows.
// Replays keep the quarterback's view. One setting turns it off; it is saved in this browser.
// A page adds <script src="throw-camera.js"></script> and an empty element with data-throw-camera where
// the menu goes.
//
//   const flight = window.qbThrowCamera(THREE, onChange);
//   flight.enabled();
//   flight.place(camera, { eye, yaw, pitch, since, at, middle, ball, action }); // how far it has left him, 0 to 1
//     since: seconds since the ball left; at: seconds until it arrives; middle: x of the middle of the field
//     ball(s): where the ball is "s" seconds after the throw, until it arrives
//     action(s): the ground spot of the play at "s" (under the ball, then under whoever has it)
//
// Everything follows from the time, so slow motion and slow devices show the same moves.
(function () {
  'use strict';
  var KEY = 'qbsense_throw_camera', on = true, changed = null;
  // Off at first for a device set to show less motion.
  try { on = !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  try { on = (localStorage.getItem(KEY) || (on ? 'on' : 'off')) === 'on'; } catch (e) {}

  window.qbThrowCamera = function (THREE, onChange) {
    changed = onChange;
    var clamp = THREE.MathUtils.clamp;
    var smooth = function (t) { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
    function place(camera, o) {
      var land = o.ball(o.at), along = new THREE.Vector3(-Math.sin(o.yaw), 0, -Math.cos(o.yaw)); // the way he threw it
      var across = new THREE.Vector3(-along.z, 0, along.x);
      // Off to the side of the middle of the field, so that the sideline and the stands are behind the action.
      var inside = across.x * (o.middle - land.x) >= 0 ? 1 : -1;
      // The action, averaged over half a second so that cuts and tackles do not shake the view.
      var focus = new THREE.Vector3();
      for (var i = -4; i <= 4; i++) focus.add(o.action(Math.max(0, o.since + i * 0.07)));
      focus.multiplyScalar(1 / 9).setY(0);
      // Behind the ball, looking where it is going.
      var ball = o.ball(Math.min(o.since, o.at)), spot = ball.clone().addScaledVector(along, -4.5);
      spot.y = Math.max(2.6, ball.y + 1.2);
      var target = ball.clone().lerp(land, 0.6);
      // Then behind the catch, off to one side and higher up. Until the ball is there, that is where it lands.
      var early = land.clone().setY(0).sub(focus).multiplyScalar(1 - smooth((o.since - o.at + 0.3) / 0.6));
      var view = focus.clone().setY(1).add(early);
      var after = focus.clone().add(early).addScaledVector(along, -6.4).addScaledVector(across, inside * 3).setY(3.9);
      // (A ball tipped at the line is there at once: the camera still takes its time.)
      var trip = Math.max(0.9, o.at), settle = smooth((o.since - trip * 0.35) / (trip * 0.65));
      spot.lerp(after, settle);
      target.lerp(view, settle);
      // Out of the quarterback's eyes: from where he was looking.
      var leave = smooth(o.since / 0.6);
      camera.position.copy(spot);
      camera.up.set(0, 1, 0);
      camera.lookAt(target);
      var there = camera.quaternion.clone();
      camera.rotation.set(o.pitch, o.yaw, 0, 'YXZ');
      camera.quaternion.slerp(there, leave);
      camera.position.copy(o.eye).lerp(spot, leave);
      return leave;
    }
    return { place: place, enabled: function () { return on; } };
  };

  function mount() {
    var slot = document.querySelector('[data-throw-camera]');
    if (!slot) return;
    slot.innerHTML = '<label for="throwCamera">After the throw:</label> <select id="throwCamera" title="What you see once the ball is gone. Replays always keep the quarterback\'s view."><option value="on">Follow the ball</option><option value="off">Stay in QB view</option></select>';
    var menu = slot.querySelector('select');
    menu.value = on ? 'on' : 'off';
    menu.addEventListener('change', function () {
      on = menu.value === 'on';
      try { localStorage.setItem(KEY, menu.value); } catch (e) {}
      if (changed) changed();
      menu.blur();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
