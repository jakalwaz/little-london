// Remembers which ground has been walked, as one bit per four-stud square.
import { CELLS, LATER } from './ground.js';
const KEY = 'little-london';
export const packMask = (mask) => {
  const bytes = new Uint8Array(Math.ceil(mask.length / 8));
  mask.forEach((t, i) => { if (t !== LATER) bytes[i >> 3] |= 1 << (i & 7); });
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
};
export const unpackMask = (text) => { const bytes = atob(text); return Float32Array.from({ length: CELLS * CELLS }, (_, i) => ((bytes.charCodeAt(i >> 3) >> (i & 7)) & 1 ? -10 : LATER)); };
export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    const whole = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
    const masks = Object.entries(raw.masks).filter(([k, v]) => /^\d+_\d+$/.test(k) && typeof v === 'string').map(([k, v]) => [k, unpackMask(v)]);
    const at = Array.isArray(raw.at) && raw.at.length === 2 && raw.at.every(Number.isFinite) ? raw.at : null;
    return { masks, built: whole(raw.built), pieces: whole(raw.pieces), at };
  } catch { return { masks: [], built: 0, pieces: 0, at: null }; }
}
export function store({ masks, built, pieces, at }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ masks: Object.fromEntries([...masks].filter(([, m]) => m.some((t) => t !== LATER)).map(([k, m]) => [k, packMask(m)])), built, pieces, at }));
    return true;
  } catch { return false; }
}
export const wipe = () => { try { localStorage.removeItem(KEY); } catch { /* nothing saved to clear */ } };
