/** Choice of axis scale: log by default for wide ranges, so a few large values never flatten the rest. */

export const SCALE_CHOICES = ['auto', 'log', 'linear'] as const;
export type ScaleChoice = (typeof SCALE_CHOICES)[number];
export type ScaleType = 'log' | 'symlog' | 'linear';

/** max / min ratio from which a linear axis would squash the small values. */
export const WIDE_RANGE_RATIO = 20;

function isWide(values: readonly number[]): boolean {
  const positive = values.filter((v) => v > 0);
  if (positive.length === 0) return false;
  return Math.max(...positive) / Math.min(...positive) >= WIDE_RANGE_RATIO;
}

export function resolveScale(values: readonly number[], choice: ScaleChoice): ScaleType {
  const logSafe = values.every((v) => v > 0);
  switch (choice) {
    case 'linear':
      return 'linear';
    case 'log':
      return logSafe ? 'log' : 'symlog';
    case 'auto':
      if (!isWide(values)) return 'linear';
      return logSafe ? 'log' : 'symlog';
  }
}
