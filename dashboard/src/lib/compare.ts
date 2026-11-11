/** The Compare view: one metric at one experiment point across the selected targets. */
import { getMetric, readMetric, valueOf, type MetricId, type Reading } from './metrics';
import type { RecordIndex } from './points';
import { bestOf, slowdown } from './stats';
import type { Catalogue, TargetInfo } from './targets';

export const NO_MEASUREMENT = 'no measurement at this point';

export interface CompareRow {
  readonly target: TargetInfo;
  readonly reading: Reading;
  readonly vsBest: number | null;
  readonly vsBaseline: number | null;
}

export interface Comparison {
  /** Measured rows best first, then rows without a value in catalogue order. */
  readonly rows: readonly CompareRow[];
  readonly best: CompareRow | null;
  /** The chosen baseline (the best row when none is chosen); null when it has no value. */
  readonly baseline: CompareRow | null;
}

export interface CompareQuery {
  readonly index: RecordIndex;
  readonly catalogue: Catalogue;
  readonly pointKey: string;
  readonly metric: MetricId;
  readonly targetIds: ReadonlySet<string>;
  readonly baselineId: string | null;
}

/** The reading of one target at one point, explaining an absent record. */
export function readAt(
  index: RecordIndex,
  targetId: string,
  pointKey: string,
  metric: MetricId,
): Reading {
  const record = index.record(targetId, pointKey);
  return record ? readMetric(record, metric) : { kind: 'missing', reason: NO_MEASUREMENT };
}

export function compareTargets(query: CompareQuery): Comparison {
  const { better } = getMetric(query.metric);
  const readings = query.catalogue.targets
    .filter((target) => query.targetIds.has(target.id))
    .map((target) => ({
      target,
      reading: readAt(query.index, target.id, query.pointKey, query.metric),
    }));
  const values = readings.map((r) => valueOf(r.reading)).filter((v): v is number => v !== null);
  const best = bestOf(values, better);
  const baselineReading = readings.find((r) => r.target.id === query.baselineId)?.reading;
  const baselineValue =
    query.baselineId === null ? best : baselineReading ? valueOf(baselineReading) : null;
  const relative = (reading: Reading, reference: number | null): number | null => {
    const value = valueOf(reading);
    return value === null || reference === null ? null : slowdown(value, reference, better);
  };
  const rows = readings.map(({ target, reading }): CompareRow => ({
    target,
    reading,
    vsBest: relative(reading, best),
    vsBaseline: relative(reading, baselineValue),
  }));
  const direction = better === 'lower' ? 1 : -1;
  const measured = rows
    .filter((r) => r.reading.kind === 'value')
    .sort((a, b) => direction * ((valueOf(a.reading) ?? 0) - (valueOf(b.reading) ?? 0)));
  const missing = rows.filter((r) => r.reading.kind === 'missing');
  const bestRow = measured[0] ?? null;
  const baselineRow =
    query.baselineId === null
      ? bestRow
      : (measured.find((r) => r.target.id === query.baselineId) ?? null);
  return { rows: [...measured, ...missing], best: bestRow, baseline: baselineRow };
}
