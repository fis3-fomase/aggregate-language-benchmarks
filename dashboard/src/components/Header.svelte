<script lang="ts">
  import { useApp, useTheme } from '../state/context';
  import { THEME_PREFERENCES, type ThemePreference } from '../state/theme.svelte';
  import Segmented from './Segmented.svelte';

  const app = useApp();
  const theme = useTheme();
  const themeOptions = THEME_PREFERENCES.map((value) => ({
    value,
    label: value[0]?.toUpperCase() + value.slice(1),
  }));
  const host = $derived(app.runs[0]?.cpu ?? '');
</script>

<header class="top">
  <div class="title">
    <h1>Aggregate Computing benchmarks</h1>
    <p class="secondary">
      {app.active.records.length} measurements · {app.catalogue.targets.length} targets ·
      {app.catalogue.languages.length} languages · {app.runs.length}
      {app.runs.length === 1 ? 'run' : 'runs'}{host ? ` · ${host}` : ''}
    </p>
  </div>
  <Segmented
    label="Theme"
    value={theme.preference}
    options={themeOptions}
    onchange={(value: ThemePreference) => theme.setPreference(value)}
  />
</header>

<style>
  .top {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 24px;
    justify-content: space-between;
    align-items: flex-end;
    padding: 20px 24px 12px;
  }

  h1 {
    font-size: 1.35rem;
    font-weight: 650;
  }

  .title {
    display: grid;
    gap: 4px;
    min-width: 0;
  }

  @media (max-width: 640px) {
    .top {
      padding: 16px 16px 8px;
    }
  }
</style>
