/** CSV export of measurement records (RFC 4180, `NA` for values that are not measurable). */
import { METRICS, readMetric } from '../metrics';
import type { Distribution, MeasurementRecord } from '../record';

export const NA = 'NA';
const LINE_BREAK = '\r\n';
const NEEDS_QUOTES = /[",\r\n]/;

interface Column {
  readonly name: string;
  readonly value: (record: MeasurementRecord) => string | number | null;
}

const quartiles = (
  name: string,
  distribution: (r: MeasurementRecord) => Distribution | null | undefined,
): Column[] => [
  { name: `${name}_q1`, value: (r) => distribution(r)?.q1 ?? null },
  { name: `${name}_q3`, value: (r) => distribution(r)?.q3 ?? null },
];

export const CSV_COLUMNS: readonly Column[] = [
  { name: 'run_id', value: (r) => r.run_id },
  { name: 'timestamp_utc', value: (r) => r.timestamp_utc },
  { name: 'suite', value: (r) => r.suite },
  { name: 'target', value: (r) => r.target.id },
  { name: 'language', value: (r) => r.target.language },
  { name: 'backend', value: (r) => r.target.backend },
  { name: 'runtime', value: (r) => r.target.runtime },
  { name: 'display_name', value: (r) => r.target.display_name },
  { name: 'profile', value: (r) => r.target.profile?.id ?? null },
  { name: 'profile_default', value: (r) => r.target.profile?.default.toString() ?? null },
  { name: 'axis', value: (r) => r.experiment.axis },
  { name: 'benchmark', value: (r) => r.experiment.benchmark },
  {
    name: 'params',
    value: (r) =>
      Object.entries(r.experiment.params)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}=${v}`)
        .join(';'),
  },
  { name: 'topology', value: (r) => r.experiment.topology.id },
  { name: 'nodes', value: (r) => r.experiment.topology.nodes },
  { name: 'nominal_degree', value: (r) => r.experiment.topology.nominal_degree },
  ...METRICS.map((metric): Column => ({
    name: metric.column,
    value: (r) => {
      const reading = readMetric(r, metric.id);
      return reading.kind === 'value' ? reading.value : null;
    },
  })),
  ...quartiles('wall_ns_per_node_round', (r) => r.timing?.wall_ns_per_node_round),
  ...quartiles('cpu_ns_per_node_round', (r) => r.timing?.cpu_ns_per_node_round),
  { name: 'wire_format', value: (r) => r.communication?.wire_format ?? null },
  {
    name: 'errors',
    value: (r) =>
      Object.entries(r.errors)
        .map(([mode, message]) => `${mode}: ${message}`)
        .join('; '),
  },
];

function cell(value: string | number | null): string {
  if (value === null) return NA;
  const text = String(value);
  return NEEDS_QUOTES.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(records: readonly MeasurementRecord[]): string {
  const header = CSV_COLUMNS.map((c) => c.name).join(',');
  const rows = records.map((r) => CSV_COLUMNS.map((c) => cell(c.value(r))).join(','));
  return [header, ...rows].join(LINE_BREAK) + LINE_BREAK;
}
