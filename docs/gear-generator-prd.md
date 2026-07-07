# PRD: Parametric Involute Gear Generator

**Project type:** Learning project — Three.js fundamentals through procedural geometry
**Author:** Draft for [your name]
**Status:** Draft v1

---

## 1. Purpose & Motivation

This project exists to learn the core skill behind impressive CAD-like 3D simulators:
**procedural geometry driven by live UI parameters.** Rather than loading a static
3D model of a gear, this app *computes* the gear's tooth profile mathematically
(using involute curve geometry) and rebuilds the mesh in real time as the user
adjusts sliders.

This is deliberately scoped as a single-gear project — no gear trains, no physics
engine, no meshing simulation. Those are natural follow-ons (see Section 8) once
the core geometry pipeline works.

### Why this project, specifically
- It forces you to learn Three.js scaffolding (scene, camera, lights, controls, render loop).
- It requires real procedural geometry generation (`THREE.Shape` → `ExtrudeGeometry`),
  not just moving pre-built primitives around.
- It requires reactive UI-to-3D binding (sliders that regenerate geometry on change).
- It's the exact mechanism used in the more advanced gear-train / mechanism
  simulators you've seen — just isolated to one gear so the math is tractable.

---

## 2. Goals

| Goal | Success looks like |
|---|---|
| Learn Three.js basics | You can explain scene/camera/renderer/render-loop from memory |
| Learn procedural geometry | You can generate a 2D shape from math and extrude it to 3D |
| Learn involute gear math | You understand what pressure angle, module, and tooth count actually control |
| Learn reactive parameter binding | Moving a slider regenerates the mesh smoothly, no page reload |
| End with something visually satisfying | A rotating, correctly-toothed gear that looks "real," not blocky |

### Non-goals (explicitly out of scope for v1)
- Multiple meshing gears / gear trains
- Physics engine integration (Rapier, Cannon-es, etc.)
- Backend, persistence, or multi-user features
- Exporting to STL/CAD formats (could be a stretch goal, see Section 8)
- Mobile/touch optimization

---

## 3. Target User

Just you, right now — a software engineer with no prior Three.js/WebGL experience,
learning by building. Assume no existing knowledge of the Three.js API, but
strong general programming ability (so explanations can move fast on general
concepts and slow down specifically on 3D-graphics- and gear-geometry-specific parts).

---

## 4. Core Features (v1 scope)

### 4.1 3D Scene
- Full-window Three.js canvas
- Perspective camera with orbit controls (rotate/zoom/pan via mouse)
- Basic three-point lighting or an environment map — enough to make the gear
  read as a solid 3D object with visible depth via shading
- Neutral background (dark or light, doesn't matter — legibility over aesthetics for v1)

### 4.2 Procedural Gear Geometry
The centerpiece. Generate a single spur gear from these parameters:

| Parameter | Description | Typical range |
|---|---|---|
| Module (m) | Size of each tooth | 1–10 mm |
| Number of teeth (z) | Tooth count | 6–60 |
| Pressure angle (α) | Angle of tooth engagement, affects tooth shape | 14.5° or 20° (standard values) |
| Thickness | Extrusion depth of the gear | 2–20 mm |
| Bore diameter | Center hole diameter (optional, for visual realism) | 0 (none) – reasonable fraction of gear diameter |

**Algorithm outline** (for implementation reference, not final code):
1. Compute base geometry values from module + tooth count:
   pitch diameter, base circle diameter, addendum, dedendum, outer diameter, root diameter.
2. Generate the involute curve for one tooth flank using the standard involute
   parametric equations, from the base circle outward to the addendum circle.
3. Mirror the involute curve to form the second flank of the tooth, add the
   tooth-tip arc and root fillet/gap.
4. Repeat and rotate this tooth profile around the center `z` times to form
   the full 2D gear outline as a `THREE.Shape`.
5. Optionally subtract a bore-hole circle from the shape (hole path on the `Shape`).
6. Extrude the 2D shape into 3D using `THREE.ExtrudeGeometry` with the thickness parameter.
7. Rebuild this shape whenever any parameter changes.

### 4.3 UI Controls
- Sliders (or numeric inputs + sliders) for all parameters in the table above
- Live regeneration: dragging a slider updates the 3D gear without a page reload
  or visible flicker
- Reasonable min/max/step values so invalid gear geometry (e.g., too few teeth
  for the module) can't easily be constructed — or, if it is, the app should not crash
- Display of derived values (pitch diameter, outer diameter) as read-only info,
  since this reinforces the math conceptually

### 4.4 Animation
- Continuous slow rotation of the gear around its center axis
  (toggle on/off is a nice-to-have, not required)

---

## 5. Technical Approach

### 5.1 Stack
- **Three.js** (core 3D library) — vanilla JS to start, no React/r3f wrapper yet,
  so the raw API is learned first without a framework layer obscuring it
- **lil-gui** or plain HTML `<input type="range">` elements for sliders —
  lil-gui is recommended since it's the de facto standard for exactly this kind
  of parameter-tweaking UI and is trivial to wire up
- **Vite** as the dev server/bundler (fast, minimal config, standard for Three.js projects)
- No backend. No database. Static site.

### 5.2 Key implementation challenge
The involute curve math is the one genuinely non-trivial part. It should be
implemented as an isolated, well-commented pure function:

```
generateGearShape(module, teeth, pressureAngleDeg, boreDiameter) -> THREE.Shape
```

This isolation matters: it means the gear math can be tested/tweaked independently
of the Three.js scene code, and it's the one function worth really understanding
line-by-line rather than copy-pasting.

### 5.3 File structure (suggested)
```
/src
  main.js          — scene setup, render loop, camera, lights, controls
  gearGeometry.js  — pure math: generateGearShape()
  ui.js            — lil-gui panel setup, parameter state, regenerate-on-change wiring
index.html
```

---

## 6. Visual Quality Bar

Not photoreal — this is a learning project, not a portfolio piece (yet). But it
should clear this bar:
- Tooth profiles should visibly look like real gear teeth (curved involute flanks,
  not triangular or rectangular teeth)
- Lighting should show clear depth/shading on the extruded faces
- No z-fighting, flickering, or visible geometry seams when parameters change
- Smooth 60fps rotation and slider response on a normal laptop

---

## 7. Milestones

1. **Scaffold** — empty Three.js scene renders, camera orbits, a placeholder
   cube confirms the render loop works
2. **Static gear** — `generateGearShape()` produces one correct gear at fixed
   parameters, extruded and rendered
3. **Reactive sliders** — lil-gui panel wired up, changing any parameter
   regenerates the gear live
4. **Polish** — lighting pass, rotation animation, derived-value display,
   input validation/clamping
5. **(Stretch) Bore hole + material/texture pass**

---

## 8. Future Extensions (explicitly not v1, for context/motivation only)

These are natural next projects once this one is solid — not commitments:
- Second gear that meshes correctly with the first (gear ratio math, center distance)
- Full gear train / planetary gearbox with multiple interacting gears
- Swap kinematic rotation for a physics engine (Rapier/Cannon-es) driven by
  applied torque rather than scripted rotation
- Export generated geometry to STL for 3D printing
- Rack-and-pinion or cam-follower mechanisms as a second geometry type
- Post-processing (bloom, outline shader, better PBR materials) for visual polish

---

## 9. Open Questions

- Standard pressure angle presets (14.5° / 20°) vs. free-form slider — probably
  offer both (preset dropdown + fine slider)
- Whether to enforce a minimum tooth count to avoid undercut/degenerate geometry
  at low tooth counts with large pressure angles — likely yes, worth handling
  gracefully rather than allowing broken geometry
