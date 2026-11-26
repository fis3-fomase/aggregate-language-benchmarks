import { describe, expect, it } from 'vitest';
import { DEFAULT_STATE, decodeState, encodeState, type UrlState } from './urlState';

describe('url state', () => {
  it('encodes the default state as an empty hash', () => {
    expect(encodeState(DEFAULT_STATE)).toBe('');
    expect(decodeState('')).toEqual(DEFAULT_STATE);
  });

  it('round-trips a customised state', () => {
    const state: UrlState = {
      ...DEFAULT_STATE,
      view: 'scaling',
      targets: ['fcpp/cpp-gcc', 'phyelds/cpython'],
      runs: ['smoke-1'],
      point: 'call_depth|call_depth|depth=16|kreg_n64_k8_s1',
      metric: 'alloc',
      baseline: 'fcpp/cpp-gcc',
      relative: true,
      rankedStyle: 'dots',
      scalingLanguage: 'collektive',
      frontierOnly: true,
      xScale: 'linear',
      facet: false,
      query: 'gradient & co',
      profileLanguage: 'collektive',
      profileMetric: 'packet',
      profileAxis: 'call_depth',
      profileBackend: 'collektive/jvm',
      profileColumns: 'workloads',
      profileReference: 'deployment-fast',
      profileContext: 'k_regular|N=128, k=8',
      scalingContext: 'k_regular|N=256, k=8',
    };
    expect(decodeState(`#${encodeState(state)}`)).toEqual(state);
  });

  it('keeps target ids readable', () => {
    expect(encodeState({ ...DEFAULT_STATE, targets: ['fcpp/cpp-gcc', 'yaair/rust-native'] })).toBe(
      't=fcpp/cpp-gcc,yaair/rust-native',
    );
  });

  it('keeps series ids of profiles readable', () => {
    const state = {
      ...DEFAULT_STATE,
      targets: ['collektive/jvm', 'collektive/jvm@low-memory-fast'],
    };
    expect(encodeState(state)).toBe('t=collektive/jvm,collektive/jvm@low-memory-fast');
    expect(decodeState(encodeState(state))).toEqual(state);
  });

  it('distinguishes an empty selection from all targets', () => {
    const none = decodeState(encodeState({ ...DEFAULT_STATE, targets: [] }));
    expect(none.targets).toEqual([]);
    expect(decodeState('').targets).toBeNull();
  });

  it('falls back to defaults for unknown or malformed values', () => {
    const state = decodeState(
      '#v=nowhere&m=speed&rel=maybe&xs=cubic&rs=pie&pf=maybe&prc=rows&prm=speed&extra=1',
    );
    expect(state).toEqual(DEFAULT_STATE);
  });
});
