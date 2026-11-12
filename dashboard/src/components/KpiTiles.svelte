<script lang="ts">
  import type { Kpi } from '../lib/kpis';

  let { kpis }: { kpis: readonly Kpi[] } = $props();
</script>

<ul class="kpis">
  {#each kpis as kpi (kpi.label)}
    <li class="card">
      <span class="label">{kpi.label}</span>
      <span class="value">{kpi.value}</span>
      <span class="detail">{kpi.detail}</span>
    </li>
  {/each}
</ul>

<style>
  .kpis {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 12px;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  }

  li {
    display: grid;
    gap: 2px;
    align-content: start;
  }

  .label {
    font-size: 0.8rem;
    color: var(--ink-secondary);
  }

  .value {
    font-size: 1.6rem;
    font-weight: 600;
  }

  .detail {
    font-size: 0.85rem;
    color: var(--ink-secondary);
    overflow-wrap: anywhere;
  }
</style>
