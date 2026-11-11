import { describe, expect, it } from 'vitest';
import { fixtureContext } from '../test/context';
import { NO_MEASUREMENT, compareTargets } from './compare';

const { catalogue, index, point, allTargets } = fixtureContext();
const compare = (
  benchmark: string,
  metric: Parameters<typeof compareTargets>[0]['metric'],
  baselineId: string | null = null,
  targetIds = allTargets,
) =>
  compareTargets({
    index,
    catalogue,
    pointKey: point(benchmark).key,
    metric,
    targetIds,
    baselineId,
  });

describe('compareTargets', () => {
  it('ranks measured targets best first', () => {
    const { rows, best } = compare('gradient', 'wall');
    expect(rows.slice(0, 4).map((r) => r.target.id)).toEqual([
      'fcpp/cpp-gcc',
      'collektive/js-node',
      'scafi3/native',
      'phyelds/cpython',
    ]);
    expect(best?.target.id).toBe('fcpp/cpp-gcc');
    expect(rows[0]?.vsBest).toBe(1);
    expect(rows[3]?.vsBest).toBeCloseTo(37105.519 / 831.061);
  });

  it('ranks by the highest value when higher is better', () => {
    expect(compare('gradient', 'throughput').rows[0]?.target.id).toBe('fcpp/cpp-gcc');
    expect(compare('gradient', 'throughput').rows[1]?.target.id).toBe('collektive/js-node');
  });

  it('keeps selected targets without a value, last, with the reason', () => {
    const { rows } = compare('gradient', 'alloc');
    expect(
      rows.map((r) => [r.target.id, r.reading.kind === 'missing' ? r.reading.reason : 'value']),
    ).toEqual([
      ['phyelds/cpython', 'value'],
      ['fcpp/cpp-gcc', 'value'],
      ['phyelds/micropython', NO_MEASUREMENT],
      ['collektive/js-node', 'not measurable on Kotlin/JS Node 22'],
      ['scafi3/native', 'not measurable on Scala Native'],
    ]);
  });

  it('reports failed measurements', () => {
    const row = compare('channel', 'wall').rows.find((r) => r.target.id === 'phyelds/micropython');
    expect(row?.reading).toEqual({
      kind: 'missing',
      reason: 'timing failed: runner exited with status 137 (out of memory)',
    });
    expect(row?.vsBest).toBeNull();
  });

  it('computes the slowdown against the chosen baseline', () => {
    const { rows, baseline } = compare('gradient', 'wall', 'collektive/js-node');
    expect(baseline?.target.id).toBe('collektive/js-node');
    expect(rows.find((r) => r.target.id === 'phyelds/cpython')?.vsBaseline).toBeCloseTo(
      37105.519 / 9477.004,
    );
    expect(rows[0]?.vsBaseline).toBeCloseTo(831.061 / 9477.004);
  });

  it('uses the best target as baseline by default and none when the baseline has no value', () => {
    expect(compare('gradient', 'wall').baseline?.target.id).toBe('fcpp/cpp-gcc');
    const { baseline, rows } = compare('gradient', 'alloc', 'scafi3/native');
    expect(baseline).toBeNull();
    expect(rows.every((r) => r.vsBaseline === null)).toBe(true);
  });

  it('only includes the selected targets', () => {
    const { rows } = compare(
      'gradient',
      'wall',
      null,
      new Set(['phyelds/cpython', 'scafi3/native']),
    );
    expect(rows.map((r) => r.target.id)).toEqual(['scafi3/native', 'phyelds/cpython']);
  });
});
