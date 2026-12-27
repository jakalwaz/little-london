// Streams the city around the walker: loads tiles, plans buildings a few at a time, and starts them building when their ground is reached.
import * as THREE from 'three';
import { groundTile, readBase, CELL, CELLS, LATER } from './ground.js';
import { NEVER, pile, stack } from './bricks.js';
import { plan, seedOf } from './plan.js';
import { TILE, cornerOf, readTile } from './tiles.js';

const CHUNK = 50;
const LONG_AGO = -10;
const get = async (path) => { const res = await fetch(path); if (!res.ok) throw new Error(`${path}: ${res.status}`); return res.json(); };

export async function openWorld({ scene, saved, view, calm, onBuild }) {
  const [base, places] = await Promise.all([get('map/base.json').then(readBase), get('map/places.json')]);
  const towers = places.towers.map((t, i) => {
    const h = t.w / 2;
    const [x, z] = t.at;
    return { id: `tower.${i}`, name: t.name, tall: t.tall, kind: 1, tower: t, rings: [[[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]]], mid: [x, z] };
  });
  const tiles = new Map();
  const chunks = new Map();
  const masks = new Map(saved);
  const counted = new Set();
  const maskOf = (key) => { if (!masks.has(key)) masks.set(key, new Float32Array(CELLS * CELLS).fill(LATER)); return masks.get(key); };
  const timeAt = (x, z) => {
    const i = Math.floor(x / TILE), j = Math.floor(z / TILE);
    const mask = masks.get(`${i}_${-j - 1}`);
    return mask ? mask[Math.min(CELLS - 1, Math.floor((z - j * TILE) / CELL)) * CELLS + Math.min(CELLS - 1, Math.floor((x - i * TILE) / CELL))] : LATER;
  };
  const chunkKey = (x, z) => `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
  const chunkAt = (x, z) => {
    const key = chunkKey(x, z);
    if (!chunks.has(key)) { const [cx, cz] = key.split(',').map((n) => (Number(n) + 0.5) * CHUNK); chunks.set(key, { cx, cz, buildings: [], trees: [], live: null }); }
    return chunks.get(key);
  };

  async function loadTile(key) {
    const entry = { ground: null, data: null };
    tiles.set(key, entry);
    try {
      const data = readTile(key, await get(`map/${key}.json`));
      if (!tiles.has(key)) return;
      entry.data = data;
      const [x0, z1] = cornerOf(key);
      const here = towers.filter((t) => t.mid[0] >= x0 && t.mid[0] < x0 + TILE && t.mid[1] < z1 && t.mid[1] >= z1 - TILE);
      for (const b of [...data.buildings, ...here]) chunkAt(...b.mid).buildings.push(b);
      for (const t of data.trees) chunkAt(t[0], t[1]).trees.push(t);
      entry.ground = groundTile(base, data, key, maskOf(key));
      scene.add(entry.ground.mesh);
    } catch (error) { console.error('A part of the map would not load', error); setTimeout(() => tiles.delete(key), 4000); }
  }
  function dropTile(key, entry) {
    if (entry.ground) { scene.remove(entry.ground.mesh); entry.ground.dispose(); }
    const [x0, z1] = cornerOf(key);
    for (const [k, c] of chunks) if (c.cx > x0 && c.cx < x0 + TILE && c.cz < z1 && c.cz > z1 - TILE) { sleep(c); chunks.delete(k); }
    tiles.delete(key);
  }

  const reached = (b) => b.rings[0].reduce((t, [x, z]) => Math.min(t, timeAt(x, z)), LATER);
  function wake(chunk) {
    const origin = [chunk.cx, chunk.cz];
    const heap = pile();
    const kinds = ['box', 'slope', 'ridge', 'stud'];
    const items = chunk.buildings.map((b) => {
      const model = plan(b);
      const from = kinds.map(heap.count);
      const pace = Math.min(0.03, 0.8 / model.top);
      stack(heap, model, origin, (p) => p.y * pace + ((p.x * 7 + p.z * 13) % 10) * 0.018);
      return { b, model, ranges: kinds.map((k, i) => [k, from[i], heap.count(k)]), on: false, reach: Math.hypot(model.w, model.d) / 2 };
    });
    const bushes = chunk.trees.filter(([x, z]) => !items.some((i) => blocked(i, x, z, 0.6)));
    for (const [x, z, size] of bushes) {
      const s = 0.75 + size * 0.45, tone = 0.8 + (seedOf([x, z]) % 40) / 100;
      heap.add('tree', [x - chunk.cx, 0, z - chunk.cz], [s, s, s], [1, 0], { r: tone * 1.05, g: tone, b: tone * 0.9 }, (seedOf([x, z]) % 30) / 60);
    }
    const reach = Math.max(CHUNK, ...items.map((i) => i.reach + CHUNK * 0.7));
    const meshes = heap.meshes(new THREE.Vector3(0, 6, 0), reach + 12);
    const group = new THREE.Group();
    group.position.set(chunk.cx, 0, chunk.cz);
    const waits = {};
    for (const [kind, mesh] of Object.entries(meshes)) {
      const born = mesh.geometry.attributes.iBorn;
      waits[kind] = born.array.slice();
      born.array.fill(NEVER);
      group.add(mesh);
    }
    scene.add(group);
    chunk.live = { group, meshes, waits, items, bushes: bushes.map(([x, z]) => ({ x, z, on: false })) };
    start(chunk);
  }
  function sleep(chunk) {
    if (!chunk.live) return;
    scene.remove(chunk.live.group);
    for (const m of Object.values(chunk.live.meshes)) m.geometry.dispose();
    chunk.live = null;
  }
  /** Begin every building in a chunk whose ground has been reached. */
  function start(chunk) {
    const { meshes, waits, items, bushes } = chunk.live;
    const touched = new Set();
    const land = (kind, from, to, t) => {
      if (from === to) return;
      const { array } = meshes[kind].geometry.attributes.iBorn;
      for (let i = from; i < to; i++) array[i] = t < 0 ? LONG_AGO : t + waits[kind][i];
      touched.add(kind);
    };
    for (const item of items) {
      if (item.on) continue;
      const t = reached(item.b);
      if (t === LATER) continue;
      item.on = true;
      for (const [kind, from, to] of item.ranges) land(kind, from, to, t);
      if (t >= 0 && !counted.has(item.b.id)) { counted.add(item.b.id); onBuild(item.b, item.model.pieces.length, t); }
    }
    bushes.forEach((b, i) => { if (b.on) return; const t = timeAt(b.x, b.z); if (t !== LATER) { b.on = true; land('tree', i, i + 1, t); } });
    for (const kind of touched) meshes[kind].geometry.attributes.iBorn.needsUpdate = true;
  }

  /** Is this spot inside a building? */
  function blocked({ model, reach }, x, z, pad = 0.4) {
    const [dx, dz] = [x - model.corner[0], z - model.corner[1]];
    if (Math.abs(dx) > reach * 2 + 2 && Math.abs(dz) > reach * 2 + 2) return false;
    const [c, s] = model.turn;
    const [lx, lz] = [dx * c + dz * s, dz * c - dx * s];
    if (lx < -pad || lz < -pad || lx > model.w + pad || lz > model.d + pad) return false;
    return !model.mask || model.mask[Math.min(model.d - 1, Math.max(0, Math.floor(lz))) * model.w + Math.min(model.w - 1, Math.max(0, Math.floor(lx)))] === 1;
  }
  const near = (x, z, far) => [...chunks.values()].filter((c) => c.live && Math.abs(c.cx - x) < far && Math.abs(c.cz - z) < far).flatMap((c) => c.live.items);
  const solidAt = (x, z, pad, planned = false) => near(x, z, 160).some((i) => (i.on || planned) && blocked(i, x, z, pad));

  function reveal(x, z, radius, now) {
    const changed = new Set();
    const span = Math.ceil(radius / CELL);
    const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    for (let b = -span; b <= span; b++) for (let a = -span; a <= span; a++) {
      const off = Math.hypot(a, b) * CELL;
      if (off > radius) continue;
      const [gx, gz] = [cx + a, cz + b];
      const [i, j] = [Math.floor(gx / CELLS), Math.floor(gz / CELLS)];
      const key = `${i}_${-j - 1}`;
      if (!base.tiles.has(key)) continue;
      const mask = maskOf(key);
      const at = (gz - j * CELLS) * CELLS + gx - i * CELLS;
      if (mask[at] !== LATER) continue;
      mask[at] = calm ? now - 2 : now + off * 0.014;
      changed.add(key);
    }
    for (const key of changed) tiles.get(key)?.ground?.refresh();
    if (changed.size) for (const c of chunks.values()) if (c.live && Math.hypot(c.cx - x, c.cz - z) < radius + 120) start(c);
    return changed;
  }

  /** Call every frame. Spends a few milliseconds at most on new scenery. */
  function stream(x, z, budget = 6) {
    for (let j = Math.floor((z - view) / TILE); j <= Math.floor((z + view) / TILE); j++) for (let i = Math.floor((x - view) / TILE); i <= Math.floor((x + view) / TILE); i++) {
      const key = `${i}_${-j - 1}`;
      if (base.tiles.has(key) && !tiles.has(key)) loadTile(key);
    }
    for (const [key, entry] of tiles) { const [x0, z1] = cornerOf(key); if (Math.abs(x0 + TILE / 2 - x) > view + TILE * 0.9 || Math.abs(z1 - TILE / 2 - z) > view + TILE * 0.9) dropTile(key, entry); }
    const queue = [];
    for (const c of chunks.values()) {
      const off = Math.hypot(c.cx - x, c.cz - z);
      if (c.live) { if (off > view + 80) sleep(c); else if (c.live.meshes.stud) c.live.meshes.stud.visible = off < 95; } else if (off < view + 30) queue.push([off, c]);
    }
    const until = performance.now() + budget;
    for (const [, c] of queue.sort((a, b) => a[0] - b[0])) { wake(c); if (performance.now() > until) break; }
    return queue.length;
  }

  const ready = (x, z) => tiles.get(`${Math.floor(x / TILE)}_${Math.floor(-z / TILE)}`)?.data ?? null;
  /** The nearest open ground: here, or just outside whatever stands here. */
  function doorstep(x, z) {
    for (let off = 0; off < 160; off += 2) for (let k = 0; k < 16; k++) {
      const p = [x + Math.cos(k * 0.3927) * off, z + Math.sin(k * 0.3927) * off];
      if (!solidAt(...p, off ? 3 : 1.4, true)) return p;
    }
    return [x, z];
  }
  function streetAt(x, z) {
    const found = (ready(x, z)?.streetNames ?? []).reduce((best, s) => {
      const [dx, dz] = [x - s.x, z - s.z];
      const along = Math.max(-s.half, Math.min(s.half, dx * Math.cos(s.angle) + dz * Math.sin(s.angle)));
      const off = Math.hypot(dx - along * Math.cos(s.angle), dz - along * Math.sin(s.angle));
      return off < best.off ? { name: s.name, off } : best;
    }, { off: 22 });
    return found.name ?? '';
  }
  /** The first standing building a ray meets. */
  function hit(ray) {
    let best = null;
    for (const c of chunks.values()) for (const item of c.live?.items ?? []) {
      if (!item.on) continue;
      const { model } = item;
      const [tc, ts] = model.turn;
      const turn = (vx, vz) => [vx * tc + vz * ts, vz * tc - vx * ts];
      const o = turn(ray.origin.x - model.corner[0], ray.origin.z - model.corner[1]);
      const v = turn(ray.direction.x, ray.direction.z);
      const box = new THREE.Box3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(model.w, model.top * 0.4, model.d));
      const local = new THREE.Ray(new THREE.Vector3(o[0], ray.origin.y, o[1]), new THREE.Vector3(v[0], ray.direction.y, v[1]));
      const point = local.intersectBox(box, new THREE.Vector3());
      const off = point && point.distanceTo(local.origin);
      if (point && (!best || off < best.off)) best = { off, item };
    }
    return best?.item ?? null;
  }
  return { base, places, masks, stream, reveal, solidAt, doorstep, streetAt, hit, ready };
}
