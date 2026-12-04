/**
 * 显示比例函数（把真实天文尺度映射到可交互的屏幕尺度）
 *
 * 真实距离模式下 1 AU = 25 单位线性缩放；
 * 视觉压缩模式使用 34 · AU^0.53 的非线性映射——
 * 内行星间距更舒展、外行星被更强地压缩，既保留“越远越慢、越远越疏”的直觉，
 * 又让海王星（30 AU）与柯伊伯带（50 AU）留在一次视野附近。
 */

/** 真实距离模式的比例尺 */
export const AU_SCALE = 25;
/** 视觉压缩模式的比例尺与指数 */
export const VISUAL_AU_SCALE = 34;
export const DIST_EXPONENT = 0.53;

/** 行星本体显示半径缩放：视觉模式夸张，真实模式相对收敛 */
export const SIZE_FACTOR = { visual: 1, true: 0.4 };

/** 行星轨道半径（场景单位） */
export function orbitUnits(au, mode = "visual") {
  if (mode === "true") return AU_SCALE * au;
  return VISUAL_AU_SCALE * Math.pow(au, DIST_EXPONENT);
}

/**
 * 卫星轨道显示半径（场景单位）：
 * 为避免小卫星被母星“吞掉”，以母星显示半径为单位做对数压缩，
 * 保留卫星轨道半径真实大小的排序关系。
 * 基底与对数系数较行星距离更紧凑，避免月球轨道越过金星轨道。
 */
export function satelliteOrbitUnits(orbitKm, parentRadiusKm, parentDisplayRadius) {
  const ratio = orbitKm / parentRadiusKm;
  return parentDisplayRadius * (1.95 + 0.4 * Math.log(ratio));
}

/** 卫星本体显示半径：视觉模式直接用 displayRadius，真实模式统一按比例收缩 */
export function bodyRadius(displayRadius, mode = "visual") {
  return displayRadius * SIZE_FACTOR[mode];
}

/** 小行星/柯伊伯带粒子的径向映射 */
export function beltRadiusUnits(au, mode = "visual") {
  return orbitUnits(au, mode);
}

/** 把点大小（像素）按距离衰减，保证远处粒子不过分刺眼 */
export function attenuatedPointSize(base, distance, sizeFactor) {
  return Math.min(base * 22, Math.max(base * 1.5, (base * sizeFactor * 900) / Math.max(distance, 1)));
}
