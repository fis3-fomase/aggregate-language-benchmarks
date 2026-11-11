import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { fixtureContext } from '../test/context';
import { indexRecords } from './points';
import { platformGroups } from './platforms';
import { buildCatalogue } from './targets';

const { catalogue, index, point, allTargets } = fixtureContext();

describe('platformGroups', () => {
  it('groups the selected targets by language', () => {
    const groups = platformGroups({
      index,
      catalogue,
      pointKey: point('gradient').key,
      targetIds: allTargets,
    });
    expect(groups.map((g) => [g.language.id, g.rows.map((r) => r.target.id)])).toEqual([
      ['phyelds', ['phyelds/cpython', 'phyelds/micropython']],
      ['collektive', ['collektive/js-node']],
      ['scafi3', ['scafi3/native']],
      ['fcpp', ['fcpp/cpp-gcc']],
    ]);
  });

  it('skips languages without selected targets', () => {
    const groups = platformGroups({
      index,
      catalogue,
      pointKey: point('gradient').key,
      targetIds: new Set(['fcpp/cpp-gcc']),
    });
    expect(groups.map((g) => g.language.id)).toEqual(['fcpp']);
  });

  it('orders backends by warm time and relates cold to warm', () => {
    const records = [
      makeRecord({ target: { id: 'lang/slow', display_name: 'Lang (Slow)' }, wall: 100 }),
      makeRecord({ target: { id: 'lang/fast', display_name: 'Lang (Fast)' }, wall: 10 }),
    ];
    const [group] = platformGroups({
      index: indexRecords(records),
      catalogue: buildCatalogue(records),
      pointKey: indexRecords(records).points[0]?.key ?? '',
      targetIds: new Set(['lang/slow', 'lang/fast']),
    });
    expect(group?.rows.map((r) => r.target.id)).toEqual(['lang/fast', 'lang/slow']);
    const cold = records[1]?.timing?.cold_round_ns_per_node ?? 0;
    expect(group?.rows[0]?.coldWarmRatio).toBeCloseTo(cold / 10);
    expect(group?.rows[0]?.readings.rss.kind).toBe('value');
  });

  it('has no cold/warm ratio when timing failed', () => {
    const groups = platformGroups({
      index,
      catalogue,
      pointKey: point('channel').key,
      targetIds: allTargets,
    });
    const micropython = groups[0]?.rows.find((r) => r.target.id === 'phyelds/micropython');
    expect(micropython?.coldWarmRatio).toBeNull();
    expect(micropython?.readings.wall.kind).toBe('missing');
  });
});
