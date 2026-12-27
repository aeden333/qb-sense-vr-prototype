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
  var ABOVE = 2; // metres the camera stays above the ball in the air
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
      // The action, averaged over about half a second, the middle counting most, so that cuts and tackles do not
      // shake the view and the camera slows down softly when the ball is caught.
      var focus = new THREE.Vector3(), total = 0, height = 0;
      for (var i = -6; i <= 6; i++) {
        var weight = 1 + Math.cos(i / 7 * Math.PI);
        focus.addScaledVector(o.action(Math.max(0, o.since + i * 0.07)), weight);
        height += o.ball(clamp(o.since + i * 0.07, 0, o.at)).y * weight;
        total += weight;
      }
      focus.multiplyScalar(1 / total).setY(0);
      height = height / total + ABOVE - 3.9;
      // Close behind the ball and above it, looking where it is going: so it is seen against the field, not the dark stands.
      var ball = o.ball(Math.min(o.since, o.at)), spot = ball.clone().addScaledVector(along, -3.6);
      spot.y = ball.y + ABOVE;
      var target = ball.clone().lerp(land, 0.6);
      // Then on to where it comes down. It never overtakes the ball: on a long pass the ball would be above and behind it.
      // Just before the catch it drops back and goes off to one side (less in a narrow window).
      var early = land.clone().setY(0).sub(focus).multiplyScalar(1 - smooth((o.since - o.at + 0.3) / 0.6));
      var view = focus.clone().setY(1).add(early);
      // (A ball tipped at the line is there at once: the camera still takes its time.)
      var trip = Math.max(0.9, o.at), settle = smooth((o.since - trip * 0.35) / (trip * 0.65));
      var catching = smooth((o.since - trip + 0.6) / 0.9);
      // Its height eases into the usual one as the ball comes down.
      var after = focus.clone().addScaledVector(along, -3.6 - 2.8 * catching).addScaledVector(across, inside * 3 * Math.min(1, camera.aspect) * catching);
      after.y = 3.9 + (height + Math.sqrt(height * height + 1)) / 2;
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
