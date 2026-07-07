import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// World units are millimeters (see docs/architecture.md §4).

export function createScene() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x16181d);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    40,
    window.innerWidth / window.innerHeight,
    0.1,
    2000,
  );
  camera.position.set(60, 45, 130);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
  keyLight.position.set(80, 120, 100);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -150;
  keyLight.shadow.camera.right = 150;
  keyLight.shadow.camera.top = 150;
  keyLight.shadow.camera.bottom = -150;
  keyLight.shadow.camera.near = 10;
  keyLight.shadow.camera.far = 500;
  scene.add(keyLight);

  // The gear faces the camera (XY plane), so a floor would only catch its
  // shadow edge-on. A backdrop behind it grounds it product-shot style.
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(6000, 4000),
    new THREE.MeshStandardMaterial({
      color: 0x1d2127,
      roughness: 1,
      metalness: 0,
    }),
  );
  backdrop.position.z = -40;
  backdrop.receiveShadow = true;
  scene.add(backdrop);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();

  function start(onFrame) {
    renderer.setAnimationLoop(() => {
      const dt = clock.getDelta();
      if (onFrame) onFrame(dt);
      controls.update();
      renderer.render(scene, camera);
    });
  }

  return { scene, camera, renderer, controls, start };
}
