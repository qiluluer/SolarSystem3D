import { describe, it, expect } from "vitest";
import {
  TimeController,
  MIN_SPEED,
  MAX_SPEED,
  sliderToSpeed,
  speedToSlider,
  formatSpeed,
  formatDate,
  formatDateTime,
  PRESETS,
} from "../src/core/timeController.js";

describe("时间推进", () => {
  it("默认速度 1 小时/秒，tick 按速度推进 julian day", () => {
    const tc = new TimeController(2_451_545);
    expect(tc.speed).toBeCloseTo(1 / 24, 12);
    tc.tick(2.5);
    expect(tc.jd).toBeCloseTo(2_451_545 + 2.5 / 24, 9);
  });

  it("暂停时时间不再推进", () => {
    const tc = new TimeController(2_451_545);
    tc.setPaused(true);
    const before = tc.jd;
    tc.tick(10);
    expect(tc.jd).toBe(before);
    tc.togglePause();
    tc.tick(1);
    expect(tc.jd).toBeCloseTo(before + 1 / 24, 9);
  });

  it("速度被限制在 [实时, 1500 天/秒] 区间", () => {
    const tc = new TimeController(0);
    expect(tc.setSpeed(0)).toBe(MIN_SPEED);
    expect(tc.setSpeed(1e9)).toBe(MAX_SPEED);
    tc.setSpeed(7);
    expect(tc.speed).toBe(7);
  });

  it("resetToNow 使用注入的时间", () => {
    const tc = new TimeController(0);
    const jd = tc.resetToNow(new Date("2000-01-01T12:00:00Z"));
    expect(jd).toBeCloseTo(2_451_545, 6);
  });
});

describe("滑块映射", () => {
  it("0 与 1000 分别对应最小、最大速度", () => {
    expect(sliderToSpeed(0)).toBeCloseTo(MIN_SPEED, 12);
    expect(sliderToSpeed(1000)).toBeCloseTo(MAX_SPEED, 9);
  });

  it("滑块是单调递增的", () => {
    let prev = -1;
    for (let v = 0; v <= 1000; v += 50) {
      const speed = sliderToSpeed(v);
      expect(speed).toBeGreaterThan(prev);
      prev = speed;
    }
  });

  it("speed → slider → speed 往返误差小于 1%", () => {
    for (const speed of [1 / 86400, 1 / 24, 0.25, 1, 7, 30.44, 365.25, 1500]) {
      const round = sliderToSpeed(speedToSlider(speed));
      expect(Math.abs(round - speed) / speed).toBeLessThan(0.01);
    }
  });

  it("所有预设都落在合法速度区间内", () => {
    for (const preset of PRESETS) {
      expect(preset.daysPerSecond).toBeGreaterThanOrEqual(MIN_SPEED);
      expect(preset.daysPerSecond).toBeLessThanOrEqual(MAX_SPEED);
    }
  });
});

describe("格式化输出", () => {
  it("速度标签覆盖实时到年/秒", () => {
    expect(formatSpeed(1 / 86400)).toBe("1 秒 ≈ 1 秒");
    expect(formatSpeed(1 / 24)).toBe("1 秒 ≈ 1.0 小时");
    expect(formatSpeed(1)).toBe("1 秒 ≈ 1 天");
    expect(formatSpeed(7)).toBe("1 秒 ≈ 7.0 天");
    expect(formatSpeed(30.44)).toBe("1 秒 ≈ 1.0 个月");
    expect(formatSpeed(365.25)).toBe("1 秒 ≈ 1.0 年");
    expect(formatSpeed(1500)).toBe("1 秒 ≈ 4.1 年");
  });

  it("JD 转日期文本", () => {
    expect(formatDate(2_451_545)).toBe("2000-01-01");
    expect(formatDateTime(2_451_545)).toBe("2000-01-01 12:00 UTC");
  });

  it("日期跨月进位正确（含闰年 2 月 29 日）", () => {
    expect(formatDate(2_460_000.5)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // 2024-02-29 00:00 UTC 的儒略日
    const jd = 2_460_369.5;
    expect(formatDate(jd)).toBe("2024-02-29");
  });
});
