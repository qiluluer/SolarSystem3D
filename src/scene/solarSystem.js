/**
 * 太阳系场景组装：太阳、行星、矮行星、卫星、环带、轨道线与标签。
 *
 * 层级结构（保证“自转轴固定、公转位置每帧更新、卫星随母星平移”）：
 *   root
 *   └─ pivot（每帧设置公转位置，永不旋转）
 *      ├─ tiltGroup（自转轴倾角，rotation.z = 转轴倾角）
 *      │  └─ visualGroup（整体缩放，用于切换视觉/真实比例）
 *      │     ├─ spinMesh（rotation.y = 真实自转角）
 *      │     ├─ clouds / rings
 *      ├─ proxy（不可见拾取球）
 *      ├─ moonHost → holder（轨道面倾角）→ orbiter（卫星公转角）→ moonMesh
 *      └─ labelAnchor
 */
import * as THREE from "three";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { SUN, PLANETS, MOONS, BELTS } from "../data/bodies.js";
import {
  J2000,
  planetaryState,
  sampleOrbit,
  spinAngle,
  deg2rad,
} from "../core/astronomy.js";
import {
  orbitUnits,
  bodyRadius,
  satelliteOrbitUnits,
  SIZE_FACTOR,
} from "../core/scaling.js";
import { createBelt } from "./belts.js";

const ORBIT_SAMPLES = 640;
const MOON_LABEL_RANGE = 45;

function makeLabel(text, color, variant) {
  const el = document.createElement("div");
  el.className = "label3d" + (variant ? ` label3d--${variant}` : "");
  const dot = document.createElement("span");
  dot.className = "label3d__dot";
  dot.style.background = color;
  dot.style.color = color;
  const span = document.createElement("span");
  span.textContent = text;
  el.append(dot, span);
  return el;
}

function glowTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,246,224,1)");
  grad.addColorStop(0.18, "rgba(255,214,140,0.55)");
  grad.addColorStop(0.45, "rgba(255,170,80,0.16)");
  grad.addColorStop(1, "rgba(255,150,60,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function cometGlowTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(240,252,255,1)");
  grad.addColorStop(0.25, "rgba(190,230,255,0.5)");
  grad.addColorStop(0.6, "rgba(140,200,255,0.12)");
  grad.addColorStop(1, "rgba(120,180,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/** 彗发光晕：中心亮核 + 十字星芒，叠加后更有“星”的感觉 */
function cometStarTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const c = size / 2;
  const core = ctx.createRadialGradient(c, c, 0, c, c, c);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(0.08, "rgba(235,250,255,0.95)");
  core.addColorStop(0.24, "rgba(170,220,255,0.42)");
  core.addColorStop(0.55, "rgba(110,175,255,0.1)");
  core.addColorStop(1, "rgba(80,140,255,0)");
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  const ray = (horizontal) => {
    const grad = horizontal
      ? ctx.createLinearGradient(0, 0, size, 0)
      : ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, "rgba(180,220,255,0)");
    grad.addColorStop(0.34, "rgba(210,238,255,0.16)");
    grad.addColorStop(0.5, "rgba(245,252,255,0.6)");
    grad.addColorStop(0.66, "rgba(210,238,255,0.16)");
    grad.addColorStop(1, "rgba(180,220,255,0)");
    ctx.fillStyle = grad;
    if (horizontal) ctx.fillRect(0, c - 1, size, 2);
    else ctx.fillRect(c - 1, 0, 2, size);
  };
  ray(true);
  ray(false);
  return new THREE.CanvasTexture(canvas);
}

/** 彗尾粒子用的小亮点 */
function cometSparkTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(220,240,255,0.65)");
  grad.addColorStop(1, "rgba(160,200,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

// 彗核没有公开的全球影像图，用程序化深色岩屑纹理代替
function nucleusTexture() {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#4a453e";
  ctx.fillRect(0, 0, w, h);
  // 大块尘土/冰霜斑
  for (let i = 0; i < 120; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 10 + Math.random() * 34;
    const v = 78 + Math.random() * 46;
    ctx.fillStyle = `rgba(${v},${v - 5},${v - 12},${0.06 + Math.random() * 0.1})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 520; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 1.5 + Math.random() * 12;
    const v = 48 + Math.random() * 58;
    ctx.fillStyle = `rgba(${v},${v - 3},${v - 7},${0.22 + Math.random() * 0.36})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 冰蓝色霜点
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 1 + Math.random() * 4;
    ctx.fillStyle = `rgba(${120 + Math.random() * 40},${160 + Math.random() * 40},${190 + Math.random() * 40},${0.12 + Math.random() * 0.2})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 2 + Math.random() * 8;
    ctx.strokeStyle = "rgba(24,22,20,0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(20,18,16,0.22)";
    ctx.beginPath();
    ctx.arc(x + r * 0.15, y + r * 0.15, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  // 长条沟壑
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const len = 20 + Math.random() * 70;
    const angle = Math.random() * Math.PI;
    ctx.strokeStyle = `rgba(26,24,21,${0.18 + Math.random() * 0.2})`;
    ctx.lineWidth = 2 + Math.random() * 5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len * 0.4);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const TAIL_AXIS = new THREE.Vector3(0, -1, 0);

/**
 * 不规则天体几何：按真实三轴比例拉伸球体，再叠加确定性的多频起伏，
 * 让火卫一、灶神星、妊神星等呈现非球形轮廓。纹理仍按经纬度映射。
 */
function bodyGeometry(data, segments = 48, rings = 36) {
  const radius = data.displayRadius;
  const geometry = new THREE.SphereGeometry(radius, segments, rings);
  const shape = data.shape;
  if (!shape) return geometry;

  const [sx, sy, sz] = shape.scale || [1, 1, 1];
  const amp = shape.lumps ?? 0;
  const seed = shape.seed ?? 0;
  const waist = shape.waist ?? 0;
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    const x = v.x / radius;
    const y = v.y / radius;
    const z = v.z / radius;
    const ripple =
      Math.sin(2.6 * x + seed) *
        Math.sin(2.2 * y + seed * 1.3) *
        Math.sin(2.4 * z + seed * 0.7) +
      0.45 *
        Math.sin(5.1 * x + seed * 1.7) *
        Math.sin(4.6 * y + 1.2) *
        Math.sin(5.3 * z + seed * 2.1) +
      0.25 * Math.sin(8.2 * (x + y + z) + seed * 3.1);
    let n = 1 + amp * ripple;
    if (waist) n *= 1 - waist * Math.exp(-(x * x) / 0.14);
    pos.setXYZ(i, x * radius * n * sx, y * radius * n * sy, z * radius * n * sz);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * 彗尾：单位长度的开口圆锥，顶点色沿长度渐隐，可压扁、弯曲。
 * 实际长度/宽度由外层 group 每帧缩放，方便随日心距变化。
 */
function makeCometTail({ near, far, opacity, flatten = 1, bend = 0.1, segments = 28 }) {
  const geometry = new THREE.ConeGeometry(1, 1, segments, 20, true);
  geometry.translate(0, -0.5, 0);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const nearColor = new THREE.Color(near);
  const farColor = new THREE.Color(far);
  const color = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.min(1, Math.max(0, -y));
    // 轻微 S 形摆动 + 单侧弯曲，让尾迹不那么“锥子”
    pos.setXYZ(
      i,
      x * flatten + bend * t * t + Math.sin(t * 5.2) * 0.12 * t,
      y,
      z
    );
    const fade = Math.pow(1 - t, 1.35);
    color
      .copy(nearColor)
      .lerp(farColor, Math.pow(t, 0.8))
      .multiplyScalar(fade);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tail = new THREE.Mesh(geometry, material);
  tail.frustumCulled = false;
  return tail;
}

/** 彗尾中的星尘粒子：单位范围内分布，随所在 group 一起被拉伸与旋转 */
function makeCometSparks(count, { size, near, far, spread = 0.6, bend = 0.1, flatten = 1 }) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const nearColor = new THREE.Color(near);
  const farColor = new THREE.Color(far);
  const color = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = Math.pow(Math.random(), 0.72);
    const angle = Math.random() * Math.PI * 2;
    const radial = Math.sqrt(Math.random()) * spread * (0.2 + 0.95 * t);
    positions[i * 3] = Math.cos(angle) * radial * flatten + bend * t * t;
    positions[i * 3 + 1] = -t;
    positions[i * 3 + 2] = Math.sin(angle) * radial;
    const fade = Math.pow(1 - t, 1.15) * (0.45 + Math.random() * 0.55);
    color.copy(nearColor).lerp(farColor, t).multiplyScalar(fade);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size,
    map: cometSparkTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/** 包裹彗核的辉光壳：与彗核同源几何，菲涅尔权重让光贴住轮廓起伏 */
function makeCometShell(geometry, { color, scale, power, strength, base = 0 }) {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uPower: { value: power },
      uStrength: { value: strength },
      uBase: { value: base },
    },
    vertexShader: `
      varying vec3 vViewNormal;
      varying vec3 vViewPos;
      void main() {
        vViewNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uPower;
      uniform float uStrength;
      uniform float uBase;
      varying vec3 vViewNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(-vViewPos);
        float fresnel = pow(1.0 - abs(dot(normalize(vViewNormal), viewDir)), uPower);
        gl_FragColor = vec4(uColor, uBase + fresnel * uStrength);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shell = new THREE.Mesh(geometry, material);
  shell.scale.setScalar(scale);
  shell.frustumCulled = false;
  return shell;
}

/** 彗星整体视觉：包裹光壳 + 双层辉光 + 离子尾 + 尘埃尾 + 星尘 */
function makeCometVisual(data, nucleusGeometry) {
  const r = data.displayRadius;
  const group = new THREE.Group();

  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cometGlowTexture(),
      color: 0x74b7ff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.28,
    })
  );
  aura.scale.setScalar(r * 18);
  group.add(aura);

  const star = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cometStarTexture(),
      color: 0xe2f4ff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.52,
    })
  );
  star.scale.setScalar(r * 5.5);
  group.add(star);

  const core = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: cometGlowTexture(),
      color: 0xffffff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.9,
    })
  );
  core.scale.setScalar(r * 3.6);
  group.add(core);

  // 贴着花生状轮廓的包裹光：内层薄晕 + 外层柔光边缘
  const shellInner = makeCometShell(nucleusGeometry, {
    color: 0xcfeeff,
    scale: 1.035,
    power: 2.2,
    strength: 0.46,
    base: 0.035,
  });
  const shellOuter = makeCometShell(nucleusGeometry, {
    color: 0x5fb4ff,
    scale: 1.3,
    power: 2.6,
    strength: 0.34,
  });
  group.add(shellInner, shellOuter);

  const tails = new THREE.Group();
  group.add(tails);

  const ion = new THREE.Group();
  const ionCone = makeCometTail({
    near: "#eaf8ff",
    far: "#2a63ff",
    opacity: 0.62,
    flatten: 0.85,
    bend: 0.06,
  });
  const ionSparks = makeCometSparks(340, {
    size: 0.016,
    near: "#ffffff",
    far: "#3f7dff",
    spread: 0.55,
    bend: 0.06,
    flatten: 0.85,
  });
  ion.add(ionCone, ionSparks);
  tails.add(ion);

  const dust = new THREE.Group();
  dust.rotation.z = 0.5;
  const dustCone = makeCometTail({
    near: "#fff2d0",
    far: "#ffa04a",
    opacity: 0.46,
    flatten: 1.5,
    bend: 0.8,
  });
  const dustSparks = makeCometSparks(260, {
    size: 0.024,
    near: "#ffedc2",
    far: "#ff8438",
    spread: 0.78,
    bend: 0.7,
    flatten: 1.5,
  });
  dust.add(dustCone, dustSparks);
  tails.add(dust);

  return {
    group,
    tails,
    aura,
    star,
    core,
    shellInner,
    shellOuter,
    ion,
    dust,
    ionCone,
    ionSparks,
    dustCone,
    dustSparks,
  };
}

export class SolarSystem {
  constructor({ textures, onBodyClick = null }) {
    this.textures = textures;
    this.onBodyClick = onBodyClick;
    this.mode = "visual";
    this.root = new THREE.Group();
    this.bodies = new Map();
    this.planetEntries = [];
    this.moonEntries = [];
    this.beltEntries = [];
    this.rayTargets = [];

    this.orbitsGroup = new THREE.Group();
    this.orbitsGroup.name = "planet-orbits";
    this.root.add(this.orbitsGroup);

    this.labelsVisible = true;
    this.orbitsVisible = true;
    this._lastJD = null;
    this._tmpVec = new THREE.Vector3();

    this._build();
  }

  texColor(key) {
    const texture = this.textures[key];
    if (texture) texture.colorSpace = THREE.SRGBColorSpace;
    return texture || null;
  }

  _makeStandardMaterial(data, texture) {
    const material = new THREE.MeshStandardMaterial({
      roughness: 0.94,
      metalness: 0,
    });
    if (texture) material.map = texture;
    if (data.tint) material.color.set(data.tint);
    if (!texture && !data.tint) material.color.set(data.color || "#aaaaaa");
    if (data.id === "earth") this._addNightLights(material);
    return material;
  }

  /** 彗核材质：深色岩屑 + 世界空间菲涅耳轮廓光，突出不规则剪影 */
  _makeCometMaterial(data) {
    const material = this._makeStandardMaterial(data, nucleusTexture());
    material.onBeforeCompile = (shader) => {
      shader.uniforms.rimColor = { value: new THREE.Color(0x4f9fe0) };
      shader.uniforms.rimStrength = { value: 0.85 };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vRimWorldPos;
          varying vec3 vRimWorldNormal;`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vRimWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vRimWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform vec3 rimColor;
          uniform float rimStrength;
          varying vec3 vRimWorldPos;
          varying vec3 vRimWorldNormal;`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          vec3 rimViewDir = normalize(cameraPosition - vRimWorldPos);
          float rim = pow(1.0 - clamp(dot(normalize(vRimWorldNormal), rimViewDir), 0.0, 1.0), 2.4);
          totalEmissiveRadiance += rimColor * rim * rimStrength;`
        );
    };
    material.needsUpdate = true;
    return material;
  }

  /** 地球夜面城市灯光：按世界法线与太阳方向（场景原点）计算夜面遮罩 */
  _addNightLights(material) {
    const nightMap = this.texColor("earthNight");
    if (!nightMap || !material.map) return;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.nightMap = { value: nightMap };
      shader.uniforms.nightStrength = { value: 1.6 };
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vNightWorldPos;
          varying vec3 vNightWorldNormal;`
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vNightWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vNightWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform sampler2D nightMap;
          uniform float nightStrength;
          varying vec3 vNightWorldPos;
          varying vec3 vNightWorldNormal;`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          float sunFacing = dot(normalize(vNightWorldNormal), normalize(-vNightWorldPos));
          float nightMask = smoothstep(0.1, -0.25, sunFacing);
          vec3 cityLights = texture2D(nightMap, vMapUv).rgb;
          totalEmissiveRadiance += cityLights * nightMask * nightStrength;`
        );
    };
    material.needsUpdate = true;
  }

  _registerLabel(entry, parent, position, variant) {
    const el = makeLabel(entry.name, entry.data.color || "#cfd8e6", variant);
    const obj = new CSS2DObject(el);
    obj.position.copy(position);
    obj.center.set(0.5, 1);
    parent.add(obj);
    el.addEventListener("pointerdown", (event) => event.stopPropagation());
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      this.onBodyClick?.(entry.id);
    });
    entry.labelObj = obj;
    entry.labelEl = el;
    return obj;
  }

  _build() {
    this._buildSun();
    for (const data of PLANETS) this._buildPlanet(data);
    this._buildMoons();
    this._buildBelts();
  }

  _buildSun() {
    const group = new THREE.Group();
    group.name = "sun";

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(SUN.displayRadius, 64, 48),
      new THREE.MeshBasicMaterial({ map: this.texColor("sun") })
    );
    group.add(mesh);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: 0xffd9a0,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    glow.scale.setScalar(SUN.displayRadius * 4.6);
    glow.material.opacity = 0.42;
    group.add(glow);

    const proxy = new THREE.Mesh(
      new THREE.SphereGeometry(SUN.displayRadius * 1.4, 16, 12),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    );
    proxy.userData.bodyId = SUN.id;
    group.add(proxy);
    this.rayTargets.push(proxy);

    this.root.add(group);

    const entry = {
      id: SUN.id,
      kind: "star",
      name: SUN.name,
      data: SUN,
      anchor: group,
      mesh,
      visual: mesh,
    };
    this._registerLabel(entry, group, new THREE.Vector3(0, SUN.displayRadius + 1.1, 0));
    this.bodies.set(SUN.id, entry);
    this.sunEntry = entry;
  }

  _buildPlanet(data) {
    const pivot = new THREE.Group();
    pivot.name = data.id;

    const tiltGroup = new THREE.Group();
    tiltGroup.rotation.z = deg2rad(data.obliquityDeg);
    pivot.add(tiltGroup);

    const visualGroup = new THREE.Group();
    tiltGroup.add(visualGroup);

    const isComet = data.type === "comet";
    const geometry = bodyGeometry(data, 48, 36);
    const mesh = new THREE.Mesh(
      geometry,
      isComet
        ? this._makeCometMaterial(data)
        : this._makeStandardMaterial(data, this.texColor(data.texture))
    );
    visualGroup.add(mesh);

    let comet = null;
    if (isComet) {
      comet = makeCometVisual(data, geometry);
      visualGroup.add(comet.group);
    }

    if (data.hasClouds) {
      const clouds = new THREE.Mesh(
        new THREE.SphereGeometry(data.displayRadius * 1.021, 48, 36),
        new THREE.MeshLambertMaterial({
          color: 0xffffff,
          alphaMap: this.textures.clouds || null,
          transparent: true,
          depthWrite: false,
        })
      );
      clouds.rotation.y = 2.1;
      visualGroup.add(clouds);
      this.cloudMesh = clouds;
    }

    if (data.hasRings) {
      const inner = data.displayRadius * 1.26;
      const outer = data.displayRadius * 2.32;
      const ringGeo = new THREE.RingGeometry(inner, outer, 160, 1);
      const pos = ringGeo.attributes.position;
      const uv = ringGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const r = Math.hypot(pos.getX(i), pos.getY(i));
        uv.setXY(i, (r - inner) / (outer - inner), 0.5);
      }
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        map: this.texColor("ring"),
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        opacity: 0.95,
      });
      const rings = new THREE.Mesh(ringGeo, ringMat);
      visualGroup.add(rings);
    }

    const proxy = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(data.displayRadius * 1.9, 0.95), 16, 12),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    );
    proxy.userData.bodyId = data.id;
    pivot.add(proxy);
    this.rayTargets.push(proxy);

    const moonHost = new THREE.Group();
    pivot.add(moonHost);

    this.root.add(pivot);

    const entry = {
      id: data.id,
      kind: data.type,
      name: data.name,
      data,
      anchor: pivot,
      mesh,
      visual: visualGroup,
      moonHost,
      orbitMat: null,
      comet,
    };

    this._registerLabel(entry, pivot, new THREE.Vector3(0, data.displayRadius + 0.42, 0));
    this.bodies.set(data.id, entry);
    this.planetEntries.push(entry);

    this._buildOrbitLine(entry);
  }

  _buildOrbitLine(entry) {
    const positions = new Float32Array(ORBIT_SAMPLES * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.LineBasicMaterial({
      color: new THREE.Color(entry.data.color || "#8fa4c0"),
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const line = new THREE.LineLoop(geometry, material);
    line.frustumCulled = false;
    this.orbitsGroup.add(line);
    entry.orbitLine = line;
    entry.orbitMat = material;
    entry.orbitSamples = ORBIT_SAMPLES;
    this._updateOrbitLine(entry);
  }

  _updateOrbitLine(entry) {
    const points = sampleOrbit(entry.data.elements, J2000, entry.orbitSamples);
    const attr = entry.orbitLine.geometry.attributes.position;
    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const r = Math.hypot(p.x, p.y, p.z);
      const s = r > 1e-9 ? orbitUnits(r, this.mode) / r : 0;
      attr.setXYZ(i, p.x * s, p.z * s, -p.y * s);
    }
    attr.needsUpdate = true;
    entry.orbitLine.geometry.computeBoundingSphere();
  }

  _buildMoons() {
    for (const data of MOONS) {
      const parent = this.bodies.get(data.parent);
      if (!parent) continue;

      const orbitRadius = satelliteOrbitUnits(
        data.orbitKm,
        parent.data.radiusKm,
        parent.data.displayRadius
      );

      const holder = new THREE.Group();
      if (data.inclinationDeg) {
        holder.rotation.x = deg2rad(data.inclinationDeg);
      }
      parent.moonHost.add(holder);

      const orbiter = new THREE.Group();
      holder.add(orbiter);

      const mesh = new THREE.Mesh(
        bodyGeometry(data, data.shape ? 48 : 32, data.shape ? 36 : 24),
        this._makeStandardMaterial(data, this.texColor(data.texture))
      );
      mesh.position.x = orbitRadius;
      orbiter.add(mesh);

      const proxy = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(data.displayRadius * 2.4, 0.2), 12, 10),
        new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
      );
      proxy.position.x = orbitRadius;
      proxy.userData.bodyId = data.id;
      orbiter.add(proxy);
      this.rayTargets.push(proxy);

      // 卫星轨道圆环（仅在靠近母星时显示）
      const seg = 96;
      const ringPositions = new Float32Array(seg * 3);
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        ringPositions[i * 3] = Math.cos(a) * orbitRadius;
        ringPositions[i * 3 + 2] = -Math.sin(a) * orbitRadius;
      }
      const ringGeo = new THREE.BufferGeometry();
      ringGeo.setAttribute("position", new THREE.BufferAttribute(ringPositions, 3));
      const ringMat = new THREE.LineBasicMaterial({
        color: 0x6f86a6,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      });
      const ringLine = new THREE.LineLoop(ringGeo, ringMat);
      ringLine.frustumCulled = false;
      holder.add(ringLine);

      const entry = {
        id: data.id,
        kind: "moon",
        name: data.name,
        data,
        anchor: mesh,
        mesh,
        orbiter,
        parentEntry: parent,
        ringLine,
        orbitRadius,
      };
      this._registerLabel(
        entry,
        orbiter,
        new THREE.Vector3(orbitRadius, data.displayRadius + 0.1, 0),
        "moon"
      );
      this.bodies.set(data.id, entry);
      this.moonEntries.push(entry);
    }
  }

  _buildBelts() {
    for (const key of ["asteroid", "kuiper"]) {
      const data = BELTS[key];
      const belt = createBelt(data, { mode: this.mode });
      this.root.add(belt.group);

      const entry = {
        id: data.id,
        kind: "belt",
        name: data.name,
        data,
        anchor: belt.focusAnchor,
        belt,
      };
      this._registerLabel(entry, belt.labelAnchor, new THREE.Vector3(0, 0, 0), "belt");
      this.bodies.set(data.id, entry);
      this.beltEntries.push(entry);
      this.rayTargets.push(belt.hitMesh);
    }
  }

  /** 每帧更新：公转位置、自转角、卫星、环带、标签可见性 */
  update(jd, camera) {
    const deltaDays = this._lastJD == null ? 0 : jd - this._lastJD;
    this._lastJD = jd;

    this.sunEntry.mesh.rotation.y = spinAngle(jd, SUN.rotationHours);

    for (const entry of this.planetEntries) {
      const { position, radius } = planetaryState(entry.data.elements, jd);
      const s = orbitUnits(radius, this.mode) / radius;
      entry.anchor.position.set(position.x * s, position.z * s, -position.y * s);
      entry.mesh.rotation.y = spinAngle(jd, entry.data.rotationHours);
      if (entry.id === "earth" && this.cloudMesh) {
        this.cloudMesh.rotation.y = entry.mesh.rotation.y * 1.08 + 1.7;
      }
      if (entry.comet) {
        const rAU = Math.max(radius, 0.4);
        const c = entry.comet;
        const dir = this._tmpVec.copy(entry.anchor.position).normalize();
        c.tails.quaternion.setFromUnitVectors(TAIL_AXIS, dir);

        const activity = THREE.MathUtils.clamp(1.25 / Math.sqrt(rAU), 0.4, 1.7);
        const len = THREE.MathUtils.clamp(5.6 / Math.max(rAU, 0.45), 1.6, 7.4);
        const pulse = 1 + 0.055 * Math.sin(jd * 9.0);
        const shimmer = 0.9 + 0.08 * Math.sin(jd * 23.0);

        c.ion.scale.set(len * 0.1, len * 1.05, len * 0.1);
        c.dust.scale.set(len * 0.24, len * 0.82, len * 0.24);
        c.ion.rotation.y = jd * 0.5;
        c.dust.rotation.y = -jd * 0.32;

        c.ionCone.material.opacity = Math.min(0.64, 0.42 * activity);
        c.dustCone.material.opacity = Math.min(0.62, 0.5 * activity);
        c.ionSparks.material.opacity = Math.min(0.9, 0.56 * activity) * shimmer;
        c.dustSparks.material.opacity = Math.min(0.82, 0.5 * activity) * shimmer;

        const r = entry.data.displayRadius;
        c.aura.scale.setScalar(r * 14 * (0.9 + 0.14 * activity) * pulse);
        c.aura.material.opacity = Math.min(0.26, 0.12 + 0.06 * activity);
        c.star.scale.setScalar(r * 5.5 * pulse);
        c.star.material.opacity = Math.min(0.55, 0.28 + 0.09 * activity);
        c.star.material.rotation = jd * 0.12;
        c.core.scale.setScalar(r * 3.6 * (1 + 0.07 * Math.sin(jd * 13.0)));
        const wrapGlow = (0.9 + 0.16 * activity) * pulse;
        c.shellInner.material.uniforms.uStrength.value = 0.46 * wrapGlow;
        c.shellInner.material.uniforms.uBase.value = 0.035 * wrapGlow;
        c.shellOuter.material.uniforms.uStrength.value = 0.34 * wrapGlow;
        c.shellOuter.scale.setScalar(1.3 * (0.98 + 0.025 * Math.sin(jd * 7.0)));
      }
    }

    for (const entry of this.moonEntries) {
      const direction = entry.data.retrograde ? -1 : 1;
      const theta =
        direction * (2 * Math.PI * (jd - J2000)) / entry.data.periodDays;
      entry.orbiter.rotation.y = theta;
    }

    for (const belt of this.beltEntries) {
      belt.belt.update(deltaDays);
    }

    // —— 标签与卫星轨道环的可见性 ——
    const showLabels = this.labelsVisible;
    for (const entry of this.planetEntries) {
      entry.labelObj.visible = showLabels;
    }
    this.sunEntry.labelObj.visible = showLabels;
    for (const belt of this.beltEntries) {
      belt.labelObj.visible = showLabels;
    }

    for (const entry of this.moonEntries) {
      const parentPos = entry.parentEntry.anchor.getWorldPosition(this._tmpVec);
      const near = camera.position.distanceTo(parentPos) < MOON_LABEL_RANGE;
      entry.labelObj.visible = showLabels && near;
      entry.ringLine.visible = this.orbitsVisible && near;
    }
  }

  setScaleMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    const factor = SIZE_FACTOR[mode];

    this.sunEntry.mesh.scale.setScalar(factor);
    this.sunEntry.labelObj.position.y = SUN.displayRadius * factor + 1.1;

    for (const entry of this.planetEntries) {
      entry.visual.scale.setScalar(factor);
      entry.labelObj.position.y = entry.data.displayRadius * factor + 0.42;
      this._updateOrbitLine(entry);
    }

    for (const entry of this.moonEntries) {
      entry.mesh.scale.setScalar(factor);
      entry.labelObj.position.y = entry.data.displayRadius * factor + 0.1;
    }

    for (const belt of this.beltEntries) {
      belt.belt.setMode(mode);
    }
  }

  setOrbitLinesVisible(visible) {
    this.orbitsVisible = visible;
    this.orbitsGroup.visible = visible;
    for (const entry of this.moonEntries) entry.ringLine.visible = visible;
  }

  setLabelsVisible(visible) {
    this.labelsVisible = visible;
  }

  setFocused(id) {
    this.focusedId = id;
    for (const entry of this.bodies.values()) {
      entry.labelEl?.classList.toggle("is-focused", entry.id === id);
    }
    for (const entry of this.planetEntries) {
      if (entry.orbitMat) entry.orbitMat.opacity = entry.id === id ? 0.7 : 0.22;
    }
    for (const entry of this.beltEntries) {
      entry.belt.setFocusBoost(entry.id === id);
    }
  }

  getFocusEntity(id) {
    const entry = this.bodies.get(id);
    if (!entry) return null;
    const factor = SIZE_FACTOR[this.mode];

    if (entry.kind === "belt") {
      return {
        id,
        anchor: entry.anchor,
        distance: entry.belt.outerUnits * (entry.id === "asteroid-belt" ? 0.4 : 0.13),
        dir: entry.belt.focusDir,
      };
    }
    if (id === "sun") {
      return { id, anchor: entry.anchor, distance: 24 };
    }

    const r = entry.data.displayRadius * factor;
    let distance;
    if (entry.kind === "planet") distance = Math.max(r * 7.0, 4.0);
    else if (entry.kind === "moon") distance = Math.max(r * 8.0, 0.9);
    else if (entry.kind === "comet") distance = Math.max(r * 9.0, 3.4);
    else distance = Math.max(r * 7.0, 2.2);

    // 相机移到“向阳侧”，保证聚焦时看到被照亮的一面，太阳位于镜头身后
    const worldPos = entry.anchor.getWorldPosition(new THREE.Vector3());
    const dir = worldPos.clone().negate().normalize();
    dir.x += 0.1;
    dir.y += 0.42;
    dir.normalize();

    return { id, anchor: entry.anchor, distance, dir };
  }
}
