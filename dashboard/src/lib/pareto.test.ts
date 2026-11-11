import { describe, expect, it } from 'vitest';
import { fixtureContext } from '../test/context';
import { paretoPoints } from './pareto';

const { catalogue, index, point, allTargets } = fixtureContext();
const pareto = (y: 'rss' | 'alloc') =>
  paretoPoints({
    index,
    catalogue,
    pointKey: point('gradient').key,
    x: 'wall',
    y,
    targetIds: allTargets,
  });

describe('paretoPoints', () => {
  it('pairs speed with a consumption metric for every target having both', () => {
    const { points } = pareto('rss');
    expect(points.map((p) => p.target.id)).toEqual([
      'phyelds/cpython',
      'collektive/js-node',
      'scafi3/native',
      'fcpp/cpp-gcc',
    ]);
  });

  it('marks the targets on the frontier', () => {
    const { points } = pareto('rss');
    const onFrontier = points.filter((p) => p.onFrontier).map((p) => p.target.id);
    expect(onFrontier).toContain('fcpp/cpp-gcc');
    expect(onFrontier).not.toContain('phyelds/cpython');
  });

  it('lists targets that cannot be placed, with the reason', () => {
    const { missing } = pareto('alloc');
    expect(missing.map((m) => [m.target.id, m.reason])).toEqual([
      ['phyelds/micropython', 'Wall time: no measurement at this point'],
      ['collektive/js-node', 'Allocation: not measurable on Kotlin/JS Node 22'],
      ['scafi3/native', 'Allocation: not measurable on Scala Native'],
    ]);
  });
});
