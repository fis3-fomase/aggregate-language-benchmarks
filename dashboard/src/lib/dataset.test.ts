import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { fixtureJsonl, profilesJsonl } from '../test/fixtures';
import {
  EMPTY_DATASET,
  activeRecords,
  addParsed,
  removeRun,
  summarizeRuns,
  toggleRun,
} from './dataset';
import { parseJsonl } from './load';

const smoke = parseJsonl(fixtureJsonl, 'smoke.jsonl');
const RUN = 'smoke-20261111T171915Z';

const rerun = {
  records: [
    makeRecord({
      run_id: 'rerun',
      timestamp_utc: '2026-11-12T09:00:00Z',
      target: { id: 'phyelds/cpython' },
      wall: 10,
    }),
    makeRecord({
      run_id: 'rerun',
      timestamp_utc: '2026-11-12T09:01:00Z',
      target: { id: 'new/target' },
      wall: 20,
    }),
  ],
  issues: [{ source: 'rerun.jsonl', position: 7, message: 'bad' }],
};

describe('addParsed', () => {
  it('collects records and remembers where each run came from', () => {
    const dataset = addParsed(EMPTY_DATASET, smoke, 'smoke.jsonl');
    expect(dataset.records).toHaveLength(smoke.records.length);
    expect(dataset.sources.get(RUN)).toEqual(['smoke.jsonl']);
  });

  it('ignores records that are already loaded', () => {
    const once = addParsed(EMPTY_DATASET, smoke, 'smoke.jsonl');
    const twice = addParsed(once, smoke, 'copy.jsonl');
    expect(twice.records).toHaveLength(smoke.records.length);
    expect(twice.sources.get(RUN)).toEqual(['smoke.jsonl', 'copy.jsonl']);
  });

  it('keeps parse issues', () => {
    expect(addParsed(EMPTY_DATASET, rerun, 'rerun.jsonl').issues).toEqual(rerun.issues);
  });
});

describe('summarizeRuns', () => {
  it('summarises runs newest first', () => {
    const dataset = addParsed(addParsed(EMPTY_DATASET, smoke, 'smoke.jsonl'), rerun, 'rerun.jsonl');
    const [latest, older] = summarizeRuns(dataset);
    expect(latest).toMatchObject({
      runId: 'rerun',
      records: 2,
      targets: 2,
      sources: ['rerun.jsonl'],
      startedAt: '2026-11-12T09:00:00Z',
      endedAt: '2026-11-12T09:01:00Z',
    });
    expect(older).toMatchObject({
      runId: RUN,
      suite: 'smoke',
      records: smoke.records.length,
      targets: 5,
    });
  });
});

describe('removeRun', () => {
  it('drops the records and sources of one run', () => {
    const dataset = removeRun(
      addParsed(addParsed(EMPTY_DATASET, smoke, 'smoke.jsonl'), rerun, 'r.jsonl'),
      RUN,
    );
    expect(dataset.records.map((r) => r.run_id)).toEqual(['rerun', 'rerun']);
    expect([...dataset.sources.keys()]).toEqual(['rerun']);
  });
});

describe('activeRecords', () => {
  const dataset = addParsed(addParsed(EMPTY_DATASET, smoke, 'smoke.jsonl'), rerun, 'rerun.jsonl');

  it('keeps the newest measurement of each target and experiment point', () => {
    const { records, shadowed } = activeRecords(dataset, null);
    expect(records).toHaveLength(smoke.records.length + 1);
    expect(shadowed).toBe(1);
    const cpythonNoop = records.filter(
      (r) => r.target.id === 'phyelds/cpython' && r.experiment.benchmark === 'noop',
    );
    expect(cpythonNoop.map((r) => r.run_id)).toEqual(['rerun']);
  });

  it('keeps every profile and lets the default profile supersede older records', () => {
    const profiled = parseJsonl(profilesJsonl, 'profiles.jsonl');
    const older = {
      records: profiled.records
        .filter((r) => r.target.profile?.default)
        .map((r) => ({
          ...r,
          schema_version: 2 as const,
          run_id: 'before-profiles',
          timestamp_utc: '2026-11-01T00:00:00Z',
          target: { ...r.target, profile: null },
        })),
      issues: [],
    };
    const mixed = addParsed(addParsed(EMPTY_DATASET, older, 'old.jsonl'), profiled, 'new.jsonl');
    const { records, shadowed } = activeRecords(mixed, null);
    expect(records).toHaveLength(profiled.records.length);
    expect(shadowed).toBe(older.records.length);
    expect(new Set(records.map((r) => r.run_id))).toEqual(new Set(['smoke-20261126T150000Z']));
  });

  it('only considers the chosen runs', () => {
    const { records, shadowed } = activeRecords(dataset, [RUN]);
    expect(records).toHaveLength(smoke.records.length);
    expect(shadowed).toBe(0);
  });
});

describe('toggleRun', () => {
  const runs = ['a', 'b', 'c'];

  it('deactivates one run out of all', () => {
    expect(toggleRun(null, runs, 'b', false)).toEqual(['a', 'c']);
  });

  it('returns null once every run is active again', () => {
    expect(toggleRun(['a', 'c'], runs, 'b', true)).toBeNull();
  });
});
