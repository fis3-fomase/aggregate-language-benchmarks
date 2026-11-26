/** Shareable UI state kept in the URL hash, e.g. `#v=compare&t=fcpp/cpp-gcc,yaair/rust-native`. */
import { isMetricId, type MetricId } from './metrics';
import { SCALE_CHOICES, type ScaleChoice } from './scale';

export const VIEW_IDS = ['compare', 'overview', 'scaling', 'platforms', 'memory', 'data'] as const;
export type ViewId = (typeof VIEW_IDS)[number];
export const RANKED_STYLES = ['bars', 'dots'] as const;
export type RankedStyle = (typeof RANKED_STYLES)[number];

export interface UrlState {
  readonly view: ViewId;
  /** Selected series (targets in a profile); null = every target in its default profile. */
  readonly targets: readonly string[] | null;
  /** Active runs; null = all loaded runs. */
  readonly runs: readonly string[] | null;
  readonly point: string | null;
  readonly metric: MetricId;
  /** Baseline target of the Compare view; null = the best target. */
  readonly baseline: string | null;
  readonly relative: boolean;
  readonly valueScale: ScaleChoice;
  readonly rankedStyle: RankedStyle;
  readonly overviewMetric: MetricId;
  readonly paretoMetric: MetricId;
  readonly frontierOnly: boolean;
  readonly axis: string | null;
  readonly sweep: string | null;
  readonly scalingMetric: MetricId;
  readonly scalingLanguage: string | null;
  readonly xScale: ScaleChoice;
  readonly yScale: ScaleChoice;
  readonly facet: boolean;
  readonly platformPoint: string | null;
  readonly memoryPoint: string | null;
  readonly query: string;
}

export const DEFAULT_STATE: UrlState = {
  view: 'compare',
  targets: null,
  runs: null,
  point: null,
  metric: 'wall',
  baseline: null,
  relative: false,
  valueScale: 'auto',
  rankedStyle: 'bars',
  overviewMetric: 'wall',
  paretoMetric: 'rss',
  frontierOnly: false,
  axis: null,
  sweep: null,
  scalingMetric: 'wall',
  scalingLanguage: null,
  xScale: 'auto',
  yScale: 'auto',
  facet: true,
  platformPoint: null,
  memoryPoint: null,
  query: '',
};

interface Codec<T> {
  /** The decoded value, or undefined when `raw` is not valid. */
  readonly parse: (raw: string) => T | undefined;
  /** The encoded value, or undefined to leave the key out (null values). */
  readonly format: (value: T) => string | undefined;
}

const text: Codec<string> = { parse: (raw) => raw, format: (value) => value };
const optionalText: Codec<string | null> = {
  parse: (raw) => raw,
  format: (value) => value ?? undefined,
};
const optionalList: Codec<readonly string[] | null> = {
  parse: (raw) => (raw === '' ? [] : raw.split(',')),
  format: (value) => value?.join(','),
};
const flag: Codec<boolean> = {
  parse: (raw) => ({ '1': true, '0': false })[raw],
  format: (value) => (value ? '1' : '0'),
};
const oneOf = <T extends string>(values: readonly T[]): Codec<T> => ({
  parse: (raw) => values.find((v) => v === raw),
  format: (value) => value,
});
const metric: Codec<MetricId> = {
  parse: (raw) => (isMetricId(raw) ? raw : undefined),
  format: (v) => v,
};
const scale = oneOf(SCALE_CHOICES);

const FIELDS: {
  readonly [K in keyof UrlState]: readonly [key: string, codec: Codec<UrlState[K]>];
} = {
  view: ['v', oneOf(VIEW_IDS)],
  targets: ['t', optionalList],
  runs: ['r', optionalList],
  point: ['p', optionalText],
  metric: ['m', metric],
  baseline: ['b', optionalText],
  relative: ['rel', flag],
  valueScale: ['vs', scale],
  rankedStyle: ['rs', oneOf(RANKED_STYLES)],
  overviewMetric: ['om', metric],
  paretoMetric: ['pm', metric],
  frontierOnly: ['pf', flag],
  axis: ['ax', optionalText],
  sweep: ['sw', optionalText],
  scalingMetric: ['sm', metric],
  scalingLanguage: ['sl', optionalText],
  xScale: ['xs', scale],
  yScale: ['ys', scale],
  facet: ['f', flag],
  platformPoint: ['pp', optionalText],
  memoryPoint: ['mp', optionalText],
  query: ['q', text],
};

const fieldNames = Object.keys(FIELDS) as (keyof UrlState)[];

/** Keeps `/`, `,` and `@` (series ids) readable; everything else is percent-encoded. */
const encodeComponent = (value: string): string =>
  encodeURIComponent(value).replaceAll('%2F', '/').replaceAll('%2C', ',').replaceAll('%40', '@');

export function encodeState(state: UrlState): string {
  return fieldNames
    .flatMap((name) => {
      const [key, codec] = FIELDS[name] as readonly [string, Codec<unknown>];
      const value = codec.format(state[name]);
      const fallback = codec.format(DEFAULT_STATE[name]);
      return value === undefined || value === fallback ? [] : [`${key}=${encodeComponent(value)}`];
    })
    .join('&');
}

export function decodeState(hash: string): UrlState {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const entries = fieldNames.map((name) => {
    const [key, codec] = FIELDS[name] as readonly [string, Codec<unknown>];
    const raw = params.get(key);
    const parsed = raw === null ? undefined : codec.parse(raw);
    return [name, parsed === undefined ? DEFAULT_STATE[name] : parsed];
  });
  return Object.fromEntries(entries) as unknown as UrlState;
}
