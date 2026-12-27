import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { clock } from './bricks.js';
import { walker } from './figure.js';
import { controls } from './input.js';
import { openKit } from './kit.js';
import { drawMap, SPOTS } from './map.js';
import { load, store, wipe } from './save.js';
import { click, mute, wakeSound } from './sound.js';
import { openWorld } from './world.js';

const $ = (id) => document.getElementById(id);
const number = (n) => n.toLocaleString('en-CA');
const START = [4640, -6878]; // between Western's two towers
const REACH = 52; // studs around the walker that get built
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const VIEW = small ? 190 : 260;
const PAPER = '#bcdcec';

const canvas = $('city');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.92;
let dpr = Math.min(devicePixelRatio, small ? 1.5 : 1.75);
const scene = new THREE.Scene();
scene.background = new THREE.Color(PAPER);
scene.fog = new THREE.Fog(PAPER, VIEW * 0.62, VIEW * 0.97);
const env = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = env;
scene.add(new THREE.HemisphereLight('#ffffff', '#7d9a86', 0.5));
const sun = new THREE.DirectionalLight('#ffeccb', 2.15);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 260 });
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);
const camera = new THREE.PerspectiveCamera(42, 1, 0.5, VIEW * 1.6);
const resize = () => { renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 56 : 42; camera.updateProjectionMatrix(); };
addEventListener('resize', resize);
resize();

const saved = load();
const tally = { built: saved.built, pieces: saved.pieces };
let [mode, kit, spin, dirty, waiting, title] = ['intro', null, 0.5, false, true, ''];
const say = (text) => { $('say').textContent = text; clearTimeout(say.timer); say.timer = setTimeout(() => { $('say').textContent = ''; }, 6000); };
const count = () => { $('built').textContent = number(tally.built); $('used').textContent = number(tally.pieces); };
count();

const me = walker(scene);
const world = await openWorld({
  scene, saved: saved.masks, view: VIEW, calm,
  onBuild(building, pieces, t) {
    tally.built += 1; tally.pieces += pieces; dirty = true;
    const wait = Math.max(0, t - clock.uTime.value);
    for (let i = 0; i < 4; i++) click(wait + 0.3 + i * 0.13, Math.min(1, pieces / 300));
    if (building.name && mode === 'play') setTimeout(() => say(`${building.name} is up`), wait * 1000 + 500);
  },
}).catch((error) => { console.error(error); $('state').textContent = 'The map would not load. Check your connection and reload the page.'; return null; });
if (!world) throw new Error('no map');
$('whole').textContent = number(world.places.buildings);
if (saved.built) { $('state').append(` You have put up ${number(saved.built)}.`); $('go').textContent = 'Keep building'; }
$('total').textContent = `${(world.places.pieces / 1e6).toFixed(1)} million`;

const input = controls(canvas, $('pad'), {
  onTap(x, y) {
    if (mode !== 'play') return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    const item = world.hit(ray.ray);
    if (item) showKit(item);
  },
  onKey(code) {
    if (code === 'Escape' && mode === 'kit') closeKit();
    if (mode !== 'play') return;
    if (code === 'KeyB') toggleBus();
    if (code === 'KeyM') openMap();
    if (code === 'KeyE') { const near = nearest(); if (near) showKit(near); else say('Walk up to a building first'); }
  },
});
/** The building straight ahead, for people who do not use a pointer. */
function nearest() {
  const ray = new THREE.Ray(new THREE.Vector3(me.state.x, 1, me.state.z), new THREE.Vector3(Math.sin(me.state.facing), 0, Math.cos(me.state.facing)));
  return world.hit(ray);
}
function arrive(x, z) {
  Object.assign(me.state, { x, z, pace: 0 });
  waiting = true;
  look.set(x, 1.6, z);
}
const look = new THREE.Vector3(START[0], 1.6, START[1]);
arrive(...(saved.at ?? START));

function toggleBus() { me.ride(!me.state.riding); $('bus').textContent = me.state.riding ? 'Get off' : 'Take the bus'; input.look.far = Math.max(input.look.far, me.state.riding ? 34 : 9); }
let cityLook = {};
function showKit(item) {
  mode = 'kit';
  document.body.dataset.mode = 'kit';
  title = item.b.name ?? (world.streetAt(...item.b.mid) ? `Building on ${world.streetAt(...item.b.mid)}` : 'A building in London');
  kit = openKit($('kit'), item, title, { env, onClose: closeKit, onClick: () => { for (let i = 0; i < 5; i++) click(0.3 + i * 0.09, 0.4); } });
  cityLook = { ...input.look };
  Object.assign(input.look, { yaw: 0.6, pitch: 0.5, far: 24, kitFar: kit.reach * 3.4 });
}
function closeKit() { Object.assign(input.look, cityLook); kit?.close(); kit = null; mode = 'play'; document.body.dataset.mode = 'play'; canvas.focus({ preventScroll: true }); }
let where = null;
function openMap() { $('atlas').showModal(); where = drawMap($('sheet'), world, [me.state.x, me.state.z]); }
function travel(x, z, name) {
  const i = `${Math.floor(x / 500)}_${Math.floor(-z / 500)}`;
  if (!world.base.tiles.has(i)) { $('found').textContent = 'That spot is outside the city.'; return; }
  $('atlas').close(); arrive(x, z); if (name) say(name);
}
$('sheet').onclick = (e) => travel(...where(e.offsetX, e.offsetY));
const spots = [...SPOTS, ...world.places.areas, ...world.places.names];
$('names').replaceChildren(...spots.map(([name]) => Object.assign(document.createElement('option'), { value: name })));
$('search').onsubmit = (e) => {
  e.preventDefault();
  const want = $('query').value.trim().toLowerCase();
  const found = want && (spots.find((s) => s[0].toLowerCase() === want) ?? spots.find((s) => s[0].toLowerCase().includes(want)));
  if (found) travel(found[1], found[2], found[0]); else $('found').textContent = 'No place by that name. Try a campus building, a school or a neighbourhood.';
};
$('go').onclick = () => { wakeSound(); mode = 'play'; document.body.dataset.mode = 'play'; input.look.yaw = spin; canvas.focus({ preventScroll: true }); };
$('bus').onclick = toggleBus;
$('map').onclick = openMap;
$('shut').onclick = () => $('atlas').close();
$('sound').onclick = () => { const off = $('sound').getAttribute('aria-pressed') !== 'true'; $('sound').setAttribute('aria-pressed', off); mute(off); };
$('clear').onclick = () => { if (confirm('Take the whole city apart and start again?')) { dirty = false; wiped = true; wipe(); location.reload(); } };
let wiped = false;
const keep = () => { if (!dirty || wiped) return; dirty = false; if (!store({ masks: world.masks, ...tally, at: [me.state.x, me.state.z] })) say('This browser is not saving your city'); };
setInterval(keep, 4000);
addEventListener('pagehide', keep);
document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });

let [before, seen, slow, sinceText] = [performance.now(), [Infinity, Infinity], 0, 0];
const eye = new THREE.Vector3();
function aim(centre, yaw, pitch, far) {
  eye.set(centre.x + Math.sin(yaw) * Math.cos(pitch) * far, centre.y + Math.sin(pitch) * far, centre.z + Math.cos(yaw) * Math.cos(pitch) * far);
  camera.position.copy(eye);
  camera.lookAt(centre);
}
function frame(now) {
  const dt = Math.min(0.05, (now - before) / 1000);
  // Drop the resolution a notch if this device keeps missing frames.
  slow = now - before > 30 && now - before < 200 ? slow + 1 : Math.max(0, slow - 0.5);
  if (slow > 50 && dpr > 0.9) { dpr *= 0.8; slow = 0; resize(); }
  before = now;
  clock.uTime.value += dt;
  const { state } = me;
  if (mode === 'kit') {
    const free = innerWidth > 760 ? -innerWidth * 0.17 : 0;
    camera.setViewOffset(innerWidth, innerHeight, -free, innerWidth > 760 ? 0 : innerHeight * 0.24, innerWidth, innerHeight);
    if (!calm && now - input.look.touchedAt > 2500) input.look.yaw += dt * 0.22;
    clock.uCut.value.z = 0;
    aim(new THREE.Vector3(0, kit.high * 0.42, 0), input.look.yaw, input.look.pitch, input.look.kitFar * (innerWidth > 760 ? 1 : 1.25) * (input.look.far / 24) ** 0.5);
    renderer.render(kit.scene, camera);
    requestAnimationFrame(frame);
    return;
  }
  if (camera.view?.enabled) camera.clearViewOffset();
  const left = world.stream(state.x, state.z, waiting ? 14 : 5);
  if (waiting && world.ready(state.x, state.z) && left === 0) {
    waiting = false;
    const [x, z] = world.doorstep(state.x, state.z);
    if (mode === 'play') { state.x = x; state.z = z; }
    seen = [Infinity, Infinity];
    document.body.dataset.ready = 'yes';
  }
  if (!waiting && Math.hypot(state.x - seen[0], state.z - seen[1]) > 2) { seen = [state.x, state.z]; if (world.reveal(state.x, state.z, mode === 'intro' ? 85 : REACH, clock.uTime.value + 0.05).size) dirty = true; }
  me.move(mode === 'play' && !waiting ? input.wish() : { dir: [0, 0] }, dt, world.solidAt);
  const { look: eyes } = input;
  if (mode === 'intro') { if (!calm) spin += dt * 0.07; look.lerp(new THREE.Vector3(state.x, 5, state.z), 0.1); aim(look, spin, 0.5, innerWidth < innerHeight ? 78 : 72); }
  else {
    if (state.pace > 1 && now - eyes.touchedAt > 1200) { const turn = state.facing + Math.PI - eyes.yaw; const off = Math.atan2(Math.sin(turn), Math.cos(turn)); if (Math.abs(off) < 2.6) eyes.yaw += off * Math.min(1, dt * (state.riding ? 1.6 : 0.9)); }
    look.lerp(new THREE.Vector3(state.x, state.riding ? 2.6 : 1.6, state.z), 1 - Math.exp(-dt * 9));
    aim(look, eyes.yaw, eyes.pitch, eyes.far);
  }
  // Bricks between the camera and the walker open up so the walker stays in sight.
  const screen = look.clone().project(camera);
  const [w, h] = [renderer.domElement.width, renderer.domElement.height];
  clock.uCut.value.set((screen.x * 0.5 + 0.5) * w, (screen.y * 0.5 + 0.5) * h, mode === 'play' ? h * 0.11 : 0, camera.position.distanceTo(look) - 1.6);
  const [sx, sz] = [Math.round(look.x / 2) * 2, Math.round(look.z / 2) * 2];
  sun.position.set(sx - 55, 95, sz + 48); sun.target.position.set(sx, 0, sz);
  renderer.render(scene, camera);
  if (now - sinceText > 250) { sinceText = now; count(); $('street').textContent = mode === 'play' ? world.streetAt(state.x, state.z) : ''; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (new URLSearchParams(location.search).has('test')) window.city = { me, world, input, tally, clock, renderer, travel, showKit, nearest };
