/**
 * 经典模式碎片库
 *
 * 与实体「日历拼图」一致的 8 块碎片：
 *   1 块 2×3 长方形 + 7 块五格骨牌（L / N / P / U / V / Y / Z），共 41 格。
 * 棋盘有效格 43 格，每局留出「月份 + 日期」2 格作为目标，41 + 2 = 43，恰好精确覆盖。
 *
 * 实体拼图允许把碎片翻面，因此这里的方向集合 = 4 个旋转 × 2 个镜像（去重后 1~8 种）。
 * 已用求解器验证：在经典棋盘上，全部 366 个月/日组合（含 2 月 29 日）均可解。
 *
 * 坐标约定：cells 为 [行, 列] 列表，已归一化到左上角 (0,0)。
 */

import { bboxOf, normalize, rot90, type Cell } from '../pieces';

export interface ClassicPieceShape {
  /** 唯一键 */
  key: string;
  /** 中文形状描述 */
  name: string;
  cells: Cell[];
  /** 主题色 */
  color: string;
}

const RAW: ClassicPieceShape[] = [
  {
    key: 'R6',
    name: '2×3 长方形',
    // XXX
    // XXX
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1],
      [1, 2]
    ],
    color: '#f04444'
  },
  {
    key: 'L5',
    name: 'L 形五格',
    // XXXX
    // X...
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 0]
    ],
    color: '#3b7cf6'
  },
  {
    key: 'P5',
    name: 'P 形五格',
    // XXX
    // XX.
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 1]
    ],
    color: '#f5b31b'
  },
  {
    key: 'U5',
    name: 'U 形五格',
    // XXX
    // X.X
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [1, 2]
    ],
    color: '#ff7a17'
  },
  {
    key: 'V5',
    name: 'V 形五格',
    // XXX
    // X..
    // X..
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [1, 0],
      [2, 0]
    ],
    color: '#a45df5'
  },
  {
    key: 'Z5',
    name: 'Z 形五格',
    // XX.
    // .X.
    // .XX
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
      [2, 1],
      [2, 2]
    ],
    color: '#1cb6cf'
  },
  {
    key: 'N5',
    name: 'N 形五格',
    // XX..
    // .XXX
    cells: [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 2],
      [1, 3]
    ],
    color: '#ef2f8c'
  },
  {
    key: 'Y5',
    name: 'Y 形五格',
    // XXXX
    // .X..
    cells: [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [1, 1]
    ],
    color: '#20c96b'
  }
];

export const CLASSIC_PIECES: ClassicPieceShape[] = RAW;

function mirror(shape: Cell[]): Cell[] {
  return shape.map(([r, c]) => [r, -c] as Cell);
}

const orientationCache = new Map<string, Cell[][]>();

/**
 * 去重后的全部方向：4 个旋转 × 2 个镜像。
 * 索引即游戏内的 rot 值；碎片可以旋转，也可以翻面（与实体拼图一致）。
 */
export function classicOrientations(shape: Cell[]): Cell[][] {
  const cacheKey = JSON.stringify(shape);
  const cached = orientationCache.get(cacheKey);
  if (cached) return cached;

  const seen = new Set<string>();
  const out: Cell[][] = [];
  for (const base of [normalize(shape), normalize(mirror(shape))]) {
    let cur = base;
    for (let i = 0; i < 4; i++) {
      const k = JSON.stringify(cur);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(cur);
      }
      cur = normalize(rot90(cur));
    }
  }
  orientationCache.set(cacheKey, out);
  return out;
}

/** 碎片在指定方向下的格子坐标 */
export function classicShapeCells(id: number, rot: number): Cell[] {
  const list = classicOrientations(CLASSIC_PIECES[id].cells);
  return list[((rot % list.length) + list.length) % list.length];
}

/** 碎片方向总数 */
export function classicRotCount(id: number): number {
  return classicOrientations(CLASSIC_PIECES[id].cells).length;
}

/** 下一个方向（旋转 / 翻面循环） */
export function nextClassicRot(id: number, rot: number): number {
  return (rot + 1) % classicRotCount(id);
}

/** 碎片包围盒尺寸（格） */
export function classicPieceBox(id: number, rot: number): { w: number; h: number } {
  return bboxOf(classicShapeCells(id, rot));
}

/** 8 块碎片总格数 = 41 */
export const CLASSIC_PIECE_CELL_COUNT = CLASSIC_PIECES.reduce((n, p) => n + p.cells.length, 0);
