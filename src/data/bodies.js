/**
 * 太阳系数据表（单位：km / AU / 天 / 小时 / 度）
 *
 * 轨道根数统一采用 JPL 约定：L 为平黄经，peri 为近日点黄经 ϖ（= 幅角 ω + 升交点 Ω），
 * M = L − ϖ。行星数据来自 NASA JPL "Approximate Positions of the Planets"
 * （J2000 历元，1800–2050 年精度约 10 角分）；矮行星等采用 JPL SBDB 历元根数换算到 J2000。
 * 谷神星同样换算为 ϖ = 73.6° + 80.3° = 153.9°，与其它天体约定一致。
 * 哈雷彗星受行星摄动显著，用两次真实近日点（1986-02-09、2061-07-28）锚定平近点角。
 *
 * spin：IAU 自转要素——物理自转轴极点（赤道坐标 RA/Dec）与赤道自转角
 * W = W0 + rate·(JD − J2000)（度/天，绕该极点右手正向）。金星使用逆行自转极
 * （IAU 北天极的对跖点），因此其速率取正值即为真实逆行方向。
 * 半径、自转周期、轨道半长轴等物理量来源：NASA Planetary Fact Sheet / IAU WGCCRE。
 * 卫星轨道取平均圆轨道近似，周期为真实恒星周期；轨道面默认跟随母星赤道面。
 */

export const AU_KM = 149_597_870.7;
export const J2000 = 2_451_545.0;

/** shape：不规则天体的三轴比例（相对 displayRadius）与起伏幅度，用于顶点形变 */

export const SUN = {
  id: "sun",
  name: "太阳",
  en: "Sun",
  type: "star",
  radiusKm: 696_340,
  rotationHours: 609.12,
  obliquityDeg: 7.25,
  spin: { poleRA: 286.13, poleDec: 63.87, w0Deg: 84.176, rateDegPerDay: 14.1844 },
  displayRadius: 5.2,
  texture: "sun",
  color: "#ffcf6b",
  desc: "太阳系的绝对中心，占太阳系总质量的 99.86%。核心每秒把约 6 亿吨氢聚变成氦，为八大行星提供光与热。",
  extra: [
    ["表面温度", "约 5,500 °C"],
    ["核心温度", "约 1,500 万 °C"],
  ],
};

export const PLANETS = [
  {
    id: "mercury",
    name: "水星",
    en: "Mercury",
    type: "planet",
    radiusKm: 2_439.7,
    rotationHours: 1_407.6,
    obliquityDeg: 0.034,
    spin: { poleRA: 281.0103, poleDec: 61.4155, w0Deg: 329.5988, rateDegPerDay: 6.1385108 },
    displayRadius: 0.42,
    texture: "mercury",
    color: "#b8a698",
    elements: {
      a: 0.38709927, e: 0.20563593, i: 7.00497902,
      L: 252.2503235, peri: 77.45779628, node: 48.33076593,
      rates: { a: 0.00000037, e: 0.00001906, i: -0.00594749, L: 149472.67411175, peri: 0.16047689, node: -0.12534081 },
    },
    desc: "离太阳最近、公转最快的行星。几乎没有大气，昼夜温差超过 600 °C，表面布满陨石坑。",
    extra: [
      ["卫星数量", "0 颗"],
      ["轨道半长轴", "0.387 AU"],
    ],
  },
  {
    id: "venus",
    name: "金星",
    en: "Venus",
    type: "planet",
    radiusKm: 6_051.8,
    rotationHours: 5_832.5,
    obliquityDeg: 177.4,
    // IAU 北天极为 (272.76°, +67.16°)、W = 160.20° − 1.4813688°/d；
    // 取对跖点作为物理自转轴并翻转 W 符号，得到真实逆行自转
    spin: { poleRA: 92.76, poleDec: -67.16, w0Deg: 199.8, rateDegPerDay: 1.4813688 },
    displayRadius: 0.8,
    texture: "venus",
    color: "#e8c98a",
    elements: {
      a: 0.72333566, e: 0.00677672, i: 3.39467605,
      L: 181.9790995, peri: 131.60246718, node: 76.67984255,
      rates: { a: 0.0000039, e: -0.00004107, i: -0.0007889, L: 58517.81538729, peri: 0.00268329, node: -0.27769418 },
    },
    desc: "地球的“姐妹星”，却被 92 倍大气压的二氧化碳大气笼罩，温室效应让表面高达约 465 °C，并且缓慢逆向自转。",
    extra: [
      ["卫星数量", "0 颗"],
      ["轨道半长轴", "0.723 AU"],
    ],
  },
  {
    id: "earth",
    name: "地球",
    en: "Earth",
    type: "planet",
    radiusKm: 6_371,
    rotationHours: 23.9345,
    obliquityDeg: 23.44,
    // 极点在黄道坐标中位于黄经 90°，使夏至/冬至落在真实的 6 月与 12 月
    spin: { poleRA: 0, poleDec: 90, w0Deg: 190.147, rateDegPerDay: 360.9856235 },
    displayRadius: 0.86,
    texture: "earth",
    color: "#6ea8ff",
    hasClouds: true,
    elements: {
      a: 1.00000261, e: 0.01671123, i: -0.00001531,
      L: 100.46457166, peri: 102.93768193, node: 0,
      rates: { a: 0.00000562, e: -0.00004392, i: -0.01294668, L: 35999.37244981, peri: 0.32327364, node: 0 },
    },
    desc: "目前已知唯一孕育生命的行星。71% 的表面被海洋覆盖，23.4° 的自转轴倾角带来了四季变化。",
    extra: [
      ["卫星数量", "1 颗"],
      ["轨道半长轴", "1.000 AU"],
    ],
  },
  {
    id: "mars",
    name: "火星",
    en: "Mars",
    type: "planet",
    radiusKm: 3_389.5,
    rotationHours: 24.6229,
    obliquityDeg: 25.19,
    spin: { poleRA: 317.681, poleDec: 52.887, w0Deg: 176.63, rateDegPerDay: 350.89198226 },
    displayRadius: 0.58,
    texture: "mars",
    color: "#e07a4f",
    elements: {
      a: 1.52371034, e: 0.0933941, i: 1.84969142,
      L: -4.55343205, peri: -23.94362959, node: 49.55953891,
      rates: { a: 0.00001847, e: 0.00007882, i: -0.00813131, L: 19140.30268499, peri: 0.44441088, node: -0.29257343 },
    },
    desc: "红色源自土壤中的氧化铁。拥有太阳系最高的火山奥林匹斯山（约 22 km），一天只比地球长约 40 分钟。",
    extra: [
      ["卫星数量", "2 颗"],
      ["轨道半长轴", "1.524 AU"],
    ],
  },
  {
    id: "jupiter",
    name: "木星",
    en: "Jupiter",
    type: "planet",
    radiusKm: 69_911,
    rotationHours: 9.925,
    obliquityDeg: 3.13,
    spin: { poleRA: 268.057, poleDec: 64.495, w0Deg: 284.95, rateDegPerDay: 870.536 },
    displayRadius: 2.55,
    texture: "jupiter",
    color: "#d9b38c",
    elements: {
      a: 5.202887, e: 0.04838624, i: 1.30439695,
      L: 34.39644051, peri: 14.72847983, node: 100.47390909,
      rates: { a: -0.00011607, e: -0.00013253, i: -0.00183714, L: 3034.74612775, peri: 0.21252668, node: 0.20469106 },
    },
    desc: "太阳系最大的行星，质量是其余行星总和的 2.5 倍。大红斑是一场持续数百年的巨型风暴，已确认 95 颗卫星。",
    extra: [
      ["卫星数量", "95 颗"],
      ["轨道半长轴", "5.203 AU"],
    ],
  },
  {
    id: "saturn",
    name: "土星",
    en: "Saturn",
    type: "planet",
    radiusKm: 58_232,
    rotationHours: 10.656,
    obliquityDeg: 26.73,
    spin: { poleRA: 40.589, poleDec: 83.537, w0Deg: 38.9, rateDegPerDay: 810.7939024 },
    displayRadius: 2.15,
    texture: "saturn",
    color: "#e6cf9e",
    hasRings: true,
    elements: {
      a: 9.53667594, e: 0.05386179, i: 2.48599187,
      L: 49.95424423, peri: 92.59887831, node: 113.66242448,
      rates: { a: -0.0012506, e: -0.00050991, i: 0.00193609, L: 1222.49362201, peri: -0.41897216, node: -0.28867794 },
    },
    desc: "拥有最壮观的环系——主要由水冰碎块组成，延展约 28 万 km，平均厚度却不足 20 m。2025 年确认卫星 274 颗。",
    extra: [
      ["卫星数量", "274 颗（2025）"],
      ["轨道半长轴", "9.537 AU"],
    ],
  },
  {
    id: "uranus",
    name: "天王星",
    en: "Uranus",
    type: "planet",
    radiusKm: 25_362,
    rotationHours: 17.24,
    obliquityDeg: 97.77,
    // IAU 自转极点在南黄纬约 8°，自转轴几乎躺在轨道面上
    spin: { poleRA: 257.311, poleDec: -15.175, w0Deg: 203.81, rateDegPerDay: 501.1600928 },
    displayRadius: 1.45,
    texture: "uranus",
    color: "#9fd8dd",
    elements: {
      a: 19.18916464, e: 0.04725744, i: 0.77263783,
      L: 313.23810451, peri: 170.9542763, node: 74.01692503,
      rates: { a: -0.00196176, e: -0.00004397, i: -0.00242939, L: 428.48202785, peri: 0.40805281, node: 0.04240589 },
    },
    desc: "自转轴倾斜约 98°，几乎“躺着”公转，因此两极会各自迎来 42 年的极昼与极夜。大气中的甲烷使其呈青蓝色。",
    extra: [
      ["卫星数量", "28 颗"],
      ["轨道半长轴", "19.19 AU"],
    ],
  },
  {
    id: "neptune",
    name: "海王星",
    en: "Neptune",
    type: "planet",
    radiusKm: 24_622,
    rotationHours: 16.11,
    obliquityDeg: 28.32,
    spin: { poleRA: 299.36, poleDec: 43.46, w0Deg: 253.18, rateDegPerDay: 536.3128492 },
    displayRadius: 1.38,
    texture: "neptune",
    color: "#6f8fe8",
    elements: {
      a: 30.06992276, e: 0.00859048, i: 1.77004347,
      L: -55.12002969, peri: 44.96476227, node: 131.78422574,
      rates: { a: 0.00026291, e: 0.00005105, i: 0.00035372, L: 218.45945325, peri: -0.32241464, node: -0.00508664 },
    },
    desc: "距离太阳最远的行星，由数学计算预测后被发现。风速可达约 2,100 km/h，是太阳系中最猛烈的大气。",
    extra: [
      ["卫星数量", "16 颗"],
      ["轨道半长轴", "30.07 AU"],
    ],
  },
  {
    id: "pluto",
    name: "冥王星",
    en: "Pluto",
    type: "dwarf",
    radiusKm: 1_188.3,
    rotationHours: 153.2928,
    obliquityDeg: 122.5,
    spin: { poleRA: 132.993, poleDec: -6.163, w0Deg: 302.695, rateDegPerDay: 56.3625225 },
    displayRadius: 0.34,
    texture: "pluto",
    color: "#cbb9a8",
    elements: {
      a: 39.48211675, e: 0.2488273, i: 17.14001206,
      L: 238.92903833, peri: 224.06891629, node: 110.30393684,
      rates: { a: -0.00031596, e: 0.0000517, i: 0.00004818, L: 145.20780515, peri: -0.04062942, node: -0.01183482 },
    },
    desc: "柯伊伯带中最著名的矮行星，表面覆盖氮冰与甲烷冰，“心形”的斯普特尼克平原是它最醒目的地貌。2006 年被重新划为矮行星。",
    extra: [
      ["卫星数量", "5 颗"],
      ["轨道半长轴", "39.48 AU"],
    ],
  },
  {
    id: "ceres",
    name: "谷神星",
    en: "Ceres",
    type: "dwarf",
    radiusKm: 469.7,
    rotationHours: 9.07417,
    obliquityDeg: 4,
    spin: { poleRA: 291.418, poleDec: 66.764, w0Deg: 170.9, rateDegPerDay: 952.1532 },
    displayRadius: 0.2,
    texture: "ceres",
    color: "#9a938c",
    elements: {
      // 由 JPL SBDB（周期 1681.34 d、2027-07-11 近日点）换算到 J2000，与其它天体同约定：
      // peri = ϖ = ω + Ω = 73.6° + 80.3°，L0 = ϖ + M0
      a: 2.7672, e: 0.0788, i: 10.586,
      L: 161.55, peri: 153.9, node: 80.3,
      rates: { a: 0, e: 0, i: 0, L: 7820.5, peri: 0, node: 0 },
    },
    desc: "小行星带中最大的天体，也是唯一位于内太阳系的矮行星，约占小行星带总质量的三分之一。黎明号发现它表面存在水冰与亮斑。",
    extra: [
      ["类型", "矮行星 / 小行星"],
      ["轨道半长轴", "2.77 AU"],
    ],
  },
  {
    id: "eris",
    name: "阋神星",
    en: "Eris",
    type: "dwarf",
    radiusKm: 1_163,
    rotationHours: 379.2,
    obliquityDeg: 0,
    displayRadius: 0.33,
    texture: "eris",
    color: "#cfd6da",
    elements: {
      a: 67.93394688, e: 0.43823853, i: 43.92582795,
      L: 21.578056, peri: 186.799694, node: 36.00477044,
      rates: { a: 0, e: 0, i: 0, L: 64.29304982, peri: 0, node: 0 },
    },
    desc: "已知质量最大的矮行星，质量约为冥王星的 1.27 倍。它的发现直接促成了 2006 年国际天文学联合会重新定义“行星”。",
    extra: [
      ["远日点", "97.7 AU"],
      ["发现年份", "2005 年"],
    ],
  },
  {
    id: "haumea",
    name: "妊神星",
    en: "Haumea",
    type: "dwarf",
    radiusKm: 780,
    rotationHours: 3.9155,
    obliquityDeg: 0,
    displayRadius: 0.27,
    texture: "haumea",
    shape: { scale: [1.35, 0.67, 0.95], lumps: 0.03, seed: 8.4 },
    color: "#d9d2c6",
    elements: {
      a: 43.06029024, e: 0.19444301, i: 28.20847393,
      L: 192.007688, peri: 2.476603, node: 121.78605613,
      rates: { a: 0, e: 0, i: 0, L: 127.40276965, peri: 0, node: 0 },
    },
    desc: "柯伊伯带中自转最快的矮行星，自转一周仅约 3.9 小时，高速自转把它拉成明显的椭长形，2017 年还发现它拥有环。",
    extra: [
      ["形状", "椭长形，拥有环"],
      ["卫星数量", "2 颗"],
    ],
  },
  {
    id: "makemake",
    name: "鸟神星",
    en: "Makemake",
    type: "dwarf",
    radiusKm: 715,
    rotationHours: 22.83,
    obliquityDeg: 0,
    displayRadius: 0.24,
    texture: "makemake",
    color: "#c9a58f",
    elements: {
      a: 45.57093317, e: 0.158889, i: 29.02785604,
      L: 155.390329, peri: 16.387107, node: 79.29483382,
      rates: { a: 0, e: 0, i: 0, L: 117.02062563, peri: 0, node: 0 },
    },
    desc: "柯伊伯带中第二亮的矮行星，表面覆盖甲烷与乙烷冰，呈温暖的红棕色。2005 年被发现，2016 年确认拥有一颗卫星。",
    extra: [
      ["表面", "甲烷、乙烷冰"],
      ["卫星数量", "1 颗"],
    ],
  },
  {
    id: "vesta",
    name: "灶神星",
    en: "Vesta",
    type: "asteroid",
    radiusKm: 262.7,
    rotationHours: 5.342,
    obliquityDeg: 29,
    displayRadius: 0.16,
    texture: "vesta",
    tint: "#d8cbb8",
    shape: { scale: [1.09, 0.85, 1.06], lumps: 0.045, seed: 6.1 },
    color: "#b0a596",
    elements: {
      a: 2.36136597, e: 0.09020374, i: 7.14392555,
      L: 233.749009, peri: 255.169941, node: 103.70129327,
      rates: { a: 0, e: 0, i: 0, L: 9920.86064867, peri: 0, node: 0 },
    },
    desc: "小行星带第二大天体，约占小行星带总质量的 9%。黎明号发现它的南极有一个巨大的撞击盆地，内部结构与类地行星相似。",
    extra: [
      ["所属区域", "小行星带"],
      ["发现年份", "1807 年"],
    ],
  },
  {
    id: "halley",
    name: "哈雷彗星",
    en: "Halley",
    type: "comet",
    radiusKm: 5.5,
    rotationHours: 52.8,
    obliquityDeg: 0,
    displayRadius: 0.1,
    color: "#9fd4e8",
    shape: { scale: [1.6, 0.86, 1.0], lumps: 0.18, seed: 5.2, waist: 0.24 },
    elements: {
      // 轨道形状取 JPL SBDB；近日点用两次真实通过锚定（1986-02-09 11:00 UT、2061-07-28），
      // 使下一次近日点与真实时间一致，不受平均周期漂移影响
      a: 17.834, e: 0.96714, i: 162.26,
      peri: 169.75, node: 58.42,
      perihelionJD: 2446470.96, periodDays: 27562.54,
      rates: { a: 0, e: 0, i: 0, peri: 0, node: 0 },
    },
    desc: "最著名的短周期彗星，约每 76 年回到太阳附近一次。1986 年探测器首次拍到它 15×8 km 的“花生”状彗核；越靠近太阳，彗发与彗尾越壮观。",
    extra: [
      ["近日点", "0.575 AU"],
      ["远日点", "35.3 AU"],
      ["上次近日点", "1986-02-09"],
      ["下次近日点", "2061-07-28"],
    ],
  },
];

/**
 * 卫星数据。orbitKm 为平均轨道半径，periodDays 为真实恒星周期；
 * 倾斜角取相对母星赤道面（月球相对黄道面）。
 * 潮汐锁定：自转周期 = 公转周期。
 */
export const MOONS = [
  {
    id: "moon", name: "月球", en: "Moon", parent: "earth",
    radiusKm: 1_737.4, orbitKm: 384_400, periodDays: 27.321661,
    displayRadius: 0.24, texture: "moon", color: "#cfcfcf",
    orbitPlane: "ecliptic", ephemeris: "moon",
    desc: "地球唯一的天然卫星，因潮汐锁定永远以同一面朝向地球。它稳定了地球的自转轴，也塑造了潮汐。",
  },
  {
    id: "phobos", name: "火卫一", en: "Phobos", parent: "mars",
    radiusKm: 11.3, orbitKm: 9_376, periodDays: 0.318910,
    displayRadius: 0.085, texture: "phobos", color: "#9a8578",
    shape: { scale: [1.2, 0.82, 0.98], lumps: 0.13, seed: 2.1 },
    desc: "火星内侧的小卫星，形状不规则、布满沟槽，正以约 1.8 cm/年的速度缓慢靠近火星。",
  },
  {
    id: "deimos", name: "火卫二", en: "Deimos", parent: "mars",
    radiusKm: 6.2, orbitKm: 23_463, periodDays: 1.262441,
    displayRadius: 0.07, texture: "deimos", color: "#8f8073",
    shape: { scale: [1.18, 0.87, 0.95], lumps: 0.08, seed: 4.3 },
    desc: "火星的外侧小卫星，直径仅约 12 km，表面覆盖厚厚风化层，外观比火卫一平滑得多。",
  },
  {
    id: "io", name: "木卫一", en: "Io", parent: "jupiter",
    radiusKm: 1_821.6, orbitKm: 421_700, periodDays: 1.769138,
    displayRadius: 0.15, texture: "io", color: "#e8d35a",
    desc: "太阳系火山活动最剧烈的天体：潮汐加热驱动着 400 多座活火山，硫化物让它呈现斑驳的黄色。",
  },
  {
    id: "europa", name: "木卫二", en: "Europa", parent: "jupiter",
    radiusKm: 1_560.8, orbitKm: 671_034, periodDays: 3.551181,
    displayRadius: 0.13, texture: "europa", color: "#d8c8a8",
    desc: "光滑的冰壳下可能藏着一片全球性液态海洋，含水量或为地球海洋的两倍，是寻找地外生命的重点目标。",
  },
  {
    id: "ganymede", name: "木卫三", en: "Ganymede", parent: "jupiter",
    radiusKm: 2_634.1, orbitKm: 1_070_412, periodDays: 7.154553,
    displayRadius: 0.18, texture: "ganymede", color: "#a89880",
    desc: "太阳系最大的卫星，直径超过水星，也是唯一拥有自身磁场的卫星。",
  },
  {
    id: "callisto", name: "木卫四", en: "Callisto", parent: "jupiter",
    radiusKm: 2_410.3, orbitKm: 1_882_709, periodDays: 16.689018,
    displayRadius: 0.165, texture: "callisto", color: "#8d8272",
    desc: "太阳系撞击坑最密集的天体之一，表面数十亿年几乎未被改造，像一本保存完好的早期太阳系史书。",
  },
  {
    id: "titan", name: "土卫六", en: "Titan", parent: "saturn",
    radiusKm: 2_574.7, orbitKm: 1_221_870, periodDays: 15.945421,
    displayRadius: 0.16, texture: "titan", color: "#cca96e",
    desc: "太阳系第二大卫星，拥有比地球更浓密的氮气大气，以及由液态甲烷与乙烷构成的湖泊与河流。",
  },
  {
    id: "enceladus", name: "土卫二", en: "Enceladus", parent: "saturn",
    radiusKm: 252.1, orbitKm: 237_948, periodDays: 1.370218,
    displayRadius: 0.075, texture: "enceladus", color: "#e8f2f5",
    desc: "南极冰裂缝喷出数百公里高的水蒸气羽流，冰壳之下同样藏有海洋，喷发物构成了土星的 E 环。",
  },
  {
    id: "triton", name: "海卫一", en: "Triton", parent: "neptune",
    radiusKm: 1_353.4, orbitKm: 354_759, periodDays: 5.876854,
    displayRadius: 0.12, texture: "triton", color: "#c8d4dd",
    retrograde: true, inclinationDeg: 23,
    desc: "沿逆行轨道绕海王星运行，几乎可以确定是被捕获的柯伊伯带天体；表面有氮气冰火山喷发的痕迹。",
  },
  {
    id: "proteus", name: "海卫八", en: "Proteus", parent: "neptune",
    radiusKm: 210, orbitKm: 117_647, periodDays: 1.122315,
    displayRadius: 0.06, texture: "proteus", color: "#7d7f80",
    shape: { scale: [1.05, 0.97, 0.98], lumps: 0.1, seed: 3.7 },
    desc: "海王星第二大卫星，形状不规则、表面布满撞击坑，是太阳系反射率最低的天体之一。",
  },
  {
    id: "charon", name: "冥卫一", en: "Charon", parent: "pluto",
    radiusKm: 606.0, orbitKm: 19_591, periodDays: 6.387230,
    displayRadius: 0.1, texture: "charon", color: "#b9b6b3",
    desc: "冥王星最大的卫星，直径超过冥王星的一半，两者互相潮汐锁定，常被称为“双矮行星系统”。",
  },
  {
    id: "titania", name: "天卫三", en: "Titania", parent: "uranus",
    radiusKm: 788.9, orbitKm: 435_910, periodDays: 8.705872,
    displayRadius: 0.11, texture: "titania", tint: "#cfc6bc", color: "#b3aaa0",
    desc: "天王星最大的卫星，表面分布着巨大的峡谷与断崖，1986 年由旅行者 2 号首次近距离拍摄。",
  },
  {
    id: "oberon", name: "天卫四", en: "Oberon", parent: "uranus",
    radiusKm: 761.4, orbitKm: 583_520, periodDays: 13.463239,
    displayRadius: 0.105, texture: "oberon", tint: "#cfc6bc", color: "#a89f95",
    desc: "天王星第二大卫星，表面古老且撞击坑密布，部分坑底覆盖着神秘的暗色物质。",
  },
];

export const BELTS = {
  asteroid: {
    id: "asteroid-belt",
    name: "小行星带",
    en: "Asteroid Belt",
    type: "belt",
    auMin: 2.15,
    auMax: 3.3,
    thickness: 0.55,
    count: 4500,
    sizeRange: [0.85, 1.8],
    palette: ["#b9a88f", "#8f7f6f", "#cdbfa9", "#77685c", "#a08e7a"],
    color: "#b8a58b",
    desc: "位于火星与木星轨道之间的岩石与金属碎块带。尽管天体数量以百万计，总质量却仅约为月球的 3%。",
    extra: [
      ["范围", "2.1 – 3.3 AU"],
      ["已编目天体", "超过 130 万颗"],
      ["代表天体", "谷神星、灶神星、智神星"],
    ],
  },
  kuiper: {
    id: "kuiper-belt",
    name: "柯伊伯带",
    en: "Kuiper Belt",
    type: "belt",
    auMin: 30,
    auMax: 50,
    thickness: 6,
    count: 30000,
    sizeRange: [0.85, 1.9],
    palette: ["#9fb4c8", "#7f93a8", "#c0cfdd", "#6b7f95", "#aabfd2"],
    color: "#9fb4c8",
    desc: "海王星轨道之外的冰质天体带，是短周期彗星的主要来源。冥王星、妊神星、鸟神星等矮行星都栖息于此。",
    extra: [
      ["范围", "约 30 – 50 AU"],
      ["成员", "数万颗直径超过 100 km 的冰质天体"],
      ["代表天体", "冥王星、妊神星、鸟神星"],
    ],
  },
};

