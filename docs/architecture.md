# Architecture

Decisions agreed with the project owner (2026-07). These are settled — don't
re-open them without asking. Rationale is recorded so future readers understand
*why*, not so they can re-decide.

## 1. Stack

| Choice | Version policy | Why |
|---|---|---|
| Three.js | **Exact pin** (latest at scaffold time) | Monthly releases with unsignaled breaking changes; `0.xxx.0` versioning makes `^` float across them. Import addons from `three/addons/` (e.g. OrbitControls). |
| lil-gui | latest | De facto standard for parameter panels; direct object binding + `onChange`. Rejected hand-rolled `<input type=range>` (teaches DOM, not Three.js) and Tweakpane (fine, but tutorials use lil-gui). |
| Vite | latest major | Standard for Three.js projects; zero config. Vanilla-JS template. |
| Vitest | latest | Reuses Vite config; runs math tests in plain Node, no browser/WebGL. |
| Language | Plain JS + JSDoc | One learning curve at a time (owner is learning Three.js). JSDoc on `gearMath.js` exports gives editor type checking where it matters. Revisit TS only if the gear-train follow-on project happens. |
| Package manager | pnpm, lockfile committed | Owner preference (2026-07-06). |

No state library, no framework, no backend, no downloaded assets. Environment
lighting is procedural (`RoomEnvironment`), so the app stays a zero-asset
static site while still getting PBR-quality reflections.

## 2. File boundaries

```
/src
  main.js          — composition root ONLY (~15 lines): create scene, create UI,
                     wire regenerate(), start loop. No logic.
  scene.js         — renderer, camera, lights, OrbitControls, resize handler,
                     render loop, rotation animation.
  gearMath.js      — PURE math. Zero imports. Exports computeGearDimensions()
                     and generateGearProfile(). Returns numbers and {x,y}
                     point arrays. See docs/gear-math-spec.md.
  gearGeometry.js  — thin adapter (~30 lines): profile points → THREE.Shape
                     (+ bore as Shape.holes) → ExtrudeGeometry, translated
                     −thickness/2 in Z so the gear is origin-centered.
  ui.js            — lil-gui panel, the params object, min/max/step, derived-
                     value read-only display, onChange → regenerate().
index.html
/tests
  gearMath.test.js — the only test file. See math spec §6.
```

**Import direction (enforced by review, not tooling):**
`gearMath.js` imports nothing → `gearGeometry.js` imports gearMath + three →
`main.js` imports everything. `ui.js` and `scene.js` never import each other;
`main.js` wires them.

**Why math is split from the PRD's single `generateGearShape() → THREE.Shape`:**
returning plain points keeps tests free of Three.js internals (version-fragile,
awkward to assert against) and makes the future STL-export stretch goal
trivial. The Shape-wrapping adapter is too small to need tests.

## 3. State & regeneration flow

One plain object is the single source of truth:

```js
const params = {
  module: 3,            // mm
  teeth: 20,
  pressureAngleDeg: 20,
  thickness: 8,         // mm
  boreDiameter: 5,      // mm, 0 = no bore
};
```

lil-gui binds directly to it. Every control's `onChange` (NOT
`onFinishChange` — profile generation is sub-millisecond, no debounce needed)
calls one function:

```
regenerate():
  newGeometry = createGearGeometry(params)   // gearGeometry.js
  mesh.geometry.dispose()                    // GPU buffers are NOT garbage-collected
  mesh.geometry = newGeometry
  update derived-value displays
  re-clamp bore slider max (root diameter changed)
```

The mesh and material are created once and never replaced — this is what
prevents flicker during slider drags and memory leaks (the classic Three.js
mistake is skipping `dispose()`).

No pub/sub, no store. Five parameters, one consumer. Refactor only if a second
gear ever exists.

## 4. Coordinate & unit conventions

- **1 world unit = 1 mm**, literally. A module-3, 20-tooth gear is 66 units
  wide; the camera starts ~150 units back. Derived-value displays show world
  values directly, no conversion.
- Gear profile is generated in the **XY plane**, extruded along **+Z**
  (ExtrudeGeometry's native direction), then translated −thickness/2 so it's
  centered at the origin. Gear faces the default camera.
- Rotation animation spins around **Z**, driven by `clock.getDelta()` (never
  per-frame increments — speed must not depend on refresh rate).
- **Angles:** degrees in UI/params/displays, radians inside math functions.
  Convert once at function entry.

## 5. Rendering & visual quality bar

**Aesthetics are a first-class requirement** (owner decision 2026-07-06; this
supersedes the PRD §6 "legibility over aesthetics" line). Target: the gear
reads as **machined metal, not grey plastic**. Concretely:

- `WebGLRenderer({ antialias: true })`, pixel ratio clamped to
  `Math.min(devicePixelRatio, 2)`.
- **Tone mapping & color:** `ACESFilmicToneMapping`, output color space sRGB.
  Non-negotiable — without these, PBR materials look washed out.
- **Environment lighting:** `RoomEnvironment` (from `three/addons`) through
  `PMREMGenerator` as `scene.environment`. This is the primary light source
  and the single biggest contributor to the metal look. Procedural — no
  downloaded HDR assets. A directional key light may supplement it for shadow
  definition, but analytic lights alone are not acceptable.
- **Material:** `MeshPhysicalMaterial`, metalness ≈ 0.9, roughness ≈ 0.3–0.4,
  tuned by eye during look-dev. Suggest brushed steel; avoid mirror-perfect
  (roughness < 0.15 reads as CG chrome).
- **Grounding:** the gear faces the camera (XY plane), so a floor would catch
  its shadow edge-on as a sliver. Instead a large backdrop plane sits behind
  the gear (z = −40) and catches a soft PCF shadow from the key light,
  product-shot style. Backdrop must be oversized (6000×4000) so its edges
  never enter the frame. No visible ground grid.
- **Camera:** FOV ≈ 40° (modest perspective; wide FOVs distort the profile).
- **Bevel: ON** (experiment ran 2026-07-06 and passed). A small chamfer
  (`0.06 × module`) with `bevelOffset: -bevel` — the negative offset insets
  the contour first so the silhouette stays exact and nothing grows outward
  into the root gaps (outward growth is what self-intersects). Verified
  artifact-free and NaN-free at z=6/α=25/m=10 and z=60/α=25/m=1. If a future
  change reintroduces tip artifacts, reduce the coefficient before disabling.
- **Post-processing (bloom, SSAO, outlines) stays out of v1** — the items
  above get ~90% of the look without adding a render-pipeline layer.
- Window resize handler updates camera aspect + renderer size.
- Performance bar unchanged: smooth 60fps rotation and slider response on a
  normal laptop. Aesthetics never at the cost of frame rate.

## 6. UI parameter ranges

| Param | Range | Step | Default |
|---|---|---|---|
| module | 1–10 | 0.5 | 3 |
| teeth | 6–60 | 1 | 20 |
| pressureAngleDeg | 14–25 | 0.5 | 20 |
| thickness | 2–20 | 0.5 | 8 |
| boreDiameter | 0 – 0.7×rootDiameter | 0.5 | 5 |

Bore max is **re-clamped live** whenever module/teeth change (root diameter
shrinks). Below the undercut threshold (see math spec §5) show a small
non-blocking "undercut regime — profile approximate" note; do not block the
slider.

## 7. PRD ambiguities — resolved

| PRD gap | Decision |
|---|---|
| World scale unstated | 1 unit = 1 mm |
| Addendum/dedendum/profile shift unspecified | Standard proportions hard-coded: ha=1.0m, hd=1.25m, zero profile shift. Not sliders in v1. |
| "Root fillet" unspecified | Simple arc on the root circle + radial connecting segments. NOT a true trochoidal fillet (hard math, deferred). This is the one accepted visual-fidelity shortcut. |
| Undercut open question | Not modeled, not blocked. Clamp teeth ≥ 6, show warning note below threshold. |
| Pressure angle presets vs slider | Continuous slider 14–25°, default 20°. No preset dropdown in v1. |
| Bore "reasonable fraction" | ≤ 70% of root diameter, live-clamped. |
| Testing (absent from PRD) | Vitest on gearMath.js only. Scene/UI are glue — tested by eye in the dev server. |
| "No flicker" mechanism | Geometry-swap-in-place + dispose (see §3). |
| PRD §6 "not photoreal / legibility over aesthetics" | **Superseded 2026-07-06:** high-quality aesthetics are now a v1 priority. See §5 for the concrete bar. Milestone 4 is a full look-dev pass, not just a lighting touch-up. |
