<script lang="ts">
  import { targetCount } from '../lib/targets';
  import type { ViewId } from '../lib/urlState';
  import { useApp, useTheme } from '../state/context';
  import { THEME_PREFERENCES, type ThemePreference } from '../state/theme.svelte';
  import Segmented from './Segmented.svelte';

  let {
    views,
    current,
  }: {
    views: readonly { id: ViewId; label: string }[];
    current: ViewId;
  } = $props();

  const app = useApp();
  const theme = useTheme();
  const themeOptions = THEME_PREFERENCES.map((value) => ({
    value,
    label: value[0]?.toUpperCase() + value.slice(1),
  }));
  const host = $derived(app.runs[0]?.cpu ?? '');
</script>

<header>
  <div class="top">
    <button
      class="brand"
      type="button"
      aria-label="Aggregate benchmarks home"
      onclick={() => app.update({ view: 'compare' })}
    >
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5 6h7l7 6-7 6H5" stroke="currentColor" stroke-width="1.5" />
        <path d="M5 6v12m7-12v12" stroke="currentColor" stroke-width="1.5" />
        <g fill="currentColor">
          <circle cx="5" cy="6" r="2.5" />
          <circle cx="12" cy="6" r="2.5" />
          <circle cx="19" cy="12" r="2.5" />
          <circle cx="12" cy="18" r="2.5" />
          <circle cx="5" cy="18" r="2.5" />
        </g>
      </svg>
      <span>Aggregate <span class="brand-detail">Benchmarks</span></span>
    </button>
    <nav aria-label="Views">
      {#each views as view (view.id)}
        <button
          type="button"
          aria-current={view.id === current ? 'page' : undefined}
          onclick={() => app.update({ view: view.id })}>{view.label}</button
        >
      {/each}
    </nav>
    <Segmented
      label="Theme"
      value={theme.preference}
      options={themeOptions}
      onchange={(value: ThemePreference) => theme.setPreference(value)}
    />
  </div>
  <div class="intro">
    <div class="title">
      <p class="eyebrow">Aggregate computing benchmarks</p>
      <h1>Aggregate computing,<br /><span>measured.</span></h1>
      <p class="description">
        Explore performance, memory, and communication.<br class="desktop-break" />
        Compare languages and runtimes on the same workloads.
      </p>
    </div>
    <div class="dataset" aria-label="Dataset summary">
      <dl>
        <div>
          <dt>Measurements</dt>
          <dd>{app.active.records.length.toLocaleString()}</dd>
        </div>
        <div>
          <dt>Targets</dt>
          <dd>{targetCount(app.catalogue)}</dd>
        </div>
        <div>
          <dt>Languages</dt>
          <dd>{app.catalogue.languages.length}</dd>
        </div>
      </dl>
      <p class="source secondary">
        <span class="status" aria-hidden="true"></span>
        {app.runs.length}
        {app.runs.length === 1 ? 'run' : 'runs'} loaded
        {#if host}<span class="host">{host}</span>{/if}
      </p>
    </div>
  </div>
</header>

<style>
  header {
    max-width: 1600px;
    margin: 0 auto;
    padding: 24px 28px 0;
  }

  .top {
    display: flex;
    gap: 20px;
    justify-content: space-between;
    align-items: center;
  }

  .brand {
    display: flex;
    gap: 10px;
    align-items: center;
    flex-shrink: 0;
    border-radius: 999px;
    padding: 9px 16px;
    background: var(--ink);
    border-color: var(--ink);
    color: var(--surface);
    font-family: var(--serif);
    font-size: 1.15rem;
    letter-spacing: -0.03em;
  }

  .brand:hover {
    background: var(--ink-secondary);
  }

  .brand-detail {
    opacity: 0.7;
  }

  nav {
    display: flex;
    gap: 2px;
    padding: 4px;
    background: var(--neutral);
    border-radius: 999px;
    min-width: 0;
    overflow-x: auto;
  }

  nav button {
    flex-shrink: 0;
    border-radius: 999px;
    border-color: transparent;
    background: transparent;
    font-size: 0.9rem;
    padding: 6px 12px;
  }

  nav button[aria-current='page'] {
    background: var(--ink);
    color: var(--surface);
  }

  .intro {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 32px;
    padding: 52px 0 44px;
    border-bottom: 1px solid var(--border);
  }

  .title {
    display: grid;
    gap: 18px;
    min-width: 0;
  }

  .eyebrow {
    color: var(--accent);
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  h1 {
    font-family: var(--serif);
    font-size: clamp(3rem, 4.8vw, 5.4rem);
    line-height: 1;
    font-weight: 400;
    letter-spacing: -0.055em;
  }

  .description {
    font-size: 1.05rem;
    line-height: 1.65;
    max-width: 530px;
  }

  .dataset {
    width: 360px;
    max-width: 100%;
    flex-shrink: 0;
  }

  dl {
    display: grid;
    grid-template-columns: 1.5fr 1fr 1fr;
    gap: 20px;
    margin: 0;
    padding: 20px 0;
    border-top: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
  }

  dl div {
    display: flex;
    flex-direction: column-reverse;
    align-items: flex-start;
  }

  dt {
    font-size: 0.8rem;
    color: var(--ink-secondary);
  }

  dd {
    margin: 0;
    font-size: 2.5rem;
    letter-spacing: -0.05em;
    line-height: 1.3;
    font-variant-numeric: tabular-nums;
  }

  .source {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: 4px 8px;
    padding-top: 12px;
    font-size: 0.8rem;
  }

  .status {
    width: 6px;
    height: 6px;
    background: var(--accent);
    border-radius: 50%;
  }

  .host {
    flex-basis: 100%;
    overflow-wrap: anywhere;
  }

  @media (max-width: 1200px) {
    .top {
      flex-wrap: wrap;
    }

    nav {
      order: 1;
      flex-basis: 100%;
      width: 0;
    }
  }

  @media (max-width: 760px) {
    header {
      padding: 16px 16px 0;
    }

    .top {
      gap: 16px 8px;
    }

    .brand {
      padding: 8px 12px;
      font-size: 1.05rem;
    }

    .brand-detail {
      display: none;
    }

    .intro {
      flex-direction: column;
      align-items: flex-start;
      padding: 32px 0;
      gap: 28px;
    }

    .title {
      gap: 16px;
    }

    h1 {
      font-size: clamp(2.5rem, 7vw, 3.5rem);
    }

    .desktop-break {
      display: none;
    }

    .dataset {
      width: 100%;
    }

    dl {
      padding: 16px 0;
      grid-template-columns: 1.5fr 1fr 1fr;
    }

    dd {
      font-size: 2rem;
    }
  }
</style>
