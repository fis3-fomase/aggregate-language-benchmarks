import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { profileRecords } from '../test/fixtures';
import {
  buildCatalogue,
  isDefaultProfile,
  profiledLanguages,
  runtimeName,
  seriesId,
  targetCount,
} from './targets';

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

describe('seriesId', () => {
  const profile = {
    id: 'low-memory-fast',
    display_name: 'Low memory, fast hash',
    description: '',
    default: false,
    modes: [],
  };
  const target = makeRecord({ target: { id: 'collektive/jvm' } }).target;

  it('is the target id without profiles or in the default profile', () => {
    expect(seriesId(target)).toBe('collektive/jvm');
    expect(seriesId({ ...target, profile: { ...profile, default: true } })).toBe('collektive/jvm');
  });

  it('suffixes any other profile', () => {
    expect(seriesId({ ...target, profile })).toBe('collektive/jvm@low-memory-fast');
  });
});

describe('buildCatalogue with performance profiles', () => {
  const catalogue = buildCatalogue(profileRecords());
  const target = (id: string) => catalogue.byId.get(id);

  it('lists every series, profiles of a backend together, default first', () => {
    expect(catalogue.targets.map((t) => t.id)).toEqual([
      'phyelds/cpython',
      'phyelds/cpython@debug',
      'collektive/js-node',
      'collektive/js-node@deployment-fast',
      'collektive/js-node@low-memory-fast',
      'collektive/jvm',
      'collektive/jvm@deployment-fast',
      'collektive/jvm@low-memory-fast',
      'fcpp/cpp-gcc',
    ]);
  });

  it('names the profile, marking the default one', () => {
    expect(target('collektive/jvm@low-memory-fast')).toMatchObject({
      platformId: 'collektive/jvm',
      runtimeName: 'JVM 21',
      shortName: 'JVM 21 · Low memory, fast hash',
      displayName: 'Collektive (JVM 21) · Low memory, fast hash',
      profile: {
        id: 'low-memory-fast',
        name: 'Low memory, fast hash',
        isDefault: false,
        modes: ['timing', 'memory', 'comm'],
      },
    });
    expect(target('collektive/jvm')?.shortName).toBe('JVM 21 · Simulation (default)');
    expect(target('fcpp/cpp-gcc')).toMatchObject({
      shortName: 'C++17 GCC -O3',
      displayName: 'FCPP (C++17 GCC -O3)',
      profile: null,
    });
  });

  it('indexes backends and profiles within their language', () => {
    expect(target('collektive/jvm@low-memory-fast')).toMatchObject({
      languageIndex: 1,
      backendIndex: 1,
      profileIndex: 2,
    });
    expect(target('collektive/js-node')).toMatchObject({ backendIndex: 0, profileIndex: 0 });
    expect(target('fcpp/cpp-gcc')?.profileIndex).toBeNull();
  });

  it('groups the series of each backend and lists the profiles of each language', () => {
    const collektive = catalogue.languages.find((l) => l.id === 'collektive');
    expect(collektive?.backends).toEqual([
      {
        id: 'collektive/js-node',
        runtimeName: 'Kotlin/JS Node 22',
        targetIds: [
          'collektive/js-node',
          'collektive/js-node@deployment-fast',
          'collektive/js-node@low-memory-fast',
        ],
      },
      {
        id: 'collektive/jvm',
        runtimeName: 'JVM 21',
        targetIds: [
          'collektive/jvm',
          'collektive/jvm@deployment-fast',
          'collektive/jvm@low-memory-fast',
        ],
      },
    ]);
    expect(collektive?.profiles.map((p) => [p.id, p.isDefault])).toEqual([
      ['simulation', true],
      ['deployment-fast', false],
      ['low-memory-fast', false],
    ]);
    expect(profiledLanguages(catalogue).map((l) => l.id)).toEqual(['phyelds', 'collektive']);
  });

  it('counts targets once whatever their profiles', () => {
    expect(targetCount(catalogue)).toBe(4);
  });

  it('tells the default profile apart', () => {
    const isDefault = (id: string) =>
      catalogue.targets.some((t) => t.id === id && isDefaultProfile(t));
    expect(isDefault('collektive/jvm')).toBe(true);
    expect(isDefault('collektive/jvm@deployment-fast')).toBe(false);
    expect(isDefault('fcpp/cpp-gcc')).toBe(true);
  });

  it('describes a series measured before profiles by its profiled measurements', () => {
    const older = makeRecord({
      target: { id: 'collektive/jvm', display_name: 'Collektive (JVM 17)' },
    });
    const mixed = buildCatalogue([...profileRecords(), older]);
    expect(mixed.byId.get('collektive/jvm')?.profile?.id).toBe('simulation');
    expect(
      buildCatalogue([older, ...profileRecords()]).byId.get('collektive/jvm')?.runtimeName,
    ).toBe('JVM 21');
  });
});
