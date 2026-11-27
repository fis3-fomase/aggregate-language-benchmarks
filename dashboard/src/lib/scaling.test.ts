import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { fixtureContext } from '../test/context';
import { indexRecords } from './points';
import {
  benchmarksOn,
  hasValues,
  scalingAxes,
  scalingSeries,
  sweepColumns,
  sweepContexts,
  sweepOf,
} from './scaling';
import { buildCatalogue } from './targets';

const { catalogue, index, allTargets } = fixtureContext();

/** A smoke run (N=128) and a full run (N=256) of the call_depth sweep, loaded together. */
function mixedSuites() {
  const depth = (d: number, nodes: number) =>
    makeRecord({
      run_id: `run-n${nodes}`,
      experiment: {
        axis: 'call_depth',
        benchmark: 'call_depth',
        params: { depth: d },
        topology: { id: `kreg_n${nodes}_k8_s1`, nodes, nominal_degree: 8 },
      },
    });
  /** Another target, measured on the smaller network only. */
  const clang = (d: number) => {
    const record = depth(d, 128);
    return { ...record, target: { ...record.target, id: 'fcpp/cpp-clang', backend: 'cpp-clang' } };
  };
  const records = [
    ...[1, 4].map((d) => depth(d, 128)),
    ...[1, 2, 4, 8].map((d) => depth(d, 256)),
    ...[1, 4].map(clang),
  ];
  return { index: indexRecords(records), catalogue: buildCatalogue(records) };
}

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

describe('sweeps of suites on different networks', () => {
  const mixed = mixedSuites();

  it('are told apart by what they keep fixed, the longest first', () => {
    expect(sweepContexts(mixed.index, 'call_depth', 'call_depth').map((c) => c.label)).toEqual([
      'N=256, k=8',
      'N=128, k=8',
    ]);
  });

  it('never mix: a sweep follows one network, the longest unless another is chosen', () => {
    expect(sweepOf(mixed.index, 'call_depth', 'call_depth').points.map((p) => p.x)).toEqual([
      1, 2, 4, 8,
    ]);
    const [, smoke] = sweepContexts(mixed.index, 'call_depth', 'call_depth');
    const chosen = sweepOf(mixed.index, 'call_depth', 'call_depth', smoke?.key);
    expect(chosen.context?.label).toBe('N=128, k=8');
    expect(chosen.points.map((p) => p.x)).toEqual([1, 4]);
  });

  it('give distinct columns and x values', () => {
    expect(sweepColumns(mixed.index, 'call_depth', 'call_depth').map((c) => c.label)).toEqual([
      '1',
      '2',
      '4',
      '8',
    ]);
    const scaling = scalingSeries({
      ...mixed,
      axis: 'call_depth',
      benchmark: 'call_depth',
      metric: 'wall',
      targetIds: new Set(mixed.catalogue.targets.map((t) => t.id)),
    });
    expect(scaling.xs).toEqual([1, 2, 4, 8]);
    expect(scaling.context?.label).toBe('N=256, k=8');
  });

  it('come first where the given series have the most measurements', () => {
    const clang = new Set(['fcpp/cpp-clang']);
    expect(
      sweepContexts(mixed.index, 'call_depth', 'call_depth', clang).map((c) => c.label),
    ).toEqual(['N=128, k=8', 'N=256, k=8']);
  });

  it('fall back to the longest one when the chosen context is unknown', () => {
    expect(sweepOf(mixed.index, 'call_depth', 'call_depth', 'nowhere').context?.label).toBe(
      'N=256, k=8',
    );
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

  it('tells series with a value apart from series missing everywhere', () => {
    const missingEverywhere = scalingSeries({
      index,
      catalogue,
      axis: 'call_depth',
      benchmark: 'call_depth',
      metric: 'alloc',
      targetIds: new Set(['collektive/js-node']),
    });
    expect(scaling.series.filter(hasValues).map((s) => s.target.id)).toContain('phyelds/cpython');
    expect(missingEverywhere.series.filter(hasValues)).toEqual([]);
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
