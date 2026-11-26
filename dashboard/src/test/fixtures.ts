import { parseJsonl } from '../lib/load';
import type { MeasurementRecord } from '../lib/record';
import raw from './records.jsonl?raw';
import rawProfiles from './records-v3.jsonl?raw';

/** Raw text of the committed fixture: a slice of a real smoke run plus one failed measurement. */
export const fixtureJsonl: string = raw;

/**
 * Raw text of the schema-3 fixture: Collektive (JVM, Kotlin/JS) in three profiles, Phyelds
 * (CPython) in two, FCPP without profiles; the Simulation profile has no `comm` mode, and one
 * memory measurement failed.
 */
export const profilesJsonl: string = rawProfiles;

const objectsOf = (text: string): Record<string, unknown>[] =>
  text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Record<string, unknown>);

/** Fresh, mutable copies of the fixture records as plain parsed JSON. */
export const fixtureObjects = (): Record<string, unknown>[] => objectsOf(raw);

/** Fresh, mutable copies of the schema-3 fixture records as plain parsed JSON. */
export const profileObjects = (): Record<string, unknown>[] => objectsOf(rawProfiles);

/** The fixture as validated records. */
export function fixtureRecords(): MeasurementRecord[] {
  return parseJsonl(raw, 'fixture.jsonl').records;
}

/** The schema-3 fixture as validated records. */
export function profileRecords(): MeasurementRecord[] {
  return parseJsonl(rawProfiles, 'profiles.jsonl').records;
}
