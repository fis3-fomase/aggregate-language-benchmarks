<script lang="ts">
  import type { Snippet } from 'svelte';
  import { composeSvg, downloadPng, downloadSvg, type LegendEntry } from '../charts/exportImage';
  import { useTheme } from '../state/context';
  import Legend from './Legend.svelte';

  let {
    title,
    subtitle = '',
    legend = [],
    hidden,
    onToggle,
    collapseLegend = false,
    controls,
    children,
    table,
    notes,
  }: {
    title: string;
    subtitle?: string;
    legend?: readonly LegendEntry[];
    hidden?: ReadonlySet<string>;
    onToggle?: (id: string) => void;
    collapseLegend?: boolean;
    controls?: Snippet;
    children: Snippet;
    table?: Snippet;
    notes?: Snippet;
  } = $props();

  const theme = useTheme();
  let showTable = $state(false);
  let figure: HTMLElement | undefined = $state();

  function exported(): SVGSVGElement {
    const plots = [...(figure?.querySelectorAll<SVGSVGElement>('.plot-host > svg') ?? [])];
    const visible = legend.filter((entry) => !hidden?.has(entry.id));
    return composeSvg(plots, title, visible, { mode: theme.mode, tokens: theme.tokens });
  }
</script>

<figure class="card" bind:this={figure}>
  <header>
    <div class="titles">
      <h3>{title}</h3>
      {#if subtitle}<p class="secondary">{subtitle}</p>{/if}
    </div>
    <div class="actions" role="group" aria-label="Chart actions">
      {#if table}
        <button type="button" aria-pressed={showTable} onclick={() => (showTable = !showTable)}>
          Table
        </button>
      {/if}
      <button type="button" onclick={() => downloadSvg(exported(), title)}>SVG</button>
      <button type="button" onclick={() => downloadPng(exported(), title)}>PNG</button>
    </div>
  </header>
  {#if controls}{@render controls()}{/if}
  {#if collapseLegend && legend.length > 1}
    <details class="legend-panel">
      <summary>Target legend ({legend.length})</summary>
      <Legend entries={legend} {hidden} {onToggle} />
    </details>
  {:else}
    <Legend entries={legend} {hidden} {onToggle} />
  {/if}
  {@render children()}
  {#if notes}<div class="notes">{@render notes()}</div>{/if}
  {#if table && showTable}<div class="table-scroll twin">{@render table()}</div>{/if}
</figure>

<style>
  figure {
    margin: 0;
    display: grid;
    gap: 18px;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 12px 20px;
    align-items: flex-start;
  }

  .titles {
    display: grid;
    gap: 6px;
    min-width: 0;
    flex: 1 1 260px;
  }

  h3 {
    font-family: var(--serif);
    font-size: 1.65rem;
    font-weight: 400;
    letter-spacing: -0.025em;
    overflow-wrap: anywhere;
  }

  .titles p {
    font-size: 0.9rem;
    line-height: 1.55;
    max-width: 90ch;
  }

  .actions {
    display: flex;
    gap: 6px;
  }

  .actions button {
    font-size: 0.8rem;
    min-height: 30px;
    padding: 4px 10px;
  }

  .twin {
    max-height: 420px;
    border-top: 1px solid var(--border);
    padding-top: 12px;
  }

  .legend-panel {
    font-size: 0.85rem;
    color: var(--ink-secondary);
  }

  .legend-panel summary {
    cursor: pointer;
  }

  .legend-panel[open] summary {
    margin-bottom: 12px;
  }
</style>
