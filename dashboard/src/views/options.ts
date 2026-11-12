/** Option lists shared by the views' controls. */
import { METRICS, type MetricId } from '../lib/metrics';
import { SCALE_CHOICES, type ScaleChoice } from '../lib/scale';

export const METRIC_OPTIONS: readonly { value: MetricId; label: string }[] = METRICS.map((m) => ({
  value: m.id,
  label: `${m.label} (${m.unitLabel})`,
}));

const SCALE_LABELS: Readonly<Record<ScaleChoice, string>> = {
  auto: 'Auto',
  log: 'Log',
  linear: 'Linear',
};

export const SCALE_OPTIONS = SCALE_CHOICES.map((value) => ({ value, label: SCALE_LABELS[value] }));
