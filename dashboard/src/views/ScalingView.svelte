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
  const ALL_LANGUAGES = '*';
  const languages = $derived(
    app.catalogue.languages.filter((l) =>
      scaling.series.some((s) => l.targetIds.includes(s.target.id)),
    ),
  );
  const language = $derived(
    app.url.scalingLanguage === ALL_LANGUAGES
      ? ALL_LANGUAGES
      : (languages.find((l) => l.id === app.url.scalingLanguage)?.id ?? languages[0]?.id ?? ''),
  );
  /** Whether dashes encode profiles: some series belongs to a language with several profiles. */
  const profiled = $derived(scaling.series.some((s) => s.target.profileIndex !== null));
  const languageName = $derived(
    app.url.facet ? (languages.find((l) => l.id === language)?.name ?? '') : '',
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
    {#if app.url.facet}
      <SelectField
        label="Language"
        value={language}
        options={[
          ...languages.map((l) => ({ value: l.id, label: l.name })),
          { value: ALL_LANGUAGES, label: 'All languages' },
        ]}
        onchange={(id) => app.update({ scalingLanguage: id })}
      />
    {/if}
  </div>
  {#if axes.length === 0}
    <p class="card muted">The loaded runs contain no axis that sweeps a parameter.</p>
  {:else}
    <LineCard
      title="{metric.label} vs {scaling.variable?.label ?? axis} · {benchmark}{languageName
        ? ` · ${languageName}`
        : ''}"
      subtitle="{metric.description}; {profiled
        ? 'markers identify backends, dashes and hollow markers the profiles other than the default'
        : 'markers and dashes identify backends'}. Whiskers span the interquartile range. Click a legend entry to hide its series."
      {scaling}
      {metric}
      xScale={app.url.xScale}
      yScale={app.url.yScale}
      facet={app.url.facet}
      language={app.url.facet && language !== ALL_LANGUAGES ? language : null}
    />
  {/if}
</div>
