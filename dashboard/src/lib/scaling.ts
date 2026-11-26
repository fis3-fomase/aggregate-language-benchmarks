/** The Scaling view: a metric along the variable an axis sweeps, one series per target. */
import { readAt } from './compare';
import { axisVariable, type AxisVariable } from './experiment';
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
  readonly xs: readonly number[];
  readonly series: readonly ScalingSeries[];
  /** Selected targets with no measurement at all on the axis. */
  readonly unmeasured: readonly TargetInfo[];
}

/** The points of one sweep, ordered by the value of the variable it sweeps. */
export interface Sweep {
  readonly variable: AxisVariable | null;
  readonly points: readonly { readonly x: number; readonly point: PointInfo }[];
}

export interface ScalingQuery {
  readonly index: RecordIndex;
  readonly catalogue: Catalogue;
  readonly axis: string;
  readonly benchmark: string;
  readonly metric: MetricId;
  readonly targetIds: ReadonlySet<string>;
}

const pointsOfSweep = (index: RecordIndex, axis: string, benchmark: string): PointInfo[] =>
  index.pointsOn(axis).filter((p) => p.experiment.benchmark === benchmark);

export function benchmarksOn(index: RecordIndex, axis: string): string[] {
  return index.benchmarks.filter((benchmark) => sweepOf(index, axis, benchmark).variable !== null);
}

export function scalingAxes(index: RecordIndex): string[] {
  return index.axes.filter((axis) => benchmarksOn(index, axis).length > 0);
}

/** The points of a benchmark on an axis, ordered by the swept value; none when nothing varies. */
export function sweepOf(index: RecordIndex, axis: string, benchmark: string): Sweep {
  const points = pointsOfSweep(index, axis, benchmark);
  const variable = axisVariable(points.map((p) => p.experiment));
  if (!variable) return { variable, points: [] };
  return {
    variable,
    points: points
      .map((point) => ({ x: variable.valueOf(point.experiment), point }))
      .sort((a, b) => a.x - b.x),
  };
}

/** One column per point of a sweep, labelled by the swept value. */
export const sweepColumns = (index: RecordIndex, axis: string, benchmark: string): MatrixColumn[] =>
  sweepOf(index, axis, benchmark).points.map(({ x, point }) => ({
    key: point.key,
    label: x.toLocaleString('en-US'),
  }));

export function scalingSeries(query: ScalingQuery): Scaling {
  const { variable, points: sweep } = sweepOf(query.index, query.axis, query.benchmark);
  if (!variable) return { variable, xs: [], series: [], unmeasured: [] };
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
    xs: sweep.map((s) => s.x),
    series,
    unmeasured: selected.filter((target) => !measured(target)),
  };
}
