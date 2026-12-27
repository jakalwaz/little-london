import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packMask, unpackMask } from '../src/save.js';
import { LATER } from '../src/ground.js';
import { wantedXml } from '../src/kit.js';

test('walked ground survives a save', () => {
  const mask = new Float32Array(125 * 125).fill(LATER);
  for (const i of [0, 7, 8, 5000, 15624]) mask[i] = 3.5;
  const back = unpackMask(packMask(mask));
  assert.deepEqual([...back].flatMap((t, i) => (t === LATER ? [] : [i])), [0, 7, 8, 5000, 15624]);
});
test('the shopping list uses BrickLink numbers', () => {
  assert.match(wantedXml([{ part: '3001', kind: 'brick', colour: 72, w: 4, d: 2, count: 6 }]), /<ITEMTYPE>P<\/ITEMTYPE><ITEMID>3001<\/ITEMID><COLOR>85<\/COLOR><MINQTY>6<\/MINQTY>/);
});
