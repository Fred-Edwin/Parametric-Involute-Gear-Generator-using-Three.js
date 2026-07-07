import * as THREE from 'three';
import { createScene } from './scene.js';
import { createGearGeometry } from './gearGeometry.js';
import { createUI } from './ui.js';

const params = {
  module: 3,
  teeth: 20,
  pressureAngleDeg: 20,
  thickness: 8,
  boreDiameter: 5,
};

const { scene, start } = createScene();

const gear = new THREE.Mesh(
  createGearGeometry(params),
  new THREE.MeshPhysicalMaterial({
    color: 0xc8ccd4,
    metalness: 0.9,
    roughness: 0.32,
    envMapIntensity: 1.15,
  }),
);
gear.castShadow = true;
scene.add(gear);

// GPU buffers are not garbage-collected — dispose the old geometry on every
// swap (docs/architecture.md §3). Mesh and material are never recreated.
function regenerate() {
  const next = createGearGeometry(params);
  gear.geometry.dispose();
  gear.geometry = next;
}

const animation = { rotate: true, speed: 0.5 }; // rad/s

createUI(params, regenerate, animation);

start((dt) => {
  if (animation.rotate) gear.rotation.z += animation.speed * dt;
});
