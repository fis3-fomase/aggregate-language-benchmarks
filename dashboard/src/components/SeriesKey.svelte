<script lang="ts">
  import { symbolPath } from '../charts/symbols';
  import type { SeriesStyle } from '../lib/series';

  let { style }: { style: SeriesStyle } = $props();

  const WIDTH = 30;
  const HEIGHT = 14;
  const RADIUS = 5;
</script>

<svg width={WIDTH} height={HEIGHT} viewBox="0 0 {WIDTH} {HEIGHT}" aria-hidden="true">
  <line
    x1="1"
    x2={WIDTH - 1}
    y1={HEIGHT / 2}
    y2={HEIGHT / 2}
    stroke={style.color}
    stroke-width="2"
    stroke-dasharray={style.dash === 'none' ? undefined : style.dash}
  />
  <path
    d={symbolPath(style.symbol, RADIUS)}
    transform="translate({WIDTH / 2},{HEIGHT / 2})"
    fill={style.hollow ? 'var(--surface)' : style.color}
    stroke={style.hollow ? style.color : 'var(--surface)'}
    stroke-width="1.5"
  />
</svg>

<style>
  svg {
    flex: none;
    overflow: visible;
  }
</style>
