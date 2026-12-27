import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { cover, isReal, plan, shoppingList } from '../src/plan.js';
import { readTile } from '../src/tiles.js';

const MAP = new URL('../site/map/', import.meta.url);
const tile = (key) => readTile(key, JSON.parse(readFileSync(new URL(`${key}.json`, MAP), 'utf8')));
const cells = (p) => Array.from({ length: p.w * p.d }, (_, i) => `${p.x + (i % p.w)},${p.z + Math.floor(i / p.w)}`);

/** Nothing overlaps, nothing floats, and every piece was really made in its colour. */
function check(model) {
  const taken = new Set();
  const tops = new Map();
  for (const p of [...model.pieces].sort((a, b) => a.y - b.y)) {
    assert.ok(isReal(p), `${p.part} in ${p.colour} was never made`);
    for (const c of cells(p)) for (let y = p.y; y < p.y + p.h; y++) { const k = `${c},${y}`; assert.ok(!taken.has(k), `two pieces share ${k}`); taken.add(k); }
    if (p.y > 0) assert.ok(cells(p).some((c) => tops.get(p.y)?.has(c)), `${p.part} at height ${p.y} floats`);
    // Only the inner row of a slope has studs on top; a ridge has none.
    const studs = p.kind === 'ridge' ? [] : p.kind === 'slope' ? cells(p).filter((c) => Number(c.split(',')[1]) === (p.back ? p.z : p.z + 1)) : cells(p);
    tops.set(p.y + p.h, new Set([...(tops.get(p.y + p.h) ?? []), ...studs]));
  }
}
const box = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]];

test('a layer is covered exactly once', () => {
  for (const across of [false, true]) {
    const grid = Int16Array.from({ length: 63 }, (_, i) => (i % 5 === 0 ? -1 : 19));
    const got = cover(grid, 9, 7, 'plate', across).flatMap(cells);
    assert.equal(new Set(got).size, got.length);
    assert.equal(got.length, grid.filter((v) => v > 0).length);
  }
});
test('homes, blocks, towers and tiny sheds can all be built', () => {
  for (let w = 1; w < 14; w++) for (let d = 1; d < 12; d++) for (const kind of [0, 1, 3]) check(plan({ rings: [box(w, d)], tall: 6, kind }));
  check(plan({ rings: [box(8, 8)], tall: 40, kind: 3 }));
  check(plan({ rings: [box(5, 5)], tall: 32, kind: 1, tower: { w: 5, spire: true } }));
});
test('a courtyard stays open', () => {
  const m = plan({ rings: [box(20, 20), box(8, 8).map(([x, z]) => [x + 6, z + 6])], tall: 9, kind: 1 });
  check(m);
  assert.ok(!m.pieces.some((p) => cells(p).includes('10,10')));
});
test('the model stands where the real building does', () => {
  const turned = box(12, 5).map(([x, z]) => [100 + x * 0.8 - z * 0.6, 50 + x * 0.6 + z * 0.8]);
  const m = plan({ rings: [turned], tall: 6, kind: 1 });
  const [cx, cz] = [m.corner[0] + (m.w / 2) * m.turn[0] - (m.d / 2) * m.turn[1], m.corner[1] + (m.w / 2) * m.turn[1] + (m.d / 2) * m.turn[0]];
  assert.ok(Math.hypot(cx - (100 + 6 * 0.8 - 2.5 * 0.6), cz - (50 + 6 * 0.6 + 2.5 * 0.8)) < 0.01);
});
test('the shopping list adds up', () => {
  const m = plan({ rings: [box(14, 9)], tall: 9, kind: 3 });
  assert.equal(shoppingList(m.pieces).reduce((n, r) => n + r.count, 0), m.pieces.length);
});
test('real London: campus, downtown and a hospital', () => {
  for (const key of ['9_13', '10_10', '12_8']) for (const b of tile(key).buildings) check(plan(b));
});
test('every packed tile can be read', () => {
  const keys = readdirSync(MAP).filter((f) => /^\d/.test(f));
  assert.ok(keys.length > 400);
  for (const f of keys.slice(0, 40)) assert.ok(tile(f.slice(0, -5)).trees.every((t) => t.every(Number.isFinite)));
});
