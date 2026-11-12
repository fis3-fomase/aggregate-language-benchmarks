import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { fixtureContext } from '../test/context';
import { indexRecords } from './points';
import {
  availablePresets,
  encodeSelection,
  languageState,
  presetSelection,
  resolveSelection,
  setLanguage,
  toggleTarget,
} from './selection';
import { buildCatalogue, type LanguageInfo } from './targets';

const { catalogue, index } = fixtureContext();
const phyelds = catalogue.languages[0] as LanguageInfo;

describe('toggleTarget', () => {
  it('adds and removes one target without mutating the selection', () => {
    const selection = new Set(['a/x']);
    expect([...toggleTarget(selection, 'b/y')]).toEqual(['a/x', 'b/y']);
    expect([...toggleTarget(selection, 'a/x')]).toEqual([]);
    expect([...selection]).toEqual(['a/x']);
  });
});

describe('language toggles', () => {
  it('select or clear every backend of a language', () => {
    const all = setLanguage(new Set(['fcpp/cpp-gcc']), phyelds, true);
    expect([...all].sort()).toEqual(['fcpp/cpp-gcc', 'phyelds/cpython', 'phyelds/micropython']);
    expect([...setLanguage(all, phyelds, false)]).toEqual(['fcpp/cpp-gcc']);
  });

  it('report whether a language is fully, partly or not selected', () => {
    expect(languageState(new Set(['phyelds/cpython', 'phyelds/micropython']), phyelds)).toBe('all');
    expect(languageState(new Set(['phyelds/cpython']), phyelds)).toBe('some');
    expect(languageState(new Set(), phyelds)).toBe('none');
  });
});

describe('presets', () => {
  const pick = (id: string) => [...presetSelection(id, catalogue, index)].sort();

  it('select by runtime and backend family', () => {
    expect(pick('native')).toEqual(['fcpp/cpp-gcc', 'scafi3/native']);
    expect(pick('js')).toEqual(['collektive/js-node']);
    expect(pick('interpreted')).toEqual(['phyelds/cpython', 'phyelds/micropython']);
    expect(pick('all')).toHaveLength(catalogue.targets.length);
    expect(pick('none')).toEqual([]);
  });

  it('pick the fastest backend of each language on the canonical workloads', () => {
    expect(pick('fastest')).toEqual([
      'collektive/js-node',
      'fcpp/cpp-gcc',
      'phyelds/cpython',
      'scafi3/native',
    ]);
  });

  it('fall back to the first backend when a language has no complete timing', () => {
    const records = [
      makeRecord({ target: { id: 'solo/vm', display_name: 'Solo (VM)' } }),
      makeRecord({ target: { id: 'solo/aot', display_name: 'Solo (AOT)' } }),
    ];
    records.forEach((r) => (r.timing = null));
    expect([...presetSelection('fastest', buildCatalogue(records), indexRecords(records))]).toEqual(
      ['solo/aot'],
    );
  });

  it('offer only presets that select something in the loaded data', () => {
    expect(availablePresets(catalogue, index).map((p) => p.id)).toEqual([
      'all',
      'none',
      'fastest',
      'native',
      'interpreted',
      'js',
    ]);
  });
});

describe('selection codec', () => {
  it('reads null as every target and writes every target as null', () => {
    const all = resolveSelection(null, catalogue);
    expect(all.size).toBe(catalogue.targets.length);
    expect(encodeSelection(all, catalogue)).toBeNull();
  });

  it('keeps a partial selection in catalogue order', () => {
    const some = resolveSelection(['scafi3/native', 'fcpp/cpp-gcc'], catalogue);
    expect(encodeSelection(some, catalogue)).toEqual(['scafi3/native', 'fcpp/cpp-gcc']);
    expect(encodeSelection(new Set(['fcpp/cpp-gcc', 'phyelds/cpython']), catalogue)).toEqual([
      'phyelds/cpython',
      'fcpp/cpp-gcc',
    ]);
  });
});
