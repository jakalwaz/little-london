// The walker, and the bus the walker can hop into.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { plasticMesh, tint } from './bricks.js';

const box = (w, h, d, x, y, z, hex) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex);
const tube = (r, h, x, y, z, hex, side = false) => { const g = new THREE.CylinderGeometry(r, r, h, 18); if (side) g.rotateZ(Math.PI / 2); return tint(g.translate(x, y + (side ? 0 : h / 2), z), hex); };

function person() {
  const group = new THREE.Group();
  const leg = (side) => { const m = plasticMesh(mergeGeometries([box(0.42, 0.75, 0.5, 0, -0.75, 0, '#0055bf'), box(0.42, 0.22, 0.7, 0, -0.75, 0.1, '#1b2a34')])); m.position.set(side * 0.24, 0.78, 0); return m; };
  const arm = (side) => { const m = plasticMesh(mergeGeometries([box(0.24, 0.75, 0.3, 0, -0.72, 0, '#c91a09'), tube(0.14, 0.2, 0, -0.9, 0, '#f2cd37')])); m.position.set(side * 0.62, 1.72, 0); m.rotation.z = side * 0.14; return m; };
  const torso = new THREE.CylinderGeometry(0.46, 0.68, 0.95, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.62).translate(0, 1.28, 0);
  const body = plasticMesh(mergeGeometries([
    tint(torso.toNonIndexed(), '#c91a09'), ...[box(1.0, 0.14, 0.56, 0, 0.72, 0, '#0055bf'), tube(0.36, 0.52, 0, 1.8, 0, '#f2cd37'), tube(0.4, 0.2, 0, 2.2, 0, '#ffffff'), box(0.5, 0.07, 0.4, 0, 2.2, 0.42, '#ffffff'), tube(0.18, 0.12, 0, 2.4, 0, '#ffffff'),
      tube(0.045, 0.02, -0.13, 2.06, 0.355, '#1b2a34'), tube(0.045, 0.02, 0.13, 2.06, 0.355, '#1b2a34'), box(0.09, 0.1, 0.03, -0.13, 2.02, 0.345, '#1b2a34'), box(0.09, 0.1, 0.03, 0.13, 2.02, 0.345, '#1b2a34'), box(0.22, 0.04, 0.03, 0, 1.9, 0.352, '#1b2a34'),
    ].map((g) => g.toNonIndexed())]));
  body.geometry.computeVertexNormals();
  const [l, r, al, ar] = [leg(-1), leg(1), arm(-1), arm(1)];
  group.add(body, l, r, al, ar);
  return { group, step(phase, amount) { const s = Math.sin(phase) * amount; l.rotation.x = s; r.rotation.x = -s; al.rotation.x = -s * 0.8; ar.rotation.x = s * 0.8; body.position.y = Math.abs(Math.cos(phase)) * 0.08 * amount; } };
}
function bus() {
  const group = new THREE.Group();
  const [W, G, D, B] = ['#ffffff', '#237841', '#1b2a34', '#8fdcee'];
  const studs = Array.from({ length: 14 }, (_, i) => tube(0.3, 0.18, i % 2 ? 0.5 : -0.5, 3.75, -3 + Math.floor(i / 2), W));
  group.add(plasticMesh(mergeGeometries([
    box(2.5, 1.2, 8, 0, 0.45, 0, G), box(2.5, 0.4, 8, 0, 1.65, 0, W), box(2.4, 1.2, 7.9, 0, 2.05, 0, B), box(2.5, 0.5, 8, 0, 3.25, 0, W),
    ...[-1.95, 0, 1.95].map((z) => box(2.52, 1.2, 0.2, 0, 2.05, z, W)), ...[-3.9, 3.9].flatMap((z) => [-1.16, 1.16].map((x) => box(0.2, 1.2, 0.22, x, 2.05, z, W))), box(1.7, 0.34, 0.06, 0, 3.32, 4.0, D), box(1.1, 0.12, 0.04, 0, 3.43, 4.03, '#f8bb3d'), box(1.2, 0.34, 0.06, 0, 1.0, -4.0, D),
    ...[-0.9, 0.9].flatMap((x) => [box(0.36, 0.3, 0.08, x, 0.8, 4, '#fff03a'), box(0.36, 0.3, 0.08, x, 0.8, -4, '#c91a09')]), ...studs])));
  const wheels = [-1.15, 1.15].flatMap((x) => [-2.5, 2.5].map((z) => { const m = plasticMesh(mergeGeometries([tube(0.62, 0.5, 0, 0, 0, D, true), tube(0.3, 0.56, 0, 0, 0, '#a0a5a9', true)])); m.position.set(x, 0.62, z); return m; }));
  group.add(...wheels);
  return { group, roll(by) { for (const w of wheels) w.rotation.x += by / 0.62; } };
}

export function walker(scene) {
  const [me, ride] = [person(), bus()];
  me.group.scale.setScalar(1.15);
  ride.group.visible = false;
  scene.add(me.group, ride.group);
  const state = { x: 0, z: 0, facing: 0, pace: 0, phase: 0, riding: false };
  return {
    state,
    ride(on) { state.riding = on; me.group.visible = !on; ride.group.visible = on; },
    /** want: a direction and strength in city space. */
    move(want, dt, solidAt) {
      const strength = Math.min(1, Math.hypot(...want.dir));
      const top = state.riding ? 27 : want.fast ? 15 : 8.5;
      state.pace += (strength * top - state.pace) * Math.min(1, dt * (state.riding ? 2.2 : 10));
      if (strength > 0.05) {
        const turn = Math.atan2(want.dir[0], want.dir[1]) - state.facing;
        state.facing += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * (state.riding ? 4.5 : 12));
      }
      const go = state.pace * dt;
      const pad = state.riding ? 1.3 : 0.5;
      const stuck = solidAt(state.x, state.z, pad);
      const free = (x, z) => stuck || !solidAt(x, z, pad);
      // Slide along walls: take the smallest turn that is clear.
      const swing = [0, 0.35, -0.35, 0.75, -0.75, 1.15, -1.15, 1.5, -1.5].find((a) => free(state.x + Math.sin(state.facing + a) * go, state.z + Math.cos(state.facing + a) * go));
      if (swing === undefined) state.pace *= 0.8;
      else {
        const slip = go * Math.cos(swing * 0.8);
        state.x += Math.sin(state.facing + swing) * slip; state.z += Math.cos(state.facing + swing) * slip;
        if (state.riding) state.facing += swing * Math.min(1, dt * 9);
      }
      state.phase += go * 1.5;
      const it = state.riding ? ride : me;
      it.group.position.set(state.x, 0, state.z);
      it.group.rotation.y = state.facing;
      if (state.riding) ride.roll(go); else me.step(state.phase, Math.min(1, state.pace / 8) * 0.75);
    },
  };
}
