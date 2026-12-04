/**
 * 聚焦控制器：相机状态机 idle → entering → focused → exiting → idle。
 *
 * entering/exiting 期间用缓动补间移动相机与注视点；
 * focused 期间每帧把相机与注视点同步平移“天体位移增量”，
 * 因此既能在公转中保持锁定，也不会干扰用户用 OrbitControls 拖动观察。
 */
import * as THREE from "three";
import { HOME_CAMERA, HOME_TARGET } from "./sceneSetup.js";

const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const DEFAULT_MIN_DISTANCE = 0.6;
const DEFAULT_MAX_DISTANCE = 6000;

export class FocusController {
  constructor({ camera, controls, onChange = null }) {
    this.camera = camera;
    this.controls = controls;
    this.onChange = onChange;

    this.state = "idle";
    this.entity = null;
    this.focusId = null;

    this.homePos = HOME_CAMERA.clone();
    this.homeTarget = HOME_TARGET.clone();

    this.duration = 1.0;
    this.t = 0;
    this.startPos = new THREE.Vector3();
    this.startTarget = new THREE.Vector3();
    this.offsetStart = new THREE.Vector3();
    this.offsetEnd = new THREE.Vector3();

    this._bodyPos = new THREE.Vector3();
    this._prevBodyPos = new THREE.Vector3();
    this._offset = new THREE.Vector3();
  }

  get focusedId() {
    return this.focusId;
  }

  focus(entity) {
    if (!entity) return;
    const worldPos = entity.anchor.getWorldPosition(new THREE.Vector3());

    if (this.state === "idle" || this.state === "exiting") {
      this.homePos.copy(this.camera.position);
      this.homeTarget.copy(this.controls.target);
    }

    this.entity = entity;
    this.focusId = entity.id;
    this.startPos.copy(this.camera.position);
    this.startTarget.copy(this.controls.target);
    this.offsetStart.copy(this.camera.position).sub(worldPos);

    const dir = entity.dir
      ? entity.dir.clone().normalize()
      : this.offsetStart.clone().normalize();
    if (dir.lengthSq() < 1e-8) dir.set(0, 0.35, 1).normalize();
    this.offsetEnd.copy(dir).multiplyScalar(entity.distance);

    this._bodyPos.copy(worldPos);
    this._prevBodyPos.copy(worldPos);
    this.state = "entering";
    this.t = 0;

    this.controls.enabled = false;
    this.controls.minDistance = Math.max(0.12, entity.distance * 0.28);
    this.controls.maxDistance = Math.max(entity.distance * 4.5, DEFAULT_MAX_DISTANCE * 0.15);

    this.onChange?.(entity.id);
  }

  exit() {
    if (this.state === "idle" || this.state === "exiting") return;
    this.startPos.copy(this.camera.position);
    this.startTarget.copy(this.controls.target);
    this.state = "exiting";
    this.t = 0;
    this.controls.enabled = false;
    this.onChange?.(null);
  }

  /** 未聚焦时把视角复位到初始机位；已聚焦则等同于退出并回到初始机位 */
  resetHome() {
    this.homePos.copy(HOME_CAMERA);
    this.homeTarget.copy(HOME_TARGET);
    if (this.state === "idle") {
      this.startPos.copy(this.camera.position);
      this.startTarget.copy(this.controls.target);
      this.state = "exiting";
      this.t = 0;
      this.controls.enabled = false;
    } else if (this.state === "focused" || this.state === "entering") {
      this.exit();
    } else {
      // exiting 中，仅替换目标
      this.controls.enabled = false;
    }
  }

  update(dt) {
    if (this.state === "idle") return;

    if (this.state === "focused") {
      this.entity.anchor.getWorldPosition(this._bodyPos);
      this._offset.copy(this._bodyPos).sub(this._prevBodyPos);
      this.camera.position.add(this._offset);
      this.controls.target.copy(this._bodyPos);
      this._prevBodyPos.copy(this._bodyPos);
      return;
    }

    this.t = Math.min(1, this.t + dt / this.duration);
    const k = easeInOutCubic(this.t);

    if (this.state === "entering") {
      this.entity.anchor.getWorldPosition(this._bodyPos);
      this._offset.copy(this.offsetStart).lerp(this.offsetEnd, k);
      this.camera.position.copy(this._bodyPos).add(this._offset);
      this.controls.target.copy(this._bodyPos);
      this._prevBodyPos.copy(this._bodyPos);
      if (this.t >= 1) {
        this.state = "focused";
        this.controls.enabled = true;
        this.controls.update();
      }
    } else if (this.state === "exiting") {
      this.camera.position.lerpVectors(this.startPos, this.homePos, k);
      this.controls.target.lerpVectors(this.startTarget, this.homeTarget, k);
      if (this.t >= 1) {
        this.state = "idle";
        this.focusId = null;
        this.entity = null;
        this.controls.enabled = true;
        this.controls.minDistance = DEFAULT_MIN_DISTANCE;
        this.controls.maxDistance = DEFAULT_MAX_DISTANCE;
        this.controls.update();
      }
    }
  }
}
