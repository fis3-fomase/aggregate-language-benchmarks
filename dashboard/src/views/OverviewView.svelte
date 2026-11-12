<script lang="ts">
  import HeatmapCard from '../components/HeatmapCard.svelte';
  import KpiTiles from '../components/KpiTiles.svelte';
  import ParetoCard from '../components/ParetoCard.svelte';
  import RankedCard from '../components/RankedCard.svelte';
  import SelectField from '../components/SelectField.svelte';
  import type { CompareRow } from '../lib/compare';
  import { overviewKpis } from '../lib/kpis';
  import { workloadMatrix } from '../lib/matrix';
  import { getMetric } from '../lib/metrics';
  import { paretoPoints } from '../lib/pareto';
  import { useApp } from '../state/context';
  import { METRIC_OPTIONS } from './options';

  const app = useApp();
  const metric = $derived(getMetric(app.url.overviewMetric));
  const query = $derived({ index: app.index, catalogue: app.catalogue, targetIds: app.selection });
  const matrix = $derived(workloadMatrix({ ...query, metric: metric.id }));
  const ranking = $derived(
    matrix.rows.map((r): CompareRow => ({
      target: r.target,
      reading: r.geomean,
      vsBest: r.vsBest,
      vsBaseline: r.vsBest,
    })),
  );
  const kpis = $derived(
    overviewKpis({ ...query, records: app.active.records, point: app.headlinePoint }),
  );
  const point = $derived(app.headlinePoint);
  const pareto = $derived(
    point
      ? paretoPoints({ ...query, pointKey: point.key, x: 'wall', y: app.url.paretoMetric })
      : null,
  );
</script>

<div class="stack">
  <KpiTiles {kpis} />
  <div class="controls card" role="group" aria-label="Overview settings">
    <SelectField
      label="Matrix and ranking metric"
      value={metric.id}
      options={METRIC_OPTIONS}
      onchange={(id) => app.update({ overviewMetric: id })}
    />
    <SelectField
      label="Frontier: consumption metric"
      value={app.url.paretoMetric}
      options={METRIC_OPTIONS.filter((o) => o.value !== 'wall')}
      onchange={(id) => app.update({ paretoMetric: id })}
    />
  </div>
  {#if pareto && point}
    <ParetoCard {pareto} y={app.url.paretoMetric} {point} />
  {/if}
  {#if matrix.columns.length > 0}
    <RankedCard
      title="Geometric-mean ranking · {metric.label}"
      subtitle="Geometric mean of the medians over the canonical workloads; targets missing a workload have no mean. Each row reads mean · slowdown vs best."
      rows={ranking}
      {metric}
    />
    <details class="workloads">
      <summary>
        <span>Detailed workload matrix</span>
        <span class="secondary"
          >{matrix.rows.length} targets × {matrix.columns.length} workloads</span
        >
      </summary>
      <HeatmapCard {matrix} {metric} />
    </details>
  {:else}
    <p class="card muted">The loaded runs contain no canonical workloads.</p>
  {/if}
</div>

<style>
  summary {
    padding: 16px 20px;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    cursor: pointer;
    font-weight: 500;
  }

  summary .secondary {
    font-size: 0.85rem;
    font-weight: 400;
    margin-left: 12px;
  }

  .workloads[open] summary {
    margin-bottom: 16px;
  }
</style>
