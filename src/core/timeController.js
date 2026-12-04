/**
 * 时间控制器：以儒略日为单位推进模拟时间。
 * 速度定义为“每真实秒推进的模拟天数”，UI 使用对数滑块映射。
 */

import { jdToDate } from "./astronomy.js";

export const MIN_SPEED = 1 / 86_400; // 实时
export const MAX_SPEED = 1_500;       // 每天 1500 天

export const PRESETS = [
  { label: "实时", daysPerSecond: 1 / 86_400 },
  { label: "1 时/秒", daysPerSecond: 1 / 24 },
  { label: "1 天/秒", daysPerSecond: 1 },
  { label: "1 周/秒", daysPerSecond: 7 },
  { label: "1 月/秒", daysPerSecond: 30.44 },
  { label: "1 年/秒", daysPerSecond: 365.25 },
];

export function sliderToSpeed(slider) {
  const t = Math.min(1, Math.max(0, slider / 1000));
  return MIN_SPEED * Math.pow(MAX_SPEED / MIN_SPEED, t);
}

export function speedToSlider(speed) {
  const t = Math.log(Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed)) / MIN_SPEED)
    / Math.log(MAX_SPEED / MIN_SPEED);
  return Math.round(t * 1000);
}

/** 速度 → 人类可读标签 */
export function formatSpeed(daysPerSecond) {
  const secPerDay = 1 / daysPerSecond;
  if (secPerDay >= 0.98 && secPerDay <= 1.02) return "1 秒 ≈ 1 天";
  if (daysPerSecond < 1) {
    const simSeconds = daysPerSecond * 86_400;
    if (simSeconds < 90) return `1 秒 ≈ ${Math.round(simSeconds)} 秒`;
    if (simSeconds < 3600) return `1 秒 ≈ ${Math.round(simSeconds / 60)} 分钟`;
    return `1 秒 ≈ ${(simSeconds / 3600).toFixed(1)} 小时`;
  }
  if (daysPerSecond < 30) return `1 秒 ≈ ${daysPerSecond.toFixed(daysPerSecond < 10 ? 1 : 0)} 天`;
  if (daysPerSecond < 365) return `1 秒 ≈ ${(daysPerSecond / 30.44).toFixed(1)} 个月`;
  return `1 秒 ≈ ${(daysPerSecond / 365.25).toFixed(1)} 年`;
}

export class TimeController {
  constructor(initialJD) {
    this.jd = initialJD;
    this.speed = 1 / 24; // 默认 1 小时/秒
    this.paused = false;
  }

  setSpeed(daysPerSecond) {
    this.speed = Math.min(MAX_SPEED, Math.max(MIN_SPEED, daysPerSecond));
    return this.speed;
  }

  setPaused(paused) {
    this.paused = paused;
    return this;
  }

  togglePause() {
    this.paused = !this.paused;
    return this.paused;
  }

  /** 用真实流逝时间推进模拟时间（dt 单位：秒） */
  tick(dtSeconds) {
    if (!this.paused) this.jd += dtSeconds * this.speed;
    return this.jd;
  }

  resetToNow(now = new Date()) {
    this.jd = now.getTime() / 86_400_000 + 2_440_587.5;
    return this.jd;
  }

  setJD(jd) {
    this.jd = jd;
    return this.jd;
  }
}

/** JD → “2026-12-04” 日期文本 */
export function formatDate(jd) {
  const date = jdToDate(jd);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** JD → “2026-12-04 12:30 UTC” */
export function formatDateTime(jd) {
  const date = jdToDate(jd);
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${formatDate(jd)} ${hh}:${mm} UTC`;
}
