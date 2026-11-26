/** Shared chart conventions: typography, sizing, theme hook-up and text measurement. */
import type { ThemeMode, ThemeTokens } from '../lib/palette';
import type { ScaleType } from '../lib/scale';
import type { SeriesStyle } from '../lib/series';
import { formatRatio, formatValue, logTicks, type Unit } from '../lib/units';

export const FONT_FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const FONT_SIZE = 13;
export const SMALL_FONT_SIZE = 12;
export const ROW_HEIGHT = 30;
export const AXIS_BAND = 44;
export const MARGIN = 12;
export const LINE_WIDTH = 2;
export const DOT_RADIUS = 5;
export const RING_WIDTH = 2;
/** Approximate glyph width when no canvas is available. */
const FALLBACK_CHAR_WIDTH = 0.6;

export interface ChartTheme {
  readonly mode: ThemeMode;
  readonly tokens: ThemeTokens;
}

/** Inline style of every chart, so exported SVGs keep fonts and colours. */
export function chartStyle(theme: ChartTheme): Record<string, string> {
  return {
    fontFamily: FONT_FAMILY,
    fontSize: `${FONT_SIZE}px`,
    color: theme.tokens.ink,
    background: 'transparent',
    overflow: 'visible',
    maxWidth: 'none',
    '--plot-background': theme.tokens.surface,
  };
}

let context: CanvasRenderingContext2D | null | undefined;

/** Rendered width of `text`, used to size margins so labels are never truncated. */
export function textWidth(text: string, fontSize: number = FONT_SIZE): number {
  context ??= document.createElement('canvas').getContext('2d');
  if (!context) return text.length * fontSize * FALLBACK_CHAR_WIDTH;
  context.font = `${fontSize}px ${FONT_FAMILY}`;
  return Math.ceil(context.measureText(text).width);
}

export const widest = (texts: readonly string[], fontSize?: number): number =>
  Math.max(0, ...texts.map((t) => textWidth(t, fontSize)));

/** Tick formatter for a value axis in the metric's unit, or as ratios. */
export function tickFormat(unit: Unit | 'ratio'): (value: number) => string {
  return unit === 'ratio' ? formatRatio : (value) => formatValue(value, unit);
}

/** Plot scale options for a resolved scale type. */
export function scaleOptions(type: ScaleType): { type: ScaleType; constant?: number } {
  return type === 'symlog' ? { type, constant: 1 } : { type };
}

/**
 * Plot formats the ticks of a log scale through d3's log `tickFormat`, which blanks some
 * mantissas (the 8 between 4 and 16) even when given a format function: an explicit axis mark
 * with its own text keeps every tick, so log scales with chosen ticks draw one instead.
 */
export const needsExplicitAxis = (type: ScaleType, ticks: number | number[]): ticks is number[] =>
  type === 'log' && Array.isArray(ticks);

/** Pixels between ticks: labels along x are wider than they are tall along y. */
export const X_TICK_SPACING = 90;
export const Y_TICK_SPACING = 50;

/** Ticks to aim for along a value axis of the given length. */
export const tickCount = (length: number, spacing: number = X_TICK_SPACING): number =>
  Math.max(2, Math.floor(length / spacing));

/** Plot `ticks` option: round values on log scales, a count on linear ones. */
export function axisTicks(
  type: ScaleType,
  values: readonly number[],
  unit: Unit | 'ratio',
  length: number,
  spacing: number = X_TICK_SPACING,
): number | number[] {
  if (type === 'linear' || values.length === 0) return tickCount(length, spacing);
  return logTicks(
    Math.min(...values),
    Math.max(...values),
    unit === 'ratio' ? 'count' : unit,
    tickCount(length, spacing),
  );
}

/** Below this width charts move side annotations under their labels. */
export const NARROW_WIDTH = 560;

/** Fill and ring of a series marker: filled with a surface ring, or hollow with a coloured ring. */
export function markerPaint(
  style: SeriesStyle,
  theme: ChartTheme,
): { fill: string; stroke: string } {
  return style.hollow
    ? { fill: theme.tokens.surface, stroke: style.color }
    : { fill: style.color, stroke: theme.tokens.surface };
}
