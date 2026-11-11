/**
 * Visual identity of a target: hue by language (fixed slot order, never cycled), marker symbol
 * and line dash by backend, so backends of one language stay distinguishable. Styles derive from
 * the catalogue of all loaded targets, never from the current selection, so filtering never
 * repaints a series.
 */
import { THEMES, type ThemeMode } from './palette';
import type { TargetInfo } from './targets';

/** Observable Plot symbol names, one per backend of a language. */
export const BACKEND_SYMBOLS = [
  'circle',
  'square',
  'triangle',
  'diamond',
  'star',
  'wye',
  'cross',
] as const;
/** SVG dash arrays, one per backend of a language (`none` = solid). */
export const BACKEND_DASHES = ['none', '7 3', '2 3', '9 3 2 3', '4 4', '12 4', '1 5'] as const;

export type SymbolName = (typeof BACKEND_SYMBOLS)[number];

export interface SeriesStyle {
  readonly color: string;
  readonly symbol: SymbolName;
  readonly dash: string;
}

const pick = <T>(options: readonly T[], index: number): T => options[index % options.length] as T;

export function seriesStyle(target: TargetInfo, mode: ThemeMode): SeriesStyle {
  const theme = THEMES[mode];
  return {
    color: theme.categorical[target.languageIndex] ?? theme.overflow,
    symbol: pick(BACKEND_SYMBOLS, target.backendIndex),
    dash: pick(BACKEND_DASHES, target.backendIndex),
  };
}
