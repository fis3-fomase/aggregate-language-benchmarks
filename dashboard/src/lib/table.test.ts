import { describe, expect, it } from 'vitest';
import { fixtureRecords, profileRecords } from '../test/fixtures';
import { searchRecords, sortBy } from './table';

describe('searchRecords', () => {
  const records = fixtureRecords();

  it('matches every whitespace-separated term, case-insensitively', () => {
    const found = searchRecords(records, 'FCPP  gradient');
    expect(found.map((r) => `${r.target.id} ${r.experiment.benchmark}`)).toEqual([
      'fcpp/cpp-gcc gradient',
    ]);
  });

  it('searches display names, params and axes', () => {
    expect(searchRecords(records, 'kotlin/js depth=16')).toHaveLength(1);
    expect(searchRecords(records, 'call_depth')).toHaveLength(16);
  });

  it('searches profile ids and names', () => {
    const profiled = profileRecords();
    expect(searchRecords(profiled, 'jvm low-memory-fast gradient')).toHaveLength(1);
    expect(searchRecords(profiled, 'readable paths')).toHaveLength(5);
  });

  it('returns everything for an empty query', () => {
    expect(searchRecords(records, '  ')).toHaveLength(records.length);
  });
});

describe('sortBy', () => {
  const items = [{ v: 2 }, { v: null }, { v: 10 }, { v: 1 }];

  it('sorts numbers in either direction, missing values always last', () => {
    expect(sortBy(items, (i) => i.v, 'asc').map((i) => i.v)).toEqual([1, 2, 10, null]);
    expect(sortBy(items, (i) => i.v, 'desc').map((i) => i.v)).toEqual([10, 2, 1, null]);
  });

  it('sorts text naturally', () => {
    const names = [{ v: 'k=16' }, { v: 'k=2' }, { v: 'K=8' }];
    expect(sortBy(names, (i) => i.v, 'asc').map((i) => i.v)).toEqual(['k=2', 'K=8', 'k=16']);
  });
});
