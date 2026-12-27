// Copies the packed OpenStreetMap tiles from Late Again, and writes places.json: names to jump to, the towers, and the size of the whole city in bricks.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { toXY } from '../../late-again/lib/geo.js';
import { plan } from '../src/plan.js';
import { readTile } from '../src/tiles.js';

const FROM = new URL('../../late-again/public/map/', import.meta.url);
const TO = new URL('../site/map/', import.meta.url);
rmSync(TO, { recursive: true, force: true });
mkdirSync(TO, { recursive: true });
cpSync(FROM, TO, { recursive: true });
const base = JSON.parse(readFileSync(new URL('base.json', TO), 'utf8'));
const spot = (lat, lon) => { const [x, y] = toXY(lat, lon); return [(x - base.origin[0]) / 2, -(y - base.origin[1]) / 2].map((n) => Math.round(n * 10) / 10); };

// Real roof heights, in metres, where the map has none and only guesses. Source: Wikipedia, One London Place.
const KNOWN = { 'One London Place': 113 };

let [buildings, pieces, tallest] = [0, 0, 0];
const names = [];
for (const file of readdirSync(TO).filter((f) => /^\d/.test(f))) {
  const raw = JSON.parse(readFileSync(new URL(file, TO), 'utf8'));
  const first = readTile(file.slice(0, -5), raw);
  const fixes = first.buildings.flatMap((b, i) => (KNOWN[b.name] ? [[i, KNOWN[b.name]]] : []));
  for (const [i, tall] of fixes) raw.buildings[i][0] = tall;
  if (fixes.length) writeFileSync(new URL(file, TO), JSON.stringify(raw));
  const tile = fixes.length ? readTile(file.slice(0, -5), raw) : first;
  for (const b of tile.buildings) {
    const m = plan(b);
    buildings++; pieces += m.pieces.length; tallest = Math.max(tallest, m.top);
    if (b.name) names.push([b.name, ...b.mid.map(Math.round), m.w * m.d]);
  }
}
const towers = [
  { name: 'Middlesex College clock tower', at: spot(43.00938, -81.27038), tall: 32, w: 5, spire: true },
  { name: 'University College tower', at: spot(43.00862, -81.27326), tall: 39.6, w: 5, spire: false },
];
const areas = base.places.map(([name, x, y]) => [name, Math.round(x / 4), Math.round(-y / 4)]);
const listed = names.sort((a, b) => b[3] - a[3]).filter((n, i, all) => all.findIndex((o) => o[0] === n[0]) === i).map((n) => n.slice(0, 3));
writeFileSync(new URL('places.json', TO), JSON.stringify({ buildings, pieces, towers, areas, names: listed }));
console.log({ buildings, pieces, tallest, names: listed.length, areas: areas.map((a) => a[0]).join(', ') });
