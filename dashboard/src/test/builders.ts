import type { Experiment, MeasurementRecord, TargetMeta } from '../lib/record';
import { fixtureObjects } from './fixtures';

const TEMPLATE = fixtureObjects()[0] as unknown as MeasurementRecord;

export interface RecordOverrides {
  readonly run_id?: string;
  readonly timestamp_utc?: string;
  readonly target?: Partial<TargetMeta>;
  readonly experiment?: Partial<Omit<Experiment, 'topology'>> & {
    topology?: Partial<Experiment['topology']>;
  };
  readonly timing?: MeasurementRecord['timing'];
  readonly memory?: MeasurementRecord['memory'];
  readonly communication?: MeasurementRecord['communication'];
  readonly errors?: MeasurementRecord['errors'];
  /** Shortcut: sets the wall-time median (and a tight distribution around it). */
  readonly wall?: number;
}

/** A valid record derived from the fixture, with selected fields replaced. */
export function makeRecord(overrides: RecordOverrides = {}): MeasurementRecord {
  const base = structuredClone(TEMPLATE);
  const target = { ...base.target, ...overrides.target };
  if (overrides.target?.id && !overrides.target.language) {
    const [language = '', backend = ''] = overrides.target.id.split('/');
    Object.assign(target, { language, backend, ...overrides.target });
  }
  const record: MeasurementRecord = {
    ...base,
    run_id: overrides.run_id ?? base.run_id,
    timestamp_utc: overrides.timestamp_utc ?? base.timestamp_utc,
    target,
    experiment: {
      ...base.experiment,
      ...overrides.experiment,
      topology: { ...base.experiment.topology, ...overrides.experiment?.topology },
    },
    timing: overrides.timing === undefined ? base.timing : overrides.timing,
    memory: overrides.memory === undefined ? base.memory : overrides.memory,
    communication:
      overrides.communication === undefined ? base.communication : overrides.communication,
    errors: overrides.errors ?? base.errors,
  };
  if (overrides.wall !== undefined && record.timing) {
    const w = overrides.wall;
    record.timing = {
      ...record.timing,
      wall_ns_per_node_round: {
        median: w,
        mean: w,
        min: w * 0.9,
        max: w * 1.1,
        q1: w * 0.95,
        q3: w * 1.05,
        iqr: w * 0.1,
        p95: w * 1.08,
        samples: [w],
      },
    };
  }
  return record;
}
