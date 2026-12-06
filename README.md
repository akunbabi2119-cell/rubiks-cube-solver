# Six-view two-phase Rubik's Cube solver

Entry for make.fun's "Build the best Rubik's Cube solver, 6 December 2026"
bounty (`rubiks-cube-solver-01-run-20261206`).

## What it does

`main.ts` (Node 22, no dependencies) reads the 10 scrambled cubes in
`/input/<id>/cube.txt` and writes a solving move string to
`/output/<id>/solution.txt` for each, in the half-turn metric.

Method: Herbert Kociemba's two-phase algorithm (the kit baseline's
`cubejs` 1.3.2 port in `cube.mjs` / `twophase.mjs`, MIT, see `NOTICE`) —
but instead of taking its first solution, it searches six views of every
cube (three UD axes: U, R, F on top; each as the cube and as its inverse
cube, see `views.mjs`) and keeps the shortest solution, verified by
replaying it on the cube. Search is node-budgeted, never clock-budgeted,
so the entry is fully deterministic: two executions write identical bytes.

## Measured results (kit's official grader, `grade-local --driver process`)

- Practice set: **711,462 / 1,000,000**, 10/10 answered, 22.6 s / 22.1 s
  per execution (limit 60 s), avg 18.9 moves.
- Fresh unseen set (same generator distribution): **720,111**,
  10/10 answered, 21.6 s, avg 18.4 moves.
- House baseline (two-phase 1.0.0) on the same sets: 585,405 (practice),
  580,485 (fresh). This entry beats it by +21.5% / +24.1%.

## Run locally

```sh
mkdir -p out
MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

or grade it exactly as the server does (from the unpacked kit):

```sh
node cli/makefun.mjs grade-local --kit . --bot <this directory> --driver process --worktree
```

## License

MIT (see `LICENSE`). `cube.mjs` / `twophase.mjs` are the kit baseline's
port of cubejs 1.3.2 (MIT, Petri Lehtinen / Ludovic Fernandez); see
`NOTICE` for the upstream copyright lines.
