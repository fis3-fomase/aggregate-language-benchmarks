/**
 * Injects results into a built page exactly as the orchestrator does (see src/lib/embed.ts).
 *
 *   node scripts/embed-data.ts <page.html> <output.html> <results.jsonl>...
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { injectRecords } from '../src/lib/embed.ts';

export function embedFiles(page: string, output: string, results: readonly string[]): number {
  const records = results.flatMap((file) =>
    readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .filter((line) => line.trim() !== '')
      .map((line) => JSON.parse(line) as unknown),
  );
  writeFileSync(output, injectRecords(readFileSync(page, 'utf8'), records));
  return records.length;
}

if (import.meta.main) {
  const [page, output, ...results] = process.argv.slice(2);
  if (!page || !output || results.length === 0) {
    console.error('usage: node scripts/embed-data.ts <page.html> <output.html> <results.jsonl>...');
    process.exit(2);
  }
  console.log(`embedded ${embedFiles(page, output, results)} records into ${output}`);
}
