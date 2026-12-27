// The click of a brick going on, made from scratch.
let [ctx, out, last, muted] = [null, null, 0, false];
export function wakeSound() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext();
  out = ctx.createDynamicsCompressor();
  out.connect(ctx.destination);
}
export const mute = (on) => { muted = on; };
export function click(at = 0, weight = 0.5) {
  if (!ctx || muted || ctx.currentTime + at - last < 0.035) return;
  const t = ctx.currentTime + at;
  last = t;
  const pitch = 1500 + Math.random() * 1300 - weight * 700;
  for (const [f, level, len] of [[pitch, 0.09, 0.022], [pitch * 0.42, 0.13, 0.05]]) {
    const [o, g] = [ctx.createOscillator(), ctx.createGain()];
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.55, t + len);
    g.gain.setValueAtTime(level * (0.4 + weight * 0.6), t); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.01);
  }
}
