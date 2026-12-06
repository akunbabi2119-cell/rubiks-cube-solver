// Whole-cube rotations and the inverse cube, for multi-view two-phase search.
// A rotation must BOTH permute sticker positions AND relabel the face letters,
// so the rotated cube stays a valid state in the fixed-centre model (cube.mjs
// header: centres never move). Geometry follows the net layout in cube.mjs.
// Verified locally over 20 random cubes x all 24 rotations: rotated cubes are
// valid, rotate-then-move equals move-then-rotate, round-trips are exact, and
// solving a rotated/inverse cube and mapping the moves back solves the original.
// A rotation must BOTH permute sticker positions AND relabel the face letters,
// so the rotated cube stays a valid state in the fixed-centre model.
import { Cube } from './cube.mjs';

const FACE_NORMAL = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
function faceletXYZ(face, r, c) {
  switch (face) {
    case 0: return { p: [c - 1, 1, r - 1], n: [0, 1, 0] };
    case 1: return { p: [1, 1 - r, 1 - c], n: [1, 0, 0] };
    case 2: return { p: [c - 1, 1 - r, 1], n: [0, 0, 1] };
    case 3: return { p: [c - 1, -1, 1 - r], n: [0, -1, 0] };
    case 4: return { p: [-1, 1 - r, c - 1], n: [-1, 0, 0] };
    case 5: return { p: [1 - c, 1 - r, -1], n: [0, 0, -1] };
  }
}
const key3 = (p, n) => p.join(',') + '|' + n.join(',');
const INDEX_OF = new Map();
for (let f = 0; f < 6; f++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
  const { p, n } = faceletXYZ(f, r, c);
  INDEX_OF.set(key3(p, n), 9 * f + 3 * r + c);
}
const rot = (v, R) => [R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2], R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2], R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2]];
function allRotations() {
  const out = [];
  const axes = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (const x of axes) for (const y of axes) {
    if (x[0] * y[0] + x[1] * y[1] + x[2] * y[2] !== 0) continue;
    const z = cross(x, y);
    out.push([[x[0], y[0], z[0]], [x[1], y[1], z[1]], [x[2], y[2], z[2]]]);
  }
  return out;
}
export const ROTATIONS = allRotations();
const FACES = 'URFDLB';
// Q[i] = new position of the sticker at old position i
function rotationQ(R) {
  const Q = new Array(54);
  for (let f = 0; f < 6; f++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const { p, n } = faceletXYZ(f, r, c);
    Q[9 * f + 3 * r + c] = INDEX_OF.get(key3(rot(p, R), rot(n, R)));
  }
  return Q;
}
// faceMap[oldFace] = new face (where that face's centre moved)
export function rotationFaceMap(R) {
  return FACE_NORMAL.map((n) => {
    const rn = rot(n, R);
    return FACE_NORMAL.findIndex((m) => m[0] === rn[0] && m[1] === rn[1] && m[2] === rn[2]);
  });
}
export function rotateCubeString(str, R) {
  const Q = rotationQ(R), fm = rotationFaceMap(R);
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[Q[i]] = FACES[fm[FACES.indexOf(str[i])]];
  return out.join('');
}
export function remapMoves(moves, faceMap) {
  return moves.map((m) => faceMap[(m / 3) | 0] * 3 + (m % 3));
}
export function invertMoves(moves) {
  return moves.map((m) => (m / 3 | 0) * 3 + (m % 3 === 0 ? 2 : m % 3 === 2 ? 0 : 1)).reverse();
}
export function inverseCube(cube) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) { cp[cube.cp[i]] = i; co[cube.cp[i]] = (3 - cube.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[cube.ep[i]] = i; eo[cube.ep[i]] = cube.eo[i]; }
  return new Cube({ cp, co, ep, eo });
}

