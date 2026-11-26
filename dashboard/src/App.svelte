<script lang="ts">
  import DataPanel from './components/DataPanel.svelte';
  import Header from './components/Header.svelte';
  import TargetPicker from './components/TargetPicker.svelte';
  import { profiledLanguages } from './lib/targets';
  import type { ViewId } from './lib/urlState';
  import { AppStore } from './state/app.svelte';
  import { provideStores } from './state/context';
  import { ThemeStore } from './state/theme.svelte';
  import CompareView from './views/CompareView.svelte';
  import DataView from './views/DataView.svelte';
  import MemoryView from './views/MemoryView.svelte';
  import OverviewView from './views/OverviewView.svelte';
  import PlatformsView from './views/PlatformsView.svelte';
  import ProfilesView from './views/ProfilesView.svelte';
  import ScalingView from './views/ScalingView.svelte';

  const VIEWS = [
    {
      id: 'compare',
      label: 'Compare',
      title: 'Compare targets',
      description: 'One workload. Every runtime. See how the selected targets stack up.',
      component: CompareView,
    },
    {
      id: 'overview',
      label: 'Overview',
      title: 'The benchmark landscape',
      description: 'Explore workload rankings and the trade-offs between speed and consumption.',
      component: OverviewView,
    },
    {
      id: 'scaling',
      label: 'Scaling',
      title: 'Performance at scale',
      description: 'Follow each runtime as workload parameters and network size grow.',
      component: ScalingView,
    },
    {
      id: 'platforms',
      label: 'Platforms',
      title: 'One language, different runtimes',
      description: 'Compare backends side by side, from the first cold round to steady state.',
      component: PlatformsView,
    },
    {
      id: 'profiles',
      label: 'Profiles',
      title: 'One framework, different profiles',
      description: 'Weigh the choices a framework leaves to its users against its default profile.',
      component: ProfilesView,
    },
    {
      id: 'memory',
      label: 'Memory & communication',
      title: 'Beyond execution time',
      description: 'Inspect memory footprints, allocation, and the cost of exchanging state.',
      component: MemoryView,
    },
    {
      id: 'data',
      label: 'Data',
      title: 'Behind the benchmarks',
      description: 'Inspect every measurement and export the data behind your comparisons.',
      component: DataView,
    },
  ] as const satisfies readonly {
    id: ViewId;
    label: string;
    title: string;
    description: string;
    component: unknown;
  }[];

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

<a
  class="skip-link"
  href="#main-content"
  onclick={(event) => {
    event.preventDefault();
    document.getElementById('main-content')?.focus();
  }}>Skip to results</a
>
<Header views={VIEWS} current={current.id} />
<div class="layout">
  <aside aria-label="Data and target selection">
    <div class="selection-heading">
      <h2>Explore results</h2>
      <p class="muted">Choose your runs and targets.</p>
    </div>
    <DataPanel />
    {#if app.catalogue.targets.length > 0}<TargetPicker />{/if}
  </aside>
  <main id="main-content" tabindex="-1">
    <div class="view-heading">
      <div>
        <h2>{current.title}</h2>
        <p class="secondary">{current.description}</p>
      </div>
      {#if app.catalogue.targets.length > 0}
        <span class="selection-count"
          >{app.selection.size} / {app.catalogue.targets.length}
          {profiledLanguages(app.catalogue).length > 0 ? 'series' : 'targets'}</span
        >
      {/if}
    </div>
    {#if app.active.records.length === 0}
      <section class="card empty">
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true">
          <path d="M20 27V9m-7 7 7-7 7 7M9 26v6h22v-6" stroke="currentColor" stroke-width="1.5" />
        </svg>
        <h3>{app.runs.length > 0 ? 'No active measurements' : 'Your results start here'}</h3>
        <p class="secondary">
          {#if app.runs.length > 0}
            Enable a run in the Runs panel to explore its measurements.
          {:else}
            Load <code>.jsonl</code> results from the Runs panel, or drop your files anywhere on this
            page to start comparing.
          {/if}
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
    grid-template-columns: 260px minmax(0, 1fr);
    gap: 32px;
    max-width: 1600px;
    margin: 0 auto;
    padding: 32px 28px 56px;
    align-items: start;
  }

  aside {
    display: grid;
    gap: var(--gap);
    position: sticky;
    top: 24px;
    max-height: calc(100vh - 48px);
    overflow-y: auto;
  }

  main {
    display: grid;
    gap: var(--gap);
    min-width: 0;
  }

  .view-heading {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .view-heading h2 {
    font-family: var(--serif);
    font-size: 2rem;
    font-weight: 400;
    letter-spacing: -0.035em;
    margin-bottom: 6px;
  }

  .view-heading p {
    font-size: 0.9rem;
  }

  .selection-count {
    padding: 5px 10px;
    background: var(--neutral);
    border-radius: 999px;
    color: var(--ink-secondary);
    font-size: 0.8rem;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .selection-heading {
    display: grid;
    gap: 6px;
    padding-top: 6px;
  }

  .selection-heading p {
    font-size: 0.85rem;
  }

  .empty {
    display: grid;
    gap: 16px;
    padding: 56px 24px;
    justify-items: center;
    text-align: center;
    border-style: dashed;
  }

  .empty svg {
    color: var(--accent);
  }

  .empty h3 {
    font-family: var(--serif);
    font-size: 1.75rem;
    font-weight: 400;
  }

  .empty p {
    max-width: 420px;
  }

  .skip-link {
    position: absolute;
    left: 16px;
    top: -80px;
    padding: 10px 16px;
    border-radius: 6px;
    background: var(--ink);
    color: var(--surface);
    z-index: 20;
  }

  .skip-link:focus {
    top: 12px;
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
      padding: 24px 16px 40px;
      gap: 24px;
    }

    aside {
      position: static;
      max-height: none;
      overflow: visible;
    }
  }
</style>
