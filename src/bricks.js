// Draws thousands of bricks in a few calls. Each brick knows when it was placed, and the graphics card drops it into position.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLOURS, GLASS } from './pieces.js';

export const PLATE = 0.4; // studs
export const NEVER = 1e9;
// Starts above zero: a time below zero means "built on an earlier visit".
export const clock = { uTime: { value: 5 }, uCut: { value: new THREE.Vector4(0, 0, 0, 0) } };

const VERTEX_HEAD = `
attribute vec3 iPos; attribute vec3 iSize; attribute vec2 iTurn; attribute vec3 iColour; attribute float iBorn;
uniform float uTime; varying vec3 vCell; varying vec3 vSizeOf; varying vec3 vSide; varying vec3 vPaint; varying float vNew;
vec3 turned(vec3 p) { return vec3(iTurn.x * p.x - iTurn.y * p.z, p.y, iTurn.y * p.x + iTurn.x * p.z); }`;
const DROP = `
float age = uTime - iBorn;
float fall = clamp(age / 0.34, 0.0, 1.0);
float squash = age > 0.34 ? 0.16 * exp(-(age - 0.34) * 14.0) * cos((age - 0.34) * 38.0) : 0.0;
vec3 shaped = position * iSize * vec3(1.0 + squash * 0.5, 1.0 - squash, 1.0 + squash * 0.5);
float tip = (1.0 - fall) * 0.5;
shaped.xy = mat2(cos(tip), sin(tip), -sin(tip), cos(tip)) * shaped.xy;
vec3 transformed = age < 0.0 ? vec3(0.0, -50.0, 0.0) : turned(shaped) + iPos + vec3(0.0, 9.0 * (1.0 - fall * fall), 0.0);`;
const FRAGMENT_HEAD = `
uniform vec4 uCut; varying vec3 vCell; varying vec3 vSizeOf; varying vec3 vSide; varying vec3 vPaint; varying float vNew;
float studShade(vec2 p) {
  vec2 f = fract(p) - 0.5; float r = length(f); float soft = clamp(fwidth(p.x) + fwidth(p.y), 0.02, 0.5);
  float rim = smoothstep(0.3 + soft, 0.3, r) - smoothstep(0.24, 0.24 - soft, r);
  return 1.0 + (1.0 - smoothstep(0.25, 0.5, soft)) * (rim * dot(normalize(f + 1e-4), normalize(vec2(-0.6, -0.8))) * 0.32 + smoothstep(0.3 + soft, 0.3, r) * 0.05);
}`;
const PAINT = `
vec3 inset = min(vCell, vSizeOf - vCell); vec3 side = abs(vSide);
float gap = side.y > 0.5 ? min(inset.x, inset.z) : side.x > 0.5 ? min(inset.y, inset.z) : min(inset.x, inset.y);
float w = max(fwidth(gap), 0.012);
float seam = (1.0 - smoothstep(0.03, 0.03 + w * 1.5, gap)) * (1.0 - smoothstep(0.08, 0.3, w));
vec3 paint = vPaint * (1.0 - 0.3 * seam);
#ifdef FLAT_TOP
if (vSide.y > 0.5) paint *= studShade(vCell.xz);
#endif
diffuseColor.rgb *= paint; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), vNew * 0.35);
if (uCut.z > 0.0 && 1.0 / gl_FragCoord.w < uCut.w && length(gl_FragCoord.xy - uCut.xy) < uCut.z) {
  if (mod(floor(gl_FragCoord.x / 2.0) + floor(gl_FragCoord.y / 2.0), 2.0) > 0.5 || length(gl_FragCoord.xy - uCut.xy) < uCut.z * 0.75) discard;
}`;

function hook(material, depth = false) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, clock);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${VERTEX_HEAD}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = turned(normalize(normal / iSize));\n#ifdef USE_TANGENT\nvec3 objectTangent = tangent.xyz;\n#endif')
      .replace('#include <begin_vertex>', `${DROP}\nvCell = (position + vec3(0.5, 0.0, 0.5)) * iSize; vSizeOf = iSize; vSide = normal; vPaint = iColour; vNew = exp(-max(age, 0.0) * 5.0);`);
    if (depth) return;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${FRAGMENT_HEAD}`).replace('#include <color_fragment>', `#include <color_fragment>${PAINT}`);
  };
  return material;
}
const plastic = (more = {}) => new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0, envMapIntensity: 0.38, ...more });
const solid = hook(plastic({ defines: { STANDARD: '', FLAT_TOP: '' } }));
const plain = hook(plastic());
plain.customProgramCacheKey = () => 'plain';
const painted = hook(plastic({ vertexColors: true }));
painted.customProgramCacheKey = () => 'painted';
const shadow = hook(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), true);

/** A wedge or ridge from its outline across the depth, in a unit box. */
function prism(outline) {
  const shape = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  g.rotateY(-Math.PI / 2).translate(0.5, 0, 0);
  g.deleteAttribute('uv');
  return g;
}
const cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const wedge = prism([[-0.5, 0], [0.5, 0], [0.5, 1], [0, 1], [-0.5, 0.14]]);
const ridge = prism([[-0.5, 0], [0.5, 0], [0.5, 0.14], [0.04, 1], [-0.04, 1], [-0.5, 0.14]]);
const stud = new THREE.CylinderGeometry(0.3, 0.3, 1, 10, 1).translate(0, 0.5, 0);
const tint = (g, hex) => { const c = new THREE.Color(hex); const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3)); return g; };
const disc = (r, h, y, hex) => tint(new THREE.CylinderGeometry(r, r, h, 9).translate(0, y + h / 2, 0), hex);
const tree = mergeGeometries([disc(0.3, 1.1, 0, '#582a12'), disc(1.25, 0.75, 1.1, '#3f8a3b'), disc(1.0, 0.75, 1.9, '#4b9f4a'), disc(0.62, 0.7, 2.7, '#58ab35'), disc(0.24, 0.18, 3.4, '#58ab35')]);

const LOOK = { box: [cube, solid], slope: [wedge, plain], ridge: [ridge, plain], stud: [stud, plain], tree: [tree, painted] };
export const paintOf = Object.fromEntries(Object.entries(COLOURS).map(([k, [, hex]]) => [k, new THREE.Color(Number(k) === GLASS ? '#8fdcee' : hex)]));

/** Collects bricks, then turns them into one mesh per shape. */
export function pile() {
  const kinds = {};
  const add = (kind, pos, size, turn, colour, born) => {
    const k = (kinds[kind] ??= { pos: [], size: [], turn: [], colour: [], born: [] });
    k.pos.push(...pos); k.size.push(...size); k.turn.push(...turn); k.colour.push(colour.r, colour.g, colour.b); k.born.push(born);
  };
  const count = (kind) => kinds[kind]?.born.length ?? 0;
  const meshes = (centre, radius) => Object.fromEntries(Object.entries(kinds).map(([kind, k]) => {
    const [shape, material] = LOOK[kind];
    const g = new THREE.InstancedBufferGeometry();
    g.index = shape.index?.clone() ?? null; // copies, because freeing one mesh would free shared buffers
    for (const [name, attribute] of Object.entries(shape.attributes)) if (name !== 'uv') g.setAttribute(name, attribute.clone());
    for (const [name, list, n] of [['iPos', k.pos, 3], ['iSize', k.size, 3], ['iTurn', k.turn, 2], ['iColour', k.colour, 3], ['iBorn', k.born, 1]]) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), n));
    g.instanceCount = k.born.length;
    g.boundingSphere = new THREE.Sphere(centre, radius);
    const mesh = new THREE.Mesh(g, material);
    mesh.customDepthMaterial = shadow;
    mesh.castShadow = kind !== 'stud';
    mesh.receiveShadow = true;
    return [kind, mesh];
  }));
  return { add, count, meshes };
}

/** Add a planned building to a pile. `bornAt(piece)` says when each piece lands. Returns nothing hidden from view unless asked. */
export function stack(heap, model, origin, bornAt, { hidden = false, paint = (p) => paintOf[p.colour] } = {}) {
  const [c, s] = model.turn;
  const [ox, oz] = [model.corner[0] - origin[0], model.corner[1] - origin[1]];
  const at = (x, y, z) => [ox + x * c - z * s, y * PLATE, oz + x * s + z * c];
  const above = new Set();
  for (const p of model.pieces) for (let b = 0; b < p.d; b++) for (let a = 0; a < p.w; a++) above.add(`${p.x + a},${p.z + b},${p.y}`);
  for (const p of model.pieces) {
    if (p.hidden && !hidden) continue;
    const born = bornAt(p);
    const colour = paint(p);
    const kind = p.kind === 'slope' || p.kind === 'ridge' ? p.kind : 'box';
    heap.add(kind, at(p.x + p.w / 2, p.y, p.z + p.d / 2), [p.w, p.h * PLATE, p.d], p.back ? [-c, -s] : [c, s], colour, born);
    if (kind !== 'box') continue;
    for (let b = 0; b < p.d; b++) for (let a = 0; a < p.w; a++) {
      if (!above.has(`${p.x + a},${p.z + b},${p.y + p.h}`)) heap.add('stud', at(p.x + a + 0.5, p.y + p.h, p.z + b + 0.5), [1, 0.18, 1], [c, s], colour, born);
    }
  }
}
/** Give trees and other one-off meshes the same plastic look. */
export const plasticMesh = (geometry) => { const m = new THREE.Mesh(geometry, plastic({ vertexColors: true })); m.castShadow = m.receiveShadow = true; return m; };
export { tint };
