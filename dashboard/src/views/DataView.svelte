<script lang="ts">
  import { downloadBlob } from '../charts/exportImage';
  import { compareTargets } from '../lib/compare';
  import { toCsv } from '../lib/export/csv';
  import { comparisonToLatex } from '../lib/export/latex';
  import { METRICS, formatReading, getMetric, readMetric, valueOf } from '../lib/metrics';
  import type { MeasurementRecord } from '../lib/record';
  import { searchRecords, sortBy, type SortDirection, type SortValue } from '../lib/table';
  import { profileInfo, profileLabel } from '../lib/targets';
  import { useApp } from '../state/context';

  interface Column {
    readonly id: string;
    readonly label: string;
    readonly numeric: boolean;
    readonly sortValue: (r: MeasurementRecord) => SortValue;
    readonly text: (r: MeasurementRecord) => string;
  }

  const PAGE_SIZE = 200;
  const PROFILE_COLUMN = 'profile';
  const app = useApp();
  /** The record's own profile: records that predate profiles have none. */
  const profileName = ({ target }: MeasurementRecord) =>
    target.profile ? profileLabel(profileInfo(target.profile)) : '';
  const params = (r: MeasurementRecord) =>
    Object.entries(r.experiment.params)
      .map(([k, v]) => `${k}=${v}`)
      .join(' ');
  const text = (
    id: string,
    label: string,
    value: (r: MeasurementRecord) => string | number,
    numeric = false,
  ): Column => ({
    id,
    label,
    numeric,
    sortValue: value,
    text: (r) => String(value(r)),
  });
  const COLUMNS: readonly Column[] = [
    text('target', 'Target', (r) => r.target.id),
    text(PROFILE_COLUMN, 'Profile', profileName),
    text('axis', 'Axis', (r) => r.experiment.axis),
    text('benchmark', 'Benchmark', (r) => r.experiment.benchmark),
    text('params', 'Params', params),
    text('nodes', 'N', (r) => r.experiment.topology.nodes, true),
    text('degree', 'k', (r) => r.experiment.topology.nominal_degree, true),
    ...METRICS.map((m): Column => ({
      id: m.id,
      label: `${m.label} (${m.unitLabel})`,
      numeric: true,
      sortValue: (r) => valueOf(readMetric(r, m.id)),
      text: (r) => formatReading(readMetric(r, m.id), m),
    })),
    text('run', 'Run', (r) => r.run_id),
  ];

  let sortColumn = $state('target');
  let direction = $state<SortDirection>('asc');
  let limit = $state(PAGE_SIZE);
  let copied = $state(false);

  /** The profile column only when some loaded record has a profile. */
  const columns = $derived(
    app.catalogue.targets.some((t) => t.profile)
      ? COLUMNS
      : COLUMNS.filter((c) => c.id !== PROFILE_COLUMN),
  );
  const found = $derived(searchRecords(app.active.records, app.url.query));
  const sorted = $derived.by(() => {
    const column = columns.find((c) => c.id === sortColumn) ?? columns[0];
    return column ? sortBy(found, column.sortValue, direction) : found;
  });
  const point = $derived(
    app.index.points.find((p) => p.key === app.url.point) ?? app.headlinePoint,
  );
  const latex = $derived.by(() => {
    if (!point) return '';
    const comparison = compareTargets({
      index: app.index,
      catalogue: app.catalogue,
      pointKey: point.key,
      metric: app.url.metric,
      targetIds: app.selection,
      baselineId: app.url.baseline,
    });
    return comparisonToLatex({
      comparison,
      metric: getMetric(app.url.metric),
      point,
    });
  });

  function sort(id: string) {
    direction = sortColumn === id && direction === 'asc' ? 'desc' : 'asc';
    sortColumn = id;
  }

  async function copyLatex() {
    await navigator.clipboard.writeText(latex);
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }
</script>

<div class="stack">
  <section class="card stack" aria-labelledby="records-heading">
    <div class="head">
      <h2 id="records-heading">All measurements</h2>
      <div class="controls">
        <input
          type="search"
          placeholder="Filter: target, benchmark, axis, depth=16…"
          aria-label="Filter measurements"
          value={app.url.query}
          oninput={(e) => app.update({ query: e.currentTarget.value })}
        />
        <button
          type="button"
          onclick={() =>
            downloadBlob(
              new Blob([toCsv(sorted)], { type: 'text/csv' }),
              'aggbench-measurements.csv',
            )}>Download CSV ({sorted.length})</button
        >
      </div>
    </div>
    <p class="muted count">
      {sorted.length} of {app.active.records.length} measurements. Missing values read “n/a”; hover them
      for the reason. CSV writes them as <code>NA</code>.
    </p>
    <div class="table-scroll records">
      <table class="data">
        <thead>
          <tr>
            {#each columns as column (column.id)}
              <th
                class:num={column.numeric}
                aria-sort={sortColumn === column.id
                  ? direction === 'asc'
                    ? 'ascending'
                    : 'descending'
                  : 'none'}
              >
                <button type="button" class="sort" onclick={() => sort(column.id)}>
                  {column.label}{sortColumn === column.id
                    ? direction === 'asc'
                      ? ' ▲'
                      : ' ▼'
                    : ''}
                </button>
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each sorted.slice(0, limit) as record, i (i)}
            <tr>
              {#each columns as column (column.id)}
                {@const value = column.text(record)}
                {@const missing = value.startsWith('n/a')}
                <td
                  class:num={column.numeric && !missing}
                  class:na={missing}
                  title={missing ? value : undefined}
                >
                  {missing ? 'n/a' : value}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    {#if sorted.length > limit}
      <button type="button" onclick={() => (limit = sorted.length)}
        >Show all {sorted.length} rows</button
      >
    {/if}
  </section>

  <section class="card stack" aria-labelledby="latex-heading">
    <div class="head">
      <h2 id="latex-heading">LaTeX table of the Compare selection</h2>
      <div class="controls">
        <button type="button" onclick={copyLatex}>{copied ? 'Copied' : 'Copy'}</button>
        <button
          type="button"
          onclick={() =>
            downloadBlob(new Blob([latex], { type: 'application/x-tex' }), 'aggbench-compare.tex')}
          >Download .tex</button
        >
      </div>
    </div>
    <p class="muted count">
      booktabs table for the benchmark, metric, baseline and targets chosen in Compare.
    </p>
    <pre>{latex}</pre>
  </section>
</div>

<style>
  .head,
  .head .controls {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 8px 16px;
  }

  input[type='search'] {
    flex: 0 1 320px;
    min-width: 0;
  }

  .count {
    font-size: 0.85rem;
  }

  h2 {
    font-family: var(--serif);
    font-size: 1.65rem;
    font-weight: 400;
    letter-spacing: -0.025em;
  }

  .records {
    max-height: 560px;
  }

  .records td {
    white-space: nowrap;
  }

  th {
    padding: 0;
  }

  .sort {
    border: none;
    background: none;
    font-weight: 600;
    color: inherit;
    padding: 6px 10px;
    width: 100%;
    text-align: inherit;
    white-space: nowrap;
  }

  pre {
    margin: 0;
    padding: 12px;
    background: var(--page);
    border: 1px solid var(--border);
    border-radius: 6px;
    overflow-x: auto;
    font-size: 0.8rem;
  }
</style>
