import { describe, expect, it } from 'vitest';
import { commonScale, formatInScale, formatRatio, formatValue, logTicks } from './units';

describe('formatValue', () => {
  it.each([
    [0, '0 ns'],
    [167.289, '167 ns'],
    [4557.37, '4.56 µs'],
    [1749400.795, '1.75 ms'],
    [2.5e9, '2.5 s'],
  ])('formats %d ns as %s', (value, text) => expect(formatValue(value, 'ns')).toBe(text));

  it.each([
    [1, '1 B'],
    [23.5, '23.5 B'],
    [2048, '2 KiB'],
    [73501, '71.8 KiB'],
    [3 * 1024 ** 3, '3 GiB'],
  ])('formats %d bytes as %s', (value, text) => expect(formatValue(value, 'bytes')).toBe(text));

  it('formats MiB through the byte scale', () => {
    expect(formatValue(21.766, 'MiB')).toBe('21.8 MiB');
    expect(formatValue(0.5, 'MiB')).toBe('512 KiB');
  });

  it('formats rates and counts with SI prefixes', () => {
    expect(formatValue(219424.78, 'rate')).toBe('219k/s');
    expect(formatValue(5_970_000, 'rate')).toBe('5.97M/s');
    expect(formatValue(12.25, 'count')).toBe('12.3');
    expect(formatValue(0, 'count')).toBe('0');
  });

  it('keeps the sign of negative values', () => {
    expect(formatValue(-2048, 'bytes')).toBe('-2 KiB');
  });
});

describe('formatRatio', () => {
  it('prints ratios with a multiplication sign', () => {
    expect(formatRatio(1)).toBe('1×');
    expect(formatRatio(3.456)).toBe('3.46×');
    expect(formatRatio(1234.5)).toBe('1,235×');
  });
});

describe('commonScale', () => {
  it('picks one prefix for a column from its median magnitude', () => {
    const scale = commonScale([831, 9_477, 24_408, 37_105], 'ns');
    expect(scale.symbol).toBe('µs');
    expect(formatInScale(831, scale)).toBe('0.831');
    expect(formatInScale(37_105, scale)).toBe('37.1');
  });

  it('converts MiB through bytes and keeps rate units', () => {
    expect(commonScale([0.5, 0.75], 'MiB').symbol).toBe('KiB');
    expect(commonScale([219_424], 'rate').symbol).toBe('k/s');
    expect(commonScale([], 'bytes').symbol).toBe('B');
  });
});

describe('logTicks', () => {
  it('places ticks on powers of ten for decimal units', () => {
    expect(logTicks(831, 189_000, 'ns', 10)).toEqual([1_000, 10_000, 100_000]);
  });

  it('places byte ticks on round binary sizes', () => {
    expect(logTicks(546, 46_800, 'bytes', 10)).toEqual([1_024, 10_240]);
    expect(logTicks(3.28, 285, 'MiB', 10)).toEqual([10, 100]);
  });

  it('adds 2× and 5× steps when the range spans few ticks', () => {
    expect(logTicks(10.4, 179, 'bytes', 10)).toEqual([20, 50, 100]);
  });

  it('thins ticks to the room available', () => {
    expect(logTicks(1, 1e9, 'ns', 4)).toEqual([1, 1e3, 1e6, 1e9]);
  });

  it('includes zero for ranges that start at zero (symlog)', () => {
    expect(logTicks(0, 14_800, 'bytes', 10)).toEqual([0, 1, 10, 100, 1_024, 10_240]);
  });
});
