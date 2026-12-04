import { describe, it, expect } from "vitest";
import { SUN, PLANETS, MOONS, BELTS } from "../src/data/bodies.js";

const planets = PLANETS.filter((p) => p.type === "planet");
const dwarfs = PLANETS.filter((p) => p.type === "dwarf");

describe("天体清单", () => {
  it("包含太阳、八大行星与五颗矮行星", () => {
    expect(SUN.id).toBe("sun");
    expect(planets).toHaveLength(8);
    expect(planets.map((p) => p.id)).toEqual([
      "mercury",
      "venus",
      "earth",
      "mars",
      "jupiter",
      "saturn",
      "uranus",
      "neptune",
    ]);
    expect(dwarfs.map((p) => p.id).sort()).toEqual([
      "ceres",
      "eris",
      "haumea",
      "makemake",
      "pluto",
    ]);
  });

  it("包含灶神星（小行星）与哈雷彗星（彗星）", () => {
    const vesta = PLANETS.find((p) => p.id === "vesta");
    const halley = PLANETS.find((p) => p.id === "halley");
    expect(vesta.type).toBe("asteroid");
    expect(halley.type).toBe("comet");
    expect(halley.elements.e).toBeGreaterThan(0.9);
    expect(halley.elements.a * (1 - halley.elements.e)).toBeLessThan(1);
    expect(halley.elements.i).toBeGreaterThan(90);
  });

  it("包含题目与新增要求的十四颗卫星", () => {
    const ids = MOONS.map((m) => m.id).sort();
    expect(ids).toEqual(
      [
        "callisto",
        "charon",
        "deimos",
        "enceladus",
        "europa",
        "ganymede",
        "io",
        "moon",
        "oberon",
        "phobos",
        "proteus",
        "titan",
        "titania",
        "triton",
      ].sort()
    );
  });

  it("卫星母星均存在，且每个母星至少有一颗卫星被建模", () => {
    const parentCount = new Map();
    for (const moon of MOONS) {
      const parent = PLANETS.find((p) => p.id === moon.parent);
      expect(parent, `母星 ${moon.parent} 不存在`).toBeDefined();
      parentCount.set(moon.parent, (parentCount.get(moon.parent) || 0) + 1);
    }
    expect(parentCount.get("earth")).toBe(1);
    expect(parentCount.get("mars")).toBe(2);
    expect(parentCount.get("jupiter")).toBe(4);
    expect(parentCount.get("saturn")).toBe(2);
    expect(parentCount.get("uranus")).toBe(2);
    expect(parentCount.get("neptune")).toBe(2);
    expect(parentCount.get("pluto")).toBe(1);
  });

  it("所有天体 id 唯一", () => {
    const ids = [
      SUN.id,
      ...PLANETS.map((p) => p.id),
      ...MOONS.map((m) => m.id),
      BELTS.asteroid.id,
      BELTS.kuiper.id,
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("物理数据合理性", () => {
  it("行星半径、自转周期均为正数", () => {
    for (const body of [SUN, ...PLANETS]) {
      expect(body.radiusKm).toBeGreaterThan(0);
      expect(body.rotationHours).toBeGreaterThan(0);
      expect(body.displayRadius).toBeGreaterThan(0);
    }
  });

  it("气态巨行星半径大于岩质行星", () => {
    const earth = PLANETS.find((p) => p.id === "earth");
    for (const id of ["jupiter", "saturn", "uranus", "neptune"]) {
      const p = PLANETS.find((b) => b.id === id);
      expect(p.radiusKm).toBeGreaterThan(earth.radiusKm * 3);
    }
  });

  it("木星自转最快（9.9 小时）", () => {
    const jupiter = PLANETS.find((p) => p.id === "jupiter");
    for (const body of planets) {
      expect(jupiter.rotationHours).toBeLessThanOrEqual(body.rotationHours);
    }
  });

  it("金星与天王星的自转轴倾角大于 90°（表现为逆行）", () => {
    const venus = PLANETS.find((p) => p.id === "venus");
    const uranus = PLANETS.find((p) => p.id === "uranus");
    expect(venus.obliquityDeg).toBeGreaterThan(90);
    expect(uranus.obliquityDeg).toBeGreaterThan(90);
  });

  it("海卫一被标记为逆行轨道", () => {
    const triton = MOONS.find((m) => m.id === "triton");
    expect(triton.retrograde).toBe(true);
  });

  it("环带数据范围数值有效", () => {
    for (const belt of [BELTS.asteroid, BELTS.kuiper]) {
      expect(belt.auMax).toBeGreaterThan(belt.auMin);
      expect(belt.count).toBeGreaterThan(0);
      expect(belt.palette.length).toBeGreaterThan(0);
    }
  });

  it("所有天体颜色为合法十六进制色值", () => {
    for (const body of [SUN, ...PLANETS, ...MOONS, BELTS.asteroid, BELTS.kuiper]) {
      expect(body.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it("不规则小天体带有非球形的三轴形变数据", () => {
    const irregular = ["phobos", "deimos", "vesta", "haumea", "proteus", "halley"];
    for (const id of irregular) {
      const body = PLANETS.find((p) => p.id === id) || MOONS.find((m) => m.id === id);
      expect(body, `缺少天体 ${id}`).toBeDefined();
      expect(body.shape, `${id} 缺少 shape`).toBeDefined();
      expect(body.shape.scale).toHaveLength(3);
      expect(body.shape.scale.some((s) => Math.abs(s - 1) > 0.05)).toBe(true);
      expect(body.shape.lumps).toBeGreaterThan(0);
    }
  });

  it("哈雷彗星核的显示半径已缩小，卫星均有贴图", () => {
    const halley = PLANETS.find((p) => p.id === "halley");
    expect(halley.displayRadius).toBeLessThanOrEqual(0.1);
    for (const moon of MOONS) {
      expect(moon.texture, `${moon.id} 缺少贴图`).toBeTruthy();
    }
  });
});
