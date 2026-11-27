/** The Scaling view: a metric along the variable an axis sweeps, one series per target. */
import { readAt } from './compare';
import { axisVariable, sweepContext, type AxisVariable, type SweepContext } from './experiment';
import type { MatrixColumn } from './matrix';
import type { MetricId, Reading } from './metrics';
import type { PointInfo, RecordIndex } from './points';
import type { Catalogue, TargetInfo } from './targets';

export interface ScalingPoint {
  readonly x: number;
  readonly point: PointInfo;
  readonly reading: Reading;
}

export interface ScalingSeries {
  readonly target: TargetInfo;
  /** One entry per swept value, including missing readings. */
  readonly points: readonly ScalingPoint[];
}

export interface Scaling {
  readonly variable: AxisVariable | null;
  /** What the sweep keeps fixed (e.g. `N=256, k=8`); null when nothing is swept. */
  readonly context: SweepContext | null;
  readonly xs: readonly number[];
  readonly series: readonly ScalingSeries[];
  /** Selected targets with no measurement at all on the axis. */
  readonly unmeasured: readonly TargetInfo[];
}

/** The points of one sweep, ordered by the value of the variable it sweeps. */
export interface Sweep {
  readonly variable: AxisVariable | null;
  /** What the points share; null when nothing is swept. */
  readonly context: SweepContext | null;
  readonly points: readonly { readonly x: number; readonly point: PointInfo }[];
}

export interface ScalingQuery {
  readonly index: RecordIndex;
  readonly catalogue: Catalogue;
  readonly axis: string;
  readonly benchmark: string;
  /** Key of the sweep's context; null (or unknown) = the longest sweep. */
  readonly context?: string | null;
  readonly metric: MetricId;
  readonly targetIds: ReadonlySet<string>;
}

const NO_SWEEP: Sweep = { variable: null, context: null, points: [] };

const pointsOfSweep = (index: RecordIndex, axis: string, benchmark: string): PointInfo[] =>
  index.pointsOn(axis).filter((p) => p.experiment.benchmark === benchmark);

export function benchmarksOn(index: RecordIndex, axis: string): string[] {
  return index.benchmarks.filter((benchmark) => sweepOf(index, axis, benchmark).variable !== null);
}

export function scalingAxes(index: RecordIndex): string[] {
  return index.axes.filter((axis) => benchmarksOn(index, axis).length > 0);
}

/**
 * Every sweep of a benchmark on an axis, longest first: suites may sweep the same axis on
 * different networks, and points of different networks must not share an x.
 */
function sweepsOf(index: RecordIndex, axis: string, benchmark: string): Sweep[] {
  const points = pointsOfSweep(index, axis, benchmark);
  const variable = axisVariable(points.map((p) => p.experiment));
  if (!variable) return [];
  const contexts = new Map(points.map((p) => [p, sweepContext(p.experiment, variable)]));
  const groups = Map.groupBy(points, (point) => contexts.get(point)?.key);
  return [...groups.values()]
    .map((group): Sweep => ({
      variable,
      context: contexts.get(group[0] as PointInfo) ?? null,
      points: group
        .map((point) => ({ x: variable.valueOf(point.experiment), point }))
        .sort((a, b) => a.x - b.x),
    }))
    .sort((a, b) => b.points.length - a.points.length);
}

/** How many records of the series `seriesIds` a sweep holds. */
const recordsIn = (index: RecordIndex, sweep: Sweep, seriesIds: ReadonlySet<string>): number =>
  sweep.points.reduce(
    (count, { point }) => count + [...seriesIds].filter((id) => index.record(id, point.key)).length,
    0,
  );

/**
 * What the sweeps of a benchmark on an axis keep fixed: first where the series `seriesIds` have
 * the most measurements (when given), then the longest sweep first.
 */
export function sweepContexts(
  index: RecordIndex,
  axis: string,
  benchmark: string,
  seriesIds?: ReadonlySet<string>,
): SweepContext[] {
  const sweeps = sweepsOf(index, axis, benchmark);
  const ranked = seriesIds
    ? sweeps
        .map((sweep) => ({ sweep, records: recordsIn(index, sweep, seriesIds) }))
        .sort((a, b) => b.records - a.records)
        .map(({ sweep }) => sweep)
    : sweeps;
  return ranked.flatMap((sweep) => sweep.context ?? []);
}

/**
 * The points of a benchmark on an axis in the context `contextKey` (the longest sweep when null
 * or unknown), ordered by the swept value; none when nothing varies.
 */
export function sweepOf(
  index: RecordIndex,
  axis: string,
  benchmark: string,
  contextKey: string | null = null,
): Sweep {
  const sweeps = sweepsOf(index, axis, benchmark);
  return sweeps.find((sweep) => sweep.context?.key === contextKey) ?? sweeps[0] ?? NO_SWEEP;
}

/** One column per point of a sweep, labelled by the swept value. */
export const sweepColumns = (
  index: RecordIndex,
  axis: string,
  benchmark: string,
  contextKey: string | null = null,
): MatrixColumn[] =>
  sweepOf(index, axis, benchmark, contextKey).points.map(({ x, point }) => ({
    key: point.key,
    label: x.toLocaleString('en-US'),
  }));

/** Whether a series has at least one value: one missing everywhere has nothing to draw. */
export const hasValues = (series: ScalingSeries): boolean =>
  series.points.some((point) => point.reading.kind === 'value');

export function scalingSeries(query: ScalingQuery): Scaling {
  const {
    variable,
    context,
    points: sweep,
  } = sweepOf(query.index, query.axis, query.benchmark, query.context ?? null);
  if (!variable) return { variable, context, xs: [], series: [], unmeasured: [] };
  const measured = (target: TargetInfo) =>
    sweep.some(({ point }) => query.index.record(target.id, point.key));
  const selected = query.catalogue.targets.filter((target) => query.targetIds.has(target.id));
  const series = selected.filter(measured).map((target) => ({
    target,
    points: sweep.map(({ x, point }) => ({
      x,
      point,
      reading: readAt(query.index, target.id, point.key, query.metric),
    })),
  }));
  return {
    variable,
    context,
    xs: sweep.map((s) => s.x),
    series,
    unmeasured: selected.filter((target) => !measured(target)),
  };
}
