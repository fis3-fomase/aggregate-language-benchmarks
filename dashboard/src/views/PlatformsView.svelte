<script lang="ts">
  import { targetTitle } from '../charts/adapters';
  import { dumbbellChart, type DumbbellRow } from '../charts/dumbbell';
  import ChartCard from '../components/ChartCard.svelte';
  import PlotHost from '../components/PlotHost.svelte';
  import PointPicker from '../components/PointPicker.svelte';
  import SeriesKey from '../components/SeriesKey.svelte';
  import { formatReading, getMetric, valueOf, type MetricId } from '../lib/metrics';
  import { platformGroups, type PlatformGroup, type PlatformRow } from '../lib/platforms';
  import { seriesStyle } from '../lib/series';
  import { formatRatio } from '../lib/units';
  import { useApp, useTheme } from '../state/context';

  const TABLE_METRICS: readonly MetricId[] = [
    'wall',
    'cold',
    'cpu',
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
    const ratio =
      row.coldWarmRatio === null ? '' : `\ncold / warm: ${formatRatio(row.coldWarmRatio)}`;
    return {
      id: row.target.id,
      warm: valueOf(row.readings.wall),
      cold: valueOf(row.readings.cold),
      style: seriesStyle(row.target, theme.mode),
      tooltip: `${targetTitle(row.target)}\nwarm round: ${formatReading(row.readings.wall, wall)}\ncold round: ${formatReading(row.readings.cold, cold)}${ratio}`,
    };
  }

  /** Backends of a group, and its series when several profiles of a backend are shown. */
  function groupSize(group: PlatformGroup): string {
    const backends = new Set(group.rows.map((r) => r.target.platformId)).size;
    const noun = `${backends} ${backends === 1 ? 'backend' : 'backends'}`;
    return group.rows.length > backends ? `${noun}, ${group.rows.length} series` : noun;
  }

  function missingReasons(row: PlatformRow): string[] {
    const reasons = TABLE_METRICS.flatMap((id) => {
      const reading = row.readings[id];
      return reading.kind === 'missing' ? [`${getMetric(id).label}: ${reading.reason}`] : [];
    });
    return [...new Set(reasons)];
  }
</script>

<div class="stack">
  <div class="controls card" role="group" aria-label="Platform settings">
    <PointPicker {point} onchange={(key) => app.update({ platformPoint: key })} />
  </div>
  <p class="secondary key">
    <span>
      <svg width="14" height="14" aria-hidden="true"
        ><circle cx="7" cy="7" r="5" fill="currentColor" /></svg
      >
      warm round (median, steady state)
    </span>
    <span>
      <svg width="14" height="14" aria-hidden="true">
        <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="2" />
      </svg>
      cold first round
    </span>
    <span>All languages share one log time axis.</span>
  </p>
  <div class="grid-2">
    {#each groups as group (group.language.id)}
      <ChartCard title={group.language.name} subtitle="{groupSize(group)} · {point?.label ?? ''}">
        <PlotHost
          render={(width) =>
            dumbbellChart({
              rows: group.rows.map(dumbbellRow),
              domain,
              label: 'Time per node and round',
              width,
              theme: { mode: theme.mode, tokens: theme.tokens },
            })}
          label="Cold and warm round time of the {group.language.name} backends"
        />
        <div class="table-scroll">
          <table class="data">
            <thead>
              <tr>
                <th>Metric</th>
                {#each group.rows as row (row.target.id)}
                  <th class="num">
                    <span class="backend"
                      ><SeriesKey style={seriesStyle(row.target, theme.mode)} />{row.target
                        .shortName}</span
                    >
                  </th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each TABLE_METRICS as id (id)}
                <tr>
                  <th scope="row">{getMetric(id).label}</th>
                  {#each group.rows as row (row.target.id)}
                    {@const reading = row.readings[id]}
                    <td
                      class={reading.kind === 'value' ? 'num' : 'na'}
                      title={reading.kind === 'missing' ? reading.reason : undefined}
                    >
                      {reading.kind === 'value' ? formatReading(reading, getMetric(id)) : 'n/a'}
                    </td>
                  {/each}
                </tr>
                {#if id === 'cold'}
                  <tr>
                    <th scope="row">Cold / warm</th>
                    {#each group.rows as row (row.target.id)}
                      <td class={row.coldWarmRatio === null ? 'na' : 'num'}>
                        {row.coldWarmRatio === null ? 'n/a' : formatRatio(row.coldWarmRatio)}
                      </td>
                    {/each}
                  </tr>
                {/if}
              {/each}
            </tbody>
          </table>
        </div>
        {#snippet notes()}
          <ul class="reasons">
            {#each group.rows as row (row.target.id)}
              {@const reasons = missingReasons(row)}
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
  }

  .key span {
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }

  .table-scroll thead th {
    white-space: normal;
    vertical-align: bottom;
  }

  .backend {
    display: inline-grid;
    justify-items: end;
    gap: 2px;
    font-size: 0.8rem;
  }

  td.na {
    text-align: right;
  }

  tbody th {
    position: static;
    font-weight: 500;
  }

  .reasons {
    margin: 0;
    padding-left: 18px;
    font-size: 0.8rem;
    color: var(--ink-secondary);
  }
</style>
