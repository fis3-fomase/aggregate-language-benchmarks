/** The loaded results: records from one or more runs, merged from several sources. */
import { pointKey } from './experiment';
import type { ParseIssue, ParseOutcome } from './load';
import type { MeasurementRecord } from './record';
import { seriesId } from './targets';

export interface Dataset {
  readonly records: readonly MeasurementRecord[];
  /** Run id → names of the sources (files, `embedded`) it was loaded from. */
  readonly sources: ReadonlyMap<string, readonly string[]>;
  readonly issues: readonly ParseIssue[];
}

export const EMPTY_DATASET: Dataset = { records: [], sources: new Map(), issues: [] };

export interface RunSummary {
  readonly runId: string;
  readonly suite: string;
  readonly startedAt: string;
  readonly endedAt: string;
  readonly records: number;
  readonly targets: number;
  readonly sources: readonly string[];
  readonly cpu: string;
  readonly commit: string;
}

export interface ActiveData {
  readonly records: readonly MeasurementRecord[];
  /** Measurements hidden because a newer run measured the same series and point. */
  readonly shadowed: number;
}

const measurementKey = (r: MeasurementRecord): string =>
  `${seriesId(r.target)}|${pointKey(r.experiment)}`;
const identityKey = (r: MeasurementRecord): string =>
  `${r.run_id}|${r.timestamp_utc}|${measurementKey(r)}`;
const byTimestamp = (a: MeasurementRecord, b: MeasurementRecord): number =>
  Date.parse(a.timestamp_utc) - Date.parse(b.timestamp_utc);

/** Adds parsed records (skipping ones already loaded) and remembers their source. */
export function addParsed(dataset: Dataset, outcome: ParseOutcome, source: string): Dataset {
  const known = new Set(dataset.records.map(identityKey));
  const fresh = outcome.records.filter((record) => {
    const key = identityKey(record);
    if (known.has(key)) return false;
    known.add(key);
    return true;
  });
  const sources = new Map(dataset.sources);
  for (const runId of new Set(outcome.records.map((r) => r.run_id))) {
    const names = sources.get(runId) ?? [];
    if (!names.includes(source)) sources.set(runId, [...names, source]);
  }
  return {
    records: [...dataset.records, ...fresh],
    sources,
    issues: [...dataset.issues, ...outcome.issues],
  };
}

export function removeRun(dataset: Dataset, runId: string): Dataset {
  const sources = new Map(dataset.sources);
  sources.delete(runId);
  return { ...dataset, records: dataset.records.filter((r) => r.run_id !== runId), sources };
}

export function summarizeRuns(dataset: Dataset): RunSummary[] {
  const runs = Map.groupBy(dataset.records, (r) => r.run_id);
  return [...runs.entries()]
    .map(([runId, records]): RunSummary => {
      const ordered = [...records].sort(byTimestamp);
      const first = ordered[0] as MeasurementRecord;
      const last = ordered.at(-1) as MeasurementRecord;
      return {
        runId,
        suite: first.suite,
        startedAt: first.timestamp_utc,
        endedAt: last.timestamp_utc,
        records: records.length,
        targets: new Set(records.map((r) => r.target.id)).size,
        sources: dataset.sources.get(runId) ?? [],
        cpu: first.environment.cpu,
        commit: first.environment.commit,
      };
    })
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
}

/**
 * Records of the active runs (`null` = all), keeping the newest per series and point: a run with
 * profiles supersedes an older one without them through the default profile.
 */
export function activeRecords(
  dataset: Dataset,
  activeRunIds: readonly string[] | null,
): ActiveData {
  const candidates = dataset.records.filter(
    (r) => activeRunIds === null || activeRunIds.includes(r.run_id),
  );
  const newest = new Map<string, MeasurementRecord>();
  for (const record of [...candidates].sort(byTimestamp))
    newest.set(measurementKey(record), record);
  const kept = new Set(newest.values());
  return {
    records: candidates.filter((r) => kept.has(r)),
    shadowed: candidates.length - kept.size,
  };
}

/** The active-run list after switching one run on or off; `null` when all runs are active. */
export function toggleRun(
  active: readonly string[] | null,
  runIds: readonly string[],
  runId: string,
  on: boolean,
): string[] | null {
  const current = new Set(active ?? runIds);
  const next = runIds.filter((id) => (id === runId ? on : current.has(id)));
  return next.length === runIds.length ? null : next;
}
