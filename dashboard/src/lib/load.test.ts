import { describe, expect, it } from 'vitest';
import { fixtureJsonl, fixtureObjects } from '../test/fixtures';
import { parseEmbedded, parseJsonl } from './load';

describe('parseJsonl', () => {
  it('parses every line of a results file', () => {
    const { records, issues } = parseJsonl(fixtureJsonl, 'smoke.jsonl');
    expect(records).toHaveLength(fixtureObjects().length);
    expect(issues).toEqual([]);
  });

  it('skips blank lines and reports bad lines with their 1-based number', () => {
    const [first] = fixtureJsonl.split('\n');
    const text = ['', first, '{not json', '{"schema_version": 1}', ''].join('\n');
    const { records, issues } = parseJsonl(text, 'run.jsonl');
    expect(records).toHaveLength(1);
    expect(issues).toEqual([
      { source: 'run.jsonl', position: 3, message: expect.stringContaining('invalid JSON') },
      { source: 'run.jsonl', position: 4, message: expect.stringContaining('schema_version') },
    ]);
  });

  it('accepts Windows line endings', () => {
    const lines = fixtureJsonl.split('\n').slice(0, 2);
    expect(parseJsonl(lines.join('\r\n'), 'crlf.jsonl').records).toHaveLength(2);
  });
});

describe('parseEmbedded', () => {
  it('parses the JSON array injected by the orchestrator', () => {
    const text = JSON.stringify(fixtureObjects()).replaceAll('</', '<\\/');
    expect(parseEmbedded(text).records).toHaveLength(fixtureObjects().length);
  });

  it('treats the empty placeholder as no data', () => {
    expect(parseEmbedded('[]')).toEqual({ records: [], issues: [] });
    expect(parseEmbedded('  ')).toEqual({ records: [], issues: [] });
  });

  it('reports invalid items by position and a non-array payload as a whole', () => {
    const [valid] = fixtureObjects();
    expect(parseEmbedded(JSON.stringify([valid, { schema_version: 2 }])).issues).toEqual([
      { source: 'embedded', position: 2, message: expect.stringContaining('run_id') },
    ]);
    expect(parseEmbedded('{}').issues).toEqual([
      { source: 'embedded', position: 0, message: expect.stringContaining('JSON array') },
    ]);
  });
});
