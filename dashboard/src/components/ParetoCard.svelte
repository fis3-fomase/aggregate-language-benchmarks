<script lang="ts">
  import { legendEntries, targetTitle } from '../charts/adapters';
  import { scatterChart } from '../charts/scatter';
  import { formatValue } from '../lib/units';
  import { getMetric, type MetricId } from '../lib/metrics';
  import type { ParetoChart } from '../lib/pareto';
  import type { PointInfo } from '../lib/points';
  import { resolveScale } from '../lib/scale';
  import { seriesStyle } from '../lib/series';
  import { useApp, useTheme } from '../state/context';
  import ChartCard from './ChartCard.svelte';
  import MissingNotes from './MissingNotes.svelte';
  import PlotHost from './PlotHost.svelte';
  import Segmented from './Segmented.svelte';
  import SeriesKey from './SeriesKey.svelte';

  let { pareto, y, point }: { pareto: ParetoChart; y: MetricId; point: PointInfo } = $props();

  const HEIGHT = 460;
  const app = useApp();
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
  const frontier = $derived(pareto.points.filter((p) => p.onFrontier).sort((a, b) => a.x - b.x));
  const visible = $derived(app.url.frontierOnly ? points.filter((p) => p.onFrontier) : points);
  const render = (width: number) =>
    scatterChart({
      points: visible,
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
  subtitle="Lower-left is better. The purple line and outlined markers highlight the Pareto frontier: no other target improves one metric without worsening the other."
  legend={legendEntries(
    pareto.points.map((p) => p.target),
    theme.mode,
  )}
  collapseLegend
>
  {#snippet controls()}
    <div class="chart-controls">
      <Segmented
        label="Show targets"
        value={app.url.frontierOnly ? 'frontier' : 'all'}
        options={[
          { value: 'all', label: 'All targets' },
          { value: 'frontier', label: 'Pareto frontier only' },
        ]}
        onchange={(value) => app.update({ frontierOnly: value === 'frontier' })}
      />
      <span class="frontier-key"><i></i>Pareto frontier · {frontier.length} targets</span>
      <span class="secondary">↙ Lower is better</span>
    </div>
  {/snippet}
  {#if visible.length > 0}
    <PlotHost
      {render}
      label="Scatter of wall time against {yMetric.label}; purple = Pareto frontier"
    />
  {:else}
    <p class="muted">No selected targets have both measurements at this point.</p>
  {/if}
  {#snippet notes()}
    {#if frontier.length > 0}
      <div class="frontier">
        <h4>Optimal trade-offs <span class="secondary">· fastest first</span></h4>
        <ul>
          {#each frontier as p (p.target.id)}
            <li>
              <span
                ><SeriesKey style={seriesStyle(p.target, theme.mode)} /><strong
                  >{p.target.id}</strong
                ></span
              >
              <span class="secondary"
                >{formatValue(p.x, xMetric.unit)} · {formatValue(p.y, yMetric.unit)}</span
              >
            </li>
          {/each}
        </ul>
      </div>
    {/if}
    <MissingNotes notes={pareto.missing.map((m) => ({ id: m.target.id, reason: m.reason }))} />
  {/snippet}
  {#snippet table()}
    <table class="data">
      <thead>
        <tr>
          <th>Target</th>
          <th class="num">{xMetric.label}</th>
          <th class="num">{yMetric.label}</th>
          <th>Position</th>
        </tr>
      </thead>
      <tbody>
        {#each pareto.points as p (p.target.id)}
          <tr>
            <td><code>{p.target.id}</code></td>
            <td class="num">{formatValue(p.x, xMetric.unit)}</td>
            <td class="num">{formatValue(p.y, yMetric.unit)}</td>
            <td>{p.onFrontier ? 'Pareto frontier' : 'Dominated'}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/snippet}
</ChartCard>

<style>
  .chart-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 16px 24px;
    font-size: 0.85rem;
  }

  .frontier-key {
    display: inline-flex;
    gap: 8px;
    align-items: center;
    padding-bottom: 8px;
    color: var(--accent);
    font-weight: 600;
  }

  .chart-controls > .secondary {
    padding-bottom: 8px;
  }

  i {
    width: 24px;
    border-top: 3px solid var(--accent);
  }

  .frontier {
    border-top: 1px solid var(--border);
    padding-top: 16px;
    margin-bottom: 12px;
  }

  h4 {
    margin: 0 0 12px;
    font-size: 0.85rem;
    font-weight: 600;
  }

  h4 span {
    font-weight: 400;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
    gap: 12px;
  }

  li {
    display: grid;
    gap: 6px;
    padding: 12px;
    background: var(--neutral);
    border-radius: 6px;
    font-size: 0.85rem;
  }

  li span:first-child {
    display: flex;
    gap: 8px;
    align-items: center;
    overflow-wrap: anywhere;
  }

  li strong {
    min-width: 0;
  }

  li .secondary {
    font-variant-numeric: tabular-nums;
    color: var(--ink-secondary);
    margin-bottom: 6px;
  }
</style>
