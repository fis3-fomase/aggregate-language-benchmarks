<script lang="ts">
  import { legendEntries, targetTitle } from '../charts/adapters';
  import { scatterChart } from '../charts/scatter';
  import { formatValue } from '../lib/units';
  import { getMetric, type MetricId } from '../lib/metrics';
  import type { ParetoChart } from '../lib/pareto';
  import type { PointInfo } from '../lib/points';
  import { resolveScale } from '../lib/scale';
  import { seriesStyle } from '../lib/series';
  import { useTheme } from '../state/context';
  import ChartCard from './ChartCard.svelte';
  import MissingNotes from './MissingNotes.svelte';
  import PlotHost from './PlotHost.svelte';

  let { pareto, y, point }: { pareto: ParetoChart; y: MetricId; point: PointInfo } = $props();

  const HEIGHT = 380;
  const theme = useTheme();
  const xMetric = getMetric('wall');
  const yMetric = $derived(getMetric(y));
  const points = $derived(
    pareto.points.map((p) => ({
      id: p.target.id,
      x: p.x,
      y: p.y,
      onFrontier: p.onFrontier,
      style: seriesStyle(p.target, theme.mode),
      tooltip: `${targetTitle(p.target)}\n${xMetric.label}: ${formatValue(p.x, xMetric.unit)}\n${yMetric.label}: ${formatValue(p.y, yMetric.unit)}${p.onFrontier ? '\nOn the Pareto frontier' : ''}`,
    })),
  );
  const frontier = $derived(
    pareto.points
      .filter((p) => p.onFrontier)
      .sort((a, b) => a.x - b.x)
      .map((p) => p.target.id),
  );
  const render = (width: number) =>
    scatterChart({
      points,
      xLabel: `${xMetric.label}, ${xMetric.unitLabel}`,
      xUnit: xMetric.unit,
      xScale: resolveScale(
        points.map((p) => p.x),
        'auto',
      ),
      yLabel: `${yMetric.label}, ${yMetric.unitLabel}`,
      yUnit: yMetric.unit,
      yScale: resolveScale(
        points.map((p) => p.y),
        'auto',
      ),
      height: HEIGHT,
      width,
      theme: { mode: theme.mode, tokens: theme.tokens },
    });
</script>

<ChartCard
  title="Speed vs {yMetric.label} · {point.experiment.benchmark}"
  subtitle="Lower-left is better. The stepped line joins the Pareto frontier: targets that no other target beats on both axes."
  legend={legendEntries(
    pareto.points.map((p) => p.target),
    theme.mode,
  )}
>
  <PlotHost {render} label="Scatter of wall time against {yMetric.label}" />
  {#snippet notes()}
    <p class="frontier">
      <strong>Pareto frontier, fastest first:</strong>
      {frontier.join(' → ') || 'none'}
    </p>
    <MissingNotes notes={pareto.missing.map((m) => ({ id: m.target.id, reason: m.reason }))} />
  {/snippet}
</ChartCard>

<style>
  .frontier {
    font-size: 0.85rem;
    color: var(--ink-secondary);
    margin-bottom: 6px;
  }
</style>
