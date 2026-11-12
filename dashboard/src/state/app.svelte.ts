/** Application state: loaded data, derived indexes, and the URL-backed view state. */
import {
  EMPTY_DATASET,
  activeRecords,
  addParsed,
  removeRun,
  summarizeRuns,
  toggleRun,
  type Dataset,
} from '../lib/dataset';
import { EMBEDDED_DATA_ID } from '../lib/embed';
import { parseEmbedded, parseJsonl, type ParseOutcome } from '../lib/load';
import { defaultPoint, indexRecords, type PointInfo } from '../lib/points';
import { encodeSelection, resolveSelection } from '../lib/selection';
import { buildCatalogue } from '../lib/targets';
import { decodeState, encodeState, type UrlState } from '../lib/urlState';

const JSON_ARRAY_START = /^\s*\[/;

function parseFile(text: string, name: string): ParseOutcome {
  return JSON_ARRAY_START.test(text) ? parseEmbedded(text, name) : parseJsonl(text, name);
}

export class AppStore {
  dataset = $state.raw<Dataset>(EMPTY_DATASET);
  url = $state.raw<UrlState>(decodeState(location.hash));

  readonly runs = $derived(summarizeRuns(this.dataset));
  readonly active = $derived(activeRecords(this.dataset, this.url.runs));
  /** Built from every loaded record so series styles never change when runs are toggled. */
  readonly catalogue = $derived(buildCatalogue(this.dataset.records));
  readonly index = $derived(indexRecords(this.active.records));
  readonly selection: ReadonlySet<string> = $derived(
    resolveSelection(this.url.targets, this.catalogue),
  );
  readonly headlinePoint: PointInfo | null = $derived(defaultPoint(this.index));

  update(patch: Partial<UrlState>): void {
    this.url = { ...this.url, ...patch };
  }

  setSelection(selection: ReadonlySet<string>): void {
    this.update({ targets: encodeSelection(selection, this.catalogue) });
  }

  setRunActive(runId: string, active: boolean): void {
    const runIds = this.runs.map((r) => r.runId);
    this.update({ runs: toggleRun(this.url.runs, runIds, runId, active) });
  }

  isRunActive(runId: string): boolean {
    return this.url.runs?.includes(runId) ?? true;
  }

  loadEmbedded(document: Document): void {
    const text = document.getElementById(EMBEDDED_DATA_ID)?.textContent ?? '';
    this.dataset = addParsed(this.dataset, parseEmbedded(text), 'embedded');
  }

  async loadFiles(files: Iterable<File>): Promise<void> {
    for (const file of files) {
      this.dataset = addParsed(this.dataset, parseFile(await file.text(), file.name), file.name);
    }
  }

  removeRun(runId: string): void {
    this.dataset = removeRun(this.dataset, runId);
    if (this.url.runs) this.update({ runs: this.url.runs.filter((id) => id !== runId) });
  }

  clear(): void {
    this.dataset = EMPTY_DATASET;
    this.update({ runs: null });
  }

  /** Keeps the URL hash in sync with the view state (call from a root effect). */
  syncHash(): void {
    const hash = encodeState(this.url);
    if (location.hash.replace(/^#/, '') !== hash)
      history.replaceState(null, '', hash ? `#${hash}` : location.pathname);
  }

  readHash(): void {
    this.url = decodeState(location.hash);
  }
}
