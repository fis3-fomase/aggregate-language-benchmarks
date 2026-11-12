/** Speed vs. consumption scatter with the Pareto frontier and direct labels on frontier points. */
import * as Plot from '@observablehq/plot';
import type { ScaleType } from '../lib/scale';
import type { SeriesStyle } from '../lib/series';
import type { Unit } from '../lib/units';
import {
  AXIS_BAND,
  DOT_RADIUS,
  MARGIN,
  RING_WIDTH,
  SMALL_FONT_SIZE,
  chartStyle,
  scaleOptions,
  tickCount,
  tickFormat,
  widest,
  type ChartTheme,
} from './common';

export interface ScatterPoint {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly style: SeriesStyle;
  readonly onFrontier: boolean;
  readonly tooltip: string;
}

export interface ScatterSpec {
  readonly points: readonly ScatterPoint[];
  readonly xLabel: string;
  readonly xUnit: Unit;
  readonly xScale: ScaleType;
  readonly yLabel: string;
  readonly yUnit: Unit;
  readonly yScale: ScaleType;
  readonly height: number;
  readonly width: number;
  readonly theme: ChartTheme;
}

export function scatterChart(spec: ScatterSpec): SVGSVGElement | HTMLElement {
  const { theme } = spec;
  const yFormat = tickFormat(spec.yUnit);
  const frontier = spec.points.filter((p) => p.onFrontier).sort((a, b) => a.x - b.x);
  const marginLeft = widest(spec.points.map((p) => yFormat(p.y))) + 2 * MARGIN;
  const marginRight =
    widest(
      frontier.map((p) => p.id),
      SMALL_FONT_SIZE,
    ) +
    2 * MARGIN;
  const plotWidth = Math.max(spec.width - marginLeft - marginRight, 0);
  return Plot.plot({
    width: spec.width,
    height: spec.height,
    marginLeft,
    marginRight,
    marginTop: 2 * MARGIN,
    marginBottom: AXIS_BAND,
    style: chartStyle(theme),
    x: {
      ...scaleOptions(spec.xScale),
      label: spec.xLabel,
      labelAnchor: 'center',
      labelArrow: 'none',
      tickFormat: tickFormat(spec.xUnit),
      ticks: tickCount(plotWidth),
    },
    y: {
      ...scaleOptions(spec.yScale),
      label: spec.yLabel,
      labelArrow: 'none',
      tickFormat: yFormat,
      ticks: tickCount(spec.height),
    },
    marks: [
      Plot.gridX({ stroke: theme.tokens.grid, strokeOpacity: 1, ticks: tickCount(plotWidth) }),
      Plot.gridY({ stroke: theme.tokens.grid, strokeOpacity: 1, ticks: tickCount(spec.height) }),
      Plot.line(frontier, {
        x: 'x',
        y: 'y',
        stroke: theme.tokens.inkMuted,
        strokeWidth: 1.5,
        curve: 'step-after',
      }),
      ...spec.points.map((p) =>
        Plot.dot([p], {
          x: 'x',
          y: 'y',
          r: DOT_RADIUS + 1,
          symbol: p.style.symbol,
          fill: p.style.color,
          stroke: theme.tokens.surface,
          strokeWidth: RING_WIDTH,
        }),
      ),
      Plot.text(frontier, {
        x: 'x',
        y: 'y',
        text: 'id',
        textAnchor: 'start',
        dx: 10,
        fontSize: SMALL_FONT_SIZE,
        fill: theme.tokens.inkSecondary,
      }),
      Plot.tip(spec.points, Plot.pointer({ x: 'x', y: 'y', title: 'tooltip' })),
    ],
  });
}
