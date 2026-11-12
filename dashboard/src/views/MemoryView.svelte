<script lang="ts">
  import LineCard from '../components/LineCard.svelte';
  import PointPicker from '../components/PointPicker.svelte';
  import RankedCard from '../components/RankedCard.svelte';
  import { compareTargets } from '../lib/compare';
  import { axisLabel } from '../lib/experiment';
  import { getMetric, type MetricId } from '../lib/metrics';
  import { scalingSeries } from '../lib/scaling';
  import { useApp } from '../state/context';

  const RANKED_METRICS: readonly MetricId[] = [
    'rss',
    'alloc',
    'retained',
    'packet',
    'delivered',
    'exports',
  ];
  /** Sweeps showing how the wire format grows with alignment depth and payload size. */
  const PACKET_SWEEPS = [
    { axis: 'call_depth', benchmark: 'call_depth' },
    { axis: 'vector_payload', benchmark: 'vector_payload' },
  ] as const;

  const app = useApp();
  const point = $derived(
    app.index.points.find((p) => p.key === app.url.memoryPoint) ?? app.headlinePoint,
  );
  const packet = getMetric('packet');
  const sweeps = $derived(
    PACKET_SWEEPS.filter((s) => app.index.axes.includes(s.axis)).map((s) => ({
      ...s,
      scaling: scalingSeries({
        index: app.index,
        catalogue: app.catalogue,
        ...s,
        metric: packet.id,
        targetIds: app.selection,
      }),
    })),
  );
</script>

<div class="stack">
  <div class="controls card" role="group" aria-label="Memory and communication settings">
    <PointPicker {point} onchange={(key) => app.update({ memoryPoint: key })} />
  </div>
  {#if point}
    <div class="grid-2">
      {#each RANKED_METRICS as id (id)}
        {@const metric = getMetric(id)}
        <RankedCard
          title="{metric.label} · {point.experiment.benchmark}"
          subtitle="{metric.description} ({metric.unitLabel}), {metric.better} is better. Each row reads value · ratio to best."
          rows={compareTargets({
            index: app.index,
            catalogue: app.catalogue,
            pointKey: point.key,
            metric: id,
            targetIds: app.selection,
            baselineId: null,
          }).rows}
          {metric}
        />
      {/each}
    </div>
  {/if}
  {#each sweeps as sweep (sweep.axis)}
    <LineCard
      title="Packet size vs {sweep.scaling.variable?.label ?? axisLabel(sweep.axis)}"
      subtitle="Serialised bytes per node and round as the {axisLabel(
        sweep.axis,
      ).toLowerCase()} grows; flat lines mean the export does not depend on it."
      scaling={sweep.scaling}
      metric={packet}
      height={360}
    />
  {/each}
</div>
