/** Headline numbers for the Overview view. */
import { compareTargets } from './compare';
import { workloadMatrix } from './matrix';
import { METRIC_IDS, formatReading, getMetric, readMetric, type MetricId } from './metrics';
import type { PointInfo, RecordIndex } from './points';
import type { MeasurementRecord } from './record';
import { seriesId, type Catalogue } from './targets';

export interface Kpi {
  readonly label: string;
  readonly value: string;
  readonly detail: string;
}

export interface KpiQuery {
  readonly records: readonly MeasurementRecord[];
  readonly index: RecordIndex;
  readonly catalogue: Catalogue;
  readonly targetIds: ReadonlySet<string>;
  readonly point: PointInfo | null;
}

const UNAVAILABLE = '—';

function bestAt(query: KpiQuery, metric: MetricId, label: string): Kpi | null {
  if (!query.point) return null;
  const { best } = compareTargets({
    ...query,
    pointKey: query.point.key,
    metric,
    baselineId: null,
  });
  return {
    label: `${label} on ${query.point.experiment.benchmark}`,
    value: best ? formatReading(best.reading, getMetric(metric)) : UNAVAILABLE,
    detail: best?.target.displayName ?? 'no measurement',
  };
}

export function overviewKpis(query: KpiQuery): Kpi[] {
  const [leader] = workloadMatrix({ ...query, metric: 'wall' }).rows;
  const selected = query.records.filter((r) => query.targetIds.has(seriesId(r.target)));
  const unavailable = selected
    .flatMap((r) => METRIC_IDS.map((id) => readMetric(r, id)))
    .filter((r) => r.kind === 'missing');
  const fastest: Kpi = {
    label: 'Fastest overall (geomean wall time)',
    value:
      leader?.geomean.kind === 'value'
        ? formatReading(leader.geomean, getMetric('wall'))
        : UNAVAILABLE,
    detail:
      leader?.geomean.kind === 'value' ? leader.target.displayName : 'no complete workload set',
  };
  const kpis = [
    fastest,
    bestAt(query, 'wall', 'Fastest'),
    bestAt(query, 'rss', 'Lowest peak RSS'),
    bestAt(query, 'packet', 'Smallest packet'),
    {
      label: 'Values not available',
      value: String(unavailable.length),
      detail: `of ${selected.length * METRIC_IDS.length} readings (not measurable or failed)`,
    },
  ];
  return kpis.filter((kpi): kpi is Kpi => kpi !== null);
}
