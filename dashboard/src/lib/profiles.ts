/**
 * The Profiles view: the performance profiles of one language, each compared with the default
 * profile of the same backend, whatever the global selection.
 */
import { compareTargets, readAt, type Comparison } from './compare';
import { ratioSpan } from './heat';
import type { MatrixColumn } from './matrix';
import { getMetric, valueOf, type MetricId, type Reading } from './metrics';
import type { RecordIndex } from './points';
import { geomean, slowdown } from './stats';
import {
  isDefaultProfile,
  type BackendInfo,
  type Catalogue,
  type LanguageInfo,
  type TargetInfo,
} from './targets';

/** The sweep where profiles differ most: they change how alignment paths are represented. */
export const PREFERRED_PROFILE_AXIS = 'call_depth';

export interface ProfileQuery {
  readonly index: RecordIndex;
  readonly catalogue: Catalogue;
  readonly language: LanguageInfo;
  readonly metric: MetricId;
}

export interface BackendRanking {
  readonly backend: BackendInfo;
  /** The default profile of the backend: the reference of every ratio (null if unmeasured). */
  readonly reference: TargetInfo | null;
  /** The backend's profiles, best first; `vsBaseline` is the ratio to the reference. */
  readonly comparison: Comparison;
}

export interface ProfileCell {
  readonly column: MatrixColumn;
  readonly reading: Reading;
  /** Ratio to the default profile of the same backend (> 1 = worse); null without both values. */
  readonly vsDefault: number | null;
}

export interface ProfileRow {
  readonly target: TargetInfo;
  readonly cells: readonly ProfileCell[];
  /** Geometric mean of the ratios over every column; null when one is missing. */
  readonly geomean: number | null;
}

export interface ProfileMatrix {
  readonly columns: readonly MatrixColumn[];
  /** Profiled backends in catalogue order, each with its default profile first. */
  readonly rows: readonly ProfileRow[];
  /** Symmetric bound of the ratio colour scale. */
  readonly span: number;
}

/**
 * Backends of a language measured in several profiles: the others (e.g. only measured before
 * profiles existed) have nothing to compare.
 */
export const profiledBackends = (language: LanguageInfo): BackendInfo[] =>
  language.backends.filter((backend) => backend.targetIds.length > 1);

const seriesOf = (catalogue: Catalogue, backend: BackendInfo): TargetInfo[] =>
  backend.targetIds.flatMap((id) => catalogue.byId.get(id) ?? []);

const referenceOf = (series: readonly TargetInfo[]): TargetInfo | null =>
  series.find(isDefaultProfile) ?? null;

/** Per profiled backend, its profiles ranked at one point against the default one. */
export function rankProfiles(
  query: ProfileQuery & { readonly pointKey: string },
): BackendRanking[] {
  return profiledBackends(query.language).map((backend) => {
    const reference = referenceOf(seriesOf(query.catalogue, backend));
    return {
      backend,
      reference,
      comparison: compareTargets({
        index: query.index,
        catalogue: query.catalogue,
        pointKey: query.pointKey,
        metric: query.metric,
        targetIds: new Set(backend.targetIds),
        baselineId: reference?.id ?? null,
      }),
    };
  });
}

export function profileMatrix(
  query: ProfileQuery & { readonly columns: readonly MatrixColumn[] },
): ProfileMatrix {
  const { better } = getMetric(query.metric);
  const read = (target: TargetInfo, column: MatrixColumn): Reading =>
    readAt(query.index, target.id, column.key, query.metric);
  const rows = profiledBackends(query.language).flatMap((backend) => {
    const series = seriesOf(query.catalogue, backend);
    const reference = referenceOf(series);
    const baselines = query.columns.map((column) =>
      reference ? valueOf(read(reference, column)) : null,
    );
    return series.map((target): ProfileRow => {
      const cells = query.columns.map((column, j): ProfileCell => {
        const reading = read(target, column);
        const [value, baseline] = [valueOf(reading), baselines[j] ?? null];
        const vsDefault =
          value === null || baseline === null ? null : slowdown(value, baseline, better);
        return { column, reading, vsDefault };
      });
      const ratios = cells.flatMap((c) => (c.vsDefault === null ? [] : [c.vsDefault]));
      const complete = ratios.length > 0 && ratios.length === cells.length;
      return { target, cells, geomean: complete ? geomean(ratios) : null };
    });
  });
  const ratios = rows.flatMap((r) => [...r.cells.map((c) => c.vsDefault), r.geomean]);
  return { columns: query.columns, rows, span: ratioSpan(ratios) };
}
