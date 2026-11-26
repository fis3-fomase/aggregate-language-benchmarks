import { describe, expect, it } from 'vitest';
import { makeRecord } from '../../test/builders';
import { fixtureRecords, profileRecords } from '../../test/fixtures';
import { CSV_COLUMNS, NA, toCsv } from './csv';

const parseLine = (line: string) => line.split(',');

describe('toCsv', () => {
  const records = fixtureRecords();
  const lines = toCsv(records).trimEnd().split('\r\n');
  const header = parseLine(lines[0] ?? '');
  const column = (row: number, name: string) => parseLine(lines[row] ?? '')[header.indexOf(name)];

  it('writes a header and one line per record', () => {
    expect(header).toEqual(CSV_COLUMNS.map((c) => c.name));
    expect(lines).toHaveLength(records.length + 1);
  });

  it('writes raw values and the interquartile range of distributions', () => {
    const first = records[0];
    expect(column(1, 'target')).toBe(first?.target.id);
    expect(column(1, 'wall_ns_per_node_round')).toBe(
      String(first?.timing?.wall_ns_per_node_round.median),
    );
    expect(column(1, 'wall_ns_per_node_round_q3')).toBe(
      String(first?.timing?.wall_ns_per_node_round.q3),
    );
  });

  it('writes NA where a value is not measurable and keeps the error', () => {
    const jsNode = records.findIndex((r) => r.target.id === 'collektive/js-node') + 1;
    expect(column(jsNode, 'alloc_bytes_per_node_round')).toBe(NA);
    const failed = records.findIndex((r) => r.timing === null) + 1;
    expect(column(failed, 'wall_ns_per_node_round')).toBe(NA);
    expect(lines[failed]).toContain('timing: runner exited with status 137 (out of memory)');
  });

  it('writes the profile, NA for targets without profiles', () => {
    expect(column(1, 'profile')).toBe(NA);
    expect(column(1, 'profile_default')).toBe(NA);
    const profiled = profileRecords();
    const [head = '', ...rows] = toCsv(profiled).trimEnd().split('\r\n');
    const at = (row: number, name: string) =>
      parseLine(rows[row] ?? '')[parseLine(head).indexOf(name)];
    const lowMemory = profiled.findIndex((r) => r.target.profile?.id === 'low-memory-fast');
    expect([at(lowMemory, 'profile'), at(lowMemory, 'profile_default')]).toEqual([
      'low-memory-fast',
      'false',
    ]);
    expect(at(0, 'profile_default')).toBe('true');
  });

  it('quotes cells containing separators, quotes or newlines', () => {
    const odd = makeRecord({ target: { display_name: 'Odd, "quoted"\nname' } });
    expect(toCsv([odd])).toContain('"Odd, ""quoted""\nname"');
  });

  it('encodes params compactly', () => {
    const record = makeRecord({ experiment: { params: { width: 4, depth: 2 } } });
    const [head = '', row = ''] = toCsv([record]).split('\r\n');
    expect(parseLine(row)[parseLine(head).indexOf('params')]).toBe('depth=2;width=4');
  });
});
