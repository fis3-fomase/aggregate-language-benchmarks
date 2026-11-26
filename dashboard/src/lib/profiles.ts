/**
 * The Profiles view: the performance profiles of one language, each compared with a reference
 * profile (the default one unless chosen) of the same backend, whatever the global selection.
 */
import { compareTargets, readAt, type Comparison } from './compare';
import { ratioSpan } from './heat';
import type { MatrixColumn } from './matrix';
import { getMetric, modeOf, valueOf, type MetricId, type Reading } from './metrics';
import type { RecordIndex } from './points';
import { geomean, slowdown } from './stats';
import {
  isDefaultProfile,
  type BackendInfo,
  type Catalogue,
  type LanguageInfo,
  type ProfileInfo,
  type TargetInfo,
} from './targets';

/** The sweep where profiles differ most: they change how alignment paths are represented. */
export const PREFERRED_PROFILE_AXIS = 'call_depth';

export interface ProfileQuery {
  readonly index: RecordIndex;
  readonly catalogue: Catalogue;
  readonly language: LanguageInfo;
  readonly metric: MetricId;
  /** The profile every ratio refers to; null or absent = the default profile. */
  readonly reference?: ProfileInfo | null;
}

/** The profile ratios refer to, see `referenceProfile`. */
export interface ReferenceChoice {
  readonly profile: ProfileInfo;
  /** The profile asked for, when it does not measure the metric and `profile` stands in. */
  readonly replaced: ProfileInfo | null;
}

export interface BackendRanking {
  readonly backend: BackendInfo;
  /** The backend in the reference profile (null if unmeasured). */
  readonly reference: TargetInfo | null;
  /** The backend's profiles, best first; `vsBaseline` is the ratio to the reference. */
  readonly comparison: Comparison;
}

export interface ProfileCell {
  readonly column: MatrixColumn;
  readonly reading: Reading;
  /** Ratio to the reference profile of the same backend (> 1 = worse); null without both values. */
  readonly vsReference: number | null;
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

/** The series of `profile` (the default one when null), records predating profiles included. */
const referenceOf = (
  series: readonly TargetInfo[],
  profile: ProfileInfo | null | undefined,
): TargetInfo | null =>
  series.find((target) =>
    !profile || profile.isDefault ? isDefaultProfile(target) : target.profile?.id === profile.id,
  ) ?? null;

/**
 * The profile ratios refer to: the `requested` one (the default when null or unknown) or, when
 * it does not measure the metric at all (e.g. no wire format to size), the first profile that
 * does, so that a ratio can still be read.
 */
export function referenceProfile(
  language: LanguageInfo,
  metric: MetricId,
  requested: string | null,
): ReferenceChoice | null {
  const { profiles } = language;
  const chosen =
    profiles.find((p) => p.id === requested) ?? profiles.find((p) => p.isDefault) ?? profiles[0];
  if (!chosen) return null;
  const mode = modeOf(getMetric(metric));
  if (chosen.modes.includes(mode)) return { profile: chosen, replaced: null };
  const standIn = profiles.find((p) => p.modes.includes(mode));
  return standIn ? { profile: standIn, replaced: chosen } : { profile: chosen, replaced: null };
}

/** Per profiled backend, its profiles ranked at one point against the reference one. */
export function rankProfiles(
  query: ProfileQuery & { readonly pointKey: string },
): BackendRanking[] {
  return profiledBackends(query.language).map((backend) => {
    const reference = referenceOf(seriesOf(query.catalogue, backend), query.reference);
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
    const reference = referenceOf(series, query.reference);
    const baselines = query.columns.map((column) =>
      reference ? valueOf(read(reference, column)) : null,
    );
    return series.map((target): ProfileRow => {
      const cells = query.columns.map((column, j): ProfileCell => {
        const reading = read(target, column);
        const [value, baseline] = [valueOf(reading), baselines[j] ?? null];
        const vsReference =
          value === null || baseline === null ? null : slowdown(value, baseline, better);
        return { column, reading, vsReference };
      });
      const ratios = cells.flatMap((c) => (c.vsReference === null ? [] : [c.vsReference]));
      const complete = ratios.length > 0 && ratios.length === cells.length;
      return { target, cells, geomean: complete ? geomean(ratios) : null };
    });
  });
  const ratios = rows.flatMap((r) => [...r.cells.map((c) => c.vsReference), r.geomean]);
  return { columns: query.columns, rows, span: ratioSpan(ratios) };
}
