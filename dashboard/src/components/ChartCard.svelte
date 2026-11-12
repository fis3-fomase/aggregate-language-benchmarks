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
    children,
    table,
    notes,
  }: {
    title: string;
    subtitle?: string;
    legend?: readonly LegendEntry[];
    hidden?: ReadonlySet<string>;
    onToggle?: (id: string) => void;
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
      <h2>{title}</h2>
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
  <Legend entries={legend} {hidden} {onToggle} />
  {@render children()}
  {#if notes}<div class="notes">{@render notes()}</div>{/if}
  {#if table && showTable}<div class="table-scroll twin">{@render table()}</div>{/if}
</figure>

<style>
  figure {
    margin: 0;
    display: grid;
    gap: 12px;
  }

  header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px 16px;
    align-items: flex-start;
  }

  .titles {
    display: grid;
    gap: 2px;
    min-width: 0;
    flex: 1 1 260px;
  }

  .titles p {
    font-size: 0.875rem;
  }

  .actions {
    display: flex;
    gap: 6px;
  }

  .actions button {
    font-size: 0.8rem;
    min-height: 30px;
  }

  .twin {
    max-height: 420px;
  }
</style>
