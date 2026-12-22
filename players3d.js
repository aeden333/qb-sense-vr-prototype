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

    // Poses a player for this frame. speed in m/s, yaw the way he faces, engaged: hands on an opponent
    // (a block or a rush move), arms: optional { left: [shoulder, elbow], right: [...] } for a quarterback.
    function animate(p, { speed = 0, yaw = 0, engaged = false, t = 0, dt = 0, arms = null, lean = null, fall = 0 }) {
      p.run += speed * dt;
      athletes.ready(p);
      p.body.rotation.y = yaw;
      const swing = engaged ? 0.35 : Math.min(0.85, speed * 0.13);
      const phase = engaged ? t * 11 + (p.low ? 1.5 : 0) : p.run * 2.4;
      p.body.rotation.x = lean !== null ? lean : engaged ? (p.low ? -0.1 : -0.18) : -Math.min(0.22, speed * 0.028);
      p.body.rotation.z = 0;
      p.body.position.y = 0;
      for (const { leg, knee, side } of p.legs) {
        leg.rotation.z = side * (engaged ? 0.16 : 0);
        leg.rotation.x = Math.sin(phase) * swing * side * (p.low ? 0.4 : 1) + (p.low ? 0.6 : 0.12);
        knee.rotation.x = -((p.low ? 1.15 : 0.25) + Math.max(0, Math.cos(phase) * side) * swing * (p.low ? 0.5 : 1.4));
      }
      for (const { arm, elbow, side } of p.arms) {
        if (engaged) {
          const punch = Math.sin(t * 7 + side) * 0.12;
          arm.rotation.x = 1.3 + punch;
          arm.rotation.z = -side * 0.12;
          elbow.rotation.x = 0.3 - punch;
        } else {
          arm.rotation.x = -Math.sin(phase) * swing * side * 1.1 + 0.15;
          arm.rotation.z = side * 0.08;
          elbow.rotation.x = 1.25;
        }
      }
      athletes.stride(p, { phase, swing, engaged, free: true });
      // Standing still he settles into his stance, and comes out of it as he starts to move.
      const waits = engaged || fall > 0 || speed > 0.6 ? 0 : 1;
      p.still = dt > 0 ? p.still + (waits - p.still) * Math.min(1, dt * 9) : waits;
      if (p.still > 0.01) athletes.hold(p, p.waiting, p.still);
      if (arms) for (const { arm, elbow, side } of p.arms) {
        const set = side < 0 ? arms.left : arms.right;
        arm.rotation.set(set[0], 0, set[2] || 0);
        elbow.rotation.set(set[1], 0, 0);
      }
      athletes.settle(p, 9);
      // Going down (a sack): the body tips over and drops.
      if (fall > 0) {
        p.body.rotation.x = -fall * 1.45;
        p.body.position.y = -fall * 0.25;
      }
    }
    return { build, animate, canvasTexture, lighten: athletes.lighten };
  }
  window.qbPlayers3D = qbPlayers3D;
})();
