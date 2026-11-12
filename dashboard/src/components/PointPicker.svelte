<script lang="ts">
  import { axisLabel } from '../lib/experiment';
  import { CANONICAL_AXIS, type PointInfo } from '../lib/points';
  import { useApp } from '../state/context';
  import SelectField from './SelectField.svelte';

  let { point, onchange }: { point: PointInfo | null; onchange: (key: string) => void } = $props();

  const app = useApp();
  const benchmark = $derived(point?.experiment.benchmark ?? '');
  const benchmarkOptions = $derived(app.index.benchmarks.map((b) => ({ value: b, label: b })));
  const pointOptions = $derived(
    app.index.pointsOf(benchmark).map((p) => ({
      value: p.key,
      label: p.label,
      group: axisLabel(p.experiment.axis),
    })),
  );

  function chooseBenchmark(name: string) {
    const points = app.index.pointsOf(name);
    const preferred = points.find((p) => p.experiment.axis === CANONICAL_AXIS) ?? points[0];
    if (preferred) onchange(preferred.key);
  }
</script>

<SelectField
  label="Benchmark"
  value={benchmark}
  options={benchmarkOptions}
  onchange={chooseBenchmark}
/>
<SelectField
  label="Experiment point (axis · params · topology)"
  value={point?.key ?? ''}
  options={pointOptions}
  {onchange}
/>
