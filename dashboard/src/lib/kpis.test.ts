import { describe, expect, it } from 'vitest';
import { fixtureContext } from '../test/context';
import { overviewKpis } from './kpis';

const { catalogue, index, point, allTargets, records } = fixtureContext();

describe('overviewKpis', () => {
  const kpis = overviewKpis({
    records,
    index,
    catalogue,
    targetIds: allTargets,
    point: point('gradient'),
  });
  const byLabel = (label: string) => kpis.find((k) => k.label === label);

  it('names the fastest target overall and at the headline point', () => {
    expect(byLabel('Fastest overall (geomean wall time)')).toEqual({
      label: 'Fastest overall (geomean wall time)',
      value: expect.stringMatching(/ns$/),
      detail: 'FCPP (C++17 GCC -O3)',
    });
    expect(byLabel('Fastest on gradient')?.value).toBe('831 ns');
  });

  it('reports the leanest targets for memory and communication', () => {
    expect(byLabel('Lowest peak RSS on gradient')?.detail).toBeTruthy();
    expect(byLabel('Smallest packet on gradient')?.value).toMatch(/B$/);
  });

  it('counts readings that are not available', () => {
    expect(byLabel('Values not available')?.value).toMatch(/^\d+$/);
  });
});
