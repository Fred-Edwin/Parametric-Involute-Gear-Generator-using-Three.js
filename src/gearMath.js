// Pure involute gear math. NO imports allowed (see CLAUDE.md).
// Full derivation and contracts: docs/gear-math-spec.md.
// Units: mm. Public inputs in degrees; all internal trig in radians.

export const ADDENDUM_COEF = 1.0;
export const DEDENDUM_COEF = 1.25;
export const POINTS_PER_FLANK = 20;
export const POINTS_PER_ARC = 6;
export const BORE_SEGMENTS = 48;

const DEG2RAD = Math.PI / 180;

/** Involute function inv(α) = tan α − α (α in radians). */
function involute(alpha) {
  return Math.tan(alpha) - alpha;
}

/**
 * @param {{module: number, teeth: number, pressureAngleDeg: number}} p
 * @returns {{
 *   pitchDiameter: number,
 *   baseDiameter: number,
 *   outerDiameter: number,
 *   rootDiameter: number,
 *   addendum: number,
 *   dedendum: number,
 *   undercut: boolean,
 * }}
 */
export function computeGearDimensions({ module: m, teeth: z, pressureAngleDeg }) {
  const alpha = pressureAngleDeg * DEG2RAD;
  const pitchDiameter = m * z;
  const addendum = ADDENDUM_COEF * m;
  const dedendum = DEDENDUM_COEF * m;
  return {
    pitchDiameter,
    baseDiameter: pitchDiameter * Math.cos(alpha),
    outerDiameter: pitchDiameter + 2 * addendum,
    rootDiameter: pitchDiameter - 2 * dedendum,
    addendum,
    dedendum,
    undercut: z < 2 / Math.sin(alpha) ** 2,
  };
}

/**
 * Full 2D gear silhouette. Outline is CCW; bore (if any) is a CW circle —
 * matching THREE.Shape / Shape.holes winding downstream.
 *
 * @param {{module: number, teeth: number, pressureAngleDeg: number,
 *          boreDiameter: number}} p
 * @returns {{outline: {x: number, y: number}[],
 *            bore: {x: number, y: number}[] | null}}
 */
export function generateGearProfile({
  module: m,
  teeth: z,
  pressureAngleDeg,
  boreDiameter,
}) {
  const alpha = pressureAngleDeg * DEG2RAD;
  const dims = computeGearDimensions({ module: m, teeth: z, pressureAngleDeg });
  const rb = dims.baseDiameter / 2;
  const ra = dims.outerDiameter / 2;
  const rr = dims.rootDiameter / 2;

  // Roll angle t at which the involute reaches radius r (clamped for r < rb).
  const rollAt = (r) => Math.sqrt(Math.max((r / rb) ** 2 - 1, 0));
  const tEnd = rollAt(ra);
  // If the root circle is above the base circle, the flank starts at the
  // root radius; otherwise it starts on the base circle (t = 0) and a radial
  // segment connects it down to the root circle.
  const hasRadialSegment = rr < rb;
  const tStart = hasRadialSegment ? 0 : rollAt(rr);

  // Rising flank of a tooth centered on polar angle 0 (spec §3):
  // the involute's base-circle start sits at θ0 so the tooth has standard
  // thickness πm/2 at the pitch circle.
  const theta0 = -(Math.PI / (2 * z) + involute(alpha));
  const cos0 = Math.cos(theta0);
  const sin0 = Math.sin(theta0);
  const rising = [];
  for (let i = 0; i < POINTS_PER_FLANK; i++) {
    const t = tStart + ((tEnd - tStart) * i) / (POINTS_PER_FLANK - 1);
    const ix = rb * (Math.cos(t) + t * Math.sin(t));
    const iy = rb * (Math.sin(t) - t * Math.cos(t));
    rising.push({ x: ix * cos0 - iy * sin0, y: ix * sin0 + iy * cos0 });
  }
  // Falling flank: mirror across the tooth centerline (x-axis), reversed so
  // traversal continues tip → base.
  const falling = rising.map((p) => ({ x: p.x, y: -p.y })).reverse();

  const tip = rising[POINTS_PER_FLANK - 1];
  // Tip arc spans the addendum circle between the two flank tips. Clamp to a
  // point if extreme parameters make the flanks cross the centerline.
  const tipStartAngle = Math.min(Math.atan2(tip.y, tip.x), 0);
  const tipEndAngle = -tipStartAngle;
  const base = rising[0];
  const baseAngle = Math.atan2(base.y, base.x); // negative
  const pitchAngle = (2 * Math.PI) / z;
  // Root arc between this tooth's falling side and the next tooth's rising
  // side (endpoints themselves are added as root/flank points).
  const rootArcFrom = -baseAngle;
  const rootArcTo = pitchAngle + baseAngle;

  const polar = (r, a) => ({ x: r * Math.cos(a), y: r * Math.sin(a) });
  const rotated = (p, a) => ({
    x: p.x * Math.cos(a) - p.y * Math.sin(a),
    y: p.x * Math.sin(a) + p.y * Math.cos(a),
  });

  const outline = [];
  for (let k = 0; k < z; k++) {
    const rot = k * pitchAngle;
    if (hasRadialSegment) outline.push(polar(rr, baseAngle + rot));
    for (const p of rising) outline.push(rotated(p, rot));
    for (let i = 1; i <= POINTS_PER_ARC; i++) {
      const a = tipStartAngle + ((tipEndAngle - tipStartAngle) * i) / (POINTS_PER_ARC + 1);
      outline.push(polar(ra, a + rot));
    }
    for (const p of falling) outline.push(rotated(p, rot));
    if (hasRadialSegment) outline.push(polar(rr, -baseAngle + rot));
    for (let i = 1; i <= POINTS_PER_ARC; i++) {
      const a = rootArcFrom + ((rootArcTo - rootArcFrom) * i) / (POINTS_PER_ARC + 1);
      outline.push(polar(rr, a + rot));
    }
  }

  let bore = null;
  if (boreDiameter > 0) {
    bore = [];
    const rBore = boreDiameter / 2;
    for (let i = 0; i < BORE_SEGMENTS; i++) {
      bore.push(polar(rBore, (-i * 2 * Math.PI) / BORE_SEGMENTS)); // CW
    }
  }

  return { outline, bore };
}
