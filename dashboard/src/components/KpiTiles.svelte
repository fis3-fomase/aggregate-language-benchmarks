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
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  }

  li {
    display: grid;
    gap: 12px;
    align-content: start;
    padding: 18px;
  }

  .label {
    font-size: 0.8rem;
    color: var(--ink-secondary);
    min-height: 3em;
    line-height: 1.5;
  }

  .label::before {
    content: '';
    display: inline-block;
    width: 7px;
    height: 7px;
    margin-right: 7px;
    background: var(--accent);
  }

  .value {
    font-size: 2rem;
    font-weight: 500;
    line-height: 1.2;
    letter-spacing: -0.04em;
    font-variant-numeric: tabular-nums;
  }

  .detail {
    font-size: 0.8rem;
    color: var(--ink-secondary);
    overflow-wrap: anywhere;
  }

  @media (max-width: 640px) {
    .kpis {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    li {
      padding: 16px;
    }

    li:last-child:nth-child(odd) {
      grid-column: 1 / -1;
    }
  }
</style>
