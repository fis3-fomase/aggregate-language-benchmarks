/** Index of the active records by experiment point and series (target and profile). */
import { pointKey, pointLabel } from './experiment';
import type { Experiment, MeasurementRecord } from './record';
import { seriesId } from './targets';

export const CANONICAL_AXIS = 'workloads';
export const DEFAULT_BENCHMARK = 'gradient';

export interface PointInfo {
  readonly key: string;
  readonly experiment: Experiment;
  readonly label: string;
}

export interface RecordIndex {
  /** Axes and benchmarks in order of first appearance (the suite's order). */
  readonly axes: readonly string[];
  readonly benchmarks: readonly string[];
  readonly points: readonly PointInfo[];
  pointsOn(axis: string): PointInfo[];
  pointsOf(benchmark: string): PointInfo[];
  /** The record of a series (see `targets.ts`) at a point. */
  record(series: string, key: string): MeasurementRecord | undefined;
}

/** Sort key within an axis: topology size and degree, then parameter values. */
function sweepOrder(e: Experiment): number[] {
  const params = Object.entries(e.params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value);
  return [e.topology.nodes, e.topology.nominal_degree, ...params];
}

function compareSweep(a: Experiment, b: Experiment): number {
  const [left, right] = [sweepOrder(a), sweepOrder(b)];
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const delta = (left[i] ?? 0) - (right[i] ?? 0);
    if (delta !== 0) return delta;
  }
  return 0;
}

export function indexRecords(records: readonly MeasurementRecord[]): RecordIndex {
  const axes = [...new Set(records.map((r) => r.experiment.axis))];
  const benchmarks = [...new Set(records.map((r) => r.experiment.benchmark))];
  const byKey = new Map<string, PointInfo>();
  const bySeriesAndPoint = new Map<string, MeasurementRecord>();
  for (const record of records) {
    const key = pointKey(record.experiment);
    if (!byKey.has(key))
      byKey.set(key, { key, experiment: record.experiment, label: pointLabel(record.experiment) });
    bySeriesAndPoint.set(`${seriesId(record.target)}|${key}`, record);
  }
  const points = [...byKey.values()].sort(
    (a, b) =>
      axes.indexOf(a.experiment.axis) - axes.indexOf(b.experiment.axis) ||
      benchmarks.indexOf(a.experiment.benchmark) - benchmarks.indexOf(b.experiment.benchmark) ||
      compareSweep(a.experiment, b.experiment),
  );
  return {
    axes,
    benchmarks,
    points,
    pointsOn: (axis) => points.filter((p) => p.experiment.axis === axis),
    pointsOf: (benchmark) => points.filter((p) => p.experiment.benchmark === benchmark),
    record: (id, key) => bySeriesAndPoint.get(`${id}|${key}`),
  };
}

/** The point views open on: gradient on the canonical workloads when present. */
export function defaultPoint(index: RecordIndex): PointInfo | null {
  const canonical = index.points.find(
    (p) => p.experiment.axis === CANONICAL_AXIS && p.experiment.benchmark === DEFAULT_BENCHMARK,
  );
  return canonical ?? index.points[0] ?? null;
}
