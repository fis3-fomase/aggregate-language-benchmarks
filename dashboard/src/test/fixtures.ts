import { parseJsonl } from '../lib/load';
import type { MeasurementRecord } from '../lib/record';
import raw from './records.jsonl?raw';

/** Raw text of the committed fixture: a slice of a real smoke run plus one failed measurement. */
export const fixtureJsonl: string = raw;

/** Fresh, mutable copies of the fixture records as plain parsed JSON. */
export function fixtureObjects(): Record<string, unknown>[] {
  return raw
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

/** The fixture as validated records. */
export function fixtureRecords(): MeasurementRecord[] {
  return parseJsonl(raw, 'fixture.jsonl').records;
}
