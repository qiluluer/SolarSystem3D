import { describe, it, expect } from "vitest";
import {
  J2000,
  dateToJD,
  jdToDate,
  solveKepler,
  norm2pi,
  planetaryState,
  stateFromMeanAnomaly,
  sampleOrbit,
  spinAngle,
  poleVector,
  satelliteAngle,
} from "../src/core/astronomy.js";
import { PLANETS, MOONS } from "../src/data/bodies.js";

const DEG = Math.PI / 180;

describe("儒略日换算", () => {
  it("J2000 对应 2000-01-01 12:00 UTC", () => {
    expect(J2000).toBe(2451545.0);
    const date = jdToDate(J2000);
    expect(date.toISOString()).toBe("2000-01-01T12:00:00.000Z");
  });

  it("dateToJD 与 jdToDate 往返一致", () => {
    const samples = [
      new Date("2000-01-01T12:00:00Z"),
      new Date("2026-12-04T00:00:00Z"),
      new Date("2035-06-15T06:30:00Z"),
    ];
    for (const date of samples) {
      const jd = dateToJD(date);
      const round = jdToDate(jd);
      expect(Math.abs(round.getTime() - date.getTime())).toBeLessThan(1000);
    }
  });

  it("每过一天 JD 增加 1", () => {
    const d1 = new Date("2026-01-01T00:00:00Z");
    const d2 = new Date("2026-01-02T00:00:00Z");
    expect(dateToJD(d2) - dateToJD(d1)).toBeCloseTo(1, 10);
  });
});

describe("开普勒方程求解", () => {
  it("圆轨道（e=0）时 E 等于 M", () => {
    for (const M of [0, 0.5, -1.2, 3.1]) {
      expect(solveKepler(M, 0)).toBeCloseTo(M, 12);
    }
  });

  it("残差 E - e·sinE - M 收敛到 1e-9 以内", () => {
    const cases = [
      [0.1, 0.0167],
      [1.5, 0.2056],
      [Math.PI, 0.2488],
      [5.8, 0.967],
    ];
    // 开普勒方程在 M 上以 2π 为周期，残差按最小角差比较
    const angularResidual = (M, e, E) => {
      const d = norm2pi(E - e * Math.sin(E) - M);
      return Math.min(d, 2 * Math.PI - d);
    };
    for (const [M, e] of cases) {
      const E = solveKepler(M, e);
      expect(angularResidual(M, e, E)).toBeLessThan(1e-9);
    }
  });

  it("大偏心率（e=0.967 哈雷型）仍能在迭代上限内收敛", () => {
    const e = 0.967;
    const E = solveKepler(0.02, e);
    expect(Number.isFinite(E)).toBe(true);
    expect(Math.abs(E - e * Math.sin(E) - 0.02)).toBeLessThan(1e-8);
  });
});

describe("行星轨道状态", () => {
  const earth = PLANETS.find((p) => p.id === "earth");
  const mercury = PLANETS.find((p) => p.id === "mercury");

  it("地球在 J2000 的日心距离接近近日点 0.983 AU", () => {
    const { radius } = planetaryState(earth.elements, J2000);
    expect(radius).toBeGreaterThan(0.98);
    expect(radius).toBeLessThan(1.005);
  });

  it("水星在 J2000 处于远日点附近（约 0.466 AU）", () => {
    const { radius } = planetaryState(mercury.elements, J2000);
    expect(radius).toBeGreaterThan(0.44);
    expect(radius).toBeLessThan(0.475);
  });

  it("所有行星、矮行星在 1900—2100 年范围内位置有限", () => {
    for (const body of PLANETS) {
      for (let year = 1900; year <= 2100; year += 20) {
        const jd = dateToJD(new Date(Date.UTC(year, 0, 1)));
        const { position, radius } = planetaryState(body.elements, jd);
        expect(Number.isFinite(position.x)).toBe(true);
        expect(Number.isFinite(position.y)).toBe(true);
        expect(Number.isFinite(position.z)).toBe(true);
        expect(radius).toBeGreaterThan(0);
        expect(radius).toBeLessThan(120);
      }
    }
  });

  it("哈雷彗星在 1986 年近日点附近接近 0.6 AU，且始终位于 q—Q 之间", () => {
    const halley = PLANETS.find((p) => p.id === "halley");
    const { a, e } = halley.elements;
    const jd1986 = dateToJD(new Date(Date.UTC(1986, 1, 9)));
    const atPerihelion = planetaryState(halley.elements, jd1986);
    expect(atPerihelion.radius).toBeLessThan(a * (1 - e) + 0.6);
    for (const year of [1910, 1986, 2026, 2061, 2100]) {
      const jd = dateToJD(new Date(Date.UTC(year, 6, 1)));
      const { radius } = planetaryState(halley.elements, jd);
      expect(radius).toBeGreaterThanOrEqual(a * (1 - e) - 1e-6);
      expect(radius).toBeLessThanOrEqual(a * (1 + e) + 1e-6);
    }
  });

  it("输出满足开普勒轨道能量约束（r 在近日点与远日点之间）", () => {
    const jd = dateToJD(new Date("2026-12-04T00:00:00Z"));
    for (const body of PLANETS) {
      const { radius } = planetaryState(body.elements, jd);
      const { a, e } = body.elements;
      expect(radius).toBeGreaterThanOrEqual(a * (1 - e) - 1e-6);
      expect(radius).toBeLessThanOrEqual(a * (1 + e) + 1e-6);
    }
  });
});

describe("卫星轨道与自转", () => {
  it("圆轨道近似下半径等于给定半长轴", () => {
    const { radius } = stateFromMeanAnomaly(1.234, 2.77, 0);
    expect(radius).toBeCloseTo(2.77, 12);
  });

  it("采样轨道点全部有限且满足远近日点范围", () => {
    for (const body of PLANETS.slice(0, 4)) {
      const pts = sampleOrbit(body.elements, J2000, 128);
      expect(pts).toHaveLength(128);
      for (const p of pts) {
        const r = Math.hypot(p.x, p.y, p.z);
        expect(Number.isFinite(r)).toBe(true);
        const { a, e } = body.elements;
        expect(r).toBeGreaterThanOrEqual(a * (1 - e) - 1e-6);
        expect(r).toBeLessThanOrEqual(a * (1 + e) + 1e-6);
      }
    }
  });

  it("自转角速率正确：24 小时自转一圈", () => {
    const angle = spinAngle(J2000 + 1, 24) - spinAngle(J2000, 24);
    expect(angle).toBeCloseTo(2 * Math.PI, 10);
    const halfDay = spinAngle(J2000 + 0.5, 24) - spinAngle(J2000, 24);
    expect(halfDay).toBeCloseTo(Math.PI, 10);
  });

  it("月球轨道周期远小于地球公转周期", () => {
    const moon = MOONS.find((m) => m.id === "moon");
    expect(moon.periodDays).toBeLessThan(30);
    expect(moon.parent).toBe("earth");
  });
});

describe("轨道方向（不只是距离）", () => {
  const byId = (id) => PLANETS.find((p) => p.id === id);
  const lonDeg = (p) => ((Math.atan2(p.y, p.x) / DEG) % 360 + 360) % 360;
  const angDiff = (a, b) => {
    const d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
  };

  // 冲日：外行星与地球位于太阳同一侧、日心黄经相同
  it.each([
    ["mars", "2025-01-16"],
    ["jupiter", "2026-01-10"],
    ["saturn", "2025-09-21"],
    ["uranus", "2025-11-21"],
    ["neptune", "2025-09-23"],
  ])("%s 在 %s 冲日时与地球日心黄经相差 < 2°", (id, day) => {
    const jd = dateToJD(new Date(`${day}T00:00:00Z`));
    const earth = planetaryState(byId("earth").elements, jd).position;
    const planet = planetaryState(byId(id).elements, jd).position;
    expect(angDiff(lonDeg(earth), lonDeg(planet))).toBeLessThan(2);
  });

  it("过近日点（M = 0）时日心黄经等于近日点黄经 ϖ（低倾角天体）", () => {
    for (const body of PLANETS.filter((p) => p.elements.i < 11)) {
      const el = body.elements;
      const rate = el.rates.L - el.rates.peri;
      const jd = J2000 + ((el.peri - el.L) / rate) * 36_525;
      const { position, radius } = planetaryState(el, jd);
      expect(radius).toBeCloseTo(el.a * (1 - el.e), 2);
      expect(angDiff(lonDeg(position), el.peri)).toBeLessThan(1.5);
    }
  });

  it("轨道线采样点 0（E = 0）位于近日点黄经方向", () => {
    for (const body of PLANETS.filter((p) => p.elements.i < 11)) {
      const [p0] = sampleOrbit(body.elements, J2000, 8);
      expect(angDiff(lonDeg(p0), body.elements.peri)).toBeLessThan(1.5);
    }
  });
});

describe("自转轴方向与月相", () => {
  const byId = (id) => PLANETS.find((p) => p.id === id);
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const unit = (p) => {
    const r = Math.hypot(p.x, p.y, p.z);
    return { x: p.x / r, y: p.y / r, z: p.z / r };
  };

  it("地球北极在 6 月夏至最偏向太阳、12 月冬至最背离太阳", () => {
    const earth = byId("earth");
    const pole = poleVector(earth.obliquityDeg, earth.poleLonDeg);
    const sunDir = (day) => {
      const p = unit(planetaryState(earth.elements, dateToJD(new Date(`${day}T00:00:00Z`))).position);
      return { x: -p.x, y: -p.y, z: -p.z };
    };
    const sin23 = Math.sin(23.44 * DEG);
    expect(dot(pole, sunDir("2025-06-21"))).toBeCloseTo(sin23, 2);
    expect(dot(pole, sunDir("2025-12-21"))).toBeCloseTo(-sin23, 2);
    expect(Math.abs(dot(pole, sunDir("2025-03-20")))).toBeLessThan(0.01);
  });

  it("土星 2025 年 5 月环面穿越：太阳几乎位于土星赤道面内", () => {
    const saturn = byId("saturn");
    const pole = poleVector(saturn.obliquityDeg, saturn.poleLonDeg);
    const p = unit(planetaryState(saturn.elements, dateToJD(new Date("2025-05-06T00:00:00Z"))).position);
    expect(Math.abs(dot(pole, p))).toBeLessThan(Math.sin(1 * DEG));
  });

  it("月相与真实日期一致：2025-01-29 新月、2025-02-12 满月", () => {
    const moon = MOONS.find((m) => m.id === "moon");
    const elong = (iso) => {
      const jd = dateToJD(new Date(iso));
      const earth = planetaryState(byId("earth").elements, jd).position;
      const sunLon = Math.atan2(-earth.y, -earth.x);
      const moonLon = satelliteAngle(jd, moon.periodDays, moon.epochLonDeg);
      const d = Math.abs(norm2pi(moonLon - sunLon)) / DEG;
      return d > 180 ? 360 - d : d;
    };
    // 平黄经不含中心差（≤ 6.3°），留 8° 余量
    expect(elong("2025-01-29T12:36:00Z")).toBeLessThan(8);
    expect(elong("2025-02-12T13:53:00Z")).toBeGreaterThan(172);
  });

  it("逆行卫星公转角随时间递减", () => {
    expect(satelliteAngle(J2000 + 1, 5.877, 0, true)).toBeLessThan(0);
    expect(satelliteAngle(J2000 + 1, 5.877, 0, false)).toBeGreaterThan(0);
  });
});
