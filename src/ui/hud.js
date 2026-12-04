/**
 * HUD：导航目录、信息卡、时间控制条、提示与 Toast。
 * 只负责 DOM 与事件，不持有渲染状态；所有动作通过回调交给 main.js。
 */
import {
  PRESETS,
  formatSpeed,
  formatDate,
  sliderToSpeed,
  speedToSlider,
} from "../core/timeController.js";
import {
  AU_SCALE,
  VISUAL_AU_SCALE,
  DIST_EXPONENT,
} from "../core/scaling.js";

const TYPE_LABEL = {
  star: "恒星",
  planet: "行星",
  dwarf: "矮行星",
  asteroid: "小行星",
  comet: "彗星",
  moon: "卫星",
  belt: "环带",
};

const fmtInt = (n) => Number(n).toLocaleString("en-US");

function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

function rotationText(hours) {
  if (hours >= 48) return `${(hours / 24).toFixed(1)} 天`;
  return `${hours.toFixed(hours < 100 ? 2 : 1)} 小时`;
}

function periodText(days) {
  if (days < 2) return `${(days * 24).toFixed(1)} 小时`;
  return `${days.toFixed(days < 100 ? 2 : 1)} 天`;
}

function orbitPeriodText(au) {
  const years = Math.pow(au, 1.5);
  if (years < 0.9) return `${(years * 365.25).toFixed(0)} 天`;
  return `${years.toFixed(2)} 年`;
}

export function createHUD({
  navGroups,
  onSelect,
  onExitFocus,
  onResetView,
  onScaleMode,
  onToggleOrbits,
  onToggleLabels,
  onSpeedChange,
  onPause,
  onNow,
}) {
  const root = document.getElementById("hud");
  root.innerHTML = "";

  // —— 品牌 ——
  const brand = el("div", "brand");
  brand.innerHTML = `<h1>太阳系 · SOLAR SYSTEM</h1><p>从细胞到奇点 · 超越模式 · 3D 模型</p>`;
  root.appendChild(brand);

  // —— 左侧导航 ——
  const nav = el("nav", "nav panel");
  const bodyCount = navGroups.reduce((sum, group) => sum + group.items.length, 0);
  let navOpen = window.innerWidth > 940;
  const navHead = el("div", "nav__head");
  navHead.appendChild(el("span", "", "天体导航"));
  const navMeta = el("span", "nav__meta");
  navMeta.appendChild(el("span", "nav__count", String(bodyCount)));
  const navClose = el("button", "nav__close", "×");
  navClose.type = "button";
  navClose.id = "nav-close";
  navClose.title = "关闭导航模式";
  navClose.setAttribute("aria-label", "关闭导航模式");
  navClose.addEventListener("click", () => {
    navOpen = false;
    applyNavMode();
  });
  navMeta.appendChild(navClose);
  navHead.appendChild(navMeta);
  const navList = el("div", "nav__list");
  navList.innerHTML = "";

  const navButtons = new Map();
  for (const group of navGroups) {
    const wrap = el("div", "nav__group");
    wrap.appendChild(el("div", "nav__group-title", group.title));
    for (const body of group.items) {
      const button = el("button", "nav__item");
      button.type = "button";
      button.dataset.bodyId = body.id;
      const dot = el("span", "nav__dot");
      dot.style.background = body.color;
      button.appendChild(dot);
      button.appendChild(document.createTextNode(body.name));
      if (body.en) button.appendChild(el("span", "en", body.en));
      if (group.title === "卫星") button.classList.add("nav__sub");
      button.addEventListener("click", () => onSelect(body.id));
      wrap.appendChild(button);
      navButtons.set(body.id, button);
    }
    navList.appendChild(wrap);
  }
  nav.appendChild(navHead);
  nav.appendChild(navList);
  root.appendChild(nav);

  // —— 模式切换面板：比例模式 / 简洁模式 / 轨道线 / 名称标签 ——
  const modesPanel = el("div", "modes panel hidden");
  const modesHead = el("div", "modes__head");
  modesHead.appendChild(el("span", "", "模式切换"));
  const modesClose = el("button", "modes__close", "×");
  modesClose.type = "button";
  modesClose.id = "modes-close";
  modesClose.title = "收起模式切换";
  modesClose.setAttribute("aria-label", "收起模式切换");
  modesHead.appendChild(modesClose);
  modesPanel.appendChild(modesHead);

  const scaleRow = el("div", "setting-row");
  scaleRow.appendChild(document.createTextNode("比例模式"));
  const seg = el("div", "seg");
  const segVisual = el("button", "is-on", "视觉压缩");
  const segTrue = el("button", "", "真实距离");
  segVisual.type = "button";
  segTrue.type = "button";
  seg.append(segVisual, segTrue);
  scaleRow.appendChild(seg);
  modesPanel.appendChild(scaleRow);

  const makeSwitchRow = (label, checked, onChange) => {
    const row = el("div", "setting-row");
    row.appendChild(document.createTextNode(label));
    const labelEl = el("label", "switch");
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = checked;
    labelEl.append(input, document.createElement("span"));
    input.addEventListener("change", () => onChange(input.checked));
    row.appendChild(labelEl);
    return { row, input };
  };
  const orbitSwitch = makeSwitchRow("轨道线", true, onToggleOrbits);
  const labelSwitch = makeSwitchRow("名称标签", true, onToggleLabels);
  // 简洁模式 = 同时隐藏名称标签与轨道线，二者任一恢复即自动退出
  function applySimpleMode(on) {
    orbitSwitch.input.checked = !on;
    labelSwitch.input.checked = !on;
    simpleSwitch.input.checked = on;
    onToggleOrbits(!on);
    onToggleLabels(!on);
  }
  const simpleSwitch = makeSwitchRow("简洁模式", false, applySimpleMode);
  simpleSwitch.row.title = "一键隐藏名称标签与轨道线";
  simpleSwitch.input.id = "simple-mode";
  const syncSimpleSwitch = () => {
    const simple = !orbitSwitch.input.checked && !labelSwitch.input.checked;
    simpleSwitch.input.checked = simple;
  };
  orbitSwitch.input.addEventListener("change", syncSimpleSwitch);
  labelSwitch.input.addEventListener("change", syncSimpleSwitch);
  modesPanel.appendChild(simpleSwitch.row);
  modesPanel.appendChild(orbitSwitch.row);
  modesPanel.appendChild(labelSwitch.row);
  const credit = el(
    "div",
    "credit",
    "贴图：Solar System Scope（CC BY 4.0）<br>NASA / USGS / JPL · 详见 README"
  );
  modesPanel.appendChild(credit);

  segVisual.addEventListener("click", () => onScaleMode("visual"));
  segTrue.addEventListener("click", () => onScaleMode("true"));

  // —— 右上角操作 ——
  const actions = el("div", "top-actions");

  const navBtn = el("button", "btn-glass btn-toggle", "导航模式");
  navBtn.id = "btn-nav-mode";
  navBtn.type = "button";
  navBtn.title = "显示或关闭左侧天体切换栏";
  const modeBtn = el("button", "btn-glass btn-toggle", "模式切换");
  modeBtn.id = "btn-modes";
  modeBtn.type = "button";
  modeBtn.title = "比例模式、简洁模式、轨道线与名称标签";

  function applyNavMode() {
    nav.classList.toggle("is-open", navOpen);
    root.classList.toggle("nav-open", navOpen);
    navBtn.classList.toggle("is-on", navOpen);
    navBtn.setAttribute("aria-pressed", String(navOpen));
  }
  navBtn.addEventListener("click", () => {
    navOpen = !navOpen;
    applyNavMode();
  });

  let modesOpen = false;
  function applyModesPanel() {
    modesPanel.classList.toggle("hidden", !modesOpen);
    modeBtn.classList.toggle("is-on", modesOpen);
    modeBtn.setAttribute("aria-pressed", String(modesOpen));
  }
  modeBtn.addEventListener("click", () => {
    modesOpen = !modesOpen;
    applyModesPanel();
  });
  modesClose.addEventListener("click", () => {
    modesOpen = false;
    applyModesPanel();
  });
  document.addEventListener("pointerdown", (event) => {
    if (!modesOpen) return;
    if (modesPanel.contains(event.target) || modeBtn.contains(event.target)) return;
    modesOpen = false;
    applyModesPanel();
  });

  const resetBtn = el("button", "btn-glass", "复位视角");
  resetBtn.type = "button";
  resetBtn.addEventListener("click", onResetView);
  const exitBtn = el("button", "btn-glass btn-exit hidden", "退出聚焦 <kbd>Esc</kbd>");
  exitBtn.id = "btn-exit";
  exitBtn.type = "button";
  exitBtn.addEventListener("click", onExitFocus);
  actions.append(navBtn, modeBtn, resetBtn, exitBtn, modesPanel);
  root.appendChild(actions);
  applyNavMode();
  applyModesPanel();

  // —— 信息卡 ——
  const info = el("aside", "info panel hidden");
  info.innerHTML = `
    <div class="info__head">
      <h2 id="info-name"></h2><span class="en" id="info-en"></span>
      <button class="info__close" id="info-close" type="button" aria-label="关闭介绍面板" title="关闭">×</button>
    </div>
    <span class="info__type" id="info-type"></span>
    <dl class="info__grid" id="info-grid"></dl>
    <p class="info__desc" id="info-desc"></p>
    <p class="info__note" id="info-note"></p>
  `;
  root.appendChild(info);
  const infoClose = info.querySelector("#info-close");
  const infoName = info.querySelector("#info-name");
  const infoEn = info.querySelector("#info-en");
  const infoType = info.querySelector("#info-type");
  const infoGrid = info.querySelector("#info-grid");
  const infoDesc = info.querySelector("#info-desc");
  const infoNote = info.querySelector("#info-note");

  // —— 时间控制条 ——
  const timebar = el("div", "timebar panel");
  timebar.innerHTML = `
    <div class="timebar__row">
      <button class="btn-play" id="btn-play" type="button" title="暂停 / 继续（空格）"></button>
      <div class="timebar__main">
        <div class="timebar__date">
          <span id="clock-date">----</span><span class="tz">UTC</span>
          <span class="timebar__speed" id="clock-speed"></span>
        </div>
        <div class="timebar__slider">
          <span class="edge">实时</span>
          <input id="speed-slider" type="range" min="0" max="1000" step="1" value="438" />
          <span class="edge">1500 天/秒</span>
        </div>
      </div>
    </div>
    <div class="timebar__presets" id="presets"></div>
  `;
  root.appendChild(timebar);

  const playBtn = timebar.querySelector("#btn-play");
  const clockDate = timebar.querySelector("#clock-date");
  const clockSpeed = timebar.querySelector("#clock-speed");
  const slider = timebar.querySelector("#speed-slider");
  const presetsRow = timebar.querySelector("#presets");

  const ICON_PAUSE = '<svg viewBox="0 0 16 16"><path d="M4.5 3h2.4v10H4.5zM9.1 3h2.4v10H9.1z"/></svg>';
  const ICON_PLAY = '<svg viewBox="0 0 16 16"><path d="M5 2.8l8.2 5.2L5 13.2z"/></svg>';
  playBtn.innerHTML = ICON_PAUSE;

  playBtn.addEventListener("click", onPause);

  const presetChips = [];
  for (const preset of PRESETS) {
    const chip = el("button", "chip", preset.label);
    chip.type = "button";
    chip.dataset.speed = preset.daysPerSecond;
    chip.addEventListener("click", () => {
      onSpeedChange(preset.daysPerSecond);
      setSpeedUI(preset.daysPerSecond);
    });
    presetsRow.appendChild(chip);
    presetChips.push(chip);
  }
  const nowChip = el("button", "chip chip--ghost", "回到今天");
  nowChip.type = "button";
  nowChip.addEventListener("click", onNow);
  presetsRow.appendChild(nowChip);

  slider.addEventListener("input", () => {
    const speed = sliderToSpeed(Number(slider.value));
    onSpeedChange(speed);
    setSpeedUI(speed, { keepSlider: true });
  });

  // —— 提示与 Toast ——
  const hint = el(
    "div",
    "hint",
    "拖拽 <b>旋转视角</b> · 滚轮 <b>缩放</b> · 点击天体 <b>聚焦</b> · <b>Esc</b> 退出 · <b>空格</b> 暂停"
  );
  root.appendChild(hint);
  setTimeout(() => hint.classList.add("is-hidden"), 9000);

  const toast = el("div", "toast");
  root.appendChild(toast);
  let toastTimer = 0;

  // —— 状态 ——
  let currentEntry = null;
  let scaleMode = "visual";
  let speed = 1;
  let paused = false;

  function showToast(text, ms = 1800) {
    toast.textContent = text;
    toast.classList.add("is-show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("is-show"), ms);
  }

  function setSpeedUI(nextSpeed, { keepSlider = false } = {}) {
    speed = nextSpeed;
    clockSpeed.textContent = formatSpeed(speed);
    if (!keepSlider) slider.value = String(speedToSlider(speed));
    const tolerance = 1.02;
    for (const chip of presetChips) {
      const chipSpeed = Number(chip.dataset.speed);
      chip.classList.toggle(
        "is-on",
        speed >= chipSpeed / tolerance && speed <= chipSpeed * tolerance
      );
    }
  }

  function setPaused(nextPaused) {
    paused = nextPaused;
    playBtn.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
    playBtn.title = paused ? "继续（空格）" : "暂停（空格）";
  }

  function updateClock(jd) {
    clockDate.textContent = formatDate(jd);
  }

  function setScaleUI(mode) {
    scaleMode = mode;
    segVisual.classList.toggle("is-on", mode === "visual");
    segTrue.classList.toggle("is-on", mode === "true");
    if (currentEntry) fillNote();
  }

  function fillNote() {
    if (!currentEntry) return;
    const kind = currentEntry.kind;
    if (kind === "belt") {
      infoNote.textContent =
        scaleMode === "visual"
          ? "视觉压缩比例：环带范围为真实 AU 数据，径向位置经过非线性压缩以便同屏浏览。"
          : `真实距离比例：1 AU = ${AU_SCALE} 场景单位线性映射，环带位置与真实比例一致（天体半径除外）。`;
    } else if (kind === "moon") {
      infoNote.textContent =
        "卫星轨道经过对数压缩展示（保留真实轨道半径的排序关系）；数值为真实观测值。";
    } else if (kind === "comet") {
      infoNote.textContent =
        "彗星以纯光形示意：不绘制实体彗核与彗发，光尾方向始终背向太阳，长度与亮度随日心距变化。";
    } else {
      infoNote.textContent =
        scaleMode === "visual"
          ? `视觉压缩比例：轨道距离按 ${VISUAL_AU_SCALE}·AU^${DIST_EXPONENT} 非线性映射、天体半径独立放大；上方数值均为真实值。`
          : `真实距离比例：1 AU = ${AU_SCALE} 场景单位线性映射；天体半径仍放大约 2.5 倍，否则几乎不可见。`;
    }
  }

  function buildRows(entry) {
    const d = entry.data;
    const rows = [];
    const push = (label, value) => rows.push([label, value]);

    if (entry.kind === "belt") {
      push("建模粒子", `${fmtInt(d.count)} 颗`);
      for (const [label, value] of d.extra || []) push(label, value);
    } else if (entry.kind === "moon") {
      push("平均半径", `${fmtInt(d.radiusKm)} km`);
      push("自转周期", `${periodText(d.periodDays)}（潮汐锁定）`);
      push("轨道半径", `${fmtInt(d.orbitKm)} km`);
      push("公转周期", periodText(d.periodDays));
      push("母星", entry.parentEntry?.name || "—");
    } else {
      push("平均半径", `${fmtInt(d.radiusKm)} km`);
      push("自转周期", rotationText(d.rotationHours));
      if (d.elements) {
        push("轨道半长轴", `${d.elements.a.toFixed(3)} AU`);
        push("公转周期", orbitPeriodText(d.elements.a));
      }
      for (const [label, value] of d.extra || []) push(label, value);
    }
    const seen = new Set();
    return rows.filter(([label]) => {
      if (seen.has(label)) return false;
      seen.add(label);
      return true;
    });
  }

  function hideInfo() {
    info.classList.add("hidden");
    currentEntry = null;
  }

  infoClose.addEventListener("click", hideInfo);

  function setFocused(id, entry) {
    exitBtn.classList.toggle("hidden", !id);
    for (const [bodyId, button] of navButtons) {
      button.classList.toggle("is-active", bodyId === id);
    }
    if (!id || !entry) {
      info.classList.add("hidden");
      currentEntry = null;
      return;
    }
    currentEntry = entry;
    const d = entry.data;
    infoName.textContent = d.name;
    infoEn.textContent = d.en || "";
    infoType.textContent = TYPE_LABEL[entry.kind] || "天体";
    infoGrid.innerHTML = "";
    for (const [label, value] of buildRows(entry)) {
      const row = el("div", "info__row");
      row.append(el("dt", "", label), el("dd", "", value));
      infoGrid.appendChild(row);
    }
    infoDesc.textContent = d.desc || "";
    fillNote();
    info.classList.remove("hidden");
  }

  setSpeedUI(1 / 24);
  setPaused(false);

  return {
    setFocused,
    updateClock,
    setSpeedUI,
    setScaleUI,
    setPaused,
    showToast,
    get scaleMode() {
      return scaleMode;
    },
  };
}
