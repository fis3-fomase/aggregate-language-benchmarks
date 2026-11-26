/** Line chart of metric vs. swept variable: one line per target, hue by language, dash and marker by backend. */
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
  Y_TICK_SPACING,
  axisTicks,
  chartStyle,
  markerPaint,
  needsExplicitAxis,
  scaleOptions,
  tickCount,
  tickFormat,
  widest,
  type ChartTheme,
} from './common';

export interface LinePoint {
  readonly x: number;
  readonly y: number;
  readonly low?: number;
  readonly high?: number;
  readonly tooltip: string;
}

export interface LineSeries {
  readonly id: string;
  readonly style: SeriesStyle;
  readonly points: readonly LinePoint[];
  /** Context series are drawn thin and grey behind the emphasised ones. */
  readonly context?: boolean;
}

export interface LineSpec {
  readonly series: readonly LineSeries[];
  readonly xs: readonly number[];
  readonly xLabel: string;
  readonly xScale: ScaleType;
  readonly yLabel: string;
  readonly yUnit: Unit;
  readonly yScale: ScaleType;
  /** Shared y domain for small multiples. */
  readonly yDomain?: readonly [number, number];
  readonly height: number;
  readonly width: number;
  readonly theme: ChartTheme;
}

const CONTEXT_OPACITY = 0.35;
const WHISKER_OPACITY = 0.6;

function seriesMarks(series: LineSeries, theme: ChartTheme): Plot.Markish[] {
  if (series.context) {
    return [
      Plot.line(series.points, {
        x: 'x',
        y: 'y',
        stroke: theme.tokens.overflow,
        strokeWidth: 1,
        strokeOpacity: CONTEXT_OPACITY,
      }),
    ];
  }
  const { color, dash, symbol } = series.style;
  const whiskers = series.points.filter((p) => p.low !== undefined && p.high !== undefined);
  return [
    Plot.ruleX(whiskers, {
      x: 'x',
      y1: 'low',
      y2: 'high',
      stroke: color,
      strokeOpacity: WHISKER_OPACITY,
    }),
    Plot.line(series.points, {
      x: 'x',
      y: 'y',
      stroke: color,
      strokeWidth: LINE_WIDTH,
      strokeDasharray: dash === 'none' ? undefined : dash,
      strokeLinejoin: 'round',
      strokeLinecap: 'round',
    }),
    Plot.dot(series.points, {
      x: 'x',
      y: 'y',
      r: DOT_RADIUS,
      symbol,
      ...markerPaint(series.style, theme),
      strokeWidth: RING_WIDTH,
    }),
  ];
}

export function lineChart(spec: LineSpec): SVGSVGElement | HTMLElement {
  const { theme } = spec;
  const emphasised = spec.series.filter((s) => !s.context);
  const allPoints = spec.series.flatMap((s) => s.points);
  const yFormat = tickFormat(spec.yUnit);
  const marginLeft = widest(allPoints.map((p) => yFormat(p.y))) + 2 * MARGIN;
  const plotWidth = Math.max(spec.width - marginLeft - MARGIN, 0);
  const xTicks =
    spec.xs.length <= tickCount(plotWidth)
      ? [...spec.xs]
      : axisTicks(spec.xScale, spec.xs, 'count', plotWidth);
  const yTicks = axisTicks(
    spec.yScale,
    spec.yDomain ?? allPoints.map((p) => p.y),
    spec.yUnit,
    spec.height,
    Y_TICK_SPACING,
  );
  const xFormat = (x: number) => x.toLocaleString('en-US');
  const xAxis = { label: spec.xLabel, labelAnchor: 'center', labelArrow: 'none' } as const;
  const yAxis = { label: spec.yLabel, labelArrow: 'none' } as const;
  const explicitX = needsExplicitAxis(spec.xScale, xTicks);
  const explicitY = needsExplicitAxis(spec.yScale, yTicks);
  return Plot.plot({
    width: spec.width,
    height: spec.height,
    marginLeft,
    marginRight: 2 * MARGIN,
    marginTop: 2 * MARGIN,
    marginBottom: AXIS_BAND,
    style: chartStyle(theme),
    x: {
      ...scaleOptions(spec.xScale),
      ...xAxis,
      ...(explicitX ? { axis: null } : {}),
      ticks: xTicks,
      tickFormat: xFormat,
    },
    y: {
      ...scaleOptions(spec.yScale),
      ...yAxis,
      ...(explicitY ? { axis: null } : {}),
      tickFormat: yFormat,
      domain: spec.yDomain ? [...spec.yDomain] : undefined,
      nice: spec.yScale === 'linear',
      ticks: yTicks,
    },
    marks: [
      explicitX ? Plot.axisX(xTicks, { ...xAxis, text: xFormat }) : null,
      explicitY ? Plot.axisY(yTicks, { ...yAxis, text: yFormat }) : null,
      Plot.gridY({ stroke: theme.tokens.grid, strokeOpacity: 1, ticks: yTicks }),
      Plot.frame({ anchor: 'bottom', stroke: theme.tokens.axis }),
      ...spec.series.filter((s) => s.context).flatMap((s) => seriesMarks(s, theme)),
      ...emphasised.flatMap((s) => seriesMarks(s, theme)),
      Plot.tip(
        emphasised.flatMap((s) => s.points),
        Plot.pointer({ x: 'x', y: 'y', title: 'tooltip' }),
      ),
    ],
  });
}
