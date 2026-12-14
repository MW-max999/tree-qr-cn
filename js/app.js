import { createStage } from './scene.js';

const TITLE = '圣诞树二维码 · 把祝福藏进树里';
const DEFAULT_LINK = '圣诞快乐！扫开这棵树，收下我的祝福';
const MODE_KEY = 'tree-qr-cn-mode';
const SITE_URL = 'https://mw-max999.github.io/tree-qr-cn/';
// 进入页面要先输的 4 位验证码；改这里即可换码。
const GATE_CODE = '0316';
const GATE_KEY = 'tree-qr-cn-gate';
// 二维码里放的是这棵树的链接（含内容、配色与挂饰），
// 所以还要给链接本身留出位置。180 字节约 60 个汉字或一条常见长链接。
const MAX_BYTES = 180;

const THEMES = {
  classic: { name: '经典', light: '#287149', dark: '#77e3af' },
  frost: { name: '霜夜', light: '#346baa', dark: '#88caff' },
  candy: { name: '糖果', light: '#b83d70', dark: '#ffa3cb' },
};
const ORNAMENTS = { balls: '彩球', stars: '星星', canes: '拐杖糖', mix: '混搭' };

const PATHS = {
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  download: 'M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3',
  balls: 'M12 2v2m-3 3V4h6v3M12 7a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15ZM8 14a4 4 0 0 1 3-3.6',
  stars: 'M12 2l3 6.5 7.1.9-5.2 5 1.3 7-6.2-3.5-6.2 3.5 1.3-7-5.2-5 7.1-.9z',
  canes: 'M11 21a2 2 0 0 1-3.6-1.8l5-10a2 2 0 1 0-3.6-1.8L8 9a2 2 0 0 1-3.6-1.8l.8-1.6a6 6 0 1 1 10.8 5.4ZM9 16h4.5M11 12h4.5M12.5 7.5l3.5-2',
  mix: 'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3.4-1.3 4.7-3.2M14.3 9.2C15.6 7.3 17 6 19 6h2m-3-3 3 3-3 3',
  chevron: 'M6 9l6 6 6-6',
  moon: 'M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10ZM18 2v6m-3-3h6',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5',
  snow: 'M12 1v22m-3-20 3 3 3-3M9 21l3-3 3 3M2.5 6.5l19 11m-19 0 19-11M3 10l4-1.1L6 5m12 14-1-4 4-1M3 14l4 1-1 4M18 5l-1 4 4 1',
  check: 'M4 13l5 5L20 6',
  tree: 'M12 2l4.2 6.2h-2.6L18 14h-3l4 6H5l4-6H6l4.4-5.8H7.8zM12 20v3',
};

function icon(name, extra = '') {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${extra}>
    <path d="${PATHS[name]}"/></svg>`;
}

const $ = (id) => document.getElementById(id);
const page = document.querySelector('.page');
const sceneBtn = $('scene');
const canvas = $('tree');
const backing = $('backing');
const loading = $('loading');
const hint = $('hint');
const menu = $('menu');
const modeBtn = $('modeBtn');
const collapseBtn = $('collapseBtn');
const panel = $('panel');
const linkInput = $('link');
const errorBox = $('error');
const ornamentRow = $('ornaments');
const themeRow = $('themes');
const copyBtn = $('copyBtn');
const downloadBtn = $('downloadBtn');
const gate = $('gate');
const gateCard = $('gateCard');
const gateCode = $('gateCode');
const gateError = $('gateError');

const state = {
  draft: DEFAULT_LINK,
  value: DEFAULT_LINK,
  theme: 'classic',
  mode: null,
  systemMode: 'light',
  overhead: false,
  ornaments: 'balls',
  collapsed: false,
  copied: false,
  ready: false,
  failed: false,
  origin: '',
};

let stage = null;
let drag = null;
let valueTimer = 0;
let copiedTimer = 0;

function normalize(raw) {
  const value = raw.trim();
  if (/^[^\s/:]+\.[^\s/:]+(:\d+)?([/?#]|$)/.test(value)) return 'https://' + value;
  return value;
}

function currentError() {
  const normalized = normalize(state.draft);
  if (!normalized) return '请输入链接或祝福。';
  if (new TextEncoder().encode(normalized).length > MAX_BYTES) {
    return `换短一点的链接或祝福吧（最多 ${MAX_BYTES} 字节）。`;
  }
  return '';
}

const appearance = () => state.mode ?? state.systemMode;

// 页面部署在 GitHub Pages 上；用 file:// 直接打开时也要能生成可扫的链接。
const pageBase = () => state.origin || SITE_URL;

function encodeMessage(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeMessage(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

// 链接和英文原样放进 u=，中文与 emoji 用 base64url 放进 m=：
// 前者不膨胀，后者比百分号编码短得多，二维码版本能低一截。
function payloadParams(text) {
  const params = new URLSearchParams();
  if (/^[\x00-\x7F]*$/.test(text)) params.set('u', text);
  else params.set('m', encodeMessage(text));
  return params;
}

function shareUrl() {
  const normalized = normalize(state.draft);
  if (!normalized || currentError()) return '';
  const params = payloadParams(normalized);
  params.set('t', state.theme);
  params.set('o', state.ornaments);
  params.set('mode', appearance());
  return `${pageBase()}#${params}`;
}

// 二维码里是能直接打开的页面链接，微信、相机扫码都会进到同一棵树。
// 明暗模式跟查看者的设备走，所以不写进二维码，树和配色保持一致。
function qrUrl() {
  if (!state.value || currentError()) return '';
  const params = payloadParams(state.value);
  params.set('t', state.theme);
  params.set('o', state.ornaments);
  return `${pageBase()}#${params}`;
}

function sync() {
  const error = currentError();
  const mode = appearance();
  const message = state.copied ? '已复制' : '复制链接';
  page.dataset.mode = mode;
  page.style.setProperty('--accent', THEMES[state.theme][mode]);
  sceneBtn.disabled = !state.ready || !!error;
  sceneBtn.setAttribute('aria-label', state.overhead ? '回到圣诞树' : '从空中查看二维码');
  hint.disabled = !state.ready || !!error;
  hint.textContent = state.overhead ? '点击回到圣诞树' : '拖动看看四周 · 点击查看二维码';
  linkInput.setAttribute('aria-invalid', error ? 'true' : 'false');
  errorBox.textContent = error;
  errorBox.hidden = !error;
  copyBtn.innerHTML = icon(state.copied ? 'check' : 'link') + message;
  copyBtn.disabled = !shareUrl();
  downloadBtn.disabled = !state.ready || !!error || normalize(state.draft) !== state.value;
  for (const button of ornamentRow.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.ornament === state.ornaments));
  }
  for (const button of themeRow.querySelectorAll('button')) {
    const theme = THEMES[button.dataset.theme];
    button.setAttribute('aria-pressed', String(button.dataset.theme === state.theme));
    button.querySelector('i').style.background = theme[mode];
  }
  modeBtn.innerHTML = icon(mode === 'dark' ? 'sun' : 'moon');
  modeBtn.title = mode === 'dark' ? '切换到浅色模式' : '切换到深色模式';
  modeBtn.setAttribute('aria-label', modeBtn.title);
  collapseBtn.setAttribute('aria-expanded', String(!state.collapsed));
  collapseBtn.setAttribute('aria-label', state.collapsed ? '展开菜单' : '收起菜单');
  collapseBtn.style.transform = state.collapsed ? 'rotate(180deg)' : '';
  panel.classList.toggle('collapsed', state.collapsed);
}

function applyBuild() {
  if (!stage) return;
  try {
    stage.build(qrUrl() || state.value, state.theme, state.ornaments);
  } catch (event) {
    console.error(event);
    state.failed = true;
    loading.hidden = false;
    loading.textContent = '这棵树暂时搭不起来，请刷新试试。';
  }
  sync();
}

function switchView(next) {
  if (!state.ready || currentError()) return;
  state.value = normalize(state.draft);
  state.overhead = next;
  applyBuild();
  stage?.show(next);
  sync();
}

function setCollapsed(next) {
  state.collapsed = next;
  sync();
}

function startDrag(event) {
  if (!event.isPrimary || event.button !== 0) return;
  const { pointerId, clientX: x, clientY: y, currentTarget } = event;
  currentTarget.setPointerCapture(pointerId);
  drag = { pointerId, x, y, moved: false };
}

function moveDrag(event) {
  const start = drag;
  if (start?.pointerId !== event.pointerId) return;
  const dx = event.clientX - start.x;
  const dy = event.clientY - start.y;
  if (!start.moved && Math.hypot(dx, dy) < 6) return;
  start.moved = true;
  start.x = event.clientX;
  start.y = event.clientY;
  if (state.overhead) return;
  const span = Math.min(event.currentTarget.clientWidth, event.currentTarget.clientHeight);
  stage?.orbit(5 * dx / span, 2 * dy / span);
}

function handleViewKey(event) {
  if (state.overhead || !state.ready) return;
  const directions = {
    ArrowLeft: [-0.2, 0],
    ArrowRight: [0.2, 0],
    ArrowUp: [0, 0.12],
    ArrowDown: [0, -0.12],
  };
  if (event.key === 'Home') stage?.resetView();
  else if (directions[event.key]) stage?.orbit(...directions[event.key]);
  else return;
  event.preventDefault();
}

function copyLink() {
  const url = shareUrl();
  if (!url) return;
  const done = () => {
    state.copied = true;
    sync();
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => {
      state.copied = false;
      sync();
    }, 1800);
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(url).then(done, () => {
      if (!legacyCopy(url)) window.prompt('复制这棵树的链接', url);
      else done();
    });
  } else if (legacyCopy(url)) {
    done();
  } else {
    window.prompt('复制这棵树的链接', url);
  }
}

function legacyCopy(text) {
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.append(field);
  field.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* ignore */ }
  field.remove();
  return ok;
}

function download() {
  if (!stage || downloadBtn.disabled) return;
  const link = document.createElement('a');
  link.download = 'christmas-tree-qr.png';
  link.href = stage.capture();
  link.click();
}

function renderOptions() {
  ornamentRow.innerHTML = Object.entries(ORNAMENTS).map(([key, label]) =>
    `<button type="button" data-ornament="${key}" aria-pressed="${state.ornaments === key}"
      >${icon(key)}${label}</button>`).join('');
  themeRow.innerHTML = Object.entries(THEMES).map(([key, theme]) =>
    `<button type="button" data-theme="${key}" aria-pressed="${state.theme === key}"
      ><i aria-hidden="true"></i>${theme.name}</button>`).join('');

  ornamentRow.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-ornament]');
    if (!button) return;
    state.ornaments = button.dataset.ornament;
    state.copied = false;
    applyBuild();
  });
  themeRow.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-theme]');
    if (!button) return;
    state.theme = button.dataset.theme;
    state.copied = false;
    applyBuild();
  });
}

function renderSnow() {
  const snow = $('snow');
  const flakes = [];
  for (let i = 0; i < 98; i += 1) {
    const size = 2 + (i % 6);
    const seconds = 26 - size * 1.9;
    const flake = document.createElement('i');
    flake.style.setProperty('--left', `${(i * 61.807) % 100}%`);
    flake.style.setProperty('--time', `${seconds}s`);
    flake.style.setProperty('--delay', `-${((i * i * 0.19713) % 1) * seconds}s`);
    flake.style.setProperty('--sway', `${Math.round(28 * Math.cos(i))}px`);
    flake.style.width = `${size}px`;
    flake.style.height = `${size}px`;
    flake.style.opacity = String(0.34 + (i % 5) * 0.09);
    if (i % 9 === 0) flake.innerHTML = icon('snow');
    flakes.push(flake);
  }
  snow.append(...flakes);
}

function readHash() {
  const params = new URLSearchParams(window.location.hash.slice(1));
  // m= 是 base64url 编码的文本；u= 是旧版链接里原样放进来的文本。
  const packed = params.get('m');
  const shared = params.get('u');
  if (packed) {
    try { state.draft = decodeMessage(packed); } catch { /* 链接坏了就保持默认内容 */ }
  } else if (shared) {
    state.draft = shared;
  }
  const palette = params.get('theme') ?? params.get('t');
  if (Object.hasOwn(THEMES, palette)) state.theme = palette;
  const style = params.get('ornaments') ?? params.get('o');
  if (Object.hasOwn(ORNAMENTS, style)) state.ornaments = style;
  // 打开别人分享的树，不应该覆盖查看者自己的明暗偏好。
  let preference = params.get('mode');
  if (preference !== 'dark' && preference !== 'light') {
    try { preference = localStorage.getItem(MODE_KEY); } catch { /* ignore */ }
  }
  if (preference === 'dark' || preference === 'light') state.mode = preference;
}

function watchMode() {
  if (state.mode) return;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const syncMode = () => {
    state.systemMode = media.matches ? 'dark' : 'light';
    sync();
  };
  syncMode();
  media.addEventListener('change', syncMode);
}

function boot() {
  state.origin = location.protocol.startsWith('http')
    ? window.location.origin + window.location.pathname
    : '';
  readHash();
  if (!currentError()) state.value = normalize(state.draft);

  linkInput.value = state.draft;
  document.title = TITLE;
  renderSnow();
  renderOptions();
  watchMode();

  sceneBtn.addEventListener('pointerdown', startDrag);
  sceneBtn.addEventListener('pointermove', moveDrag);
  sceneBtn.addEventListener('lostpointercapture', () => {
    if (drag) drag.pointerId = null;
  });
  sceneBtn.addEventListener('keydown', handleViewKey);
  sceneBtn.addEventListener('click', (event) => {
    if (event.detail === 0 || !drag?.moved) switchView(!state.overhead);
  });
  hint.addEventListener('click', () => switchView(!state.overhead));

  linkInput.addEventListener('input', () => {
    state.draft = linkInput.value;
    state.copied = false;
    clearTimeout(valueTimer);
    valueTimer = setTimeout(() => {
      if (currentError()) return;
      state.value = normalize(state.draft);
      applyBuild();
    }, 360);
    sync();
  });
  linkInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !currentError() && !event.isComposing) {
      event.currentTarget.blur();
      switchView(true);
    }
  });

  modeBtn.addEventListener('click', () => {
    state.mode = appearance() === 'dark' ? 'light' : 'dark';
    state.copied = false;
    try { localStorage.setItem(MODE_KEY, state.mode); } catch { /* ignore */ }
    sync();
  });
  collapseBtn.addEventListener('click', () => setCollapsed(!state.collapsed));
  copyBtn.addEventListener('click', copyLink);
  downloadBtn.addEventListener('click', download);

  gate.addEventListener('submit', (event) => {
    event.preventDefault();
    attemptGate();
  });
  gateCode.addEventListener('input', () => {
    const digits = gateCode.value.replace(/\D/g, '').slice(0, 4);
    if (gateCode.value !== digits) gateCode.value = digits;
    gateError.textContent = '';
    gateCard.classList.remove('shake');
    if (digits.length === 4) attemptGate();
  });

  sync();

  if (gatePassed()) {
    gate.hidden = true;
    startStage();
  } else {
    openGate();
  }
}

function gatePassed() {
  try { return sessionStorage.getItem(GATE_KEY) === GATE_CODE; } catch { return false; }
}

function openGate() {
  document.body.classList.add('locked');
  gate.hidden = false;
  gateCode.focus({ preventScroll: true });
}

function closeGate() {
  document.body.classList.remove('locked');
  gate.classList.add('leaving');
  gateCode.blur();
  setTimeout(() => {
    gate.hidden = true;
    gate.classList.remove('leaving');
  }, 340);
}

function attemptGate() {
  if (gateCode.value !== GATE_CODE) {
    gateError.textContent = '验证码不对，再试一次。';
    gateCard.classList.remove('shake');
    void gateCard.offsetWidth;
    gateCard.classList.add('shake');
    gateCode.select();
    return;
  }
  try { sessionStorage.setItem(GATE_KEY, GATE_CODE); } catch { /* ignore */ }
  closeGate();
  startStage();
}

function startStage() {
  if (stage || state.ready || state.failed) return;
  try {
    stage = createStage(canvas, backing);
    stage.build(qrUrl() || state.value, state.theme, state.ornaments);
    state.ready = true;
    loading.hidden = true;
    // 方便调试与自动化测试；页面功能不依赖它。
    window.__treeQR = { stage, state, switchView, sync };
    stage.show(false);
  } catch (event) {
    console.error(event);
    state.failed = true;
    loading.hidden = false;
    loading.textContent = '这棵树需要支持 WebGL 的浏览器才能打开。';
  }
  sync();
}

boot();
