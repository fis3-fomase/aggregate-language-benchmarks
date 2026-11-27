<script lang="ts">
  import { legendEntries, targetTitle, type SeriesLabel } from '../charts/adapters';
  import { lineChart, type LineSeries } from '../charts/lines';
  import { formatReading, type MetricDefinition } from '../lib/metrics';
  import { resolveScale, type ScaleChoice } from '../lib/scale';
  import { hasValues, type Scaling } from '../lib/scaling';
  import { seriesStyle } from '../lib/series';
  import { SvelteSet } from 'svelte/reactivity';
  import { useApp, useTheme } from '../state/context';
  import ChartCard from './ChartCard.svelte';
  import MissingNotes from './MissingNotes.svelte';
  import PlotHost from './PlotHost.svelte';
  import SeriesKey from './SeriesKey.svelte';

  let {
    title,
    subtitle,
    scaling,
    metric,
    xScale = 'auto',
    yScale = 'auto',
    facet = true,
    language = null,
    height = 420,
    label,
  }: {
    title: string;
    subtitle: string;
    scaling: Scaling;
    metric: MetricDefinition;
    xScale?: ScaleChoice;
    yScale?: ScaleChoice;
    facet?: boolean;
    language?: string | null;
    height?: number;
    /** Legend labels; series ids by default. */
    label?: SeriesLabel;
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
  const members = $derived(
    language ? app.catalogue.languages.find((l) => l.id === language)?.targetIds : undefined,
  );
  const inScope = $derived(series.filter((s) => !members || members.includes(s.id)));
  const visible = $derived(inScope.filter((s) => !hidden.has(s.id)));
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
  /** Series with something to draw: the others are only listed among the gaps. */
  const drawable = $derived(new Set(scaling.series.filter(hasValues).map((s) => s.target.id)));
  /** One facet per language with a value to draw; an empty facet would be a bare frame. */
  const languages = $derived(
    app.catalogue.languages.filter((l) =>
      visible.some((s) => drawable.has(s.id) && l.targetIds.includes(s.id)),
    ),
  );
  const chartTheme = $derived({ mode: theme.mode, tokens: theme.tokens });

  function toggle(id: string) {
    if (!hidden.delete(id)) hidden.add(id);
  }

  const render = (members: ReadonlySet<string> | null, chartHeight: number) => (width: number) =>
    lineChart({
      series: members ? visible.filter((s) => members.has(s.id)) : visible,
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
    scaling.series.filter((s) => !members || members.includes(s.target.id)).map((s) => s.target),
    theme.mode,
    label,
  )}
  {hidden}
  onToggle={toggle}
  collapseLegend={facet && !language}
>
  {#if visible.length === 0}
    <p class="muted">No series to show: select targets or re-enable them in the legend.</p>
  {:else if facet && !language}
    <div class="facets">
      {#each languages as language (language.id)}
        <div class="facet">
          <h4>{language.name}</h4>
          <div class="facet-key">
            {#each scaling.series.filter((s) => language.targetIds.includes(s.target.id) && !hidden.has(s.target.id)) as s (s.target.id)}
              <span
                ><SeriesKey style={seriesStyle(s.target, theme.mode)} />{s.target.shortName}</span
              >
            {/each}
          </div>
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
  {#snippet notes()}
    <MissingNotes
      notes={gaps.filter((gap) => !members || members.includes(gap.id))}
      heading="Gaps"
    />
  {/snippet}
  {#snippet table()}
    <table class="data">
      <thead>
        <tr>
          <th>Target</th>
          {#each scaling.xs as x (x)}<th class="num">{x}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each scaling.series.filter((s) => !members || members.includes(s.target.id)) as s (s.target.id)}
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
    gap: 24px;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  }

  .facet {
    min-width: 0;
    border-top: 1px solid var(--border);
    padding-top: 16px;
  }

  h4 {
    margin: 0 0 10px;
    font-size: 0.9rem;
    font-weight: 600;
  }

  .facet-key {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 12px;
    margin-bottom: 12px;
    font-size: 0.8rem;
    color: var(--ink-secondary);
  }

  .facet-key span {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }
</style>
