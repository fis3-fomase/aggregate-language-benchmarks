/** Heatmap colours: slowdown against the best, on a log scale, as a one-hue sequential ramp. */
import { THEMES, inkOn, sequentialColor, type ThemeMode } from './palette';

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
