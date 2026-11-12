/** Global target selection: per-target and per-language toggles, and quick presets. */
import { workloadMatrix } from './matrix';
import type { RecordIndex } from './points';
import type { Catalogue, LanguageInfo, TargetInfo } from './targets';

export type Selection = ReadonlySet<string>;
export type LanguageState = 'all' | 'some' | 'none';

export interface Preset {
  readonly id: string;
  readonly label: string;
  readonly select: (catalogue: Catalogue, index: RecordIndex) => string[];
}

const ids = (targets: readonly TargetInfo[]): string[] => targets.map((t) => t.id);
const where =
  (predicate: (target: TargetInfo) => boolean) =>
  (catalogue: Catalogue): string[] =>
    ids(catalogue.targets.filter(predicate));

/** Per language, the backend with the best geometric-mean wall time (else its first backend). */
function fastestPerLanguage(catalogue: Catalogue, index: RecordIndex): string[] {
  const allIds = new Set(ids(catalogue.targets));
  const ranking = workloadMatrix({ index, catalogue, metric: 'wall', targetIds: allIds }).rows;
  return catalogue.languages.map((language) => {
    const fastest = ranking.find(
      (row) => row.target.language === language.id && row.geomean.kind === 'value',
    );
    return fastest?.target.id ?? (language.targetIds[0] as string);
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

/** The selection a URL describes: `null` means every target. */
export function resolveSelection(
  targets: readonly string[] | null,
  catalogue: Catalogue,
): Set<string> {
  return new Set(targets ?? ids(catalogue.targets));
}

/** The URL form of a selection, in catalogue order; `null` when every target is selected. */
export function encodeSelection(selection: Selection, catalogue: Catalogue): string[] | null {
  const all = ids(catalogue.targets);
  return all.every((id) => selection.has(id)) ? null : all.filter((id) => selection.has(id));
}
