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

// 彗核没有公开的全球影像图，用程序化深色岩屑纹理代替
function nucleusTexture() {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#5d574f";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 2 + Math.random() * 16;
    const v = 58 + Math.random() * 42;
    ctx.fillStyle = `rgba(${v},${v - 3},${v - 7},${0.25 + Math.random() * 0.35})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 2 + Math.random() * 7;
    ctx.strokeStyle = "rgba(28,26,24,0.7)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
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
    const n = 1 + amp * ripple;
    pos.setXYZ(i, x * radius * n * sx, y * radius * n * sy, z * radius * n * sz);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** 彗尾：顶点色渐隐的开口圆锥，加色混合，近彗核亮、末端透明消失 */
function makeCometTail() {
  const geometry = new THREE.ConeGeometry(0.34, 1, 24, 1, true);
  geometry.translate(0, -0.5, 0);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, -pos.getY(i)));
    const f = Math.pow(1 - t, 1.7);
    colors[i * 3] = 0.55 * f;
    colors[i * 3 + 1] = 0.72 * f;
    colors[i * 3 + 2] = 1.0 * f;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tail = new THREE.Mesh(geometry, material);
  tail.frustumCulled = false;
  return tail;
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
    const meshTexture = isComet ? nucleusTexture() : this.texColor(data.texture);
    const mesh = new THREE.Mesh(
      bodyGeometry(data, 48, 36),
      this._makeStandardMaterial(data, meshTexture)
    );
    visualGroup.add(mesh);

    let coma = null;
    let tail = null;
    if (isComet) {
      coma = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: cometGlowTexture(),
          color: 0xd8efff,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          opacity: 0.65,
        })
      );
      coma.scale.setScalar(data.displayRadius * 3.6);
      visualGroup.add(coma);

      tail = makeCometTail();
      visualGroup.add(tail);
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
      coma,
      tail,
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
      if (entry.tail) {
        const rAU = Math.max(radius, 0.4);
        const dir = this._tmpVec.copy(entry.anchor.position).normalize();
        entry.tail.quaternion.setFromUnitVectors(TAIL_AXIS, dir);
        const len = Math.min(5.5, Math.max(1.2, 4.6 / rAU));
        entry.tail.scale.set(len * 0.26, len, len * 0.26);
        entry.tail.material.opacity = Math.min(0.5, Math.max(0.12, 0.7 / Math.max(rAU, 0.6)));
        if (entry.coma) {
          entry.coma.material.opacity = Math.min(0.65, Math.max(0.25, 0.75 / Math.sqrt(rAU)));
        }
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
