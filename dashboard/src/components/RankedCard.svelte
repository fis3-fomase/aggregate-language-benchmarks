<script lang="ts">
  import { rankedRows, type SeriesLabel } from '../charts/adapters';
  import { rankedChart } from '../charts/ranked';
  import type { CompareRow } from '../lib/compare';
  import { formatReading, valueOf, type MetricDefinition } from '../lib/metrics';
  import { resolveScale, type ScaleChoice } from '../lib/scale';
  import { formatRatio, formatValue } from '../lib/units';
  import type { RankedStyle } from '../lib/urlState';
  import { useApp, useTheme } from '../state/context';
  import ChartCard from './ChartCard.svelte';
  import PlotHost from './PlotHost.svelte';
  import Segmented from './Segmented.svelte';

  let {
    title,
    subtitle,
    rows,
    metric,
    scale = 'auto',
    relative = false,
    baseline = null,
    ratioLabel = 'best',
    label,
  }: {
    title: string;
    subtitle: string;
    rows: readonly CompareRow[];
    metric: MetricDefinition;
    scale?: ScaleChoice;
    relative?: boolean;
    baseline?: CompareRow | null;
    ratioLabel?: string;
    /** Row labels; series ids by default. */
    label?: SeriesLabel;
  } = $props();

  const app = useApp();
  const theme = useTheme();
  const display = $derived(scale === 'log' ? 'dots' : app.url.rankedStyle);
  const baselineValue = $derived(baseline ? valueOf(baseline.reading) : null);
  const chartRows = $derived(
    rankedRows(rows, { metric, mode: theme.mode, relative, baselineValue, ratioLabel, label }),
  );
  const values = $derived(
    chartRows.flatMap((r) => [r.value, r.low, r.high]).filter((v): v is number => v != null),
  );
  const chartScale = $derived(display === 'bars' ? 'linear' : resolveScale(values, scale));
  const axisLabel = $derived(
    relative ? `Slowdown vs ${ratioLabel} (×)` : `${metric.label} (${metric.unitLabel})`,
  );
  const render = (width: number) =>
    rankedChart({
      rows: chartRows,
      unit: relative ? 'ratio' : metric.unit,
      scale: chartScale,
      display,
      label: axisLabel,
      reference: relative ? 1 : (baselineValue ?? undefined),
      width,
      theme: { mode: theme.mode, tokens: theme.tokens },
    });
  const spread = (row: CompareRow) =>
    row.reading.kind === 'value' && row.reading.spread ? row.reading.spread : null;

  function setDisplay(value: RankedStyle) {
    app.update({
      rankedStyle: value,
      ...(value === 'bars' && scale === 'log' ? { valueScale: 'linear' } : {}),
    });
  }
</script>

<!-- Every row is labelled with its target, so the chart needs no colour legend. -->
<ChartCard {title} {subtitle}>
  {#snippet controls()}
    <div class="chart-controls">
      <Segmented
        label="Chart"
        value={display}
        options={[
          { value: 'bars', label: 'Bars' },
          { value: 'dots', label: 'Dots' },
        ]}
        onchange={setDisplay}
      />
      <p class="secondary">
        {display === 'bars'
          ? 'Bars start at zero. Use dots to compare values on a log scale.'
          : `${chartScale === 'linear' ? 'Linear' : chartScale === 'log' ? 'Logarithmic' : 'Symmetric log'} scale. Whiskers show the interquartile range.`}
      </p>
    </div>
  {/snippet}
  {#if rows.length === 0}
    <p class="muted">No targets selected.</p>
  {:else}
    <PlotHost {render} label="{title}: {axisLabel}" />
  {/if}
  {#snippet table()}
    <table class="data">
      <thead>
        <tr>
          <th>Target</th>
          <th>Runtime</th>
          <th class="num">Median</th>
          <th class="num">q1</th>
          <th class="num">q3</th>
          <th class="num">vs {ratioLabel}</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as row (row.target.id)}
          {@const q = spread(row)}
          <tr>
            <td><code>{row.target.id}</code></td>
            <td>{row.target.shortName}</td>
            {#if row.reading.kind === 'value'}
              <td class="num">{formatReading(row.reading, metric)}</td>
              <td class="num">{q ? formatValue(q.q1, metric.unit) : '—'}</td>
              <td class="num">{q ? formatValue(q.q3, metric.unit) : '—'}</td>
              <td class="num">{row.vsBaseline === null ? '—' : formatRatio(row.vsBaseline)}</td>
            {:else}
              <td class="na" colspan="4">n/a — {row.reading.reason}</td>
            {/if}
          </tr>
        {/each}
      </tbody>
    </table>
  {/snippet}
</ChartCard>

<style>
  .chart-controls {
    display: flex;
    align-items: flex-end;
    flex-wrap: wrap;
    gap: 12px 20px;
  }

  .chart-controls p {
    font-size: 0.8rem;
    padding-bottom: 8px;
  }
</style>
