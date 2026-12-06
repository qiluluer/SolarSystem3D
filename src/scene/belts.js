/**
 * 环带渲染：小行星带 / 柯伊伯带。
 *
 * 每颗粒子只存静态属性（真实 AU 半径、初始相位、竖直偏移、大小、颜色），
 * 公转相位由 CPU 按“自 J2000 起的绝对天数 × 开普勒角速度”以双精度计算，
 * 取模后写入 aPhase 属性（float32 只存 [0, 2π) 的值，不承担时间累加）——
 * 哪怕高速快进上万年，相位也不会因浮点累加而丢失精度。
 * 数万颗粒子仍只花一次 GPU draw call。
 */
import * as THREE from "three";
import {
  AU_SCALE,
  VISUAL_AU_SCALE,
  DIST_EXPONENT,
  orbitUnits,
} from "../core/scaling.js";
import { wrappedOrbitPhase } from "../core/astronomy.js";

const TWO_PI = Math.PI * 2;

const VERTEX_SHADER = /* glsl */ `
  uniform float uMode;      // 0 = 视觉压缩, 1 = 真实距离
  uniform float uPixelRatio;
  uniform float uSizeScale;
  uniform float uFocusBoost;

  attribute float aRadius;  // 真实轨道半径（AU）
  attribute float aPhase;   // 当前公转相位（CPU 双精度计算）
  attribute float aY;       // 竖直偏移（AU）
  attribute float aSize;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vRot;

  const float AU_SCALE = ${AU_SCALE.toFixed(1)};
  const float VISUAL_AU_SCALE = ${VISUAL_AU_SCALE.toFixed(1)};

  void main() {
    float rVisual = VISUAL_AU_SCALE * pow(aRadius, ${DIST_EXPONENT.toFixed(2)});
    float rTrue = AU_SCALE * aRadius;
    float r = mix(rVisual, rTrue, uMode);
    float localScale = r / aRadius;

    float angle = aPhase;

    vec3 pos = vec3(cos(angle) * r, aY * localScale, -sin(angle) * r);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float dist = max(1.0, -mv.z);
    float size = aSize * uSizeScale * uFocusBoost * uPixelRatio * 135.0 / dist;
    gl_PointSize = clamp(size, 1.2 * uPixelRatio, 9.0 * uPixelRatio);

    vColor = aColor;
    vRot = aPhase * 7.0;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uSprite;
  varying vec3 vColor;
  varying float vRot;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float c = cos(vRot);
    float s = sin(vRot);
    uv = mat2(c, -s, s, c) * uv + vec2(0.5);
    float mask = texture2D(uSprite, uv).a;
    if (mask < 0.04) discard;
    gl_FragColor = vec4(vColor, mask * 0.78);
  }
`;

let rockSprite = null;
function getRockSprite() {
  if (rockSprite) return rockSprite;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  // 多个重叠的不规则亮块，形成小岩石剪影
  for (let i = 0; i < 9; i++) {
    const cx = size / 2 + (Math.random() - 0.5) * 20;
    const cy = size / 2 + (Math.random() - 0.5) * 20;
    const base = 5 + Math.random() * 9;
    ctx.beginPath();
    const n = 8;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2;
      const r = base * (0.72 + Math.random() * 0.5);
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(255,255,255,${0.5 + Math.random() * 0.5})`;
    ctx.fill();
  }
  rockSprite = new THREE.CanvasTexture(canvas);
  rockSprite.colorSpace = THREE.SRGBColorSpace;
  rockSprite.needsUpdate = true;
  return rockSprite;
}

function gaussian() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function createBelt(data, { mode = "visual" } = {}) {
  const group = new THREE.Group();
  group.name = data.id;

  const count = data.count;
  const positions = new Float32Array(count * 3);
  const aRadius = new Float32Array(count);
  const aAngle = new Float32Array(count);
  const aY = new Float32Array(count);
  const aSize = new Float32Array(count);
  const aColor = new Float32Array(count * 3);
  // 开普勒角速度（弧度/天）：T(年) = a^1.5
  const omega = new Float64Array(count);

  const palette = data.palette.map((hex) => new THREE.Color(hex).convertSRGBToLinear());
  const [sizeMin, sizeMax] = data.sizeRange;

  for (let i = 0; i < count; i++) {
    const au = data.auMin + Math.random() * (data.auMax - data.auMin);
    aRadius[i] = au;
    aAngle[i] = Math.random() * Math.PI * 2;
    omega[i] = TWO_PI / (365.25 * Math.pow(au, 1.5));
    const sigma = data.thickness * 0.32;
    aY[i] = Math.max(-data.thickness * 0.6, Math.min(data.thickness * 0.6, gaussian() * sigma));
    const bright = Math.random() < 0.05 ? 1.9 : 1;
    aSize[i] = (sizeMin + Math.random() * (sizeMax - sizeMin)) * bright;

    const color = palette[(Math.random() * palette.length) | 0];
    aColor[i * 3] = color.r;
    aColor[i * 3 + 1] = color.g;
    aColor[i * 3 + 2] = color.b;
  }

  const aPhase = new Float32Array(aAngle);
  const phaseAttr = new THREE.BufferAttribute(aPhase, 1);
  phaseAttr.setUsage(THREE.DynamicDrawUsage);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aRadius", new THREE.BufferAttribute(aRadius, 1));
  geometry.setAttribute("aPhase", phaseAttr);
  geometry.setAttribute("aY", new THREE.BufferAttribute(aY, 1));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(aSize, 1));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(aColor, 3));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uMode: { value: mode === "true" ? 1 : 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uSizeScale: { value: 1 },
      uFocusBoost: { value: 1 },
      uSprite: { value: getRockSprite() },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  group.add(points);

  // 用于点击的不可见环形网格（粒子位置在着色器中计算，无法直接 raycast）
  const hitMaterial = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    colorWrite: false,
    depthWrite: false,
  });
  const hitMesh = new THREE.Mesh(new THREE.BufferGeometry(), hitMaterial);
  hitMesh.rotateX(-Math.PI / 2);
  hitMesh.userData.bodyId = data.id;
  group.add(hitMesh);

  const labelAnchor = new THREE.Object3D();
  group.add(labelAnchor);

  // 聚焦点落在环带内部的一点上，镜头贴近后能看到成片的小行星
  const focusAnchor = new THREE.Object3D();
  group.add(focusAnchor);

  const FOCUS_ANGLE = Math.PI * 0.72;
  // 镜头放在环带内侧边缘之外一点、沿切线方向看向锚点：近半视野被成片粒子填满
  const focusTilt = data.id === "asteroid-belt" ? 0.15 : 0.12;
  const focusDir = new THREE.Vector3(
    -Math.sin(FOCUS_ANGLE) * 0.95 - Math.cos(FOCUS_ANGLE) * 0.15,
    focusTilt,
    -Math.cos(FOCUS_ANGLE) * 0.95 + Math.sin(FOCUS_ANGLE) * 0.15
  ).normalize();

  let outerUnits = 0;
  let midUnits = 0;

  function setMode(nextMode) {
    const inner = orbitUnits(data.auMin, nextMode);
    const outer = orbitUnits(data.auMax, nextMode);
    outerUnits = outer;
    midUnits = orbitUnits((data.auMin + data.auMax) / 2, nextMode);

    const ring = new THREE.RingGeometry(inner, outer, 160, 1);
    hitMesh.geometry.dispose();
    hitMesh.geometry = ring;

    const angle = Math.PI * 0.72;
    labelAnchor.position.set(
      Math.cos(angle) * midUnits,
      outer * 0.1,
      -Math.sin(angle) * midUnits
    );
    focusAnchor.position.set(
      Math.cos(FOCUS_ANGLE) * midUnits,
      0,
      -Math.sin(FOCUS_ANGLE) * midUnits
    );

    material.uniforms.uMode.value = nextMode === "true" ? 1 : 0;
    material.uniforms.uSizeScale.value = nextMode === "true" ? 1.7 : 1;
  }

  setMode(mode);

  return {
    group,
    hitMesh,
    labelAnchor,
    focusAnchor,
    focusDir,
    data,
    setMode,
    setFocusBoost(active) {
      material.uniforms.uFocusBoost.value = active ? 1.8 : 1;
    },
    update(daysSinceJ2000) {
      const phase = phaseAttr.array;
      for (let i = 0; i < count; i++) {
        phase[i] = wrappedOrbitPhase(aAngle[i], daysSinceJ2000, omega[i]);
      }
      phaseAttr.needsUpdate = true;
    },
    get outerUnits() {
      return outerUnits;
    },
    get midUnits() {
      return midUnits;
    },
  };
}
