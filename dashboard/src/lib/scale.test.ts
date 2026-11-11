import { describe, expect, it } from 'vitest';
import { resolveScale } from './scale';

describe('resolveScale', () => {
  it('defaults to log when positive values span a wide range', () => {
    expect(resolveScale([167, 4_557, 1_749_400], 'auto')).toBe('log');
  });

  it('defaults to linear for narrow ranges', () => {
    expect(resolveScale([10, 12, 15], 'auto')).toBe('linear');
    expect(resolveScale([], 'auto')).toBe('linear');
  });

  it('uses symlog when a wide range includes zero', () => {
    expect(resolveScale([0, 2, 8, 64], 'auto')).toBe('symlog');
    expect(resolveScale([0, 1, 2], 'auto')).toBe('linear');
  });

  it('honours an explicit choice, falling back to symlog where log is undefined', () => {
    expect(resolveScale([10, 12], 'log')).toBe('log');
    expect(resolveScale([0, 12], 'log')).toBe('symlog');
    expect(resolveScale([1, 1e6], 'linear')).toBe('linear');
  });
});
