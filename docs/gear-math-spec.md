# gearMath.js — Specification

Implementable spec for the pure-math module. Read fully before writing or
modifying `src/gearMath.js` or `tests/gearMath.test.js`.

**Hard constraints:** zero imports (no Three.js). Inputs in degrees/mm, all
internal trig in radians. Returns plain numbers and `{x, y}` point arrays.
JSDoc annotations on every export.

## 1. Exported contracts

```js
/**
 * @param {{module: number, teeth: number, pressureAngleDeg: number}} p
 * @returns {{
 *   pitchDiameter: number,   // d  = m·z
 *   baseDiameter: number,    // db = d·cos(α)
 *   outerDiameter: number,   // da = d + 2·m        (addendum circle)
 *   rootDiameter: number,    // dr = d − 2.5·m      (dedendum circle)
 *   addendum: number,        // ha = 1.0·m
 *   dedendum: number,        // hd = 1.25·m
 *   undercut: boolean,       // z < 2 / sin²(α)
 * }}
 */
export function computeGearDimensions(p)

/**
 * @param {{module: number, teeth: number, pressureAngleDeg: number,
 *          boreDiameter: number}} p
 * @returns {{
 *   outline: {x: number, y: number}[],  // closed CCW gear silhouette
 *   bore: {x: number, y: number}[] | null,  // CW circle, null if boreDiameter <= 0
 * }}
 */
export function generateGearProfile(p)
```

Constants (module-level, named, not magic numbers):
`ADDENDUM_COEF = 1.0`, `DEDENDUM_COEF = 1.25`, `POINTS_PER_FLANK = 20`,
`POINTS_PER_ARC = 6` (tip and root arcs), `BORE_SEGMENTS = 48`.

Standard proportions are fixed: no profile shift (x = 0), tooth thickness at
the pitch circle = π·m/2 (half the circular pitch).

## 2. Involute fundamentals

For base circle radius `rb`, the involute parametrized by roll angle `t` (rad):

```
x(t) = rb · (cos t + t·sin t)
y(t) = rb · (sin t − t·cos t)
```

Key properties (used both to build the curve and to test it):

- Radius at roll angle t:  `r(t) = rb · √(1 + t²)`
- Roll angle to reach radius r:  `t(r) = √((r/rb)² − 1)`
- Polar angle of the involute point relative to its start on the base circle:
  `φ(t) = t − atan(t) = inv(pressure angle at that radius)`
- Involute function: `inv(α) = tan(α) − α` (α in radians)

Sample each flank at `POINTS_PER_FLANK` values of t from `t = 0` (base circle)
to `t_max = t(ra)` where `ra = outerDiameter / 2`. Uniform steps in t are fine.

## 3. Positioning the two flanks of one tooth

Work in polar terms around the gear center. Let the tooth be centered on
angle 0 for construction, then rotate copies into place.

1. Angular tooth pitch: `p_ang = 2π / z`.
2. Angular half-thickness of the tooth **at the pitch circle**: `π / (2z)`
   (i.e. tooth and gap each take half the pitch).
3. The involute starting at polar angle θ₀ on the base circle reaches the
   pitch radius having swept `inv(α)` of polar angle. So for the tooth to be
   centered on angle 0 with correct pitch-circle thickness, the **rising
   flank** starts at:

   ```
   θ₀ = −( π/(2z) + inv(α) )
   ```

   Generate its points as the involute rotated by θ₀ (rotate each (x,y) by θ₀).
4. The **falling flank** is the mirror of the rising flank across the tooth
   centerline (negate the polar angle of every point, i.e. mirror in the
   x-axis before the tooth is rotated into place), traversed in reverse order
   so the outline stays continuous.

## 4. Assembling the full outline (CCW)

For each tooth k = 0 … z−1, at rotation `k · p_ang`:

1. **Root-to-base radial segment** (only when `rootRadius < baseRadius`,
   which is the common case): straight radial line from the root circle up to
   the rising flank's start point on the base circle. If
   `rootRadius ≥ baseRadius` (large z), instead trim the involute to start at
   the root radius (`t_start = t(rootRadius)`).
2. **Rising flank**: involute points, base → addendum.
3. **Tip arc**: `POINTS_PER_ARC` points along the outer (addendum) circle from
   the rising flank's end angle to the falling flank's end angle.
4. **Falling flank**: mirrored involute, addendum → base.
5. **Base-to-root radial segment** (mirror of step 1).
6. **Root arc**: points along the root circle from this tooth's falling-flank
   root point to the next tooth's rising-flank root point.

This is the accepted v1 simplification: a plain root arc with radial
connectors, **not** a trochoidal root fillet (see architecture.md §7). Do not
attempt the trochoid without owner sign-off.

Close the outline (last point joins first). Winding: outline **CCW**, bore
**CW** — this matches THREE.Shape / Shape.holes expectations downstream.

**Bore:** if `boreDiameter > 0`, a `BORE_SEGMENTS`-point circle of that
diameter at the origin, clockwise. The caller (UI layer) is responsible for
clamping bore ≤ 0.7 × rootDiameter; gearMath should still not produce NaN or a
self-intersecting outline if handed a larger value — it just returns the
geometry as asked.

## 5. Edge cases & degeneracy rules

- **Undercut:** `undercut = teeth < 2 / sin²(α)` (17 teeth at 20°, ~32 at
  14.5°). We do NOT model undercutting — the flag exists so the UI can show a
  "profile approximate" note. Geometry must still be valid/closed.
- **Low tooth counts (z = 6) with high α:** must produce finite, closed,
  non-NaN output. Tip arc may become very short — that's acceptable; it must
  not become negative-length (if flank end angles cross, clamp the tip arc to
  a single point).
- **All parameter combinations within UI ranges** (module 1–10, z 6–60,
  α 14–25°, bore 0–0.7×dr) must produce a closed outline with every point's
  radius in `[rootRadius − ε, outerRadius + ε]`.
- No trig blowups: never call `acos`/`asin` on values outside [−1, 1] without
  clamping.

## 6. Required tests (tests/gearMath.test.js, Vitest, node env)

1. **Textbook dimensions** — m=2, z=20, α=20°: pitchDiameter 40,
   outerDiameter 44, rootDiameter 35, baseDiameter = 40·cos(20°) ≈ 37.588.
   Assert to 1e-9.
2. **Involute property** — for every rising-flank point of one tooth:
   `r = rb·√(1+t²)` holds when t is recovered as `t = √((r/rb)² − 1)`, and the
   point's polar angle matches `θ₀ + (t − atan t)` within 1e-9. Radii strictly
   increase along the flank.
3. **Symmetry** — the two flanks of a tooth mirror across the tooth
   centerline: sorted radii match pairwise, polar angles are equal-magnitude
   opposite-sign about the centerline (tolerance 1e-9).
4. **Closure & sanity sweep** — for a grid of params across the full UI
   ranges (include z=6/α=25 and z=60/α=14.5): outline is closed
   (first ≈ last or explicitly closed), no NaN/Infinity anywhere, all radii
   within [rootRadius−ε, outerRadius+ε], point count matches the per-tooth
   formula × z.
5. **Winding** — signed area of outline is positive (CCW); bore signed area
   negative (CW); bore is null when boreDiameter = 0.
6. **Undercut flag** — z=17/α=20 → false boundary check (2/sin²20° ≈ 17.097,
   so 17 is undercut: true; 18 → false). Compute the threshold in the test
   from the formula, don't hard-code 17.

Tolerance: use 1e-9 for exact-math checks, 1e-6 for accumulated/geometric
checks. If a test needs loosening beyond that, the implementation is wrong —
fix the math, not the tolerance.
