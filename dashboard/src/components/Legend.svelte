<script lang="ts">
  import type { LegendEntry } from '../charts/exportImage';
  import SeriesKey from './SeriesKey.svelte';

  let {
    entries,
    hidden = new Set<string>(),
    onToggle,
  }: {
    entries: readonly LegendEntry[];
    hidden?: ReadonlySet<string>;
    onToggle?: (id: string) => void;
  } = $props();
</script>

{#if entries.length > 1}
  <ul class="legend" aria-label="Legend">
    {#each entries as entry (entry.id)}
      <li class:off={hidden.has(entry.id)}>
        {#if onToggle}
          <button
            type="button"
            aria-pressed={!hidden.has(entry.id)}
            title="Show or hide {entry.label}"
            onclick={() => onToggle(entry.id)}
          >
            <SeriesKey style={entry.style} />{entry.label}
          </button>
        {:else}
          <span><SeriesKey style={entry.style} />{entry.label}</span>
        {/if}
      </li>
    {/each}
  </ul>
{/if}

<style>
  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 14px;
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: 0.85rem;
  }

  span,
  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  button,
  button[aria-pressed='true'] {
    border: none;
    background: none;
    color: inherit;
    padding: 2px 4px;
    min-height: 28px;
    border-radius: 4px;
  }

  button:hover {
    background: var(--neutral);
  }

  .off {
    opacity: 0.4;
  }

  .off button {
    text-decoration: line-through;
  }
</style>
