/**
 * 太阳系数据表（单位：km / AU / 天 / 小时 / 度）
 *
 * 行星轨道根数来源：NASA JPL "Approximate Positions of the Planets"
 * （J2000 历元，1800–2050 年精度约 10 角分）。每个根数附带每儒略世纪的变化率。
 * 谷神星数据来源：JPL SBDB（历元 JD 2461200.5），已换算到 J2000 平均黄经。
 * 半径、自转周期、轨道半长轴等物理量来源：NASA Planetary Fact Sheet。
 * 卫星轨道取平均圆轨道近似，周期为真实恒星周期。
 */

export const AU_KM = 149_597_870.7;
export const J2000 = 2_451_545.0;

export const SUN = {
  id: "sun",
  name: "太阳",
  en: "Sun",
  type: "star",
  radiusKm: 696_340,
  rotationHours: 609.12,
  obliquityDeg: 7.25,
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
    displayRadius: 0.2,
    texture: "ceres",
    color: "#9a938c",
    elements: {
      a: 2.77, e: 0.0797, i: 10.6,
      L: 78.2643, peri: 73.3, node: 80.2,
      rates: { a: 0, e: 0, i: 0, L: 7826.7857, peri: 0, node: 0 },
    },
    desc: "小行星带中最大的天体，也是唯一位于内太阳系的矮行星，约占小行星带总质量的三分之一。黎明号发现它表面存在水冰与亮斑。",
    extra: [
      ["类型", "矮行星 / 小行星"],
      ["轨道半长轴", "2.77 AU"],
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
    orbitPlane: "ecliptic", inclinationDeg: 5.145,
    desc: "地球唯一的天然卫星，因潮汐锁定永远以同一面朝向地球。它稳定了地球的自转轴，也塑造了潮汐。",
  },
  {
    id: "phobos", name: "火卫一", en: "Phobos", parent: "mars",
    radiusKm: 11.3, orbitKm: 9_376, periodDays: 0.318910,
    displayRadius: 0.085, texture: "phobos", color: "#9a8578",
    desc: "火星内侧的小卫星，形状不规则、布满沟槽，正以约 1.8 cm/年的速度缓慢靠近火星。",
  },
  {
    id: "deimos", name: "火卫二", en: "Deimos", parent: "mars",
    radiusKm: 6.2, orbitKm: 23_463, periodDays: 1.262441,
    displayRadius: 0.07, texture: "deimos", color: "#8f8073",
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

/** 卫星轨道在屏幕上的显示半径系数（见 README 比例说明） */
export const SATELLITE_ORBIT_FACTORS = { base: 2.2, log: 0.62 };
