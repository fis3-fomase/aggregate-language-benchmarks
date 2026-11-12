<script lang="ts">
  import LineCard from '../components/LineCard.svelte';
  import Segmented from '../components/Segmented.svelte';
  import SelectField from '../components/SelectField.svelte';
  import { axisLabel } from '../lib/experiment';
  import { getMetric } from '../lib/metrics';
  import { benchmarksOn, scalingAxes, scalingSeries } from '../lib/scaling';
  import { useApp } from '../state/context';
  import { METRIC_OPTIONS, SCALE_OPTIONS } from './options';

  const app = useApp();
  const axes = $derived(scalingAxes(app.index));
  const axis = $derived(axes.find((a) => a === app.url.axis) ?? axes[0] ?? '');
  const benchmarks = $derived(benchmarksOn(app.index, axis));
  const benchmark = $derived(benchmarks.find((b) => b === app.url.sweep) ?? benchmarks[0] ?? '');
  const metric = $derived(getMetric(app.url.scalingMetric));
  const scaling = $derived(
    scalingSeries({
      index: app.index,
      catalogue: app.catalogue,
      axis,
      benchmark,
      metric: metric.id,
      targetIds: app.selection,
    }),
  );
</script>

<div class="stack">
  <div class="controls card" role="group" aria-label="Scaling settings">
    <SelectField
      label="Axis"
      value={axis}
      options={axes.map((a) => ({ value: a, label: axisLabel(a) }))}
      onchange={(a) => app.update({ axis: a, sweep: null })}
    />
    <SelectField
      label="Benchmark"
      value={benchmark}
      options={benchmarks.map((b) => ({ value: b, label: b }))}
      onchange={(b) => app.update({ sweep: b })}
    />
    <SelectField
      label="Metric"
      value={metric.id}
      options={METRIC_OPTIONS}
      onchange={(m) => app.update({ scalingMetric: m })}
    />
    <Segmented
      label="X scale"
      value={app.url.xScale}
      options={SCALE_OPTIONS}
      onchange={(v) => app.update({ xScale: v })}
    />
    <Segmented
      label="Y scale"
      value={app.url.yScale}
      options={SCALE_OPTIONS}
      onchange={(v) => app.update({ yScale: v })}
    />
    <Segmented
      label="Layout"
      value={app.url.facet ? 'facet' : 'single'}
      options={[
        { value: 'single', label: 'One chart' },
        { value: 'facet', label: 'By language' },
      ]}
      onchange={(v) => app.update({ facet: v === 'facet' })}
    />
  </div>
  {#if axes.length === 0}
    <p class="card muted">The loaded runs contain no axis that sweeps a parameter.</p>
  {:else}
    <LineCard
      title="{metric.label} vs {scaling.variable?.label ?? axis} · {benchmark}"
      subtitle="{metric.description}; one line per target, colour = language, marker and dash = backend. Whiskers span the interquartile range. Click legend entries to hide series."
      {scaling}
      {metric}
      xScale={app.url.xScale}
      yScale={app.url.yScale}
      facet={app.url.facet}
    />
  {/if}
</div>
