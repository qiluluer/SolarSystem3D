import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";

export const HOME_CAMERA = new THREE.Vector3(0, 180, 211);
export const HOME_TARGET = new THREE.Vector3(0, 0, 0);

export function createSceneSetup(canvas, labelLayer) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const labelRenderer = new CSS2DRenderer({ element: labelLayer });
  labelRenderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060b);

  const camera = new THREE.PerspectiveCamera(
    50,
    window.innerWidth / window.innerHeight,
    0.05,
    60_000
  );
  camera.position.copy(HOME_CAMERA);

  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(HOME_TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 0.6;
  controls.maxDistance = 6000;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.9;

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.48,
    0.8,
    0.42
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const ambient = new THREE.AmbientLight(0xbcc8e0, 0.26);
  scene.add(ambient);

  const sunLight = new THREE.PointLight(0xfff2dd, 2.05, 0, 0);
  scene.add(sunLight);

  const starCenterLight = new THREE.PointLight(0x6f7fa8, 0.25, 0, 0);
  scene.add(starCenterLight);

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    labelRenderer.setSize(w, h);
    composer.setSize(w, h);
  }
  window.addEventListener("resize", resize);

  return { renderer, labelRenderer, scene, camera, controls, composer, bloom, ambient, sunLight };
}

export function createStarBackground(texture) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  const geometry = new THREE.SphereGeometry(48_000, 64, 40);
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sphere = new THREE.Mesh(geometry, material);
  sphere.rotation.y = Math.PI * 0.35;
  sphere.renderOrder = -10;
  return sphere;
}
