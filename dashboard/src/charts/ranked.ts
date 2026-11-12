/** Ranked dot chart: one row per target, dot at the median, whisker over the interquartile range. */
import * as Plot from '@observablehq/plot';
import type { ScaleType } from '../lib/scale';
import type { SeriesStyle } from '../lib/series';
import type { Unit } from '../lib/units';
import {
  AXIS_BAND,
  DOT_RADIUS,
  LINE_WIDTH,
  MARGIN,
  RING_WIDTH,
  ROW_HEIGHT,
  SMALL_FONT_SIZE,
  chartStyle,
  scaleOptions,
  tickCount,
  tickFormat,
  widest,
  type ChartTheme,
} from './common';

export interface RankedRow {
  readonly id: string;
  /** Plotted value; null renders the row as `n/a — reason`. */
  readonly value: number | null;
  readonly low?: number;
  readonly high?: number;
  readonly style: SeriesStyle;
  /** Text printed in the right-hand column, e.g. `4.56 µs · 3.2×`. */
  readonly annotation: string;
  readonly tooltip: string;
}

export interface RankedSpec {
  readonly rows: readonly RankedRow[];
  readonly unit: Unit | 'ratio';
  readonly scale: ScaleType;
  readonly label: string;
  /** Reference line, e.g. the baseline value or 1× in relative mode. */
  readonly reference?: number;
  readonly width: number;
  readonly theme: ChartTheme;
}

export function rankedChart(spec: RankedSpec): SVGSVGElement | HTMLElement {
  const { rows, theme } = spec;
  const measured = rows.filter((r): r is RankedRow & { value: number } => r.value !== null);
  const missing = rows.filter((r) => r.value === null);
  const whiskers = measured.filter((r) => r.low !== undefined && r.high !== undefined);
  const marginLeft = widest(rows.map((r) => r.id)) + MARGIN;
  const marginRight =
    widest(
      measured.map((r) => r.annotation),
      SMALL_FONT_SIZE,
    ) +
    2 * MARGIN;
  const plotWidth = Math.max(spec.width - marginLeft - marginRight, 0);
  return Plot.plot({
    width: spec.width,
    height: rows.length * ROW_HEIGHT + AXIS_BAND,
    marginLeft,
    marginRight,
    marginTop: MARGIN,
    marginBottom: AXIS_BAND,
    style: chartStyle(theme),
    x: {
      ...scaleOptions(spec.scale),
      label: spec.label,
      labelAnchor: 'center',
      labelArrow: 'none',
      tickFormat: tickFormat(spec.unit),
      ticks: tickCount(plotWidth),
      nice: spec.scale !== 'log',
    },
    y: { domain: rows.map((r) => r.id), label: null, tickSize: 0, padding: 0.5 },
    marks: [
      Plot.gridX({ stroke: theme.tokens.grid, strokeOpacity: 1, ticks: tickCount(plotWidth) }),
      Plot.gridY({ stroke: theme.tokens.grid, strokeOpacity: 1 }),
      spec.reference === undefined
        ? null
        : Plot.ruleX([spec.reference], { stroke: theme.tokens.inkMuted, strokeWidth: 1.5 }),
      Plot.ruleY(whiskers, {
        y: 'id',
        x1: 'low',
        x2: 'high',
        stroke: (r: RankedRow) => r.style.color,
        strokeWidth: LINE_WIDTH,
      }),
      ...measured.map((row) =>
        Plot.dot([row], {
          x: 'value',
          y: 'id',
          r: DOT_RADIUS,
          symbol: row.style.symbol,
          fill: row.style.color,
          stroke: theme.tokens.surface,
          strokeWidth: RING_WIDTH,
        }),
      ),
      Plot.text(measured, {
        y: 'id',
        text: 'annotation',
        frameAnchor: 'right',
        textAnchor: 'start',
        dx: MARGIN,
        fontSize: SMALL_FONT_SIZE,
        fill: theme.tokens.inkSecondary,
      }),
      Plot.text(missing, {
        y: 'id',
        text: 'annotation',
        frameAnchor: 'left',
        textAnchor: 'start',
        dx: 4,
        fontStyle: 'italic',
        fill: theme.tokens.inkMuted,
      }),
      Plot.tip(measured, Plot.pointerY({ x: 'value', y: 'id', title: 'tooltip' })),
    ],
    color: { type: 'identity' },
  });
}
