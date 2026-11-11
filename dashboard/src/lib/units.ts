/** Human-readable formatting of measured quantities. */

export type Unit = 'ns' | 'bytes' | 'MiB' | 'rate' | 'count';

const SIGNIFICANT_DIGITS = 3;
const BYTES_PER_MIB = 1024 ** 2;

interface Step {
  readonly factor: number;
  readonly suffix: string;
}

const DURATION_STEPS: readonly Step[] = [
  { factor: 1, suffix: ' ns' },
  { factor: 1e3, suffix: ' µs' },
  { factor: 1e6, suffix: ' ms' },
  { factor: 1e9, suffix: ' s' },
];

const BYTE_STEPS: readonly Step[] = [
  { factor: 1, suffix: ' B' },
  { factor: 1024, suffix: ' KiB' },
  { factor: 1024 ** 2, suffix: ' MiB' },
  { factor: 1024 ** 3, suffix: ' GiB' },
];

const SI_STEPS: readonly Step[] = [
  { factor: 1, suffix: '' },
  { factor: 1e3, suffix: 'k' },
  { factor: 1e6, suffix: 'M' },
  { factor: 1e9, suffix: 'G' },
];

const significant = new Intl.NumberFormat('en-US', {
  maximumSignificantDigits: SIGNIFICANT_DIGITS,
});
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** Three significant digits, without rounding away integer digits (1,235 stays 1,235). */
const readable = (value: number): string =>
  (Math.abs(value) >= 10 ** SIGNIFICANT_DIGITS ? whole : significant).format(value);

function formatScaled(value: number, steps: readonly Step[], trailer = ''): string {
  const magnitude = Math.abs(value);
  const step = steps.findLast((s) => magnitude >= s.factor) ?? steps[0];
  if (!step) throw new Error('empty unit scale');
  return `${readable(value / step.factor)}${step.suffix}${trailer}`;
}

/** Formats `value` with 3 significant digits and the most readable unit prefix. */
export function formatValue(value: number, unit: Unit): string {
  switch (unit) {
    case 'ns':
      return formatScaled(value, DURATION_STEPS);
    case 'bytes':
      return formatScaled(value, BYTE_STEPS);
    case 'MiB':
      return formatScaled(value * BYTES_PER_MIB, BYTE_STEPS);
    case 'rate':
      return formatScaled(value, SI_STEPS, '/s');
    case 'count':
      return formatScaled(value, SI_STEPS);
  }
}

/** Formats a ratio such as a slowdown, e.g. `3.46×`. */
export function formatRatio(ratio: number): string {
  return `${readable(ratio)}×`;
}
