<script lang="ts">
  import { targetTitle } from '../charts/adapters';
  import { dumbbellChart, type DumbbellRow } from '../charts/dumbbell';
  import ChartCard from '../components/ChartCard.svelte';
  import PlotHost from '../components/PlotHost.svelte';
  import PointPicker from '../components/PointPicker.svelte';
  import SeriesKey from '../components/SeriesKey.svelte';
  import { formatReading, getMetric, valueOf, type MetricId } from '../lib/metrics';
  import { platformGroups, type PlatformRow } from '../lib/platforms';
  import { seriesStyle } from '../lib/series';
  import { formatRatio } from '../lib/units';
  import { useApp, useTheme } from '../state/context';

  const TABLE_METRICS: readonly MetricId[] = [
    'wall',
    'cpu',
    'cold',
    'rss',
    'alloc',
    'retained',
    'packet',
  ];
  const DOMAIN_PADDING = 1.25;
  const app = useApp();
  const theme = useTheme();
  const point = $derived(
    app.index.points.find((p) => p.key === app.url.platformPoint) ?? app.headlinePoint,
  );
  const groups = $derived(
    point
      ? platformGroups({
          index: app.index,
          catalogue: app.catalogue,
          pointKey: point.key,
          targetIds: app.selection,
        })
      : [],
  );
  const times = $derived(
    groups
      .flatMap((g) => g.rows.flatMap((r) => [valueOf(r.readings.wall), valueOf(r.readings.cold)]))
      .filter((v): v is number => v !== null && v > 0),
  );
  const domain = $derived<[number, number]>([
    Math.min(...times) / DOMAIN_PADDING,
    Math.max(...times) * DOMAIN_PADDING,
  ]);
  const wall = getMetric('wall');
  const cold = getMetric('cold');

  function dumbbellRow(row: PlatformRow): DumbbellRow {
    const warmText = formatReading(row.readings.wall, wall);
    const coldText = formatReading(row.readings.cold, cold);
    const ratio = row.coldWarmRatio === null ? '' : ` · cold ${formatRatio(row.coldWarmRatio)}`;
    return {
      id: row.target.id,
      warm: valueOf(row.readings.wall),
      cold: valueOf(row.readings.cold),
      style: seriesStyle(row.target, theme.mode),
      annotation: row.readings.wall.kind === 'value' ? `${warmText}${ratio}` : warmText,
      tooltip: `${targetTitle(row.target)}\nwarm (steady state): ${warmText}\ncold (first round): ${coldText}${ratio ? `\ncold / warm: ${formatRatio(row.coldWarmRatio ?? 0)}` : ''}`,
    };
  }
</script>

<div class="stack">
  <div class="controls card" role="group" aria-label="Platform settings">
    <PointPicker {point} onchange={(key) => app.update({ platformPoint: key })} />
  </div>
  <p class="secondary key">
    <span
      ><svg width="14" height="14" aria-hidden="true"
        ><circle cx="7" cy="7" r="5" fill="currentColor" /></svg
      > warm round (median, steady state)</span
    >
    <span
      ><svg width="14" height="14" aria-hidden="true"
        ><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="2" /></svg
      > cold first round</span
    >
    <span>Shared log time axis across languages; right: warm time · cold / warm.</span>
  </p>
  <div class="grid-2">
    {#each groups as group (group.language.id)}
      <ChartCard
        title={group.language.name}
        subtitle="{group.rows.length} {group.rows.length === 1
          ? 'backend'
          : 'backends'} · {point?.label ?? ''}"
      >
        <PlotHost
          render={(width) =>
            dumbbellChart({
              rows: group.rows.map(dumbbellRow),
              domain,
              label: 'Time, ns per node-round (warm) or per node (cold)',
              width,
              theme: { mode: theme.mode, tokens: theme.tokens },
            })}
          label="Cold and warm time of the {group.language.name} backends"
        />
        <div class="table-scroll">
          <table class="data">
            <thead>
              <tr>
                <th>Backend</th>
                {#each TABLE_METRICS as id (id)}<th class="num">{getMetric(id).label}</th>{/each}
              </tr>
            </thead>
            <tbody>
              {#each group.rows as row (row.target.id)}
                <tr>
                  <td class="backend"
                    ><SeriesKey style={seriesStyle(row.target, theme.mode)} />{row.target
                      .runtimeName}</td
                  >
                  {#each TABLE_METRICS as id (id)}
                    {@const reading = row.readings[id]}
                    <td
                      class={reading.kind === 'value' ? 'num' : 'na'}
                      title={reading.kind === 'missing' ? reading.reason : undefined}
                    >
                      {reading.kind === 'value' ? formatReading(reading, getMetric(id)) : 'n/a'}
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#snippet notes()}
          <ul class="reasons">
            {#each group.rows as row (row.target.id)}
              {@const reasons = [
                ...new Set(
                  TABLE_METRICS.flatMap((id) => {
                    const r = row.readings[id];
                    return r.kind === 'missing' ? [`${getMetric(id).label}: ${r.reason}`] : [];
                  }),
                ),
              ]}
              {#if reasons.length > 0}<li>
                  <code>{row.target.id}</code> n/a — {reasons.join('; ')}
                </li>{/if}
            {/each}
          </ul>
        {/snippet}
      </ChartCard>
    {/each}
  </div>
</div>

<style>
  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 18px;
    font-size: 0.85rem;
    margin: 0;
  }

  .key span {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }

  .backend {
    display: flex;
    gap: 6px;
    align-items: center;
    white-space: nowrap;
  }

  .reasons {
    margin: 0;
    padding-left: 18px;
    font-size: 0.8rem;
    color: var(--ink-secondary);
  }
</style>
