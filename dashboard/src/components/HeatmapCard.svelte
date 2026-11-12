<script lang="ts">
  import { targetTitle } from '../charts/adapters';
  import { heatmap, heatmapMinWidth, type HeatCell } from '../charts/heatmap';
  import { heatFill } from '../lib/heat';
  import type { WorkloadMatrix } from '../lib/matrix';
  import { formatReading, type MetricDefinition, type Reading } from '../lib/metrics';
  import type { TargetInfo } from '../lib/targets';
  import { formatRatio } from '../lib/units';
  import { useTheme } from '../state/context';
  import ChartCard from './ChartCard.svelte';
  import PlotHost from './PlotHost.svelte';

  let { matrix, metric }: { matrix: WorkloadMatrix; metric: MetricDefinition } = $props();

  const GEOMEAN = 'geomean';
  const LEGEND_STEPS = 5;
  const theme = useTheme();

  function cell(
    target: TargetInfo,
    column: string,
    reading: Reading,
    vsBest: number | null,
  ): HeatCell {
    const { fill, ink } = heatFill(vsBest, matrix.maxSlowdown, theme.mode);
    const value = reading.kind === 'value' ? formatReading(reading, metric) : 'n/a';
    const detail =
      reading.kind === 'value'
        ? vsBest === null
          ? ''
          : `${formatRatio(vsBest)} vs best`
        : reading.reason;
    return {
      row: target.id,
      column,
      fill,
      ink,
      value,
      ratio: vsBest === null ? '' : formatRatio(vsBest),
      tooltip: `${targetTitle(target)}\n${column}: ${reading.kind === 'value' ? value : `n/a — ${detail}`}${reading.kind === 'value' && detail ? `\n${detail}` : ''}`,
    };
  }

  const columns = $derived([...matrix.columns.map((c) => c.label), GEOMEAN]);
  const rows = $derived(matrix.rows.map((r) => r.target.id));
  const cells = $derived(
    matrix.rows.flatMap((row) => [
      ...row.cells.map((c) => cell(row.target, c.column.label, c.reading, c.vsBest)),
      cell(row.target, GEOMEAN, row.geomean, row.vsBest),
    ]),
  );
  const steps = $derived(
    Array.from({ length: LEGEND_STEPS }, (_, i) => {
      const ratio = matrix.maxSlowdown ** (i / (LEGEND_STEPS - 1));
      return { ratio, fill: heatFill(ratio, matrix.maxSlowdown, theme.mode).fill };
    }),
  );
  const render = (width: number) =>
    heatmap({ cells, rows, columns, width, theme: { mode: theme.mode, tokens: theme.tokens } });
</script>

<ChartCard
  title="{metric.label} per workload"
  subtitle="Each cell prints the median ({metric.unitLabel}) and its slowdown against the best target of the column; colour encodes that slowdown on a log scale. Rows are ranked by the geometric mean."
>
  <div class="scale" aria-label="Colour scale">
    <span class="secondary">Slowdown vs best:</span>
    {#each steps as step (step.ratio)}
      <span class="step"><i style:background={step.fill}></i>{formatRatio(step.ratio)}</span>
    {/each}
    <span class="step"><i class="na"></i>n/a</span>
  </div>
  <PlotHost
    {render}
    minWidth={heatmapMinWidth(rows, columns)}
    label="Heatmap of {metric.label} per target and workload"
  />
</ChartCard>

<style>
  .scale {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 12px;
    font-size: 0.8rem;
    align-items: center;
  }

  .step {
    display: inline-flex;
    gap: 4px;
    align-items: center;
  }

  i {
    display: inline-block;
    width: 22px;
    height: 12px;
    border-radius: 3px;
  }

  i.na {
    background: var(--neutral);
  }
</style>
