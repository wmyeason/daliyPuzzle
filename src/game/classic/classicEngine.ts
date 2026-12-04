/**
 * 经典模式游戏状态机（纯逻辑，不依赖 DOM）
 *
 * 与现有「日历模式」完全独立：棋盘 7×7（43 个有效格），
 * 8 块碎片共 41 格，只保留「月份 + 日期」两个目标格。
 */

import {
  CLASSIC_CELLS,
  CLASSIC_COLS,
  CLASSIC_ROWS,
  classicTargetIndices,
  isClassicValidCell
} from './classicBoard';
import {
  CLASSIC_PIECES,
  classicOrientations,
  classicPieceBox,
  classicShapeCells,
  nextClassicRot
} from './classicPieces';
import { solveClassic, type ClassicPlacement } from './classicSolver';

export interface ClassicPieceState {
  /** CLASSIC_PIECES 下标 */
  id: number;
  /** 当前方向（classicOrientations 的索引，可能包含镜像） */
  rot: number;
  /** 已放到背板上时的包围盒左上角行；-1 表示在托盘 */
  row: number;
  /** 已放到背板上时的包围盒左上角列；-1 表示在托盘 */
  col: number;
  /** 托盘槽位下标 0-7 */
  slot: number;
}

export interface ClassicGameState {
  month: number;
  day: number;
  /** 两个目标格 index：月份格、日期格 */
  target: number[];
  pieces: ClassicPieceState[];
  /** 该日的参考解，key = 碎片 id */
  solution: Map<number, ClassicPlacement>;
  /** 玩家操作次数 */
  moves: number;
  /** 开局时间戳（用于计时） */
  startedAt: number;
  /** 完成时间戳；0 表示尚未完成 */
  finishedAt: number;
}

/** 碎片当前方向覆盖的 cell index 列表 */
export function classicPieceCellsAt(
  id: number,
  rot: number,
  row: number,
  col: number
): number[] {
  return classicShapeCells(id, rot).map(([dr, dc]) => (row + dr) * CLASSIC_COLS + (col + dc));
}

/**
 * 新建一局：先求出当日的参考解，再把 8 块碎片随机翻到某个方向、放进托盘槽位。
 */
export function createClassicGame(month: number, day: number): ClassicGameState {
  const target = classicTargetIndices(month, day);
  const solution = solveClassic(month, day);
  if (!solution) {
    throw new Error(`经典模式 ${month}-${day} 未找到拼图解`);
  }

  const pieces: ClassicPieceState[] = CLASSIC_PIECES.map((p, id) => {
    const count = classicOrientations(p.cells).length;
    let rot = Math.floor(Math.random() * count);
    // 避免初始方向与参考答案完全相同（否则太容易）
    if (count > 1 && rot === solution[id].rot) {
      rot = (rot + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    return { id, rot, row: -1, col: -1, slot: id };
  });

  const solutionMap = new Map<number, ClassicPlacement>();
  solution.forEach((pl, i) => solutionMap.set(i, pl));

  return {
    month,
    day,
    target,
    pieces,
    solution: solutionMap,
    moves: 0,
    startedAt: Date.now(),
    finishedAt: 0
  };
}

/**
 * 判断碎片能否放到 (row, col)（已考虑方向 rot）：
 *  - 所有格都在棋盘有效范围内
 *  - 不覆盖其他碎片
 *  - 不覆盖两个目标格
 */
export function canPlaceClassic(
  state: ClassicGameState,
  id: number,
  rot: number,
  row: number,
  col: number
): boolean {
  const shape = classicShapeCells(id, rot);
  const occupied = new Set<number>();
  for (const p of state.pieces) {
    if (p.id === id || p.row < 0) continue;
    for (const c of classicPieceCellsAt(p.id, p.rot, p.row, p.col)) occupied.add(c);
  }
  // 逐个检查行列坐标，避免跨过棋盘右边界后 index 回绕到下一行造成误判
  for (const [dr, dc] of shape) {
    const rr = row + dr;
    const cc = col + dc;
    if (!isClassicValidCell(rr, cc)) return false;
    const c = rr * CLASSIC_COLS + cc;
    if (state.target.includes(c)) return false;
    if (occupied.has(c)) return false;
  }
  return true;
}

/** 已放置到棋盘上的碎片数量 */
export function classicPlacedCount(state: ClassicGameState): number {
  return state.pieces.filter((p) => p.row >= 0).length;
}

/**
 * 胜负判定：8 块碎片全部在位、互不重叠、不压住目标格，
 * 且恰好覆盖其余 41 个有效格。
 */
export function isClassicSolved(state: ClassicGameState): boolean {
  const covered = new Set<number>();
  for (const p of state.pieces) {
    if (p.row < 0) return false;
    for (const [dr, dc] of classicShapeCells(p.id, p.rot)) {
      const rr = p.row + dr;
      const cc = p.col + dc;
      if (!isClassicValidCell(rr, cc)) return false;
      const c = rr * CLASSIC_COLS + cc;
      if (state.target.includes(c)) return false;
      if (covered.has(c)) return false;
      covered.add(c);
    }
  }
  let need = 0;
  for (let i = 0; i < CLASSIC_ROWS * CLASSIC_COLS; i++) {
    if (CLASSIC_CELLS[i] && !state.target.includes(i)) need++;
  }
  return covered.size === need;
}

/** 该碎片当前是否摆在参考解给出的位置与方向上 */
export function isClassicAtSolution(state: ClassicGameState, p: ClassicPieceState): boolean {
  const sol = state.solution.get(p.id);
  if (!sol) return false;
  return p.row === sol.row && p.col === sol.col && p.rot === sol.rot;
}

/** 把碎片放回托盘 */
export function sendClassicToTray(p: ClassicPieceState): void {
  p.row = -1;
  p.col = -1;
}

/** 旋转 / 翻面到下一个方向 */
export function nextClassicRotation(id: number, rot: number): number {
  return nextClassicRot(id, rot);
}

/** 碎片包围盒尺寸（格） */
export function classicBox(id: number, rot: number): { w: number; h: number } {
  return classicPieceBox(id, rot);
}
