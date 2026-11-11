/**
 * The data-injection contract shared with the Python orchestrator.
 *
 * The built page contains exactly one `<script type="application/json" id="aggbench-data">`
 * element whose text is a JSON array of measurement records (`[]` when empty). Injecting data
 * means replacing that text with the records serialised as JSON, with every `</` written as `<\/`
 * so that no string can close the script element early. This module has no imports so that Node
 * scripts can use it directly.
 */
export const EMBEDDED_DATA_ID = 'aggbench-data';

const DATA_ELEMENT = new RegExp(
  `(<script type="application/json" id="${EMBEDDED_DATA_ID}">)([\\s\\S]*?)(</script>)`,
  'g',
);

/** Serialises records as the text of the data element. */
export function serializeRecords(records: readonly unknown[]): string {
  return JSON.stringify(records).replaceAll('</', '<\\/');
}

/** Returns `html` with the data element's text replaced by `records`. */
export function injectRecords(html: string, records: readonly unknown[]): string {
  const matches = html.match(DATA_ELEMENT) ?? [];
  if (matches.length !== 1) {
    throw new Error(`expected exactly one #${EMBEDDED_DATA_ID} element, found ${matches.length}`);
  }
  const payload = serializeRecords(records);
  return html.replace(
    DATA_ELEMENT,
    (_, open: string, _old: string, close: string) => open + payload + close,
  );
}
