// Reads the packed map. City space: x is studs east, z is studs south, from the map's north-pointing corner.
export const TILE = 500; // studs, one square kilometre
/** Packed half-metre steps to [x, z] studs. */
export function unpack(list, ox = 0, oz = 0) {
  let [x, y] = [0, 0];
  const out = [];
  for (let i = 0; i + 1 < list.length; i += 2) { x += list[i]; y += list[i + 1]; out.push([ox + x / 4, oz - y / 4]); }
  return out;
}
export const cornerOf = (key) => { const [i, j] = key.split('_').map(Number); return [i * TILE, -j * TILE]; };
export const keyAt = (x, z) => `${Math.floor(x / TILE)}_${Math.floor(-z / TILE)}`;

export function readTile(key, raw) {
  const [ox, oz] = cornerOf(key);
  const at = (list) => unpack(list, ox, oz);
  const buildings = raw.buildings.map(([tall, kind, ...rings], i) => {
    const shape = rings.map(at);
    const n = shape[0].length;
    return { id: `${key}.${i}`, tall, kind, rings: shape, mid: [shape[0].reduce((s, p) => s + p[0], 0) / n, shape[0].reduce((s, p) => s + p[1], 0) / n] };
  });
  for (const [name, x, y] of raw.names) {
    const [nx, nz] = [ox + x / 4, oz - y / 4];
    const near = buildings.reduce((best, b) => { const off = Math.hypot(b.mid[0] - nx, b.mid[1] - nz); return off < best.off ? { b, off } : best; }, { off: 6 });
    if (near.b) near.b.name = name;
  }
  const trees = [];
  for (let i = 0; i + 2 < raw.trees.length; i += 3) trees.push([ox + raw.trees[i] / 4, oz - raw.trees[i + 1] / 4, raw.trees[i + 2] / 10]);
  return {
    buildings, trees, streets: raw.streets.map(at), paths: raw.paths.map(at), parking: raw.parking.map(at),
    streetNames: raw.streetNames.map(([name, x, y, angle, len]) => ({ name, x: ox + x / 4, z: oz - y / 4, angle: -angle, half: len / 4 })),
  };
}
