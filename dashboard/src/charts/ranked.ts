/** Ranked bars or dots, with one row per target and whiskers over the interquartile range. */
import * as Plot from '@observablehq/plot';
import type { ScaleType } from '../lib/scale';
import type { SeriesStyle } from '../lib/series';
import type { Unit } from '../lib/units';
import type { RankedStyle } from '../lib/urlState';
import {
  AXIS_BAND,
  DOT_RADIUS,
  LINE_WIDTH,
  MARGIN,
  NARROW_WIDTH,
  RING_WIDTH,
  SMALL_FONT_SIZE,
  axisTicks,
  chartStyle,
  scaleOptions,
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
  /** Value text, e.g. `4.56 µs · 3.2×`, or the reason a value is missing. */
  readonly annotation: string;
  readonly tooltip: string;
}

export interface RankedSpec {
  readonly rows: readonly RankedRow[];
  readonly unit: Unit | 'ratio';
  readonly scale: ScaleType;
  readonly display: RankedStyle;
  readonly label: string;
  /** Reference line, e.g. the baseline value or 1× in relative mode. */
  readonly reference?: number;
  readonly width: number;
  readonly theme: ChartTheme;
}

/** On narrow screens the value moves under the row label, leaving the plot its width. */
const ROW_HEIGHT = 42;
const NARROW_ROW_HEIGHT = 56;
const LABEL_OFFSET = 8;
const MIN_PLOT_WIDTH = 120;

export function rankedChart(spec: RankedSpec): SVGSVGElement | HTMLElement {
  const { rows, theme } = spec;
  const bars = spec.display === 'bars';
  const narrow = spec.width < NARROW_WIDTH;
  const measured = rows.filter((r): r is RankedRow & { value: number } => r.value !== null);
  const missing = rows.filter((r) => r.value === null);
  const whiskers = measured.filter((r) => r.low !== undefined && r.high !== undefined);
  const annotations = narrow ? measured.map((r) => r.annotation) : [];
  const marginLeft =
    Math.max(widest(rows.map((r) => r.id)), widest(annotations, SMALL_FONT_SIZE)) + MARGIN;
  const marginRight = narrow
    ? MARGIN
    : widest(
        measured.map((r) => r.annotation),
        SMALL_FONT_SIZE,
      ) +
      2 * MARGIN;
  const width = Math.max(spec.width, marginLeft + marginRight + MIN_PLOT_WIDTH);
  const plotWidth = width - marginLeft - marginRight;
  const values = measured.flatMap((r) => [r.value, r.low ?? r.value, r.high ?? r.value]);
  const ticks = axisTicks(spec.scale, values, spec.unit, plotWidth);
  const label = (text: keyof RankedRow, dy: number, fontSize?: number, fill?: string) =>
    Plot.text(text === 'id' ? rows : measured, {
      y: 'id',
      text,
      frameAnchor: 'left',
      textAnchor: 'end',
      dx: -MARGIN / 2,
      dy,
      fontSize,
      fill,
    });
  return Plot.plot({
    width,
    height: rows.length * (narrow ? NARROW_ROW_HEIGHT : ROW_HEIGHT) + AXIS_BAND,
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
      ticks,
      nice: spec.scale === 'linear',
      zero: bars,
      inset: DOT_RADIUS + RING_WIDTH,
    },
    y: { domain: rows.map((r) => r.id), axis: null, padding: 0.35 },
    color: { type: 'identity' },
    marks: [
      Plot.gridX({ stroke: theme.tokens.grid, strokeOpacity: 1, strokeDasharray: '2,4', ticks }),
      bars
        ? Plot.barX(measured, {
            x: 'value',
            y: 'id',
            fill: (r: RankedRow) => r.style.color,
            fillOpacity: 0.65,
            insetTop: 8,
            insetBottom: 8,
            rx: 3,
          })
        : null,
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
      ...(narrow
        ? [
            label('id', -LABEL_OFFSET),
            label('annotation', LABEL_OFFSET, SMALL_FONT_SIZE, theme.tokens.inkSecondary),
          ]
        : [
            label('id', 0),
            Plot.text(measured, {
              y: 'id',
              text: 'annotation',
              frameAnchor: 'right',
              textAnchor: 'start',
              dx: MARGIN,
              fontSize: SMALL_FONT_SIZE,
              fill: theme.tokens.inkSecondary,
            }),
          ]),
      Plot.text(missing, {
        y: 'id',
        text: 'annotation',
        frameAnchor: 'left',
        textAnchor: 'start',
        lineWidth: Math.max(10, plotWidth / SMALL_FONT_SIZE),
        dx: 4,
        fontSize: SMALL_FONT_SIZE,
        fontStyle: 'italic',
        fill: theme.tokens.inkMuted,
      }),
      Plot.tip(measured, Plot.pointerY({ x: 'value', y: 'id', title: 'tooltip' })),
    ],
  });
}
