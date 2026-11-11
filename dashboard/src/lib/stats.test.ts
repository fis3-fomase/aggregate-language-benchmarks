import { describe, expect, it } from 'vitest';
import { bestOf, geomean, paretoFrontier, slowdown } from './stats';

describe('geomean', () => {
  it('is the nth root of the product', () => {
    expect(geomean([2, 8])).toBeCloseTo(4);
    expect(geomean([1, 10, 100])).toBeCloseTo(10);
  });

  it('is undefined for empty input and non-positive values', () => {
    expect(geomean([])).toBeNull();
    expect(geomean([4, 0])).toBeNull();
    expect(geomean([4, -1])).toBeNull();
  });
});

describe('slowdown', () => {
  it('divides by the reference when lower is better', () => {
    expect(slowdown(30, 10, 'lower')).toBe(3);
    expect(slowdown(5, 10, 'lower')).toBe(0.5);
  });

  it('inverts the ratio when higher is better', () => {
    expect(slowdown(100, 400, 'higher')).toBe(4);
  });

  it('is 1 for equal zeros and undefined for other non-positive pairs', () => {
    expect(slowdown(0, 0, 'lower')).toBe(1);
    expect(slowdown(3, 0, 'lower')).toBeNull();
    expect(slowdown(0, 3, 'lower')).toBeNull();
  });
});

describe('bestOf', () => {
  it('picks the minimum or the maximum by direction', () => {
    expect(bestOf([3, 1, 2], 'lower')).toBe(1);
    expect(bestOf([3, 1, 2], 'higher')).toBe(3);
    expect(bestOf([], 'lower')).toBeNull();
  });
});

describe('paretoFrontier', () => {
  it('keeps points not dominated on both axes, ordered by x', () => {
    const points = [
      { id: 'a', x: 1, y: 9 },
      { id: 'b', x: 2, y: 3 },
      { id: 'c', x: 3, y: 5 },
      { id: 'd', x: 4, y: 1 },
      { id: 'e', x: 2, y: 3 },
    ];
    const frontier = paretoFrontier(
      points,
      (p) => p.x,
      (p) => p.y,
    );
    expect(frontier.map((p) => p.id)).toEqual(['a', 'b', 'd']);
  });
});
