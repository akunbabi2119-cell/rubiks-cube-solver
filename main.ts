// Six-view two-phase Rubik's Cube solver for make.fun's
// "Build the best Rubik's Cube solver, 6 December 2026" bounty.
//
// Strategy (measured on the kit's practice set, see README.md):
//   * Herbert Kociemba's two-phase algorithm (kit baseline, cubejs 1.3.2 port:
//     twophase.mjs / cube.mjs, MIT, see NOTICE) — but instead of taking its
//     first solution (house baseline: 585,405 on practice, avg 21.7 moves),
//     search six views of every cube and keep the shortest verified solution:
//     three UD axes (U, R, F on top) x {cube, inverse cube}.
//   * Every search is node-budgeted, never clock-budgeted: the entry is fully
//     deterministic, so two executions write the same bytes. Total budget
//     440M nodes (~20 s on this machine; the limit is 60 s for the whole set).
//   * Per cube: a cheap first solution as a guaranteed fallback, then
//     4M nodes per view, then up to 20M extra nodes on the best view at
//     maxLength = best length, searching for a strictly shorter solution.
//     Each cube gets a 44M-node envelope plus rollover from earlier cubes,
//     so no cube can starve a later one.
//   * Every candidate solution is verified by replaying it on the cube
//     before it is written; an unverified candidate is discarded.
//
// Usage (as the kit's starter): MAKEFUN_INPUT_DIR=<input> MAKEFUN_OUTPUT_DIR=<out>
//   node main.ts        (reads /input, writes /output/<id>/solution.txt)
// Node 22, no dependencies, no network, no clock reads, no randomness.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { ROTATIONS, rotateCubeString, rotationFaceMap, remapMoves, invertMoves, inverseCube } from './views.mjs';

// ---- node budget (deterministic work units, never wall-clock time) ----
// Total 440M nodes for the set (~20 s here; the limit is 60 s, and the kit's
// own guidance is to keep the slowest execution at about a third of it).
// Each cube gets a 44M envelope plus whatever earlier cubes left unspent,
// so no cube can starve a later one: every cube is guaranteed its envelope.
const TOTAL_NODE_BUDGET = 440_000_000;
const PER_CUBE_BUDGET = TOTAL_NODE_BUDGET / 10;
const FALLBACK_NODES = 3_000_000;
const VIEW_NODES = 4_000_000;
const EXTRA_NODES = 20_000_000;
let rollover = 0;

function makeBudget() {
  let left = PER_CUBE_BUDGET + rollover;
  rollover = 0;
  return {
    // Reserve up to `want` nodes, spend what the search actually uses,
    // refund the rest to this cube's envelope.
    take(want) { const n = Math.min(want, left); left -= n; return n; },
    refund(unspent) { left += unspent; },
    done() { rollover += left; },
  };
}
function budgetedSolve(budget, cube, opts, want) {
  const n = budget.take(want);
  if (n <= 0) return { moves: null, nodes: 0 };
  const r = solve(cube, { ...opts, nodes: n });
  budget.refund(n - r.nodes);
  return r;
}

// One rotation per UD axis: the rotation that puts U, R or F on top.
function rotForNewU(face) {
  if (face === 0) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (const R of ROTATIONS) if (rotationFaceMap(R)[0] === face) return R;
  throw new Error('no rotation puts that face on top');
}
const AXIS_ROTS = [0, 1, 2].map(rotForNewU);

function rotView(cube, R) {
  const fm = rotationFaceMap(R);
  const fmInv = [0, 0, 0, 0, 0, 0];
  fm.forEach((v, i) => { fmInv[v] = i; });
  return { cube: Cube.fromFacelets(rotateCubeString(cube.toFacelets(), R)), unmap: (m) => remapMoves(m, fmInv) };
}

function sixViews(cube) {
  const views = [];
  for (const R of AXIS_ROTS) {
    const v = rotView(cube, R);
    views.push(v);
    views.push({ cube: inverseCube(v.cube), unmap: (m) => v.unmap(invertMoves(m)) });
  }
  return views;
}

function solveCube(cube, budget) {
  // 1. Cheap guaranteed fallback: first solution of at most 22 moves.
  let best = null;
  const fb = budgetedSolve(budget, cube, { maxLength: 22, first: true }, FALLBACK_NODES);
  if (fb.moves && cube.clone().apply(fb.moves).isSolved()) best = fb.moves;

  // 2. Six views, 5M nodes each; keep the shortest verified solution.
  const views = sixViews(cube);
  let bestView = null;
  for (const v of views) {
    const { moves } = budgetedSolve(budget, v.cube, { maxLength: 22, first: false }, VIEW_NODES);
    if (!moves) continue;
    const orig = v.unmap(moves);
    if (!cube.clone().apply(orig).isSolved()) continue;
    if (best === null || orig.length < best.length) { best = orig; bestView = v; }
  }

  // 3. Extra nodes on the best view, looking for a strictly shorter solution.
  if (best !== null && bestView !== null) {
    const { moves } = budgetedSolve(budget, bestView.cube, { maxLength: best.length, first: false }, EXTRA_NODES);
    if (moves) {
      const orig = bestView.unmap(moves);
      if (cube.clone().apply(orig).isSolved() && orig.length < best.length) best = orig;
    }
  }
  return best;
}

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const budget = makeBudget();
  const moves = solveCube(cube, budget);
  budget.done();
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (moves ?? []).map(moveName).join(' ') + '\n');
}
