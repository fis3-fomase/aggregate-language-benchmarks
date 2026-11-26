/**
 * Global selection of series (targets in a profile): per-series and per-language toggles, quick
 * presets, and switching the selected targets between their default profile and every profile.
 * Presets pick targets in their default profile, the one languages are compared in.
 */
import { workloadMatrix } from './matrix';
import type { RecordIndex } from './points';
import { isDefaultProfile, type Catalogue, type LanguageInfo, type TargetInfo } from './targets';

export type Selection = ReadonlySet<string>;
export type LanguageState = 'all' | 'some' | 'none';
/** Which profiles of the selected targets to keep: the default one, or every one. */
export type ProfileScope = 'default' | 'all';

export interface Preset {
  readonly id: string;
  readonly label: string;
  readonly select: (catalogue: Catalogue, index: RecordIndex) => string[];
}

const ids = (targets: readonly TargetInfo[]): string[] => targets.map((t) => t.id);
const defaults = (catalogue: Catalogue): TargetInfo[] => catalogue.targets.filter(isDefaultProfile);
const where =
  (predicate: (target: TargetInfo) => boolean) =>
  (catalogue: Catalogue): string[] =>
    ids(defaults(catalogue).filter(predicate));

/** Per language, the backend with the best geometric-mean wall time (else its first backend). */
function fastestPerLanguage(catalogue: Catalogue, index: RecordIndex): string[] {
  const candidates = defaults(catalogue);
  const ranking = workloadMatrix({
    index,
    catalogue,
    metric: 'wall',
    targetIds: new Set(ids(candidates)),
  }).rows;
  return catalogue.languages.flatMap((language) => {
    const fastest =
      ranking.find((row) => row.target.language === language.id && row.geomean.kind === 'value')
        ?.target ?? candidates.find((t) => t.language === language.id);
    return fastest ? [fastest.id] : [];
  });
}

export const PRESETS: readonly Preset[] = [
  { id: 'all', label: 'All targets', select: where(() => true) },
  { id: 'none', label: 'None', select: () => [] },
  { id: 'fastest', label: 'Fastest backend per language', select: fastestPerLanguage },
  { id: 'native', label: 'Native (AOT) targets', select: where((t) => t.runtime === 'native-aot') },
  { id: 'jvm', label: 'JVM targets', select: where((t) => t.backend.startsWith('jvm')) },
  {
    id: 'interpreted',
    label: 'Interpreted targets',
    select: where((t) => t.runtime === 'interpreted'),
  },
  { id: 'js', label: 'JavaScript targets', select: where((t) => t.backend.startsWith('js')) },
  { id: 'wasm', label: 'WebAssembly targets', select: where((t) => t.runtime === 'wasm') },
];

export function presetSelection(id: string, catalogue: Catalogue, index: RecordIndex): Set<string> {
  const preset = PRESETS.find((p) => p.id === id);
  return new Set(preset ? preset.select(catalogue, index) : []);
}

/** Presets that select at least one loaded target (plus "None"). */
export function availablePresets(catalogue: Catalogue, index: RecordIndex): Preset[] {
  return PRESETS.filter((p) => p.id === 'none' || p.select(catalogue, index).length > 0);
}

/** The targets of the selection in their default profile only, or in every profile. */
export function selectProfiles(
  selection: Selection,
  catalogue: Catalogue,
  scope: ProfileScope,
): Set<string> {
  const chosen = catalogue.targets.filter((t) => selection.has(t.id));
  const platforms = new Set(chosen.map((t) => t.platformId));
  return new Set(
    ids(
      catalogue.targets.filter(
        (t) => platforms.has(t.platformId) && (scope === 'all' || isDefaultProfile(t)),
      ),
    ),
  );
}

export function toggleTarget(selection: Selection, id: string): Set<string> {
  const next = new Set(selection);
  if (!next.delete(id)) next.add(id);
  return next;
}

export function setLanguage(
  selection: Selection,
  language: LanguageInfo,
  on: boolean,
): Set<string> {
  const next = new Set(selection);
  for (const id of language.targetIds) {
    if (on) next.add(id);
    else next.delete(id);
  }
  return next;
}

export function languageState(selection: Selection, language: LanguageInfo): LanguageState {
  const selected = language.targetIds.filter((id) => selection.has(id)).length;
  if (selected === 0) return 'none';
  return selected === language.targetIds.length ? 'all' : 'some';
}

/** The selection a URL describes: `null` means every target in its default profile. */
export function resolveSelection(
  targets: readonly string[] | null,
  catalogue: Catalogue,
): Set<string> {
  return new Set(targets ?? ids(defaults(catalogue)));
}

/** The URL form of a selection, in catalogue order; `null` for the default selection. */
export function encodeSelection(selection: Selection, catalogue: Catalogue): string[] | null {
  const chosen = ids(catalogue.targets).filter((id) => selection.has(id));
  const fallback = ids(defaults(catalogue));
  const isFallback = chosen.length === fallback.length && fallback.every((id) => selection.has(id));
  return isFallback ? null : chosen;
}
