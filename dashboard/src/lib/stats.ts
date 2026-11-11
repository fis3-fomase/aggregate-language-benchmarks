/** Statistics used to rank and compare targets. */

export type Direction = 'lower' | 'higher';

/** Geometric mean; null when empty or when a value is not positive (log undefined). */
export function geomean(values: readonly number[]): number | null {
  if (values.length === 0 || values.some((value) => value <= 0)) return null;
  const logSum = values.reduce((sum, value) => sum + Math.log(value), 0);
  return Math.exp(logSum / values.length);
}

/**
 * How many times worse `value` is than `reference` (1 = equal, < 1 = better).
 * Null when the ratio is undefined because of a zero or negative operand.
 */
export function slowdown(value: number, reference: number, better: Direction): number | null {
  if (value <= 0 || reference <= 0) return value === reference ? 1 : null;
  return better === 'lower' ? value / reference : reference / value;
}

export function bestOf(values: readonly number[], better: Direction): number | null {
  if (values.length === 0) return null;
  return better === 'lower' ? Math.min(...values) : Math.max(...values);
}

/** Points not dominated when minimising both coordinates, ordered by x; ties keep the first. */
export function paretoFrontier<T>(
  points: readonly T[],
  x: (p: T) => number,
  y: (p: T) => number,
): T[] {
  const byX = [...points].sort((a, b) => x(a) - x(b) || y(a) - y(b));
  const frontier: T[] = [];
  let lowestY = Number.POSITIVE_INFINITY;
  for (const point of byX) {
    if (y(point) < lowestY) {
      frontier.push(point);
      lowestY = y(point);
    }
  }
  return frontier;
}
