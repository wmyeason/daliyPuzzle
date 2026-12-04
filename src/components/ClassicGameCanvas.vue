<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import {
  CLASSIC_CELLS,
  CLASSIC_COLS,
  CLASSIC_ROWS,
  classicDateLabel
} from '../game/classic/classicBoard';
import { CLASSIC_PIECES, classicShapeCells } from '../game/classic/classicPieces';
import {
  canPlaceClassic,
  classicBox,
  isClassicSolved,
  nextClassicRotation,
  type ClassicGameState,
  type ClassicPieceState
} from '../game/classic/classicEngine';

/* ------------------------------------------------------------------ */
/* 布局参数（逻辑像素，画布整体由 CSS 等比缩放）                        */
/* ------------------------------------------------------------------ */
let W = 1460;
let H = 860;
let CELL = 92;
let TRAY_CELL = 32;
let BOARD_W = CLASSIC_COLS * CELL;
let BOARD_H = CLASSIC_ROWS * CELL;
let BOARD_X = (W - BOARD_W) / 2;
let BOARD_Y = 174;
let TRAY_SLOT_W = 240;
let TRAY_SLOT_H = 108;

let MOBILE = false;
let TABLET = false;
let INFO_RECT = { x: 0, y: 0, w: 0, h: 0 };
let PREV_RECT = { x: 0, y: 0, w: 0, h: 0 };
let NEXT_RECT = { x: 0, y: 0, w: 0, h: 0 };

const FONT = '"PingFang SC","Microsoft YaHei","Hiragino Sans GB","Noto Sans SC",sans-serif';
const MONO = '"SFMono-Regular", Consolas, "Liberation Mono", monospace';

/* ------------------------------------------------------------------ */
/* 配色（默认贴近参考图的浅色月历，同时兼容深色 / 原木主题）            */
/* ------------------------------------------------------------------ */
interface ClassicPalette {
  backdropA: string;
  backdropB: string;
  panel: string;
  panelStroke: string;
  panelShadow: string;
  cellA: string;
  cellB: string;
  cellStroke: string;
  cellText: string;
  targetFill: string;
  targetText: string;
  targetStroke: string;
  headerText: string;
  subText: string;
  nav: string;
  trayShadow: string;
  toastBg: string;
  toastText: string;
  select: string;
}

const LIGHT: ClassicPalette = {
  backdropA: '#f7f7f6',
  backdropB: '#eceff1',
  panel: '#ffffff',
  panelStroke: 'rgba(45, 40, 34, .06)',
  panelShadow: 'rgba(58, 52, 45, .18)',
  cellA: '#f3eee6',
  cellB: '#eae3d9',
  cellStroke: 'rgba(255, 255, 255, .38)',
  cellText: '#6b6359',
  targetFill: '#26221f',
  targetText: '#faf7f3',
  targetStroke: 'rgba(0, 0, 0, 0)',
  headerText: '#22201d',
  subText: '#9b958e',
  nav: '#3b3732',
  trayShadow: 'rgba(80, 70, 58, .24)',
  toastBg: 'rgba(37, 33, 29, .92)',
  toastText: '#f8f4ef',
  select: '#2f7cf6'
};

const WOOD: ClassicPalette = {
  backdropA: '#fbf8f2',
  backdropB: '#f2ecdf',
  panel: '#fffdf8',
  panelStroke: 'rgba(140, 120, 95, .14)',
  panelShadow: 'rgba(122, 100, 70, .18)',
  cellA: '#f3ecdf',
  cellB: '#ebe2d4',
  cellStroke: 'rgba(255, 255, 255, .4)',
  cellText: '#6d6255',
  targetFill: '#302b26',
  targetText: '#fffaf2',
  targetStroke: 'rgba(0, 0, 0, 0)',
  headerText: '#3c342b',
  subText: '#a89f92',
  nav: '#5c5245',
  trayShadow: 'rgba(120, 95, 65, .22)',
  toastBg: 'rgba(60, 52, 43, .92)',
  toastText: '#fff8ee',
  select: '#c9803f'
};

const DARK: ClassicPalette = {
  backdropA: '#151b22',
  backdropB: '#0e1318',
  panel: '#202830',
  panelStroke: 'rgba(255, 255, 255, .07)',
  panelShadow: 'rgba(0, 0, 0, .55)',
  cellA: '#39434d',
  cellB: '#313a43',
  cellStroke: 'rgba(255, 255, 255, .04)',
  cellText: '#d5dde5',
  targetFill: '#0b0e12',
  targetText: '#f4f7fa',
  targetStroke: 'rgba(255, 255, 255, .16)',
  headerText: '#f2f6fa',
  subText: '#8b98a5',
  nav: '#e8eef4',
  trayShadow: 'rgba(0, 0, 0, .5)',
  toastBg: 'rgba(240, 245, 250, .94)',
  toastText: '#1c242c',
  select: '#7fc7ff'
};

function pal(): ClassicPalette {
  if (props.theme === 'dark') return DARK;
  if (props.theme === 'wood') return WOOD;
  return LIGHT;
}

/* ------------------------------------------------------------------ */
/* props / emits                                                       */
/* ------------------------------------------------------------------ */
const props = defineProps<{
  game: ClassicGameState;
  won: boolean;
  theme?: 'light' | 'dark' | 'wood';
  layout?: 'desktop' | 'mobile';
}>();

const emit = defineEmits<{
  (e: 'win'): void;
  (e: 'prev-day'): void;
  (e: 'next-day'): void;
}>();

const isMobileLayout = computed(() => props.layout === 'mobile');
/** 横屏平板布局状态（模板 class 使用） */
const isTabletLayout = ref(false);

function applyLayout(): void {
  MOBILE = props.layout === 'mobile';
  // 横屏平板：宽度不超过 1400、明显宽于高时使用平板专用画布
  TABLET =
    !MOBILE &&
    window.innerWidth > window.innerHeight &&
    window.innerWidth <= 1400 &&
    window.innerHeight >= 500;
  isTabletLayout.value = TABLET;

  if (MOBILE) {
    W = 800;
    H = 1110;
    CELL = 100;
    TRAY_CELL = 34;
    BOARD_W = CLASSIC_COLS * CELL;
    BOARD_H = CLASSIC_ROWS * CELL;
    BOARD_X = (W - BOARD_W) / 2;
    BOARD_Y = 88;
    TRAY_SLOT_W = 184;
    TRAY_SLOT_H = 140;
  } else if (TABLET) {
    W = 1200;
    H = 800;
    CELL = 82;
    TRAY_CELL = 30;
    BOARD_W = CLASSIC_COLS * CELL;
    BOARD_H = CLASSIC_ROWS * CELL;
    BOARD_X = (W - BOARD_W) / 2;
    BOARD_Y = 110;
    TRAY_SLOT_W = 150;
    TRAY_SLOT_H = 130;
  } else {
    W = 1460;
    H = 860;
    CELL = 92;
    TRAY_CELL = 32;
    BOARD_W = CLASSIC_COLS * CELL;
    BOARD_H = CLASSIC_ROWS * CELL;
    BOARD_X = (W - BOARD_W) / 2;
    BOARD_Y = 174;
    TRAY_SLOT_W = 240;
    TRAY_SLOT_H = 108;
  }
}

applyLayout();

/* ------------------------------------------------------------------ */
/* 内部状态                                                            */
/* ------------------------------------------------------------------ */
const cv = ref<HTMLCanvasElement | null>(null);
let ctx: CanvasRenderingContext2D | null = null;
let sceneCanvas: HTMLCanvasElement | null = null;
let sceneDpr = 1;
let sceneDirty = true;
let frameId = 0;
let timerId = 0;
let selectedId: number | null = null;
let tapId: number | null = null;
let tapTime = 0;
const toast = ref('');
let toastTimer = 0;

interface DragState {
  id: number;
  dr: number;
  dc: number;
  x: number;
  y: number;
  prevRow: number;
  prevCol: number;
  startX: number;
  startY: number;
  moved: boolean;
}
let drag: DragState | null = null;

/* ------------------------------------------------------------------ */
/* 绘图工具                                                            */
/* ------------------------------------------------------------------ */
function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr);
  g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.closePath();
}

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${gg},${b})`;
}

function formatTime(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function slotRect(slot: number): { x: number; y: number; w: number; h: number } {
  if (MOBILE) {
    const col = slot % 4;
    const row = Math.floor(slot / 4);
    return {
      x: 20 + col * (TRAY_SLOT_W + 8),
      y: 812 + row * (TRAY_SLOT_H + 8),
      w: TRAY_SLOT_W,
      h: TRAY_SLOT_H
    };
  }
  if (TABLET) {
    if (slot < 3) {
      return { x: 70, y: 150 + slot * 170, w: TRAY_SLOT_W, h: TRAY_SLOT_H };
    }
    return {
      x: W - 70 - TRAY_SLOT_W,
      y: 100 + (slot - 3) * 136,
      w: TRAY_SLOT_W,
      h: TRAY_SLOT_H
    };
  }
  if (slot < 3) {
    return { x: 100, y: 206 + slot * 190, w: TRAY_SLOT_W, h: 160 };
  }
  return { x: W - 340, y: 174 + (slot - 3) * 118, w: TRAY_SLOT_W, h: TRAY_SLOT_H };
}

function pieceScale(p: ClassicPieceState): number {
  return p.row >= 0 ? CELL : TRAY_CELL;
}

function pieceAnchor(p: ClassicPieceState): { x: number; y: number } {
  if (drag && drag.id === p.id) return { x: drag.x, y: drag.y };
  if (p.row >= 0) return { x: BOARD_X + p.col * CELL, y: BOARD_Y + p.row * CELL };
  const s = slotRect(p.slot);
  const box = classicBox(p.id, p.rot);
  return {
    x: s.x + (s.w - box.w * TRAY_CELL) / 2,
    y: s.y + (s.h - box.h * TRAY_CELL) / 2
  };
}

/* ------------------------------------------------------------------ */
/* 绘制                                                                */
/* ------------------------------------------------------------------ */
function drawBackdrop(g: CanvasRenderingContext2D): void {
  const p = pal();
  const grad = g.createLinearGradient(0, 0, W * 0.7, H);
  grad.addColorStop(0, p.backdropA);
  grad.addColorStop(1, p.backdropB);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  const rg = g.createRadialGradient(W / 2, H * 0.34, 20, W / 2, H * 0.34, Math.max(W, H) * 0.72);
  rg.addColorStop(0, props.theme === 'dark' ? 'rgba(88, 132, 174, .08)' : 'rgba(255, 255, 255, .65)');
  rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, W, H);
}

function drawChevron(g: CanvasRenderingContext2D, cx: number, cy: number, dir: 1 | -1): void {
  const p = pal();
  const back = cx - dir * 8;
  const tip = cx + dir * 8;
  g.save();
  g.strokeStyle = p.nav;
  g.lineWidth = Math.max(3, MOBILE ? 4.4 : 3.6);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(back, cy - 16);
  g.lineTo(tip, cy);
  g.lineTo(back, cy + 16);
  g.stroke();
  g.restore();
}

function drawHeader(g: CanvasRenderingContext2D): void {
  const p = pal();
  const st = props.game;
  const cx = W / 2;

  // 计时器
  const end = st.finishedAt || Date.now();
  const sec = Math.max(0, (end - st.startedAt) / 1000);
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `600 ${MOBILE ? 14 : 13}px ${MONO}`;
  g.fillStyle = p.subText;
  g.fillText(formatTime(sec), cx, MOBILE ? 14 : TABLET ? 18 : 28);
  g.restore();

  // 日期标题
  const title = classicDateLabel(st.month, st.day);
  const titleY = MOBILE ? 52 : TABLET ? 60 : 98;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${MOBILE ? 44 : 50}px ${FONT}`;
  g.fillStyle = p.headerText;
  g.fillText(title, cx, titleY);
  const tw = g.measureText(title).width;
  g.restore();

  // 帮助信息按钮
  const ir = MOBILE ? 12 : 11;
  const ix = cx + tw / 2 + (MOBILE ? 32 : 32);
  const iy = titleY - 10;
  g.save();
  g.beginPath();
  g.arc(ix, iy, ir, 0, Math.PI * 2);
  g.strokeStyle = p.subText;
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = p.subText;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${MOBILE ? 13 : 12}px Georgia, serif`;
  g.fillText('i', ix, iy + 1);
  g.restore();
  INFO_RECT = { x: ix - ir - 8, y: iy - ir - 8, w: (ir + 8) * 2, h: (ir + 8) * 2 };

  // 左右切换日期的箭头
  const navY = titleY;
  const offset = MOBILE ? 150 : TABLET ? 190 : 196;
  drawChevron(g, cx - offset, navY, -1);
  drawChevron(g, cx + offset, navY, 1);
  PREV_RECT = { x: cx - offset - 32, y: navY - 32, w: 64, h: 64 };
  NEXT_RECT = { x: cx + offset - 32, y: navY - 32, w: 64, h: 64 };
}

function drawBoard(g: CanvasRenderingContext2D): void {
  const p = pal();
  const st = props.game;
  const pad = MOBILE ? 10 : TABLET ? 10 : 18;
  const radius = MOBILE ? 30 : TABLET ? 28 : 32;
  const panelX = BOARD_X - pad;
  const panelY = BOARD_Y - pad;
  const panelW = BOARD_W + pad * 2;
  const panelH = BOARD_H + pad * 2;

  // 背板卡片
  g.save();
  roundRect(g, panelX, panelY, panelW, panelH, radius);
  g.shadowColor = p.panelShadow;
  g.shadowBlur = MOBILE ? 54 : 38;
  g.shadowOffsetY = MOBILE ? 20 : 14;
  g.fillStyle = p.panel;
  g.fill();
  g.restore();

  g.save();
  roundRect(g, panelX, panelY, panelW, panelH, radius);
  g.strokeStyle = p.panelStroke;
  g.lineWidth = 1.4;
  g.stroke();
  g.restore();

  const inset = CELL * 0.055;
  const size = CELL - inset * 2;
  const cellRadius = CELL * 0.17;

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < CLASSIC_CELLS.length; i++) {
    const info = CLASSIC_CELLS[i];
    if (!info) continue;
    const x = BOARD_X + info.col * CELL;
    const y = BOARD_Y + info.row * CELL;
    const isTarget = st.target.includes(i);

    if (isTarget) {
      g.save();
      g.fillStyle = p.targetFill;
      roundRect(g, x + inset, y + inset, size, size, cellRadius);
      g.fill();
      if (p.targetStroke !== 'rgba(0, 0, 0, 0)') {
        g.strokeStyle = p.targetStroke;
        g.lineWidth = 1.4;
        g.stroke();
      }
      g.restore();
    } else {
      roundRect(g, x + inset, y + inset, size, size, cellRadius);
      const fill = g.createLinearGradient(0, y + inset, 0, y + inset + size);
      fill.addColorStop(0, p.cellA);
      fill.addColorStop(1, p.cellB);
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = p.cellStroke;
      g.lineWidth = 1;
      g.stroke();
    }

    g.fillStyle = isTarget ? p.targetText : p.cellText;
    const cx = x + CELL / 2;
    const cy = y + CELL / 2 + 1;
    if (info.kind === 'month') {
      g.font = `700 ${Math.round(CELL * 0.22)}px ${FONT}`;
    } else {
      g.font = `${isTarget ? 700 : 600} ${Math.round(CELL * 0.3)}px ${FONT}`;
    }
    g.fillText(info.label, cx, cy);
  }
}

/** 单格圆角方块拼接出的碎片（贴近参考图的糖果色方块） */
function drawClassicPiece(
  g: CanvasRenderingContext2D,
  id: number,
  rot: number,
  x: number,
  y: number,
  alpha: number,
  cell: number,
  outline?: string
): void {
  const shape = CLASSIC_PIECES[id];
  const coords = classicShapeCells(id, rot);

  const onBoard = cell === CELL;
  const inset = Math.max(1, cell * (onBoard ? 0.055 : 0.065));
  const size = cell - inset * 2;
  const rad = Math.max(2, cell * 0.19);

  g.save();
  g.globalAlpha = alpha;
  if (!onBoard) {
    g.shadowColor = pal().trayShadow;
    g.shadowBlur = cell * 0.3;
    g.shadowOffsetY = cell * 0.1;
  }
  for (const [r, c] of coords) {
    const x0 = x + c * cell + inset;
    const y0 = y + r * cell + inset;
    roundRect(g, x0, y0, size, size, rad);
    const grad = g.createLinearGradient(0, y0, 0, y0 + size);
    grad.addColorStop(0, shade(shape.color, 18));
    grad.addColorStop(0.55, shape.color);
    grad.addColorStop(1, shade(shape.color, -16));
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.3)';
    g.lineWidth = Math.max(0.8, cell * 0.022);
    g.stroke();
  }
  if (outline) {
    g.shadowBlur = 0;
    g.shadowOffsetY = 0;
    g.strokeStyle = outline;
    g.lineWidth = Math.max(3, cell * 0.09);
    for (const [r, c] of coords) {
      roundRect(g, x + c * cell + inset, y + r * cell + inset, size, size, rad);
      g.stroke();
    }
  }
  g.restore();
}

function drawPieces(g: CanvasRenderingContext2D): void {
  for (const p of props.game.pieces) {
    if (drag && drag.id === p.id) continue;
    const a = pieceAnchor(p);
    drawClassicPiece(g, p.id, p.rot, a.x, a.y, 1, pieceScale(p));
  }
}

function drawSelection(g: CanvasRenderingContext2D): void {
  if (!MOBILE || selectedId === null) return;
  const p = props.game.pieces[selectedId];
  if (!p || (drag && drag.id === p.id)) return;
  const a = pieceAnchor(p);
  const cell = pieceScale(p);
  const p2 = pal();
  g.save();
  g.shadowColor = p2.select;
  g.shadowBlur = Math.max(14, cell * 0.4);
  drawClassicPiece(g, p.id, p.rot, a.x, a.y, 1, cell, p2.select);
  g.restore();
}

function snapTarget(x: number, y: number): { row: number; col: number } | null {
  const row = Math.round((y - BOARD_Y) / CELL);
  const col = Math.round((x - BOARD_X) / CELL);
  if (row < 0 || row >= CLASSIC_ROWS || col < 0 || col >= CLASSIC_COLS) return null;
  if (Math.abs(y - (BOARD_Y + row * CELL)) > CELL * 0.9) return null;
  if (Math.abs(x - (BOARD_X + col * CELL)) > CELL * 0.9) return null;
  return { row, col };
}

function drawDragLayer(g: CanvasRenderingContext2D): void {
  if (!drag) return;
  const p = props.game.pieces[drag.id];
  const snap = snapTarget(drag.x, drag.y);
  if (snap) {
    const ok = canPlaceClassic(props.game, p.id, p.rot, snap.row, snap.col);
    drawClassicPiece(
      g,
      p.id,
      p.rot,
      BOARD_X + snap.col * CELL,
      BOARD_Y + snap.row * CELL,
      0.42,
      CELL,
      ok ? '#37c26a' : '#ef5350'
    );
  }
  drawClassicPiece(g, p.id, p.rot, drag.x, drag.y, 0.95, CELL);
}

function drawToast(g: CanvasRenderingContext2D): void {
  if (!toast.value) return;
  const p = pal();
  g.save();
  g.font = `500 ${MOBILE ? 18 : 14}px ${FONT}`;
  const tw = g.measureText(toast.value).width;
  const bw = tw + (MOBILE ? 52 : 40);
  const bh = MOBILE ? 44 : 36;
  const y = MOBILE ? H - 118 : H - 62;
  roundRect(g, W / 2 - bw / 2, y, bw, bh, bh / 2);
  g.fillStyle = p.toastBg;
  g.fill();
  g.fillStyle = p.toastText;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(toast.value, W / 2, y + bh / 2 + 1);
  g.restore();
}

/** 重建静态场景缓存 */
function rebuildScene(): void {
  if (!sceneCanvas) sceneCanvas = document.createElement('canvas');
  const pw = Math.round(W * sceneDpr);
  const ph = Math.round(H * sceneDpr);
  if (sceneCanvas.width !== pw) sceneCanvas.width = pw;
  if (sceneCanvas.height !== ph) sceneCanvas.height = ph;
  const g = sceneCanvas.getContext('2d', { alpha: false });
  if (!g) return;
  g.setTransform(sceneDpr, 0, 0, sceneDpr, 0, 0);
  drawBackdrop(g);
  drawHeader(g);
  drawBoard(g);
  drawPieces(g);
  sceneDirty = false;
}

function draw(): void {
  if (!ctx) return;
  if (sceneDirty || !sceneCanvas) rebuildScene();
  const g = ctx;
  g.clearRect(0, 0, W, H);
  if (sceneCanvas) g.drawImage(sceneCanvas, 0, 0, W, H);
  drawDragLayer(g);
  drawSelection(g);
  drawToast(g);
}

function requestDraw(): void {
  if (frameId) return;
  frameId = window.requestAnimationFrame(() => {
    frameId = 0;
    draw();
  });
}

/* ------------------------------------------------------------------ */
/* 交互                                                                */
/* ------------------------------------------------------------------ */
function toCanvas(e: { clientX: number; clientY: number }): { x: number; y: number } {
  const el = cv.value;
  if (!el) return { x: 0, y: 0 };
  const r = el.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height };
}

function inRect(x: number, y: number, r: { x: number; y: number; w: number; h: number }): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function hitPiece(x: number, y: number): ClassicPieceState | null {
  const st = props.game;
  for (let i = st.pieces.length - 1; i >= 0; i--) {
    const p = st.pieces[i];
    const cell = pieceScale(p);
    const a = pieceAnchor(p);
    for (const [dr, dc] of classicShapeCells(p.id, p.rot)) {
      const px = a.x + dc * cell;
      const py = a.y + dr * cell;
      if (x >= px && x <= px + cell && y >= py && y <= py + cell) return p;
    }
  }
  return null;
}

/** 移动端：托盘槽位背景命中的碎片（碎片本身可能只占槽位中间一小块） */
function hitTraySlot(x: number, y: number): ClassicPieceState | null {
  const st = props.game;
  for (const p of st.pieces) {
    if (p.row >= 0) continue;
    const r = slotRect(p.slot);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return p;
  }
  return null;
}

function flash(text: string): void {
  toast.value = text;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.value = '';
    draw();
  }, 2200);
}

function checkWin(): void {
  if (!props.won && isClassicSolved(props.game)) emit('win');
}

function setSelected(id: number | null): void {
  selectedId = id;
}

function onDown(e: PointerEvent): void {
  const { x, y } = toCanvas(e);

  // 顶部左右切换日期
  if (inRect(x, y, PREV_RECT)) {
    emit('prev-day');
    return;
  }
  if (inRect(x, y, NEXT_RECT)) {
    emit('next-day');
    return;
  }
  if (inRect(x, y, INFO_RECT)) {
    flash('拖拽碎片；双击或右键旋转；只露出当天的月份和日期');
    return;
  }

  if (props.won) return;
  const p = hitPiece(x, y);
  if (!p) {
    if (MOBILE) {
      // 双击托盘槽位背景也可以旋转该槽位里的碎片，不必精确点中碎片方块
      const slotPiece = hitTraySlot(x, y);
      if (slotPiece) {
        e.preventDefault();
        setSelected(slotPiece.id);
        const now = performance.now();
        if (tapId === slotPiece.id && now - tapTime < 340) {
          tapId = null;
          rotatePiece(slotPiece);
        } else {
          tapId = slotPiece.id;
          tapTime = now;
          draw();
        }
        return;
      }
      tapId = null;
      if (selectedId !== null) {
        setSelected(null);
        draw();
      }
    }
    return;
  }
  if (MOBILE) setSelected(p.id);
  e.preventDefault();
  const el = e.currentTarget as HTMLElement;
  if (el.setPointerCapture) {
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* 忽略 */
    }
  }
  const cell = pieceScale(p);
  const a = pieceAnchor(p);
  const dr = Math.max(0, Math.floor((y - a.y) / cell));
  const dc = Math.max(0, Math.floor((x - a.x) / cell));
  drag = {
    id: p.id,
    dr,
    dc,
    x: x - (dc + 0.5) * CELL,
    y: y - (dr + 0.5) * CELL,
    prevRow: p.row,
    prevCol: p.col,
    startX: x,
    startY: y,
    moved: false
  };
  p.row = -1;
  p.col = -1;
  props.game.moves++;
  if (cv.value) cv.value.style.cursor = 'grabbing';
  sceneDirty = true;
  draw();
}

function onMove(e: PointerEvent): void {
  const { x, y } = toCanvas(e);
  if (!drag) {
    if (!cv.value) return;
    if (inRect(x, y, PREV_RECT) || inRect(x, y, NEXT_RECT) || inRect(x, y, INFO_RECT)) {
      cv.value.style.cursor = 'pointer';
    } else {
      cv.value.style.cursor = hitPiece(x, y) && !props.won ? 'grab' : 'default';
    }
    return;
  }
  if (!drag.moved && Math.hypot(x - drag.startX, y - drag.startY) > 10) {
    drag.moved = true;
  }
  drag.x = x - (drag.dc + 0.5) * CELL;
  drag.y = y - (drag.dr + 0.5) * CELL;
  requestDraw();
}

function onUp(): void {
  if (!drag) return;
  const d = drag;
  drag = null;
  const p = props.game.pieces[d.id];
  const box = classicBox(p.id, p.rot);
  const cx = d.x + (box.w * CELL) / 2;
  const cy = d.y + (box.h * CELL) / 2;
  const overBoard =
    cx >= BOARD_X - CELL / 2 &&
    cx <= BOARD_X + BOARD_W + CELL / 2 &&
    cy >= BOARD_Y - CELL / 2 &&
    cy <= BOARD_Y + BOARD_H + CELL / 2;
  const snap = overBoard ? snapTarget(d.x, d.y) : null;
  if (snap && canPlaceClassic(props.game, p.id, p.rot, snap.row, snap.col)) {
    p.row = snap.row;
    p.col = snap.col;
  } else if (!overBoard) {
    p.row = -1;
    p.col = -1;
  } else if (d.prevRow >= 0 && canPlaceClassic(props.game, p.id, p.rot, d.prevRow, d.prevCol)) {
    p.row = d.prevRow;
    p.col = d.prevCol;
  } else {
    p.row = -1;
    p.col = -1;
  }
  if (cv.value) cv.value.style.cursor = 'default';
  sceneDirty = true;
  checkWin();
  draw();

  if (!MOBILE) return;
  if (d.moved) {
    tapId = null;
    return;
  }
  const now = performance.now();
  if (tapId === p.id && now - tapTime < 340) {
    tapId = null;
    rotatePiece(p);
  } else {
    tapId = p.id;
    tapTime = now;
  }
}

function rotatePiece(p: ClassicPieceState): void {
  const id = p.id;
  const oldRot = p.rot;
  const newRot = nextClassicRotation(id, oldRot);
  const oldBox = classicBox(id, oldRot);
  const newBox = classicBox(id, newRot);
  const scale = pieceScale(p);
  const a = pieceAnchor(p);
  const cx = a.x + (oldBox.w * scale) / 2;
  const cy = a.y + (oldBox.h * scale) / 2;

  p.rot = newRot;
  if (p.row >= 0) {
    const row = Math.round((cy - (newBox.h * CELL) / 2 - BOARD_Y) / CELL);
    const col = Math.round((cx - (newBox.w * CELL) / 2 - BOARD_X) / CELL);
    if (canPlaceClassic(props.game, id, newRot, row, col)) {
      p.row = row;
      p.col = col;
    } else {
      p.row = -1;
      p.col = -1;
      flash('旋转后放不下了，已放回托盘');
    }
  }
  props.game.moves++;
  sceneDirty = true;
  checkWin();
  draw();
}

function onContextMenu(e: MouseEvent): void {
  e.preventDefault();
  if (MOBILE || props.won) return;
  const { x, y } = toCanvas(e);
  const p = hitPiece(x, y);
  if (p) rotatePiece(p);
}

function onDblClick(e: MouseEvent): void {
  if (MOBILE || props.won) return;
  const { x, y } = toCanvas(e);
  const p = hitPiece(x, y);
  if (p) rotatePiece(p);
}

/* ------------------------------------------------------------------ */
/* 生命周期                                                            */
/* ------------------------------------------------------------------ */
function resizeCanvas(): void {
  const el = cv.value;
  if (!el) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  sceneDpr = dpr;
  el.width = Math.round(W * dpr);
  el.height = Math.round(H * dpr);
  ctx = el.getContext('2d', { alpha: false });
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  sceneDirty = true;
}

/** 视口尺寸/方向变化时，在手机、平板、桌面布局间切换 */
function onViewportResize(): void {
  const prevTablet = TABLET;
  const prevMobile = MOBILE;
  applyLayout();
  if (prevTablet !== TABLET || prevMobile !== MOBILE) {
    drag = null;
    tapId = null;
    setSelected(null);
    resizeCanvas();
    draw();
  }
}

onMounted(async () => {
  await nextTick();
  resizeCanvas();
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('resize', onViewportResize);
  draw();
  timerId = window.setInterval(() => {
    if (!props.won) {
      sceneDirty = true;
      draw();
    }
  }, 1000);
});

onBeforeUnmount(() => {
  window.clearTimeout(toastTimer);
  if (frameId) window.cancelAnimationFrame(frameId);
  if (timerId) window.clearInterval(timerId);
  window.removeEventListener('pointerup', onUp);
  window.removeEventListener('pointercancel', onUp);
  window.removeEventListener('resize', onViewportResize);
});

watch(
  () => props.layout,
  () => {
    drag = null;
    tapId = null;
    setSelected(null);
    applyLayout();
    resizeCanvas();
    draw();
  }
);

watch(
  () => props.game,
  () => {
    drag = null;
    tapId = null;
    setSelected(null);
    sceneDirty = true;
    draw();
  }
);

watch(
  () => props.game,
  () => {
    sceneDirty = true;
    draw();
  },
  { deep: true }
);

watch(
  () => props.theme,
  () => {
    sceneDirty = true;
    draw();
  }
);

watch(
  () => props.won,
  () => {
    sceneDirty = true;
    draw();
  }
);
</script>

<template>
  <canvas
    ref="cv"
    class="classic-canvas"
    :class="{ 'is-mobile': isMobileLayout, 'is-tablet': isTabletLayout }"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
    @contextmenu="onContextMenu"
    @dblclick="onDblClick"
  />
</template>

<style scoped>
.classic-canvas {
  width: min(100%, calc((100vh - 92px) * 1.6977));
  max-width: 1460px;
  height: auto;
  display: block;
  margin: 0 auto;
  border-radius: 18px;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  background: transparent;
}

.classic-canvas.is-mobile {
  /* 移动端 / 竖屏平板：按 800:1110 比例在可用宽高内等比缩放 */
  width: min(100%, calc((100vh - 116px) * 0.7207));
  max-width: 100%;
  height: auto;
  border-radius: 14px;
}

.classic-canvas.is-tablet {
  /* 横屏平板：使用平板专用画布比例，优先填满可用宽高 */
  width: min(100%, calc((100vh - 116px) * 1.5));
  max-width: 1200px;
  height: auto;
  border-radius: 18px;
}
</style>
