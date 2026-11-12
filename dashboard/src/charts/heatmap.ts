/** Target × workload heatmap: value printed in each cell, colour = slowdown vs. best (log scale). */
import * as Plot from '@observablehq/plot';
import { MARGIN, SMALL_FONT_SIZE, chartStyle, widest, type ChartTheme } from './common';

export interface HeatCell {
  readonly row: string;
  readonly column: string;
  readonly fill: string;
  readonly ink: string;
  readonly value: string;
  readonly ratio: string;
  readonly tooltip: string;
}

export interface HeatmapSpec {
  readonly cells: readonly HeatCell[];
  readonly rows: readonly string[];
  readonly columns: readonly string[];
  readonly width: number;
  readonly theme: ChartTheme;
}

export const HEAT_ROW_HEIGHT = 44;
export const MIN_COLUMN_WIDTH = 84;
const LINE_OFFSET = 8;

/** Width the heatmap needs so cell text never overflows its cell. */
export function heatmapMinWidth(rows: readonly string[], columns: readonly string[]): number {
  return widest(rows) + MARGIN + columns.length * MIN_COLUMN_WIDTH;
}

export function heatmap(spec: HeatmapSpec): SVGSVGElement | HTMLElement {
  const { theme } = spec;
  const marginLeft = widest(spec.rows) + MARGIN;
  const marginTop = 32;
  const width = Math.max(spec.width, heatmapMinWidth(spec.rows, spec.columns));
  return Plot.plot({
    width,
    height: spec.rows.length * HEAT_ROW_HEIGHT + marginTop,
    marginLeft,
    marginTop,
    marginRight: 0,
    marginBottom: 0,
    style: chartStyle(theme),
    x: { domain: [...spec.columns], axis: 'top', label: null, tickSize: 0, padding: 0 },
    y: { domain: [...spec.rows], label: null, tickSize: 0, padding: 0 },
    color: { type: 'identity' },
    marks: [
      Plot.cell(spec.cells, { x: 'column', y: 'row', fill: 'fill', inset: 1, rx: 4 }),
      Plot.text(spec.cells, {
        x: 'column',
        y: 'row',
        text: 'value',
        fill: 'ink',
        dy: -LINE_OFFSET,
        fontWeight: 600,
      }),
      Plot.text(spec.cells, {
        x: 'column',
        y: 'row',
        text: 'ratio',
        fill: 'ink',
        dy: LINE_OFFSET,
        fontSize: SMALL_FONT_SIZE,
      }),
      Plot.tip(spec.cells, Plot.pointer({ x: 'column', y: 'row', title: 'tooltip' })),
    ],
  });
}
