/** The Overview matrix: every selected target × canonical workload, ranked by geometric mean. */
import { readAt } from './compare';
import { byReading, getMetric, valueOf, type MetricId, type Reading } from './metrics';
import { CANONICAL_AXIS, type RecordIndex } from './points';
import { bestOf, geomean, slowdown, type Direction } from './stats';
import type { Catalogue, TargetInfo } from './targets';

export interface MatrixColumn {
  readonly key: string;
  readonly label: string;
}

export interface MatrixCell {
  readonly column: MatrixColumn;
  readonly reading: Reading;
  /** Slowdown against the best value of the column. */
  readonly vsBest: number | null;
}

export interface MatrixRow {
  readonly target: TargetInfo;
  readonly cells: readonly MatrixCell[];
  readonly geomean: Reading;
  readonly vsBest: number | null;
}

export interface WorkloadMatrix {
  readonly columns: readonly MatrixColumn[];
  /** Best geometric mean first; rows without one last. */
  readonly rows: readonly MatrixRow[];
  /** Largest slowdown of any cell: the top of the colour scale. */
  readonly maxSlowdown: number;
}

export interface MatrixQuery {
  readonly index: RecordIndex;
  readonly catalogue: Catalogue;
  readonly metric: MetricId;
  readonly targetIds: ReadonlySet<string>;
}

function geomeanOf(readings: readonly Reading[], columns: readonly MatrixColumn[]): Reading {
  const missingAt = readings.findIndex((r) => r.kind === 'missing');
  if (missingAt !== -1)
    return { kind: 'missing', reason: `no value for ${columns[missingAt]?.label}` };
  const value = geomean(readings.map((r) => valueOf(r) ?? 0));
  return value === null
    ? { kind: 'missing', reason: 'undefined with zero values' }
    : { kind: 'value', value };
}

/** Slowdowns against the best value of a list of readings (null where undefined). */
function slowdowns(readings: readonly Reading[], better: Direction): (number | null)[] {
  const best = bestOf(
    readings.map(valueOf).filter((v): v is number => v !== null),
    better,
  );
  return readings.map((r) => {
    const value = valueOf(r);
    return value === null || best === null ? null : slowdown(value, best, better);
  });
}

/** One column per canonical workload, labelled by its benchmark. */
export const workloadColumns = (index: RecordIndex): MatrixColumn[] =>
  index.pointsOn(CANONICAL_AXIS).map((p) => ({ key: p.key, label: p.experiment.benchmark }));

export function workloadMatrix(query: MatrixQuery): WorkloadMatrix {
  const { better } = getMetric(query.metric);
  const columns = workloadColumns(query.index);
  const targets = query.catalogue.targets.filter((t) => query.targetIds.has(t.id));
  const grid = targets.map((t) =>
    columns.map((c) => readAt(query.index, t.id, c.key, query.metric)),
  );
  const columnSlowdowns = columns.map((_, j) =>
    slowdowns(
      grid.map((row) => row[j] as Reading),
      better,
    ),
  );
  const geomeans = grid.map((readings) => geomeanOf(readings, columns));
  const geomeanSlowdowns = slowdowns(geomeans, better);
  const rows = targets.map((target, i): MatrixRow => ({
    target,
    cells: columns.map((column, j) => ({
      column,
      reading: grid[i]?.[j] as Reading,
      vsBest: columnSlowdowns[j]?.[i] ?? null,
    })),
    geomean: geomeans[i] as Reading,
    vsBest: geomeanSlowdowns[i] ?? null,
  }));
  const finite = columnSlowdowns
    .flat()
    .filter((s): s is number => s !== null && Number.isFinite(s));
  return {
    columns,
    rows: rows.sort((a, b) => byReading(better)(a.geomean, b.geomean)),
    maxSlowdown: Math.max(1, ...finite),
  };
}
