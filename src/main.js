import * as THREE from "three";
import {
  createSceneSetup,
  createStarBackground,
} from "./scene/sceneSetup.js";
import { SolarSystem } from "./scene/solarSystem.js";
import { FocusController } from "./scene/focusController.js";
import { createHUD } from "./ui/hud.js";
import { TimeController } from "./core/timeController.js";
import { AU_SCALE } from "./core/scaling.js";
import { SUN, PLANETS, MOONS, BELTS } from "./data/bodies.js";

const TEXTURE_MANIFEST = {
  sun: "2k_sun.jpg",
  mercury: "2k_mercury.jpg",
  venus: "2k_venus_surface.jpg",
  earth: "2k_earth_daymap.jpg",
  clouds: "2k_earth_clouds.jpg",
  earthNight: "2k_earth_nightmap.jpg",
  moon: "2k_moon.jpg",
  mars: "2k_mars.jpg",
  jupiter: "2k_jupiter.jpg",
  saturn: "2k_saturn.jpg",
  ring: "2k_saturn_ring_alpha.png",
  uranus: "2k_uranus.jpg",
  neptune: "2k_neptune.jpg",
  stars: "2k_stars_milky_way.jpg",
  io: "io.jpg",
  europa: "europa.jpg",
  ganymede: "ganymede.jpg",
  callisto: "callisto.jpg",
  titan: "titan.jpg",
  enceladus: "enceladus.jpg",
  triton: "triton.jpg",
  proteus: "proteus.jpg",
  phobos: "phobos.jpg",
  deimos: "deimos.jpg",
  ceres: "ceres.jpg",
  pluto: "pluto.jpg",
  eris: "eris.jpg",
  haumea: "haumea.jpg",
  makemake: "makemake.jpg",
  vesta: "vesta.jpg",
  charon: "charon.jpg",
  titania: "titania.jpg",
  oberon: "oberon.jpg",
};

const canvas = document.getElementById("scene");
const labelLayer = document.getElementById("label-layer");
const loading = document.getElementById("loading");

const setup = createSceneSetup(canvas, labelLayer);
const { renderer, labelRenderer, scene, camera, controls, composer } = setup;

async function loadTextures() {
  const loader = new THREE.TextureLoader();
  const base = import.meta.env.BASE_URL;
  const textures = {};
  let failed = 0;
  await Promise.all(
    Object.entries(TEXTURE_MANIFEST).map(async ([key, file]) => {
      try {
        const texture = await loader.loadAsync(`${base}textures/${file}`);
        texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        textures[key] = texture;
      } catch (error) {
        failed += 1;
        textures[key] = null;
        console.warn(`[textures] 加载失败：${file}`, error);
      }
    })
  );
  return { textures, failed };
}

function buildNavGroups() {
  const toItem = (b) => ({ id: b.id, name: b.name, en: b.en, color: b.color });
  return [
    { title: "恒星", items: [toItem(SUN)] },
    { title: "行星", items: PLANETS.filter((p) => p.type === "planet").map(toItem) },
    { title: "矮行星", items: PLANETS.filter((p) => p.type === "dwarf").map(toItem) },
    { title: "小行星", items: PLANETS.filter((p) => p.type === "asteroid").map(toItem) },
    { title: "彗星", items: PLANETS.filter((p) => p.type === "comet").map(toItem) },
    { title: "卫星", items: MOONS.map(toItem) },
    { title: "环带", items: [BELTS.asteroid, BELTS.kuiper].map(toItem) },
  ];
}

async function boot() {
  const { textures, failed } = await loadTextures();

  if (textures.stars) {
    scene.add(createStarBackground(textures.stars));
  }

  let hud = null;

  const solar = new SolarSystem({
    textures,
    onBodyClick: (id) => selectBody(id),
  });
  scene.add(solar.root);

  const focus = new FocusController({ camera, controls });

  const nowJD = Date.now() / 86_400_000 + 2_440_587.5;
  const time = new TimeController(nowJD);

  hud = createHUD({
    navGroups: buildNavGroups(),
    onSelect: (id) => selectBody(id),
    onExitFocus: () => exitFocus(),
    onResetView: () => resetView(),
    onScaleMode: (mode) => setScaleMode(mode),
    onToggleOrbits: (visible) => solar.setOrbitLinesVisible(visible),
    onToggleLabels: (visible) => solar.setLabelsVisible(visible),
    onSpeedChange: (speed) => time.setSpeed(speed),
    onPause: () => togglePause(),
    onNow: () => {
      time.resetToNow();
      hud.updateClock(time.jd);
      hud.showToast("时间已同步为当前时刻");
    },
  });

  function selectBody(id) {
    const entry = solar.bodies.get(id);
    const entity = solar.getFocusEntity(id);
    if (!entry || !entity) return;
    solar.setFocused(id);
    focus.focus(entity);
    hud.setFocused(id, entry);
  }

  function exitFocus() {
    focus.exit();
    solar.setFocused(null);
    hud.setFocused(null);
  }

  function resetView() {
    focus.resetHome();
    solar.setFocused(null);
    hud.setFocused(null);
  }

  let scaleMode = "visual";
  function setScaleMode(mode) {
    if (mode === scaleMode) return;
    scaleMode = mode;
    solar.setScaleMode(mode);
    hud.setScaleUI(mode);
    hud.showToast(
      mode === "visual"
        ? "比例模式：视觉压缩（便于同屏浏览）"
        : `比例模式：真实距离（1 AU = ${AU_SCALE} 场景单位）`
    );
  }

  function togglePause() {
    time.togglePause();
    hud.setPaused(time.paused);
  }

  // —— 拾取：区分“点击”和“拖拽” ——
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDown = null;
  let hoverAt = 0;

  function pick(clientX, clientY) {
    pointer.set(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(solar.rayTargets, false);
    return hits.length ? hits[0].object.userData.bodyId : null;
  }

  canvas.addEventListener("pointerdown", (event) => {
    pointerDown = { x: event.clientX, y: event.clientY, time: performance.now() };
  });

  canvas.addEventListener("pointerup", (event) => {
    if (!pointerDown) return;
    const dx = event.clientX - pointerDown.x;
    const dy = event.clientY - pointerDown.y;
    const elapsed = performance.now() - pointerDown.time;
    pointerDown = null;
    if (Math.hypot(dx, dy) > 6 || elapsed > 650) return;

    const id = pick(event.clientX, event.clientY);
    if (id) selectBody(id);
    else if (focus.focusedId) exitFocus();
  });

  canvas.addEventListener("pointermove", (event) => {
    const now = performance.now();
    if (now - hoverAt < 70) return;
    hoverAt = now;
    canvas.style.cursor = pick(event.clientX, event.clientY) ? "pointer" : "grab";
  });

  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement) return;
    if (event.code === "Space") {
      event.preventDefault();
      togglePause();
    } else if (event.code === "Escape") {
      if (focus.focusedId) exitFocus();
    }
  });

  // 双击空白处复位（桌面端补充操作）
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });

  hud.updateClock(time.jd);
  hud.setScaleUI(scaleMode);

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);
    time.tick(dt);
    solar.update(time.jd, camera);
    focus.update(dt);
    controls.update();
    composer.render();
    labelRenderer.render(scene, camera);
    hud.updateClock(time.jd);
  }
  animate();

  requestAnimationFrame(() => loading.classList.add("is-hidden"));
  window.setTimeout(() => loading.remove(), 800);

  if (failed > 0) {
    hud.showToast(`${failed} 张贴图加载失败，已使用纯色替代`, 3200);
  }

  window.__solar = {
    solar,
    focus,
    time,
    camera,
    controls,
    select: selectBody,
    setScaleMode,
    exitFocus,
  };
}

boot().catch((error) => {
  console.error(error);
  loading.innerHTML = "<p>加载失败，请刷新重试</p>";
});
