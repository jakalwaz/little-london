// Keys, dragging, pinching, the thumb pad and taps.
const KEYS = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
export function controls(canvas, pad, { onTap, onKey }) {
  const held = new Set();
  const look = { yaw: 0, pitch: 0.64, far: 26, touchedAt: -9 };
  const fingers = new Map();
  let [stick, moved, pinch] = [[0, 0], 0, 0];
  const typing = (e) => e.target.closest?.('input, dialog, button') && e.code !== 'Escape';
  addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey || typing(e)) return; if (KEYS[e.code]) e.preventDefault(); held.add(e.code); if (!e.repeat) onKey(e.code); });
  addEventListener('keyup', (e) => held.delete(e.code));
  addEventListener('blur', () => held.clear());
  const zoom = (by) => { look.far = Math.max(9, Math.min(110, look.far * by)); };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) moved = 0; });
  canvas.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    const [dx, dy] = [e.clientX - was[0], e.clientY - was[1]];
    moved += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()]; const now = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / now); pinch = now; return; }
    look.yaw -= dx * 0.006; look.pitch = Math.max(0.12, Math.min(1.35, look.pitch + dy * 0.005)); look.touchedAt = performance.now();
  });
  const up = (e) => { if (!fingers.delete(e.pointerId)) return; if (e.type === 'pointerup' && moved < 8 && !fingers.size) onTap(e.clientX, e.clientY); pinch = 0; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.002)); }, { passive: false });
  const knob = pad.firstElementChild;
  const steer = (e) => {
    const r = pad.getBoundingClientRect();
    const [x, y] = [(e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1];
    const k = Math.max(1, Math.hypot(x, y));
    stick = [x / k, -y / k];
    knob.style.translate = `${stick[0] * 34}px ${-stick[1] * 34}px`;
  };
  const rest = () => { stick = [0, 0]; knob.style.translate = '0 0'; };
  pad.addEventListener('pointerdown', (e) => { pad.setPointerCapture(e.pointerId); steer(e); });
  pad.addEventListener('pointermove', (e) => { if (pad.hasPointerCapture(e.pointerId)) steer(e); });
  pad.addEventListener('pointerup', rest); pad.addEventListener('pointercancel', rest);
  return {
    look,
    wish() {
      const [x, y] = [...held].reduce((s, k) => (KEYS[k] ? [s[0] + KEYS[k][0], s[1] + KEYS[k][1]] : s), stick);
      const [c, s] = [Math.cos(look.yaw), Math.sin(look.yaw)];
      return { dir: [x * c - y * s, -x * s - y * c], fast: held.has('ShiftLeft') || held.has('ShiftRight') || Math.hypot(...stick) > 0.95 };
    },
  };
}
