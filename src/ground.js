// The baseplates: one texture pixel per stud. Blank until walked past, then the colour floods in.
import * as THREE from 'three';
import { fill, stroke } from './shape.js';
import { TILE, cornerOf, unpack } from './tiles.js';
import { clock } from './bricks.js';

export const CELLS = 125; // reveal squares along a tile, four studs each
export const CELL = TILE / CELLS;
export const LATER = 1e9;
const [SMOOTH, WET, STUDDED] = [0, 128, 255];
const PAINTS = {
  yard: ['#5f9f47', STUDDED], campus: ['#68a84a', STUDDED], lawn: ['#4f9a3f', STUDDED], wood: ['#35703a', STUDDED], pitch: ['#4b9f4a', SMOOTH], water: ['#3f9bd0', WET],
  plinth: ['#a0a5a9', STUDDED], parking: ['#8a8f91', SMOOTH], path: ['#d9cfae', SMOOTH], kerb: ['#b9bdc0', SMOOTH], road: ['#5a5d5c', SMOOTH], street: ['#6c6e68', SMOOTH], line: ['#f2cd37', SMOOTH], rail: ['#7a5238', STUDDED],
};
const INK = Object.fromEntries(Object.entries(PAINTS).map(([k, [hex, finish]]) => [k, [...[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)), finish]]));
const boxOf = (points) => points.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [Infinity, Infinity, -Infinity, -Infinity]);

export function readBase(raw) {
  const shapes = (list) => list.map((rings) => rings.map((r) => unpack(r))).map((rings) => ({ rings, box: boxOf(rings.flat()) }));
  const lines = (list) => list.map((l) => unpack(l)).map((points) => ({ points, box: boxOf(points) }));
  return {
    tiles: new Set(raw.tiles), campus: shapes([...raw.campus, ...raw.hospital]), lawn: shapes(raw.lawns), wood: shapes(raw.woods), pitch: shapes(raw.pitches), water: shapes(raw.water),
    streams: lines(raw.streams), rail: lines(raw.rail), roads: raw.roads.map(([rank, l]) => { const points = unpack(l); return { rank, points, box: boxOf(points) }; }),
  };
}

function paintTile(base, tile, [ox, oz]) {
  const px = new Uint8Array(TILE * TILE * 4);
  const ink = (name) => { const c = INK[name]; return (x, z) => px.set(c, (z * TILE + x) * 4); };
  const near = ({ box }, pad = 8) => box[0] < ox + TILE + pad && box[2] > ox - pad && box[1] < oz + TILE + pad && box[3] > oz - pad;
  const local = (points) => points.map(([x, z]) => [x - ox, z - oz]);
  const flood = (rings, name) => fill(rings.map(local), TILE, TILE, ink(name));
  const draw = (points, half, name) => stroke(local(points), half, TILE, TILE, ink(name));
  for (let i = 0; i < TILE * TILE; i++) px.set(INK.yard, i * 4);
  for (const name of ['campus', 'lawn', 'wood', 'pitch', 'water']) for (const s of base[name]) if (near(s)) flood(s.rings, name);
  for (const s of base.streams) if (near(s)) draw(s.points, 1.5, 'water');
  for (const p of tile.parking) flood([p], 'parking');
  for (const b of tile.buildings) flood(b.rings, 'plinth');
  for (const p of tile.paths) draw(p, 0.8, 'path');
  const roads = base.roads.filter((r) => near(r));
  for (const s of tile.streets) draw(s, 2.7, 'kerb');
  for (const r of roads) draw(r.points, r.rank === 2 ? 3.6 : 4.4, 'kerb');
  for (const s of tile.streets) draw(s, 1.7, 'street');
  for (const r of roads) draw(r.points, r.rank === 2 ? 2.6 : 3.4, 'road');
  const paint = ink('line');
  for (const r of roads) stroke(local(r.points), 0.5, TILE, TILE, (x, z, along) => { if (along % 7 < 3) paint(x, z); });
  for (const r of base.rail) if (near(r)) draw(r.points, 1, 'rail');
  return px;
}

const HEAD = `
uniform sampler2D uMask; uniform float uTime; varying vec2 vStud;
float studOn(vec2 p) {
  vec2 f = fract(p) - 0.5; float r = length(f); float soft = clamp(fwidth(p.x) + fwidth(p.y), 0.02, 0.5);
  float rim = smoothstep(0.31 + soft, 0.31, r) - smoothstep(0.23, 0.23 - soft, r);
  return 1.0 + (1.0 - smoothstep(0.22, 0.5, soft)) * (rim * dot(normalize(f + 1e-4), vec2(-0.6, -0.8)) * 0.42 + smoothstep(0.31 + soft, 0.31, r) * 0.06);
}
float seams(vec2 p, float n) { vec2 g = abs(fract(p / n - 0.5) - 0.5) * n; float w = max(fwidth(p.x), fwidth(p.y)); return (1.0 - smoothstep(0.03, 0.05 + w, min(g.x, g.y))) * (1.0 - smoothstep(0.1, 0.5, w)); }`;
const BODY = `
vec4 tileInk = texture2D(map, vMapUv);
float age = uTime - texture2D(uMask, vMapUv).r;
float shown = smoothstep(0.0, 0.45, age);
float studs = mix(1.0, smoothstep(0.7, 0.8, tileInk.a), shown);
vec3 blank = mix(vec3(0.60, 0.74, 0.82), vec3(dot(tileInk.rgb, vec3(0.33))), 0.10);
vec3 ink = mix(blank, tileInk.rgb, shown);
ink *= mix(1.0, studOn(vStud), studs) * (1.0 - 0.10 * seams(vStud, mix(16.0, 4.0, shown)));
float wet = shown * step(0.3, tileInk.a) * step(tileInk.a, 0.7);
ink += wet * 0.06 * sin(vStud.x * 0.7 + uTime * 1.3) * sin(vStud.y * 0.6 - uTime);
ink = mix(ink, vec3(1.0), 0.55 * step(0.0, age) * exp(-max(age, 0.0) * 5.0));
diffuseColor.rgb = ink;`;

export function groundTile(base, tile, key, mask) {
  const corner = cornerOf(key);
  const oz = corner[1] - TILE;
  const map = new THREE.DataTexture(paintTile(base, tile, [corner[0], oz]), TILE, TILE);
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.NearestFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true });
  const age = new THREE.DataTexture(mask, CELLS, CELLS, THREE.RedFormat, THREE.FloatType);
  age.needsUpdate = true;
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.5, envMapIntensity: 0.3 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uMask: { value: age }, uTime: clock.uTime });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vStud;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvStud = uv * ${TILE}.0;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${HEAD}`).replace('#include <map_fragment>', BODY);
  };
  const g = new THREE.PlaneGeometry(TILE, TILE).rotateX(-Math.PI / 2);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); // row 0 of the texture is the north edge
  const mesh = new THREE.Mesh(g, material);
  mesh.position.set(corner[0] + TILE / 2, 0, oz + TILE / 2);
  mesh.receiveShadow = true;
  return { mesh, refresh: () => { age.needsUpdate = true; }, dispose: () => { g.dispose(); map.dispose(); age.dispose(); material.dispose(); } };
}
