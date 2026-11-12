<script lang="ts">
  import { legendEntries, rankedRows } from '../charts/adapters';
  import { rankedChart } from '../charts/ranked';
  import type { CompareRow } from '../lib/compare';
  import { formatReading, valueOf, type MetricDefinition } from '../lib/metrics';
  import { resolveScale, type ScaleChoice } from '../lib/scale';
  import { formatRatio, formatValue } from '../lib/units';
  import { useTheme } from '../state/context';
  import ChartCard from './ChartCard.svelte';
  import PlotHost from './PlotHost.svelte';

  let {
    title,
    subtitle,
    rows,
    metric,
    scale = 'auto',
    relative = false,
    baseline = null,
    ratioLabel = 'best',
  }: {
    title: string;
    subtitle: string;
    rows: readonly CompareRow[];
    metric: MetricDefinition;
    scale?: ScaleChoice;
    relative?: boolean;
    baseline?: CompareRow | null;
    ratioLabel?: string;
  } = $props();

  const theme = useTheme();
  const baselineValue = $derived(baseline ? valueOf(baseline.reading) : null);
  const chartRows = $derived(
    rankedRows(rows, { metric, mode: theme.mode, relative, baselineValue, ratioLabel }),
  );
  const values = $derived(
    chartRows.flatMap((r) => [r.value, r.low, r.high]).filter((v): v is number => v != null),
  );
  const axisLabel = $derived(
    relative
      ? `Slowdown vs ${ratioLabel} (×, lower is better)`
      : `${metric.label}, ${metric.unitLabel} (${metric.better} is better)`,
  );
  const legend = $derived(
    legendEntries(
      rows.map((r) => r.target),
      theme.mode,
    ),
  );
  const render = (width: number) =>
    rankedChart({
      rows: chartRows,
      unit: relative ? 'ratio' : metric.unit,
      scale: resolveScale(values, scale),
      label: axisLabel,
      reference: relative ? 1 : (baselineValue ?? undefined),
      width,
      theme: { mode: theme.mode, tokens: theme.tokens },
    });
  const spread = (row: CompareRow) =>
    row.reading.kind === 'value' && row.reading.spread ? row.reading.spread : null;
</script>

<ChartCard {title} {subtitle} {legend}>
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
            <td>{row.target.runtimeName}</td>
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
