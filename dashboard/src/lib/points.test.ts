import { describe, expect, it } from 'vitest';
import { fixtureRecords, profileRecords } from '../test/fixtures';
import { defaultPoint, indexRecords } from './points';

const index = indexRecords(fixtureRecords());

describe('indexRecords', () => {
  it('lists axes and benchmarks in suite order', () => {
    expect(index.axes).toEqual(['workloads', 'call_depth']);
    expect(index.benchmarks).toEqual([
      'noop',
      'state_counter',
      'nbr_min',
      'gradient',
      'channel',
      'call_depth',
    ]);
  });

  it('orders the points of an axis by the swept variable', () => {
    expect(index.pointsOn('call_depth').map((p) => p.experiment.params.depth)).toEqual([
      1, 4, 16, 32,
    ]);
  });

  it('lists the points of a benchmark', () => {
    expect(index.pointsOf('gradient').map((p) => p.label)).toEqual(['gradient · N=128, k=8']);
  });

  it('finds the record of a target at a point', () => {
    const [point] = index.pointsOf('gradient');
    expect(index.record('fcpp/cpp-gcc', point?.key ?? '')?.experiment.benchmark).toBe('gradient');
    expect(index.record('nobody/none', point?.key ?? '')).toBeUndefined();
  });

  it('finds the record of each profile by its series id', () => {
    const profiled = indexRecords(profileRecords());
    const [point] = profiled.pointsOf('gradient');
    const profileOf = (id: string) => profiled.record(id, point?.key ?? '')?.target.profile?.id;
    expect(profileOf('collektive/jvm')).toBe('simulation');
    expect(profileOf('collektive/jvm@low-memory-fast')).toBe('low-memory-fast');
    expect(profileOf('collektive/jvm@simulation')).toBeUndefined();
  });
});

describe('defaultPoint', () => {
  it('prefers gradient on the canonical workloads', () => {
    expect(defaultPoint(index)?.label).toBe('gradient · N=128, k=8');
  });

  it('falls back to the first point', () => {
    const callDepthOnly = indexRecords(
      fixtureRecords().filter((r) => r.experiment.axis === 'call_depth'),
    );
    expect(defaultPoint(callDepthOnly)?.experiment.params.depth).toBe(1);
    expect(defaultPoint(indexRecords([]))).toBeNull();
  });
});
