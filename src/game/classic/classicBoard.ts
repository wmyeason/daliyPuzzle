/**
 * 经典模式棋盘布局（7 行 × 7 列）
 *
 *   row0:  1    2    3    4    ·    ·    ·
 *   row1:  5    6    7    8    9   1月  2月
 *   row2: 10   11   12   13   14   3月  4月
 *   row3: 15   16   17   18   19   5月  6月
 *   row4: 20   21   22   23   24   7月  8月
 *   row5: 25   26   27   28   29   9月 10月
 *   row6:  ·    ·    ·   30   31  11月 12月
 *
 * 有效格 43 个；目标只保留「月份格 + 日期格」，
 * 其余 41 格由 8 块碎片恰好覆盖。
 */

export const CLASSIC_ROWS = 7;
export const CLASSIC_COLS = 7;
export const CLASSIC_CELL_COUNT = CLASSIC_ROWS * CLASSIC_COLS;

export type ClassicCellKind = 'day' | 'month';

export interface ClassicCellInfo {
  kind: ClassicCellKind;
  /** 日期 "1"-"31" 或月份 "1月"-"12月" */
  label: string;
  /** 月份 1-12 / 日期 1-31 */
  value: number;
  row: number;
  col: number;
}

/** 背板上的月份格使用中文，如 "1月"、"12月" */
export const CLASSIC_MONTH_LABELS = [
  '1月',
  '2月',
  '3月',
  '4月',
  '5月',
  '6月',
  '7月',
  '8月',
  '9月',
  '10月',
  '11月',
  '12月'
];

/** 顶部标题保持参考图的英文短月份，如 "DEC 3" */
const CLASSIC_MONTH_LABELS_EN = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC'
];

/** 长度 49，无效位置为 null */
export const CLASSIC_CELLS: (ClassicCellInfo | null)[] = Array.from(
  { length: CLASSIC_CELL_COUNT },
  () => null
);

function put(row: number, col: number, kind: ClassicCellKind, label: string, value: number): void {
  const idx = row * CLASSIC_COLS + col;
  if (CLASSIC_CELLS[idx] !== null) throw new Error(`duplicate classic cell at ${row},${col}`);
  CLASSIC_CELLS[idx] = { kind, label, value, row, col };
}

// 第一行 4 个日期格
for (let d = 1; d <= 4; d++) put(0, d - 1, 'day', `${d}`, d);
// 5-29 日：每行 5 个
for (let d = 5; d <= 29; d++) {
  const i = d - 5;
  put(1 + Math.floor(i / 5), i % 5, 'day', `${d}`, d);
}
// 最后一行：30、31 日
put(6, 3, 'day', '30', 30);
put(6, 4, 'day', '31', 31);
// 1-10 月：右侧两列
for (let m = 1; m <= 10; m++) {
  put(1 + Math.floor((m - 1) / 2), 5 + ((m - 1) % 2), 'month', CLASSIC_MONTH_LABELS[m - 1], m);
}
// 11、12 月：最后一行右侧两列
put(6, 5, 'month', CLASSIC_MONTH_LABELS[10], 11);
put(6, 6, 'month', CLASSIC_MONTH_LABELS[11], 12);

export const CLASSIC_MONTH_INDEX: number[] = [];
export const CLASSIC_DAY_INDEX: number[] = [];
for (let i = 0; i < CLASSIC_CELLS.length; i++) {
  const c = CLASSIC_CELLS[i];
  if (!c) continue;
  if (c.kind === 'month') CLASSIC_MONTH_INDEX[c.value] = i;
  else CLASSIC_DAY_INDEX[c.value] = i;
}

export function isClassicValidCell(row: number, col: number): boolean {
  return (
    row >= 0 &&
    row < CLASSIC_ROWS &&
    col >= 0 &&
    col < CLASSIC_COLS &&
    CLASSIC_CELLS[row * CLASSIC_COLS + col] !== null
  );
}

export function isClassicValidIndex(idx: number): boolean {
  return idx >= 0 && idx < CLASSIC_CELL_COUNT && CLASSIC_CELLS[idx] !== null;
}

/** 有效格总数 = 43 */
export const CLASSIC_VALID_CELL_COUNT = CLASSIC_CELLS.reduce((n, c) => n + (c ? 1 : 0), 0);

/** 某个月/日需要露出来的两个格子：月份格、日期格 */
export function classicTargetIndices(month: number, day: number): number[] {
  return [CLASSIC_MONTH_INDEX[month], CLASSIC_DAY_INDEX[day]];
}

/** "DEC 3" 形式的标题（顶部保持参考图的英文短月份） */
export function classicDateLabel(month: number, day: number): string {
  return `${CLASSIC_MONTH_LABELS_EN[month - 1]} ${day}`;
}

/** "12月3日" 形式的中文说明 */
export function classicChineseDate(month: number, day: number): string {
  return `${month}月${day}日`;
}

/** 经典模式只关心月/日，用闰年判断 2 月 29 日也合法 */
export function classicDaysInMonth(month: number): number {
  return new Date(2024, month, 0).getDate();
}

/** 前一天 / 后一天（跨月循环，不涉及年份） */
export function classicStepDate(
  month: number,
  day: number,
  delta: 1 | -1
): { month: number; day: number } {
  let m = month;
  let d = day + delta;
  if (d < 1) {
    m = m === 1 ? 12 : m - 1;
    d = classicDaysInMonth(m);
  } else if (d > classicDaysInMonth(m)) {
    m = m === 12 ? 1 : m + 1;
    d = 1;
  }
  return { month: m, day: d };
}
