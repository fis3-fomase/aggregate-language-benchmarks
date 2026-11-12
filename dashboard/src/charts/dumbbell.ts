/** Cold vs. warm dumbbell: per backend, a filled dot for the warm round and a ring for the cold one. */
import * as Plot from '@observablehq/plot';
import type { SeriesStyle } from '../lib/series';
import {
  AXIS_BAND,
  DOT_RADIUS,
  LINE_WIDTH,
  MARGIN,
  RING_WIDTH,
  ROW_HEIGHT,
  SMALL_FONT_SIZE,
  chartStyle,
  tickCount,
  tickFormat,
  widest,
  type ChartTheme,
} from './common';

export interface DumbbellRow {
  readonly id: string;
  readonly warm: number | null;
  readonly cold: number | null;
  readonly style: SeriesStyle;
  readonly annotation: string;
  readonly tooltip: string;
}

export interface DumbbellSpec {
  readonly rows: readonly DumbbellRow[];
  readonly domain: readonly [number, number];
  readonly label: string;
  readonly width: number;
  readonly theme: ChartTheme;
}

export function dumbbellChart(spec: DumbbellSpec): SVGSVGElement | HTMLElement {
  const { theme } = spec;
  const both = spec.rows.filter((r) => r.warm !== null && r.cold !== null);
  const marginLeft = widest(spec.rows.map((r) => r.id)) + MARGIN;
  const marginRight =
    widest(
      spec.rows.map((r) => r.annotation),
      SMALL_FONT_SIZE,
    ) +
    2 * MARGIN;
  const plotWidth = Math.max(spec.width - marginLeft - marginRight, 0);
  const ring = (row: DumbbellRow, value: 'warm' | 'cold') =>
    Plot.dot([row], {
      x: value,
      y: 'id',
      r: DOT_RADIUS,
      symbol: row.style.symbol,
      fill: value === 'warm' ? row.style.color : theme.tokens.surface,
      stroke: value === 'warm' ? theme.tokens.surface : row.style.color,
      strokeWidth: RING_WIDTH,
    });
  return Plot.plot({
    width: spec.width,
    height: spec.rows.length * ROW_HEIGHT + AXIS_BAND,
    marginLeft,
    marginRight,
    marginTop: MARGIN,
    marginBottom: AXIS_BAND,
    style: chartStyle(theme),
    x: {
      type: 'log',
      domain: [...spec.domain],
      label: spec.label,
      labelAnchor: 'center',
      labelArrow: 'none',
      tickFormat: tickFormat('ns'),
      ticks: tickCount(plotWidth),
    },
    y: { domain: spec.rows.map((r) => r.id), label: null, tickSize: 0, padding: 0.5 },
    marks: [
      Plot.gridX({ stroke: theme.tokens.grid, strokeOpacity: 1, ticks: tickCount(plotWidth) }),
      Plot.ruleY(both, {
        y: 'id',
        x1: 'warm',
        x2: 'cold',
        stroke: (r: DumbbellRow) => r.style.color,
        strokeWidth: LINE_WIDTH,
        strokeOpacity: 0.5,
      }),
      ...spec.rows.filter((r) => r.cold !== null).map((r) => ring(r, 'cold')),
      ...spec.rows.filter((r) => r.warm !== null).map((r) => ring(r, 'warm')),
      Plot.text(spec.rows, {
        y: 'id',
        text: 'annotation',
        frameAnchor: 'right',
        textAnchor: 'start',
        dx: MARGIN,
        fontSize: SMALL_FONT_SIZE,
        fill: theme.tokens.inkSecondary,
      }),
      Plot.tip(
        spec.rows,
        Plot.pointerY({ y: 'id', x: (r: DumbbellRow) => r.warm ?? r.cold, title: 'tooltip' }),
      ),
    ],
    color: { type: 'identity' },
  });
}
