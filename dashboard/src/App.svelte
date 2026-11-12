<script lang="ts">
  import DataPanel from './components/DataPanel.svelte';
  import Header from './components/Header.svelte';
  import TargetPicker from './components/TargetPicker.svelte';
  import type { ViewId } from './lib/urlState';
  import { AppStore } from './state/app.svelte';
  import { provideStores } from './state/context';
  import { ThemeStore } from './state/theme.svelte';
  import CompareView from './views/CompareView.svelte';
  import DataView from './views/DataView.svelte';
  import MemoryView from './views/MemoryView.svelte';
  import OverviewView from './views/OverviewView.svelte';
  import PlatformsView from './views/PlatformsView.svelte';
  import ScalingView from './views/ScalingView.svelte';

  const VIEWS = [
    { id: 'compare', label: 'Compare', component: CompareView },
    { id: 'overview', label: 'Overview', component: OverviewView },
    { id: 'scaling', label: 'Scaling', component: ScalingView },
    { id: 'platforms', label: 'Platforms', component: PlatformsView },
    { id: 'memory', label: 'Memory & communication', component: MemoryView },
    { id: 'data', label: 'Data', component: DataView },
  ] as const satisfies readonly { id: ViewId; label: string; component: unknown }[];

  const app = new AppStore();
  const theme = new ThemeStore();
  provideStores(app, theme);
  app.loadEmbedded(document);

  let dragging = $state(false);
  const current = $derived(VIEWS.find((v) => v.id === app.url.view) ?? VIEWS[0]);

  $effect(() => theme.apply(document.documentElement));
  $effect(() => app.syncHash());

  function drop(event: DragEvent) {
    event.preventDefault();
    dragging = false;
    if (event.dataTransfer) void app.loadFiles(event.dataTransfer.files);
  }
</script>

<svelte:window
  onhashchange={() => app.readHash()}
  ondragover={(e) => {
    e.preventDefault();
    dragging = true;
  }}
  ondragleave={(e) => {
    if (e.relatedTarget === null) dragging = false;
  }}
  ondrop={drop}
/>

<Header />
<div class="layout">
  <aside aria-label="Data and target selection">
    <DataPanel />
    {#if app.catalogue.targets.length > 0}<TargetPicker />{/if}
  </aside>
  <main>
    <nav aria-label="Views">
      {#each VIEWS as view (view.id)}
        <button
          type="button"
          aria-current={view.id === current.id ? 'page' : undefined}
          onclick={() => app.update({ view: view.id })}>{view.label}</button
        >
      {/each}
    </nav>
    {#if app.active.records.length === 0}
      <section class="card empty">
        <h2>No measurements loaded</h2>
        <p class="secondary">
          Load one or more <code>.jsonl</code> results files with the button on the left, or drop them
          anywhere on this page. Reports built by the orchestrator embed their results and open ready
          to explore.
        </p>
      </section>
    {:else}
      <current.component />
    {/if}
  </main>
</div>
{#if dragging}
  <div class="drop" aria-hidden="true"><p>Drop <code>.jsonl</code> files to load them</p></div>
{/if}

<style>
  .layout {
    display: grid;
    grid-template-columns: 300px minmax(0, 1fr);
    gap: var(--gap);
    padding: 0 24px 32px;
    align-items: start;
  }

  aside {
    display: grid;
    gap: var(--gap);
    position: sticky;
    top: 12px;
    max-height: calc(100vh - 24px);
    overflow-y: auto;
  }

  main {
    display: grid;
    gap: var(--gap);
    min-width: 0;
  }

  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  nav button {
    font-weight: 500;
  }

  nav button[aria-current='page'] {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--surface);
  }

  .empty {
    display: grid;
    gap: 8px;
  }

  .drop {
    position: fixed;
    inset: 0;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--page) 85%, transparent);
    border: 3px dashed var(--accent);
    font-size: 1.2rem;
    z-index: 10;
  }

  @media (max-width: 960px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
      padding: 0 16px 24px;
    }

    aside {
      position: static;
      max-height: none;
      overflow: visible;
      order: 1;
    }

    main {
      order: 0;
    }
  }
</style>
