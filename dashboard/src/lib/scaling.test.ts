import { describe, expect, it } from 'vitest';
import { fixtureContext } from '../test/context';
import { benchmarksOn, scalingAxes, scalingSeries, sweepColumns } from './scaling';

const { catalogue, index, allTargets } = fixtureContext();

describe('scalingAxes', () => {
  it('lists the axes that sweep a variable', () => {
    expect(scalingAxes(index)).toEqual(['call_depth']);
    expect(benchmarksOn(index, 'call_depth')).toEqual(['call_depth']);
  });
});

describe('sweepColumns', () => {
  it('labels the points of a sweep by the swept value, in order', () => {
    expect(sweepColumns(index, 'call_depth', 'call_depth').map((c) => c.label)).toEqual([
      '1',
      '4',
      '16',
      '32',
    ]);
    expect(sweepColumns(index, 'workloads', 'gradient')).toEqual([]);
  });
});

describe('scalingSeries', () => {
  const scaling = scalingSeries({
    index,
    catalogue,
    axis: 'call_depth',
    benchmark: 'call_depth',
    metric: 'alloc',
    targetIds: allTargets,
  });

  it('names the swept variable and its values', () => {
    expect(scaling.variable?.label).toBe('Call depth D');
    expect(scaling.xs).toEqual([1, 4, 16, 32]);
  });

  it('has one series per selected target measured on the axis, with every x', () => {
    expect(scaling.series.map((s) => s.target.id)).toEqual([
      'phyelds/cpython',
      'collektive/js-node',
      'scafi3/native',
      'fcpp/cpp-gcc',
    ]);
    const cpython = scaling.series[0];
    expect(cpython?.points.map((p) => p.x)).toEqual([1, 4, 16, 32]);
    expect(cpython?.points.every((p) => p.reading.kind === 'value')).toBe(true);
  });

  it('lists selected targets without any measurement on the axis', () => {
    expect(scaling.unmeasured.map((t) => t.id)).toEqual(['phyelds/micropython']);
  });

  it('keeps missing readings with their reason', () => {
    const jsNode = scaling.series.find((s) => s.target.id === 'collektive/js-node');
    expect(jsNode?.points[0]?.reading).toEqual({
      kind: 'missing',
      reason: 'not measurable on Kotlin/JS Node 22',
    });
  });

  it('is empty for an axis that sweeps nothing', () => {
    const flat = scalingSeries({
      index,
      catalogue,
      axis: 'workloads',
      benchmark: 'gradient',
      metric: 'wall',
      targetIds: allTargets,
    });
    expect(flat.variable).toBeNull();
    expect(flat.series).toEqual([]);
  });
});
