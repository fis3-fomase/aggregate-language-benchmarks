import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { fixtureObjects, profileRecords } from '../test/fixtures';
import {
  METRICS,
  METRIC_IDS,
  byReading,
  describeModes,
  formatReading,
  getMetric,
  readMetric,
} from './metrics';
import type { MeasurementRecord } from './record';

const fixture = fixtureObjects() as unknown as MeasurementRecord[];
const byTarget = (id: string) => fixture.find((r) => r.target.id === id) as MeasurementRecord;

describe('metric catalogue', () => {
  it('offers every metric the views compare, with unique ids', () => {
    expect(METRIC_IDS).toEqual([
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
    ]);
    expect(new Set(METRICS.map((m) => m.id)).size).toBe(METRICS.length);
  });

  it('knows which direction is better', () => {
    expect(getMetric('wall').better).toBe('lower');
    expect(getMetric('throughput').better).toBe('higher');
  });
});

describe('readMetric', () => {
  it('reads the median and spread of distributions', () => {
    const record = byTarget('phyelds/cpython');
    const reading = readMetric(record, 'wall');
    const wall = record.timing?.wall_ns_per_node_round;
    expect(reading).toEqual({
      kind: 'value',
      value: wall?.median,
      spread: { q1: wall?.q1, q3: wall?.q3, min: wall?.min, max: wall?.max },
      samples: wall?.samples.length,
    });
  });

  it('reads scalar fields without spread', () => {
    const record = byTarget('phyelds/cpython');
    expect(readMetric(record, 'rss')).toEqual({
      kind: 'value',
      value: record.memory?.peak_rss_mib,
    });
  });

  it('explains null fields as not measurable on the runtime', () => {
    expect(readMetric(byTarget('collektive/js-node'), 'alloc')).toEqual({
      kind: 'missing',
      reason: 'not measurable on Kotlin/JS Node 22',
    });
    const noCpu = makeRecord({ target: { display_name: 'Phyelds (MicroPython Unix)' } });
    noCpu.timing = noCpu.timing && { ...noCpu.timing, cpu_ns_per_node_round: null };
    expect(readMetric(noCpu, 'cpu')).toEqual({
      kind: 'missing',
      reason: 'not measurable on MicroPython Unix',
    });
  });

  it('reports a failed measurement mode with its error', () => {
    const failed = fixture.find((r) => r.timing === null) as MeasurementRecord;
    expect(readMetric(failed, 'wall')).toEqual({
      kind: 'missing',
      reason: 'timing failed: runner exited with status 137 (out of memory)',
    });
  });

  it('reports a mode that does not apply to the profile, with the modes it measures', () => {
    const simulation = profileRecords().find(
      (r) => r.target.profile?.id === 'simulation',
    ) as MeasurementRecord;
    expect(readMetric(simulation, 'packet')).toEqual({
      kind: 'missing',
      reason: 'not applicable to the Simulation profile (timing and memory only)',
    });
    expect(readMetric(simulation, 'wall').kind).toBe('value');
  });

  it('reports a failed mode even when the profile has other modes', () => {
    const failed = profileRecords().find((r) => r.errors.memory) as MeasurementRecord;
    expect(readMetric(failed, 'rss')).toEqual({
      kind: 'missing',
      reason: 'memory failed: runner exited with status 1',
    });
  });

  it('reports a mode that was not run', () => {
    expect(readMetric(makeRecord({ memory: null }), 'rss')).toEqual({
      kind: 'missing',
      reason: 'memory not measured in this run',
    });
  });
});

describe('formatReading', () => {
  it('formats values with the unit and missing values with their reason', () => {
    expect(formatReading({ kind: 'value', value: 4557.37 }, getMetric('wall'))).toBe('4.56 µs');
    expect(
      formatReading({ kind: 'missing', reason: 'not measurable on V8' }, getMetric('alloc')),
    ).toBe('n/a — not measurable on V8');
  });
});

describe('byReading', () => {
  const value = (v: number) => ({ kind: 'value', value: v }) as const;
  const missing = { kind: 'missing', reason: 'x' } as const;

  it('orders values best first and missing readings last', () => {
    const readings = [missing, value(3), value(1), value(2)];
    expect([...readings].sort(byReading('lower'))).toEqual([value(1), value(2), value(3), missing]);
    expect([...readings].sort(byReading('higher'))).toEqual([
      value(3),
      value(2),
      value(1),
      missing,
    ]);
  });
});

describe('describeModes', () => {
  it('names the sections the modes fill', () => {
    expect(describeModes(['timing', 'memory', 'comm'])).toBe('timing, memory, and communication');
    expect(describeModes(['comm'])).toBe('communication');
  });
});
