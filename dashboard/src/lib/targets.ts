/**
 * The catalogue of what the loaded records measured: targets (`<language>/<backend>`), each in
 * the performance profiles of its language. One measured configuration is a **series**, identified
 * by the target id, plus `@<profile>` for a profile other than the language's default, so that the
 * default profile keeps the id of the measurements that predate profiles.
 */
import type {
  Calculus,
  MeasurementMode,
  MeasurementRecord,
  ProfileMeta,
  Runtime,
  TargetMeta,
} from './record';

/** Suite order of the languages; languages not listed follow alphabetically. */
export const LANGUAGE_ORDER: readonly string[] = [
  'phyelds',
  'collektive',
  'scafi2',
  'scafi3',
  'fcpp',
  'yaair',
  'protelis',
];

export const PROFILE_SEPARATOR = '@';
const NAME_SEPARATOR = ' · ';
const DISPLAY_NAME = /^(?<language>.*?)\s*\((?<runtime>[^)]+)\)\s*$/;

export interface ProfileInfo {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly isDefault: boolean;
  /** Measurement modes that apply to the profile; the others are left out on purpose. */
  readonly modes: readonly MeasurementMode[];
}

export interface TargetInfo {
  /** Series id: `<language>/<backend>`, plus `@<profile>` unless the profile is the default. */
  readonly id: string;
  /** The measured target `<language>/<backend>` (the record's `target.id`). */
  readonly platformId: string;
  readonly language: string;
  readonly languageName: string;
  readonly backend: string;
  readonly runtimeName: string;
  /** Runtime and profile, e.g. `JVM 21 · Low memory, fast hash`. */
  readonly shortName: string;
  /** Language, runtime and profile, e.g. `Collektive (JVM 21) · Simulation (default)`. */
  readonly displayName: string;
  /** Null for languages without profiles and for records that predate them. */
  readonly profile: ProfileInfo | null;
  readonly runtime: Runtime;
  readonly calculus: Calculus;
  readonly timingIncludesSerialization: boolean;
  /** Position of the language in the catalogue: drives the series hue. */
  readonly languageIndex: number;
  /** Position of the backend within its language: drives the marker. */
  readonly backendIndex: number;
  /**
   * Position of the profile within its language, default first; null when the language has
   * fewer than two profiles. Drives the dash and the marker fill.
   */
  readonly profileIndex: number | null;
}

export interface BackendInfo {
  /** The target id `<language>/<backend>`. */
  readonly id: string;
  readonly runtimeName: string;
  /** Series of the backend, default profile first. */
  readonly targetIds: readonly string[];
}

export interface LanguageInfo {
  readonly id: string;
  readonly name: string;
  /** Every series of the language, in catalogue order. */
  readonly targetIds: readonly string[];
  readonly backends: readonly BackendInfo[];
  /** Profiles measured for the language, default first; empty when it has none. */
  readonly profiles: readonly ProfileInfo[];
}

export interface Catalogue {
  readonly targets: readonly TargetInfo[];
  readonly languages: readonly LanguageInfo[];
  readonly byId: ReadonlyMap<string, TargetInfo>;
}

/** The series a record belongs to: its target id, suffixed by a non-default profile. */
export function seriesId(target: TargetMeta): string {
  const { profile } = target;
  return profile === null || profile.default
    ? target.id
    : `${target.id}${PROFILE_SEPARATOR}${profile.id}`;
}

/** The runtime a target runs on, e.g. `Kotlin/JS Node 22` for `Collektive (Kotlin/JS Node 22)`. */
export function runtimeName(target: TargetMeta): string {
  return DISPLAY_NAME.exec(target.display_name)?.groups?.runtime ?? target.backend;
}

function languageName(target: TargetMeta): string {
  return DISPLAY_NAME.exec(target.display_name)?.groups?.language ?? target.language;
}

/** A profile's name, marked when it is the default one. */
export const profileLabel = (profile: ProfileInfo): string =>
  profile.isDefault ? `${profile.name} (default)` : profile.name;

const withProfile = (name: string, profile: ProfileInfo | null): string =>
  profile ? `${name}${NAME_SEPARATOR}${profileLabel(profile)}` : name;

/** Whether a series is its target in the default profile (always, without profiles). */
export const isDefaultProfile = (target: TargetInfo): boolean =>
  target.profile === null || target.profile.isDefault;

/** Languages measured in more than one profile. */
export const profiledLanguages = (catalogue: Catalogue): LanguageInfo[] =>
  catalogue.languages.filter((language) => language.profiles.length > 1);

/** Number of distinct targets `<language>/<backend>`, whatever their profiles. */
export const targetCount = (catalogue: Catalogue): number =>
  catalogue.languages.reduce((count, language) => count + language.backends.length, 0);

function languageRank(language: string): number {
  const index = LANGUAGE_ORDER.indexOf(language);
  return index === -1 ? LANGUAGE_ORDER.length : index;
}

export const profileInfo = (profile: ProfileMeta): ProfileInfo => ({
  id: profile.id,
  name: profile.display_name,
  description: profile.description,
  isDefault: profile.default,
  modes: profile.modes,
});

/** Distinct profiles of each language, default first, then by id. */
function languageProfiles(metas: readonly TargetMeta[]): Map<string, ProfileInfo[]> {
  const profiles = new Map<string, Map<string, ProfileInfo>>();
  for (const { language, profile } of metas) {
    if (!profile) continue;
    const known = profiles.get(language) ?? new Map<string, ProfileInfo>();
    if (!known.has(profile.id)) known.set(profile.id, profileInfo(profile));
    profiles.set(language, known);
  }
  return new Map(
    [...profiles].map(([language, known]) => [
      language,
      [...known.values()].sort(
        (a, b) => Number(b.isDefault) - Number(a.isDefault) || a.id.localeCompare(b.id),
      ),
    ]),
  );
}

/** One description per series; one with a profile wins over a record that predates profiles. */
function seriesMetas(records: readonly MeasurementRecord[]): TargetMeta[] {
  const metas = new Map<string, TargetMeta>();
  for (const { target } of records) {
    const id = seriesId(target);
    if (!metas.get(id)?.profile) metas.set(id, target);
  }
  return [...metas.values()];
}

export function buildCatalogue(records: readonly MeasurementRecord[]): Catalogue {
  const metas = seriesMetas(records);
  const profiles = languageProfiles(metas);
  const profileRank = (meta: TargetMeta): number =>
    meta.profile
      ? (profiles.get(meta.language) ?? []).findIndex((p) => p.id === meta.profile?.id)
      : 0;
  metas.sort(
    (a, b) =>
      languageRank(a.language) - languageRank(b.language) ||
      a.language.localeCompare(b.language) ||
      a.backend.localeCompare(b.backend) ||
      profileRank(a) - profileRank(b),
  );
  const languageIds = [...new Set(metas.map((t) => t.language))];
  const backendsOf = (language: string): string[] => [
    ...new Set(metas.filter((t) => t.language === language).map((t) => t.backend)),
  ];
  const targets = metas.map((meta): TargetInfo => {
    const profile = meta.profile ? profileInfo(meta.profile) : null;
    const runtime = runtimeName(meta);
    const profiled = (profiles.get(meta.language)?.length ?? 0) > 1;
    return {
      id: seriesId(meta),
      platformId: meta.id,
      language: meta.language,
      languageName: languageName(meta),
      backend: meta.backend,
      runtimeName: runtime,
      shortName: withProfile(runtime, profile),
      displayName: withProfile(meta.display_name, profile),
      profile,
      runtime: meta.runtime,
      calculus: meta.calculus,
      timingIncludesSerialization: meta.timing_includes_serialization,
      languageIndex: languageIds.indexOf(meta.language),
      backendIndex: backendsOf(meta.language).indexOf(meta.backend),
      profileIndex: profiled ? profileRank(meta) : null,
    };
  });
  const languages = languageIds.map((id): LanguageInfo => {
    const members = targets.filter((t) => t.language === id);
    const backends = backendsOf(id).map((backend): BackendInfo => {
      const series = members.filter((t) => t.backend === backend);
      return {
        id: series[0]?.platformId ?? `${id}/${backend}`,
        runtimeName: series[0]?.runtimeName ?? backend,
        targetIds: series.map((t) => t.id),
      };
    });
    return {
      id,
      name: members[0]?.languageName ?? id,
      targetIds: members.map((t) => t.id),
      backends,
      profiles: profiles.get(id) ?? [],
    };
  });
  return { targets, languages, byId: new Map(targets.map((t) => [t.id, t])) };
}
