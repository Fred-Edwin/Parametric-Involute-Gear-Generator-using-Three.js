import * as THREE from 'three';
import { generateGearProfile } from './gearMath.js';

/**
 * Gear profile → extruded, origin-centered geometry. Thin adapter only —
 * all math lives in gearMath.js.
 *
 * @param {{module: number, teeth: number, pressureAngleDeg: number,
 *          thickness: number, boreDiameter: number}} params
 * @returns {THREE.ExtrudeGeometry}
 */
export function createGearGeometry(params) {
  const { outline, bore } = generateGearProfile(params);

  const shape = new THREE.Shape(
    outline.map((p) => new THREE.Vector2(p.x, p.y)),
  );
  if (bore) {
    const hole = new THREE.Path(bore.map((p) => new THREE.Vector2(p.x, p.y)));
    hole.closePath();
    shape.holes.push(hole);
  }

  // Small chamfer scaled to tooth size; bevelOffset −bevel insets the
  // contour first so the silhouette stays exact (no outward growth into
  // the root gaps, which is what self-intersects).
  const bevel = 0.06 * params.module;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: params.thickness,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
  });
  geometry.translate(0, 0, -params.thickness / 2);
  return geometry;
}
