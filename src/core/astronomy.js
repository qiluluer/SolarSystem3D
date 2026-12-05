/**
 * 天文计算核心（纯函数，不依赖 Three.js，可独立单元测试）
 *
 * 坐标约定：输出为 J2000 黄道坐标（x 指向春分点，z 指向黄道北极，y 与之成右手系）。
 * 渲染层再把 (x, y, z)_ecliptic 映射为 three.js 的 (x, z, -y)。
 */

export const J2000 = 2_451_545.0;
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
 * 注意第一个角是**近日点幅角** ω（从升交点量起），不是近日点黄经 ϖ = Ω + ω。
 * 输入角度单位为度。
 */
export function orbitalPlaneToEcliptic(xOrb, yOrb, periDeg, incDeg, nodeDeg, retrograde = false) {
  const w = periDeg * DEG;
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
 * @param {object} elements JPL 近似轨道根数（a, e, i, L, peri, node + rates）
 * @param {number} jd 儒略日
 * @returns {{ position: {x,y,z}, trueAnomaly: number, radius: number }}
 */
export function planetaryState(elements, jd) {
  const T = centuriesSinceJ2000(jd);
  const r = elements.rates || {};
  const a = elements.a + (r.a || 0) * T;
  const e = elements.e + (r.e || 0) * T;
  const inc = elements.i + (r.i || 0) * T;
  const L = elements.L + (r.L || 0) * T;
  const peri = elements.peri + (r.peri || 0) * T;
  const node = elements.node + (r.node || 0) * T;

  const M = ((L - peri) % 360 + 540) % 360 - 180;
  const E = solveKepler(M * DEG, e);
  const { xOrb, yOrb, trueAnomaly, radius } = positionFromEccentricAnomaly(E, a, e);
  // JPL 表给的是近日点黄经 ϖ，旋转要用近日点幅角 ω = ϖ − Ω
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

/**
 * 卫星公转角（弧度）：epochDeg 为 J2000 时刻的平黄经/平经度，periodDays 为恒星周期。
 * 圆轨道近似，逆行卫星角度递减。
 */
export function satelliteAngle(jd, periodDays, epochDeg = 0, retrograde = false) {
  const dir = retrograde ? -1 : 1;
  return epochDeg * DEG + (dir * 2 * Math.PI * (jd - J2000)) / periodDays;
}

/** 自转角（弧度，长期累加）：rotationHours 为负表示逆行 */
export function spinAngle(jd, rotationHours) {
  const rotations = ((jd - J2000) * 24) / rotationHours;
  return rotations * 2 * Math.PI;
}

/**
 * 自转轴北极的黄道坐标单位向量。
 * obliquityDeg 为倾角（> 90° 表示逆向自转），poleLonDeg 为北极向黄道面投影的黄经。
 */
export function poleVector(obliquityDeg, poleLonDeg = 180) {
  const t = obliquityDeg * DEG;
  const l = poleLonDeg * DEG;
  return { x: Math.sin(t) * Math.cos(l), y: Math.sin(t) * Math.sin(l), z: Math.cos(t) };
}

export const deg2rad = (d) => d * DEG;
export const norm2pi = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
