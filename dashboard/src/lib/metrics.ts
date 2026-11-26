/** The metric catalogue: what each metric reads from a record, its unit, and its direction. */
import type { Distribution, MeasurementMode, MeasurementRecord } from './record';
import type { Direction } from './stats';
import { runtimeName } from './targets';
import { formatValue, type Unit } from './units';

export const METRIC_IDS = [
  'wall',
  'cpu',
  'cold',
  'throughput',
  'rss',
  'retained',
  'alloc',
  'packet',
  'delivered',
  'exports',
] as const;

export type MetricId = (typeof METRIC_IDS)[number];

export interface Spread {
  readonly q1: number;
  readonly q3: number;
  readonly min: number;
  readonly max: number;
}

export type Reading =
  | {
      readonly kind: 'value';
      readonly value: number;
      readonly spread?: Spread;
      readonly samples?: number;
    }
  | { readonly kind: 'missing'; readonly reason: string };

type Section = 'timing' | 'memory' | 'communication';
type Field = number | Distribution | null;

export interface MetricDefinition {
  readonly id: MetricId;
  /** Column name in CSV exports (snake case, unit included). */
  readonly column: string;
  readonly label: string;
  readonly unit: Unit;
  readonly unitLabel: string;
  readonly description: string;
  readonly better: Direction;
  readonly section: Section;
  readonly field: (record: MeasurementRecord) => Field | undefined;
}

const MODE_OF_SECTION: Readonly<Record<Section, MeasurementMode>> = {
  timing: 'timing',
  memory: 'memory',
  communication: 'comm',
};

const SECTION_OF_MODE: Readonly<Record<MeasurementMode, Section>> = {
  timing: 'timing',
  memory: 'memory',
  comm: 'communication',
};

/** The measurement mode that fills the section of a metric. */
export const modeOf = (metric: MetricDefinition): MeasurementMode =>
  MODE_OF_SECTION[metric.section];

const conjunction = new Intl.ListFormat('en', { type: 'conjunction' });

/** The sections measurement modes fill, as prose, e.g. `timing and memory`. */
export const describeModes = (modes: readonly MeasurementMode[]): string =>
  conjunction.format(modes.map((mode) => SECTION_OF_MODE[mode]));

export const METRICS: readonly MetricDefinition[] = [
  {
    id: 'wall',
    column: 'wall_ns_per_node_round',
    label: 'Wall time',
    unit: 'ns',
    unitLabel: 'ns / node-round',
    description: 'Median wall-clock time per node-round, warm steady state',
    better: 'lower',
    section: 'timing',
    field: (r) => r.timing?.wall_ns_per_node_round,
  },
  {
    id: 'cpu',
    column: 'cpu_ns_per_node_round',
    label: 'CPU time',
    unit: 'ns',
    unitLabel: 'ns / node-round',
    description: 'Median process CPU time per node-round',
    better: 'lower',
    section: 'timing',
    field: (r) => r.timing?.cpu_ns_per_node_round,
  },
  {
    id: 'cold',
    column: 'cold_round_ns_per_node',
    label: 'Cold round',
    unit: 'ns',
    unitLabel: 'ns / node',
    description: 'Time of the first (cold) round per node, before warm-up',
    better: 'lower',
    section: 'timing',
    field: (r) => r.timing?.cold_round_ns_per_node,
  },
  {
    id: 'throughput',
    column: 'node_rounds_per_second',
    label: 'Throughput',
    unit: 'rate',
    unitLabel: 'node-rounds / s',
    description: 'Node-rounds executed per second',
    better: 'higher',
    section: 'timing',
    field: (r) => r.timing?.node_rounds_per_second,
  },
  {
    id: 'rss',
    column: 'peak_rss_mib',
    label: 'Peak RSS',
    unit: 'MiB',
    unitLabel: 'MiB',
    description: 'Peak resident set size of the runner process',
    better: 'lower',
    section: 'memory',
    field: (r) => r.memory?.peak_rss_mib,
  },
  {
    id: 'retained',
    column: 'retained_bytes_per_node',
    label: 'Retained memory',
    unit: 'bytes',
    unitLabel: 'bytes / node',
    description: 'Live memory retained per node after a round',
    better: 'lower',
    section: 'memory',
    field: (r) => r.memory?.retained_bytes_per_node,
  },
  {
    id: 'alloc',
    column: 'alloc_bytes_per_node_round',
    label: 'Allocation',
    unit: 'bytes',
    unitLabel: 'bytes / node-round',
    description: 'Bytes allocated per node-round',
    better: 'lower',
    section: 'memory',
    field: (r) => r.memory?.alloc_bytes_per_node_round,
  },
  {
    id: 'packet',
    column: 'packet_bytes_per_node',
    label: 'Packet size',
    unit: 'bytes',
    unitLabel: 'bytes / node',
    description: 'Mean serialised outbound packet per node',
    better: 'lower',
    section: 'communication',
    field: (r) => r.communication?.packet_bytes_per_node_mean,
  },
  {
    id: 'delivered',
    column: 'delivered_bytes_per_link',
    label: 'Delivered bytes',
    unit: 'bytes',
    unitLabel: 'bytes / link',
    description: 'Mean bytes delivered per directed link',
    better: 'lower',
    section: 'communication',
    field: (r) => r.communication?.delivered_bytes_per_link_mean,
  },
  {
    id: 'exports',
    column: 'export_entries_per_node',
    label: 'Export entries',
    unit: 'count',
    unitLabel: 'entries / node',
    description: 'Mean number of entries in each exported value tree',
    better: 'lower',
    section: 'communication',
    field: (r) => r.communication?.export_entries_mean,
  },
];

const BY_ID = new Map(METRICS.map((metric) => [metric.id, metric]));

export function getMetric(id: MetricId): MetricDefinition {
  const metric = BY_ID.get(id);
  if (!metric) throw new Error(`unknown metric ${id}`);
  return metric;
}

export const isMetricId = (value: string): value is MetricId => BY_ID.has(value as MetricId);

/** Why a whole section is null: its mode failed, does not apply to the profile, or was not run. */
function missingSection(record: MeasurementRecord, section: Section): Reading {
  const mode = MODE_OF_SECTION[section];
  const error = record.errors[mode];
  if (error) return { kind: 'missing', reason: `${mode} failed: ${error}` };
  const { profile } = record.target;
  if (profile && !profile.modes.includes(mode)) {
    const measured = describeModes(profile.modes);
    const scope = measured === '' ? '' : ` (${measured} only)`;
    return {
      kind: 'missing',
      reason: `not applicable to the ${profile.display_name} profile${scope}`,
    };
  }
  return { kind: 'missing', reason: `${section} not measured in this run` };
}

/** Reads one metric; a missing value always carries the reason it is missing. */
export function readMetric(record: MeasurementRecord, id: MetricId): Reading {
  const metric = getMetric(id);
  if (record[metric.section] === null) return missingSection(record, metric.section);
  const field = metric.field(record);
  if (field === null || field === undefined) {
    return { kind: 'missing', reason: `not measurable on ${runtimeName(record.target)}` };
  }
  if (typeof field === 'number') return { kind: 'value', value: field };
  const { median, q1, q3, min, max, samples } = field;
  return { kind: 'value', value: median, spread: { q1, q3, min, max }, samples: samples.length };
}

/** Formats a reading for display: the value with its unit, or `n/a — <reason>`. */
export function formatReading(reading: Reading, metric: MetricDefinition): string {
  return reading.kind === 'value'
    ? formatValue(reading.value, metric.unit)
    : `n/a — ${reading.reason}`;
}

/** The numeric value of a reading, or null when missing. */
export const valueOf = (reading: Reading): number | null =>
  reading.kind === 'value' ? reading.value : null;

/** Comparator: values best first (by direction), missing readings last in their original order. */
export function byReading(better: Direction): (a: Reading, b: Reading) => number {
  const sign = better === 'lower' ? 1 : -1;
  return (a, b) => {
    if (a.kind === 'missing' || b.kind === 'missing') {
      return Number(a.kind === 'missing') - Number(b.kind === 'missing');
    }
    return sign * (a.value - b.value);
  };
}
