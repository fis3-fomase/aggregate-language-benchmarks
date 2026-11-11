/** Human-readable formatting of measured quantities. */

export type Unit = 'ns' | 'bytes' | 'MiB' | 'rate' | 'count';

const SIGNIFICANT_DIGITS = 3;
const BYTES_PER_MIB = 1024 ** 2;

interface Step {
  readonly factor: number;
  readonly symbol: string;
}

const DURATION_STEPS: readonly Step[] = [
  { factor: 1, symbol: 'ns' },
  { factor: 1e3, symbol: 'µs' },
  { factor: 1e6, symbol: 'ms' },
  { factor: 1e9, symbol: 's' },
];

const BYTE_STEPS: readonly Step[] = [
  { factor: 1, symbol: 'B' },
  { factor: 1024, symbol: 'KiB' },
  { factor: 1024 ** 2, symbol: 'MiB' },
  { factor: 1024 ** 3, symbol: 'GiB' },
];

const SI_STEPS: readonly Step[] = [
  { factor: 1, symbol: '' },
  { factor: 1e3, symbol: 'k' },
  { factor: 1e6, symbol: 'M' },
  { factor: 1e9, symbol: 'G' },
];

interface UnitSpec {
  /** Multiplier from the recorded value to the base of `steps` (MiB → bytes). */
  readonly toBase: number;
  readonly steps: readonly Step[];
  /** Separator between number and symbol. */
  readonly gap: string;
  readonly trailer: string;
}

const UNITS: Readonly<Record<Unit, UnitSpec>> = {
  ns: { toBase: 1, steps: DURATION_STEPS, gap: ' ', trailer: '' },
  bytes: { toBase: 1, steps: BYTE_STEPS, gap: ' ', trailer: '' },
  MiB: { toBase: BYTES_PER_MIB, steps: BYTE_STEPS, gap: ' ', trailer: '' },
  rate: { toBase: 1, steps: SI_STEPS, gap: '', trailer: '/s' },
  count: { toBase: 1, steps: SI_STEPS, gap: '', trailer: '' },
};

/** A fixed prefix applied to every value of a column, e.g. all wall times in µs. */
export interface UnitScale {
  readonly divisor: number;
  readonly symbol: string;
}

const significant = new Intl.NumberFormat('en-US', {
  maximumSignificantDigits: SIGNIFICANT_DIGITS,
});
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** Three significant digits, without rounding away integer digits (1,235 stays 1,235). */
const readable = (value: number): string =>
  (Math.abs(value) >= 10 ** SIGNIFICANT_DIGITS ? whole : significant).format(value);

function scaleFor(magnitude: number, unit: Unit): UnitScale {
  const spec = UNITS[unit];
  const base = Math.abs(magnitude) * spec.toBase;
  const step = spec.steps.findLast((s) => base >= s.factor) ?? (spec.steps[0] as Step);
  return { divisor: step.factor / spec.toBase, symbol: `${step.symbol}${spec.trailer}` };
}

/** Formats `value` with 3 significant digits and the most readable unit prefix. */
export function formatValue(value: number, unit: Unit): string {
  const scale = scaleFor(value, unit);
  const gap = scale.symbol === '' ? '' : UNITS[unit].gap;
  return `${readable(value / scale.divisor)}${gap}${scale.symbol}`;
}

/** The prefix that suits the median magnitude of `values`. */
export function commonScale(values: readonly number[], unit: Unit): UnitScale {
  const sorted = values.map(Math.abs).sort((a, b) => a - b);
  return scaleFor(sorted[Math.floor(sorted.length / 2)] ?? 0, unit);
}

/** The number part of `value` expressed in `scale`. */
export const formatInScale = (value: number, scale: UnitScale): string =>
  readable(value / scale.divisor);

/** Formats a ratio such as a slowdown, e.g. `3.46×`. */
export function formatRatio(ratio: number): string {
  return `${readable(ratio)}×`;
}
