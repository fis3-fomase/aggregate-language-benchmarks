/**
 * Measurement record, schema v2 or v3 (`spec/schemas/measurement-record.schema.json`).
 *
 * The valibot schemas mirror the JSON schema; `record.test.ts` checks that every key the JSON
 * schema requires is required here too. `null` means "not measurable on this runtime" (or the
 * whole mode failed, see `errors`) and is preserved, never coerced to a number. Schema 3 adds the
 * performance profile of the target; schema 2 records predate profiles and read as `null`.
 */
import * as v from 'valibot';

const TARGET_ID_PATTERN = /^[a-z0-9]+\/[a-z0-9-]+$/;
const PROFILE_ID_PATTERN = /^[a-z0-9-]+$/;

export const RUNTIMES = ['native-aot', 'managed-jit', 'wasm', 'interpreted'] as const;
export const CALCULI = ['FC', 'HOFC', 'XC'] as const;
export const MEASUREMENT_MODES = ['timing', 'memory', 'comm'] as const;

const integer = v.pipe(v.number(), v.integer());

const DistributionSchema = v.object({
  median: v.number(),
  mean: v.number(),
  min: v.number(),
  max: v.number(),
  q1: v.number(),
  q3: v.number(),
  iqr: v.number(),
  p95: v.number(),
  samples: v.array(v.number()),
});

const ProfileSchema = v.object({
  id: v.pipe(v.string(), v.regex(PROFILE_ID_PATTERN, 'expected [a-z0-9-]+')),
  display_name: v.string(),
  description: v.string(),
  default: v.boolean(),
  modes: v.array(v.picklist(MEASUREMENT_MODES)),
});

const TARGET_ENTRIES = {
  id: v.pipe(v.string(), v.regex(TARGET_ID_PATTERN, 'expected <language>/<backend>')),
  language: v.string(),
  backend: v.string(),
  calculus: v.picklist(CALCULI),
  runtime: v.picklist(RUNTIMES),
  display_name: v.string(),
  framework_version: v.string(),
  timing_includes_serialization: v.boolean(),
};

const TopologySchema = v.object({
  id: v.string(),
  kind: v.string(),
  nodes: integer,
  nominal_degree: integer,
  mean_degree: v.number(),
  directed_edges: integer,
});

const ExperimentSchema = v.object({
  axis: v.string(),
  benchmark: v.string(),
  params: v.record(v.string(), integer),
  topology: TopologySchema,
});

const ProtocolSchema = v.object({
  timing: v.object({ warmup_rounds: integer, measure_rounds: integer, repetitions: integer }),
  memory: v.object({ warmup_rounds: integer, measure_rounds: integer }),
  comm: v.object({ warmup_rounds: integer }),
});

const TimingSchema = v.object({
  wall_ns_per_node_round: DistributionSchema,
  cpu_ns_per_node_round: v.nullable(DistributionSchema),
  cold_round_ns_per_node: v.number(),
  node_rounds_per_second: v.number(),
  checksum: v.number(),
});

const MemorySchema = v.object({
  peak_rss_mib: v.nullable(v.number()),
  retained_bytes_per_node: v.nullable(v.number()),
  alloc_bytes_per_node_round: v.nullable(v.number()),
});

const CommunicationSchema = v.object({
  wire_format: v.string(),
  export_entries_mean: v.number(),
  export_max_depth: v.nullable(integer),
  packet_bytes_per_node_mean: v.number(),
  delivered_bytes_per_link_mean: v.nullable(v.number()),
  total_bytes_per_round: v.number(),
  anisotropic_ratio: v.pipe(v.number(), v.minValue(0), v.maxValue(1)),
});

const EnvironmentSchema = v.object({
  cpu: v.string(),
  cpus_logical: v.nullable(integer),
  cpu_affinity: v.array(integer),
  memory_gib: v.nullable(v.number()),
  os: v.string(),
  arch: v.string(),
  commit: v.string(),
  in_container: v.boolean(),
});

const RECORD_ENTRIES = {
  run_id: v.string(),
  timestamp_utc: v.pipe(v.string(), v.isoTimestamp()),
  suite: v.string(),
  experiment: ExperimentSchema,
  protocol: ProtocolSchema,
  timing: v.nullable(TimingSchema),
  memory: v.nullable(MemorySchema),
  communication: v.nullable(CommunicationSchema),
  errors: v.record(v.picklist(MEASUREMENT_MODES), v.string()),
  environment: EnvironmentSchema,
};

const RecordV2Schema = v.object({
  schema_version: v.literal(2),
  ...RECORD_ENTRIES,
  target: v.object(TARGET_ENTRIES),
});

const RecordV3Schema = v.object({
  schema_version: v.literal(3),
  ...RECORD_ENTRIES,
  target: v.object({ ...TARGET_ENTRIES, profile: v.nullable(ProfileSchema) }),
});

const MeasurementRecordSchema = v.pipe(
  v.variant('schema_version', [RecordV2Schema, RecordV3Schema]),
  v.transform((record): MeasurementRecord => ({
    ...record,
    target: { profile: null, ...record.target },
  })),
);

export type Distribution = v.InferOutput<typeof DistributionSchema>;
export type ProfileMeta = v.InferOutput<typeof ProfileSchema>;
export type TargetMeta = v.InferOutput<typeof RecordV3Schema>['target'];
export type Runtime = TargetMeta['runtime'];
export type Calculus = TargetMeta['calculus'];
export type Topology = v.InferOutput<typeof TopologySchema>;
export type Experiment = v.InferOutput<typeof ExperimentSchema>;
export type MeasurementMode = (typeof MEASUREMENT_MODES)[number];
/** A validated record of either schema, `target.profile` always present (`null` before v3). */
export type MeasurementRecord = Omit<v.InferOutput<typeof RecordV3Schema>, 'schema_version'> & {
  readonly schema_version: 2 | 3;
};

export type ValidationResult =
  | { readonly ok: true; readonly record: MeasurementRecord }
  | { readonly ok: false; readonly error: string };

/** Validates one parsed JSON value; the error names the offending field as a dot path. */
export function validateRecord(value: unknown): ValidationResult {
  const result = v.safeParse(MeasurementRecordSchema, value, { abortEarly: true });
  if (result.success) return { ok: true, record: result.output };
  const [issue] = result.issues;
  const path = v.getDotPath(issue) ?? '(record)';
  return { ok: false, error: `${path}: ${issue.message}` };
}
