<script lang="ts">
  import PointPicker from '../components/PointPicker.svelte';
  import RankedCard from '../components/RankedCard.svelte';
  import Segmented from '../components/Segmented.svelte';
  import SelectField from '../components/SelectField.svelte';
  import { compareTargets } from '../lib/compare';
  import { getMetric } from '../lib/metrics';
  import { useApp } from '../state/context';
  import { METRIC_OPTIONS, SCALE_OPTIONS } from './options';

  const BEST = '';
  const app = useApp();
  const point = $derived(
    app.index.points.find((p) => p.key === app.url.point) ?? app.headlinePoint,
  );
  const metric = $derived(getMetric(app.url.metric));
  const comparison = $derived(
    point
      ? compareTargets({
          index: app.index,
          catalogue: app.catalogue,
          pointKey: point.key,
          metric: metric.id,
          targetIds: app.selection,
          baselineId: app.url.baseline,
        })
      : null,
  );
  const baselineOptions = $derived([
    { value: BEST, label: 'Best selected target' },
    ...app.catalogue.targets
      .filter((t) => app.selection.has(t.id))
      .map((t) => ({ value: t.id, label: t.id })),
  ]);
  const ratioLabel = $derived(app.url.baseline ?? 'best');
  const repetitions = $derived(point ? `${metric.description}.` : '');
</script>

<div class="stack">
  <div class="controls card" role="group" aria-label="Comparison settings">
    <PointPicker {point} onchange={(key) => app.update({ point: key })} />
    <SelectField
      label="Metric"
      value={metric.id}
      options={METRIC_OPTIONS}
      onchange={(id) => app.update({ metric: id })}
    />
    <SelectField
      label="Baseline"
      value={app.url.baseline ?? BEST}
      options={baselineOptions}
      onchange={(id) => app.update({ baseline: id === BEST ? null : id })}
    />
    <Segmented
      label="Show"
      value={app.url.relative ? 'relative' : 'absolute'}
      options={[
        { value: 'absolute', label: 'Values' },
        { value: 'relative', label: 'Slowdown' },
      ]}
      onchange={(v) => app.update({ relative: v === 'relative' })}
    />
    <Segmented
      label="Scale"
      value={app.url.valueScale}
      options={SCALE_OPTIONS}
      onchange={(v) => app.update({ valueScale: v })}
    />
  </div>
  {#if point && comparison}
    {#if app.url.baseline && !comparison.baseline}
      <p class="card warning">
        The baseline <code>{app.url.baseline}</code> has no value here, so no slowdown is shown.
      </p>
    {/if}
    <RankedCard
      title="{metric.label} · {point.label}"
      subtitle="{repetitions} Dots are medians over repetitions; whiskers span the interquartile range. Right: value · slowdown vs {ratioLabel}."
      rows={comparison.rows}
      {metric}
      scale={app.url.valueScale}
      relative={app.url.relative}
      baseline={comparison.baseline}
      {ratioLabel}
    />
  {/if}
</div>

<style>
  .warning {
    border-color: var(--accent);
    font-size: 0.9rem;
  }
</style>
