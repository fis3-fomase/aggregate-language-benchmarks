<script lang="ts">
  import type { Snippet } from 'svelte';
  import { targetTitle } from '../charts/adapters';
  import { heatmap, heatmapMinWidth, type HeatCell } from '../charts/heatmap';
  import { ratioFill } from '../lib/heat';
  import { formatReading, type MetricDefinition, type Reading } from '../lib/metrics';
  import type { ProfileMatrix } from '../lib/profiles';
  import type { TargetInfo } from '../lib/targets';
  import { formatRatio } from '../lib/units';
  import { useTheme } from '../state/context';
  import ChartCard from './ChartCard.svelte';
  import PlotHost from './PlotHost.svelte';

  let {
    matrix,
    metric,
    columnsLabel,
    controls,
  }: {
    matrix: ProfileMatrix;
    metric: MetricDefinition;
    /** What the columns are, e.g. `Call depth D`. */
    columnsLabel: string;
    controls?: Snippet;
  } = $props();

  const GEOMEAN = 'geomean';
  /** Legend positions on the log scale, from the best ratio shown to the worst. */
  const LEGEND_POSITIONS = [-1, -0.5, 0, 0.5, 1] as const;
  const theme = useTheme();

  function cell(
    target: TargetInfo,
    column: string,
    reading: Reading,
    vsDefault: number | null,
  ): HeatCell {
    const { fill, ink } = ratioFill(vsDefault, matrix.span, theme.mode);
    const ratio = vsDefault === null ? '' : formatRatio(vsDefault);
    const value = reading.kind === 'value' ? formatReading(reading, metric) : 'n/a';
    const detail = reading.kind === 'value' ? (ratio ? `\n${ratio} vs default` : '') : '';
    return {
      row: target.shortName,
      column,
      fill,
      ink,
      value,
      ratio,
      tooltip: `${targetTitle(target)}\n${columnsLabel} ${column}: ${formatReading(reading, metric)}${detail}`,
    };
  }

  function meanCell(target: TargetInfo, geomean: number | null): HeatCell {
    const { fill, ink } = ratioFill(geomean, matrix.span, theme.mode);
    const value = geomean === null ? 'n/a' : formatRatio(geomean);
    return {
      row: target.shortName,
      column: GEOMEAN,
      fill,
      ink,
      value,
      ratio: '',
      tooltip: `${targetTitle(target)}\ngeometric mean of the ratios: ${geomean === null ? 'n/a — a column has no ratio' : value}`,
    };
  }

  const columns = $derived([...matrix.columns.map((c) => c.label), GEOMEAN]);
  const rows = $derived(matrix.rows.map((r) => r.target.shortName));
  const cells = $derived(
    matrix.rows.flatMap((row) => [
      ...row.cells.map((c) => cell(row.target, c.column.label, c.reading, c.vsDefault)),
      meanCell(row.target, row.geomean),
    ]),
  );
  const steps = $derived(
    LEGEND_POSITIONS.map((position) => {
      const ratio = matrix.span ** position;
      return { ratio, fill: ratioFill(ratio, matrix.span, theme.mode).fill };
    }),
  );
  const render = (width: number) =>
    heatmap({ cells, rows, columns, width, theme: { mode: theme.mode, tokens: theme.tokens } });
</script>

<ChartCard
  title="{metric.label} against the default profile"
  subtitle="Each cell prints the median ({metric.unitLabel}) and its ratio to the default profile of the same backend; above 1× is worse, whether {metric.better} values are better or not. Blue cells beat the default and red ones fall behind, on a log scale. Columns: {columnsLabel}; the last one is the geometric mean of the ratios."
  {controls}
>
  <div class="scale" aria-label="Colour scale">
    <span class="secondary">Ratio to default:</span>
    {#each steps as step (step.ratio)}
      <span class="step"><i style:background={step.fill}></i>{formatRatio(step.ratio)}</span>
    {/each}
    <span class="step"><i class="na"></i>n/a</span>
    <span class="secondary">· blue = better, red = worse</span>
  </div>
  {#if rows.length > 0 && matrix.columns.length > 0}
    <PlotHost
      {render}
      minWidth={heatmapMinWidth(rows, columns)}
      label="Heatmap of the {metric.label} ratio of each profile to the default profile"
    />
  {:else}
    <p class="muted">No measurement of these profiles on the chosen columns.</p>
  {/if}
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
