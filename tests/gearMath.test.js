import { describe, it, expect } from 'vitest';
import {
  computeGearDimensions,
  generateGearProfile,
  POINTS_PER_FLANK,
  POINTS_PER_ARC,
} from '../src/gearMath.js';

const DEG2RAD = Math.PI / 180;
const inv = (a) => Math.tan(a) - a;

/** Shoelace signed area; positive = CCW. */
function signedArea(points) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

const radius = (p) => Math.hypot(p.x, p.y);

// Reference gear used by the exact-math tests (root circle < base circle,
// so the outline follows spec §4 order: root pt, rising flank, tip arc,
// falling flank, root pt, root arc — per tooth).
const REF = { module: 2, teeth: 20, pressureAngleDeg: 20, boreDiameter: 0 };

describe('computeGearDimensions', () => {
  it('matches textbook values for m=2, z=20, α=20°', () => {
    const d = computeGearDimensions(REF);
    expect(d.pitchDiameter).toBeCloseTo(40, 9);
    expect(d.outerDiameter).toBeCloseTo(44, 9);
    expect(d.rootDiameter).toBeCloseTo(35, 9);
    expect(d.baseDiameter).toBeCloseTo(40 * Math.cos(20 * DEG2RAD), 9);
    expect(d.addendum).toBeCloseTo(2, 9);
    expect(d.dedendum).toBeCloseTo(2.5, 9);
    expect(d.undercut).toBe(false);
  });

  it('flags undercut from the 2/sin²α threshold, computed not hard-coded', () => {
    const threshold = 2 / Math.sin(20 * DEG2RAD) ** 2; // ≈ 17.097
    const below = Math.floor(threshold); // 17 → undercut
    const above = Math.ceil(threshold); // 18 → not
    expect(
      computeGearDimensions({ module: 2, teeth: below, pressureAngleDeg: 20 })
        .undercut,
    ).toBe(true);
    expect(
      computeGearDimensions({ module: 2, teeth: above, pressureAngleDeg: 20 })
        .undercut,
    ).toBe(false);
  });
});

describe('generateGearProfile — involute correctness (reference gear)', () => {
  const dims = computeGearDimensions(REF);
  const rb = dims.baseDiameter / 2;
  const { outline } = generateGearProfile(REF);
  // Tooth 0 slices per spec §4 order (radial-segment case):
  const rising = outline.slice(1, 1 + POINTS_PER_FLANK);
  const falling = outline.slice(
    1 + POINTS_PER_FLANK + POINTS_PER_ARC,
    1 + 2 * POINTS_PER_FLANK + POINTS_PER_ARC,
  );

  it('rising-flank points satisfy the involute property', () => {
    const alpha = REF.pressureAngleDeg * DEG2RAD;
    const theta0 = -(Math.PI / (2 * REF.teeth) + inv(alpha));
    for (const p of rising) {
      const r = radius(p);
      // clamp: at the base point r ≈ rb and float error can go −1e-16
      const t = Math.sqrt(Math.max((r / rb) ** 2 - 1, 0));
      // r(t) round-trips
      expect(rb * Math.sqrt(1 + t * t)).toBeCloseTo(r, 9);
      // polar angle matches θ0 + (t − atan t)
      const theta = Math.atan2(p.y, p.x);
      expect(theta).toBeCloseTo(theta0 + (t - Math.atan(t)), 9);
    }
  });

  it('rising-flank radii strictly increase from base to addendum circle', () => {
    for (let i = 1; i < rising.length; i++) {
      expect(radius(rising[i])).toBeGreaterThan(radius(rising[i - 1]));
    }
    expect(radius(rising[0])).toBeCloseTo(rb, 9);
    expect(radius(rising[rising.length - 1])).toBeCloseTo(
      dims.outerDiameter / 2,
      9,
    );
  });

  it('falling flank mirrors the rising flank across the tooth centerline', () => {
    expect(falling.length).toBe(rising.length);
    for (let i = 0; i < rising.length; i++) {
      const mirrored = rising[POINTS_PER_FLANK - 1 - i];
      expect(falling[i].x).toBeCloseTo(mirrored.x, 9);
      expect(falling[i].y).toBeCloseTo(-mirrored.y, 9);
    }
  });
});

describe('generateGearProfile — closure & sanity sweep', () => {
  const modules = [1, 3, 10];
  const teethCounts = [6, 20, 60];
  const angles = [14, 20, 25];

  for (const module of modules) {
    for (const teeth of teethCounts) {
      for (const pressureAngleDeg of angles) {
        const dims = computeGearDimensions({ module, teeth, pressureAngleDeg });
        for (const boreDiameter of [0, 0.7 * dims.rootDiameter]) {
          const label = `m=${module} z=${teeth} α=${pressureAngleDeg}° bore=${boreDiameter.toFixed(1)}`;
          it(label, () => {
            const { outline, bore } = generateGearProfile({
              module,
              teeth,
              pressureAngleDeg,
              boreDiameter,
            });
            const rr = dims.rootDiameter / 2;
            const ra = dims.outerDiameter / 2;
            const eps = 1e-6;

            // finite, in-range radii
            for (const p of outline) {
              expect(Number.isFinite(p.x)).toBe(true);
              expect(Number.isFinite(p.y)).toBe(true);
              const r = radius(p);
              expect(r).toBeGreaterThanOrEqual(rr - eps);
              expect(r).toBeLessThanOrEqual(ra + eps);
            }

            // per-tooth point count is uniform
            expect(outline.length % teeth).toBe(0);

            // closed: wrap-around gap is smaller than one tooth's pitch arc
            const first = outline[0];
            const last = outline[outline.length - 1];
            const gap = Math.hypot(first.x - last.x, first.y - last.y);
            expect(gap).toBeLessThan(rr * ((2 * Math.PI) / teeth));

            // winding: outline CCW, bore CW or null
            expect(signedArea(outline)).toBeGreaterThan(0);
            if (boreDiameter > 0) {
              expect(bore).not.toBeNull();
              expect(signedArea(bore)).toBeLessThan(0);
              for (const p of bore) {
                expect(radius(p)).toBeCloseTo(boreDiameter / 2, 9);
              }
            } else {
              expect(bore).toBeNull();
            }
          });
        }
      }
    }
  }
});
