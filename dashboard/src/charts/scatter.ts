/** Speed vs. consumption scatter with the Pareto frontier drawn as a step line. */
import * as Plot from '@observablehq/plot';
import type { ScaleType } from '../lib/scale';
import type { SeriesStyle } from '../lib/series';
import type { Unit } from '../lib/units';
import {
  AXIS_BAND,
  DOT_RADIUS,
  MARGIN,
  RING_WIDTH,
  chartStyle,
  markerPaint,
  scaleOptions,
  Y_TICK_SPACING,
  axisTicks,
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

/** Keeps points off the axes. */
const INSET = 18;

export function scatterChart(spec: ScatterSpec): SVGSVGElement | HTMLElement {
  const { theme } = spec;
  const yFormat = tickFormat(spec.yUnit);
  const frontier = spec.points.filter((p) => p.onFrontier).sort((a, b) => a.x - b.x);
  const marginLeft = widest(spec.points.map((p) => yFormat(p.y))) + 2 * MARGIN;
  const marginRight = 2 * MARGIN;
  const plotWidth = Math.max(spec.width - marginLeft - marginRight, 0);
  const xTicks = axisTicks(
    spec.xScale,
    spec.points.map((p) => p.x),
    spec.xUnit,
    plotWidth,
  );
  const yTicks = axisTicks(
    spec.yScale,
    spec.points.map((p) => p.y),
    spec.yUnit,
    spec.height,
    Y_TICK_SPACING,
  );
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
      inset: INSET,
      tickFormat: tickFormat(spec.xUnit),
      ticks: xTicks,
    },
    y: {
      ...scaleOptions(spec.yScale),
      label: spec.yLabel,
      labelArrow: 'none',
      inset: INSET,
      tickFormat: yFormat,
      ticks: yTicks,
    },
    marks: [
      Plot.gridX({ stroke: theme.tokens.grid, strokeOpacity: 1, ticks: xTicks }),
      Plot.gridY({ stroke: theme.tokens.grid, strokeOpacity: 1, ticks: yTicks }),
      Plot.line(frontier, {
        x: 'x',
        y: 'y',
        stroke: theme.tokens.surface,
        strokeWidth: 8,
        curve: 'step-after',
      }),
      Plot.line(frontier, {
        x: 'x',
        y: 'y',
        stroke: theme.tokens.accent,
        strokeWidth: 3,
        curve: 'step-after',
      }),
      // Frontier points are always filled: the accent ring already marks them.
      ...[...spec.points]
        .sort((a, b) => Number(a.onFrontier) - Number(b.onFrontier))
        .map((p) =>
          Plot.dot([p], {
            x: 'x',
            y: 'y',
            symbol: p.style.symbol,
            ...(p.onFrontier
              ? {
                  r: DOT_RADIUS + 3,
                  fill: p.style.color,
                  stroke: theme.tokens.accent,
                  strokeWidth: 3,
                }
              : {
                  r: DOT_RADIUS,
                  ...markerPaint(p.style, theme),
                  fillOpacity: 0.45,
                  strokeWidth: RING_WIDTH,
                }),
          }),
        ),
      Plot.tip(spec.points, Plot.pointer({ x: 'x', y: 'y', title: 'tooltip' })),
    ],
  });
}
