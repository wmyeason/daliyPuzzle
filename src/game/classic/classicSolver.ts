/**
 * 经典模式求解器（位运算回溯 + 精确覆盖）
 *
 * 给定要露出的「月份 + 日期」两格，求出用全部 8 块碎片恰好覆盖其余 41 格的一组摆放。
 * 每块碎片允许旋转和翻面，因此候选方向来自 classicOrientations（4 旋转 × 2 镜像）。
 *
 * 该碎片集已经验证：全部 366 个月/日组合（含 2 月 29 日）均可解。
 */

import { CLASSIC_COLS, CLASSIC_CELL_COUNT, CLASSIC_ROWS, classicTargetIndices, isClassicValidCell, isClassicValidIndex } from './classicBoard';
import { CLASSIC_PIECES, classicOrientations } from './classicPieces';
import type { Cell } from '../pieces';

export interface ClassicPlacement {
  /** 碎片在 CLASSIC_PIECES 中的下标 */
  piece: number;
  key: string;
  /** 方向下标（classicOrientations 的索引，可能包含镜像） */
  rot: number;
  /** 碎片包围盒左上角所在行 */
  row: number;
  /** 碎片包围盒左上角所在列 */
  col: number;
  /** 覆盖的 cell index 列表 */
  cells: number[];
}

interface Candidate {
  placement: ClassicPlacement;
  mask: bigint;
}

function buildPlacements(): ClassicPlacement[][] {
  const out: ClassicPlacement[][] = [];
  for (let piece = 0; piece < CLASSIC_PIECES.length; piece++) {
    const shape = CLASSIC_PIECES[piece];
    const list: ClassicPlacement[] = [];
    const orientations = classicOrientations(shape.cells);
    for (let rot = 0; rot < orientations.length; rot++) {
      const cells = orientations[rot] as Cell[];
      let maxR = 0;
      let maxC = 0;
      for (const [r, c] of cells) {
        if (r > maxR) maxR = r;
        if (c > maxC) maxC = c;
      }
      const h = maxR + 1;
      const w = maxC + 1;
      for (let row = 0; row + h <= CLASSIC_ROWS; row++) {
        for (let col = 0; col + w <= CLASSIC_COLS; col++) {
          const covered: number[] = [];
          let ok = true;
          for (const [dr, dc] of cells) {
            const rr = row + dr;
            const cc = col + dc;
            if (!isClassicValidCell(rr, cc)) {
              ok = false;
              break;
            }
            covered.push(rr * CLASSIC_COLS + cc);
          }
          if (ok) list.push({ piece, key: shape.key, rot, row, col, cells: covered });
        }
      }
    }
    out.push(list);
  }
  return out;
}

let PLACEMENTS: ClassicPlacement[][] | null = null;

/** 预热候选摆放表（避免第一次换局时轻微卡顿） */
export function warmUpClassicSolver(): void {
  if (!PLACEMENTS) PLACEMENTS = buildPlacements();
}

/**
 * 求解：用全部 8 块碎片覆盖除 blocked 之外的所有有效格。
 * @param blocked 两个目标格（月份格 + 日期格）
 * @returns 与 CLASSIC_PIECES 等长的摆放数组；无解返回 null
 */
export function solveClassicForBlocked(blocked: number[]): ClassicPlacement[] | null {
  warmUpClassicSolver();
  const blockedSet = new Set(blocked);
  const np = CLASSIC_PIECES.length;

  // 目标掩码：所有有效格中除去两个目标格
  let goal = 0n;
  for (let i = 0; i < CLASSIC_CELL_COUNT; i++) {
    if (isClassicValidIndex(i) && !blockedSet.has(i)) goal |= 1n << BigInt(i);
  }

  // 每块碎片的候选摆放（排除压住目标格的）
  const candidates: Candidate[][] = [];
  let totalCandidates = 0;
  for (let piece = 0; piece < np; piece++) {
    const list: Candidate[] = [];
    for (const pl of PLACEMENTS![piece]) {
      if (pl.cells.some((c) => blockedSet.has(c))) continue;
      let mask = 0n;
      for (const c of pl.cells) mask |= 1n << BigInt(c);
      list.push({ placement: pl, mask });
    }
    if (list.length === 0) return null;
    candidates.push(list);
    totalCandidates += list.length;
  }
  if (totalCandidates === 0) return null;

  // 每个格子可用的候选摆放，用于「选择可选最少的格子」启发式
  const cellCandidates: Candidate[][] = Array.from({ length: CLASSIC_CELL_COUNT }, () => []);
  for (const list of candidates) {
    for (const cand of list) {
      for (const c of cand.placement.cells) cellCandidates[c].push(cand);
    }
  }

  const used = new Array<boolean>(np).fill(false);
  let nodes = 0;
  const NODE_LIMIT = 800_000;

  function dfs(covered: bigint, remaining: number): ClassicPlacement[] | null {
    if (++nodes > NODE_LIMIT) return null;
    if (remaining === 0) return covered === goal ? [] : null;

    let best: Candidate[] | null = null;
    for (let i = 0; i < CLASSIC_CELL_COUNT; i++) {
      const bit = 1n << BigInt(i);
      if ((goal & bit) === 0n || (covered & bit) !== 0n) continue;
      const avail: Candidate[] = [];
      for (const cand of cellCandidates[i]) {
        if (used[cand.placement.piece]) continue;
        if ((covered & cand.mask) !== 0n) continue;
        avail.push(cand);
      }
      if (avail.length === 0) return null;
      if (!best || avail.length < best.length) {
        best = avail;
        if (avail.length === 1) break;
      }
    }
    if (!best) return null;

    for (const cand of best) {
      const pl = cand.placement;
      used[pl.piece] = true;
      const res = dfs(covered | cand.mask, remaining - 1);
      if (res) return [pl, ...res];
      used[pl.piece] = false;
    }
    return null;
  }

  const list = dfs(0n, np);
  if (!list || list.length !== np) return null;

  const out: ClassicPlacement[] = new Array(np);
  for (const pl of list) out[pl.piece] = pl;
  for (let i = 0; i < np; i++) if (!out[i]) return null;
  return out;
}

/** 求解某个月/日 */
export function solveClassic(month: number, day: number): ClassicPlacement[] | null {
  return solveClassicForBlocked(classicTargetIndices(month, day));
}
