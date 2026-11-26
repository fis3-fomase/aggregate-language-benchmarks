/** Search and sort for the Data view's table of records. */
import type { MeasurementRecord } from './record';

export type SortDirection = 'asc' | 'desc';
export type SortValue = string | number | null;

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

function haystack(record: MeasurementRecord): string {
  const { target, experiment } = record;
  const params = Object.entries(experiment.params).map(([k, v]) => `${k}=${v}`);
  return [
    target.id,
    target.display_name,
    target.profile?.id ?? '',
    target.profile?.display_name ?? '',
    target.runtime,
    experiment.axis,
    experiment.benchmark,
    experiment.topology.id,
    record.run_id,
    ...params,
  ]
    .join(' ')
    .toLowerCase();
}

/** Records matching every whitespace-separated term of `query`. */
export function searchRecords(
  records: readonly MeasurementRecord[],
  query: string,
): MeasurementRecord[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [...records];
  return records.filter((record) => {
    const text = haystack(record);
    return terms.every((term) => text.includes(term));
  });
}

/** Stable sort by a key; null keys always sort last. */
export function sortBy<T>(
  items: readonly T[],
  key: (item: T) => SortValue,
  direction: SortDirection,
): T[] {
  const sign = direction === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const [x, y] = [key(a), key(b)];
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    const order =
      typeof x === 'number' && typeof y === 'number'
        ? x - y
        : collator.compare(String(x), String(y));
    return sign * order;
  });
}
