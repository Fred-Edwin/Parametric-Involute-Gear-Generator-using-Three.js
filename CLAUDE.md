# Parametric Involute Gear Generator

Single-page static web app: one spur gear whose mesh is **computed from involute
math** and rebuilt live as UI sliders change. A learning project for Three.js
procedural geometry. No backend, no persistence, single gear only.

## Status

**v1 complete** (2026-07-06): all four PRD milestones done — scaffold, gear
math (59 Vitest tests), reactive lil-gui panel, look-dev pass (RoomEnvironment,
soft shadow backdrop, chamfered edges, rotation toggle). Future work lives in
PRD §8 only.

Verification note: headless-Chromium screenshots (Playwright, installed in the
session scratchpad, not in this package) render via SwiftShader, which
*intermittently* produces a black environment map — a dark frame in headless
verification is renderer flakiness, not necessarily a regression. Relaunch the
browser before debugging; real-GPU rendering is ground truth.

## Visual quality bar

**Aesthetics are a first-class requirement** — the gear must read as machined
metal, not grey plastic. This supersedes the PRD's "legibility over
aesthetics" line (owner decision 2026-07-06). The concrete bar (RoomEnvironment
lighting, ACES tone mapping, MeshPhysicalMaterial, contact shadow) is in
[docs/architecture.md](docs/architecture.md) §5. Never trade frame rate for
looks: 60fps is still required.

## Required reading before writing code

- [docs/architecture.md](docs/architecture.md) — stack, file boundaries, state
  flow, conventions. Read before any structural change. Do not re-litigate the
  decisions recorded there; they were agreed with the project owner.
- [docs/gear-math-spec.md](docs/gear-math-spec.md) — formulas, function
  contracts, and required tests. Read **in full** before touching
  `src/gearMath.js` or its tests.
- [docs/gear-generator-prd.md](docs/gear-generator-prd.md) — product scope and
  milestones.

## Commands

```bash
pnpm dev         # Vite dev server
pnpm test        # Vitest (gearMath tests only)
pnpm build       # production build
```

Package manager is **pnpm** (owner preference) — never npm/yarn.

## Non-negotiable conventions

- **1 world unit = 1 mm.** No scaling factors anywhere.
- **Degrees at every human boundary** (UI, public function params, displays);
  **radians internally**. Convert once at function entry.
- `src/gearMath.js` must have **zero imports** (especially not Three.js). It
  returns plain numbers and `{x, y}` point arrays. Only `src/gearGeometry.js`
  may convert those into Three.js objects.
- On parameter change, **swap `mesh.geometry` and `dispose()` the old one**.
  Never recreate the mesh, material, or scene.
- Plain JavaScript (no TypeScript). JSDoc type annotations on everything
  exported from `gearMath.js`.
- Pin `three` to an exact version in package.json (no `^`) — its monthly
  releases break APIs without semver signals.

## Scope guard

v1 is one gear. Do not add gear trains, physics, STL export, or React —
they're listed in the PRD as future work, not this project.
