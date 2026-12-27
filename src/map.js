// The whole city on one sheet. Walked ground is coloured in; press anywhere to go there.
import { CELLS, LATER } from './ground.js';
import { TILE, cornerOf } from './tiles.js';

export function drawMap(canvas, { base, masks, places }, me) {
  const keys = [...base.tiles].map(cornerOf);
  const [x0, x1] = [Math.min(...keys.map((k) => k[0])), Math.max(...keys.map((k) => k[0])) + TILE];
  const [z0, z1] = [Math.min(...keys.map((k) => k[1])) - TILE, Math.max(...keys.map((k) => k[1]))];
  const k = 1400 / (x1 - x0);
  Object.assign(canvas, { width: 1400, height: Math.round((z1 - z0) * k) });
  const g = canvas.getContext('2d');
  const at = (x, z) => [(x - x0) * k, (z - z0) * k];
  const trace = (points) => points.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(...p)));
  g.fillStyle = '#d6eaf3'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#6fae4e';
  for (const [key, mask] of masks) {
    const [ox, oz] = cornerOf(key);
    const size = (TILE / CELLS) * k;
    mask.forEach((t, i) => { if (t !== LATER) { const [x, y] = at(ox + (i % CELLS) * 4, oz - TILE + Math.floor(i / CELLS) * 4); g.fillRect(x, y, size + 0.6, size + 0.6); } });
  }
  g.fillStyle = '#3f9bd0';
  for (const s of base.water) { g.beginPath(); for (const r of s.rings) { trace(r); g.closePath(); } g.fill('evenodd'); }
  g.strokeStyle = '#ffffff'; g.lineJoin = 'round';
  for (const r of base.roads) { g.lineWidth = r.rank === 2 ? 1.4 : 2.6; g.beginPath(); trace(r.points); g.stroke(); }
  const type = Math.max(24, (13 * 1400) / canvas.clientWidth); // readable at the size it is shown
  g.font = `650 ${type}px Onest, sans-serif`; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = '#d6eaf3'; g.fillStyle = '#12394f';
  const [mx, my] = at(...me);
  const put = [{ px: mx, py: my, half: 16 }];
  for (const [name, x, z] of [...SPOTS, ...places.areas]) {
    const [[px, y], half] = [at(x, z), g.measureText(name).width / 2];
    const py = Math.abs(y - my) < type && Math.abs(px - mx) < half + 20 ? my - type : y;
    if (put.some((o) => Math.abs(o.px - px) < o.half + half + 8 && Math.abs(o.py - py) < type * 1.1)) continue; // no room for this one
    put.push({ px, py, half });
    g.strokeText(name, px, py); g.fillText(name, px, py);
  }
  g.beginPath(); g.arc(mx, my, 12, 0, 7); g.fillStyle = '#c91a09'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke();
  return (px, py) => [x0 + (px / canvas.clientWidth) * (x1 - x0), z0 + (py / canvas.clientHeight) * (z1 - z0)];
}
export const SPOTS = [['Western', 4687, -6860], ['Downtown', 5450, -5380]];
