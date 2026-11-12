import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { buildCatalogue, runtimeName } from './targets';

const target = (
  id: string,
  display_name: string,
  runtime: 'native-aot' | 'managed-jit' | 'wasm' | 'interpreted' = 'managed-jit',
) => makeRecord({ target: { id, display_name, runtime } });

describe('buildCatalogue', () => {
  const records = [
    target('protelis/jvm', 'Protelis (JVM 21)'),
    target('yaair/rust-native', 'YAAIR (Rust Native -O3)', 'native-aot'),
    target('scafi2/jvm-scala3', 'ScaFi 2 (JVM 21 / Scala 3.7)'),
    target('phyelds/cpython', 'Phyelds (CPython 3.14)', 'interpreted'),
    target('scafi2/js-scala2', 'ScaFi 2 (Scala.js / Scala 2.13)'),
    target('scafi2/js-scala2', 'ScaFi 2 (Scala.js / Scala 2.13)'),
    target('zeta/vm', 'Zeta (VM)'),
    target('alpha/vm', 'Alpha (VM)'),
  ];
  const catalogue = buildCatalogue(records);

  it('lists each target once, languages in suite order then unknown ones alphabetically', () => {
    expect(catalogue.targets.map((t) => t.id)).toEqual([
      'phyelds/cpython',
      'scafi2/js-scala2',
      'scafi2/jvm-scala3',
      'yaair/rust-native',
      'protelis/jvm',
      'alpha/vm',
      'zeta/vm',
    ]);
  });

  it('groups targets by language with readable names', () => {
    expect(catalogue.languages.map((l) => [l.id, l.name, l.targetIds.length])).toEqual([
      ['phyelds', 'Phyelds', 1],
      ['scafi2', 'ScaFi 2', 2],
      ['yaair', 'YAAIR', 1],
      ['protelis', 'Protelis', 1],
      ['alpha', 'Alpha', 1],
      ['zeta', 'Zeta', 1],
    ]);
  });

  it('describes each target by language, runtime name and backend index', () => {
    expect(catalogue.byId.get('scafi2/jvm-scala3')).toMatchObject({
      languageName: 'ScaFi 2',
      runtimeName: 'JVM 21 / Scala 3.7',
      runtime: 'managed-jit',
      languageIndex: 1,
      backendIndex: 1,
    });
  });
});

describe('runtimeName', () => {
  it('uses the runtime part of the display name, else the backend', () => {
    expect(
      runtimeName(makeRecord({ target: { display_name: 'ScaFi 3 (Scala Native)' } }).target),
    ).toBe('Scala Native');
    expect(
      runtimeName(makeRecord({ target: { display_name: 'Thing', backend: 'jvm' } }).target),
    ).toBe('jvm');
  });
});
