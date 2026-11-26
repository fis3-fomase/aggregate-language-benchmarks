/**
 * Heatmap colours on a log scale: slowdown against the best as a one-hue sequential ramp, or a
 * ratio to a reference (1 = equal) as a diverging ramp centred on 1.
 */
import { THEMES, divergingColor, inkOn, sequentialColor, type ThemeMode } from './palette';

export interface HeatFill {
  readonly fill: string;
  readonly ink: string;
}

export function heatFill(vsBest: number | null, maxSlowdown: number, mode: ThemeMode): HeatFill {
  if (vsBest === null) return { fill: THEMES[mode].neutral, ink: THEMES[mode].inkSecondary };
  const position = maxSlowdown > 1 ? Math.log(vsBest) / Math.log(maxSlowdown) : 0;
  const fill = sequentialColor(position, mode);
  return { fill, ink: inkOn(fill) };
}

/** Narrowest ratio scale: a few percent of noise must not read as the extremes. */
export const MIN_RATIO_SPAN = 2;

/** Symmetric bound of a ratio scale: the largest ratio or inverse ratio, at least 2×. */
export function ratioSpan(ratios: readonly (number | null)[]): number {
  const valid = ratios.filter((r): r is number => r !== null && Number.isFinite(r) && r > 0);
  return Math.max(MIN_RATIO_SPAN, ...valid.map((r) => Math.max(r, 1 / r)));
}

/** Fill for a ratio to a reference (> 1 = worse): red above 1, blue below, grey at 1. */
export function ratioFill(ratio: number | null, span: number, mode: ThemeMode): HeatFill {
  if (ratio === null || ratio <= 0)
    return { fill: THEMES[mode].neutral, ink: THEMES[mode].inkSecondary };
  const fill = divergingColor(Math.log(ratio) / Math.log(span), mode);
  return { fill, ink: inkOn(fill) };
}
