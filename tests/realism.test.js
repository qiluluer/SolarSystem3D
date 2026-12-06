import { describe, it, expect } from "vitest";
import {
  J2000,
  dateToJD,
  planetaryState,
  sampleOrbit,
  moonEclipticState,
  equatorialPoleToEcliptic,
  spinAxisScene,
  iauSpinAngle,
  wrappedOrbitPhase,
  norm2pi,
} from "../src/core/astronomy.js";
import { PLANETS } from "../src/data/bodies.js";

const DEG = Math.PI / 180;
const angularDiff = (a, b) => {
  const d = norm2pi(a - b);
  return Math.min(d, 2 * Math.PI - d);
};
const findBody = (id) => PLANETS.find((p) => p.id === id);

describe("轨道约定与近日点方向", () => {
  it("行星近日点方向等于 JPL 近日点黄经 ϖ（而非幅角 ω）", () => {
    for (const id of ["mercury", "mars", "jupiter"]) {
      const body = findBody(id);
      const pts = sampleOrbit(body.elements, J2000, 4096);
      let min = null;
      for (const p of pts) {
        const r = Math.hypot(p.x, p.y, p.z);
        if (!min || r < min.r) min = { r, lon: norm2pi(Math.atan2(p.y, p.x)) };
      }
      const expected = norm2pi(body.elements.peri * DEG);
      expect(angularDiff(min.lon, expected), `${id} 近日点黄经`).toBeLessThan(0.5 * DEG);
    }
  });

  it("谷神星与其它天体同约定：ϖ = ω + Ω，且 2027-07-11 到达近日点", () => {
    const ceres = findBody("ceres");
    const { peri, node, a, e } = ceres.elements;
    // JPL SBDB：ω = 73.6°、Ω = 80.3°
    expect(peri).toBeCloseTo(153.9, 1);
    expect(peri - node).toBeCloseTo(73.6, 0);

    const q = a * (1 - e);
    const jd = dateToJD(new Date("2027-07-11T00:00:00Z"));
    const { radius } = planetaryState(ceres.elements, jd);
    expect(radius).toBeLessThan(q + 0.01);
  });
});

describe("真实自转轴与季节", () => {
  const earth = findBody("earth");
  const earthPole = equatorialPoleToEcliptic(0, 90);

  const subsolarLatitudeDeg = (jd) => {
    const { position } = planetaryState(earth.elements, jd);
    const len = Math.hypot(position.x, position.y, position.z);
    const sun = { x: -position.x / len, y: -position.y / len, z: -position.z / len };
    const dot = sun.x * earthPole.x + sun.y * earthPole.y + sun.z * earthPole.z;
    return Math.asin(Math.max(-1, Math.min(1, dot))) / DEG;
  };

  it("地球夏至在 6 月、冬至在 12 月", () => {
    const june = subsolarLatitudeDeg(dateToJD(new Date("2026-06-21T08:00:00Z")));
    const december = subsolarLatitudeDeg(dateToJD(new Date("2026-12-21T08:00:00Z")));
    expect(june).toBeCloseTo(23.44, 0);
    expect(december).toBeCloseTo(-23.44, 0);

    let best = { lat: -90, month: 0 };
    let worst = { lat: 90, month: 0 };
    for (let d = new Date("2026-01-01T12:00:00Z"); d.getUTCFullYear() === 2026; d.setUTCDate(d.getUTCDate() + 1)) {
      const lat = subsolarLatitudeDeg(dateToJD(d));
      if (lat > best.lat) best = { lat, month: d.getUTCMonth() };
      if (lat < worst.lat) worst = { lat, month: d.getUTCMonth() };
    }
    expect(best.month).toBe(5); // 6 月
    expect(worst.month).toBe(11); // 12 月
  });

  it("IAU 极点给出正确的转轴指向与自转方向", () => {
    const earthAxis = spinAxisScene(earth);
    expect(Math.asin(earthAxis.y) / DEG).toBeCloseTo(66.56, 1);

    const venus = findBody("venus");
    const venusAxis = spinAxisScene(venus);
    // 金星自转轴几乎指向黄道南方（逆行），自转速率取正值
    expect(Math.asin(venusAxis.y) / DEG).toBeLessThan(-85);
    expect(venus.spin.rateDegPerDay).toBeGreaterThan(0);

    const uranus = findBody("uranus");
    const uranusAxis = spinAxisScene(uranus);
    // 天王星自转轴接近黄道面（“躺着转”）
    expect(Math.abs(Math.asin(uranusAxis.y) / DEG)).toBeLessThan(12);

    const expected = norm2pi(earth.spin.w0Deg * DEG);
    expect(angularDiff(iauSpinAngle(J2000, earth.spin), expected)).toBeLessThan(1e-9);
  });
});

describe("月球历表与月相", () => {
  it("Meeus 47.a：1992-04-12 0h TD 月黄经/黄纬/距离", () => {
    const { lambdaRad, betaRad, distanceKm } = moonEclipticState(2448724.5);
    expect(Math.abs(norm2pi(lambdaRad) / DEG - 133.1627)).toBeLessThan(0.05);
    expect(Math.abs(betaRad / DEG - -3.2291)).toBeLessThan(0.02);
    expect(Math.abs(distanceKm - 368409.7)).toBeLessThan(80);
  });

  it("月相与日期关联：2024-04-08 日食时刻日月黄经几乎重合", () => {
    const earth = findBody("earth");
    const jd = dateToJD(new Date("2024-04-08T18:21:00Z"));
    const { position } = planetaryState(earth.elements, jd);
    const sunLon = Math.atan2(-position.y, -position.x);
    const { lambdaRad } = moonEclipticState(jd);
    const elongation = angularDiff(lambdaRad, sunLon);
    expect(elongation / DEG).toBeLessThan(1);
  });

  it("朔望月周期约 29.53 天：一个月后相位复原", () => {
    const jd = dateToJD(new Date("2024-04-08T18:21:00Z"));
    const before = moonEclipticState(jd).lambdaRad;
    const after = moonEclipticState(jd + 29.53).lambdaRad;
    const earth = findBody("earth");
    const sunLon = (t) => {
      const { position } = planetaryState(earth.elements, t);
      return Math.atan2(-position.y, -position.x);
    };
    const phaseDiff = angularDiff(after - sunLon(jd + 29.53), before - sunLon(jd));
    // 真实朔望月长度逐月波动约 ±0.3 天，对应相位偏差可达数度
    expect(phaseDiff / DEG).toBeLessThan(5);
  });
});

describe("哈雷彗星近日点时刻", () => {
  const halley = findBody("halley");
  const { a, e } = halley.elements;
  const q = a * (1 - e);

  it("1986-02-09 与 2061-07-28 两次近日点时刻位置正确", () => {
    for (const iso of ["1986-02-09T11:00:00Z", "2061-07-28T00:00:00Z"]) {
      const { radius } = planetaryState(halley.elements, dateToJD(new Date(iso)));
      expect(radius).toBeLessThan(q + 0.001);
    }
  });

  it("按周期平移整数倍后仍精确回到近日点", () => {
    const jd0 = halley.elements.perihelionJD;
    for (const n of [1, 2, 3]) {
      const { radius } = planetaryState(halley.elements, jd0 + n * halley.elements.periodDays);
      expect(radius).toBeLessThan(q + 1e-6);
    }
  });
});

describe("环带时间精度", () => {
  it("长时间高速快进后相位仍按周期精确推进", () => {
    const periodDays = 365.25 * Math.pow(2.7, 1.5);
    const omega = (2 * Math.PI) / periodDays;
    const days = 1.234e8; // 约 34 万年
    const p1 = wrappedOrbitPhase(0.6, days, omega);
    const p2 = wrappedOrbitPhase(0.6, days + 7 * periodDays, omega);
    expect(p1).toBeGreaterThanOrEqual(0);
    expect(p1).toBeLessThan(2 * Math.PI);
    expect(angularDiff(p1, p2)).toBeLessThan(1e-9);
  });
});
