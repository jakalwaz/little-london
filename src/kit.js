// One building as a kit: a turntable, the steps, and the pieces to buy.
import * as THREE from 'three';
import { COLOURS, pieceName } from './pieces.js';
import { PLATE, clock, paintOf, pile, stack } from './bricks.js';
import { shoppingList } from './plan.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const SVG = 'http://www.w3.org/2000/svg';
const shade = (hex, k) => `#${new THREE.Color(hex).lerp(new THREE.Color(k > 0 ? '#fff' : '#000'), Math.abs(k)).getHexString()}`;
/** A small booklet-style drawing of one piece. */
export function drawPiece({ kind, colour, w, d }) {
  const hex = colour === 43 ? '#9fe3f0' : COLOURS[colour][1];
  const [long, deep, tall] = [Math.max(w, d), Math.min(w, d), kind === 'plate' ? 0.4 : 1.2];
  const at = (x, y, z) => [(x - z) * 0.87, (x + z) * 0.5 - y];
  const ink = colour === 0 ? '#7d8a93' : shade(hex, -0.45);
  const svg = document.createElementNS(SVG, 'svg');
  const add = (tag, attrs) => { const n = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); svg.append(n); };
  const face = (points, k) => add('polygon', { points: points.map((p) => at(...p).map((n) => n.toFixed(2)).join()).join(' '), fill: shade(hex, k), stroke: ink, 'stroke-width': 0.05, 'stroke-linejoin': 'round' });
  const studs = (z0) => { for (let x = 0; x < long; x++) for (let z = z0; z < deep; z++) { const [cx, cy] = at(x + 0.5, tall, z + 0.5); add('ellipse', { cx, cy, rx: 0.36, ry: 0.21, fill: shade(hex, -0.12), stroke: ink, 'stroke-width': 0.04 }); add('ellipse', { cx, cy: cy - 0.16, rx: 0.36, ry: 0.21, fill: shade(hex, 0.14), stroke: ink, 'stroke-width': 0.04 }); } };
  if (kind === 'slope') {
    face([[0, tall, 0], [long, tall, 0], [long, tall, 1], [0, tall, 1]], 0.1); 
    for (let x = 0; x < long; x++) { const [cx, cy] = at(x + 0.5, tall, 0.5); add('ellipse', { cx, cy: cy - 0.1, rx: 0.36, ry: 0.21, fill: shade(hex, 0.16), stroke: ink, 'stroke-width': 0.04 }); }
    face([[0, tall, 1], [long, tall, 1], [long, 0.15, 2], [0, 0.15, 2]], -0.05);
    face([[0, 0.15, 2], [long, 0.15, 2], [long, 0, 2], [0, 0, 2]], -0.15);
    face([[long, 0, 0], [long, tall, 0], [long, tall, 1], [long, 0.15, 2], [long, 0, 2]], -0.25);
  } else if (kind === 'ridge') {
    face([[0, tall, 1], [long, tall, 1], [long, 0.15, 2], [0, 0.15, 2]], 0);
    face([[0, 0.15, 2], [long, 0.15, 2], [long, 0, 2], [0, 0, 2]], -0.15);
    face([[long, 0, 0], [long, 0.15, 0], [long, tall, 1], [long, 0.15, 2], [long, 0, 2]], -0.25);
  } else {
    face([[0, tall, 0], [long, tall, 0], [long, tall, deep], [0, tall, deep]], 0.1);
    face([[0, 0, deep], [long, 0, deep], [long, tall, deep], [0, tall, deep]], -0.08);
    face([[long, 0, 0], [long, tall, 0], [long, tall, deep], [long, 0, deep]], -0.25);
    studs(0);
  }
  const [x0, x1, y0, y1] = [at(0, 0, deep)[0], at(long, 0, 0)[0], -tall - 0.5, at(long, 0, deep)[1]];
  svg.setAttribute('viewBox', `${x0 - 0.2} ${y0} ${x1 - x0 + 0.4} ${y1 - y0 + 0.2}`);
  svg.style.width = `${Math.min(92, 22 + (x1 - x0) * 9)}px`;
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}
/** The file BrickLink takes under Want, Upload. */
export const wantedXml = (rows) => `<INVENTORY>\n${rows.map((r) => `<ITEM><ITEMTYPE>P</ITEMTYPE><ITEMID>${r.part}</ITEMID><COLOR>${COLOURS[r.colour][2]}</COLOR><MINQTY>${r.count}</MINQTY></ITEM>`).join('\n')}\n</INVENTORY>\n`;

export function openKit(root, item, title, { env, onClose, onClick }) {
  const { model } = item;
  const levels = [...new Set(model.pieces.map((p) => p.y))].sort((a, b) => a - b);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#bcdcec');
  scene.environment = env;
  const sun = new THREE.DirectionalLight('#fff4e2', 2);
  const reach = Math.max(6, Math.hypot(model.w, model.d) / 2, model.top * PLATE * 0.7);
  sun.position.set(-reach, reach * 2.2, -reach * 0.6).add(new THREE.Vector3(0, 0, reach * 1.6));
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -reach * 1.7, right: reach * 1.7, top: reach * 1.7, bottom: -reach * 1.7, far: reach * 8 });
  scene.add(sun, new THREE.HemisphereLight('#ffffff', '#8fb7c9', 0.55));
  const flat = { ...model, turn: [1, 0], corner: [-model.w / 2, -model.d / 2] };
  let [step, meshes, holder] = [levels.length, {}, new THREE.Group()];
  scene.add(holder);
  const free = () => { for (const m of Object.values(meshes)) { holder.remove(m); m.geometry.dispose(); } };
  const pale = Object.fromEntries(Object.entries(paintOf).map(([k, c]) => [k, c.clone().lerp(new THREE.Color('#dfeaf0'), 0.45)]));
  function draw(drop) {
    free();
    const now = clock.uTime.value;
    const [top, done] = [levels[step - 1], step === levels.length];
    const heap = pile();
    heap.add('box', [0, -PLATE, 0], [model.w + 4, PLATE, model.d + 4], [1, 0], new THREE.Color('#7cba55'), -10);
    const shown = { ...flat, pieces: model.pieces.filter((p) => p.y <= top) };
    stack(heap, shown, [0, 0], (p) => (drop && p.y === top ? now + ((p.x + p.z) % 24) * 0.022 : -10), { hidden: true, paint: (p) => (done || p.y === top ? paintOf : pale)[p.colour] });
    meshes = heap.meshes(new THREE.Vector3(), reach * 4);
    holder.add(...Object.values(meshes));
    if (drop) onClick();
  }
  const all = shoppingList(model.pieces);
  const row = (r) => el('li', {}, drawPiece(r), el('b', { textContent: `${r.count}x` }), el('span', { textContent: `${pieceName(r.kind, r.w, r.d)}, ${COLOURS[r.colour][0].toLowerCase()}` }), el('small', { textContent: r.part }));
  const list = el('ul', { className: 'pieces' });
  const number = el('p', { className: 'step' });
  const heading = el('h3');
  const slider = el('input', { type: 'range', min: 1, max: levels.length, value: levels.length });
  slider.setAttribute('aria-label', 'Building step');
  function go(to, drop = true) {
    step = Math.max(1, Math.min(levels.length, to));
    slider.value = step;
    number.textContent = step;
    const done = step === levels.length;
    const rows = done ? all : shoppingList(model.pieces.filter((p) => p.y === levels[step - 1]));
    heading.textContent = done ? `All ${model.pieces.length.toLocaleString('en-CA')} pieces` : `For step ${step} of ${levels.length}`;
    list.replaceChildren(...rows.map(row));
    list.scrollTop = 0;
    draw(drop);
  }
  slider.oninput = () => go(Number(slider.value));
  const save = el('button', { textContent: 'Save shopping list', onclick() {
    const a = el('a', { href: URL.createObjectURL(new Blob([wantedXml(all)], { type: 'application/xml' })), download: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.xml` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    note.textContent = 'Saved. On BrickLink, choose Want, then Upload, and pick this file.';
  } });
  const note = el('p', { className: 'note', textContent: 'Stand it on any baseplate. One stud is two metres.' });
  note.setAttribute('role', 'status');
  const close = el('button', { className: 'quiet', textContent: 'Back to the city', onclick: () => onClose() });
  root.replaceChildren(
    el('header', {}, el('h2', { textContent: title }), close),
    el('div', { className: 'steps' }, number, el('div', {}, slider, el('div', { className: 'pair' }, el('button', { className: 'quiet', textContent: 'Step back', onclick: () => go(step - 1, false) }), el('button', { className: 'quiet', textContent: 'Next step', onclick: () => go(step === levels.length ? 1 : step + 1) })))),
    heading, list, save, note);
  root.hidden = false;
  go(levels.length, false);
  close.focus({ preventScroll: true });
  return {
    scene, reach, high: model.top * PLATE,
    close() { free(); sun.dispose(); root.hidden = true; root.replaceChildren(); },
  };
}
