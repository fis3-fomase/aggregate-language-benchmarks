/**
 * Visual identity of a series: hue by language (fixed slot order, never cycled), marker symbol by
 * backend, line dash by profile in languages measured in several profiles (by backend otherwise),
 * and hollow markers for profiles other than the default one. Styles derive from the catalogue of
 * all loaded targets, never from the current selection, so filtering never repaints a series.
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
/** SVG dash arrays (`none` = solid), one per profile of a language, else one per backend. */
export const DASHES = ['none', '7 3', '2 3', '9 3 2 3', '4 4', '12 4', '1 5'] as const;

export type SymbolName = (typeof BACKEND_SYMBOLS)[number];

export interface SeriesStyle {
  readonly color: string;
  readonly symbol: SymbolName;
  readonly dash: string;
  /** Hollow markers (coloured ring, surface fill) for profiles other than the default. */
  readonly hollow: boolean;
}

const pick = <T>(options: readonly T[], index: number): T => options[index % options.length] as T;

export function seriesStyle(target: TargetInfo, mode: ThemeMode): SeriesStyle {
  const theme = THEMES[mode];
  const { profileIndex } = target;
  return {
    color: theme.categorical[target.languageIndex] ?? theme.overflow,
    symbol: pick(BACKEND_SYMBOLS, target.backendIndex),
    dash: pick(DASHES, profileIndex ?? target.backendIndex),
    hollow: profileIndex !== null && profileIndex > 0,
  };
}
