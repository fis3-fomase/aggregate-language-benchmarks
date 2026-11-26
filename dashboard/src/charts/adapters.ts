/** Turn view-model rows from `lib/` into chart rows (values, labels, tooltips, styles). */
import type { CompareRow } from '../lib/compare';
import { formatReading, type MetricDefinition } from '../lib/metrics';
import type { ThemeMode } from '../lib/palette';
import { seriesStyle } from '../lib/series';
import { slowdown } from '../lib/stats';
import type { TargetInfo } from '../lib/targets';
import { formatRatio, formatValue } from '../lib/units';
import type { LegendEntry } from './exportImage';
import type { RankedRow } from './ranked';

/** How a chart names a series: its id by default. */
export type SeriesLabel = (target: TargetInfo) => string;
const byId: SeriesLabel = (target) => target.id;

/** Legend entries grouped by language in catalogue order, whatever order the chart uses. */
export const legendEntries = (
  targets: readonly TargetInfo[],
  mode: ThemeMode,
  label: SeriesLabel = byId,
): LegendEntry[] =>
  [...targets]
    .sort(
      (a, b) =>
        a.languageIndex - b.languageIndex ||
        a.backendIndex - b.backendIndex ||
        (a.profileIndex ?? 0) - (b.profileIndex ?? 0),
    )
    .map((t) => ({ id: t.id, label: label(t), style: seriesStyle(t, mode) }));

/** Tooltip header shared by every chart: target and runtime class. */
export const targetTitle = (target: TargetInfo): string =>
  `${target.displayName}\n${target.id} · ${target.runtime}${target.timingIncludesSerialization ? ' · timing includes serialisation' : ''}`;

export interface RankedOptions {
  readonly metric: MetricDefinition;
  readonly mode: ThemeMode;
  /** Plot the slowdown against the baseline instead of the raw value. */
  readonly relative: boolean;
  readonly baselineValue: number | null;
  /** Name of what the ratio is relative to, for labels. */
  readonly ratioLabel: string;
  /** Row label, unique among the rows. */
  readonly label?: SeriesLabel;
}

function spreadText(row: CompareRow, metric: MetricDefinition): string[] {
  const { reading } = row;
  if (reading.kind !== 'value' || !reading.spread) return [];
  const { q1, q3, min, max } = reading.spread;
  const fmt = (v: number) => formatValue(v, metric.unit);
  return [
    `IQR ${fmt(q1)} – ${fmt(q3)}`,
    `range ${fmt(min)} – ${fmt(max)} over ${reading.samples ?? '?'} samples`,
  ];
}

export function rankedRows(rows: readonly CompareRow[], options: RankedOptions): RankedRow[] {
  const { metric, mode, relative, baselineValue, ratioLabel, label = byId } = options;
  const relativeOf = (v: number) =>
    baselineValue === null ? null : slowdown(v, baselineValue, metric.better);
  return rows.map((row): RankedRow => {
    const style = seriesStyle(row.target, mode);
    const { reading } = row;
    if (reading.kind === 'missing') {
      return {
        id: label(row.target),
        value: null,
        style,
        annotation: `n/a — ${reading.reason}`,
        tooltip: `${targetTitle(row.target)}\nn/a — ${reading.reason}`,
      };
    }
    const ratio = row.vsBaseline === null ? '' : ` · ${formatRatio(row.vsBaseline)}`;
    const quartiles = reading.spread
      ? [reading.spread.q1, reading.spread.q3].map(relative ? relativeOf : (v) => v)
      : [];
    const [low, high] = quartiles.every((q) => q !== null && q !== undefined)
      ? (quartiles as number[]).sort((a, b) => a - b)
      : [];
    return {
      id: label(row.target),
      value: relative ? row.vsBaseline : reading.value,
      low,
      high,
      style,
      annotation: `${formatReading(reading, metric)}${ratio}`,
      tooltip: [
        targetTitle(row.target),
        `${metric.label}: ${formatReading(reading, metric)}`,
        ...spreadText(row, metric),
        row.vsBaseline === null ? '' : `${formatRatio(row.vsBaseline)} vs ${ratioLabel}`,
      ]
        .filter(Boolean)
        .join('\n'),
    };
  });
}
