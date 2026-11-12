/** The catalogue of targets (`<language>/<backend>`) present in the loaded records. */
import type { Calculus, MeasurementRecord, Runtime, TargetMeta } from './record';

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

const DISPLAY_NAME = /^(?<language>.*?)\s*\((?<runtime>[^)]+)\)\s*$/;

export interface TargetInfo {
  readonly id: string;
  readonly language: string;
  readonly languageName: string;
  readonly backend: string;
  readonly runtimeName: string;
  readonly displayName: string;
  readonly runtime: Runtime;
  readonly calculus: Calculus;
  readonly timingIncludesSerialization: boolean;
  /** Position of the language in the catalogue: drives the series hue. */
  readonly languageIndex: number;
  /** Position of the backend within its language: drives marker and dash. */
  readonly backendIndex: number;
}

export interface LanguageInfo {
  readonly id: string;
  readonly name: string;
  readonly targetIds: readonly string[];
}

export interface Catalogue {
  readonly targets: readonly TargetInfo[];
  readonly languages: readonly LanguageInfo[];
  readonly byId: ReadonlyMap<string, TargetInfo>;
}

/** The runtime a target runs on, e.g. `Kotlin/JS Node 22` for `Collektive (Kotlin/JS Node 22)`. */
export function runtimeName(target: TargetMeta): string {
  return DISPLAY_NAME.exec(target.display_name)?.groups?.runtime ?? target.backend;
}

function languageName(target: TargetMeta): string {
  return DISPLAY_NAME.exec(target.display_name)?.groups?.language ?? target.language;
}

function languageRank(language: string): number {
  const index = LANGUAGE_ORDER.indexOf(language);
  return index === -1 ? LANGUAGE_ORDER.length : index;
}

const compareTargets = (a: TargetMeta, b: TargetMeta): number =>
  languageRank(a.language) - languageRank(b.language) ||
  a.language.localeCompare(b.language) ||
  a.backend.localeCompare(b.backend);

export function buildCatalogue(records: readonly MeasurementRecord[]): Catalogue {
  const unique = new Map(records.map((r) => [r.target.id, r.target]));
  const metas = [...unique.values()].sort(compareTargets);
  const languageIds = [...new Set(metas.map((t) => t.language))];
  const targets = metas.map((meta): TargetInfo => {
    const siblings = metas.filter((t) => t.language === meta.language);
    return {
      id: meta.id,
      language: meta.language,
      languageName: languageName(meta),
      backend: meta.backend,
      runtimeName: runtimeName(meta),
      displayName: meta.display_name,
      runtime: meta.runtime,
      calculus: meta.calculus,
      timingIncludesSerialization: meta.timing_includes_serialization,
      languageIndex: languageIds.indexOf(meta.language),
      backendIndex: siblings.indexOf(meta),
    };
  });
  const languages = languageIds.map((id): LanguageInfo => {
    const members = targets.filter((t) => t.language === id);
    return { id, name: members[0]?.languageName ?? id, targetIds: members.map((t) => t.id) };
  });
  return { targets, languages, byId: new Map(targets.map((t) => [t.id, t])) };
}
