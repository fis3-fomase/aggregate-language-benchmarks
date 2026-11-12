<script lang="ts">
  import { legendEntries, targetTitle } from '../charts/adapters';
  import { lineChart, type LineSeries } from '../charts/lines';
  import { formatReading, type MetricDefinition } from '../lib/metrics';
  import { resolveScale, type ScaleChoice } from '../lib/scale';
  import type { Scaling } from '../lib/scaling';
  import { seriesStyle } from '../lib/series';
  import { SvelteSet } from 'svelte/reactivity';
  import { useApp, useTheme } from '../state/context';
  import ChartCard from './ChartCard.svelte';
  import MissingNotes from './MissingNotes.svelte';
  import PlotHost from './PlotHost.svelte';

  let {
    title,
    subtitle,
    scaling,
    metric,
    xScale = 'auto',
    yScale = 'auto',
    facet = false,
    height = 420,
  }: {
    title: string;
    subtitle: string;
    scaling: Scaling;
    metric: MetricDefinition;
    xScale?: ScaleChoice;
    yScale?: ScaleChoice;
    facet?: boolean;
    height?: number;
  } = $props();

  const FACET_HEIGHT = 260;
  const app = useApp();
  const theme = useTheme();
  const hidden = new SvelteSet<string>();

  const xLabel = $derived(scaling.variable?.label ?? '');
  const yLabel = $derived(`${metric.label}, ${metric.unitLabel}`);
  const series = $derived(
    scaling.series.map((s): LineSeries => ({
      id: s.target.id,
      style: seriesStyle(s.target, theme.mode),
      points: s.points.flatMap((p) =>
        p.reading.kind === 'value'
          ? [
              {
                x: p.x,
                y: p.reading.value,
                low: p.reading.spread?.q1,
                high: p.reading.spread?.q3,
                tooltip: `${targetTitle(s.target)}\n${xLabel} = ${p.x}\n${metric.label}: ${formatReading(p.reading, metric)}`,
              },
            ]
          : [],
      ),
    })),
  );
  const visible = $derived(series.filter((s) => !hidden.has(s.id)));
  const values = $derived(visible.flatMap((s) => s.points.map((p) => p.y)));
  const yDomain = $derived<[number, number]>([Math.min(...values), Math.max(...values)]);
  const gaps = $derived([
    ...scaling.unmeasured.map((t) => ({ id: t.id, reason: 'not measured on this axis' })),
    ...scaling.series.flatMap((s) => {
      const missing = s.points.filter((p) => p.reading.kind === 'missing');
      const reasons = [
        ...new Set(missing.map((p) => (p.reading.kind === 'missing' ? p.reading.reason : ''))),
      ];
      if (missing.length === 0) return [];
      const where =
        missing.length === s.points.length
          ? ''
          : ` at ${xLabel} = ${missing.map((p) => p.x).join(', ')}`;
      return [{ id: s.target.id, reason: `${reasons.join('; ')}${where}` }];
    }),
  ]);
  const languages = $derived(
    app.catalogue.languages.filter((l) => visible.some((s) => l.targetIds.includes(s.id))),
  );
  const chartTheme = $derived({ mode: theme.mode, tokens: theme.tokens });

  function toggle(id: string) {
    if (!hidden.delete(id)) hidden.add(id);
  }

  const render = (members: ReadonlySet<string> | null, chartHeight: number) => (width: number) =>
    lineChart({
      series: members ? visible.map((s) => ({ ...s, context: !members.has(s.id) })) : visible,
      xs: scaling.xs,
      xLabel,
      xScale: resolveScale(scaling.xs, xScale),
      yLabel,
      yUnit: metric.unit,
      yScale: resolveScale(values, yScale),
      yDomain: members ? yDomain : undefined,
      height: chartHeight,
      width,
      theme: chartTheme,
    });
</script>

<ChartCard
  {title}
  {subtitle}
  legend={legendEntries(
    scaling.series.map((s) => s.target),
    theme.mode,
  )}
  {hidden}
  onToggle={toggle}
>
  {#if visible.length === 0}
    <p class="muted">No series to show: select targets or re-enable them in the legend.</p>
  {:else if facet}
    <div class="facets">
      {#each languages as language (language.id)}
        <div class="facet">
          <h3>{language.name}</h3>
          <PlotHost
            render={render(new Set(language.targetIds), FACET_HEIGHT)}
            label="{title}, {language.name}"
          />
        </div>
      {/each}
    </div>
  {:else}
    <PlotHost render={render(null, height)} label="{title}: {yLabel} by {xLabel}" />
  {/if}
  {#snippet notes()}<MissingNotes notes={gaps} heading="Gaps" />{/snippet}
  {#snippet table()}
    <table class="data">
      <thead>
        <tr>
          <th>Target</th>
          {#each scaling.xs as x (x)}<th class="num">{x}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each scaling.series as s (s.target.id)}
          <tr>
            <td><code>{s.target.id}</code></td>
            {#each s.points as p (p.x)}
              <td class={p.reading.kind === 'value' ? 'num' : 'na'}
                >{formatReading(p.reading, metric)}</td
              >
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  {/snippet}
</ChartCard>

<style>
  .facets {
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  }

  h3 {
    font-size: 0.9rem;
    font-weight: 600;
    margin-bottom: 4px;
  }
</style>
