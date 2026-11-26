import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { axisLabel, axisVariable, pointKey, pointLabel, sweepContext } from './experiment';

const depth = (d: number, n = 64) =>
  makeRecord({
    experiment: {
      axis: 'call_depth',
      benchmark: 'call_depth',
      params: { depth: d },
      topology: { id: `kreg_n${n}_k8_s1`, nodes: n, nominal_degree: 8 },
    },
  }).experiment;
const degree = (k: number, n = 128) =>
  makeRecord({
    experiment: {
      axis: 'neighborhood_degree',
      benchmark: 'gradient',
      params: {},
      topology: { id: `kreg_n${n}_k${k}_s1`, nodes: n, nominal_degree: k },
    },
  }).experiment;
const nodes = (n: number) =>
  makeRecord({
    experiment: {
      axis: 'network_nodes',
      benchmark: 'gradient',
      params: {},
      topology: { id: `kreg_n${n}_k8_s1`, nodes: n, nominal_degree: 8 },
    },
  }).experiment;

describe('pointKey', () => {
  it('identifies axis, benchmark, params and topology regardless of param order', () => {
    const a = makeRecord({ experiment: { params: { width: 4, depth: 2 } } }).experiment;
    const b = makeRecord({ experiment: { params: { depth: 2, width: 4 } } }).experiment;
    expect(pointKey(a)).toBe(pointKey(b));
    expect(pointKey(depth(1))).not.toBe(pointKey(depth(4)));
    expect(pointKey(degree(8))).not.toBe(pointKey(nodes(128)));
  });
});

describe('pointLabel', () => {
  it('names the benchmark, its params and the topology size', () => {
    expect(pointLabel(depth(16))).toBe('call_depth · depth=16 · N=64, k=8');
    expect(pointLabel(degree(0))).toBe('gradient · N=128, k=0');
  });
});

describe('axisVariable', () => {
  it('uses the parameter that varies along the axis', () => {
    const variable = axisVariable([depth(1), depth(4), depth(16)]);
    expect(variable?.label).toBe('Call depth D');
    expect([depth(1), depth(16)].map((e) => variable?.valueOf(e))).toEqual([1, 16]);
  });

  it('falls back to topology size or degree when no parameter varies', () => {
    expect(axisVariable([degree(0), degree(8)])?.label).toBe('Neighborhood degree k');
    expect(axisVariable([nodes(32), nodes(512)])?.valueOf(nodes(512))).toBe(512);
  });

  it('humanises unknown parameters', () => {
    const point = (n: number) => makeRecord({ experiment: { params: { fan_out: n } } }).experiment;
    expect(axisVariable([point(1), point(2)])?.label).toBe('fan out');
  });

  it('picks the variable of the longest sweep when suites with other networks are mixed', () => {
    const smoke = [degree(4, 64), degree(8, 64)];
    const full = [degree(0), degree(2), degree(8), degree(32)];
    expect(axisVariable([...smoke, ...full])?.label).toBe('Neighborhood degree k');
    expect(axisVariable([depth(1, 128), depth(4, 128), depth(1), depth(8)])?.label).toBe(
      'Call depth D',
    );
  });

  it('returns null when nothing varies, as for the canonical workloads', () => {
    expect(axisVariable([depth(1)])).toBeNull();
    expect(axisVariable([])).toBeNull();
  });
});

describe('sweepContext', () => {
  it('names what stays fixed along the sweep of a variable', () => {
    const calls = axisVariable([depth(1), depth(4)]);
    const sizes = axisVariable([nodes(32), nodes(512)]);
    if (!calls || !sizes) throw new Error('expected swept variables');
    expect(sweepContext(depth(4, 256), calls).label).toBe('N=256, k=8');
    expect(sweepContext(nodes(32), sizes).label).toBe('k=8');
    const width = makeRecord({ experiment: { params: { width: 4, depth: 2 } } }).experiment;
    expect(sweepContext(width, calls).label).toMatch(/^width=4 · N=\d+, k=\d+$/);
  });

  it('is shared by the points of one sweep only', () => {
    const calls = axisVariable([depth(1), depth(4)]);
    if (!calls) throw new Error('expected a swept variable');
    expect(sweepContext(depth(1), calls).key).toBe(sweepContext(depth(16), calls).key);
    expect(sweepContext(depth(1), calls).key).not.toBe(sweepContext(depth(1, 128), calls).key);
  });
});

describe('axisLabel', () => {
  it('describes known axes and humanises the rest', () => {
    expect(axisLabel('vector_payload')).toBe('Vector payload');
    expect(axisLabel('new_axis')).toBe('new axis');
  });
});
