import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { axisLabel, axisVariable, pointKey, pointLabel } from './experiment';

const depth = (d: number) =>
  makeRecord({
    experiment: {
      axis: 'call_depth',
      benchmark: 'call_depth',
      params: { depth: d },
      topology: { id: 'kreg_n64_k8_s1', nodes: 64, nominal_degree: 8 },
    },
  }).experiment;
const degree = (k: number) =>
  makeRecord({
    experiment: {
      axis: 'neighborhood_degree',
      benchmark: 'gradient',
      params: {},
      topology: { id: `kreg_n128_k${k}_s1`, nodes: 128, nominal_degree: k },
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

  it('returns null when nothing varies, as for the canonical workloads', () => {
    expect(axisVariable([depth(1)])).toBeNull();
    expect(axisVariable([])).toBeNull();
  });
});

describe('axisLabel', () => {
  it('describes known axes and humanises the rest', () => {
    expect(axisLabel('vector_payload')).toBe('Vector payload');
    expect(axisLabel('new_axis')).toBe('new axis');
  });
});
