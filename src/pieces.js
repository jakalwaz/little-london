// Every piece the planner may use: [length, depth, BrickLink number, colours it was never made in].
// Checked against BrickLink and Rebrickable catalogue records dated September 2026. Longest pieces come first.
export const PIECES = {
  brick: [
    [8, 2, '3007', [84, 379]], [6, 2, '2456', [379]], [4, 2, '3001', []], [8, 1, '3008', [92, 379]], [3, 2, '3002', [226]], [6, 1, '3009', []],
    [2, 2, '3003', [92]], [4, 1, '3010', []], [3, 1, '3622', []], [2, 1, '3004', []], [1, 1, '3005', []],
  ],
  glass: [[2, 1, '3065', []], [1, 1, '3005', []]],
  plate: [
    [8, 8, '41539', [70, 92, 379]], [6, 6, '3958', [92, 379]], [8, 4, '3035', [378]], [6, 4, '3032', [84, 92, 226]], [8, 2, '3034', [92, 379]], [4, 4, '3031', [28, 92, 484]],
    [6, 2, '3795', [92]], [4, 2, '3020', []], [8, 1, '3460', [92, 379]], [3, 2, '3021', []], [6, 1, '3666', [92]], [4, 1, '3710', []],
    [2, 2, '3022', []], [3, 1, '3623', [92]], [2, 1, '3023', []], [1, 1, '3024', []],
  ],
  slope: [[4, 2, '3037', [28, 84, 92, 226]], [3, 2, '3038', [28, 84, 92, 378, 379, 226]], [2, 2, '3039', [92, 226]], [1, 2, '3040', [92, 226]]],
  ridge: [[4, 2, '3041', [28, 320, 70, 84, 92, 226]], [2, 2, '3043', [320, 70, 92, 378, 226]]],
};
/** Rebrickable colour number: [name, hex, BrickLink colour number]. */
export const COLOURS = {
  0: ['Black', '#1b2a34', 11], 4: ['Red', '#c91a09', 5], 15: ['White', '#ffffff', 1], 19: ['Tan', '#e4cd9e', 2], 28: ['Dark tan', '#958a73', 69],
  43: ['Trans-light blue', '#aeefec', 15], 70: ['Reddish brown', '#582a12', 88], 71: ['Light bluish gray', '#a0a5a9', 86], 72: ['Dark bluish gray', '#6c6e68', 85],
  84: ['Medium nougat', '#aa7d55', 150], 92: ['Nougat', '#d09168', 28], 226: ['Bright light yellow', '#fff03a', 103], 320: ['Dark red', '#720e0f', 59],
  378: ['Sand green', '#a0bcac', 48], 379: ['Sand blue', '#6074a1', 55], 484: ['Dark orange', '#a95500', 68],
};
export const GLASS = 43;
export const NAMES = { brick: 'Brick', glass: 'Brick', plate: 'Plate', slope: 'Roof slope', ridge: 'Roof ridge' };
export const existsIn = (family, colour) => PIECES[family].filter((p) => !p[3].includes(colour));
export const pieceName = (family, w, d) => `${NAMES[family]} ${Math.min(w, d)} x ${Math.max(w, d)}`;
