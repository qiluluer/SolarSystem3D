import { describe, it, expect } from "vitest";
import {
  orbitUnits,
  satelliteOrbitUnits,
  bodyRadius,
  AU_SCALE,
  VISUAL_AU_SCALE,
  DIST_EXPONENT,
  SIZE_FACTOR,
} from "../src/core/scaling.js";
import {
  AU_KM,
  PLANETS,
  MOONS,
  SUN,
  BELTS,
} from "../src/data/bodies.js";

describe("距离映射", () => {
  it("1 AU 在真实模式映射到 25 单位、视觉模式映射到 44 单位", () => {
    expect(orbitUnits(1, "visual")).toBe(VISUAL_AU_SCALE);
    expect(orbitUnits(1, "true")).toBe(AU_SCALE);
    expect(VISUAL_AU_SCALE).toBeGreaterThan(AU_SCALE);
  });

  it("视觉压缩模式严格单调递增", () => {
    let prev = -1;
    for (let au = 0.1; au <= 60; au += 0.1) {
      const units = orbitUnits(au, "visual");
      expect(units).toBeGreaterThan(prev);
      prev = units;
    }
  });

  it("真实距离模式保持线性比例", () => {
    expect(orbitUnits(10, "true") / orbitUnits(1, "true")).toBeCloseTo(10, 9);
    expect(orbitUnits(30, "true")).toBe(750);
  });

  it("视觉压缩显著缩短外行星间距", () => {
    const visualRatio = orbitUnits(30, "visual") / orbitUnits(1, "visual");
    expect(visualRatio).toBeLessThan(10);
    expect(visualRatio).toBeCloseTo(Math.pow(30, DIST_EXPONENT), 9);
  });

  it("视觉模式下海王星轨道仍落在合理视野内（< 420 单位）", () => {
    expect(orbitUnits(30.07, "visual")).toBeLessThan(420);
  });

  it("非法输入不会产生负半径", () => {
    expect(orbitUnits(0, "visual")).toBe(0);
    expect(Number.isFinite(orbitUnits(0.0001, "visual"))).toBe(true);
  });
});

describe("卫星轨道与天体半径", () => {
  it("月球轨道显示半径约为地月真实比例的对数压缩值", () => {
    const moon = MOONS.find((m) => m.id === "moon");
    const earth = PLANETS.find((p) => p.id === "earth");
    const units = satelliteOrbitUnits(
      moon.orbitKm,
      earth.radiusKm,
      earth.displayRadius
    );
    const ratio = moon.orbitKm / earth.radiusKm;
    expect(units).toBeGreaterThan(earth.displayRadius * 2);
    expect(units).toBeCloseTo(0.86 * (1.95 + 0.4 * Math.log(ratio)), 9);
  });

  it("月球的显示轨道与金星轨道之间留有明显空隙", () => {
    const moon = MOONS.find((m) => m.id === "moon");
    const earth = PLANETS.find((p) => p.id === "earth");
    const venus = PLANETS.find((p) => p.id === "venus");
    const moonOrbit = satelliteOrbitUnits(
      moon.orbitKm,
      earth.radiusKm,
      earth.displayRadius
    );
    const gap = orbitUnits(earth.elements.a, "visual") - orbitUnits(venus.elements.a, "visual");
    expect(gap - moonOrbit).toBeGreaterThan(1.5);
  });

  it("伽利略卫星的显示轨道顺序与真实顺序一致", () => {
    const jupiter = PLANETS.find((p) => p.id === "jupiter");
    const galilean = ["io", "europa", "ganymede", "callisto"].map((id) =>
      MOONS.find((m) => m.id === id)
    );
    let prev = 0;
    for (const moon of galilean) {
      const units = satelliteOrbitUnits(
        moon.orbitKm,
        jupiter.radiusKm,
        jupiter.displayRadius
      );
      expect(units).toBeGreaterThan(prev);
      prev = units;
    }
  });

  it("真实距离模式天体半径按 0.4 收缩，视觉模式保持原显示半径", () => {
    expect(bodyRadius(2.55, "visual")).toBe(2.55);
    expect(bodyRadius(2.55, "true")).toBeCloseTo(2.55 * 0.4, 9);
    expect(SIZE_FACTOR.visual).toBe(1);
    expect(SIZE_FACTOR.true).toBe(0.4);
  });
});

describe("数据表完整性与真实比例关系", () => {
  it("太阳半径按真实 km 换算到 AU 后小于 0.005 AU", () => {
    expect(SUN.radiusKm / AU_KM).toBeLessThan(0.005);
  });

  it("行星轨道半长轴整体递增（水星到海王星）", () => {
    const ordered = PLANETS.filter((p) => p.type === "planet");
    for (let i = 1; i < ordered.length; i++) {
      expect(ordered[i].elements.a).toBeGreaterThan(ordered[i - 1].elements.a);
    }
  });

  it("卫星轨道半径必须大于母星真实半径（否则会与母星相交）", () => {
    for (const moon of MOONS) {
      const parent = PLANETS.find((p) => p.id === moon.parent);
      expect(parent).toBeDefined();
      expect(moon.orbitKm).toBeGreaterThan(parent.radiusKm);
    }
  });

  it("环带范围与太阳系结构一致：小行星带位于火星与木星之间，柯伊伯带在海王星之外", () => {
    const mars = PLANETS.find((p) => p.id === "mars");
    const jupiter = PLANETS.find((p) => p.id === "jupiter");
    const neptune = PLANETS.find((p) => p.id === "neptune");
    expect(BELTS.asteroid.auMin).toBeGreaterThan(mars.elements.a);
    expect(BELTS.asteroid.auMax).toBeLessThan(jupiter.elements.a);
    // 柯伊伯带内缘约 30 AU，与海王星轨道（a≈30.07）相接，但位于其近日点之外
    const neptunePerihelion = neptune.elements.a * (1 - neptune.elements.e);
    expect(BELTS.kuiper.auMin).toBeGreaterThan(neptunePerihelion);
    expect(BELTS.kuiper.auMax).toBeGreaterThan(BELTS.kuiper.auMin);
  });

  it("环带粒子数在 GPU 友好的范围内", () => {
    expect(BELTS.asteroid.count).toBeGreaterThan(1000);
    expect(BELTS.kuiper.count).toBeGreaterThan(1000);
    // 数万级粒子仍可单次 draw call 完成；上限用于防止误配成百万级
    expect(BELTS.asteroid.count + BELTS.kuiper.count).toBeLessThan(60000);
  });
});
