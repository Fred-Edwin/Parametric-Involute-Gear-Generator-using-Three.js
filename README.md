# Parametric Involute Gear Generator

A real-time, browser-based spur gear generator built with **Three.js**. The
gear is not a loaded 3D model — its tooth profile is **computed from involute
curve mathematics** and the mesh is rebuilt live as you drag sliders.

![Gear generator screenshot](docs/screenshot.png)

## What it does

Adjust five parameters and watch the gear regenerate instantly:

| Parameter | Range | What it controls |
|---|---|---|
| Module | 1–10 mm | Tooth size (the fundamental gear sizing unit) |
| Teeth | 6–60 | Tooth count |
| Pressure angle | 14–25° | Flank curvature / engagement angle |
| Thickness | 2–20 mm | Extrusion depth |
| Bore Ø | 0–70% of root Ø | Center hole (live-clamped as the gear shrinks) |

Derived values (pitch, outer, and root diameters) are displayed read-only, and
an undercut warning appears at low tooth counts where the true profile would
undercut (`z < 2/sin²α`).

## How it works

```
params ──▶ gearMath.js ──▶ gearGeometry.js ──▶ Three.js scene
           pure involute    points → Shape       PBR metal, env lighting,
           math, no deps    → ExtrudeGeometry    soft shadows, orbit controls
```

1. **`src/gearMath.js`** — pure math, zero imports. Generates each tooth flank
   from the involute parametric equations (`x = r_b(cos t + t·sin t)`,
   `y = r_b(sin t − t·cos t)`), mirrors it, adds tip and root arcs, and
   repeats around the circle. Returns plain `{x, y}` point arrays.
2. **`src/gearGeometry.js`** — thin adapter: points → `THREE.Shape` (bore as a
   hole) → `ExtrudeGeometry` with a small chamfer.
3. **`src/scene.js`** — renderer, camera, lighting (procedural room
   environment, ACES tone mapping), soft shadow backdrop, render loop.
4. **`src/ui.js`** — lil-gui panel; every change swaps the mesh geometry in
   place (disposing the old GPU buffers — no flicker, no leaks).

The math layer is fully unit-tested (59 Vitest tests): dimensions against
textbook formulas, point-by-point verification of the involute property, flank
symmetry, profile closure, and winding across the full parameter space. See
[docs/gear-math-spec.md](docs/gear-math-spec.md) for the complete derivation.

## Running it

Requires Node 20+ and [pnpm](https://pnpm.io).

```bash
pnpm install
pnpm dev        # dev server at http://localhost:5173
pnpm test       # run the gear-math test suite
pnpm build      # production build to dist/
```

## Project structure

```
src/
  main.js          composition root
  scene.js         renderer, camera, lights, render loop
  gearMath.js      pure involute math (no dependencies)
  gearGeometry.js  math → Three.js geometry adapter
  ui.js            lil-gui panel + regenerate wiring
tests/
  gearMath.test.js
docs/
  gear-generator-prd.md   product requirements
  architecture.md         technical decisions & rationale
  gear-math-spec.md       full math specification
```

Conventions: 1 world unit = 1 mm; degrees at UI boundaries, radians internally;
the gear lives in the XY plane and extrudes/rotates along Z.

## Stack

- [Three.js](https://threejs.org) `0.185` (exact-pinned) — rendering
- [lil-gui](https://lil-gui.georgealways.com) — parameter panel
- [Vite](https://vite.dev) — dev server / bundler
- [Vitest](https://vitest.dev) — math tests

No framework, no backend, no downloaded assets — a fully static site.

## Roadmap ideas

- Second gear meshing with the first (ratio math, center distance, phase alignment)
- STL export for 3D printing
- Physics-driven rotation (Rapier) instead of scripted animation
- Planetary gear trains
- Post-processing pass (bloom, AO)
