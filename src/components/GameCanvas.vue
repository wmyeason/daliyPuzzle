<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { CELLS, COLS, ROWS, WEEKDAY_NAMES } from '../game/board';
import { PIECES } from '../game/pieces';
import {
  canPlace,
  isSolved,
  nextRot,
  pieceBox,
  shapeCells,
  type GameState,
  type PieceState
} from '../game/engine';

/* ------------------------------------------------------------------ */
/* 布局参数（逻辑像素，画布整体由 CSS 等比缩放）                        */
/* 支持桌面横版与移动端竖版两套布局，由 layout prop 切换                */
/* ------------------------------------------------------------------ */
let W = 1460;
let H = 820;
let CELL = 70;
let TRAY_CELL = 34;
let BOARD_W = COLS * CELL;
let BOARD_H = ROWS * CELL;
let BOARD_X = (W - BOARD_W) / 2;
let BOARD_Y = 200;
let DATE_TOP = 18;
let DATE_H = 130;
let SIDE_TOP = 206;
let PANEL_X = [30, 1080];
let PANEL_W = 350;
let PANEL_PAD = 16;
let SLOT_W = 153;
let SLOT_H = 148;
let SLOT_GAP_X = 12;
let SLOT_GAP_Y = 12;
const SIDE_SLOT_COUNT = 5;

/** 当前是否移动端竖版布局 */
let MOBILE = false;
/** 当前是否横屏平板布局 */
let TABLET = false;
/** 移动端底部整块托盘区域 */
let TRAY_PANEL = { x: 0, y: 0, w: 0, h: 0 };

const FONT = '"PingFang SC","Microsoft YaHei","Hiragino Sans GB","Noto Sans SC",sans-serif';
const WEEK_CN = ['日', '一', '二', '三', '四', '五', '六'];

/* ------------------------------------------------------------------ */
/* 主题调色板                                                          */
/* ------------------------------------------------------------------ */
interface Palette {
  backdrop: [string, string, string];
  boardGrad: [string, string];
  gridLine: string;
  boardEdge: string;
  cellFill: string;
  cellFillTarget: string;
  cellStroke: string;
  cellStrokeTarget: string;
  cellText: string;
  cellTextTarget: string;
  cellGlow: string;
  accent: string;
  panelFill: string;
  panelStroke: string;
  slotEmpty: string;
  slotOcc: string;
  slotStroke: string;
  slotStrokeSolid: string;
  label: string;
  labelLine: string;
  bannerTop: string;
  bannerBottom: string;
  bannerStroke: string;
  bannerDivider: string;
  dateColor: string;
  subColor: string;
  weekColor: string;
  progNum: string;
  progLabel: string;
  toastBg: string;
  toastText: string;
}

const DARK: Palette = {
  backdrop: ['#1b2b3f', '#152438', '#102033'],
  boardGrad: ['#18344e', '#11263a'],
  gridLine: 'rgba(123,183,228,.12)',
  boardEdge: 'rgba(120,181,226,.25)',
  cellFill: 'rgba(229,241,251,.9)',
  cellFillTarget: '#dff5ff',
  cellStroke: 'rgba(164,205,236,.42)',
  cellStrokeTarget: '#8bd8ff',
  cellText: '#294f70',
  cellTextTarget: '#145b88',
  cellGlow: 'rgba(95,198,255,.9)',
  accent: '#7fd4ff',
  panelFill: 'rgba(23,45,68,.66)',
  panelStroke: 'rgba(126,175,219,.18)',
  slotEmpty: 'rgba(90,144,190,.06)',
  slotOcc: 'rgba(105,162,206,.12)',
  slotStroke: 'rgba(126,183,229,.24)',
  slotStrokeSolid: 'rgba(98,153,195,.2)',
  label: 'rgba(178,209,236,.72)',
  labelLine: 'rgba(111,170,218,.28)',
  bannerTop: 'rgba(37,66,94,.78)',
  bannerBottom: 'rgba(19,41,61,.72)',
  bannerStroke: 'rgba(131,190,232,.2)',
  bannerDivider: 'rgba(131,190,232,.18)',
  dateColor: '#eef8ff',
  subColor: 'rgba(178,210,233,.72)',
  weekColor: '#8ed5ff',
  progNum: '#eef8ff',
  progLabel: 'rgba(178,210,233,.66)',
  toastBg: 'rgba(22,43,63,.94)',
  toastText: 'rgba(239,249,255,.94)'
};

const LIGHT: Palette = {
  backdrop: ['#f2f7fd', '#e9f1f9', '#e1ebf5'],
  boardGrad: ['#2d5272', '#193a57'],
  gridLine: 'rgba(158,211,248,.12)',
  boardEdge: 'rgba(130,195,239,.34)',
  cellFill: '#f7fbfe',
  cellFillTarget: '#e6f8ff',
  cellStroke: 'rgba(142,178,211,.48)',
  cellStrokeTarget: '#75c9f3',
  cellText: '#385b7b',
  cellTextTarget: '#14608c',
  cellGlow: 'rgba(88,190,244,.78)',
  accent: '#3b9bd0',
  panelFill: 'rgba(255,255,255,.64)',
  panelStroke: 'rgba(111,150,190,.2)',
  slotEmpty: 'rgba(214,230,245,.42)',
  slotOcc: 'rgba(236,246,255,.8)',
  slotStroke: 'rgba(105,155,201,.34)',
  slotStrokeSolid: 'rgba(90,142,187,.23)',
  label: '#547899',
  labelLine: 'rgba(84,129,169,.22)',
  bannerTop: 'rgba(255,255,255,.9)',
  bannerBottom: 'rgba(232,242,252,.84)',
  bannerStroke: 'rgba(99,143,185,.22)',
  bannerDivider: 'rgba(99,143,185,.2)',
  dateColor: '#193b5a',
  subColor: '#63829f',
  weekColor: '#267fae',
  progNum: '#173a59',
  progLabel: '#6a89a5',
  toastBg: 'rgba(248,252,255,.96)',
  toastText: '#315677'
};

/** 原木 / 护眼纸感风格 */
const WOOD: Palette = {
  backdrop: ['#fcf9f4', '#f7f2ea', '#f2ece1'],
  boardGrad: ['#fffefb', '#fbf7f0'],
  gridLine: 'rgba(0,0,0,0)',
  boardEdge: 'rgba(0,0,0,0)',
  cellFill: '#efe9df',
  cellFillTarget: '#2f2b28',
  cellStroke: 'rgba(0,0,0,0)',
  cellStrokeTarget: 'rgba(0,0,0,0)',
  cellText: '#5c5449',
  cellTextTarget: '#fffaf2',
  cellGlow: 'rgba(0,0,0,0)',
  accent: '#c9803f',
  panelFill: 'rgba(0,0,0,0)',
  panelStroke: 'rgba(0,0,0,0)',
  slotEmpty: 'rgba(0,0,0,0)',
  slotOcc: 'rgba(0,0,0,0)',
  slotStroke: 'rgba(0,0,0,0)',
  slotStrokeSolid: 'rgba(0,0,0,0)',
  label: '#a89f92',
  labelLine: 'rgba(0,0,0,0)',
  bannerTop: 'rgba(0,0,0,0)',
  bannerBottom: 'rgba(0,0,0,0)',
  bannerStroke: 'rgba(0,0,0,0)',
  bannerDivider: 'rgba(0,0,0,0)',
  dateColor: '#3c342b',
  subColor: '#8d8274',
  weekColor: '#c9803f',
  progNum: '#3c342b',
  progLabel: '#8d8274',
  toastBg: 'rgba(60,52,43,.92)',
  toastText: '#fff8ee'
};

/* ------------------------------------------------------------------ */
/* props / emits                                                       */
/* ------------------------------------------------------------------ */
const props = defineProps<{
  game: GameState;
  won: boolean;
  theme?: 'light' | 'dark' | 'wood';
  layout?: 'desktop' | 'mobile';
}>();
const emit = defineEmits<{ (e: 'win'): void }>();

const game = computed(() => props.game);
const isMobileLayout = computed(() => props.layout === 'mobile');
/** 横屏平板布局状态（模板 class 使用） */
const isTabletLayout = ref(false);

function pal(): Palette {
  if (props.theme === 'dark') return DARK;
  if (props.theme === 'wood') return WOOD;
  return LIGHT;
}

/** 根据 layout 切换画布尺寸与排版参数 */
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
    // 移动端：竖版画布，背板在上、碎片托盘在下
    W = 800;
    H = 1194;
    CELL = 100;
    TRAY_CELL = 36;
    BOARD_W = COLS * CELL;
    BOARD_H = ROWS * CELL;
    BOARD_X = (W - BOARD_W) / 2;
    BOARD_Y = 36;
    DATE_TOP = 4;
    DATE_H = 24;
    // 槽位需容纳 4 格长条在任何旋转态下的包围盒（4 × TRAY_CELL）
    SLOT_W = 148;
    SLOT_H = 148;
    SLOT_GAP_X = 6;
    SLOT_GAP_Y = 4;
    TRAY_PANEL = { x: 12, y: 846, w: W - 24, h: 338 };
  } else if (TABLET) {
    // 横屏平板：背板居中、碎片分列两侧，棋盘和碎片整体放大
    W = 1200;
    H = 800;
    CELL = 82;
    TRAY_CELL = 30;
    BOARD_W = COLS * CELL;
    BOARD_H = ROWS * CELL;
    BOARD_X = (W - BOARD_W) / 2;
    BOARD_Y = 64;
    DATE_TOP = 10;
    DATE_H = 44;
    SIDE_TOP = 150;
    PANEL_X = [10, 910];
    PANEL_W = 280;
    PANEL_PAD = 10;
    SLOT_W = 126;
    SLOT_H = 126;
    SLOT_GAP_X = 8;
    SLOT_GAP_Y = 8;
    TRAY_PANEL = { x: 0, y: 0, w: 0, h: 0 };
  } else {
    // 桌面端：横版画布，背板居中、碎片分列两侧
    W = 1460;
    H = 820;
    CELL = 70;
    TRAY_CELL = 34;
    BOARD_W = COLS * CELL;
    BOARD_H = ROWS * CELL;
    BOARD_X = (W - BOARD_W) / 2;
    BOARD_Y = 200;
    DATE_TOP = 18;
    DATE_H = 130;
    SIDE_TOP = 206;
    PANEL_X = [30, 1080];
    PANEL_W = 350;
    PANEL_PAD = 16;
    SLOT_W = 153;
    SLOT_H = 148;
    SLOT_GAP_X = 12;
    SLOT_GAP_Y = 12;
    TRAY_PANEL = { x: 0, y: 0, w: 0, h: 0 };
  }
}

applyLayout();

/* ------------------------------------------------------------------ */
/* 内部状态                                                            */
/* ------------------------------------------------------------------ */
const cv = ref<HTMLCanvasElement | null>(null);
let ctx: CanvasRenderingContext2D | null = null;
let boardTexture: HTMLCanvasElement | null = null;
/* 静态场景缓存：背景 / 横幅 / 托盘 / 背板只在状态变化时重绘，
   拖动过程中仅重绘碎片层，避免手机端每帧重绘整幅画布导致卡顿 */
let sceneCanvas: HTMLCanvasElement | null = null;
let sceneDpr = 1;
let sceneDirty = true;
let frameId = 0;
/** 移动端当前选中的碎片 id */
let selectedId: number | null = null;
/* 移动端双击旋转：点击判定与旋转后的发光脉冲 */
let tapId: number | null = null;
let tapTime = 0;
let pulseId: number | null = null;
let pulseStart = 0;
let pulseFrame = 0;
const toast = ref('');
let toastTimer = 0;

interface DragState {
  id: number;
  dr: number; // 抓取的相对格行（用于拖起后保持该格在指针下）
  dc: number;
  x: number; // 当前绘制锚点（背板坐标，按 CELL 放大）
  y: number;
  prevRow: number;
  prevCol: number;
  /** 按下时的指针位置（用于区分点击与拖动） */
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

/** 由格子集合求并集轮廓（返回格子坐标下的有序顶点，可围成一条闭合折线） */
function unionOutline(cellSet: Set<number>, w: number, h: number): Array<[number, number]> {
  const has = (r: number, c: number) => cellSet.has(r * 100 + c);
  const edges: Array<[number, number, number, number]> = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      if (!has(r, c)) continue;
      if (!has(r - 1, c)) edges.push([c, r, c + 1, r]);
      if (!has(r, c + 1)) edges.push([c + 1, r, c + 1, r + 1]);
      if (!has(r + 1, c)) edges.push([c + 1, r + 1, c, r + 1]);
      if (!has(r, c - 1)) edges.push([c, r + 1, c, r]);
    }
  }
  if (edges.length === 0) return [];

  const byStart = new Map<string, number[]>();
  edges.forEach((e, i) => {
    const k = `${e[0]},${e[1]}`;
    const arr = byStart.get(k);
    if (arr) arr.push(i);
    else byStart.set(k, [i]);
  });

  const used = new Array<boolean>(edges.length).fill(false);
  const out: Array<[number, number]> = [[edges[0][0], edges[0][1]]];
  used[0] = true;
  let end: [number, number] = [edges[0][2], edges[0][3]];
  for (let step = 0; step < edges.length; step++) {
    const cand = byStart.get(`${end[0]},${end[1]}`) || [];
    let nxt = -1;
    for (const i of cand) if (!used[i]) { nxt = i; break; }
    if (nxt === -1) break;
    used[nxt] = true;
    out.push([edges[nxt][0], edges[nxt][1]]);
    end = [edges[nxt][2], edges[nxt][3]];
  }
  return out;
}

/** 把矩形折线描成圆角路径 */
function tracePath(g: CanvasRenderingContext2D, pts: Array<[number, number]>, radius: number): void {
  const n = pts.length;
  // 必须先重置当前路径：否则 fill() 会把同一 context 上此前累积的所有子路径一起填充
  // （最后一个碎片会用它自己的配色重绘此前所有碎片，甚至把背板最后一个格也盖成灰色）
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const prev = pts[(i - 1 + n) % n];
    const cur = pts[i];
    const nxt = pts[(i + 1) % n];
    const l1 = Math.hypot(prev[0] - cur[0], prev[1] - cur[1]) || 1;
    const l2 = Math.hypot(nxt[0] - cur[0], nxt[1] - cur[1]) || 1;
    const r1 = Math.min(radius, l1 / 2);
    const r2 = Math.min(radius, l2 / 2);
    const p1x = cur[0] + ((prev[0] - cur[0]) / l1) * r1;
    const p1y = cur[1] + ((prev[1] - cur[1]) / l1) * r1;
    const p2x = cur[0] + ((nxt[0] - cur[0]) / l2) * r2;
    const p2y = cur[1] + ((nxt[1] - cur[1]) / l2) * r2;
    if (i === 0) g.moveTo(p1x, p1y);
    else g.lineTo(p1x, p1y);
    g.quadraticCurveTo(cur[0], cur[1], p2x, p2y);
  }
  g.closePath();
}

/** 程序化生成科技感背板贴图 */
function makeBoardTexture(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return c;
  const p = pal();
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, p.boardGrad[0]);
  grad.addColorStop(0.55, p.boardGrad[1]);
  grad.addColorStop(1, p.boardGrad[0]);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  g.save();
  g.strokeStyle = p.gridLine;
  g.lineWidth = 1;
  for (let x = 0; x <= w; x += 24) {
    g.beginPath();
    g.moveTo(x + 0.5, 0);
    g.lineTo(x + 0.5, h);
    g.stroke();
  }
  for (let y = 0; y <= h; y += 24) {
    g.beginPath();
    g.moveTo(0, y + 0.5);
    g.lineTo(w, y + 0.5);
    g.stroke();
  }
  g.restore();

  g.save();
  g.strokeStyle = p.gridLine;
  g.globalAlpha = 0.7;
  for (let i = 0; i < 8; i++) {
    const x = 12 + i * 50;
    g.beginPath();
    g.moveTo(x, h);
    g.lineTo(x + 34, h - 34);
    g.stroke();
  }
  g.restore();

  const vg = g.createRadialGradient(w / 2, h * 0.35, 30, w / 2, h / 2, Math.max(w, h) * 0.72);
  vg.addColorStop(0, 'rgba(108,184,238,.08)');
  vg.addColorStop(0.55, 'rgba(24,54,78,0)');
  vg.addColorStop(1, 'rgba(5,20,34,.32)');
  g.fillStyle = vg;
  g.fillRect(0, 0, w, h);
  return c;
}

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${gg},${b})`;
}

/* ------------------------------------------------------------------ */
/* 侧栏 / 槽位布局                                                      */
/* ------------------------------------------------------------------ */
function slotRect(slot: number): { x: number; y: number; w: number; h: number } {
  if (MOBILE) {
    // 移动端：底部托盘 5 列 × 2 行
    const col = slot % 5;
    const row = Math.floor(slot / 5);
    return {
      x: TRAY_PANEL.x + 6 + col * (SLOT_W + SLOT_GAP_X),
      y: TRAY_PANEL.y + 30 + row * (SLOT_H + SLOT_GAP_Y),
      w: SLOT_W,
      h: SLOT_H
    };
  }
  const side = slot < SIDE_SLOT_COUNT ? 0 : 1;
  const local = slot < SIDE_SLOT_COUNT ? slot : slot - SIDE_SLOT_COUNT;
  const col = local % 2;
  const rowIdx = Math.floor(local / 2);
  const centered = local === 4;
  return {
    x:
      PANEL_X[side] +
      PANEL_PAD +
      (centered ? (PANEL_W - PANEL_PAD * 2 - SLOT_W) / 2 : col * (SLOT_W + SLOT_GAP_X)),
    y: SIDE_TOP + 58 + rowIdx * (SLOT_H + SLOT_GAP_Y),
    w: SLOT_W,
    h: SLOT_H
  };
}

function panelRect(side: number): { x: number; y: number; w: number; h: number } {
  const rows = Math.ceil(SIDE_SLOT_COUNT / 2);
  return {
    x: PANEL_X[side],
    y: SIDE_TOP,
    w: PANEL_W,
    h: 58 + rows * (SLOT_H + SLOT_GAP_Y) + 14
  };
}

function pieceScale(p: PieceState): number {
  return p.row >= 0 ? CELL : TRAY_CELL;
}

function pieceAnchor(p: PieceState): { x: number; y: number } {
  if (drag && drag.id === p.id) return { x: drag.x, y: drag.y };
  if (p.row >= 0) return { x: BOARD_X + p.col * CELL, y: BOARD_Y + p.row * CELL };
  const s = slotRect(p.slot);
  const cell = TRAY_CELL;
  const box = pieceBox(p.id, p.rot);
  return { x: s.x + (s.w - box.w * cell) / 2, y: s.y + (s.h - box.h * cell) / 2 };
}

/* ------------------------------------------------------------------ */
/* 绘制                                                                */
/* ------------------------------------------------------------------ */
interface PieceOutline {
  pts: Array<[number, number]>;
  rad: number;
  w: number;
  h: number;
}

/** 计算碎片并集轮廓（画碎片与选中描边共用） */
function pieceOutline(id: number, rot: number, x: number, y: number, cell: number): PieceOutline {
  const cells = shapeCells(id, rot);
  const set = new Set<number>();
  let maxR = 0;
  let maxC = 0;
  for (const [r, c] of cells) {
    set.add(r * 100 + c);
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  const w = maxC + 1;
  const h = maxR + 1;
  const raw = unionOutline(set, w, h);
  const onBoard = cell === CELL;
  const inset = onBoard ? 0 : Math.max(1, cell * 0.08);
  const rad = Math.max(1.2, cell * (onBoard ? 0.022 : 0.16));
  const pts = raw.map(
    ([a, b]) => [x + inset + a * (cell - inset * 2), y + inset + b * (cell - inset * 2)] as [number, number]
  );
  return { pts, rad, w, h };
}

/** 原木风格：每个碎片按单格圆角方块分开绘制 */
function drawPieceCells(
  g: CanvasRenderingContext2D,
  id: number,
  rot: number,
  x: number,
  y: number,
  alpha: number,
  outline: string | undefined,
  cell: number
): void {
  const cells = shapeCells(id, rot);
  const onBoard = cell === CELL;
  const inset = Math.max(1, cell * (onBoard ? 0.055 : 0.06));
  const rad = Math.max(2, cell * 0.2);
  const size = cell - inset * 2;

  g.save();
  g.globalAlpha = alpha;
  if (!onBoard) {
    g.shadowColor = 'rgba(120,95,65,.2)';
    g.shadowBlur = cell * 0.18;
    g.shadowOffsetY = cell * 0.07;
  }
  for (const [r, c] of cells) {
    const x0 = x + c * cell + inset;
    const y0 = y + r * cell + inset;
    roundRect(g, x0, y0, size, size, rad);
    const grad = g.createLinearGradient(0, y0, 0, y0 + size);
    grad.addColorStop(0, shade(PIECES[id].color, 12));
    grad.addColorStop(1, shade(PIECES[id].color, -6));
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.22)';
    g.lineWidth = Math.max(1, cell * 0.02);
    g.stroke();
  }
  if (outline) {
    g.shadowBlur = 0;
    g.shadowOffsetY = 0;
    g.strokeStyle = outline;
    g.lineWidth = Math.max(2.5, cell * 0.08);
    for (const [r, c] of cells) {
      roundRect(g, x + c * cell + inset, y + r * cell + inset, size, size, rad);
      g.stroke();
    }
  }
  g.restore();
}

function drawPiece(
  g: CanvasRenderingContext2D,
  id: number,
  rot: number,
  x: number,
  y: number,
  alpha: number,
  outline?: string,
  cell: number = CELL
): void {
  if (props.theme === 'wood') {
    drawPieceCells(g, id, rot, x, y, alpha, outline, cell);
    return;
  }
  const { pts, rad, w, h } = pieceOutline(id, rot, x, y, cell);
  if (pts.length < 3) return;
  const onBoard = cell === CELL;

  g.save();
  g.globalAlpha = alpha;

  if (!onBoard) {
    g.save();
    g.translate(0, Math.max(2, cell * 0.07));
    tracePath(g, pts, rad);
    g.fillStyle = 'rgba(22,44,66,.24)';
    g.fill();
    g.restore();
  }

  tracePath(g, pts, rad);
  const grad = g.createLinearGradient(x, y, x + w * cell, y + h * cell);
  grad.addColorStop(0, shade(PIECES[id].color, 15));
  grad.addColorStop(0.45, PIECES[id].color);
  grad.addColorStop(1, shade(PIECES[id].color, -38));
  g.fillStyle = grad;
  g.fill();

  g.lineWidth = onBoard ? 1 : Math.max(1, cell * 0.035);
  g.strokeStyle = onBoard ? 'rgba(226,244,255,.5)' : 'rgba(255,255,255,.48)';
  g.stroke();

  if (onBoard) {
    g.save();
    g.globalAlpha = alpha * 0.28;
    g.strokeStyle = '#e8f8ff';
    g.lineWidth = 0.8;
    g.translate(0, -1);
    g.stroke();
    g.restore();
  }

  if (outline) {
    g.lineWidth = Math.max(2, cell * 0.08);
    g.strokeStyle = outline;
    g.stroke();
  }
  g.restore();
}

/** 移动端：给选中的碎片画一圈发光描边，双击旋转后附带一次脉冲动画 */
function drawSelection(g: CanvasRenderingContext2D): void {
  if (!MOBILE || selectedId === null) return;
  const piece = game.value.pieces[selectedId];
  if (!piece) return;
  const dragging = !!drag && drag.id === piece.id;
  const cell = dragging ? CELL : pieceScale(piece);
  const anchor = pieceAnchor(piece);

  const pulsing = pulseId !== null && pulseId === selectedId;
  const pt = pulsing ? Math.min(1, (performance.now() - pulseStart) / 320) : 1;

  // 原木风格：按单格绘制暖色描边
  if (props.theme === 'wood') {
    const cells = shapeCells(piece.id, piece.rot);
    const inset = Math.max(1, cell * (cell === CELL ? 0.055 : 0.06));
    const rad = Math.max(2, cell * 0.2);
    const size = cell - inset * 2;
    const each = (fn: () => void) => {
      for (const [r, c] of cells) {
        roundRect(g, anchor.x + c * cell + inset, anchor.y + r * cell + inset, size, size, rad);
        fn();
      }
    };
    g.save();
    if (pt < 1) {
      g.globalAlpha = (1 - pt) * 0.45;
      g.fillStyle = '#ffffff';
      each(() => g.fill());
    }
    g.globalAlpha = 1;
    g.shadowColor = '#e0a05c';
    g.shadowBlur = Math.max(16, cell * 0.45);
    g.strokeStyle = '#d9823c';
    g.lineWidth = Math.max(3, cell * 0.09);
    each(() => g.stroke());
    if (pt < 1) {
      g.globalAlpha = (1 - pt) * 0.65;
      g.strokeStyle = '#e0a05c';
      g.lineWidth = Math.max(3, cell * 0.09) + cell * 0.22 * pt;
      each(() => g.stroke());
    }
    g.shadowBlur = 0;
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.lineWidth = Math.max(1.2, cell * 0.028);
    each(() => g.stroke());
    g.restore();
    return;
  }

  const { pts, rad } = pieceOutline(piece.id, piece.rot, anchor.x, anchor.y, cell);
  if (pts.length < 3) return;

  const p = pal();

  g.save();
  tracePath(g, pts, rad);
  // 旋转瞬间：碎片白色闪光
  if (pt < 1) {
    g.globalAlpha = (1 - pt) * 0.45;
    g.fillStyle = '#ffffff';
    g.fill();
  }
  // 外圈柔光
  g.globalAlpha = 0.32;
  g.shadowColor = p.cellGlow;
  g.shadowBlur = Math.max(20, cell * 0.55);
  g.strokeStyle = p.accent;
  g.lineWidth = Math.max(8, cell * 0.22);
  g.stroke();
  // 主描边
  g.globalAlpha = 1;
  g.lineWidth = Math.max(3, cell * 0.09);
  g.stroke();
  // 旋转脉冲：向外扩散的光环
  if (pt < 1) {
    g.globalAlpha = (1 - pt) * 0.65;
    g.shadowColor = p.cellGlow;
    g.shadowBlur = Math.max(22, cell * 0.5);
    g.strokeStyle = p.accent;
    g.lineWidth = Math.max(3, cell * 0.09) + cell * 0.22 * pt;
    g.stroke();
  }
  g.shadowBlur = 0;
  // 内侧高光
  g.globalAlpha = 1;
  g.strokeStyle = 'rgba(255,255,255,.95)';
  g.lineWidth = Math.max(1.2, cell * 0.028);
  g.stroke();
  g.restore();
}

/** 双击旋转后的发光脉冲动画 */
function startRotatePulse(id: number): void {
  pulseId = id;
  pulseStart = performance.now();
  if (pulseFrame) window.cancelAnimationFrame(pulseFrame);
  const tick = (): void => {
    if (performance.now() - pulseStart >= 320) {
      pulseId = null;
      pulseFrame = 0;
      draw();
      return;
    }
    draw();
    pulseFrame = window.requestAnimationFrame(tick);
  };
  pulseFrame = window.requestAnimationFrame(tick);
}

function drawBackdrop(g: CanvasRenderingContext2D): void {
  const p = pal();
  const grad = g.createLinearGradient(0, 0, W * 0.85, H);
  grad.addColorStop(0, p.backdrop[0]);
  grad.addColorStop(0.55, p.backdrop[1]);
  grad.addColorStop(1, p.backdrop[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // 原木风格不需要科技感点阵
  if (props.theme === 'wood') return;

  g.save();
  g.fillStyle = 'rgba(86,149,197,.09)';
  for (let y = 24; y < H; y += 32) {
    for (let x = 24; x < W; x += 32) {
      const fade = 1 - Math.min(1, Math.hypot(x - W / 2, y - H / 2) / (W * 0.8));
      g.globalAlpha = Math.max(0, fade) * 0.7;
      g.beginPath();
      g.arc(x, y, 1.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

function sectionLabel(g: CanvasRenderingContext2D, x: number, y: number, text: string): void {
  const p = pal();
  g.font = `600 ${MOBILE ? 18 : 14}px ${FONT}`;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillStyle = p.label;
  g.fillText(text, x, y);
  const wdt = g.measureText(text).width;
  g.fillStyle = p.labelLine;
  g.fillRect(x, y + 7, wdt, 2);
}

function drawDateBanner(g: CanvasRenderingContext2D): void {
  const p = pal();
  const st = game.value;

  // 移动端 / 横屏平板：压缩为单行标题，给棋盘和托盘留出更多高度
  if (MOBILE || TABLET) {
    const bx = BOARD_X;
    const by = DATE_TOP;
    const bw = BOARD_W;
    const bh = DATE_H;
    const placed = st.pieces.filter((pp) => pp.row >= 0).length;

    g.save();
    roundRect(g, bx, by, bw, bh, 8);
    const bg = g.createLinearGradient(bx, by, bx, by + bh);
    bg.addColorStop(0, p.bannerTop);
    bg.addColorStop(1, p.bannerBottom);
    g.fillStyle = bg;
    g.fill();
    g.strokeStyle = p.bannerStroke;
    g.lineWidth = 1;
    g.stroke();

    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.font = `700 ${TABLET ? 22 : 15}px ${FONT}`;
    g.fillStyle = p.dateColor;
    g.fillText(`${st.year} 年 ${st.month} 月 ${st.day} 日`, bx + 12, by + bh / 2 + 1);

    g.textAlign = 'right';
    g.font = `700 ${TABLET ? 18 : 14}px ${FONT}`;
    g.fillStyle = p.weekColor;
    g.fillText(`${WEEKDAY_NAMES[st.weekday]} · ${placed}/${PIECES.length}`, bx + bw - 12, by + bh / 2 + 1);
    g.restore();
    return;
  }

  const cx = BOARD_X + BOARD_W / 2;
  // 桌面端横幅比背板略宽
  const bw = BOARD_W + 130;
  const bx = cx - bw / 2;
  const by = DATE_TOP;
  const bh = DATE_H;

  g.save();
  roundRect(g, bx, by, bw, bh, 16);
  const bg = g.createLinearGradient(bx, by, bx, by + bh);
  bg.addColorStop(0, p.bannerTop);
  bg.addColorStop(1, p.bannerBottom);
  g.fillStyle = bg;
  g.fill();
  g.strokeStyle = p.bannerStroke;
  g.lineWidth = 1;
  g.stroke();
  g.restore();

  const dividerX = bx + bw * 0.64;
  g.save();
  g.strokeStyle = p.bannerDivider;
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(dividerX, by + 18);
  g.lineTo(dividerX, by + bh - 18);
  g.stroke();
  g.restore();

  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.font = `700 ${MOBILE ? 34 : 30}px ${FONT}`;
  g.fillStyle = p.dateColor;
  g.fillText(`${st.year} 年 ${st.month} 月 ${st.day} 日`, bx + 28, by + 44);
  g.font = `500 ${MOBILE ? 17 : 14}px ${FONT}`;
  g.fillStyle = p.subColor;
  g.fillText('目标：只露出「月份 · 日期 · 星期」三格', bx + 28, by + 72);

  g.textAlign = 'right';
  g.font = `700 ${MOBILE ? 30 : 26}px ${FONT}`;
  g.fillStyle = p.weekColor;
  g.fillText(WEEKDAY_NAMES[st.weekday], bx + bw - 26, by + 44);
  const placed = st.pieces.filter((pp) => pp.row >= 0).length;
  g.font = `500 ${MOBILE ? 15 : 13}px ${FONT}`;
  g.fillStyle = p.progLabel;
  g.fillText('已放置碎片', bx + bw - 26, by + 64);
  g.font = `700 ${MOBILE ? 26 : 22}px ${FONT}`;
  g.fillStyle = p.progNum;
  g.fillText(`${placed} / ${PIECES.length}`, bx + bw - 26, by + 86);
}

function drawHelpPanels(g: CanvasRenderingContext2D): void {
  // 移动端/平板空间有限，原木风格保持简洁，均隐藏顶部说明面板
  if (MOBILE || TABLET || props.theme === 'wood') return;
  const p = pal();
  const y = DATE_TOP;
  // 高度与中间的日期横幅一致，上下边框正好对齐
  const h = DATE_H;
  const sections = [
    {
      title: '操作玩法',
      eyebrow: 'HOW TO PLAY',
      lines: ['拖拽碎片至背板自动吸附', '右键 / 双击旋转 90°', '提示一块 · 自动归位']
    },
    {
      title: '通关规则',
      eyebrow: 'WIN CONDITION',
      lines: ['只保留月份 / 日期 / 星期', '覆盖其余 47 个日期格', '完成后可关闭弹窗查看']
    }
  ];

  sections.forEach((section, side) => {
    const x = PANEL_X[side];
    const w = PANEL_W;
    g.save();
    roundRect(g, x, y, w, h, 16);
    const bg = g.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, p.bannerTop);
    bg.addColorStop(1, p.bannerBottom);
    g.fillStyle = bg;
    g.fill();
    g.strokeStyle = p.bannerStroke;
    g.lineWidth = 1;
    g.stroke();
    g.restore();

    g.save();
    g.fillStyle = p.accent;
    g.globalAlpha = 0.65;
    roundRect(g, x + 16, y + 15, 3, 18, 2);
    g.fill();
    g.restore();

    g.save();
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.font = `700 9px "SFMono-Regular", Consolas, monospace`;
    g.fillStyle = p.label;
    g.fillText(section.eyebrow, x + 29, y + 26);
    g.font = `700 20px ${FONT}`;
    g.fillStyle = p.dateColor;
    g.fillText(section.title, x + 27, y + 50);
    g.font = `500 12px ${FONT}`;
    g.fillStyle = p.subColor;
    section.lines.forEach((line, index) => {
      const ly = y + 76 + index * 20;
      g.fillStyle = p.accent;
      g.globalAlpha = 0.75;
      g.beginPath();
      g.arc(x + 31, ly - 4, 2.2, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = p.subColor;
      g.fillText(line, x + 43, ly);
    });
    g.restore();
  });
}

function drawBoard(g: CanvasRenderingContext2D): void {
  const p = pal();
  const st = game.value;
  const wood = props.theme === 'wood';
  const pad = wood
    ? MOBILE
      ? 8
      : TABLET
        ? 10
        : 28
    : MOBILE
      ? 8
      : TABLET
        ? 10
        : 11;
  const radius = wood
    ? MOBILE
      ? 24
      : TABLET
        ? 24
        : 30
    : MOBILE
      ? 14
      : TABLET
        ? 18
        : 16;
  const panelX = BOARD_X - pad;
  const panelY = BOARD_Y - pad;
  const panelW = BOARD_W + pad * 2;
  const panelH = BOARD_H + pad * 2;

  // 背板底板 + 投影
  g.save();
  roundRect(g, panelX, panelY, panelW, panelH, radius);
  g.shadowColor = wood ? 'rgba(122,100,70,.18)' : 'rgba(24,66,104,.25)';
  g.shadowBlur = wood ? 40 : 28;
  g.shadowOffsetY = wood ? 14 : 10;
  if (wood) {
    const wg = g.createLinearGradient(0, panelY, 0, panelY + panelH);
    wg.addColorStop(0, '#fffefb');
    wg.addColorStop(1, '#faf5ec');
    g.fillStyle = wg;
  } else {
    g.fillStyle = p.boardGrad[1];
  }
  g.fill();
  g.restore();

  // 科技感纹理仅浅色 / 深色主题使用
  if (!wood) {
    g.save();
    roundRect(g, panelX, panelY, panelW, panelH, radius);
    g.clip();
    if (boardTexture) g.drawImage(boardTexture, panelX, panelY, panelW, panelH);
    g.restore();
  }

  g.save();
  roundRect(g, panelX, panelY, panelW, panelH, radius);
  g.strokeStyle = wood ? 'rgba(120,100,70,.08)' : p.boardEdge;
  g.lineWidth = 1.6;
  g.stroke();
  g.restore();

  if (!wood) {
    g.save();
    roundRect(g, BOARD_X - 5, BOARD_Y - 5, BOARD_W + 10, BOARD_H + 10, 12);
    g.strokeStyle = 'rgba(202,235,255,.18)';
    g.lineWidth = 1;
    g.stroke();
    g.restore();
  }

  const cellInset = wood ? CELL * 0.07 : 3;
  const cellRadius = wood ? CELL * 0.17 : 8;
  const cellSize = CELL - cellInset * 2;

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < CELLS.length; i++) {
    const info = CELLS[i];
    if (!info) continue;
    const x = BOARD_X + info.col * CELL;
    const y = BOARD_Y + info.row * CELL;
    const isTarget = st.target.includes(i);

    if (wood) {
      if (isTarget) {
        // 目标格：黑色方块
        g.save();
        g.shadowColor = 'rgba(60,50,40,.2)';
        g.shadowBlur = CELL * 0.18;
        g.shadowOffsetY = CELL * 0.04;
        g.fillStyle = p.cellFillTarget;
        roundRect(g, x + cellInset, y + cellInset, cellSize, cellSize, cellRadius);
        g.fill();
        g.restore();
      } else {
        roundRect(g, x + cellInset, y + cellInset, cellSize, cellSize, cellRadius);
        const fill = g.createLinearGradient(0, y + cellInset, 0, y + cellInset + cellSize);
        fill.addColorStop(0, '#f3ede4');
        fill.addColorStop(1, '#ece5da');
        g.fillStyle = fill;
        g.fill();
      }
    } else {
      if (isTarget) {
        // 背光：两圈叠加辉光，先把目标格外围「点亮」
        g.save();
        g.shadowColor = p.cellGlow;
        g.shadowBlur = CELL * 0.49;
        g.fillStyle = p.cellFillTarget;
        roundRect(g, x + 3, y + 3, CELL - 6, CELL - 6, 8);
        g.fill();
        g.shadowBlur = CELL * 0.23;
        g.fill();
        g.restore();
      }

      g.save();
      roundRect(g, x + 3, y + 3, CELL - 6, CELL - 6, 8);
      const fill = g.createLinearGradient(x, y, x + CELL, y + CELL);
      fill.addColorStop(0, isTarget ? '#f7feff' : p.cellFill);
      fill.addColorStop(1, isTarget ? '#b7e8ff' : '#eaf4fc');
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = isTarget ? p.cellStrokeTarget : p.cellStroke;
      g.lineWidth = isTarget ? 2.4 : 1;
      g.stroke();

      if (isTarget) {
        // 内侧高亮描边，让高亮格与普通格拉开层次
        g.save();
        roundRect(g, x + 6, y + 6, CELL - 12, CELL - 12, 6);
        g.strokeStyle = p.accent;
        g.globalAlpha = 0.6;
        g.lineWidth = 1.6;
        g.stroke();
        g.restore();
      }
      g.restore();
    }

    g.fillStyle = isTarget ? p.cellTextTarget : p.cellText;
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;
    if (info.kind === 'month') {
      g.font = `600 ${Math.round(CELL * 0.34)}px ${FONT}`;
      g.fillText(info.label, cx, cy + 1);
    } else if (info.kind === 'day') {
      g.font = `700 ${Math.round(CELL * 0.46)}px ${FONT}`;
      g.fillText(info.label, cx, cy + 1);
    } else {
      g.font = `600 ${Math.round(CELL * 0.22)}px ${FONT}`;
      g.fillText('星期', cx, cy - CELL * 0.16);
      g.fillText(WEEK_CN[info.value], cx, cy + CELL * 0.18);
    }
  }
}

/** 托盘面板：背景 + 标题 + 右侧计数 */
function paintTrayPanel(
  g: CanvasRenderingContext2D,
  pr: { x: number; y: number; w: number; h: number },
  title: string,
  meta: string,
  gradientEnd: string
): void {
  const p = pal();
  g.save();
  roundRect(g, pr.x, pr.y, pr.w, pr.h, 18);
  const panelBg = g.createLinearGradient(pr.x, pr.y, pr.x + pr.w, pr.y + pr.h);
  panelBg.addColorStop(0, p.panelFill);
  panelBg.addColorStop(1, gradientEnd);
  g.fillStyle = panelBg;
  g.fill();
  g.strokeStyle = p.panelStroke;
  g.lineWidth = 1;
  g.stroke();
  g.save();
  roundRect(g, pr.x + 5, pr.y + 5, pr.w - 10, pr.h - 10, 14);
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = 1;
  g.stroke();
  g.restore();
  g.restore();

  sectionLabel(g, pr.x + 14, pr.y + 23, title);

  g.save();
  g.font = `600 ${MOBILE ? 12 : 9}px "SFMono-Regular", Consolas, monospace`;
  g.textAlign = 'right';
  g.textBaseline = 'alphabetic';
  g.fillStyle = p.labelLine;
  g.fillText(meta, pr.x + pr.w - 15, pr.y + 23);
  g.restore();
}

function drawTray(g: CanvasRenderingContext2D): void {
  const p = pal();
  const st = game.value;

  // 原木风格：不要托盘卡片和槽位框，碎片直接浮在纸感背景上
  if (props.theme === 'wood') return;

  if (MOBILE) {
    // 移动端：底部一整块托盘，5 列 × 2 行
    const ready = st.pieces.filter((pp) => pp.row < 0).length;
    paintTrayPanel(
      g,
      TRAY_PANEL,
      '碎片托盘 · 双击碎片旋转',
      `${ready} / 10 READY`,
      'rgba(234,246,254,.7)'
    );
  } else {
    const titles = ['左侧碎片 · LIGHT', '右侧碎片 · CORE'];
    for (let side = 0; side < 2; side++) {
      const pr = panelRect(side);
      const count = st.pieces.filter(
        (pp) => (side === 0 ? pp.slot < SIDE_SLOT_COUNT : pp.slot >= SIDE_SLOT_COUNT)
      ).length;
      paintTrayPanel(
        g,
        pr,
        titles[side],
        `${count} / ${SIDE_SLOT_COUNT} READY`,
        side === 0 ? 'rgba(244,251,255,.72)' : 'rgba(234,246,254,.7)'
      );
    }
  }

  for (let s = 0; s < PIECES.length; s++) {
    const r = slotRect(s);
    const occupant = st.pieces.find(
      (pp) => pp.slot === s && pp.row < 0 && !(drag && drag.id === pp.id)
    );
    g.save();
    roundRect(g, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 12);
    const slotBg = g.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    slotBg.addColorStop(0, occupant ? 'rgba(255,255,255,.96)' : p.slotEmpty);
    slotBg.addColorStop(1, occupant ? p.slotOcc : 'rgba(229,241,251,.48)');
    g.fillStyle = slotBg;
    g.fill();
    if (occupant) {
      g.setLineDash([]);
      g.strokeStyle = p.slotStrokeSolid;
    } else {
      g.setLineDash([5, 5]);
      g.strokeStyle = p.slotStroke;
    }
    g.lineWidth = 1;
    g.stroke();
    if (occupant) {
      g.save();
      g.fillStyle = p.accent;
      g.globalAlpha = 0.32;
      g.beginPath();
      g.arc(r.x + r.w - 9, r.y + 9, 2.2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.restore();
  }
}

function drawPieces(g: CanvasRenderingContext2D): void {
  const st = game.value;
  for (const p of st.pieces) {
    if (drag && drag.id === p.id) continue;
    const a = pieceAnchor(p);
    const cell = pieceScale(p);
    drawPiece(g, p.id, p.rot, a.x, a.y, 1, undefined, cell);
  }
}

function snapTarget(x: number, y: number): { row: number; col: number } | null {
  const row = Math.round((y - BOARD_Y) / CELL);
  const col = Math.round((x - BOARD_X) / CELL);
  if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return null;
  if (Math.abs(y - (BOARD_Y + row * CELL)) > CELL * 0.9) return null;
  if (Math.abs(x - (BOARD_X + col * CELL)) > CELL * 0.9) return null;
  return { row, col };
}

function drawDragLayer(g: CanvasRenderingContext2D): void {
  if (!drag) return;
  const st = game.value;
  const p = st.pieces[drag.id];
  const snap = snapTarget(drag.x, drag.y);
  if (snap) {
    const ok = canPlace(st, p.id, p.rot, snap.row, snap.col);
    drawPiece(
      g,
      p.id,
      p.rot,
      BOARD_X + snap.col * CELL,
      BOARD_Y + snap.row * CELL,
      0.42,
      ok ? '#57d97f' : '#ef5f5f'
    );
  }
  drawPiece(g, p.id, p.rot, drag.x, drag.y, 0.94);
}

function drawToast(g: CanvasRenderingContext2D): void {
  const p = pal();
  if (!toast.value) return;
  g.save();
  g.font = `500 14px ${FONT}`;
  const tw = g.measureText(toast.value).width;
  const bw = tw + 36;
  roundRect(g, W / 2 - bw / 2, 8, bw, 32, 16);
  g.fillStyle = p.toastBg;
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.18)';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = p.toastText;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(toast.value, W / 2, 25);
  g.restore();
}

/** 重建静态场景缓存 */
function rebuildScene(): void {
  if (!sceneCanvas) sceneCanvas = document.createElement('canvas');
  const pw = Math.round(W * sceneDpr);
  const ph = Math.round(H * sceneDpr);
  // 尺寸不变时复用像素缓冲，避免频繁重分配
  if (sceneCanvas.width !== pw) sceneCanvas.width = pw;
  if (sceneCanvas.height !== ph) sceneCanvas.height = ph;
  const g = sceneCanvas.getContext('2d', { alpha: false });
  if (!g) return;
  g.setTransform(sceneDpr, 0, 0, sceneDpr, 0, 0);
  drawBackdrop(g);
  drawDateBanner(g);
  drawHelpPanels(g);
  drawTray(g);
  drawBoard(g);
  // 未拖动的碎片也一并缓存，拖动时每帧只需重绘被拖动的碎片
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

/** 用 rAF 合并高频重绘（拖动时每个触摸事件最多画一帧） */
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

function hitPiece(x: number, y: number): PieceState | null {
  const st = game.value;
  for (let i = st.pieces.length - 1; i >= 0; i--) {
    const p = st.pieces[i];
    const cell = pieceScale(p);
    const a = pieceAnchor(p);
    for (const [dr, dc] of shapeCells(p.id, p.rot)) {
      const px = a.x + dc * cell;
      const py = a.y + dr * cell;
      if (x >= px && x <= px + cell && y >= py && y <= py + cell) return p;
    }
  }
  return null;
}

/** 移动端：托盘槽位背景命中的碎片（碎片本身可能只占槽位中间一小块） */
function hitTraySlot(x: number, y: number): PieceState | null {
  const st = game.value;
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
  if (!props.won && isSolved(game.value)) emit('win');
}

function setSelected(id: number | null): void {
  selectedId = id;
}

function onDown(e: PointerEvent): void {
  if (props.won) return;
  const { x, y } = toCanvas(e);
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
          startRotatePulse(slotPiece.id);
        } else {
          tapId = slotPiece.id;
          tapTime = now;
          draw();
        }
        return;
      }
      // 移动端点击空白处取消选中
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
  // 记录抓取的相对格，使拖起后该格始终跟随指针（托盘小比例 → 背板大比例平滑过渡）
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
  game.value.moves++;
  if (cv.value) cv.value.style.cursor = 'grabbing';
  // 拖动开始：被抓起碎片的托盘槽需要变为空槽
  sceneDirty = true;
  draw();
}

function onMove(e: PointerEvent): void {
  const { x, y } = toCanvas(e);
  if (!drag) {
    if (cv.value) cv.value.style.cursor = hitPiece(x, y) ? 'grab' : 'default';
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
  const p = game.value.pieces[d.id];
  const box = pieceBox(p.id, p.rot);
  const cx = d.x + (box.w * CELL) / 2;
  const cy = d.y + (box.h * CELL) / 2;
  // 以碎片中心判定落点：在背板矩形（外扩半格）内才尝试吸附；否则视为放回托盘
  const overBoard =
    cx >= BOARD_X - CELL / 2 &&
    cx <= BOARD_X + BOARD_W + CELL / 2 &&
    cy >= BOARD_Y - CELL / 2 &&
    cy <= BOARD_Y + BOARD_H + CELL / 2;
  const snap = overBoard ? snapTarget(d.x, d.y) : null;
  if (snap && canPlace(game.value, p.id, p.rot, snap.row, snap.col)) {
    p.row = snap.row;
    p.col = snap.col;
  } else if (!overBoard) {
    p.row = -1;
    p.col = -1;
  } else if (d.prevRow >= 0 && canPlace(game.value, p.id, p.rot, d.prevRow, d.prevCol)) {
    p.row = d.prevRow;
    p.col = d.prevCol;
  } else {
    p.row = -1;
    p.col = -1;
  }
  if (cv.value) cv.value.style.cursor = 'default';
  // 落子 / 回槽后托盘与背板状态变化，需要重建静态场景
  sceneDirty = true;
  checkWin();
  draw();

  // 移动端：未发生拖动视为一次点击；同一碎片 340ms 内再次点击 = 双击旋转
  if (!MOBILE) return;
  if (d.moved) {
    tapId = null;
    return;
  }
  const now = performance.now();
  if (tapId === p.id && now - tapTime < 340) {
    tapId = null;
    rotatePiece(p);
    startRotatePulse(p.id);
  } else {
    tapId = p.id;
    tapTime = now;
  }
}

function rotatePiece(p: PieceState): void {
  const id = p.id;
  const oldRot = p.rot;
  const newRot = nextRot(id, oldRot);
  const oldBox = pieceBox(id, oldRot);
  const newBox = pieceBox(id, newRot);
  const scale = pieceScale(p);
  const a = pieceAnchor(p);
  const cx = a.x + (oldBox.w * scale) / 2;
  const cy = a.y + (oldBox.h * scale) / 2;

  p.rot = newRot;
  if (p.row >= 0) {
    const row = Math.round((cy - (newBox.h * CELL) / 2 - BOARD_Y) / CELL);
    const col = Math.round((cx - (newBox.w * CELL) / 2 - BOARD_X) / CELL);
    if (canPlace(game.value, id, newRot, row, col)) {
      p.row = row;
      p.col = col;
    } else {
      p.row = -1;
      p.col = -1;
      flash('旋转后放不下了，已放回托盘');
    }
  }
  // 托盘内碎片旋转后自动保持在原槽位居中（pieceAnchor 依据 slot 重新计算）
  game.value.moves++;
  sceneDirty = true;
  checkWin();
  draw();
}

function onContextMenu(e: MouseEvent): void {
  e.preventDefault();
  // 移动端由双击旋转，避免长按菜单/右键逻辑重复触发
  if (MOBILE || props.won) return;
  const { x, y } = toCanvas(e);
  const p = hitPiece(x, y);
  if (p) rotatePiece(p);
}

function onDblClick(e: MouseEvent): void {
  // 移动端双击已在 pointerup 中处理，避免二次旋转
  if (MOBILE || props.won) return;
  const { x, y } = toCanvas(e);
  const p = hitPiece(x, y);
  if (p) rotatePiece(p);
}

/* ------------------------------------------------------------------ */
/* 生命周期                                                            */
/* ------------------------------------------------------------------ */
/** 按当前布局重建画布像素尺寸与背板贴图 */
function resizeCanvas(): void {
  const el = cv.value;
  if (!el) return;
  // 高分屏适配：背板像素按 devicePixelRatio 放大，避免整体发虚
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  sceneDpr = dpr;
  el.width = Math.round(W * dpr);
  el.height = Math.round(H * dpr);
  ctx = el.getContext('2d', { alpha: false });
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  boardTexture = makeBoardTexture(BOARD_W + 24, BOARD_H + 24);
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
  // 兜底：即使 setPointerCapture 失败，也能收到画布外的抬手事件
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('resize', onViewportResize);
  draw();
});

onBeforeUnmount(() => {
  window.clearTimeout(toastTimer);
  if (frameId) window.cancelAnimationFrame(frameId);
  if (pulseFrame) window.cancelAnimationFrame(pulseFrame);
  window.removeEventListener('pointerup', onUp);
  window.removeEventListener('pointercancel', onUp);
  window.removeEventListener('resize', onViewportResize);
});

// 切换桌面 / 移动端布局：重算布局参数、重建画布并重绘
watch(
  () => props.layout,
  () => {
    drag = null;
    tapId = null;
    pulseId = null;
    setSelected(null);
    applyLayout();
    resizeCanvas();
    draw();
  }
);

// 换局 / 重开：清空拖拽态并重绘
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

// 局内状态被外部改动（提示 / 自动完成）时重绘
watch(
  () => props.game,
  () => {
    sceneDirty = true;
    draw();
  },
  { deep: true }
);

// 主题切换时重绘（画布内的颜色随主题变化）
watch(
  () => props.theme,
  () => {
    // 背板贴图依赖主题配色，必须一起重建，否则深色主题下会残留原木/浅色底板
    boardTexture = makeBoardTexture(BOARD_W + 24, BOARD_H + 24);
    sceneDirty = true;
    draw();
  }
);
</script>

<template>
  <canvas
    ref="cv"
    class="puzzle-canvas"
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
.puzzle-canvas {
  /* 桌面端：按视口高度等比缩放（比例 = 1460 : 820），保证首屏能看到底部一行 */
  width: min(100%, calc((100vh - 92px) * 1.7805));
  max-width: 1460px;
  height: auto;
  display: block;
  border-radius: 15px;
  box-shadow: none;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  background: transparent;
  margin: 0 auto;
}

.puzzle-canvas.is-mobile {
  /* 移动端 / 竖屏平板：按 800:1194 比例在可用宽高内等比缩放 */
  width: min(100%, calc((100vh - 116px) * 0.67));
  max-width: 100%;
  height: auto;
  border-radius: 12px;
}

.puzzle-canvas.is-tablet {
  /* 横屏平板：使用平板专用画布比例，优先填满可用宽高 */
  width: min(100%, calc((100vh - 116px) * 1.5));
  max-width: 1200px;
  height: auto;
  border-radius: 15px;
}
</style>
