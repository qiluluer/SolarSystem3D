/**
 * 天文计算核心（纯函数，不依赖 Three.js，可独立单元测试）
 *
 * 坐标约定：输出为 J2000 黄道坐标（x 指向春分点，z 指向黄道北极，y 与之成右手系）。
 * 渲染层再把 (x, y, z)_ecliptic 映射为 three.js 的 (x, z, -y)。
 *
 * 轨道根数采用 JPL「Approximate Positions of the Planets」约定：
 * L 为平黄经，peri 为近日点黄经 ϖ（= 幅角 ω + 升交点黄经 Ω），M = L − ϖ。
 */

export const J2000 = 2_451_545.0;
/** J2000 平黄赤交角（度），用于赤道坐标极点 → 黄道坐标 */
export const OBLIQUITY_DEG = 23.4392911;
const DEG = Math.PI / 180;
const DAYS_PER_CENTURY = 36_525;

/** 儒略日 → 该世纪内经过的儒略世纪数 */
export function centuriesSinceJ2000(jd) {
  return (jd - J2000) / DAYS_PER_CENTURY;
}

/** JS Date → 儒略日（UTC） */
export function dateToJD(date) {
  return date.getTime() / 86_400_000 + 2_440_587.5;
}

/** 儒略日 → 公历日期（Meeus 算法，含时间） */
export function jdToDate(jd) {
  const z = Math.floor(jd + 0.5);
  const f = jd + 0.5 - z;
  let a = z;
  if (z >= 2_299_161) {
    const alpha = Math.floor((z - 1_867_216.25) / 36_524.25);
    a = z + 1 + alpha - Math.floor(alpha / 4);
  }
  const b = a + 1_524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const dayFrac = b - d - Math.floor(30.6001 * e) + f;
  const day = Math.floor(dayFrac);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4_716 : c - 4_715;
  const secOfDay = Math.round((dayFrac - day) * 86_400);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, secOfDay));
}

/**
 * 解开普勒方程 M = E - e·sinE（牛顿迭代）。
 * 初值：E0 = M + e·sinM，对 e < 0.3 收敛极快（本文最偏心轨道为冥王星 e≈0.25）。
 * @returns {number} 偏近点角 E（弧度）
 */
export function solveKepler(M, e, tolerance = 1e-10, maxIter = 12) {
  let m = M % (2 * Math.PI);
  if (m > Math.PI) m -= 2 * Math.PI;
  if (m < -Math.PI) m += 2 * Math.PI;
  let E = m + e * Math.sin(m);
  for (let i = 0; i < maxIter; i++) {
    const dE = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    E -= dE;
    if (Math.abs(dE) < tolerance) break;
  }
  return E;
}

/** 由偏近点角求轨道平面内位置（单位 AU）与真近点角 */
export function positionFromEccentricAnomaly(E, a, e) {
  const xOrb = a * (Math.cos(E) - e);
  const yOrb = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const trueAnomaly = Math.atan2(yOrb, xOrb);
  const radius = Math.hypot(xOrb, yOrb);
  return { xOrb, yOrb, trueAnomaly, radius };
}

/**
 * 轨道平面坐标 → 黄道坐标（运用 ω、i、Ω 三个欧拉旋转）。
 * 注意传入的是近日点幅角 ω = ϖ − Ω，而不是近日点黄经 ϖ。
 * 输入角度单位为度。
 */
export function orbitalPlaneToEcliptic(xOrb, yOrb, argPeriDeg, incDeg, nodeDeg, retrograde = false) {
  const w = argPeriDeg * DEG;
  const i = incDeg * DEG * (retrograde ? -1 : 1);
  const O = nodeDeg * DEG;
  const cosW = Math.cos(w), sinW = Math.sin(w);
  const cosI = Math.cos(i), sinI = Math.sin(i);
  const cosO = Math.cos(O), sinO = Math.sin(O);

  const x1 = xOrb * cosW - yOrb * sinW;
  const y1 = xOrb * sinW + yOrb * cosW;

  const x2 = x1;
  const y2 = y1 * cosI;
  const z2 = y1 * sinI;

  const x = x2 * cosO - y2 * sinO;
  const y = x2 * sinO + y2 * cosO;
  const z = z2;
  return { x, y, z };
}

/**
 * 行星在给定儒略日的轨道状态。
 * @param {object} elements JPL 近似轨道根数（a, e, i, L, peri ϖ, node + rates）。
 *   哈雷彗星这类受行星摄动显著的天体改用 perihelionJD + periodDays 锚定，
 *   保证每个真实近日点时刻都能精确复现。
 * @param {number} jd 儒略日
 * @returns {{ position: {x,y,z}, trueAnomaly: number, radius: number }}
 */
export function planetaryState(elements, jd) {
  const T = centuriesSinceJ2000(jd);
  const r = elements.rates || {};
  const a = elements.a + (r.a || 0) * T;
  const e = elements.e + (r.e || 0) * T;
  const inc = elements.i + (r.i || 0) * T;
  const L = (elements.L ?? 0) + (r.L || 0) * T;
  const peri = elements.peri + (r.peri || 0) * T;
  const node = elements.node + (r.node || 0) * T;

  let M;
  if (elements.perihelionJD != null && elements.periodDays) {
    const cycles = (jd - elements.perihelionJD) / elements.periodDays;
    M = 360 * (cycles - Math.floor(cycles));
    if (M > 180) M -= 360;
  } else {
    M = ((L - peri) % 360 + 540) % 360 - 180;
  }

  const E = solveKepler(M * DEG, e);
  const { xOrb, yOrb, trueAnomaly, radius } = positionFromEccentricAnomaly(E, a, e);
  // JPL 约定 peri 为近日点黄经 ϖ，旋转链需要的是幅角 ω = ϖ − Ω
  const position = orbitalPlaneToEcliptic(xOrb, yOrb, peri - node, inc, node);
  return { position, trueAnomaly, radius };
}

/**
 * 由平近点角直接求状态（卫星轨道用，圆轨道近似时 e=0）。
 */
export function stateFromMeanAnomaly(meanAnomalyRad, a, e, periDeg = 0, incDeg = 0, nodeDeg = 0, retrograde = false) {
  const E = solveKepler(meanAnomalyRad, e);
  const { xOrb, yOrb, trueAnomaly, radius } = positionFromEccentricAnomaly(E, a, e);
  const position = orbitalPlaneToEcliptic(xOrb, yOrb, periDeg, incDeg, nodeDeg, retrograde);
  return { position, trueAnomaly, radius };
}

/**
 * 采样一整个轨道周期的闭合折线（用于绘制轨道线），返回黄道坐标数组。
 * @param {number} samples 采样点数
 */
export function sampleOrbit(elements, jd, samples = 512) {
  const T = centuriesSinceJ2000(jd);
  const r = elements.rates || {};
  const a = elements.a + (r.a || 0) * T;
  const e = elements.e + (r.e || 0) * T;
  const inc = elements.i + (r.i || 0) * T;
  const peri = elements.peri + (r.peri || 0) * T;
  const node = elements.node + (r.node || 0) * T;
  const pts = [];
  for (let k = 0; k < samples; k++) {
    const E = (k / samples) * 2 * Math.PI;
    const { xOrb, yOrb } = positionFromEccentricAnomaly(E, a, e);
    pts.push(orbitalPlaneToEcliptic(xOrb, yOrb, peri - node, inc, node));
  }
  return pts;
}

/** 自转角（弧度，长期累加）：rotationHours 为负表示逆行 */
export function spinAngle(jd, rotationHours) {
  const rotations = ((jd - J2000) * 24) / rotationHours;
  return rotations * 2 * Math.PI;
}

/**
 * IAU 自转角 W：绕物理自转轴、右手正向，W = W0 + rate·(JD − J2000)。
 * @param {object} spin { w0Deg, rateDegPerDay }
 * @returns {number} [0, 2π)
 */
export function iauSpinAngle(jd, spin) {
  return norm2pi(deg2rad(spin.w0Deg + spin.rateDegPerDay * (jd - J2000)));
}

/**
 * 赤道坐标极点（RA/Dec，度）→ J2000 黄道单位向量。
 * 用于把天体的真实自转轴方向带入场景，保证季节/极昼与真实日期一致。
 */
export function equatorialPoleToEcliptic(raDeg, decDeg) {
  const ra = raDeg * DEG;
  const dec = decDeg * DEG;
  const eps = OBLIQUITY_DEG * DEG;
  const xEq = Math.cos(dec) * Math.cos(ra);
  const yEq = Math.cos(dec) * Math.sin(ra);
  const zEq = Math.sin(dec);
  return {
    x: xEq,
    y: yEq * Math.cos(eps) + zEq * Math.sin(eps),
    z: -yEq * Math.sin(eps) + zEq * Math.cos(eps),
  };
}

/** 黄道坐标 → 场景坐标（与渲染层的 (x, z, -y) 映射一致） */
export function eclipticToScene({ x, y, z }) {
  return { x, y: z, z: -y };
}

/**
 * 天体自转轴在场景坐标中的单位向量：
 * 优先使用 IAU 极点（真实指向）；缺少极点数据时按 obliquityDeg 朝黄经 90° 倾斜。
 */
export function spinAxisScene(data) {
  if (data.spin && Number.isFinite(data.spin.poleRA)) {
    return eclipticToScene(equatorialPoleToEcliptic(data.spin.poleRA, data.spin.poleDec));
  }
  const tilt = deg2rad(data.obliquityDeg || 0);
  return eclipticToScene({ x: 0, y: Math.sin(tilt), z: Math.cos(tilt) });
}

/**
 * 月球地心黄道位置（Meeus《天文算法》第 47 章截断 ELP 序列，黄经误差约 0.02°）。
 * @returns {{ lambdaRad: number, betaRad: number, distanceKm: number }}
 */
export function moonEclipticState(jd) {
  const d = jd - J2000;
  const sin = (deg) => Math.sin(deg * DEG);
  const Lp = 218.3164477 + 13.17639648 * d;
  const D = 297.8501921 + 12.19074912 * d;
  const M = 357.5291092 + 0.98560028 * d;
  const Mp = 134.9633964 + 13.06499295 * d;
  const F = 93.272095 + 13.22935024 * d;

  const lambda = Lp
    + 6.288774 * sin(Mp)
    + 1.274027 * sin(2 * D - Mp)
    + 0.658314 * sin(2 * D)
    + 0.213618 * sin(2 * Mp)
    - 0.185116 * sin(M)
    - 0.114332 * sin(2 * F)
    + 0.058793 * sin(2 * D - 2 * Mp)
    + 0.057066 * sin(2 * D - M - Mp)
    + 0.053322 * sin(2 * D + Mp)
    + 0.045758 * sin(2 * D - M)
    - 0.040923 * sin(M - Mp)
    - 0.03472 * sin(D)
    - 0.030383 * sin(M + Mp)
    + 0.015327 * sin(2 * D - 2 * F)
    - 0.012528 * sin(Mp + 2 * F)
    + 0.01098 * sin(Mp - 2 * F)
    + 0.010675 * sin(4 * D - Mp)
    + 0.010034 * sin(3 * Mp)
    + 0.008548 * sin(4 * D - 2 * Mp);

  const beta = 5.128122 * sin(F)
    + 0.280602 * sin(Mp + F)
    + 0.277693 * sin(Mp - F)
    + 0.173237 * sin(2 * D - F)
    + 0.055413 * sin(2 * D - Mp + F)
    + 0.046271 * sin(2 * D - Mp - F)
    + 0.032573 * sin(2 * D + F)
    + 0.017198 * sin(2 * Mp + F)
    + 0.009266 * sin(2 * D + Mp - F)
    + 0.008822 * sin(2 * Mp - F)
    + 0.008216 * sin(2 * D - M - F)
    + 0.004324 * sin(2 * D - 2 * Mp - F)
    + 0.0042 * sin(2 * D + Mp + F)
    - 0.003359 * sin(2 * D + M - F);

  const distanceKm = 385000.56
    - 20905.355 * Math.cos(Mp * DEG)
    - 3699.111 * Math.cos((2 * D - Mp) * DEG)
    - 2955.968 * Math.cos(2 * D * DEG)
    - 569.925 * Math.cos(2 * Mp * DEG)
    + 246.158 * Math.cos((2 * D - 2 * Mp) * DEG)
    - 204.586 * Math.cos((2 * D - M - Mp) * DEG)
    - 170.733 * Math.cos((2 * D + Mp) * DEG)
    - 152.137 * Math.cos((2 * D - M) * DEG)
    - 129.62 * Math.cos((M - Mp) * DEG)
    + 108.743 * Math.cos(D * DEG)
    + 104.755 * Math.cos((M + Mp) * DEG);

  return {
    lambdaRad: norm2pi(lambda * DEG),
    betaRad: beta * DEG,
    distanceKm,
  };
}

/**
 * 环带粒子的公转相位：绝对天数直接代入双精度计算并取模，
 * 避免在着色器里用 float32 长时间累加导致高速快进时丢精度。
 * @param {number} angle0Rad 初始相位（弧度）
 * @param {number} days 自 J2000 起的绝对天数
 * @param {number} angularSpeedRadPerDay 开普勒角速度（弧度/天）
 */
export function wrappedOrbitPhase(angle0Rad, days, angularSpeedRadPerDay) {
  return norm2pi(angle0Rad + days * angularSpeedRadPerDay);
}

export const deg2rad = (d) => d * DEG;
export const norm2pi = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
