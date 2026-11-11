import { describe, expect, it } from 'vitest';
import { fixtureContext } from '../test/context';
import { workloadMatrix } from './matrix';

const { catalogue, index, allTargets } = fixtureContext();
const matrix = (metric: Parameters<typeof workloadMatrix>[0]['metric']) =>
  workloadMatrix({ index, catalogue, metric, targetIds: allTargets });

describe('workloadMatrix', () => {
  it('has one column per canonical workload', () => {
    expect(matrix('wall').columns.map((c) => c.label)).toEqual([
      'noop',
      'state_counter',
      'nbr_min',
      'gradient',
      'channel',
    ]);
  });

  it('ranks targets by the geometric mean over the workloads', () => {
    const { rows } = matrix('wall');
    expect(rows.map((r) => r.target.id)).toEqual([
      'fcpp/cpp-gcc',
      'collektive/js-node',
      'scafi3/native',
      'phyelds/cpython',
      'phyelds/micropython',
    ]);
    const fcpp = rows[0];
    const values = fcpp?.cells.map((c) => (c.reading.kind === 'value' ? c.reading.value : 0)) ?? [];
    const expected = Math.exp(values.reduce((s, v) => s + Math.log(v), 0) / values.length);
    expect(fcpp?.geomean).toEqual({ kind: 'value', value: expect.closeTo(expected, 6) });
    expect(fcpp?.vsBest).toBe(1);
  });

  it('gives each cell its slowdown against the best of its column', () => {
    const gradient = matrix('wall').rows[3]?.cells[3];
    expect(gradient?.vsBest).toBeCloseTo(37105.519 / 831.061);
  });

  it('explains a missing geometric mean', () => {
    const micropython = matrix('wall').rows.at(-1);
    expect(micropython?.geomean).toEqual({ kind: 'missing', reason: 'no value for noop' });
    expect(micropython?.cells.at(-1)?.reading).toMatchObject({
      kind: 'missing',
      reason: expect.stringContaining('timing failed'),
    });
  });

  it('reports the largest slowdown for the colour scale', () => {
    const { rows, maxSlowdown } = matrix('wall');
    const all = rows.flatMap((r) => r.cells.map((c) => c.vsBest ?? 1));
    expect(maxSlowdown).toBe(Math.max(...all));
  });
});
