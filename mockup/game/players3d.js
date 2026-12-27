// QB Sense VR: the football players of the 3D Pocket Pressure and 3D Blitz Recognition drills. They are the
// players of Read & Throw (athlete.js); this file stands them up and moves them the way these two drills ask.
//
//   const players = qbPlayers3D(THREE, renderer, realism, { flag: false, scene });
//   const p = players.build({ offence: true, number: 74, bulk: 1.18, low: true });  // a lineman
//   scene.add(p.group);
//   players.animate(p, { speed, yaw, engaged, t, run });  // every frame
//
// Sizes are in metres; a player faces -z when his yaw is 0.
(function () {
  function qbPlayers3D(THREE, renderer, realism, options) {
    const FLAG = Boolean(options && options.flag);
    const athletes = window.qbAthletes(THREE, renderer, realism, { kit: FLAG ? 'flag' : 'pads', scene: options && options.scene });
    const FLAG_CLOTH = { offence: new THREE.MeshLambertMaterial({ color: 0xfacc15 }), defence: new THREE.MeshLambertMaterial({ color: 0xf97316 }) };
    function canvasTexture(width, height, draw) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      draw(canvas.getContext('2d'), width, height);
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = realism.anisotropy;
      return texture;
    }

    // One player on joints: legs (hip, knee and foot), arms (shoulder and elbow), trunk and helmet. "low"
    // players (linemen) are built lower, in their stance.
    function build({ offence = true, number = 40, bulk = 1, low = false }) {
      const group = new THREE.Group();
      const look = athletes.look({ offence, number, bulk, towel: !FLAG && offence && [12, 55, 74].includes(number) });
      const joints = athletes.running(look, low);
      const flags = FLAG ? [-1, 1].map((side) => {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.36, 0.012), offence ? FLAG_CLOTH.offence : FLAG_CLOTH.defence);
        strip.position.set(side * 0.165 * bulk, 0.83, 0.03);
        strip.rotation.set(0.12, side * 1.2, side * 0.12);
        strip.castShadow = realism.high;
        joints.body.add(strip);
        return strip;
      }) : null;
      group.add(joints.body, athletes.shadow());
      // How he stands when he is not moving.
      const stance = athletes.stanceOf(low ? (offence ? 'protect' : 'threePoint') : !offence && bulk > 1.01 ? 'linebacker' : 'ready', look);
      return { ...joints, group, low, run: 0, flags, still: 1, waiting: stance };
    }

    // Poses a player for this frame. speed in m/s, yaw the way he faces, engaged: hands on an opponent (a block or a
    // rush move) who is "near" metres away, gaze: where his eyes go (a yaw), arms: optional { left: [shoulder, elbow],
    // right: [...] } for a quarterback, bow: how much further he bends over, down: a sack, see below.
    const V = 0.9144;
    function animate(p, { speed = 0, yaw = 0, engaged = false, near = 0, gaze = null, dt = 0, arms = null, bow = 0, down = null }) {
      const s = p.moving || (p.moving = athletes.still(yaw, p.look.number)), going = speed > 0.02 && p.vx !== undefined;
      athletes.step(s, going ? p.vx * V : 0, going ? -p.vd * V : 0, yaw, engaged ? near || 0.9 : 0, Math.min(dt, 0.1));
      athletes.ready(p);
      athletes.move(p, s, gaze === null ? yaw : gaze, !p.look.offence && p.low, bow);
      // Standing still he settles into his stance, and comes out of it as he starts to move.
      const waits = engaged || down || speed > 0.6 ? 0 : 1;
      p.still = dt > 0 ? p.still + (waits - p.still) * Math.min(1, dt * 9) : waits;
      if (p.still > 0.01) {
        athletes.hold(p, p.waiting, p.still);
        p.body.rotation.x *= 1 - p.still; p.body.rotation.z *= 1 - p.still; p.body.position.y *= 1 - p.still;
        if (p.down) p.down[0] *= 1 - p.still, p.down[1] *= 1 - p.still;
      }
      if (arms) for (const { arm, elbow, side } of p.arms) {
        const set = side < 0 ? arms.left : arms.right;
        arm.rotation.set(set[0], 0, set[2] || 0);
        elbow.rotation.set(set[1], 0, 0);
      }
      athletes.settle(p, 9);
      // A sack: the quarterback goes down, and the man who got him goes down with him. down: { since, forward } for
      // the one, { since, him, into, fall } for the other (the quarterback has to be animated first).
      if (down && down.him) athletes.wrapUp(p, down.him, down.since, down.into, down.fall, true, 0);
      else if (down) athletes.goDown(p, down.since, down.forward, false);
    }
    return { build
, animate, canvasTexture, lighten: athletes.lighten };
  }
  window.qbPlayers3D = qbPlayers3D;
})();
