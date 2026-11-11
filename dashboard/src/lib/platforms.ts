/** The Platforms view: for each language, its backends side by side at one experiment point. */
import { readAt } from './compare';
import { METRIC_IDS, byReading, valueOf, type MetricId, type Reading } from './metrics';
import type { RecordIndex } from './points';
import type { Catalogue, LanguageInfo, TargetInfo } from './targets';

export interface PlatformRow {
  readonly target: TargetInfo;
  readonly readings: Readonly<Record<MetricId, Reading>>;
  /** How many times slower the cold first round is than a warm round. */
  readonly coldWarmRatio: number | null;
}

export interface PlatformGroup {
  readonly language: LanguageInfo;
  /** Backends, fastest warm time first. */
  readonly rows: readonly PlatformRow[];
}

export interface PlatformQuery {
  readonly index: RecordIndex;
  readonly catalogue: Catalogue;
  readonly pointKey: string;
  readonly targetIds: ReadonlySet<string>;
}

function platformRow(query: PlatformQuery, target: TargetInfo): PlatformRow {
  const readings = Object.fromEntries(
    METRIC_IDS.map((id) => [id, readAt(query.index, target.id, query.pointKey, id)]),
  ) as Record<MetricId, Reading>;
  const [warm, cold] = [valueOf(readings.wall), valueOf(readings.cold)];
  const coldWarmRatio = warm !== null && cold !== null && warm > 0 ? cold / warm : null;
  return { target, readings, coldWarmRatio };
}

export function platformGroups(query: PlatformQuery): PlatformGroup[] {
  return query.catalogue.languages
    .map((language) => ({
      language,
      rows: language.targetIds
        .filter((id) => query.targetIds.has(id))
        .map((id) => query.catalogue.byId.get(id))
        .filter((target): target is TargetInfo => target !== undefined)
        .map((target) => platformRow(query, target))
        .sort((a, b) => byReading('lower')(a.readings.wall, b.readings.wall)),
    }))
    .filter((group) => group.rows.length > 0);
}
