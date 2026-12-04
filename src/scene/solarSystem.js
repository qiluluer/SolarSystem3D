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
    else material.color.set(data.color || "#aaaaaa");
    return material;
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

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(data.displayRadius, 48, 36),
      this._makeStandardMaterial(data, this.texColor(data.texture))
    );
    visualGroup.add(mesh);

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
      kind: data.type === "dwarf" ? "dwarf" : "planet",
      name: data.name,
      data,
      anchor: pivot,
      mesh,
      visual: visualGroup,
      moonHost,
      orbitMat: null,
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
        new THREE.SphereGeometry(data.displayRadius, 32, 24),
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

      const anchor = new THREE.Object3D();
      this.root.add(anchor);

      let focusDir;
      if (key === "asteroid") focusDir = new THREE.Vector3(0, 0.85, 0.62).normalize();
      else focusDir = new THREE.Vector3(0, 0.6, 0.8).normalize();

      const entry = {
        id: data.id,
        kind: "belt",
        name: data.name,
        data,
        anchor,
        belt,
        focusDir,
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
  }

  getFocusEntity(id) {
    const entry = this.bodies.get(id);
    if (!entry) return null;
    const factor = SIZE_FACTOR[this.mode];

    if (entry.kind === "belt") {
      return {
        id,
        anchor: entry.anchor,
        distance: entry.belt.outerUnits * (entry.id === "asteroid-belt" ? 1.7 : 1.55),
        dir: entry.focusDir,
      };
    }
    if (id === "sun") {
      return { id, anchor: entry.anchor, distance: 24 };
    }

    const r = entry.data.displayRadius * factor;
    let distance;
    if (entry.kind === "planet") distance = Math.max(r * 7.0, 4.0);
    else if (entry.kind === "dwarf") distance = Math.max(r * 7.0, 2.2);
    else distance = Math.max(r * 8.0, 0.9);

    // 相机移到“向阳侧”，保证聚焦时看到被照亮的一面，太阳位于镜头身后
    const worldPos = entry.anchor.getWorldPosition(new THREE.Vector3());
    const dir = worldPos.clone().negate().normalize();
    dir.x += 0.1;
    dir.y += 0.42;
    dir.normalize();

    return { id, anchor: entry.anchor, distance, dir };
  }
}
