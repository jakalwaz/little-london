// Filling shapes on a grid of studs. A cell belongs to a shape when its centre does (even-odd, so holes work).
export function fill(rings, w, h, set) {
  for (let row = 0; row < h; row++) {
    const y = row + 0.5;
    const hits = [];
    for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i], [bx, by] = ring[j];
      if ((ay > y) !== (by > y)) hits.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
    }
    hits.sort((a, b) => a - b);
    for (let k = 0; k + 1 < hits.length; k += 2) {
      const last = Math.min(w - 1, Math.ceil(hits[k + 1] - 0.5) - 1);
      for (let x = Math.max(0, Math.ceil(hits[k] - 0.5)); x <= last; x++) set(x, row);
    }
  }
}
/** Every cell within `half` of a line, with how far along the line it is. */
export function stroke(points, half, w, h, set) {
  let along = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i];
    const [dx, dy] = [bx - ax, by - ay];
    const len = Math.hypot(dx, dy);
    const [x0, x1] = [Math.max(0, Math.floor(Math.min(ax, bx) - half)), Math.min(w - 1, Math.ceil(Math.max(ax, bx) + half))];
    const [y0, y1] = [Math.max(0, Math.floor(Math.min(ay, by) - half)), Math.min(h - 1, Math.ceil(Math.max(ay, by) + half))];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const [px, py] = [x + 0.5 - ax, y + 0.5 - ay];
      const t = len ? Math.max(0, Math.min(1, (px * dx + py * dy) / (len * len))) : 0;
      if (Math.hypot(px - t * dx, py - t * dy) <= half) set(x, y, along + t * len);
    }
    along += len;
  }
}
export const area = (ring) => Math.abs(ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
/** The direction most of the walls run, between 0 and 90 degrees. */
export function heading(ring) {
  const bins = new Map();
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const turn = ((Math.atan2(q[1] - p[1], q[0] - p[0]) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const key = Math.round(turn / 0.06) % 26;
    const had = bins.get(key) ?? { len: 0, best: 0, turn };
    bins.set(key, { len: had.len + len, best: Math.max(had.best, len), turn: len > had.best ? turn : had.turn });
  });
  return [...bins.values()].reduce((a, b) => (b.len > a.len ? b : a)).turn;
}
