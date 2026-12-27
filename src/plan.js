// Turns one real building into an exact set of bricks. One stud is two metres; heights are counted in plates (a brick is three).
import { PIECES, GLASS, existsIn } from './pieces.js';
import { area, fill, heading } from './shape.js';

export const METRES = 2; // per stud
const BRICK_M = 2.4;
const TALLEST = 60;
const WALLS = { plain: [15, 19, 92, 320, 84, 379, 71, 378, 226, 15, 320, 28], 1: [19, 19, 28], 2: [15, 71], 3: [71, 15, 320, 19, 84], 4: [84, 28, 320], 5: [320, 84, 19] };
const ROOFS = { house: [72, 0, 70, 320, 72, 378], flat: [71, 72, 28] };
const DOORS = [4, 0, 70, 379, 15];
const pick = (list, seed) => list[seed % list.length];
export const seedOf = ([x, z]) => (Math.imul(Math.round(x * 4), 73856093) ^ Math.imul(Math.round(z * 4), 19349663)) >>> 0;

/** Cover every coloured cell of a w by d grid with real pieces. `across` lays them the other way, so joints overlap between layers. */
export function cover(grid, w, d, family, across = false) {
  const left = Int16Array.from(grid);
  const out = [];
  const at = (x, z) => (x < w && z < d ? left[z * w + x] : -1);
  const [outer, inner] = across ? [w, d] : [d, w];
  for (let o = 0; o < outer; o++) for (let i = 0; i < inner; i++) {
    const [x, z] = across ? [o, i] : [i, o];
    const colour = at(x, z);
    if (colour < 0) continue;
    const kind = colour === GLASS ? 'glass' : family;
    const fits = (pw, pd) => { for (let b = 0; b < pd; b++) for (let a = 0; a < pw; a++) if (at(x + a, z + b) !== colour) return false; return true; };
    let found = null;
    for (const [long, short, part] of existsIn(kind, colour)) {
      const ways = across ? [[short, long], [long, short]] : [[long, short], [short, long]];
      const way = ways.find(([pw, pd]) => fits(pw, pd));
      if (way) { found = { part, kind, colour, x, z, w: way[0], d: way[1] }; break; }
    }
    for (let b = 0; b < found.d; b++) for (let a = 0; a < found.w; a++) left[(z + b) * w + x + a] = -1;
    out.push(found);
  }
  return out;
}
const raise = (pieces, y, h) => pieces.map((p) => ({ ...p, y, h }));
/** A straight run of slopes or ridges, in the lengths that colour comes in. */
function run(family, colour, length) {
  const lengths = existsIn(family, colour);
  const out = [];
  for (let x = 0; x < length;) { const [w, d, part] = lengths.find((p) => p[0] <= length - x); out.push({ part, kind: family, colour, x, w, d }); x += w; }
  return out;
}

const even = (n) => Math.max(2, 2 * Math.round(n / 2));
function house(w, d, layers, look) {
  const pieces = [];
  const wall = (test) => Int16Array.from({ length: w * d }, (_, i) => test(i % w, Math.floor(i / w)));
  const edge = (x, z) => x === 0 || z === 0 || x === w - 1 || z === d - 1;
  const mid = w >> 1;
  for (let y = 0; y < layers; y++) {
    const grid = wall((x, z) => {
      if (!edge(x, z)) return -1;
      if (y === 0 && z === d - 1 && x === mid) return look.door;
      const corner = (x === 0 || x === w - 1) && (z === 0 || z === d - 1);
      return y % 2 === 1 && !corner && (x + z) % 3 === 1 ? GLASS : look.wall;
    });
    pieces.push(...raise(cover(grid, w, d, 'brick', y % 2 === 1), y * 3, 3));
  }
  for (let k = 0; 2 * k < d; k++) {
    const y = (layers + k) * 3;
    const wide = d - 2 * k;
    if (wide === 2) {
      if (existsIn('ridge', look.roof).some((p) => p[0] === 2)) pieces.push(...run('ridge', look.roof, w).map((p) => ({ ...p, z: k, y, h: 3 })));
      else pieces.push(...raise(cover(wall((x, z) => (z === k || z === k + 1 ? look.roof : -1)), w, d, 'plate'), y, 1));
      continue;
    }
    for (const [z, back] of [[k, false], [d - k - 2, true]]) pieces.push(...run('slope', look.roof, w).map((p) => ({ ...p, z, y, h: 3, back })));
    if (wide > 4) pieces.push(...raise(cover(wall((x, z) => ((x === 0 || x === w - 1) && z >= k + 2 && z < d - k - 2 ? look.wall : -1)), w, d, 'brick'), y, 3));
  }
  return pieces;
}

function block(mask, w, d, layers, look) {
  const has = (x, z) => x >= 0 && z >= 0 && x < w && z < d && mask[z * w + x] === 1;
  const inside = (x, z) => { for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (!has(x + a, z + b)) return false; return true; };
  const grid = (test) => Int16Array.from({ length: w * d }, (_, i) => (mask[i] ? test(i % w, Math.floor(i / w)) : -1));
  const edge = grid((x, z) => (inside(x, z) ? 0 : 1));
  const roof = raise(cover(grid(() => look.roof), w, d, 'plate'), layers * 3, 1);
  // A roof plate that touches no wall gets a hidden pillar to sit on.
  const posts = new Set(roof.filter((p) => { for (let b = 0; b < p.d; b++) for (let a = 0; a < p.w; a++) if (edge[(p.z + b) * w + p.x + a] === 1) return false; return true; })
    .map((p) => (p.z + (p.d >> 1)) * w + p.x + (p.w >> 1)));
  const pieces = [];
  for (let y = 0; y < layers; y++) {
    const band = layers < 3 ? y === 0 : y % 2 === 1;
    const walls = grid((x, z) => (edge[z * w + x] !== 1 ? -1 : band && (x + z) % 4 < 2 && y < layers - 1 + (layers < 3) ? GLASS : look.wall));
    pieces.push(...raise(cover(walls, w, d, 'brick', y % 2 === 1), y * 3, 3));
    pieces.push(...raise([...posts].map((i) => ({ part: '3005', kind: 'brick', colour: 71, x: i % w, z: Math.floor(i / w), w: 1, d: 1, hidden: true })), y * 3, 3));
  }
  const rim = raise(cover(grid((x, z) => (edge[z * w + x] === 1 ? look.wall : -1)), w, d, 'plate', true), layers * 3 + 1, 1);
  return [...pieces, ...roof, ...rim];
}

function tower(w, layers, spire) {
  const d = w;
  const all = (test) => Int16Array.from({ length: w * d }, (_, i) => test(i % w, Math.floor(i / w)));
  const pieces = [];
  for (let y = 0; y < layers; y++) pieces.push(...raise(cover(all((x, z) => {
    if (x > 0 && z > 0 && x < w - 1 && z < d - 1) return -1;
    const slit = (x === w >> 1 || z === d >> 1) && y > 2 && y % 4 !== 0 && y < layers - 1;
    return slit ? GLASS : y === layers - 4 ? 28 : 19;
  }), w, d, 'brick', y % 2 === 1), y * 3, 3));
  pieces.push(...raise(cover(all(() => 28), w, d, 'plate'), layers * 3, 1));
  const top = layers * 3 + 1;
  pieces.push(...raise(cover(all((x, z) => ((x === 0 || z === 0 || x === w - 1 || z === d - 1) && (x + z) % 2 === 0 ? 19 : -1)), w, d, 'brick'), top, 3));
  if (spire) for (let k = 0; k < 4; k++) {
    const pad = 1 + (k >> 1);
    pieces.push(...raise(cover(all((x, z) => (x >= pad && z >= pad && x < w - pad && z < d - pad ? 378 : -1)), w, d, 'brick', k % 2 === 1), top + k * 3, 3));
  }
  return pieces;
}

/** building: { rings: [[x, z], ...] in studs, tall in metres, kind, tower? }. Returns the pieces and where they stand. */
export function plan({ rings, tall, kind, tower: special }) {
  const angle = heading(rings[0]);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const local = rings.map((r) => r.map(([x, z]) => [x * c + z * s, z * c - x * s]));
  const [xs, zs] = [0, 1].map((k) => local[0].map((p) => p[k]));
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const seed = seedOf(rings[0][0]);
  const size = area(rings[0]);
  const centre = [(x0 + x1) / 2, (z0 + z1) / 2];
  const layers = Math.min(TALLEST, Math.max(1, Math.round(tall / BRICK_M)));
  const place = (w, d, turn, pieces, mask) => {
    const [tc, ts] = turn ? [-s, c] : [c, s]; // a quarter turn when the long side runs the other way
    const [mx, mz] = [centre[0] * c - centre[1] * s, centre[0] * s + centre[1] * c];
    return { w, d, pieces, mask, turn: [tc, ts], corner: [mx - (w / 2) * tc + (d / 2) * ts, mz - (w / 2) * ts - (d / 2) * tc], top: Math.max(...pieces.map((p) => p.y + p.h)) };
  };
  if (special) return place(special.w, special.w, false, tower(special.w, layers, special.spire));
  const [bw, bd] = [x1 - x0, z1 - z0];
  const full = Math.sqrt(size / Math.max(0.01, bw * bd));
  const [long, short] = [Math.max(bw, bd), Math.min(bw, bd)];
  // ponytail: small homes become plain rectangles of the same area; trace L-shapes if anyone misses them
  if ((kind === 0 || kind === 5) && tall <= 9 && even(short * full) <= 8 && long < 26) {
    const [w, d] = [Math.max(even(long * full), even(short * full)), even(short * full)];
    const look = { wall: pick(WALLS.plain, seed), roof: pick(ROOFS.house, seed >>> 7), door: pick(DOORS, seed >>> 11) };
    return place(w, d, bd > bw, house(w, d, Math.max(1, layers - (d > 4 ? 1 : 0)), look));
  }
  const [w, d] = [Math.max(2, Math.round(bw)), Math.max(2, Math.round(bd))];
  const mask = new Uint8Array(w * d);
  fill(local.map((r) => r.map(([x, z]) => [((x - x0) / bw) * w, ((z - z0) / bd) * d])), w, d, (x, z) => { mask[z * w + x] = 1; });
  if (!mask.includes(1)) mask.fill(1);
  const look = { wall: pick(WALLS[kind] ?? WALLS.plain, seed), roof: pick(ROOFS.flat, seed >>> 5) };
  return place(w, d, false, block(mask, w, d, layers, look), mask);
}

/** Count identical pieces: [{ part, kind, colour, w, d, count }], most used first. */
export function shoppingList(pieces) {
  const rows = new Map();
  for (const p of pieces) {
    const key = `${p.part}_${p.colour}`;
    rows.set(key, { part: p.part, kind: p.kind, colour: p.colour, w: p.w, d: p.d, count: (rows.get(key)?.count ?? 0) + 1 });
  }
  return [...rows.values()].sort((a, b) => b.count - a.count);
}
export const isReal = ({ part, kind, colour }) => PIECES[kind].some((p) => p[2] === part && !p[3].includes(colour));
