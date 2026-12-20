import { editions } from "../shared/brand.mjs";
export type GameMode = {
  size: number;
  label: string;
  title: string;
};

export type ChallengeOrder = "asc" | "desc";
export type RedBlackRule = "basic" | "advanced";

export type ChallengeOrderOption = {
  id: ChallengeOrder;
  label: string;
  name: string;
};

export type ChallengeLayout =
  | "grid"
  | "checker"
  | "checker-hard"
  | "blink"
  | "shift"
  | "radial"
  | "hex"
  | "mosaic"
  | "pebble"
  | "float"
  | "spiral"
  | "maze"
  | "wave"
  | "dual"
  | "breathe"
  | "star"
  | "mixed"
  | "redblack";

export type ChallengeLayoutOption = {
  id: ChallengeLayout;
  label: string;
  name: string;
};

export type RotationSpeed = "none" | "slow" | "fast";

export type RotationSpeedOption = {
  id: RotationSpeed;
  label: string;
  name: string;
  durationSeconds: number | null;
};

export type ColorCount = 1 | 2 | 4 | 8;

export type ThemeOption = {
  id: keyof typeof editions | "fresh" | "ocean" | "vivid";
  label: string;
};

export type TapRecord = {
  number: number;
  target: number;
  elapsedMs: number;
  row: number;
  col: number;
  correct: boolean;
};

export type FinishedRun = {
  mode: GameMode;
  order: ChallengeOrder;
  layout: ChallengeLayout;
  rotation: RotationSpeed;
  redBlackRule: RedBlackRule;
  grid: number[];
  taps: TapRecord[];
  elapsedMs: number;
  completedAt: string;
};

export const DEFAULT_MODE: GameMode = {
  size: 6,
  label: "6x6",
  title: "按顺序从 1 找到 36",
};

export const HEX_TOTAL = 30;
export const MOSAIC_TOTAL = 30;
export const PEBBLE_TOTAL = 49;
export const FLOAT_TOTAL = 36;
export const SPIRAL_TOTAL = 36;
export const MAZE_TOTAL = 36;
export const WAVE_TOTAL = 36;
export const DUAL_TOTAL = 36;
export const BREATHE_TOTAL = 36;
export const STAR_TOTAL = 36;
export const MIXED_TOTAL = 36;
export const REDBLACK_TOTAL = 25;

export const MODES: GameMode[] = [
  { size: 4, label: "4x4", title: "按顺序从 1 找到 16" },
  { size: 5, label: "5x5", title: "按顺序从 1 找到 25" },
  DEFAULT_MODE,
];

export const COLOR_COUNTS: ColorCount[] = [1, 2, 4, 8];

export const CHALLENGE_ORDERS: ChallengeOrderOption[] = [
  { id: "asc", label: "顺序", name: "顺序查找" },
  { id: "desc", label: "倒序", name: "倒序查找" },
];

export const CHALLENGE_LAYOUTS: ChallengeLayoutOption[] = [
  { id: "grid", label: "方格", name: "标准方格" },
  { id: "checker", label: "棋盘", name: "棋盘舒尔特" },
  { id: "checker-hard", label: "高难棋盘", name: "高难棋盘舒尔特" },
  { id: "blink", label: "闪隐", name: "闪隐舒尔特" },
  { id: "shift", label: "移位", name: "移位舒尔特" },
  { id: "radial", label: "圆盘", name: "圆盘舒尔特" },
  { id: "hex", label: "蜂巢", name: "蜂巢舒尔特" },
  { id: "mosaic", label: "变形", name: "变形舒尔特" },
  { id: "pebble", label: "流体", name: "流体舒尔特" },
  { id: "float", label: "浮球", name: "浮球舒尔特" },
  { id: "spiral", label: "螺旋", name: "螺旋舒尔特" },
  { id: "maze", label: "迷宫", name: "迷宫舒尔特" },
  { id: "wave", label: "波浪", name: "波浪舒尔特" },
  { id: "dual", label: "双区", name: "双区舒尔特" },
  { id: "breathe", label: "呼吸", name: "呼吸舒尔特" },
  { id: "star", label: "星轨", name: "星轨舒尔特" },
  { id: "mixed", label: "大小", name: "大小混排舒尔特" },
  { id: "redblack", label: "红黑", name: "红黑交替舒尔特" },
];

export const ROTATION_SPEEDS: RotationSpeedOption[] = [
  { id: "none", label: "静态", name: "静态圆盘", durationSeconds: null },
  { id: "slow", label: "慢速", name: "慢速旋转", durationSeconds: 60 },
  { id: "fast", label: "快速", name: "快速旋转", durationSeconds: 36 },
];

export const THEMES: ThemeOption[] = [
  ...(Object.keys(editions) as (keyof typeof editions)[]).map(id => ({ id, label: editions[id].label })),
  { id: "fresh", label: "清爽" },
  { id: "ocean", label: "深海" },
  { id: "vivid", label: "活力" },
];

export { createGrid, createNumbers } from "../shared/grid.mjs";

export function formatTime(ms: number, withCenti = false): string {
  const totalCentiseconds = Math.floor(ms / 10);
  const minutes = Math.floor(totalCentiseconds / 6000);
  const seconds = Math.floor((totalCentiseconds % 6000) / 100);
  const centiseconds = totalCentiseconds % 100;

  if (withCenti) {
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(
      centiseconds,
    ).padStart(2, "0")}`;
  }

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function getAccentClass(number: number, colorCount: ColorCount): string {
  const accents = [
    "number-dark",
    "number-blue",
    "number-red",
    "number-green",
    "number-purple",
    "number-gold",
    "number-teal",
    "number-rose",
  ];
  return accents[number % colorCount];
}

export function getNumberAccentClass(number: number, colorCount: ColorCount, startNumber: number): string {
  if (colorCount === 1 && number === startNumber) return "number-red";
  return getAccentClass(number, colorCount);
}

export function getChallengeTotal(mode: GameMode, layout: ChallengeLayout): number {
  if (layout === "redblack") return REDBLACK_TOTAL;
  if (layout === "mixed") return MIXED_TOTAL;
  if (layout === "star") return STAR_TOTAL;
  if (layout === "breathe") return BREATHE_TOTAL;
  if (layout === "dual") return DUAL_TOTAL;
  if (layout === "wave") return WAVE_TOTAL;
  if (layout === "maze") return MAZE_TOTAL;
  if (layout === "spiral") return SPIRAL_TOTAL;
  if (layout === "float") return FLOAT_TOTAL;
  if (layout === "mosaic") return MOSAIC_TOTAL;
  if (layout === "pebble") return PEBBLE_TOTAL;
  return layout === "hex" ? HEX_TOTAL : mode.size * mode.size;
}

export function getInitialTarget(mode: GameMode, order: ChallengeOrder, layout: ChallengeLayout = "grid"): number {
  if (layout === "redblack") return 1;
  return order === "desc" ? getChallengeTotal(mode, layout) : 1;
}

export function getNextTarget(
  target: number,
  order: ChallengeOrder,
  layout: ChallengeLayout = "grid",
  redBlackRule: RedBlackRule = "basic",
): number {
  if (layout === "redblack") {
    if (redBlackRule === "advanced") return target <= 12 ? 26 - target : 27 - target;
    return target <= 12 ? target + 13 : target - 12;
  }
  return order === "desc" ? target - 1 : target + 1;
}

export function isFinalTarget(
  target: number,
  order: ChallengeOrder,
  total: number,
  layout: ChallengeLayout = "grid",
): boolean {
  if (layout === "redblack") return target === 13;
  return order === "desc" ? target === 1 : target === total;
}

export function getRedBlackDisplayNumber(token: number): number {
  return token <= 13 ? token : token - 13;
}

export function isRedBlackTokenRed(token: number): boolean {
  return token > 13;
}

export function getRedBlackTargetLabel(token: number): string {
  return `${isRedBlackTokenRed(token) ? "红" : "黑"} ${getRedBlackDisplayNumber(token)}`;
}

export function isChallengeNumberCompleted(
  number: number,
  target: number,
  order: ChallengeOrder,
  layout: ChallengeLayout,
  redBlackRule: RedBlackRule = "basic",
): boolean {
  if (layout !== "redblack") return order === "desc" ? number > target : number < target;
  if (number === target) return false;

  const sequence = Array.from({ length: 12 }, (_, index) => [
    index + 1,
    redBlackRule === "advanced" ? 25 - index : index + 14,
  ]).flat();
  sequence.push(13);
  return sequence.indexOf(number) < sequence.indexOf(target);
}

export function getTargetRange(
  mode: GameMode,
  order: ChallengeOrder,
  layout: ChallengeLayout = "grid",
): { start: number; end: number } {
  const total = getChallengeTotal(mode, layout);
  if (layout === "redblack") return { start: 1, end: 13 };
  return order === "desc" ? { start: total, end: 1 } : { start: 1, end: total };
}

export function getBestTime(
  mode: GameMode,
  order: ChallengeOrder,
  layout: ChallengeLayout,
  rotation: RotationSpeed = "none",
  redBlackRule: RedBlackRule = "basic",
): number | null {
  const rotationKey = layout === "radial" ? rotation : "none";
  const ruleKey = layout === "redblack" ? `-${redBlackRule}` : "";
  const stored =
    localStorage.getItem(`gridfox-best-${mode.size}-${order}-${layout}-${rotationKey}${ruleKey}`) ??
    getLegacyBestTime(mode, order, layout, rotationKey, redBlackRule);
  if (!stored) return null;

  const parsed = Number(stored);
  return Number.isFinite(parsed) ? parsed : null;
}

function getLegacyBestTime(
  mode: GameMode,
  order: ChallengeOrder,
  layout: ChallengeLayout,
  rotation: RotationSpeed,
  redBlackRule: RedBlackRule,
): string | null {
  if (rotation !== "none") return null;
  if (layout === "redblack") {
    return redBlackRule === "basic"
      ? localStorage.getItem(`gridfox-best-${mode.size}-${order}-${layout}-${rotation}`) ??
          localStorage.getItem(`gridfox-best-${mode.size}-${order}-${layout}`)
      : null;
  }
  const layoutScoped = localStorage.getItem(`gridfox-best-${mode.size}-${order}-${layout}`);
  if (layoutScoped) return layoutScoped;
  if (order !== "asc" || layout !== "grid") return null;
  return localStorage.getItem(`gridfox-best-${mode.size}-asc`) ?? localStorage.getItem(`gridfox-best-${mode.size}`);
}

export function saveBestTime(
  mode: GameMode,
  order: ChallengeOrder,
  layout: ChallengeLayout,
  rotation: RotationSpeed,
  elapsedMs: number,
  redBlackRule: RedBlackRule = "basic",
): number {
  const rotationKey = layout === "radial" ? rotation : "none";
  const ruleKey = layout === "redblack" ? `-${redBlackRule}` : "";
  const previous = getBestTime(mode, order, layout, rotationKey, redBlackRule);
  const best = previous === null ? elapsedMs : Math.min(previous, elapsedMs);
  localStorage.setItem(`gridfox-best-${mode.size}-${order}-${layout}-${rotationKey}${ruleKey}`, String(best));
  return best;
}

export { getRadialRingCounts, getRadialGeometry, polarToCartesian, describeRadialSegment } from "../shared/layouts.mjs";
export type RadialCellGeometry = ReturnType<typeof import("../shared/layouts.mjs").getRadialGeometry>[number];
