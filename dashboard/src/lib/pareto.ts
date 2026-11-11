/** Speed vs. consumption: where each target sits, and which ones no other target beats on both. */
import { readAt } from './compare';
import { getMetric, type MetricId } from './metrics';
import type { RecordIndex } from './points';
import { paretoFrontier } from './stats';
import type { Catalogue, TargetInfo } from './targets';

export interface ParetoPoint {
  readonly target: TargetInfo;
  readonly x: number;
  readonly y: number;
  readonly onFrontier: boolean;
}

export interface ParetoChart {
  readonly points: readonly ParetoPoint[];
  readonly missing: readonly { readonly target: TargetInfo; readonly reason: string }[];
}

export interface ParetoQuery {
  readonly index: RecordIndex;
  readonly catalogue: Catalogue;
  readonly pointKey: string;
  readonly x: MetricId;
  readonly y: MetricId;
  readonly targetIds: ReadonlySet<string>;
}

export function paretoPoints(query: ParetoQuery): ParetoChart {
  const placed: Omit<ParetoPoint, 'onFrontier'>[] = [];
  const missing: ParetoChart['missing'][number][] = [];
  for (const target of query.catalogue.targets.filter((t) => query.targetIds.has(t.id))) {
    const [x, y] = [query.x, query.y].map((metric) => ({
      metric,
      reading: readAt(query.index, target.id, query.pointKey, metric),
    }));
    const gap = [x, y].find((axis) => axis?.reading.kind === 'missing');
    if (gap?.reading.kind === 'missing') {
      missing.push({ target, reason: `${getMetric(gap.metric).label}: ${gap.reading.reason}` });
    } else if (x?.reading.kind === 'value' && y?.reading.kind === 'value') {
      placed.push({ target, x: x.reading.value, y: y.reading.value });
    }
  }
  const frontier = new Set(
    paretoFrontier(
      placed,
      (p) => p.x,
      (p) => p.y,
    ),
  );
  return { points: placed.map((p) => ({ ...p, onFrontier: frontier.has(p) })), missing };
}
