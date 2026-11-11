/** Parsing of results: JSONL files picked or dropped by the user, and the embedded JSON array. */
import { validateRecord, type MeasurementRecord } from './record';

export const EMBEDDED_SOURCE = 'embedded';

export interface ParseIssue {
  readonly source: string;
  /** 1-based line (JSONL) or array item (embedded); 0 when the whole payload is unusable. */
  readonly position: number;
  readonly message: string;
}

export interface ParseOutcome {
  readonly records: MeasurementRecord[];
  readonly issues: ParseIssue[];
}

function parseItems(
  items: ReadonlyArray<{ position: number; parse: () => unknown }>,
  source: string,
): ParseOutcome {
  const records: MeasurementRecord[] = [];
  const issues: ParseIssue[] = [];
  for (const { position, parse } of items) {
    let value: unknown;
    try {
      value = parse();
    } catch (error) {
      issues.push({ source, position, message: `invalid JSON: ${(error as Error).message}` });
      continue;
    }
    const result = validateRecord(value);
    if (result.ok) records.push(result.record);
    else issues.push({ source, position, message: result.error });
  }
  return { records, issues };
}

/** Parses a `.jsonl` results file: one record per line, blank lines ignored. */
export function parseJsonl(text: string, source: string): ParseOutcome {
  const items = text
    .split(/\r?\n/)
    .map((line, index) => ({ line, position: index + 1 }))
    .filter(({ line }) => line.trim() !== '')
    .map(({ line, position }) => ({ position, parse: () => JSON.parse(line) as unknown }));
  return parseItems(items, source);
}

/** Parses the JSON array the orchestrator injects into the page (see `embed.ts`). */
export function parseEmbedded(text: string, source: string = EMBEDDED_SOURCE): ParseOutcome {
  if (text.trim() === '') return { records: [], issues: [] };
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch (error) {
    return {
      records: [],
      issues: [{ source, position: 0, message: `invalid JSON: ${(error as Error).message}` }],
    };
  }
  if (!Array.isArray(payload)) {
    return {
      records: [],
      issues: [{ source, position: 0, message: 'expected a JSON array of records' }],
    };
  }
  return parseItems(
    payload.map((item: unknown, index) => ({ position: index + 1, parse: () => item })),
    source,
  );
}
